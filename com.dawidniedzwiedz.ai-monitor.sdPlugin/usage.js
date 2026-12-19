'use strict';
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn, execFile } = require('node:child_process');
const execute = require('node:util').promisify(execFile);

// Discover the installed Microsoft Store package even after a desktop update.
// Neither the plugin nor this command opens or copies the user's credentials.
let binary;
async function findCodex() {
  if (process.platform === 'darwin') return require('./macos').macBinary('codex');
  if (process.platform !== 'win32') throw Error('PLATFORM');
  if (binary && fs.existsSync(binary)) return binary;
  const ps = path.join(
    process.env.SystemRoot,
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  );
  const query =
    "(Get-AppxPackage -Name 'OpenAI.Codex' | Where-Object { $_.PublisherId -eq '2p2nqsd0c76g0' } | Select-Object -First 1).InstallLocation";
  const { stdout } = await execute(ps, ['-NoProfile', '-NonInteractive', '-Command', query], {
    windowsHide: true,
    timeout: 12000,
  });
  const base = stdout.trim();
  if (
    !path.isAbsolute(base) ||
    !/^OpenAI\.Codex_[^\\\/]+__2p2nqsd0c76g0$/i.test(path.basename(base))
  )
    throw Error('CODEX');
  const exe = path.join(base, 'app', 'resources', 'codex.exe');
  if (!fs.existsSync(exe)) throw Error('CODEX');
  return (binary = exe);
}

// A plan may put the weekly window in either slot. Ignore any other durations.
function weekly(result, now = Date.now()) {
  const limits = result?.rateLimitsByLimitId?.codex ?? result?.rateLimits;
  const w = [limits?.primary, limits?.secondary].find((v) => v?.windowDurationMins === 10080);
  if (!w || !Number.isFinite(w.usedPercent) || w.usedPercent < 0 || !Number.isFinite(w.resetsAt))
    throw Error('NO_WEEK');
  const reset = w.resetsAt * 1000;
  if (reset <= now || reset > now + 8 * 86400000) throw Error('RESET');
  return { left: Math.max(0, 100 - Math.round(w.usedPercent)), reset, readAt: now };
}

function accountStatus(result) {
  const account = result?.account;
  if (account === null) return { signedIn: false };
  if (typeof account?.type !== 'string') throw Error('ACCOUNT');
  return { signedIn: true, plan: account.planType };
}
const readWeekly = (slot) => request(false, slot);
const codexAccount = (slot) => request(true, slot);
async function request(account, slot) {
  const exe = await findCodex();
  return new Promise((resolve, reject) => {
    const child = spawn(exe, ['app-server', '--listen', 'stdio://'], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      cwd: __dirname,
      env: require('./accounts').environment('o', slot),
    });
    let done = false;
    const finish = (error, data) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.stdin.end();
      const stop = setTimeout(() => {
        if (child.exitCode === null) child.kill();
      }, 3000);
      stop.unref();
      child.once('close', () => clearTimeout(stop));
      if (error) reject(error);
      else resolve(data);
    };
    const timer = setTimeout(() => finish(Error('TIMEOUT')), 24000);
    child.once('error', () => {
      binary = undefined;
      finish(Error('CODEX'));
    });
    child.once('close', () => finish(Error('CLOSED')));
    child.stdin.on('error', () => finish(Error('PIPE')));
    const send = (msg) => child.stdin.write(JSON.stringify(msg) + '\n');
    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      if (done) return;
      let m;
      try {
        m = JSON.parse(line);
      } catch {
        return;
      }
      if (m.id !== 1 && m.id !== 2) return;
      if (m.error) return finish(Error('RPC'));
      if (m.id === 1) {
        send({ method: 'initialized' });
        send(
          account
            ? { id: 2, method: 'account/read', params: { refreshToken: false } }
            : { id: 2, method: 'account/rateLimits/read' },
        );
      } else {
        try {
          finish(null, account ? accountStatus(m.result) : weekly(m.result));
        } catch (error) {
          finish(error);
        }
      }
    });
    send({
      id: 1,
      method: 'initialize',
      params: { clientInfo: { name: 'deck_duo', title: 'AI Monitor', version: '1.0.0' } },
    });
  });
}
module.exports = { readWeekly, weekly, codexAccount, accountStatus };
