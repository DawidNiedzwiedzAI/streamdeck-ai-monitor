'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const { Resvg } = require('@resvg/resvg-js');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { codexTotals } = require(dir + 'codex-tokens');
const { claude } = require(dir + 'sessions');
const { codexRate, claudeRate, add, counter } = require(dir + 'pricing');
const { compact, money, renderTokens } = require(dir + 'token-art');

test('Codex counts cached input and reasoning once and prices each request separately', () => {
  const u = {
    input_tokens: 1000,
    cached_input_tokens: 600,
    output_tokens: 100,
    reasoning_output_tokens: 60,
    total_tokens: 1100,
  };
  assert.deepEqual(codexRate('gpt-5.4', u), {
    input: 1000,
    read: 600,
    write: 0,
    output: 100,
    total: 1100,
    usd: 0.00265,
  });
  const price = (n) =>
    codexRate('gpt-6.3-astra', {
      input_tokens: n,
      output_tokens: 1000,
      cached_input_tokens: 5000,
      cache_write_input_tokens: 1000,
    }).usd;
  assert.equal(price(272000), (266000 * 8 + 5000 * 0.4 + 10000 + 40000) / 1e6);
  assert.equal(price(272001), (266001 * 16 + 5000 * 0.8 + 20000 + 60000) / 1e6);
  assert.equal(codexRate('gpt-5.4', { ...u, cached_input_tokens: 1001 }), null);
  assert.equal(codexRate('gpt-5.4', { ...u, total_tokens: 100 }), null);
});
test('Claude separates five-minute and one-hour writes from input and cache reads', () => {
  const u = {
    input_tokens: 1000,
    output_tokens: 100,
    cache_read_input_tokens: 400,
    cache_creation_input_tokens: 500,
    cache_creation: { ephemeral_5m_input_tokens: 300, ephemeral_1h_input_tokens: 200 },
  };
  assert.deepEqual(claudeRate('claude-sonnet-5', u), {
    input: 1900,
    output: 100,
    read: 400,
    write: 500,
    total: 2000,
    usd: (2000 + 1000 + 80 + 750 + 800) / 1e6,
  });
  assert.equal(
    claudeRate('claude-haiku-5-5', {
      input_tokens: 80000,
      cache_read_input_tokens: 10000,
      cache_creation_input_tokens: 10000,
      output_tokens: 1,
    }).usd,
    (8000 + 100 + 1250 + 0.5) / 1e6,
  );
  assert.equal(claudeRate('claude-sonnet-5', { ...u, cache_creation_input_tokens: 600 }).usd, null);
  assert.equal(
    claudeRate('claude-haiku-5-5', { input_tokens: 100001, output_tokens: 100 }).usd,
    50250.5 / 1e6,
  );
});
test('Unknown prices suppress the combined dollar estimate without hiding token counts', () => {
  const total = counter();
  for (const m of ['gpt-5.4', 'new-model', 'gpt-5.4'])
    add(total, codexRate(m, { input_tokens: 10, output_tokens: 1 }));
  assert.equal(total.usd, null);
  assert.equal(total.total, 33);
  assert.equal(total.partial, false);
  add(total, null);
  assert.equal(total.partial, true);
});
function fixture(ctx) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'monitor-tokens-'));
  const created = [root];
  ctx.after(() => {
    for (const p of created.reverse())
      fs.statSync(p).isDirectory() ? fs.rmdirSync(p) : fs.unlinkSync(p);
  });
  const make = (base, name, data) => {
    const f = path.join(base, name);
    if (data === undefined) fs.mkdirSync(f);
    else fs.writeFileSync(f, data);
    created.push(f);
    return f;
  };
  return { root, make };
}
const line = (row) => JSON.stringify(row) + '\n';
const codexEvent = (type, fields) => line({ type: 'event_msg', payload: { type, ...fields } });
const start = (turn_id) => codexEvent('task_started', { turn_id });
const step = (total, n = 110) =>
  codexEvent('token_count', {
    info: {
      total_token_usage: { total_tokens: total },
      last_token_usage: {
        input_tokens: n - 10,
        output_tokens: 10,
        cached_input_tokens: 40,
        total_tokens: n,
      },
    },
  });
