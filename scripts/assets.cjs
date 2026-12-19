const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '..', 'com.dawidniedzwiedz.ai-monitor.sdPlugin', 'art');
const { render } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/art');
fs.mkdirSync(dir, { recursive: true });
const icon = (name, body, size = 28) => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 28 28">' +
    body +
    '</svg>';
  if (name !== 'plugin') return fs.writeFileSync(path.join(dir, name + '.svg'), svg);
  const { Resvg } = require('@resvg/resvg-js');
  for (const z of [1, 2])
    fs.writeFileSync(
      path.join(dir, z === 1 ? 'plugin.png' : 'plugin@2x.png'),
      new Resvg(svg, { fitTo: { mode: 'zoom', value: z } }).render().asPng(),
    );
};
const clock =
  '<g fill="none" stroke="#fff" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="10.5"/><path d="M14 7.5V14L18.5 16.8"/></g>';
const percent =
  '<g fill="none" stroke="white" stroke-width="2.35" stroke-linecap="round"><circle cx="8" cy="8" r="3.3"/><circle cx="20" cy="20" r="3.3"/><path d="M6 22L22 6"/></g>';
const meter =
  '<g stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19a11 11 0 1 1 19 0 M14 13.5L19 8 M6 22H22"/><circle cx="14" cy="14" r="1.6" fill="#fff"/></g>';
icon(
  'cash',
  '<path d="M14 2V26 M21 8Q20 5 14 5C5 5 5 13 14 14C23 15 23 23 14 23Q8 23 7 20" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>',
  20,
);
icon('clock', clock, 20);
icon('percent', percent, 20);
icon('category', meter);
icon('setup', meter, 20);
icon(
  'scan',
  '<g stroke="white" fill="none" stroke-width="2.2" stroke-linecap="round"><circle cx="14" cy="14" r="11"/><circle cx="14" cy="14" r="6"/><path d="M14 14L23 5"/></g><circle cx="8" cy="17" r="2" fill="white"/>',
  20,
);
icon(
  'plugin',
  '<defs><linearGradient id="t" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#4af6ff"/><stop offset="0.5" stop-color="#0d52b9"/><stop offset="1" stop-color="#ff7928"/></linearGradient></defs><rect width="28" height="28" rx="5" fill="url(#t)"/>' +
    meter,
  256,
);

icon(
  'model',
  '<path d="M14 2l11 6v12l-11 6-11-6V8Z M3 8l11 6 11-6 M14 14v12" fill="none" stroke="#fff" stroke-width="2.3" stroke-linejoin="round"/>',
  20,
);
icon(
  'level',
  '<path d="M5 22v-4 M11 22V14 M17 22V10 M23 22V5" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>',
  20,
);

icon(
  'tokens',
  '<g stroke="#fff" stroke-width="2.1" fill="none" stroke-linecap="round"><ellipse cx="14" cy="7" rx="10" ry="4"/><path d="M4 7v14a10 4 0 0 0 20 0V7 M4 14a10 4 0 0 0 20 0"/></g>',
  20,
);
icon(
  'account',
  '<g stroke="white" fill="none" stroke-width="2.1"><circle cx="14" cy="8" r="5"/><path d="M4 25a10 9 0 0 1 20 0Z"/></g>',
);
for (const act of require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/manifest.json').Actions) {
  const k = act.UUID.split('.').pop();
  fs.writeFileSync(path.join(dir, k + '-key.svg'), render(k, null, 0));
}
