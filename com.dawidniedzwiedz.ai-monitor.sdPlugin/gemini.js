'use strict';
const fs = require('node:fs');
const { geminiRate, counter, add, count } = require('./pricing');
const { join, win32 } = require('node:path');
const { homedir } = require('node:os');
const execute = require('node:util').promisify(require('node:child_process').execFile);

// Use only the vendor installation path and a verified native executable.
async function windowsBinary(env = process.env, verify = execute) {
  if (!env.LOCALAPPDATA || !env.SystemRoot) throw Error('PLATFORM');
  const file = win32.join(env.LOCALAPPDATA, 'agy', 'bin', 'agy.exe');
  const command = win32.join(
    env.SystemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  const script = String.raw`$ErrorActionPreference='Stop'
$s=Get-AuthenticodeSignature -LiteralPath (Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe')
if($s.Status -ne 'Valid' -or $s.SignerCertificate.GetNameInfo('SimpleName',$false) -ne 'Google LLC'){exit 1}
Write-Output 'OK'`;
  const clean = { ...env };
  for (const k of Object.keys(clean)) if (k.toLowerCase() === 'psmodulepath') delete clean[k];
  clean.PSModulePath = win32.join(win32.dirname(command), 'Modules');
  const result = await verify(command, ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
    timeout: 16000,
    maxBuffer: 16384,
    env: clean,
  }).catch(() => {
    throw Error('SIGNATURE');
  });
  if (result.stdout.trim() !== 'OK') throw Error('SIGNATURE');
  return file;
}
async function invoke(args, slot) {
  let binary;
  if (process.platform === 'darwin') binary = await require('./macos').macBinary('gemini');
  else if (process.platform === 'win32') binary = await windowsBinary();
  else throw Error('PLATFORM');
  return execute(binary, args, {
    cwd: __dirname,
    windowsHide: true,
    timeout: 23000,
    maxBuffer: 262144,
    env: { ...require('./accounts').environment('g', slot), AGY_CLI_DISABLE_AUTO_UPDATE: 'true' },
  });
}
async function geminiAccount(slot) {
  try {
    await invoke(['login', '--status'], slot);
    return { signedIn: true };
  } catch (e) {
    if (e.code === 1 && /not signed in/i.test(e.stderr || e.stdout || ''))
      return { signedIn: false };
    throw Error(
      ['SIGNATURE', 'NO_SIGNED_CLI', 'PLATFORM'].includes(e.message) ? e.message : 'ACCOUNT',
    );
  }
}
function weekly(d, now = Date.now()) {
  const groups = d?.command?.data?.groups;
  if (d?.status !== 'SUCCESS' || d?.command?.name !== 'usage' || !Array.isArray(groups))
    throw Error('NO_WEEK');
  for (const group of groups) {
    if (!Array.isArray(group?.buckets)) continue;
    for (const bucket of group.buckets) {
      if (bucket?.id !== 'gemini-weekly' || bucket.window !== 'weekly' || bucket.disabled) continue;
      const f = bucket.remaining_fraction;
      if (!Number.isFinite(f) || f < 0 || f > 1) throw Error('NO_WEEK');
      const reset = Date.parse(bucket.reset_time);
      if (!Number.isFinite(reset) || reset <= now || reset > now + 8 * 86400000)
        throw Error('RESET');
      return { left: f * 100, reset, readAt: now };
    }
  }
  throw Error('NO_WEEK');
}
async function readGemini(slot) {
  const { stdout } = await invoke(['usage', '--json'], slot);
  return weekly(JSON.parse(stdout));
}

