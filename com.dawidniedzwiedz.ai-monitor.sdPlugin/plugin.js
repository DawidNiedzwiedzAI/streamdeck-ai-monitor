'use strict';
const { createSetup, isLive } = require('./setup');
const { catalog, providers } = require('./providers');
const { Worker } = require('node:worker_threads');
const kinds = new Set(require('./manifest.json').Actions.map((a) => a.UUID));
const { render } = require('./art');

function run(args, getUsage, Socket = WebSocket, TaskWorker = Worker, getBudget, detect) {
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
  const overrides = { o: getUsage, c: getBudget };
  const meters = Object.fromEntries(providers.map((p) => [p.id, init(overrides[p.id] || p.read)]));
  const provider = (k) => catalog.get(k.kind)?.provider;
  const quota = (k) => catalog.get(k.kind)?.group === 'allowance';
  const isTokens = (k) => catalog.get(k.kind)?.role === 'tokens';
  let worker,
    reading = false,
    nextTask = 0;
  const task = Object.fromEntries(providers.map((p) => [p.id, {}]));
  const activeProviders = () => [
    ...new Set([...keys.values()].filter((k) => k.kind && !quota(k)).map(provider)),
  ];
  const plugin = opt('pluginUUID');
  let devices = [];
  try {
    devices = JSON.parse(opt('info'))?.devices || [];
  } catch {}
  const setup = createSetup({
    plugin,
    keys,
    send,
    detect,
    devices,
    change: rebind,
    seed(id, data) {
      const q = meters[id];
      if (q && !q.busy)
        Object.assign(q, {
          data,
          failed: false,
          misses: 0,
          lastTry: Date.now(),
          next: Math.min(data.reset + 1000, Date.now() + 300000),
        });
    },
  });
  function dropWorker() {
    const old = worker;
    worker = null;
    old?.terminate();
    reading = false;
    nextTask = 0;
    for (const { id } of providers) task[id] = {};
  }
  function rebind() {
    let changed = false;
    for (const key of keys.values()) {
      const kind = setup.resolve(key);
      if (kind !== key.kind) {
        key.kind = kind;
        key.until = 0;
        changed = true;
      }
    }
    for (const { id } of providers) if (!setup.enabled(id)) meters[id] = init(meters[id].read);
    if (changed) dropWorker();
    if (keys.size) {
      update();
      paint();
      if (changed) setImmediate(scan);
    }
  }
  function scan() {
    const active = activeProviders();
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
        if (!activeProviders().includes(m.p)) return;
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
          for (const { id } of providers) task[id] = {};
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
  ws.addEventListener('open', () => {
    send({ event: opt('registerEvent'), uuid: plugin });
    send({ event: 'getGlobalSettings', context: plugin });
  });
  function paint() {
    if (!keys.size || ws.readyState !== 1 || ws.bufferedAmount > 131072) return;
    const now = Date.now();
    const cache = new Map();
    for (const [context, key] of keys) {
      const detail = key.until > now;
      const second = detail && key.until - now <= 5000;
      const id =
        (key.kind ||
          (isLive(key) && key.action !== 'scan'
            ? 'dark'
            : 'status-' + key.action + (key.settings.turnPage ?? ''))) +
        detail +
        second;
      if (!cache.has(id)) {
        if (!key.kind) {
          cache.set(
            id,
            'data:image/svg+xml;base64,' + Buffer.from(setup.status(key, now)).toString('base64'),
          );
        } else {
          const p = provider(key),
            t = task[p],
            { data, busy, failed } = meters[p];
          const svg = quota(key)
            ? render(key.kind, data, now, { detail, busy, error: failed })
            : render(key.kind, t?.value, now, { detail, second, from: t.from, changed: t.changed });
          cache.set(id, 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
        }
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
    for (const { id } of providers) refresh(id);
  }
  function stop() {
    clearInterval(pulse);
    clearInterval(timer);
    pulse = timer = null;
    keys.clear();
    dropWorker();
  }
  ws.addEventListener('message', (e) => {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    const { action, event, context } = msg;
    if (setup.handle(msg)) return;
    if (!context || !kinds.has(action)) return;
    if (event === 'willAppear') {
      const entry = {
        action: action.split('.').pop(),
        device: msg.device,
        settings: msg.payload?.settings || {},
        until: 0,
      };
      entry.kind = setup.resolve(entry);
      keys.set(context, entry);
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
      if (entry.kind && !quota(entry)) setImmediate(scan);
      setup.first();
      setup.notify();
    } else if (event === 'willDisappear') {
      keys.delete(context);
      setup.forget(context);
      if (!keys.size) stop();
      else if (worker && !activeProviders().length) dropWorker();
    } else if (event === 'keyDown' && keys.has(context)) {
      const key = keys.get(context);
      if (key.action === 'scan') return void setup.scan(context);
      if (key.action === 'setup') return void setup.scan(context, true);
      if (!key.kind) return setup.changePage(key);
      const row = provider(key),
        { data, failed } = meters[row];
      if (!quota(key)) {
        if (isTokens(key)) key.until = key.until > Date.now() ? 0 : Date.now() + 10000;
        nextTask = 0;
        scan();
      } else if (catalog.get(key.kind).role === 'remaining') {
        key.until = Date.now() + 8500;
        refresh(row, true);
      } else {
        key.until = key.until > Date.now() ? 0 : Date.now() + 8000;
        if (!data || failed || data.reset <= Date.now()) refresh(row, true);
      }
      paint();
    }
  });
  const shutdown = () => {
    setup.end();
    stop();
  };
  ws.addEventListener('close', shutdown);
  ws.addEventListener('error', shutdown);
  return ws;
}
if (require.main === module) run(process.argv);
module.exports = { run };
