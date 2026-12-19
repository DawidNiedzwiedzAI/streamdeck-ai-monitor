'use strict';
const fs = require('node:fs/promises');
const { join } = require('node:path');
const { homedir } = require('node:os');
const { execFile, spawn } = require('node:child_process');
const execute = require('node:util').promisify(execFile);
const exe = join(homedir(), '.local', 'bin', 'claude.exe');
let trustedStamp;
async function verifiedBinary() {
  if (process.platform === 'darwin') return require('./macos').macBinary('claude');
  if (process.platform !== 'win32') throw Error('PLATFORM');
  const stat = await fs.stat(exe);
  const stamp = [stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs].join(':');
  if (stamp !== trustedStamp) {
    // Fixed literal command: no keys, profile values, or other user data in it.
    const ps = join(
      process.env.SystemRoot,
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe',
    );
    const check = String.raw`$ErrorActionPreference='Stop'
$s=Get-AuthenticodeSignature -LiteralPath (Join-Path $env:USERPROFILE '.local\bin\claude.exe')
if($s.Status -ne 'Valid' -or $s.SignerCertificate.GetNameInfo('SimpleName',$false) -ne 'Anthropic, PBC'){exit 1}
Write-Output 'OK'`;
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (k.toLowerCase() === 'psmodulepath') delete env[k];
    env.PSModulePath = join(
      process.env.SystemRoot,
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'Modules',
    );
    const { stdout } = await execute(ps, ['-NoProfile', '-NonInteractive', '-Command', check], {
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 16384,
      env,
    });
    if (stdout.trim() !== 'OK') throw Error('SIGNATURE');
    trustedStamp = stamp;
  }
  return exe;
}

// Anthropic resets monthly Enterprise limits on the first day at 00:00 UTC.
function nextMonth(now) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}
function decode(result, now = Date.now()) {
  const rates = result?.rate_limits;
  if (!rates || result.rate_limits_available === false) throw Error('NO_DATA');
  const plan = String(result.subscription_type || '').toLowerCase();
  // CLI releases may supply a timestamp as ISO text or Unix seconds.
  const seven = rates.seven_day;
  const usedPercent = seven?.utilization ?? seven?.used_percentage;
  const stamp = seven?.resets_at;
  const ends = typeof stamp === 'number' ? stamp * 1000 : Date.parse(stamp);
  const weekly =
    Number.isFinite(usedPercent) &&
    usedPercent >= 0 &&
    usedPercent <= 100 &&
    ends > now &&
    ends <= now + 8 * 86400000
      ? { weekly: true, left: 100 - usedPercent, reset: ends, readAt: now }
      : null;
  if (plan && plan !== 'enterprise') {
    if (weekly && plan !== 'free') return weekly;
    throw Error('PLAN');
  }
  if (!plan && weekly) return weekly;
  const extra = rates.extra_usage,
    spend = rates.spend;
  if (extra?.is_enabled === false || spend?.enabled === false) {
    if (weekly) return weekly;
    throw Error('DISABLED');
  }
  let used, limit;
  if (extra?.currency === 'USD' && extra.decimal_places === 2 && extra.monthly_limit != null) {
    used = extra.used_credits;
    limit = extra.monthly_limit;
  } else if (
    spend?.used?.currency === 'USD' &&
    spend?.limit?.currency === 'USD' &&
    spend.used.exponent === 2 &&
    spend.limit.exponent === 2
  ) {
    used = spend.used.amount_minor;
    limit = spend.limit.amount_minor;
  }
  if (!Number.isSafeInteger(limit) || limit <= 0 || !Number.isSafeInteger(used) || used < 0) {
    if (weekly) return weekly;
    throw Error('NO_LIMIT');
  }
  const remaining = Math.max(0, limit - used);
  return {
    remaining,
    limit,
    used,
    left: (remaining * 100) / limit,
    readAt: now,
    reset: nextMonth(now),
  };
}

// The official Anthropic binary owns authentication. The only request is get_usage.
// No prompts, keys, or network endpoints are needed by this adapter.
async function readMonthly(slot) {
  const binary = await verifiedBinary();
  return new Promise((resolve, reject) => {
    const args = [
      '--safe-mode',
      '-p',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--verbose',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--no-chrome',
      '--tools',
      '',
    ];
    const p = spawn(binary, args, {
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
      cwd: __dirname,
      env: require('./accounts').environment('c', slot),
    });
    let done = false;
    const timer = setTimeout(() => finish(Error('TIMEOUT')), 27000);
    function finish(err, data) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      p.stdin.end();
      const close = setTimeout(() => {
        if (p.exitCode === null) p.kill();
      }, 3500);
      close.unref();
      p.once('close', () => clearTimeout(close));
      if (err) reject(err);
      else resolve(data);
    }
    p.once('error', () => finish(Error('START')));
    p.once('close', () => finish(Error('CLOSED')));
    p.stdin.on('error', () => finish(Error('PIPE')));
    require('node:readline')
      .createInterface({ input: p.stdout })
      .on('line', (line) => {
        if (done) return;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          return;
        }
        if (msg.type !== 'control_response' || msg.response?.request_id !== 'usage') return;
        if (msg.response.subtype !== 'success') return finish(Error('UNAVAILABLE'));
        try {
          finish(null, decode(msg.response.response));
        } catch (error) {
          finish(error);
        }
      });
    p.stdin.write(
      JSON.stringify({
        type: 'control_request',
        request_id: 'usage',
        request: { subtype: 'get_usage', skip_behaviors: true },
      }) + '\n',
    );
  });
}
function accountStatus(stdout) {
  const data = JSON.parse(stdout);
  if (typeof data.loggedIn !== 'boolean') throw Error('ACCOUNT');
  return { signedIn: data.loggedIn, plan: data.subscriptionType };
}
async function claudeAccount(slot) {
  const binary = await verifiedBinary();
  const result = await execute(binary, ['auth', 'status', '--json'], {
    cwd: __dirname,
    env: require('./accounts').environment('c', slot),
    windowsHide: true,
    timeout: 14000,
    maxBuffer: 65536,
  }).catch((e) => {
    if (e.code === 1 && e.stdout) return { stdout: e.stdout };
    throw Error('ACCOUNT');
  });
  return accountStatus(result.stdout);
}
module.exports = { readMonthly, decode, nextMonth, claudeAccount, accountStatus };
