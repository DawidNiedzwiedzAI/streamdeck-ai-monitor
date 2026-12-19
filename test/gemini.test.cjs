'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { parse, weekly, gemini, windowsBinary } = require(dir + 'gemini');
const { macBinary } = require(dir + 'macos');
const { render, modelLabel } = require(dir + 'art');
const { target, ordered } = require(dir + 'setup');
const { selectKeys, modes } = require(dir + 'providers');
const { layouts } = require('../scripts/profile.cjs');
const now = Date.UTC(2031, 1, 1, 8);
const input = {
  source: 'USER_EXPLICIT',
  type: 'USER_INPUT',
  created_at: new Date(now - 3000).toISOString(),
  content: 'private prompt',
};
const call = {
  source: 'MODEL',
  type: 'PLANNER_RESPONSE',
  status: 'DONE',
  step_index: 1,
  model: 'gemini-helium-low',
  created_at: new Date(now - 2000).toISOString(),
  input_tokens: 920,
  output_tokens: 30,
  cache_read_tokens: 100,
  content: 'private answer',
};
const lines = (...rows) => rows.map((r) => JSON.stringify(r)).join('\n');
test('Antigravity only accepts a current Gemini weekly bucket, including a zero balance', () => {
  const bucket = {
    id: 'gemini-weekly',
    window: 'weekly',
    remaining_fraction: 0.875,
    reset_time: new Date(now + 123000).toISOString(),
  };
  const result = {
    status: 'SUCCESS',
    command: {
      name: 'usage',
      data: { groups: [{ buckets: [{ ...bucket, id: 'different-weekly' }, bucket] }] },
    },
  };
  assert.deepEqual(weekly(result, now), { left: 87.5, reset: now + 123000, readAt: now });
  bucket.remaining_fraction = 0;
  assert.equal(weekly(result, now).left, 0);
  for (const bad of [false, 1.1, -1, NaN, null]) {
    bucket.remaining_fraction = bad;
    assert.throws(() => weekly(result, now));
  }
  bucket.remaining_fraction = 1;
  assert.throws(() => weekly(result, now + 130000), /RESET/);
  bucket.disabled = true;
  assert.throws(() => weekly(result, now), /NO_WEEK/);
  bucket.disabled = false;
  bucket.window = 'daily';
  assert.throws(() => weekly(result, now));
});
test('Gemini counts one prompt, deduplicates step IDs and never adds cache or thinking twice', () => {
  const task = parse(
    lines(input, call, input, { ...call, input_tokens: 100 }, call, {
      ...call,
      thinking_tokens: 10,
      step_index: 3,
    }),
    now,
    now,
    true,
  );
  assert.deepEqual(task.tokens, {
    input: 1840,
    output: 60,
    read: 200,
    total: 1900,
    calls: 2,
    partial: false,
  });
  assert.equal(task.duration, 3000);
  assert.equal(task.effort, 'low');
  assert.equal(task.model, 'gemini-helium');
  assert.equal(JSON.stringify(task).includes('private'), false);
  assert.deepEqual(modelLabel('gemini-4-hydrogen'), ['Gemini', 'Hydrogen']);
  assert.equal(parse(lines(input, call), now, now, false).tokens, undefined);
  assert.equal(parse(lines(input, call, input), now, now, true), null);
  assert.equal(parse(lines(input, { ...call, model: 'unrelated-1' }), now, now, true), null);
  assert.equal(
    parse(lines(input, call, { ...call, step_index: 4, input_tokens: null }), now, now, true).tokens
      .partial,
    true,
  );
  assert.equal(
    parse(lines(input, call, { ...call, status: 'RUNNING' }), now, now, true).state,
    'active',
  );
  assert.equal(
    parse(lines(input, call, { ...call, status: 'FAILED' }), now, now, true).state,
    'error',
  );
  const image = render('gtokens', task, now);
  assert.match(image, />2 CALLS</);
  assert.doesNotMatch(image, /USD|\\$/);
  assert.match(render('gtokens', task, now, { detail: true, second: true }), />MAIN ONLY</);
  assert.match(render('gleft', { reset: now + 60000, readAt: now, left: 85 }, now), />GEMINI</);
});
test('Gemini reads the canonical CLI transcript only and notices appends', (t) => {
  const tmp = fs.mkdtempSync(join(require('node:os').tmpdir(), 'ai-monitor-g-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const folder = join(tmp, '12345678-1000-4000-8000-123456789012', '.system_generated', 'logs');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(join(folder, 'transcript_full.jsonl'), lines(input, call));
  assert.equal(gemini(now, tmp, true), null);
  const file = join(folder, 'transcript.jsonl');
  fs.writeFileSync(file, lines(input, call));
  assert.equal(gemini(now, tmp, true).tokens.total, 950);
  fs.appendFileSync(
    file,
    '\n' + lines({ ...call, step_index: 2, model: 'gemini-4-hydrogen-high' }),
  );
  assert.equal(gemini(now, tmp, true).tokens.total, 1900);
  assert.equal(gemini(now, tmp, false).effort, 'high');
});
test('Native Google binaries must pass signature checks on both platforms', async () => {
  const root = '/opt/homebrew/Caskroom/antigravity-cli';
  const installed = root + '/1.9.4,12345/antigravity';
  const files = {
    readdir: async (path) => (path === root ? ['1.9.4,12345', 'other'] : []),
    realpath: async (p) => {
      if (p !== installed) throw Error('missing');
      return p;
    },
    stat: async () => ({ isFile: () => true }),
    access: async () => {},
  };
  assert.equal(
    await macBinary('gemini', '/Users/Test', files, async (cmd, args) => {
      assert.equal(cmd, '/usr/bin/codesign');
      assert.match(args[2], /EQHXZ8M8AV.*identifier "cli"/);
    }),
    installed,
  );
  await assert.rejects(
    macBinary('gemini', '/Users/Test', files, async () => {
      throw Error('unsigned');
    }),
    /NO_SIGNED_CLI/,
  );
  const env = { LOCALAPPDATA: 'C:\\Local', SystemRoot: 'C:\\Windows' };
  const file = await windowsBinary(env, async (cmd, args) => {
    assert.match(cmd, /powershell.exe$/);
    assert.match(args.at(-1), /Get-AuthenticodeSignature.*agy.exe/s);
    assert.match(args.at(-1), /Google LLC/);
    return { stdout: 'OK' };
  });
  assert.equal(file, 'C:\\Local\\agy\\bin\\agy.exe');
  await assert.rejects(
    windowsBinary(env, async () => ({ stdout: 'invalid' })),
    /SIGNATURE/,
  );
});
test('All 64 capabilities select the correct template, including 14 keys with a different pair', () => {
  const counts = new Set();
  for (let bits = 0; bits < 64; bits++) {
    const state = Object.fromEntries(
      ['o', 'c', 'g'].map((id, i) => [
        id,
        { allowance: bits & (1 << (2 * i)), tasks: bits & (2 << (2 * i)) },
      ]),
    );
    const keys = ordered(selectKeys(state, modes()));
    const n = Object.values(state).reduce(
      (sum, p) => sum + (p.allowance ? 3 : 0) + (p.tasks ? 4 : 0),
      0,
    );
    assert.equal(keys.length, n);
    counts.add(n);
    for (const type of [2, 0]) {
      const name = target(type, n, keys);
      const layout = Object.values(layouts).find((l) => l.name === name);
      assert.ok(layout);
      if (n === 14 && !keys.includes('gmodel') && !keys.includes('gleft'))
        assert.equal(layout.size, undefined);
      else assert.equal(layout.size, n);
    }
  }
  assert.deepEqual(
    [...counts].sort((a, b) => a - b),
    [0, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 21],
  );
});
