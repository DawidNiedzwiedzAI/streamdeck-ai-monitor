'use strict';
// Draw documentation from the same layout templates and key renderer as the installer.
const { Resvg } = require('@resvg/resvg-js');
const fs = require('node:fs');
const { layouts } = require('./profile.cjs');
const dir = '../com.dawidniedzwiedz.ai-monitor.sdPlugin/';
const { catalog, selectKeys, modes } = require(dir + 'providers');
const { ordered, target } = require(dir + 'setup');
const { render } = require(dir + 'art');
module.exports = function diagrams({ o, c, g, usage, usd, weekly, start }) {
  const w = 1480;
  const face = 'Arial, sans-serif';
  const write = (x, y, s, size = 25, color = '#aebfd2', weight = 400) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-family="' +
    face +
    '" font-size="' +
    size +
    '" fill="' +
    color +
    '" font-weight="' +
    weight +
    '">' +
    s +
    '</text>';
  const rect = (x, y, width, height, r, fill, stroke = fill) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    width +
    '" height="' +
    height +
    '" rx="' +
    r +
    '" fill="' +
    fill +
    '" stroke="' +
    stroke +
    '" stroke-width="2"/>';
  const img = (file, h, body) => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '"><rect width="100%" height="100%" fill="#0c121c"/>' +
      body +
      '</svg>';
    fs.writeFileSync(
      'docs/' + file + '.png',
      new Resvg(raw, { font: { loadSystemFonts: true, defaultFontFamily: 'Arial' } })
        .render()
        .asPng(),
    );
  };
  let serial = 0;
  function key(kind, x, y, width) {
    if (!kind) return rect(x, y, width, width, width / 7, '#0e1621', '#283748');
    const { provider, group } = catalog.get(kind) || {};
    const data =
      group === 'allowance' ? { o: usage, c: usd, g: weekly }[provider] : { o, c, g }[provider];
    const id = 'img' + ++serial;
    const inner = render(kind, data, start)
      .replace(/<svg[^>]*>|<\/svg>/g, '')
      .replaceAll('id="', 'id="' + id)
      .replaceAll('url(#', 'url(#' + id);
    return (
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') scale(' +
      width / 144 +
      ')"><defs><clipPath id="' +
      id +
      'mask"><rect width="144" height="144" rx="18"/></clipPath></defs><g clip-path="url(#' +
      id +
      'mask)">' +
      inner +
      '</g></g>'
    );
  }
  function grid(type, status, x, y, size, rows) {
    const list = ordered(selectKeys(status, modes()));
    const layout = Object.values(layouts).find((l) => l.name === target(type, list.length));
    let body = '',
      slot = 0;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < (type === 2 ? 8 : 5); i++) {
        const item = layout.rows[j]?.[i];
        body += key(
          item === 'slot' ? list[slot++] : item,
          x + i * (size + 14),
          y + j * (size + 14),
          size,
        );
      }
    return body;
  }
  const both = { tasks: true, allowance: true };
  const full = { o: both, c: both };
  const blue = '#74d6ff',
    orange = '#ffb075',
    mint = '#87e4c3';
  let body =
    key('setup', 42, 32, 90) +
    write(160, 68, 'Auto setup', 42, '#f5f8ff', 700) +
    write(160, 107, 'The first scan checks task history and limits separately.', 27);
  body += write(1182, 67, 'STREAM DECK XL', 25, blue, 700) + write(1182, 105, 'Top rows shown', 24);
  const examples = [
    ['Codex only', 'Tasks and weekly limit', blue, { o: both }, 7],
    ['Claude Code only', 'Tasks and monthly budget', orange, { c: both }, 7],
    ['Claude Code only', 'Tasks, no supported budget', orange, { c: { tasks: true } }, 4],
    ['Gemini only', 'Antigravity CLI · weekly limit', mint, { g: both }, 7],
    ['All three providers', 'Tasks and limits', mint, { ...full, g: both }, 21],
  ];
  let y = 152;
  for (const [title, subtitle, color, data, n] of examples) {
    const rows = n === 21 ? 3 : 1,
      h = rows * 124 + 36,
      cy = y + h / 2;
    body += rect(30, y, 1420, h, 19, '#162131');
    body +=
      write(58, cy - 30, n + ' KEYS', 21, color, 700) +
      write(58, cy + 10, title, 33, '#f6f9ff', 700) +
      write(58, cy + 46, subtitle, 24);
    body += grid(2, data, 462, y + 25, 110, rows);
    y += h + 16;
  }
  body += write(44, y + 27, 'Example data   /   Empty keys are free for your shortcuts.', 23);
  img('auto-setup', y + 60, body);
  const classic =
    write(52, 79, '15-key Stream Deck', 44, '#ffffff', 700) +
    write(52, 127, 'Codex + Claude Code  /  14 keys', 30, mint, 700) +
    write(52, 211, 'First row', 25, blue, 700) +
    write(52, 249, 'Codex', 32, '#ffffff', 700) +
    write(52, 311, 'Second row', 25, orange, 700) +
    write(52, 349, 'Claude Code', 32, '#ffffff', 700) +
    write(52, 411, 'Bottom row', 25, mint, 700) +
    write(52, 449, 'One free key in the center', 28, '#ffffff', 700) +
    write(52, 527, 'Example data', 21) +
    grid(0, full, 580, 44, 158, 3);
  img('classic-layout', 590, classic);
};
