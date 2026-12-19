'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { setImmediate: next } = require('node:timers/promises');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { providers, catalog, selectKeys, modes } = require(dir + 'providers');
const { probe, inspect, discover } = require(dir + 'discovery');
const { target, ordered, saved } = require(dir + 'setup');
const { run } = require(dir + 'plugin');
const manifest = require(dir + 'manifest.json');
const { unpack } = require('../scripts/verify-package.cjs');
const { buildProfile, layouts } = require('../scripts/profile.cjs');
const signedIn = async () => ({ signedIn: true, plan: 'pro' });
const deny = async () => {
  throw Error('PLAN');
};
const task = () => ({ start: 1000, state: 'done' });
const quota = { left: 35, reset: Date.now() + 3600000, readAt: Date.now() };
const full = { login: 'signed in', allowance: true, tasks: true };
const auto = modes();
const all = Array.from(catalog.keys());
test('Account adapters keep sign-in and plan only, including signed out and API-key users', () => {
  const codex = require(dir + 'usage').accountStatus;
  const claude = require(dir + 'meter').accountStatus;
  assert.deepEqual(codex({ account: { type: 'chatgpt', planType: 'plus', email: 'secret' } }), {
    signedIn: true,
    plan: 'plus',
  });
  assert.deepEqual(codex({ account: null }), { signedIn: false });
  assert.equal(codex({ account: { type: 'apikey' } }).signedIn, true);
  assert.throws(() => codex({}));
  assert.deepEqual(
    claude(JSON.stringify({ loggedIn: true, email: 'secret', subscriptionType: 'max' })),
    { signedIn: true, plan: 'max' },
  );
  assert.equal(claude('{"loggedIn":false}').signedIn, false);
  assert.throws(() => claude('{}'));
});
test('Only Codex maps known Pro plan identifiers to public display names', async () => {
  const check = (id, plan) =>
    probe({ id, account: async () => ({ signedIn: true, plan }), read: async () => quota }, task);
  for (const [plan, label] of [
    ['prolite', 'Pro'],
    ['PRO', 'Pro (More)'],
    ['proMax', 'Pro (Max)'],
  ]) {
    const result = await check('o', plan);
    assert.equal(result.plan, label);
    assert.deepEqual(selectKeys({ o: result }, auto), all.slice(0, 7));
  }
  assert.equal((await check('c', 'pro')).plan, 'pro');
  assert.equal((await check('c', 'prolite')).plan, null);
  assert.equal((await check('o', 'unrecognized')).plan, null);
});
test('A provider can expose tasks without a supported plan, or limits without task files', async () => {
  const tasks = await probe({ account: signedIn, read: deny }, task);
  assert.deepEqual(selectKeys({ c: tasks }, auto), ['cmodel', 'ceffort', 'ctime', 'ctokens']);
  const limits = await probe({ account: signedIn, read: async () => quota }, () => {
    throw Error('no files');
  });
  assert.deepEqual(selectKeys({ o: limits }, auto), ['week', 'used', 'reset']);
  assert.equal(limits.reading, quota);
  assert.equal(tasks.plan, 'pro');
});
test('Signed out excludes even recent history. Unknown login cannot activate stale sessions', async () => {
  let touched = false;
  const out = await probe(
    {
      account: async () => ({ signedIn: false }),
      read: () => {
        touched = true;
      },
    },
    () => {
      touched = true;
    },
  );
  assert.equal(touched, false);
  assert.equal(out.login, 'signed out');
  const missing = {
    account: async () => {
      throw Error('NO_SIGNED_CLI');
    },
    read: () => {
      touched = true;
    },
  };
  assert.equal((await probe(missing, task)).tasks, false);
  assert.equal((await probe(missing, () => ({ start: Date.now(), state: 'done' }))).tasks, true);
  assert.equal(touched, false);
});
test('Disabled means no account lookup, quota request or task read. Enabled reserves seven keys', async () => {
  let touched = 0;
  const attempt = () => {
    touched++;
    return {};
  };
  const settings = modes({ o: 'disabled', c: 'enabled', x: 'invalid' });
  assert.deepEqual(settings, { o: 'disabled', c: 'enabled', g: 'auto' });
  const result = await inspect(settings, { sample: attempt }, [
    { id: 'o', session: 'sample', account: attempt, read: attempt },
  ]);
  assert.equal(touched, 0);
  assert.deepEqual(selectKeys(result, settings), all.slice(7, 14));
  assert.deepEqual(await discover(modes({ o: 'disabled', c: 'disabled', g: 'disabled' })), {
    o: { login: 'disabled' },
    c: { login: 'disabled' },
    g: { login: 'disabled' },
  });
});
test('Another provider can supply tasks independently without borrowing a quota reader', async () => {
  const other = {
    id: 'third',
    session: 'future',
    account: async () => ({ signedIn: true, plan: 'sensitive' }),
    tasks: ['thirdTime'],
    allowance: [],
  };
  const result = await inspect({}, { future: task }, [other]);
  assert.equal(result.third.plan, null);
  assert.deepEqual(selectKeys(result, {}, [other]), ['thirdTime']);
  assert.equal(catalog.get('unregistered'), undefined);
});
test('Every capability combination has an exact size on both devices, preserving full rows', () => {
  const counts = new Set();
  for (let bits = 0; bits < 16; bits++) {
    const result = {
      o: { allowance: bits & 1, tasks: bits & 2 },
      c: { allowance: bits & 4, tasks: bits & 8 },
    };
    const keys = ordered(selectKeys(result, auto));
    assert.equal(
      keys.length,
      (bits & 1 ? 3 : 0) + (bits & 2 ? 4 : 0) + (bits & 4 ? 3 : 0) + (bits & 8 ? 4 : 0),
    );
    counts.add(keys.length);
    for (const type of [2, 0]) assert.ok(target(type, keys.length));
    assert.equal(target(1, keys.length), undefined);
    if ([10, 11].includes(keys.length))
      assert.equal(new Set(keys.slice(0, 7).map((k) => catalog.get(k).provider)).size, 1);
  }
  assert.deepEqual(
    [...counts].sort((a, b) => a - b),
    [0, 3, 4, 6, 7, 8, 10, 11, 14],
  );
  assert.deepEqual(
    saved({ layouts: { 4: ['cmodel', 'cmodel', 'ctime', 'ctokens'], 1: ['secret'] } }).layouts,
    {},
  );
});
test('Start profiles and compact templates use unique, in-bounds slots', async () => {
  assert.equal(manifest.PropertyInspectorPath, 'settings.html');
  assert.deepEqual(
    manifest.Profiles.filter((p) => p.AutoInstall)
      .map((p) => p.DeviceType)
      .sort(),
    [0, 2],
  );
  assert.equal(manifest.Actions.find((a) => a.UUID.endsWith('.slot')).VisibleInActionsList, false);
  for (const [layout, { size, type, name }] of Object.entries(layouts)) {
    if (size === undefined) continue;
    const files = await unpack(await buildProfile(layout));
    const pages = [...files.values()]
      .map((x) => JSON.parse(x))
      .filter((p) => p.Controllers?.[0].Actions);
    assert.equal(pages.length, type === 0 && size > 15 ? 2 : 1);
    const items = pages.flatMap((page, i) => {
      const keys = page.Controllers[0].Actions;
      if (pages.length === 2) {
        assert.deepEqual(keys['4,2'].Settings, { size, turnPage: 1 - i });
        delete keys['4,2'];
      }
      return Object.entries(keys);
    });
    if (layout === 'xl-start') {
      const actions = pages[0].Controllers[0].Actions;
      assert.equal(items.length, 22);
      assert.equal(new Set(items.map(([, a]) => a.ActionID)).size, 22);
      assert.equal(actions['3,3'].UUID, manifest.UUID + '.scan');
      assert.equal(name, 'AI Monitor XL Live');
      assert.equal(target(2, 0), name);
      for (const [i, kind] of all.entries()) {
        const a = actions[(i % 7) + ',' + Math.floor(i / 7)];
        assert.equal(a.UUID, manifest.UUID + '.' + kind);
        assert.deepEqual(a.Settings, { live: true });
      }
      continue;
    }
    assert.equal(items.length, size || 1);
    assert.equal(target(type, size, ['gmodel']), name);
    assert.equal(new Set(items.map(([, a]) => a.ActionID)).size, items.length);
    for (const [i, [position, a]] of items.entries()) {
      const [x, y] = position.split(',').map(Number);
      assert.ok(x >= 0 && y >= 0 && x < (type === 2 ? 8 : 5) && y < (type === 2 ? 4 : 3));
      assert.equal(a.UUID, manifest.UUID + (size ? '.slot' : '.setup'));
      assert.deepEqual(a.Settings, size ? { slot: i, size } : { starter: type });
    }
  }
});
function host(t, detect, type = 2) {
  const sent = [],
    reads = [],
    workers = [];
  class Socket extends EventTarget {
    readyState = 1;
    bufferedAmount = 0;
    send(value) {
      sent.push(JSON.parse(value));
    }
  }
  class Worker extends EventEmitter {
    postMessage(m) {
      workers.push(m);
      this.emit('message', { ready: true });
    }
    terminate() {
      this.emit('exit');
    }
  }
  function read(id) {
    return async () => {
      reads.push(id);
      return quota;
    };
  }
  const ws = run(
    [
      '-port',
      '1234',
      '-pluginUUID',
      'plugin-instance',
      '-registerEvent',
      'registerPlugin',
      '-info',
      JSON.stringify({ devices: [{ type, id: 'deck' }] }),
    ],
    read('o'),
    Socket,
    Worker,
    read('c'),
    detect,
  );
  t.after(() => ws.dispatchEvent(new Event('close')));
  ws.dispatchEvent(new Event('open'));
  assert.deepEqual(sent.slice(0, 2), [
    { event: 'registerPlugin', uuid: 'plugin-instance' },
    { event: 'getGlobalSettings', context: 'plugin-instance' },
  ]);
  const emit = (event, context, action, payload) =>
    ws.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({
          event,
          context,
          device: 'deck',
          action: manifest.UUID + '.' + action,
          payload,
        }),
      }),
    );
  const appear = (kind, settings = {}, context = kind) =>
    emit('willAppear', context, kind, { settings });
  const globals = (settings = {}) =>
    emit('didReceiveGlobalSettings', undefined, undefined, { settings });
  const ui = (command, modes, context = 'setup') =>
    emit('sendToPlugin', context, 'setup', { command, modes });
  const messages = (event) => sent.filter((m) => m.event === event);
  const last = (event) => messages(event).at(-1)?.payload;
  const image = (context) =>
    Buffer.from(
      messages('setImage')
        .filter((m) => m.context === context)
        .at(-1)
        .payload.image.split(',')[1],
      'base64',
    ).toString();
  return { appear, globals, emit, ui, messages, last, reads, workers, image };
}
for (const type of [0, 2])
  test('First install, single provider, re-scan and manual switch on type ' + type, async (t) => {
    let state = { o: full };
    const h = host(t, async () => structuredClone(state), type);
    h.appear('setup', { starter: type });
    assert.equal(h.last('switchToProfile'), undefined);
    h.globals();
    await next();
    const switchTo = h.messages('switchToProfile')[0];
    assert.equal(switchTo.context, 'plugin-instance');
    assert.equal(switchTo.device, 'deck');
    assert.equal(switchTo.payload.profile, target(type, 7));
    assert.deepEqual(h.last('setGlobalSettings').layouts[7], all.slice(0, 7));
    for (let slot = 0; slot < 7; slot++) h.appear('slot', { size: 7, slot }, 's' + slot);
    await next();
    assert.deepEqual(h.reads, ['o']);
    assert.deepEqual(h.workers.at(-1), { providers: ['o'], tokenRows: ['o'] });
    state = { c: { tasks: true, login: 'signed in', plan: 'pro' } };
    h.ui('scan');
    await next();
    assert.equal(h.last('sendToPropertyInspector').count, 4);
    assert.equal(h.messages('switchToProfile').length, 1);
    h.ui('apply');
    assert.equal(h.last('switchToProfile').profile, target(type, 4));
    assert.deepEqual(h.last('setGlobalSettings').layouts[4], providers[1].tasks);
    assert.ok(!JSON.stringify(h.last('setGlobalSettings')).includes('signed in'));
  });