const cache = new Map();
const maxBytes = 8 * 1024 * 1024;
function modelInfo(id) {
  if (typeof id !== 'string' || !/^gemini-[a-z0-9.-]{1,80}$/i.test(id)) return null;
  const name = id.toLowerCase();
  const suffix = name.match(/-(none|minimal|low|medium|high|xhigh|max)$/);
  return {
    model: name.slice(0, suffix ? -suffix[0].length : undefined),
    effort: suffix?.[1] || '',
  };
}
function parse(text, mtime, now, withTokens = false) {
  let turn,
    last,
    model,
    partial = false;
  const calls = new Map();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      partial = true;
      continue;
    }
    const when = Date.parse(row?.created_at);
    if (!Number.isFinite(when) || when > now + 2000) continue;
    if (row.type === 'USER_INPUT') {
      turn = row.source === 'USER_EXPLICIT' ? { start: when } : null;
      model = null;
      last = null;
      partial = false;
      calls.clear();
      continue;
    }
    if (!turn || when < turn.start) continue;
    last = row;
    if (row.source !== 'MODEL' || row.type !== 'PLANNER_RESPONSE') continue;
    const current = modelInfo(row.model);
    if (typeof row.model === 'string') model = current;
    if (!withTokens) continue;
    // Price this step with its own model, even if a later step uses a different one.
    const usage = geminiRate(current?.model, row);
    if (!count(row.step_index) || !usage) {
      partial = true;
      continue;
    }
    calls.set(row.step_index, usage);
  }
  if (!turn || !model) return null;
  const end = Math.max(turn.start, Date.parse(last.created_at), Math.min(mtime, now));
  const state = ['ERROR', 'FAILED'].includes(last.status)
    ? 'error'
    : ['CANCELLED', 'CANCELED', 'STOPPED'].includes(last.status)
      ? 'stopped'
      : last.type === 'PLANNER_RESPONSE' && last.status === 'DONE'
        ? 'done'
        : now - end > 1200000
          ? 'unknown'
          : 'active';
  const value = {
    ...turn,
    state,
    ...model,
    duration: ['active', 'unknown'].includes(state) ? null : end - turn.start,
  };
  if (withTokens && calls.size) {
    const totals = counter();
    for (const item of calls.values()) add(totals, item);
    const { input, output, read, total, usd } = totals;
    if (count(total))
      value.tokens = { input, output, read, total, usd, calls: calls.size, partial };
  }
  return value;
}
function gemini(
  now = Date.now(),
  base = join(homedir(), '.gemini', 'antigravity-cli', 'brain'),
  withTokens = false,
) {
  const recent = [];
  for (const d of fs.readdirSync(base, { withFileTypes: true })) {
    if (!d.isDirectory() || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(d.name))
      continue;
    try {
      const file = join(base, d.name, '.system_generated', 'logs', 'transcript.jsonl');
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || !stat.size) continue;
      if (
        fs.realpathSync(file) !==
        join(fs.realpathSync(base), d.name, '.system_generated', 'logs', 'transcript.jsonl')
      )
        continue;
      recent.push({ file, stat });
    } catch {
      /* Conversations without a transcript are normal. */
    }
  }
  const top = recent.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs).slice(0, 12);
  for (const file of cache.keys()) if (!top.some((t) => t.file === file)) cache.delete(file);
  const values = [];
  for (const { file, stat } of top) {
    try {
      const stamp = [stat.ino, stat.size, stat.mtimeMs, withTokens].join(':');
      let record = cache.get(file);
      if (!record || record.stamp !== stamp) {
        const from = Math.max(0, stat.size - maxBytes);
        const bytes = Buffer.alloc(stat.size - from);
        const fd = fs.openSync(file, 'r');
        let text;
        try {
          const n = fs.readSync(fd, bytes, 0, bytes.length, from);
          text = bytes.toString('utf8', 0, n);
        } finally {
          fs.closeSync(fd);
        }
        if (from) text = text.slice(text.indexOf('\n') + 1);
        record = { stamp, value: parse(text, stat.mtimeMs, now, withTokens) };
        cache.set(file, record);
      }
      const v = record.value;
      if (v)
        values.push(
          v.state === 'active' && now - stat.mtimeMs > 1200000 ? { ...v, state: 'unknown' } : v,
        );
    } catch {
      /* Skip a concurrently replaced file. */
    }
  }
  return (
    values.sort(
      (a, b) => Number(b.state === 'active') - Number(a.state === 'active') || b.start - a.start,
    )[0] || null
  );
}
module.exports = { gemini, parse, weekly, geminiAccount, readGemini, windowsBinary };
