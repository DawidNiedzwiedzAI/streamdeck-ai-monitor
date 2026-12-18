'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { add, counter, codexRate, count } = require('./pricing');
const cache = new Map();
const keyOf = (row) => row.thread_id + '/' + row.turn_id;
const identity = (v) => typeof v === 'string' && v.length > 0 && v.length <= 128;

// The SQLite index provides byte boundaries. Reject stale, redirected or unrelated files.
function source(dir, file) {
  if (!file || !path.isAbsolute(file) || !file.endsWith('.jsonl')) return null;
  const resolved = fs.realpathSync.native(file);
  const relative = path.relative(fs.realpathSync.native(dir), resolved);
  if (!['sessions', 'archived_sessions'].includes(relative.split(path.sep)[0])) return null;
  return resolved;
}

function event(s, x, turnId) {
  const p = x.payload;
  if (!p || s.ended) return;
  if (x.type === 'event_msg' && p.type === 'task_started') {
    if (p.turn_id !== turnId) {
      s.ended = true;
      s.sum.partial = true;
      return;
    }
    s.started = true;
    return;
  }
  if (!s.started) return;
  if (x.type === 'turn_context') {
    if (p.turn_id && p.turn_id !== turnId) {
      s.sum.partial = true;
      return;
    }
    if (p.model) s.model = p.model;
  }
  if (x.type === 'event_msg' && p.type === 'task_complete') {
    s.ended = true;
    return;
  }
  if (x.type === 'event_msg' && p.type === 'token_count') {
    const total = p.info?.total_token_usage?.total_tokens;
    const last = p.info?.last_token_usage;
    if (!count(total)) {
      if (last) s.sum.partial = true;
      return;
    }
    if (s.last === total || !total) return;
    // A rate-limit notification may repeat the previous cumulative snapshot.
    // last_token_usage is one model call, not the entire user turn.
    const part = codexRate(s.model, last);
    if (s.last != null && (!part || total - s.last !== part.total)) s.sum.partial = true;
    s.last = total;
    add(s.sum, part);
  }
  if (
    x.type === 'response_item' &&
    ['function_call', 'custom_tool_call'].includes(p.type) &&
    p.name === 'spawn_agent'
  ) {
    if (identity(p.call_id)) s.launches.add(p.call_id);
    else s.sum.partial = true;
  }
  if (
    x.type === 'response_item' &&
    ['function_call_output', 'custom_tool_call_output'].includes(p.type) &&
    s.launches.has(p.call_id)
  ) {
    let v = p.output;
    if (typeof v === 'string') {
      try {
        v = JSON.parse(v);
      } catch {
        return;
      }
    }
    const child = v?.agent_id || v?.agentId;
    if (identity(child)) {
      s.spawned.add(child);
      s.launches.delete(p.call_id);
    }
  }
  if (p.type === 'collab_agent_spawn_end' && identity(p.new_thread_id))
    s.spawned.add(p.new_thread_id);
}
function readTurn(dir, row) {
  const file = source(dir, row.rollout_path);
  if (!file || !count(row.rollout_byte_offset)) return null;
  const stat = fs.statSync(file),
    start = row.rollout_byte_offset;
  const end = Math.min(stat.size, row.rollout_end_byte_offset ?? stat.size);
  if (!count(end) || end <= start) return null;
  const key = keyOf(row);
  let s = cache.get(key);
  if (
    !s ||
    s.file !== file ||
    s.start !== start ||
    s.ino !== stat.ino ||
    end < s.end ||
    (end === s.end && s.mtime !== stat.mtimeMs && row.rollout_end_byte_offset == null)
  ) {
    s = {
      file,
      start,
      pos: start,
      ino: stat.ino,
      model: row.model,
      last: null,
      sum: counter(),
      spawned: new Set(),
      launches: new Set(),
    };
    if (cache.size >= 80) cache.delete(cache.keys().next().value);
    cache.set(key, s);
  }
  // Catch up on a large turn in bounded chunks. Leave a split line for the next read.
  for (let chunk = 0; chunk < 4 && end !== s.end && !s.ended; chunk++) {
    const limit = 8 * 1024 * 1024;
    const length = Math.min(end - s.pos, limit);
    const buffer = Buffer.alloc(length);
    const fd = fs.openSync(file, 'r');
    let n;
    try {
      n = fs.readSync(fd, buffer, 0, length, s.pos);
    } finally {
      fs.closeSync(fd);
    }
    let pos = 0;
    while (pos < n) {
      let newline = buffer.indexOf(10, pos);
      if (newline < 0 || newline >= n) {
        if (row.rollout_end_byte_offset === s.pos + n) newline = n;
        else break;
      }
      const line = buffer.toString('utf8', pos, newline);
      pos = Math.min(n, newline + 1);
      if (s.skip) {
        s.skip = false;
        continue;
      }
      if (
        !s.launches.size &&
        /"type"\s*:\s*"response_item"/.test(line.slice(0, 128)) &&
        !line.includes('spawn_agent')
      )
        continue;
      if (
        !/task_started|task_complete|turn_context|token_count|spawn_agent|collab_agent_spawn_end|function_call_output|custom_tool_call_output/.test(
          line,
        )
      )
        continue;
      try {
        event(s, JSON.parse(line), row.turn_id);
      } catch {
        s.sum.partial = true;
      }
    }
    if (!pos && n === limit) {
      pos = n;
      s.skip = true;
      s.sum.partial = true;
    }
    s.pos += pos;
    s.end = s.pos < end && n === limit ? s.pos : end;
    s.mtime = stat.mtimeMs;
  }
  if (!s.started) return null;
  const partial =
    s.sum.partial || (!s.ended && s.pos < end) || row.rollout_end_byte_offset > stat.size;
  return { sum: { ...s.sum, partial }, spawned: new Set(s.spawned), pending: s.launches.size };
}

