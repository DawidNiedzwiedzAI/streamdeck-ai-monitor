'use strict';
// A silent, captioned walkthrough. Only the local SVG renderers supply images.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { start, surface, heading, compact, box } = require('./layout-preview.cjs');
const fps = 8;
const scenes = [
  [
    5,
    'Three providers on one Stream Deck',
    'Read each row from left to right, from the selected account to the cost of the latest task.',
    () => ({ active: 'o' }),
  ],
  [
    5,
    'Find a new provider',
    'Live scans once at startup. After signing in to another tool, press SCAN in the bottom row.',
    (t) => ({
      gemini: t >= 2.5,
      focus: 'scan',
      scan: t < 0.75 ? {} : t < 2.5 ? { busy: true } : { found: 3 },
    }),
  ],
  [
    6,
    'Switch the account you monitor',
    'Work comes first. Press the Claude account key to see a separately signed-in Personal profile.',
    (t) => ({ focus: 'caccount', claude: t < 2.5 ? 'c' : 'pro' }),
  ],
  [
    5,
    'Use the Free web shortcut',
    'OPEN CHAT uses your current browser login. The optional Free shortcut has no usage data.',
    () => ({ claude: 'free', focus: 'cleft' }),
  ],
  [
    6,
    'Follow a task as it runs',
    'A colored trail follows each active account. It clears when the timer changes from ACTIVE to LAST.',
    (t) => ({
      active: t < 2 ? 'ocg' : t < 3.5 ? 'cg' : t < 4.5 ? 'g' : '',
      elapsed: { o: 23000, c: 24500, g: 25500 },
    }),
  ],
  [
    11,
    'Inspect the token estimate',
    'Press TOKENS for input, output and cache hits. Exact totals follow. Costs use estimated API rates.',
    (t) => ({
      active: '',
      elapsed: { o: 23000, c: 24500, g: 25500 },
      focus: 'otokens',
      detail: t < 1 ? {} : { otokens: { detail: true, second: t >= 6 } },
    }),
  ],
  [
    6,
    'Choose a compact layout',
    'On smaller decks, keep the account and limit together. Use Scan again in the Mini inspector.',
    () => ({ compact: true, active: 'oc' }),
  ],
  [
    4,
    'AI Monitor for Stream Deck',
    'Windows and macOS     /     Codex, Claude Code and Gemini in Antigravity CLI',
    () => ({ active: 'og' }),
  ],
];
async function main() {
  const ff = spawn(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      '1600x900',
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-r',
      '24',
      '-movflags',
      '+faststart',
      '-map_metadata',
      '-1',
      'docs/demo.mp4',
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
  );
  const closed = once(ff, 'close');
  let frame = 0;
  try {
    for (const [index, [seconds, title, info, options]] of scenes.entries()) {
      for (let i = 0; i < seconds * fps; i++, frame++) {
        const t = i / fps;
        const opts = { now: start + frame * 125, ...options(t) };
        const img = surface(1600, 900, (b) => {
          const section = heading(title, info, String(index + 1).padStart(2, '0') + ' of 08');
          const content = opts.compact ? compact(b, opts) : b('xl', 193, 223, 1214, opts);
          const progress = scenes
            .map(
              (_, j) =>
                box(74 + j * 183, 869, 171, 5, 2, j < index ? '#5eaacf' : '#2a384a') +
                (j === index
                  ? box(74 + j * 183, 869, (171 * (i + 1)) / (seconds * fps), 5, 2, '#70e7db')
                  : ''),
            )
            .join('');
          return section + content + progress;
        });
        if (!ff.stdin.write(img.pixels)) await once(ff.stdin, 'drain');
      }
      console.log('Rendered', title);
    }
  } finally {
    ff.stdin.end();
  }
  const [code] = await closed;
  if (code !== 0) throw Error('FFmpeg failed with exit code ' + code);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