function rollout(ctx) {
  const { root, make } = fixture(ctx);
  const sub = make(root, 'sessions');
  const a = new DatabaseSync(':memory:'),
    b = new DatabaseSync(':memory:');
  ctx.after(() => {
    a.close();
    b.close();
  });
  a.exec(`CREATE TABLE threads(id TEXT,rollout_path TEXT,model TEXT);
 CREATE TABLE thread_spawn_edges(parent_thread_id TEXT,child_thread_id TEXT)`);
  b.exec(`CREATE TABLE thread_turns(thread_id TEXT,turn_id TEXT,root_turn_id TEXT,started_at INT,completed_at INT,status TEXT,rollout_byte_offset INT,rollout_end_byte_offset INT,rollout_ordinal INT);
 CREATE TABLE thread_items(thread_id TEXT,turn_id TEXT,item_type TEXT,item_json TEXT)`);
  function thread(id, content, link = null, before = '') {
    const f = make(sub, id + '.jsonl', before + content);
    a.prepare('INSERT INTO threads VALUES(?,?,?)').run(id, f, 'gpt-5.4');
    b.prepare('INSERT INTO thread_turns VALUES(?,?,?,?,?,?,?,?,?)').run(
      id,
      id + '-turn',
      link,
      100,
      link ? 200 : null,
      link ? 'completed' : 'inProgress',
      Buffer.byteLength(before),
      null,
      1,
    );
    return f;
  }
  return { root, make, a, b, thread, read: () => codexTotals(a, b, root, 'main') };
}
test('Codex respects byte offsets, deduplicates snapshots, reads split appends and stops at completion', (ctx) => {
  const { thread, read } = rollout(ctx);
  const extra = step(5220);
  const file = thread(
    'main',
    start('main-turn') + step(5110) + step(5110) + extra.slice(0, 20),
    null,
    line({ test: '✦' }) + step(5000, 5000),
  );
  assert.equal(read().total, 110);
  assert.equal(read().partial, true);
  fs.appendFileSync(file, extra.slice(20) + codexEvent('task_complete', {}) + step(5330));
  const t = read();
  assert.equal(t.total, 220);
  assert.equal(t.calls, 2);
  assert.equal(t.partial, false);
  assert.deepEqual(read(), t);
});
test('Codex joins children by root turn, counts a nested agent once and flags missing launches', (ctx) => {
  const { a, b, thread, read } = rollout(ctx);
  const call = (payload) => line({ type: 'response_item', payload });
  thread(
    'main',
    start('main-turn') +
      call({ type: 'function_call', name: 'spawn_agent', call_id: 'call-1' }) +
      call({
        type: 'function_call_output',
        call_id: 'call-1',
        output: JSON.stringify({ agent_id: 'worker' }),
      }) +
      step(110),
  );
  thread('worker', start('worker-turn') + step(140, 140), 'main-turn');
  thread('nested', start('nested-turn') + step(170, 170), 'main-turn');
  a.exec(
    "INSERT INTO thread_spawn_edges VALUES ('main','worker'),('worker','nested'),('main','nested')",
  );
  const agent = (id) =>
    b
      .prepare("INSERT INTO thread_items VALUES('main','main-turn','collabAgentToolCall',?)")
      .run(JSON.stringify({ tool: 'spawnAgent', receiverThreadIds: [id] }));
  agent('worker');
  const total = read();
  assert.equal(total.agents, 2);
  assert.equal(total.calls, 3);
  assert.equal(total.total, 420);
  assert.equal(total.partial, false);
  agent('missing');
  assert.equal(read().total, 420);
  assert.equal(read().partial, true);
});
test('Codex refuses coincidental overlap, a mismatched turn and paths outside the session tree', (ctx) => {
  const { a, thread, read, root, make } = rollout(ctx);
  thread('main', start('main-turn') + step(110));
  thread('other', start('other-turn') + step(220, 220), 'old-turn');
  a.exec("INSERT INTO thread_spawn_edges VALUES ('main','other')");
  assert.equal(read().partial, true);
  assert.equal(read().total, 110);
  a.exec(
    "UPDATE threads SET rollout_path=(SELECT rollout_path FROM threads WHERE id='other') WHERE id='main'",
  );
  assert.equal(read().total, 0);
  const wrong = make(root, 'wrong.jsonl', start('main-turn') + step(440, 440));
  a.prepare("UPDATE threads SET rollout_path=? WHERE id='main'").run(wrong);
  assert.equal(read().total, 0);
  assert.equal(read().partial, true);
});
test('Claude joins only the current launch, ignores notifications and resets when a new prompt starts', (ctx) => {
  const { root, make } = fixture(ctx),
    project = make(root, 'test');
  const time = Date.UTC(2030, 0, 1);
  const id = '00000000-0000-0000-0000-000000000001';
  const at = (i) => new Date(time + i * 1000).toISOString();
  const prompt = (i, content) =>
    line({
      type: 'user',
      timestamp: at(i),
      promptId: 'id' + i,
      message: { role: 'user', content },
    });
  const answer = (i, requestId, n, launch) =>
    line({
      type: 'assistant',
      timestamp: at(i),
      requestId,
      message: {
        id: 'version' + i,
        model: 'claude-sonnet-5',
        content: launch ? [{ type: 'tool_use', name: 'Agent', id: launch }] : [],
        usage: { input_tokens: 100, output_tokens: n },
        stop_reason: launch ? 'tool_use' : 'end_turn',
      },
    });
  const file = make(
    project,
    id + '.jsonl',
    prompt(1, 'old') +
      answer(2, 'first', 999) +
      prompt(3, 'new') +
      answer(4, 'second', 1, 'run') +
      answer(5, 'second', 20) +
      prompt(6, '<task-notification>') +
      answer(7, 'third', 30),
  );
  const read = () => claude(time + 15000, root, true).tokens;
  assert.equal(read().total, 250);
  assert.equal(read().partial, true);
  const sub = make(make(project, id), 'subagents');
  make(sub, 'agent-a.meta.json', JSON.stringify({ toolUseId: 'old', finished: true }));
  make(sub, 'agent-a.jsonl', answer(4, 'ignored', 1000));
  make(sub, 'agent-b.meta.json', JSON.stringify({ toolUseId: 'run', finished: true }));
  make(sub, 'agent-b.jsonl', answer(5, 'fourth', 10) + answer(6, 'fourth', 40));
  const totals = read();
  assert.equal(totals.total, 390);
  assert.equal(totals.partial, false);
  assert.equal(totals.agents, 1);
  assert.equal(totals.calls, 3);
  assert.equal(claude(time + 15000, root).tokens, undefined);
  assert.deepEqual(read(), totals);
  fs.appendFileSync(file, prompt(8, 'next') + answer(9, 'last', 1));
  assert.equal(read().total, 101);
});
test('Token faces animate on updates and show partial, unavailable, tiny and exact values', () => {
  assert.equal(compact(999900), '1M');
  assert.equal(compact(1234567), '1.23M');
  assert.equal(money(0.002), '&lt;$0.01');
  assert.equal(money(null), 'USD —');
  const task = {
    state: 'active',
    tokens: {
      total: 1234567,
      usd: 1.234,
      input: 1234000,
      output: 567,
      read: 1200000,
      calls: 9,
      agents: 2,
    },
  };
  for (const kind of ['otokens', 'ctokens', 'gtokens']) {
    const draw = (opts, t = 1500) => renderTokens(kind, task, t, opts);
    assert.match(draw(), /~\$1\.23/);
    const animation = { from: { total: 1000, usd: 0 }, changed: 1500 };
    assert.match(draw(animation), />1K</);
    assert.match(draw(animation, 2200), />1\.23M</);
    assert.match(draw({ detail: true }), />HIT</);
    const frame = draw({ detail: true, second: true });
    assert.match(frame, /1,234,567/);
    assert.match(frame, kind === 'gtokens' ? /MAIN ONLY/ : /2 AGENTS/);
    assert.match(frame, /9 CALLS/);
    new Resvg(frame, { font: { loadSystemFonts: false } }).render();
    task.tokens.partial = true;
    assert.match(draw(), /PARTIAL/);
    task.tokens.partial = false;
  }
});