function codexTotals(db, history, dir, parentId) {
  const summary = counter();
  const thread = db.prepare('SELECT rollout_path,model FROM threads WHERE id=?');
  const query =
    'SELECT thread_id,turn_id,root_turn_id,started_at,completed_at,status,rollout_byte_offset,rollout_end_byte_offset FROM thread_turns WHERE thread_id=?';
  const root = history.prepare(query + ' ORDER BY rollout_ordinal DESC LIMIT 1').get(parentId);
  if (!root) return null;
  const turns = history.prepare(query + ' ORDER BY rollout_ordinal ASC LIMIT 257');
  const table = (d, name) =>
    !!d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const edges =
    table(db, 'thread_spawn_edges') &&
    db.prepare(
      'SELECT child_thread_id AS id FROM thread_spawn_edges WHERE parent_thread_id=? LIMIT 65',
    );
  const actions =
    table(history, 'thread_items') &&
    history.prepare(
      "SELECT json_extract(item_json,'$.tool') tool,json_extract(item_json,'$.receiverThreadIds') ids FROM thread_items WHERE thread_id=? AND turn_id=? AND item_type='collabAgentToolCall' AND json_valid(item_json)",
    );
  const seen = new Set(),
    agents = new Set();
  function visit(row, depth) {
    const key = keyOf(row);
    if (seen.has(key)) return;
    if (depth > 12 || seen.size >= 256) {
      summary.partial = true;
      return;
    }
    seen.add(key);
    const threadInfo = thread.get(row.thread_id);
    let current;
    try {
      current = threadInfo && readTurn(dir, { ...row, ...threadInfo });
    } catch {}
    if (!current) {
      summary.partial = true;
      return;
    }
    add(summary, current.sum);
    if (depth && !current.sum.calls) summary.partial = true;
    if (depth && row.status === 'inProgress') summary.partial = true;
    const known = current.spawned;
    const sent = new Set();
    if (actions) {
      for (const a of actions.all(row.thread_id, row.turn_id)) {
        if (!['spawnAgent', 'spawn_agent', 'sendInput', 'send_input'].includes(a.tool)) continue;
        let ids;
        try {
          ids = JSON.parse(a.ids);
        } catch {}
        if (!Array.isArray(ids) || !ids.length) {
          summary.partial = true;
          continue;
        }
        for (const id of ids.filter(identity)) (a.tool.startsWith('spawn') ? known : sent).add(id);
      }
    }
    if (current.pending) summary.partial = true;
    const children = edges ? edges.all(row.thread_id).map((c) => c.id) : [];
    if (children.length > 64) summary.partial = true;
    const targets = new Set([...known, ...sent, ...children]);
    let checked = 0;
    for (const id of targets) {
      if (++checked > 64) {
        summary.partial = true;
        break;
      }
      const records = turns.all(id);
      const active = records.filter(
        (t) =>
          t.started_at >= row.started_at && (!row.completed_at || t.started_at <= row.completed_at),
      );
      const matched = records.filter(
        (t) => t.root_turn_id === root.turn_id || t.root_turn_id === row.turn_id,
      );
      let related = matched;
      if (!matched.length && known.has(id) && records.length === 1 && active.length === 1)
        related = active;
      if (records.length > 256) summary.partial = true;
      if (!related.length) {
        // A temporal overlap alone cannot prove which prompt started the agent.
        if (known.has(id) || sent.has(id) || active.length) summary.partial = true;
        continue;
      }
      if (active.some((t) => !related.includes(t))) summary.partial = true;
      agents.add(id);
      for (const t of related) visit(t, depth + 1);
    }
  }
  visit(root, 0);
  summary.agents = agents.size;
  return summary;
}
module.exports = { codexTotals };
