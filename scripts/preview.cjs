const { Resvg } = require('@resvg/resvg-js');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');
const fs = require('node:fs');
const { render } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/art');
const { geminiRate } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/pricing');
const gif = GIFEncoder();
const start = Date.UTC(2030, 3, 17, 12, 0, 0); // Fictional, reproducible example.
const usage = { left: 75, reset: start + 372600000, readAt: start };
const usd = {
  left: 36,
  remaining: 3600,
  limit: 10000,
  used: 6400,
  readAt: start,
  reset: Date.UTC(2030, 4, 1),
};
const o = { model: 'gpt-5.4', effort: 'xhigh', state: 'active', start: start - 245000 };
const c = {
  model: 'claude-sonnet-4-6',
  effort: 'medium',
  state: 'done',
  duration: 192000,
  start: start - 192000,
};
o.tokens = {
  total: 1240000,
  input: 1232000,
  output: 8000,
  read: 1020000,
  write: 0,
  usd: 1.16,
  calls: 14,
  agents: 2,
};
c.tokens = {
  total: 358600,
  input: 352000,
  output: 6600,
  read: 300000,
  write: 12000,
  usd: 0.354,
  calls: 8,
  agents: 1,
};
const g = {
  model: 'gemini-helium',
  effort: 'high',
  state: 'done',
  duration: 67000,
  start: start - 67000,
  tokens: {
    ...geminiRate('gemini-helium', {
      input_tokens: 55100,
      output_tokens: 3100,
      cache_read_tokens: 12000,
    }),
    calls: 3,
  },
};
const weekly = { left: 82, reset: start + 194400000, readAt: start };
const w = 1306,
  h = 662;
function key(x, y, svg) {
  const prefix = 'k' + x + '_' + y + '_';
  const inner = svg
    .replace(/<svg[^>]*>|<\/svg>/g, '')
    .replaceAll('id="', 'id="' + prefix)
    .replaceAll('url(#', 'url(#' + prefix);
  return (
    '<g transform="translate(' +
    (14 + 162 * x) +
    ' ' +
    (16 + 162 * y) +
    ')"><rect x="-5" y="-5" width="154" height="154" rx="22" fill="#08090d" stroke="#42434a" stroke-width="2"/><g clip-path="url(#key)">' +
    inner +
    '</g></g>'
  );
}
function draw(i, opts = {}) {
  const t = start + 125 * i;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><clipPath id="key"><rect width="144" height="144" rx="16"/></clipPath></defs><rect width="${w}" height="${h}" rx="15" fill="#22232a"/>`;
  for (let y = 0; y < 4; y++) svg += key(7, y, '');
  for (let x = 0; x < 7; x++)
    svg += key(
      x,
      3,
      x === 3 ? render('scan', null, t, i < 12 ? { busy: true } : i < 28 ? { found: 3 } : {}) : '',
    );
  for (const [x, k] of ['week', 'used', 'reset', 'model', 'effort', 'time', 'tokens'].entries()) {
    svg += key(
      x,
      2,
      x < 3
        ? render(['gleft', 'gused', 'greset'][x], weekly, t, opts)
        : render('g' + k, g, t, opts),
    );
    svg += key(x, 0, x < 3 ? render(k, usage, t, opts) : render('o' + k, o, t, opts));
    svg += key(
      x,
      1,
      x < 3 ? render(['cleft', 'ccash', 'creset'][x], usd, t, opts) : render('c' + k, c, t, opts),
    );
  }
  return new Resvg(svg + '</svg>', {
    background: '#22232a',
    font: { loadSystemFonts: true },
  }).render();
}
require('./layout-preview.cjs')({ o, c, g, usage, usd, weekly, start });
let palette;
for (let i = 0; i < 48; i++) {
  const frame = draw(i);
  if (!i) {
    fs.mkdirSync('docs', { recursive: true });
    fs.writeFileSync('docs/preview.png', frame.asPng());
    palette = quantize(frame.pixels, 256);
  }
  gif.writeFrame(applyPalette(frame.pixels, palette), w, h, {
    palette: i === 0 ? palette : undefined,
    delay: i % 2 ? 130 : 120,
    repeat: 0,
  });
}
gif.finish();
fs.writeFileSync('docs/preview.gif', gif.bytes());
