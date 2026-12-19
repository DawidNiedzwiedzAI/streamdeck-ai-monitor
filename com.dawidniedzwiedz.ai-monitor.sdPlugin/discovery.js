'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { providers } = require('./providers');

// Never send provider account objects or error text through the worker/inspector.
const knownPlans = new Set([
  'free',
  'go',
  'plus',
  'pro',
  'max',
  'team',
  'business',
  'enterprise',
  'edu',
  'ultra',
]);
function planName(plan) {
  const key = typeof plan === 'string' ? plan.toLowerCase() : '';
  return knownPlans.has(key) ? key : null;
}

async function probe(provider, history, now = Date.now()) {
  const info = { login: 'unknown', plan: null, tasks: false, allowance: false };
  try {
    const account = await provider.account();
    if (account?.signedIn === false) return { ...info, login: 'signed out' };
    if (account?.signedIn === true) {
      info.login = 'signed in';
      info.plan = planName(account.plan);
    }
  } catch (e) {
    if (['NO_SIGNED_CLI', 'CODEX', 'SIGNATURE', 'ENOENT', 'PLATFORM'].includes(e.message))
      info.login = 'CLI unavailable';
  }
  let reading;
  if (info.login !== 'CLI unavailable' && provider.read) {
    try {
      reading = await provider.read();
      info.allowance = true;
    } catch {
      // A missing allowance must not disable task history.
    }
  }
  // Old sessions alone do not prove an active subscription.
  try {
    const task = history(now);
    info.tasks =
      !!task &&
      (info.login === 'signed in' ||
        info.allowance ||
        task.state === 'active' ||
        (Number.isFinite(task.start) && now - task.start < 20 * 60000));
  } catch {
    /* Missing or unreadable history is independent of account access. */
  }
  return { ...info, reading };
}
async function inspect(preferences, history, registry = providers) {
  return Object.fromEntries(
    await Promise.all(
      registry.map(async (p) => [
        p.id,
        preferences[p.id] === 'disabled'
          ? { login: 'disabled' }
          : await probe(p, history[p.session]),
      ]),
    ),
  );
}
if (!isMainThread && workerData?.discovery) {
  inspect(workerData.preferences, require('./sessions')).then((result) =>
    parentPort.postMessage(result),
  );
}
function discover(preferences) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: { discovery: true, preferences } });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(Error('Detection timed out'));
    }, 90000);
    worker.once('message', (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    worker.once('error', () => {
      clearTimeout(timer);
      reject(Error('Detection unavailable'));
    });
    worker.once('exit', () => {
      clearTimeout(timer);
      reject(Error('Detection stopped'));
    });
  });
}
module.exports = { probe, inspect, discover };
