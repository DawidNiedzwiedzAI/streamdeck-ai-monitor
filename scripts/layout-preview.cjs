'use strict';
// Draw fictional examples with the shipping profile templates and SVG renderers.
// This module never runs discovery, starts a provider or reads a user profile.
const { Resvg } = require('@resvg/resvg-js');
const { join } = require('node:path');
const { existsSync } = require('node:fs');
const { layouts } = require('./profile.cjs');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { render } = require(dir + 'art');
const { catalog } = require(dir + 'providers');
const { accountId } = require(dir + 'accounts');
const { openChat, freeNotice } = require(dir + 'account-art');
const { claudeRate, geminiRate, codexRate, counter, add } = require(dir + 'pricing');
const { version } = require('../package.json');
const start = Date.UTC(2030, 3, 17, 12);
const files =
  process.platform === 'win32'
    ? ['segoeui.ttf', 'segoeuib.ttf', 'arial.ttf', 'arialbd.ttf']
        .map((name) => join(process.env.SystemRoot, 'Fonts', name))
        .filter(existsSync)
    : [];
const family = files.length ? 'Segoe UI' : 'Arial';
const font = { loadSystemFonts: !files.length, fontFiles: files, defaultFontFamily: family };
const blue = '#74d6ff',
  orange = '#ffab76',
  green = '#53e9bd';
