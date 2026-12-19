'use strict';
const fs = require('node:fs');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');
const { start, surface, xl, heading, accounts, compact, label } = require('./layout-preview.cjs');
const save = (name, img) => fs.writeFileSync('docs/' + name + '.png', img.asPng());
const demo = { active: 'og', now: start + 1000 };
save('preview', xl(demo));
save(
  'accounts',
  surface(
    1600,
    900,
    (b) =>
      heading(
        'One row, different Claude profiles',
        'The account key changes what you monitor. Your sign-ins stay in place.',
      ) + accounts(b, demo),
  ),
);
save(
  'classic-layout',
  surface(
    1600,
    900,
    (b) =>
      heading(
        'Live layouts for smaller decks',
        'Each provider has an account key. Add extra actions to any available key.',
      ) + compact(b, demo),
  ),
);
save(
  'auto-setup',
  surface(
    1600,
    746,
    (b) =>
      heading(
        'Add a provider with SCAN',
        'Sign in to the local tool, then press the radar key. Your other rows stay in place.',
      ) +
      label(74, 279, 'Before   /   Two providers', 30, '#a4caff', 700) +
      b('xl', 74, 310, 702, { ...demo, gemini: false, focus: 'scan', scan: { found: 2 } }) +
      label(826, 279, 'After   /   Gemini detected', 30, '#65efc3', 700) +
      b('xl', 826, 310, 702, { ...demo, focus: 'scan', scan: { found: 3 } }),
  ),
);
const gif = GIFEncoder();
let palette;
for (let i = 0; i < 64; i++) {
  const img = xl(
    {
      now: start + i * 125,
      elapsed: { g: 4750 },
      active: i < 38 ? 'og' : 'o',
      claude: i < 32 ? 'c' : 'pro',
      focus: i >= 24 && i < 38 ? 'caccount' : '',
      scan: i < 12 ? { busy: true } : i < 26 ? { found: 3 } : {},
    },
    912,
  );
  if (!palette) palette = quantize(img.pixels, 256);
  gif.writeFrame(applyPalette(img.pixels, palette), img.width, img.height, {
    palette: i ? undefined : palette,
    delay: i % 2 ? 130 : 120,
    repeat: 0,
  });
}
gif.finish();
fs.writeFileSync('docs/preview.gif', gif.bytes());