test('Both active services preserve the original 14 actions and the selected layout survives restart', async (t) => {
  const h = host(t, async () => ({ c: { ...full }, o: { ...full } }));
  h.globals();
  h.appear('setup', { starter: 2 });
  await next();
  assert.equal(h.last('switchToProfile').profile, 'AI Monitor XL');
  let attempts = 0;
  const restart = host(t, async () => {
    attempts++;
    return {};
  });
  restart.globals(h.last('setGlobalSettings'));
  restart.appear('setup', { starter: 2 });
  await next();
  assert.equal(attempts, 0);
});
test('No provider, failed scan and late replies never replace an active page', async (t) => {
  let nextScan = async () => ({});
  const h = host(t, () => nextScan());
  h.globals();
  h.appear('setup', { starter: 2 });
  await next();
  h.ui('status');
  assert.equal(h.last('sendToPropertyInspector').count, 0);
  nextScan = async () => {
    throw Error('private data');
  };
  h.ui('scan');
  await next();
  assert.match(h.last('sendToPropertyInspector').issue, /failed/);
  let complete;
  nextScan = () =>
    new Promise((resolve) => {
      complete = resolve;
    });
  h.emit('keyDown', 'setup', 'setup');
  h.emit('willDisappear', 'setup', 'setup');
  complete({ c: { ...full } });
  await next();
  assert.equal(h.messages('switchToProfile').length, 0);
});
test('Saved opt-out gates fixed keys before startup and stops a visible task reader', async (t) => {
  const h = host(t, async () => ({}));
  h.appear('week');
  h.appear('otokens');
  h.appear('ctokens');
  await next();
  assert.deepEqual(h.reads, []);
  assert.deepEqual(h.workers, []);
  h.globals({ modes: { o: 'disabled' } });
  await next();
  assert.deepEqual(h.reads, []);
  assert.deepEqual(h.workers.at(-1).providers, ['c']);
  h.ui('modes', { o: 'disabled', c: 'disabled' }, 'ctokens');
  h.emit('keyDown', 'ctokens', 'ctokens');
  await next();
  assert.equal(h.workers.length, 1);
  assert.equal(h.last('setGlobalSettings').modes.c, 'disabled');
});
test('A pending scan cannot override a new opt-out and no profile switch is issued on a Mini', async (t) => {
  let done;
  const h = host(
    t,
    () =>
      new Promise((resolve) => {
        done = resolve;
      }),
    1,
  );
  h.globals();
  h.appear('setup');
  h.ui('scan');
  h.ui('modes', { c: 'disabled' });
  done({ c: { ...full } });
  await next();
  h.ui('apply');
  assert.equal(h.last('sendToPropertyInspector').count, null);
  h.ui('scan');
  done({ o: { ...full } });
  await next();
  h.ui('apply');
  assert.equal(h.last('sendToPropertyInspector').supported, false);
  assert.equal(h.messages('switchToProfile').length, 0);
});
function livePage(h) {
  for (const k of all) h.appear(k, { live: true });
  h.appear('scan');
}
// A scan resolves first. Rebinding schedules the session worker on the next event loop turn.
async function settled() {
  await next();
  await next();
}
const liveStatus = () => ({
  o: { ...full, reading: quota },
  c: { ...full, reading: { ...quota, remaining: 2300, limit: 8000, used: 5700 } },
  g: { login: 'signed in', allowance: true, reading: quota, tasks: false },
});
for (const globalsFirst of [true, false])
  test(
    'XL Live discovers Gemini before its first task, globals first = ' + globalsFirst,
    async (t) => {
      let scans = 0;
      const h = host(t, async () => {
        scans++;
        return liveStatus();
      });
      if (globalsFirst) h.globals({ configured: true });
      livePage(h);
      if (!globalsFirst) h.globals({ configured: true });
      await settled();
      assert.equal(scans, 1);
      assert.match(h.image('scan'), /3 FOUND/);
      assert.match(h.image('gleft'), /35%/);
      assert.match(h.image('gmodel'), /MODEL/);
      assert.match(h.image('gtokens'), /NO DATA/);
      assert.deepEqual(h.workers.at(-1), {
        providers: ['o', 'c', 'g'],
        tokenRows: ['o', 'c', 'g'],
      });
      assert.deepEqual(h.reads, []);
      h.ui('status', undefined, 'scan');
      assert.equal(h.last('sendToPropertyInspector').count, 21);
      assert.equal(h.last('sendToPropertyInspector').live, true);
      for (const k of [...all, 'scan']) h.emit('willDisappear', k, k);
      livePage(h);
      await next();
      assert.equal(scans, 1);
      assert.equal(h.messages('switchToProfile').length, 0);
      assert.equal(h.messages('setGlobalSettings').length, 0);
    },
  );
