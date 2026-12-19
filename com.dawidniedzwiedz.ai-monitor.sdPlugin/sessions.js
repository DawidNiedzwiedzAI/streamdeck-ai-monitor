'use strict';
// Local sources. Only session metadata reaches the renderer.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { isMainThread, parentPort, workerData } = require('node:worker_threads');
const { ledger, ingestClaude, claudeTotals } = require('./claude-tokens');
const { codexTotals } = require('./codex-tokens');
const home = os.homedir();
const expiry = 20 * 60 * 1000;
const clean = (v) =>
  typeof v === 'string'
    ? v
        .slice(0, 320)
        .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
function best(items, now, tokens) {
  const valid = items
    .filter((x) => x?.start > 0 && x.start <= now + 2000)
    .map((x) => {
      const state = x.state === 'active' && now - x.last > expiry ? 'unknown' : x.state;
      const duration =
        state === 'active' || state === 'unknown'
          ? null
          : Number.isFinite(x.duration)
            ? Math.max(0, x.duration)
            : x.end >= x.start
              ? x.end - x.start
              : null;
      return {
        start: x.start,
        state,
        duration,
        model: clean(x.model),
        effort: clean(x.effort),
        raw: x,
      };
    });
  const choice = valid.sort(
    (a, b) => Number(b.state === 'active') - Number(a.state === 'active') || b.start - a.start,
  )[0];
  if (!choice) return null;
  const { raw, ...value } = choice;
  if (tokens) {
    try {
      value.tokens = tokens(raw);
    } catch {
      value.tokens = null;
    }
  }
  return value;
}
function codex(now = Date.now(), dir = path.join(home, '.codex'), withTokens = false) {
  const { DatabaseSync } = require('node:sqlite');
  let db, turn;
  try {
    db = new DatabaseSync(path.join(dir, 'state_5.sqlite'), { readOnly: true });
    turn = new DatabaseSync(path.join(dir, 'thread_history_1.sqlite'), { readOnly: true });
    for (const handle of [db, turn]) handle.exec('PRAGMA query_only=ON;PRAGMA busy_timeout=100');
    const threads = db
      .prepare(
        "SELECT id, model, reasoning_effort, updated_at_ms FROM threads WHERE archived=0 AND thread_source='user' AND agent_path IS NULL ORDER BY updated_at_ms DESC LIMIT 20",
      )
      .all();
    const last = turn.prepare(
      'SELECT status,started_at,completed_at,duration_ms FROM thread_turns WHERE thread_id=? ORDER BY rollout_ordinal DESC LIMIT 1',
    );
    return best(
      threads.map((t) => {
        const r = last.get(t.id);
        if (!r) return;
        const state =
          { inProgress: 'active', completed: 'done', failed: 'error', interrupted: 'stopped' }[
            r.status
          ] || 'unknown';
        return {
          threadId: t.id,
          state,
          model: t.model,
          effort: t.reasoning_effort,
          start: r.started_at * 1000,
          last: Math.max(t.updated_at_ms || 0, r.started_at * 1000),
          end: r.completed_at * 1000,
          duration: r.duration_ms,
        };
      }),
      now,
      withTokens ? (x) => codexTotals(db, turn, dir, x.threadId) : null,
    );
  } finally {
    turn?.close();
    db?.close();
  }
}
function ingest(s, row) {
  if (row?.isSidechain || !row) return;
  const when = Date.parse(row.timestamp);
  if (!Number.isFinite(when) || row.isMeta) return;
  const m = row.message;
  if (
    row.type === 'user' &&
    !row.toolUseResult &&
    !row.sourceToolAssistantUUID &&
    !row.isCompactSummary &&
    !row.isVisibleInTranscriptOnly &&
    !row.isSynthetic &&
    m?.role === 'user' &&
    !(Array.isArray(m.content) && m.content.some((v) => v?.type === 'tool_result'))
  ) {
    if (row.promptId && row.promptId === s.pid) return;
    const text = typeof m.content === 'string' ? m.content : m.content?.[0]?.text;
    if (
      typeof text === 'string' &&
      /^\s*<(?:local-command-|command-name|system-reminder|task-notification|bash-stdout|bash-stderr|teammate-message)/.test(
        text,
      )
    )
      return;
    if (typeof text === 'string' && text.startsWith('[Request interrupted')) {
      if (s.state === 'active') {
        s.state = 'stopped';
        s.end = when;
      }
      return;
    }
    Object.assign(s, {
      book: s.withTokens ? ledger() : null,
      pid: row.promptId,
      model: '',
      effort: row.perTurnEffort || row.effort || '',
      start: when,
      last: when,
      state: 'active',
      end: null,
      duration: null,
    });
  }
  if (!s.start || when < s.start) return;
  if (row.type === 'assistant') {
    if (s.book) ingestClaude(s.book, row);
    if (m?.model && m.model !== '<synthetic>') s.model = m.model;
    s.effort = row.perTurnEffort || row.effort || s.effort;
    s.last = when;
    if (row.isApiErrorMessage || m?.model === '<synthetic>') {
      s.state = 'error';
      s.end = when;
      return;
    }
    const finished = ['end_turn', 'stop_sequence', 'max_tokens', 'refusal'].includes(
      m?.stop_reason,
    );
    s.state = finished ? 'done' : 'active';
    s.end = finished ? when : null;
  } else if (row.type === 'user' && (row.toolUseResult || row.sourceToolAssistantUUID)) {
    s.last = when;
  } else if (
    row.type === 'system' &&
    ['stop_hook_summary', 'turn_duration'].includes(row.subtype)
  ) {
    if (s.state === 'active') s.state = 'done';
    s.end = s.end || when;
    if (row.subtype === 'turn_duration' && Number.isFinite(row.durationMs))
      s.duration = row.durationMs;
  }
}
const cache = new Map();
// On initial load, cap each tail at 8 MiB. On subsequent scans parse only appended complete lines.
// Cache holds session metadata and offsets, never a copy of the conversation.
function session(file, stat, withTokens) {
  const old = cache.get(file);
  if (old && old.withTokens !== withTokens) {
    cache.delete(file);
    return session(file, stat, withTokens);
  }
  if (old && old.size === stat.size && old.mtime === stat.mtimeMs) return old;
  const append =
    old && stat.size > old.size && stat.size - old.pos < 8388608 && old.birth === stat.birthtimeMs;
  const state = append ? { ...old } : { file, withTokens };
  const from = append ? old.pos : Math.max(0, stat.size - 8388608);
  const buffer = Buffer.alloc(stat.size - from);
  const fd = fs.openSync(file, 'r');
  let n;
  try {
    n = fs.readSync(fd, buffer, 0, buffer.length, from);
  } finally {
    fs.closeSync(fd);
  }
  let pos = 0;
  if (from && !append) {
    const newline = buffer.indexOf(10);
    pos = newline < 0 ? n : newline + 1;
  }
  for (;;) {
    const end = buffer.indexOf(10, pos);
    if (end < 0 || end >= n) break;
    const line = buffer.toString('utf8', pos, end);
    pos = end + 1;
    if (!/"type"\s*:\s*"(?:user|assistant|system)"/.test(line)) continue;
    try {
      ingest(state, JSON.parse(line));
    } catch {
      if (state.book) state.book.partial = true;
    }
  }
  state.pos = from + pos;
  state.size = stat.size;
  state.mtime = stat.mtimeMs;
  state.birth = stat.birthtimeMs;

  cache.set(file, state);
  return state;
}
function claude(
  now = Date.now(),
  dir = path.join(home, '.claude', 'projects'),
  withTokens = false,
) {
  const files = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const sub = path.join(dir, d.name);
    for (const f of fs.readdirSync(sub, { withFileTypes: true })) {
      if (!f.isFile() || !/^[a-f0-9-]{36}\.jsonl$/i.test(f.name)) continue;
      const file = path.join(sub, f.name),
        stat = fs.statSync(file, { throwIfNoEntry: false });
      if (stat?.size > 0) files.push({ file, stat });
    }
  }
  const top = files.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs).slice(0, 12);
  for (const f of cache.keys()) if (!top.some((t) => t.file === f)) cache.delete(f);
  return best(
    top.map(({ file, stat }) => {
      try {
        return session(file, stat, withTokens);
      } catch {
        return null;
      }
    }),
    now,
    withTokens ? (x) => claudeTotals(x.book, x.file) : null,
  );
}
module.exports = { best, codex, claude, ingest, gemini: require('./gemini').gemini };
if (!isMainThread && !workerData?.discovery) {
  const readers = new Map(
    require('./providers').providers.map((p) => [p.id, module.exports[p.session]]),
  );
  parentPort.on('message', ({ providers, tokenRows, profiles }) => {
    for (const p of providers) {
      try {
        const read = readers.get(p);
        parentPort.postMessage({
          p,
          value: read(
            Date.now(),
            require('./accounts').taskDir(p, profiles?.[p]),
            tokenRows.includes(p),
          ),
        });
      } catch {
        parentPort.postMessage({ p, error: true });
      }
    }
    parentPort.postMessage({ ready: true });
  });
}
