'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { elapsed, modelLabel, render } = require(dir + 'art');
const { best, claude } = require(dir + 'sessions');
const { weekly } = require(dir + 'usage'),
  { decode } = require(dir + 'meter');
const { run } = require(dir + 'plugin');
const manifest = require(dir + 'manifest.json');
const { Resvg } = require('@resvg/resvg-js');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const { test } = require('node:test');
const t = Date.UTC(2026, 11, 18, 8),
  now = Date.now();
const o = { left: 75, reset: now + 86400000, readAt: now };
const c = decode({
  rate_limits: {
    extra_usage: {
      currency: 'USD',
      decimal_places: 2,
      used_credits: 6400,
      monthly_limit: 10000,
      is_enabled: true,
    },
  },
});
test('Weekly and Enterprise counters use independent units', () => {
  assert.equal(c.remaining, 3600);
  assert.equal(
    weekly({
      rateLimits: {
        secondary: { windowDurationMins: 10080, usedPercent: 25, resetsAt: o.reset / 1000 },
      },
    }).left,
    75,
  );
  assert.throws(() =>
    weekly({ rateLimits: { primary: { windowDurationMins: 300, usedPercent: 0 } } }),
  );
  assert.throws(() => decode({ subscription_type: 'pro' }));
});
test('Claude timer tracks actual turns, tool results and idle periods', (ctx) => {
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ai-monitor-test-')),
    sub = path.join(tmp, 'proj');
  fs.mkdirSync(sub);
  const file = path.join(sub, '00000000-0000-0000-0000-000000000000.jsonl');
  ctx.after(() => {
    fs.unlinkSync(file);
    fs.rmdirSync(sub);
    fs.rmdirSync(tmp);
  });
  function row(type, sec, m) {
    fs.appendFileSync(
      file,
      JSON.stringify({ type, timestamp: new Date(t + sec * 1000).toISOString(), ...m }) + '\n',
    );
  }
  row('custom-title', 0, { customTitle: 'Local & <demo>' });
  row('user', 1, { promptId: '1', message: { role: 'user', content: 'never display' } });
  row('assistant', 4, {
    message: { model: 'claude-sonnet-4-6', stop_reason: 'tool_use' },
    perTurnEffort: 'high',
  });
  row('user', 6, { promptId: '2', message: { role: 'user', content: [{ type: 'tool_result' }] } });
  let live = claude(t + 10000, tmp);
  assert.equal(live.state, 'active');
  assert.equal(live.start, t + 1000);
  assert.deepEqual(modelLabel(live.model), ['Sonnet', '4.6']);
  assert.equal(live.effort, 'high');
  assert.equal(elapsed(live, t + 10000)[0], '00:09');
  assert.equal(elapsed(live, t + 3662000)[0], '1h 01m');
  row('assistant', 12, {
    message: { model: 'claude-sonnet-4-6', stop_reason: 'end_turn' },
    perTurnEffort: 'medium',
  });
  row('system', 13, { subtype: 'stop_hook_summary' });
  const done = claude(t + 18000, tmp);
  assert.equal(done.duration, 11000);
  assert.equal(done.state, 'done');
  assert.equal(elapsed(done, t + 120000)[0], '00:11');
  assert.equal(elapsed(done, t + 850000)[0], '00:11');
  row('user', 30, { promptId: '3', message: { role: 'user', content: 'not a title' } });
  assert.equal(claude(t + 33000, tmp).state, 'active');
  assert.equal(claude(t + 33000, tmp).start, t + 30000);
  assert.equal(claude(t + 3600000, tmp).state, 'unknown');
  assert.equal(
    best(
      [
        { ...live, last: t + 9000 },
        { ...done, start: t + 5000 },
      ],
      t + 20000,
    ).state,
    'active',
  );
  assert.equal(
    best(
      [
        { ...live, last: t + 9000 },
        { ...done, start: t + 5000 },
      ],
      t + 3600000,
    ).state,
    'done',
  );
  assert.ok(!('title' in done));
});
test('All keys animate and render valid SVG with or without data', () => {
  const done = { state: 'done', duration: 123456, model: 'claude-sonnet-4-6', effort: 'medium' };
  assert.deepEqual(modelLabel('gpt-5.4-mini'), ['GPT-5.4', 'Mini']);
  assert.equal(manifest.Actions.length, 27);
  for (const act of manifest.Actions) {
    const k = act.UUID.split('.').pop();
    for (const opt of [{}, { detail: true }, { error: true }]) {
      const value = ['cleft', 'ccash', 'creset'].includes(k)
        ? c
        : ['week', 'used', 'reset', 'gleft', 'gused', 'greset'].includes(k)
          ? o
          : done;
      const frame = render(k, value, now, opt);
      assert.doesNotMatch(frame, /NaN|undefined|<demo>/);
      assert.match(render(k, null, now, { error: true }), /<svg/);
      new Resvg(frame, { font: { loadSystemFonts: false } }).render();
      assert.notEqual(frame, render(k, value, now + 1200, opt));
    }
  }
});
class WorkerTest extends EventEmitter {
  postMessage({ providers, tokenRows }) {
    for (const p of providers)
      this.emit('message', {
        p,
        value: {
          state: 'done',
          duration: 5000,
          effort: 'medium',
          tokens: tokenRows.includes(p)
            ? {
                calls: 2,
                total: 12000,
                input: 11000,
                output: 1000,
                read: 9000,
                write: 0,
                usd: 0.23,
                agents: 1,
              }
            : null,
        },
      });
    this.emit('message', { ready: true });
  }
  terminate() {
    this.emit('exit');
  }
}
class Fake extends EventTarget {
  readyState = 1;
  bufferedAmount = 0;
  images = {};
  receive(event, context) {
    this.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ event, context, action: manifest.UUID + '.' + context }),
      }),
    );
  }
  send(raw) {
    const m = JSON.parse(raw);
    if (m.event === 'setImage')
      this.images[m.context] = Buffer.from(m.payload.image.split(',')[1], 'base64').toString();
  }
}
test('Stream Deck lifecycle, key actions and usage request throttling', async () => {
  let oc = 0,
    cc = 0;
  const ws = run(
    ['-port', '1234', '-pluginUUID', 'p', '-registerEvent', 'registerPlugin'],
    async () => {
      oc++;
      return o;
    },
    Fake,
    WorkerTest,
    async () => {
      cc++;
      return c;
    },
  );
  ws.dispatchEvent(
    new MessageEvent('message', {
      data: JSON.stringify({ event: 'didReceiveGlobalSettings', payload: { settings: {} } }),
    }),
  );
  const all = manifest.Actions.map((a) => a.UUID.split('.').pop()).filter(
    (k) => !k.endsWith('account') && !['slot', 'setup', 'scan'].includes(k) && !k.startsWith('g'),
  );
  try {
    all.forEach((k) => ws.receive('willAppear', k));
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(Object.keys(ws.images).length, 14);
    for (const k of ['otokens', 'ctokens']) {
      assert.match(ws.images[k], /~\$0\.23/);
      ws.receive('keyDown', k);
      assert.match(ws.images[k], />IN</);
      ws.receive('keyDown', k);
      assert.match(ws.images[k], />TOKENS</);
    }
    assert.equal(oc, 1);
    assert.equal(cc, 1);
    assert.match(ws.images.week, /75%/);
    assert.match(ws.images.used, />25%/);
    assert.match(ws.images.ccash, /\$36/);
    assert.match(ws.images.ctime, /00:05/);
    ws.receive('keyDown', 'ccash');
    assert.match(ws.images.ccash, /\$64/);
    ws.receive('keyDown', 'used');
    assert.match(ws.images.used, /75%/);
    ws.receive('keyDown', 'week');
    ws.receive('keyDown', 'cleft');
    assert.equal(oc, 1);
    assert.equal(cc, 1);
    all.forEach((k) => ws.receive('willDisappear', k));
  } finally {
    ws.dispatchEvent(new Event('close'));
  }
});

test('Each key and both token detail views rasterize on a 72px classic key', () => {
  const task = {
    state: 'active',
    start: now - 95000,
    model: 'gpt-5.4',
    effort: 'high',
    tokens: {
      calls: 9,
      total: 206500,
      input: 204000,
      output: 2500,
      read: 170000,
      usd: 0.33,
      agents: 1,
    },
  };
  for (const action of manifest.Actions) {
    const k = action.UUID.split('.').pop();
    assert.deepEqual(action.Controllers, ['Keypad']);
    const value = ['week', 'used', 'reset', 'gleft', 'gused', 'greset'].includes(k)
      ? o
      : ['cleft', 'ccash', 'creset'].includes(k)
        ? c
        : task;
    for (const opts of [{}, { detail: true }, { detail: true, second: true }]) {
      const bitmap = new Resvg(render(k, value, now, opts), {
        fitTo: { mode: 'width', value: 72 },
        font: { loadSystemFonts: false },
      }).render();
      assert.equal(bitmap.width, 72);
      assert.equal(bitmap.height, 72);
      assert.ok(new Set(bitmap.pixels).size > 16);
    }
  }
});
