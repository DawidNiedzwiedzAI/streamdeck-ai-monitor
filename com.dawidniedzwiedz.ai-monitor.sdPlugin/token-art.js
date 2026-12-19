'use strict';
const { begin, end, TAU, label, gradient, dot, star, wave } = require('./svg');

function compact(n) {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1000) return String(Math.round(n));
  const idx = Math.min(3, Math.floor(Math.log10(Math.round(n)) / 3));
  const val = n / 1000 ** idx;
  if (val >= 999.5 && idx < 3) return '1' + ['', 'K', 'M', 'B'][idx + 1];
  return Number(val.toFixed(val >= 100 ? 0 : val >= 10 ? 1 : 2)) + ['', 'K', 'M', 'B'][idx];
}
function money(n) {
  if (!Number.isFinite(n)) return 'USD —';
  if (n > 0 && n < 0.01) return '&lt;$0.01';
  return '~$' + (n >= 1000 ? compact(n) : n.toFixed(2));
}
function renderTokens(kind, task, now, opts = {}) {
  const { theme, provider } = require('./providers').catalog.get(kind);
  const [ink, mid, base, light, pale] = {
    mint: ['#012b26', '#04684c', '#0abc77', '#63ffc1', '#d2ffed'],
    ocean: ['#051945', '#0645a2', '#08a5e8', '#5ffaff', '#d6ffff'],
    ember: ['#44102c', '#a6331b', '#fb7722', '#ffdb71', '#fff1cb'],
  }[theme];
  const t = (now % 6000) / 6000,
    a = TAU * t;
  const active = task?.state === 'active',
    v = task?.tokens;
  const has = v?.calls > 0;
  const partial = !!v?.partial;
  const accent = partial ? '#ffe784' : light;
  let svg =
    begin +
    '<defs>' +
    gradient('bg', [ink, mid, base], 0.8, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>';
  svg += wave(133, 5, a, light, 0.38) + wave(140, 5, -a, light, 0.74);
  const pulse = active ? 2 : 1;
  // Moving lights trace the lower edge of the card.
  for (let i = 0; i < 5; i++) {
    const x = (t * 144 * pulse + 31 * i) % 144;
    svg += dot(
      x,
      132 + 4 * Math.sin(x / 24 + a),
      1.2 + i * 0.34,
      pale,
      0.5 + 0.28 * Math.sin(a + i),
    );
  }
  function chip(text) {
    svg += `<rect x="14" y="11" width="116" height="30" rx="15" fill="${ink}" opacity=".87"/>`;
    if (active && !opts.detail) svg += dot(25, 26, 3.8, accent, 0.65 + 0.34 * Math.sin(3 * a));
    svg += label(
      text,
      33,
      text.length > 7 ? 16 : 19,
      partial ? accent : '#fff',
      active && !opts.detail ? 76 : 72,
    );
  }
  function big(text, y, size, col = '#fff') {
    svg += label(text, y + 2, size, ink) + label(text, y, size, col);
  }
  if (opts.detail && has) {
    if (opts.second) {
      chip(partial ? 'PARTIAL' : 'TOTAL');
      const exact = v.total.toLocaleString('en-US');
      big(exact, 71, Math.min(31, Math.floor(210 / exact.length)));
      svg += label(v.calls + (v.calls === 1 ? ' CALL' : ' CALLS'), 97, 20, pale);
      svg += label(
        provider === 'g' ? 'MAIN ONLY' : v.agents + (v.agents === 1 ? ' AGENT' : ' AGENTS'),
        120,
        20,
      );
    } else {
      chip(partial ? 'PARTIAL' : 'DETAILS');
      for (const [i, [name, n]] of [
        ['IN', v.input],
        ['OUT', v.output],
        ['HIT', v.read],
      ].entries()) {
        const y = 65 + i * 27,
          amount = compact(n);
        svg += label(name, y, 18, pale, 34);
        svg += label(amount, y, amount.length > 5 ? 19 : 22, '#fff', 95);
      }
    }
  } else {
    chip(partial ? 'PARTIAL' : 'TOKENS');
    let n = v?.total,
      usd = v?.usd;
    if (has && opts.from && active && opts.changed && now - opts.changed < 700) {
      const progress = 1 - (1 - Math.max(0, (now - opts.changed) / 700)) ** 3;
      n = Math.round(opts.from.total + (v.total - opts.from.total) * progress);
      if (usd != null && opts.from.usd != null)
        usd = opts.from.usd + (v.usd - opts.from.usd) * progress;
    }
    const total = has ? compact(n) : active ? '•••' : '—';
    const dollars = has
      ? provider === 'g'
        ? v.calls + (v.calls === 1 ? ' CALL' : ' CALLS')
        : money(usd)
      : active
        ? 'WAITING'
        : 'NO DATA';
    const len = total.length;
    big(total, 84, len >= 6 ? 32 : len === 5 ? 37 : len === 4 ? 43 : 48);
    svg += `<rect x="11" y="92" width="122" height="33" rx="11" fill="${ink}" opacity=".69"/>`;
    svg += label(
      dollars,
      117,
      has ? (dollars.length > 7 ? 22 : dollars.length === 7 ? 24 : 28) : 18,
      pale,
    );
    svg +=
      star(12, 48 + 3 * Math.sin(a), 5, 0.8) +
      star(132, 88 + 2 * Math.cos(a), 4 + Math.sin(a), 0.9);
  }
  return svg + end;
}
module.exports = { renderTokens, compact, money };
