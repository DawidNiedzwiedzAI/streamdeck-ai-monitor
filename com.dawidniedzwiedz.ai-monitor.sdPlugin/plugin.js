'use strict';
const { readWeekly } = require('./usage');
const { readMonthly } = require('./meter');
const { Worker } = require('node:worker_threads');
const kinds = new Set(require('./manifest.json').Actions.map((a) => a.UUID));
const { render } = require('./art');

function run(
  args,
  getUsage = readWeekly,
  Socket = WebSocket,
  TaskWorker = Worker,
  getBudget = readMonthly,
) {
  function opt(name) {
    const i = args.indexOf('-' + name);
    return i < 0 ? null : args[i + 1];
  }
  const port = Number(opt('port'));
  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !opt('pluginUUID') ||
    opt('registerEvent') !== 'registerPlugin'
  )
    throw Error('Run from Stream Deck');
  const ws = new Socket('ws://127.0.0.1:' + port);
  const keys = new Map();
  let pulse, timer;
  const init = (read) => ({ read, busy: false, failed: false, misses: 0, next: 0, lastTry: 0 });
  const meters = { o: init(getUsage), c: init(getBudget) };
  const provider = (k) => (k.kind.startsWith('c') ? 'c' : 'o');
  let worker,
    reading = false,
    nextTask = 0;
  const task = { o: {}, c: {} },
    quota = (k) => ['week', 'used', 'reset', 'cleft', 'ccash', 'creset'].includes(k.kind);

  const providers = () => [
    ...new Set([...keys.values()].filter((k) => !quota(k)).map((k) => k.kind[0])),
  ];
  const isTokens = (k) => ['otokens', 'ctokens'].includes(k.kind);
  function scan() {
    const active = providers();
    if (!active.length || reading || Date.now() < nextTask) return;
    nextTask = Date.now() + 2500;
    reading = true;
    if (!worker) {
      const w = (worker = new TaskWorker(require.resolve('./sessions.js')));
      w.on('message', (m) => {
        if (w !== worker) return;
        if (m.ready) {
          reading = false;
          return;
        }
        const t = task[m.p],
          now = Date.now();
        if (m.error && now - t.ok < 12000) return;

        if (!m.error) t.ok = now;
        const old = t.value?.tokens,
          fresh = m.value?.tokens;
        if (
          fresh &&
          old &&
          fresh.total > old.total &&
          m.value.state === 'active' &&
          t.value.start === m.value.start
        ) {
          t.from = old;
          t.changed = now;
        } else if (!fresh || t.value?.start !== m.value?.start || m.value?.state !== 'active')
          t.from = null;
        t.value = m.value;
        paint();
      });
      const detach = () => {
        if (worker === w) {
          worker = null;
          reading = false;
          task.o = {};
          task.c = {};
        }
      };
      w.on('error', detach);
      w.on('exit', detach);
    }
    worker.postMessage({
      providers: active,
      tokenRows: [...keys.values()].filter(isTokens).map(provider),
    });
  }
  function send(obj) {
    if (ws.readyState === 1) ws.send(JSON.stringify(obj));
  }
  ws.addEventListener('open', () => send({ event: opt('registerEvent'), uuid: opt('pluginUUID') }));
  function paint() {
    if (!keys.size || ws.readyState !== 1 || ws.bufferedAmount > 131072) return;
    const now = Date.now();
    const cache = new Map();
    for (const [context, key] of keys) {
      const detail = key.until > now;
      const second = detail && key.until - now <= 5000;
      const id = key.kind + detail + second;
      if (!cache.has(id)) {
        const p = provider(key),
          t = task[p],
          { data, busy, failed } = meters[p];
        const svg = quota(key)
          ? render(key.kind, data, now, { detail, busy, error: failed })
          : render(key.kind, t?.value, now, { detail, second, from: t.from, changed: t.changed });
        cache.set(id, 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
      }
      const image = cache.get(id);
      if (key.last === image) continue;
      send({ event: 'setImage', context, payload: { image, target: 0 } });
      key.last = image;
    }
  }
  async function refresh(p, force = false) {
    const now = Date.now(),
      q = meters[p];
    if (
      ![...keys.values()].some((k) => quota(k) && provider(k) === p) ||
      q.busy ||
      (force ? now - q.lastTry < 30000 : now < q.next)
    )
      return;
    q.lastTry = now;
    q.busy = true;
    paint();
    try {
      q.data = await q.read();
      q.failed = false;
      q.misses = 0;
      q.next = Math.min(q.data.reset + 1000, Date.now() + 300000);
    } catch (e) {
      q.failed = true;
      q.misses++;
      q.next = Date.now() + Math.min(900000, 120000 * Math.pow(2, Math.min(3, q.misses - 1)));
      if (
        ['PLAN', 'NO_LIMIT', 'DISABLED', 'NO_WEEK', 'RESET'].includes(e.message) ||
        (q.data && Date.now() - q.data.readAt >= 1800000)
      )
        q.data = null;
    } finally {
      q.busy = false;
      paint();
    }
  }
  function update() {
    for (const p of ['o', 'c']) refresh(p);
  }
  function stop() {
    clearInterval(pulse);
    clearInterval(timer);
    pulse = timer = null;
    keys.clear();
    if (worker) {
      worker.terminate();
      worker = null;
    }
    reading = false;
    nextTask = 0;
    task.o = {};
    task.c = {};
  }
  ws.addEventListener('message', (e) => {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    const { action, event, context } = msg;
    if (!context || !kinds.has(action)) return;
    if (event === 'willAppear') {
      keys.set(context, { kind: action.split('.').pop(), until: 0 });
      if (!pulse) {
        pulse = setInterval(paint, 125);
        timer = setInterval(() => {
          update();
          scan();
        }, 500);
        for (const q of Object.values(meters))
          if (!q.failed && Date.now() - q.lastTry > 60000) q.next = 0;
      }
      update();
      paint();
      if (!quota(keys.get(context))) setImmediate(scan);
    } else if (event === 'willDisappear') {
      keys.delete(context);
      if (!keys.size) stop();
    } else if (event === 'keyDown' && keys.has(context)) {
      const key = keys.get(context),
        row = provider(key),
        { data, failed } = meters[row];
      if (!quota(key)) {
        if (isTokens(key)) key.until = key.until > Date.now() ? 0 : Date.now() + 10000;
        nextTask = 0;
        scan();
      } else if (key.kind === 'week' || key.kind === 'cleft') {
        key.until = Date.now() + 8500;
        refresh(row, true);
      } else {
        key.until = key.until > Date.now() ? 0 : Date.now() + 8000;
        if (!data || failed || data.reset <= Date.now()) refresh(row, true);
      }
      paint();
    }
  });
  ws.addEventListener('close', stop);
  ws.addEventListener('error', stop);
  return ws;
}
if (require.main === module) run(process.argv);
module.exports = { run };