const profiles = {
  o: { role: 'Personal', plan: 'Pro', index: 1, count: 1 },
  c: { role: 'Work', plan: 'Enterprise', index: 1, count: 2 },
  g: { role: 'Personal', index: 1, count: 1 },
  pro: { role: 'Personal', plan: 'Pro', index: 2, count: 2 },
  free: { role: 'Personal', web: true, index: 2, count: 2 },
};
const limits = {
  o: { left: 75, reset: start + 372600000, readAt: start },
  c: {
    left: 36,
    used: 6400,
    remaining: 3600,
    limit: 10000,
    reset: Date.UTC(2030, 4, 1),
    readAt: start,
  },
  g: { left: 82, reset: start + 194400000, readAt: start },
  pro: { weekly: true, left: 68, reset: start + 296400000, readAt: start },
};
function calls(n, agents, sample) {
  const value = counter();
  for (let i = 0; i < n; i++) add(value, sample);
  value.agents = agents;
  return value;
}
const tasks = {
  o: {
    model: 'gpt-5.4',
    effort: 'xhigh',
    duration: 245000,
    tokens: calls(
      14,
      2,
      codexRate('gpt-5.4', { input_tokens: 88000, cached_input_tokens: 73000, output_tokens: 600 }),
    ),
  },
  c: {
    model: 'claude-sonnet-5-5',
    effort: 'medium',
    duration: 192000,
    tokens: calls(
      8,
      1,
      claudeRate('claude-sonnet-5-5', {
        input_tokens: 5000,
        cache_read_input_tokens: 37500,
        cache_creation_input_tokens: 1500,
        output_tokens: 825,
      }),
    ),
  },
  pro: {
    model: 'claude-opus-5-5',
    effort: 'high',
    duration: 46000,
    tokens: calls(
      3,
      0,
      claudeRate('claude-opus-5-5', {
        input_tokens: 4200,
        cache_read_input_tokens: 12500,
        output_tokens: 925,
      }),
    ),
  },
  g: {
    model: 'gemini-helium',
    effort: 'high',
    duration: 67000,
    tokens: {
      ...geminiRate('gemini-helium', {
        input_tokens: 55100,
        output_tokens: 3100,
        cache_read_tokens: 12000,
      }),
      calls: 3,
    },
  },
};
function key(kind, opts, layout) {
  if (!kind) return '';
  const { now = start, active = 'o', claude = 'c', gemini = true, scan = {}, detail = {} } = opts;
  if (kind === 'scan') return render(kind, null, now, scan);
  const account = accountId(kind),
    id = account || catalog.get(kind).provider;
  if (!gemini && id === 'g') return '';
  const source = id === 'c' ? claude : id;
  const processing = source !== 'free' && active.includes(id);
  if (account) return render(kind, { ...profiles[source], processing }, now);
  if (source === 'free')
    return kind === 'cleft'
      ? openChat(now)
      : kind === 'ccash' || (kind === 'cmodel' && layout === 'classic')
        ? freeNotice()
        : '';
  const task = tasks[source];
  const elapsed = opts.elapsed?.[id] ?? 0;
  const value =
    catalog.get(kind).group === 'allowance'
      ? limits[source]
      : {
          ...task,
          state: processing ? 'active' : 'done',
          start: start - task.duration,
          duration: task.duration + elapsed,
        };
  return render(kind, value, now, { hasAccount: true, ...detail[kind] });
}
function label(x, y, text, size, color = '#f2f6ff', weight = 400, anchor = 'start') {
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${text}</text>`;
}
function box(x, y, w, h, r, fill, stroke = fill, sw = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
function surface(w, h, draw) {
  let serial = 0;
  function tile(x, y, kind, opts, layout) {
    const prefix = 'k' + ++serial + '_';
    const face = key(kind, opts, layout)
      .replace(/<svg[^>]*>|<\/svg>/g, '')
      .replaceAll('id="', 'id="' + prefix)
      .replaceAll('url(#', 'url(#' + prefix);
    const mark = opts.focus === kind && kind && opts.focus;
    return (
      `<g transform="translate(${x} ${y})">` +
      box(-6, -6, 156, 156, 23, '#080b12', mark ? '#f8fafc' : '#3d4758', mark ? 4 : 1.75) +
      '<g clip-path="url(#key)">' +
      box(0, 0, 144, 144, 16, '#090c12') +
      face +
      '</g></g>'
    );
  }
  function board(layout, x, y, width, opts = {}, rowOnly = false) {
    const { rows } = layouts[layout + '-start'];
    const grid = rowOnly ? [rows[1]] : rows;
    const cols = Math.max(...grid.map((row) => row.length)),
      n = grid.length;
    const size = cols * 166 + 26;
    let result =
      `<g transform="translate(${x} ${y}) scale(${width / size})">` +
      box(0, 0, size, n * 166 + 26, 32, '#1c2432', '#475367', 2);
    for (const [iy, row] of grid.entries())
      for (let ix = 0; ix < cols; ix++)
        result += tile(24 + ix * 166, 24 + iy * 166, row[ix], opts, layout);
    return result + '</g>';
  }
  const body = draw(board);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><clipPath id="key"><rect width="144" height="144" rx="16"/></clipPath><linearGradient id="stage" x2="1" y2="1"><stop stop-color="#131f32"/><stop offset="1" stop-color="#080c14"/></linearGradient></defs>` +
    box(0, 0, w, h, 0, 'url(#stage)') +
    body +
    '</svg>';
  return new Resvg(svg, { font }).render();
}
function xl(opts = {}, width = 1386) {
  return surface(width, Math.round(((width - 32) * 690) / 1354) + 32, (b) =>
    b('xl', 16, 16, width - 32, opts),
  );
}
function compact(b, opts) {
  return (
    label(72, 282, '15 keys', 33, blue, 700) +
    b('classic', 72, 315, 738, opts) +
    label(902, 282, 'Plus and Neo', 33, green, 700) +
    b('plus', 902, 315, 575, opts) +
    label(902, 695, 'Mini', 33, orange, 700) +
    label(902, 735, 'Scan again in', 23, '#c7d4e5') +
    label(902, 770, 'the inspector', 23, '#c7d4e5') +
    b('mini', 1157, 634, 320, opts)
  );
}
function heading(title, body, chapter = '') {
  let s = '';
  for (const [i, c] of [blue, orange, green].entries())
    s += box(74 + i * 13, 42 - i * 4, 8, 18 + i * 4, 4, c);
  return (
    s +
    label(124, 60, 'AI Monitor   /   Stream Deck', 27, '#ebf2ff', 700) +
    label(
      1525,
      59,
      (chapter ? chapter + '     /     ' : '') + 'v' + version + '     /     Sample data',
      24,
      '#b3c5da',
      400,
      'end',
    ) +
    label(70, 139, title, 58, '#f8fbff', 700) +
    label(74, 192, body, 31, '#c4d2e6')
  );
}
function accounts(b, opts) {
  const examples = [
    ['c', 'Work   /   1 of 2', 'Enterprise budget in USD'],
    ['pro', 'Personal   /   2 of 2', 'Weekly quota when reported'],
    ['free', 'Free web shortcut', 'An alternative to Personal CLI'],
  ];
  return examples
    .map(([claude, title, caption], i) => {
      const y = 242 + i * 211;
      return (
        label(75, y + 65, title, 33, [orange, blue, green][i], 700) +
        label(75, y + 110, caption, 24, '#c2cfe0') +
        b('xl', 480, y, 1040, { ...opts, active: '', claude }, true)
      );
    })
    .join('');
}
module.exports = { start, surface, xl, heading, accounts, compact, label, box };
