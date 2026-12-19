'use strict';
const { TAU, two, round, begin, end, gradient, label, dot, star, wave } = require('./svg');
const budget = require('./budget');
const { catalog } = require('./providers');
const { statusImage } = require('./setup');
const { radar } = require('./radar');
const safe = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function width(s) {
  return [...s].reduce(
    (w, c) =>
      w +
      (/[ !.,:;|iIl'’]/.test(c)
        ? 0.32
        : /[MW@%mw]/.test(c)
          ? 0.94
          : /[A-ZŻŹĆÓĘĄŚŁŃ]/.test(c)
            ? 0.71
            : /[^\u0000-\u024f]/.test(c)
              ? 1
              : 0.59),
    0,
  );
}
function fit(v, n = 32, span = 125) {
  return Math.min(n, Math.floor(span / Math.max(1, width(v))));
}
function linesOf(s) {
  const lines = [];
  let line = '';
  for (let word of s.split(/\s+/)) {
    if (line && width(line + word) > 6.25) {
      lines.push(line);
      line = '';
    }
    for (const c of word) {
      if (width(line + c) > 6.25) {
        lines.push(line);
        line = '';
      }
      line += c;
    }
    line += ' ';
  }
  if (line.trim()) lines.push(line);
  return lines.map((v) => v.trim()).filter(Boolean);
}
function modelLabel(model) {
  if (!model) return ['—', ''];
  const gemini = model.match(/^gemini-(?:[0-9.]+-)?(helium|hydrogen|neon|carbon)(?:-|$)/i);
  if (gemini) return ['Gemini', gemini[1][0].toUpperCase() + gemini[1].slice(1)];
  const c = model.match(/^claude-(haiku|opus|sonnet)-(\d+)(?:-(\d{1,2})(?:-|$))?/i);
  if (c) return [c[1][0].toUpperCase() + c[1].slice(1), c[2] + (c[3] ? '.' + c[3] : '')];
  const g = model.match(/^gpt-([\d.]+)(?:-(.+))?/i);
  if (g)
    return ['GPT-' + g[1], g[2] ? g[2][0].toUpperCase() + g[2].slice(1).replaceAll('-', ' ') : ''];
  return linesOf(model.replace(/-/g, ' ')).slice(0, 2);
}
function elapsed(d, now) {
  if (!d) return ['—', ''];
  const ms = d.state === 'active' ? now - d.start : d.duration;
  if (!Number.isFinite(ms)) return ['—', ''];
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec >= 3600)
    return [
      Math.floor(sec / 3600) + 'h ' + two(Math.floor(sec / 60) % 60) + 'm',
      two(sec % 60) + ' s',
    ];
  return [two(Math.floor(sec / 60)) + ':' + two(sec % 60), 'min · sec'];
}
const mint = ['#022f2b', '#056248', '#0abd77', '#77ffbf', '#ceffe6'];
const ocean = ['#051748', '#0644a3', '#089fea', '#68f3ff', '#c5f8ff'];
const ember = ['#3c1030', '#9b2b21', '#f57124', '#ffd389', '#fff0d9'];
function tile(key, d, now) {
  const { theme, role: type } = catalog.get(key);
  const a = (TAU * (now % 6000)) / 6000,
    live = d?.state === 'active';
  const [ink, mid, base, glow, pale] = { ocean, ember, mint }[theme];
  const phase = a;
  let svg =
    begin +
    '<defs>' +
    gradient('bg', [ink, mid, base], 0.7, 1) +
    gradient('shine', [glow, base], 1, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>';
  svg += wave(133, 5, phase, glow, 0.34) + wave(139, 5, -phase, glow, 0.69);
  svg +=
    star(12, 40 + 3 * Math.sin(phase), 5, 0.72) + star(131, 105 + 5 * Math.sin(phase), 5, 0.82);
  function tag(v) {
    svg +=
      `<rect x="17" y="12" width="110" height="29" rx="14.5" fill="${ink}" opacity=".79"/>` +
      label(safe(v), 34, fit(v, 20, 99));
  }
  function big(v, y, n, color = '#fff') {
    const sz = fit(v, n);
    svg += label(safe(v), y + 2, sz, ink) + label(safe(v), y, sz, color);
  }
  if (type === 'model') {
    tag('MODEL');
    const [main, minor] = modelLabel(d?.model);
    big(main, minor ? 79 : 92, minor ? 35 : 38);
    if (minor) big(minor, 111, 29, pale);
    for (let i = 0; i < 3; i++)
      svg += star(52 + 20 * i, 122, 3 + 1.6 * Math.cos(a + i * 1.6), 0.84);
  } else if (type === 'effort') {
    tag('THINKING');
    const val = d?.effort?.toLowerCase() || '';
    const names = {
      minimal: 'Minimal',
      none: 'Off',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      xhigh: 'XHigh',
      max: 'Max',
      auto: 'Auto',
    };
    const n = { minimal: 1, low: 2, medium: 3, high: 4, xhigh: 5, max: 6 }[val] || 0;
    big(names[val] || val || '—', 81, 36);
    for (let i = 0; i < 6; i++) {
      const h = round(8 + i * 4 + (i < n ? 3 * Math.sin(2 * a - i) : 0));
      svg += `<rect x="${22 + i * 17}" y="${119 - h}" width="13" height="${h}" rx="4" fill="${i < n ? glow : ink}" opacity="${i < n ? 1 : 0.45}"/>`;
    }
  } else {
    tag(
      live
        ? 'ACTIVE'
        : { done: 'LAST', stopped: 'STOP', error: 'ERROR', unknown: 'IDLE' }[d?.state] || 'TIME',
    );
    const [v, caption] = elapsed(d, now);
    big(v, 89, 43);
    if (caption) svg += label(caption, 115, 19, pale);
    if (live) {
      for (let j = 0; j < 3; j++)
        svg += dot(56 + j * 16, 51, 3.2 + 1.5 * Math.sin(3 * a - j * 1.4), glow);
    } else if (d?.state === 'done')
      svg += `<path d="M64 50l6 6 11-11" fill="none" stroke="${glow}" stroke-linecap="round" stroke-width="4"/>`;
  }
  return svg + end;
}
const { renderTokens } = require('./token-art');
function render(kind, d, now, opts = {}) {
  const id = require('./accounts').accountId(kind);
  if (id) return require('./account-art').accountFace(id, d, now);
  if (kind === 'scan') return radar(now, opts);
  if (kind === 'setup' || kind === 'slot') return statusImage(undefined, undefined, now);
  const { role, group } = catalog.get(kind);
  if (role === 'tokens') return renderTokens(kind, d, now, opts);
  return group === 'allowance' ? budget.render(kind, d, now, opts) : tile(kind, d, now);
}
module.exports = { render, modelLabel, elapsed };
