'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const { codex } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/sessions');
const { weekly } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/usage');
const { decode, nextMonth } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/meter');
const { render } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/art');

test('Codex chooses the newest live user turn without reading titles or messages', (ctx) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-fixture-'));
  const stateFile = path.join(dir, 'state_5.sqlite');
  const historyFile = path.join(dir, 'thread_history_1.sqlite');
  const a = new DatabaseSync(stateFile);
  const b = new DatabaseSync(historyFile);
  ctx.after(() => {
    a.close();
    b.close();
    fs.unlinkSync(stateFile);
    fs.unlinkSync(historyFile);
    fs.rmdirSync(dir);
  });
  a.exec(`CREATE TABLE threads(id TEXT,model TEXT,reasoning_effort TEXT, updated_at_ms INT, archived INT, thread_source TEXT, agent_path TEXT);
    INSERT INTO threads VALUES
    ('one','gpt-5.4','high',120000,0,'user',NULL),
    ('two','example','low',131000,0,'user',NULL),
    ('review','internal','high',134000,0,'review',NULL),
    ('agent','worker','low',133000,0,'user','child');`);
  b.exec(`CREATE TABLE thread_turns(thread_id TEXT,status TEXT,started_at INT,completed_at INT,duration_ms INT,rollout_ordinal INT);
    INSERT INTO thread_turns VALUES
    ('one','completed',40,45,5000,1),
    ('one','inProgress',115,NULL,NULL,2),
    ('two','completed',120,131,11000,1),
    ('review','inProgress',134,NULL,NULL,1),
    ('agent','inProgress',133,NULL,NULL,1);`);
  assert.deepEqual(codex(140000, dir), {
    start: 115000,
    state: 'active',
    duration: null,
    model: 'gpt-5.4',
    effort: 'high',
  });
  b.exec(
    "UPDATE thread_turns SET status='completed',duration_ms=24000 WHERE thread_id='one' AND rollout_ordinal=2",
  );
  assert.equal(codex(140000, dir).duration, 11000);
});

test('Usage expiration and monthly rollover never display an obsolete balance', () => {
  const now = Date.UTC(2032, 1, 29, 23, 59);
  const reset = Date.UTC(2032, 2, 1);
  assert.equal(nextMonth(now), reset);
  const latest = weekly(
    {
      rateLimitsByLimitId: {
        codex: { primary: { windowDurationMins: 10080, usedPercent: 68, resetsAt: reset / 1000 } },
      },
    },
    now,
  );
  assert.equal(latest.left, 32);
  assert.match(render('week', latest, now), />32%/);
  assert.doesNotMatch(render('week', latest, reset), />32%/);
  const usd = (v) => ({ currency: 'USD', exponent: 2, amount_minor: v });
  const data = decode({ rate_limits: { spend: { used: usd(2600), limit: usd(10000) } } }, now);
  assert.equal(data.remaining, 7400);
  assert.match(render('ccash', data, now), /\$74/);
  assert.match(render('ccash', data, now, { detail: true }), /\$26/);
  assert.doesNotMatch(render('ccash', data, reset), /\$74/);
  assert.throws(() => decode({ rate_limits: { spend: { used: usd(10), limit: usd(0) } } }));
});
