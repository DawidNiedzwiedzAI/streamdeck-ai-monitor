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
// Match Codex's display names without forwarding arbitrary account values.
// https://github.com/openai/codex/blob/main/codex-rs/protocol/src/auth.rs
const codexProPlans = new Map([
  ['prolite', 'Pro'],
  ['pro', 'Pro (More)'],
  ['promax', 'Pro (Max)'],
]);
function planName(plan, providerId) {
  const key = typeof plan === 'string' ? plan.toLowerCase() : '';
  if (providerId === 'o' && codexProPlans.has(key)) return codexProPlans.get(key);
  return knownPlans.has(key) ? key : null;
}

async function probe(provider, history, now = Date.now()) {
  const info = { login: 'unknown', plan: null, tasks: false, allowance: false };
  try {
    const account = await provider.account();
    if (account?.signedIn === false) return { ...info, login: 'signed out' };
    if (account?.signedIn === true) {
      info.login = 'signed in';
      info.plan = planName(account.plan, provider.id);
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
async function inspectProfiles(
  preferences,
  history,
  registry = providers,
  profiles = require('./accounts'),
) {
  // Extra roots are local opt-ins. Never infer accounts from chat history.
  return Object.fromEntries(
    await Promise.all(
      registry.map(async (p) => {
        if (preferences[p.id] === 'disabled') return [p.id, { login: 'disabled' }];
        const records = await Promise.all(
          profiles.availableSlots(p.id).map(async (slot) => {
            const primary = slot === 'default';
            let account;
            if (!primary) {
              try {
                account = await p.account(slot);
              } catch {
                return;
              }
              if (!account?.signedIn) return;
            }
            const result = await probe(
              { id: p.id, account: () => account || p.account(slot), read: () => p.read(slot) },
              (now) => history[p.session](now, profiles.taskDir(p.id, slot)),
            );
            return { ...result, slot };
          }),
        );
        const [main, ...extra] = records;
        return [p.id, { ...main, extra: extra.filter(Boolean) }];
      }),
    ),
  );
}
if (!isMainThread && workerData?.discovery) {
  inspectProfiles(workerData.preferences, require('./sessions')).then((result) =>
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
module.exports = { probe, inspect, inspectProfiles, discover };