test('SCAN merges simultaneous presses, lights the new row and leaves profiles alone', async (t) => {
  let finish,
    runs = 0;
  const h = host(
    t,
    () =>
      new Promise((resolve) => {
        runs++;
        finish = resolve;
      }),
  );
  h.globals();
  livePage(h);
  const press = () => h.emit('keyDown', 'scan', 'scan');
  press();
  press();
  assert.equal(runs, 1);
  assert.match(h.image('scan'), /SCANNING/);
  const initial = liveStatus();
  delete initial.g;
  finish(initial);
  await settled();
  assert.match(h.image('scan'), /2 FOUND/);
  const { dark } = require(dir + 'radar');
  assert.equal(h.image('gtokens'), dark);
  assert.deepEqual(h.workers.at(-1).providers, ['o', 'c']);
  press();
  h.ui('scan', undefined, 'scan');
  assert.equal(runs, 2);
  finish(liveStatus());
  await next();
  assert.match(h.image('scan'), /3 FOUND/);
  assert.match(h.image('gleft'), /35%/);
  h.ui('apply', undefined, 'gleft');
  assert.equal(h.messages('switchToProfile').length, 0);
  assert.equal(h.messages('setGlobalSettings').length, 0);
  press();
  finish({ g: { login: 'unknown' } });
  await next();
  assert.match(h.image('gleft'), /35%/);
  press();
  finish({ g: { login: 'signed out' } });
  await next();
  assert.equal(h.image('gleft'), dark);
  assert.equal(h.image('gtokens'), dark);
});
test('Live respects Disabled, ignores a late report, and recovers after a failed scan', async (t) => {
  let resolve;
  let fail = false;
  const h = host(t, async () => {
    if (fail) throw Error('private');
    return new Promise((done) => {
      resolve = done;
    });
  });
  h.globals();
  livePage(h);
  h.ui('modes', { g: 'disabled' }, 'scan');
  resolve(liveStatus());
  await next();
  const { dark } = require(dir + 'radar');
  assert.equal(h.image('gleft'), dark);
  fail = true;
  h.emit('keyDown', 'scan', 'scan');
  await next();
  assert.match(h.image('scan'), /RETRY/);
  fail = false;
  h.emit('keyDown', 'scan', 'scan');
  resolve(liveStatus());
  await settled();
  assert.match(h.image('scan'), /2 FOUND/);
  assert.equal(h.image('gleft'), dark);
  assert.deepEqual(h.workers.at(-1).providers, ['o', 'c']);
  assert.equal(h.messages('switchToProfile').length, 0);
});
test('Classic navigates between pages for 21 metrics and keeps Gemini on page two', async (t) => {
  const h = host(t, async () => structuredClone({ o: full, c: full, g: full }), 0);
  h.globals();
  h.appear('setup', { starter: 0 });
  await next();
  const profile = target(0, 21);
  assert.deepEqual(h.last('switchToProfile'), { profile });
  assert.deepEqual(h.last('setGlobalSettings').layouts[21], all);
  for (const turnPage of [1, 0]) {
    h.appear('slot', { size: 21, turnPage }, 'nav');
    h.emit('keyDown', 'nav', 'slot');
    assert.deepEqual(h.last('switchToProfile'), { profile, page: turnPage });
    h.emit('willDisappear', 'nav', 'slot');
  }
});
