'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { root, environment, taskDir, preferences, availableSlots, card } = require(dir + 'accounts');
const { inspectProfiles } = require(dir + 'discovery');
const { decode } = require(dir + 'meter');
test('The RGB trail travels clockwise and wraps without affecting the account label', () => {
  const { accountFace } = require(dir + 'account-art');
  const data = { role: 'Work', plan: 'Enterprise', count: 2, index: 1, processing: true };
  const edges = new Set();
  for (let i = 0; i <= 36; i++) {
    const svg = accountFace('c', data, i * 125);
    assert.match(svg, /CLAUDE.*Work.*Enterprise.*1\/2/);
    assert.doesNotMatch(svg, /NaN|undefined/);
    const edge = svg.slice(svg.indexOf('<g id="activity"'));
    if (i < 36) edges.add(edge);
    else assert.equal(edge, edges.values().next().value);
    if (i % 9 === 0) {
      const [x, y] = [
        [10.7, 10.7],
        [133.3, 10.7],
        [133.3, 133.3],
        [10.7, 133.3],
      ][(i / 9) % 4];
      assert.ok(edge.includes(`<circle cx="${x}" cy="${y}"`));
    }
  }
  assert.equal(edges.size, 36);
  for (const override of [{ web: true }, { offline: true }, { processing: false }])
    assert.doesNotMatch(accountFace('c', { ...data, ...override }, 125), /id="activity"/);
});
test('Rendered trails have distinct colors, a thin tapered tail and a visible gap', () => {
  const { Resvg } = require('@resvg/resvg-js');
  const { accountFace } = require(dir + 'account-art');
  const colors = new Set();
  for (const id of ['o', 'c', 'g']) {
    const svg = accountFace(id, { processing: true }, 0);
    const widths = [...svg.matchAll(/stroke="url\(#trail\d+\)" stroke-width="([\d.]+)"/g)].map(
      (m) => Number(m[1]),
    );
    assert.ok(widths.length && widths[0] < widths.at(-1));
    assert.ok(Math.max(...widths) < 9);
    const pixels = new Resvg(svg, { font: { loadSystemFonts: false } }).render().pixels;
    const rgb = (x, y) => [...pixels.slice((144 * y + x) * 4, (144 * y + x) * 4 + 3)];
    // At frame zero the tip is in the top left. The left edge is illuminated,
    // while the top and the middle of the right edge are in the gap.
    const body = rgb(6, 72);
    colors.add(body.join(','));
    assert.ok(Math.max(...body) > 225);
    for (const [x, y] of [
      [72, 6],
      [138, 72],
    ])
      assert.ok(Math.max(...rgb(x, y)) < 210);
  }
  assert.equal(colors.size, 3);
});
test('Profile selection controls child processes and the matching task directory only', (t) => {
  const home = fs.realpathSync.native(
    fs.mkdtempSync(join(require('node:os').tmpdir(), 'ai-profiles-')),
  );
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const base = {
    KEEP: 'ok',
    ANTHROPIC_API_KEY: 'dummy',
    CLAUDE_CODE_OAUTH_TOKEN: 'dummy',
    CODEX_HOME: 'x',
    OPENAI_API_KEY: 'dummy',
    GEMINI_API_KEY: 'dummy',
  };
  for (const [id, family, key] of [
    ['c', 'claude', 'CLAUDE_CONFIG_DIR'],
    ['o', 'codex', 'CODEX_HOME'],
    ['g', 'gemini', 'USERPROFILE'],
  ]) {
    assert.deepEqual(availableSlots(id, home), ['default']);
    const path = join(home, '.streamdeck-ai-monitor', 'profiles', family, 'work');
    fs.mkdirSync(path, { recursive: true });
    assert.deepEqual(availableSlots(id, home), ['default', 'work']);
    assert.throws(() => root(id, '../x', home));
    assert.throws(() => environment(id, 'personal', base, home));
    const env = environment(id, 'work', base, home);
    assert.equal(env[key], path);
    assert.equal(env.KEEP, 'ok');
    if (id === 'c') {
      assert.equal(env.ANTHROPIC_API_KEY, undefined);
      assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, undefined);
    }
    if (id === 'g') {
      assert.equal(env.HOME, path);
      assert.equal(env.GEMINI_API_KEY, undefined);
    }
    if (id === 'o') assert.equal(env.OPENAI_API_KEY, undefined);
    assert.equal(
      taskDir(id, 'work', home),
      id === 'o'
        ? path
        : id === 'c'
          ? join(path, 'projects')
          : join(path, '.gemini', 'antigravity-cli', 'brain'),
    );
  }
  assert.equal(base.CODEX_HOME, 'x');
  assert.equal(preferences({ selected: { o: '../x' }, webFree: 'true' }).webFree, false);
  assert.equal(preferences({ selected: { o: '../x' } }).selected.o, 'default');
});
test('Additional CLI profiles require positive sign-in. Never forward identities or consult logged-out history', async () => {
  const reads = [],
    logs = [];
  const mock = {
    id: 'c',
    session: 'claude',
    account: async (slot) => ({
      signedIn: slot !== 'work',
      email: 'private',
      plan: slot === 'default' ? 'enterprise' : 'pro',
    }),
    read: async (slot) => {
      reads.push(slot);
      return { left: 32 };
    },
  };
  const locations = {
    availableSlots: () => ['default', 'personal', 'work'],
    taskDir: (_, slot) => slot,
  };
  const result = await inspectProfiles(
    {},
    {
      claude: (_, slot) => {
        logs.push(slot);
        return null;
      },
    },
    [mock],
    locations,
  );
  assert.deepEqual(logs.sort(), ['default', 'personal']);
  assert.deepEqual(reads.sort(), ['default', 'personal']);
  assert.equal(result.c.plan, 'enterprise');
  assert.equal(result.c.extra[0].plan, 'pro');
  assert.equal(result.c.extra.length, 1);
  assert.doesNotMatch(JSON.stringify(result), /private/);
});
test('A weekly percentage is never presented as a Claude Enterprise dollar allowance', () => {
  const now = Date.now();
  const d = decode(
    {
      subscription_type: 'pro',
      rate_limits: {
        seven_day: { utilization: 17.5, resets_at: new Date(now + 12345).toISOString() },
      },
    },
    now,
  );
  assert.equal(d.left, 82.5);
  assert.equal(d.weekly, true);
  assert.match(require(dir + 'art').render('ccash', d, now), /17.5%/);
  assert.doesNotMatch(require(dir + 'art').render('ccash', d, now), /\$/);
  assert.throws(() => decode({ subscription_type: 'free', rate_limits: {} }));
});
test('Unknown account types stay unclassified unless the user chooses a role', () => {
  const record = { slot: 'default', login: 'signed in' };
  assert.equal(card('g', record, [record], preferences()).role, 'Default');
  assert.equal(
    card('g', record, [record], preferences({ labels: { g: 'personal' } })).role,
    'Personal',
  );
  assert.equal(card('g', record, [record], preferences()).plan, null);
});
