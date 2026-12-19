'use strict';
// Standard USD per million text tokens, checked 2026-12-19. See docs/token-cost.md.
// [uncached input, cache read, output, short write, long write]
const openAI = new Map([
  ['gpt-6.3-astra', [8, 0.4, 40, 10, 20]],
  ['gpt-6.2-astra', [8, 0.4, 40, 10, 20]],
  ['gpt-6.2-sol', [2, 0.1, 10, 2.5, 5]],
  ['gpt-6.1-terra', [1, 0.05, 5, 1.25, 2.5]],
  ['gpt-6-luna', [0.1, 0.01, 0.5, 0.125, 0.25]],
  ['gpt-5.5', [5, 0.5, 30]],
  ['gpt-5.4', [2.5, 0.25, 15]],
  ['gpt-5.4-mini', [0.75, 0.075, 4.5]],
]);
const anthropic = new Map([
  ['claude-opus-5-5', [4, 0.2, 20, 5, 8]],
  ['claude-sonnet-5-5', [2, 0.1, 10, 2.5, 4]],
  ['claude-haiku-5-5', [0.1, 0.01, 0.5, 0.125, 0.2]],
  ...['5', '4-8', '4-7', '4-6', '4-5'].map((v) => ['claude-opus-' + v, [5, 0.5, 25, 6.25, 10]]),
  ['claude-sonnet-5', [2, 0.2, 10, 2.5, 4]],
  ...['4-6', '4-5'].map((v) => ['claude-sonnet-' + v, [3, 0.3, 15, 3.75, 6]]),
  ['claude-haiku-4-5', [1, 0.1, 5, 1.25, 2]],
]);
// Google AI Studio Standard. Recheck Gemini 4 cache writes on 2027-01-12.
const google = new Map([
  ['gemini-helium', [1.5, 0.075, 7.5]],
  ['gemini-4-hydrogen', [1.5, 0.075, 7.5]],
  ['gemini-4-neon', [3, 0.15, 15]],
  ['gemini-4-carbon', [4, 0.2, 20]],
]);
const count = (v) => Number.isSafeInteger(v) && v >= 0;
function quote(rates, plain, read, output, write = 0, long = 0) {
  if (![plain, read, output, write, long].every(count)) return null;
  const input = plain + read + write + long;
  const usd =
    rates && (!write || rates[3] != null) && (!long || rates[4] != null)
      ? (plain * rates[0] +
          read * rates[1] +
          output * rates[2] +
          write * (rates[3] || 0) +
          long * (rates[4] || 0)) /
        1e6
      : null;
  return { input, read, write: write + long, output, total: input + output, usd };
}
function codexRate(model, u) {
  if (!u || !count(u.input_tokens) || !count(u.output_tokens)) return null;
  const name = String(model).replace(/-\d{4}-\d\d-\d\d$/, '');
  let r = openAI.get(name);
  if (r && u.input_tokens > 272000 && name !== 'gpt-5.4-mini') {
    const [a, b, c, d, e] = r;
    r = [a * 2, b * 2, c * 1.5, d == null ? null : d * 2, e == null ? null : e * 2];
  }
  // Cached reads, cache writes and reasoning tokens are subsets of the headline counts.
  const read = u.cached_input_tokens ?? 0,
    write = u.cache_write_input_tokens ?? 0;
  if (!count(read) || !count(write) || read + write > u.input_tokens) return null;
  if (u.total_tokens != null && u.total_tokens !== u.input_tokens + u.output_tokens) return null;
  return quote(r, u.input_tokens - read - write, read, u.output_tokens, write);
}
function claudeRate(model, u) {
  if (!u) return null;
  const name = String(model).replace(/-\d{8}$/, '');
  const read = u.cache_read_input_tokens ?? 0,
    write = u.cache_creation_input_tokens ?? 0;
  const long = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const short = u.cache_creation?.ephemeral_5m_input_tokens ?? write - long;
  if (![u.input_tokens, read, write, short, long, u.output_tokens].every(count)) return null;
  let r = anthropic.get(name);
  if (name === 'claude-haiku-5-5' && u.input_tokens + read + write > 100000)
    r = [0.5, 0.05, 2.5, 0.625, 1];
  if (write !== short + long || long > write)
    return quote(undefined, u.input_tokens, read, u.output_tokens, write);
  return quote(r, u.input_tokens, read, u.output_tokens, write - long, long);
}
function geminiRate(model, u) {
  if (!u) return null;
  const { input_tokens: input, output_tokens: output, cache_read_tokens: read = 0 } = u;
  if (![input, output, read].every(count) || read > input || !count(input + output)) return null;
  // Antigravity includes cache hits in input and thinking in output.
  return quote(google.get(model), input - read, read, output);
}
function counter() {
  return {
    total: 0,
    input: 0,
    output: 0,
    read: 0,
    write: 0,
    usd: 0,
    calls: 0,
    agents: 0,
    partial: false,
  };
}
function add(dest, v) {
  if (!v) {
    dest.partial = true;
    return;
  }
  for (const field of ['total', 'input', 'output', 'read', 'write']) dest[field] += v[field];
  dest.usd = dest.usd == null || v.usd == null ? null : dest.usd + v.usd;
  dest.calls += v.calls ?? 1;
  dest.agents += v.agents ?? 0;
  if (v.partial) dest.partial = true;
}
module.exports = { codexRate, claudeRate, geminiRate, counter, add, count };
