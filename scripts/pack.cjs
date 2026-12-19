'use strict';
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { profileFiles, layouts } = require('./profile.cjs');
const { name, version } = require('../package.json');
const plugin = 'com.dawidniedzwiedz.ai-monitor.sdPlugin';
const manifest = require('../' + plugin + '/manifest.json');
if (manifest.Version !== version + '.0')
  throw new Error('Manifest and package versions must match.');
const notice = require('./pricing-review.cjs').reviewNotice();
if (notice) console.warn((process.env.GITHUB_ACTIONS === 'true' ? '::warning::' : '') + notice);
const cliDir = path.resolve('node_modules', '@elgato', 'cli');
const bin = require(path.join(cliDir, 'package.json')).bin;
const entry = typeof bin === 'string' ? bin : bin.streamdeck;
fs.mkdirSync('dist', { recursive: true });
const temp = fs.mkdtempSync(path.resolve('dist', 'build-'));
// The CLI normalizes the manifest on disk. Stage only the distribution files.
const staged = path.join(temp, plugin);
const files = [
  'LICENSE.txt',
  'manifest.json',
  ...profileFiles,
  'art.js',
  'budget.js',
  'meter.js',
  'macos.js',
  'plugin.js',
  'providers.js',
  'gemini.js',
  'discovery.js',
  'setup.js',
  'settings.html',
  'settings.js',
  'art/setup.svg',
  'art/scan.svg',
  'radar.js',
  'accounts.js',
  'account-art.js',
  'roster.js',
  'art/account.svg',
  'sessions.js',
  'pricing.js',
  'codex-tokens.js',
  'claude-tokens.js',
  'token-art.js',
  'svg.js',
  'usage.js',
  ...['cash', 'category', 'clock', 'level', 'model', 'percent', 'tokens'].map(
    (icon) => 'art/' + icon + '.svg',
  ),
  'art/plugin.png',
  'art/plugin@2x.png',
  ...manifest.Actions.map((action) => action.States[0].Image + '.svg'),
];
fs.mkdirSync(path.join(staged, 'art'), { recursive: true });
for (const f of files) {
  if (!profileFiles.includes(f) && !/^(art\/)?[a-zA-Z0-9@-]+\.(js|json|png|svg|txt|html)$/.test(f))
    throw new Error('Invalid asset path');
  fs.copyFileSync(path.join(plugin, f), path.join(staged, f), fs.constants.COPYFILE_EXCL);
}
execFileSync(
  process.execPath,
  [path.join(cliDir, entry), 'pack', staged, '--no-update-check', '--output', temp],
  { stdio: 'inherit' },
);
const built = path.join(temp, manifest.UUID + '.streamDeckPlugin');
const file = name + '-' + version + '.streamDeckPlugin';
const assets = [
  [file, fs.readFileSync(built)],
  ...Object.keys(layouts)
    .filter((k) => layouts[k].size === undefined || layouts[k].size === 0)
    .map((layout) => [
      name + '-' + layout + '-' + version + '.streamDeckProfile',
      fs.readFileSync(path.join(staged, layouts[layout].name + '.streamDeckProfile')),
    ]),
];
let hashes = '';
for (const [filename, bytes] of assets) {
  fs.writeFileSync(path.join('dist', filename), bytes);
  hashes += createHash('sha256').update(bytes).digest('hex') + '  ' + filename + '\n';
}
fs.writeFileSync('dist/SHA256SUMS.txt', hashes);
fs.unlinkSync(built);
for (const f of files) fs.unlinkSync(path.join(staged, f));
fs.rmdirSync(path.join(staged, 'art'));
fs.rmdirSync(staged);
fs.rmdirSync(temp);
console.log('Packaged dist/' + file);
