'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { ZipReader, Uint8ArrayReader, Uint8ArrayWriter } = require('@zip.js/zip.js');
const { name, version } = require('../package.json');

// Inspect the actual ZIPs, including paths as written by the CLI on each OS.
async function unpack(bytes) {
  const zip = new ZipReader(new Uint8ArrayReader(bytes));
  const result = new Map();
  try {
    for (const entry of await zip.getEntries()) {
      if (entry.directory) continue;
      assert.ok(!result.has(entry.filename), 'Duplicate archive entry');
      result.set(
        entry.filename,
        Buffer.from(await entry.getData(new Uint8ArrayWriter(), { checkSignature: true })),
      );
    }
    return result;
  } finally {
    await zip.close();
  }
}

async function verify() {
  const plugin = await unpack(
    fs.readFileSync('dist/' + name + '-' + version + '.streamDeckPlugin'),
  );
  const root = 'com.dawidniedzwiedz.ai-monitor.sdPlugin/';
  const manifest = JSON.parse(plugin.get(root + 'manifest.json'));
  assert.equal(manifest.Version, version + '.0');
  assert.deepEqual(manifest.OS.map((o) => o.Platform).sort(), ['mac', 'windows']);
  const { buildProfile, layouts } = require('./profile.cjs');
  assert.equal(manifest.Profiles.length, Object.keys(layouts).length);
  assert.equal(manifest.UUID + '.sdPlugin/', root);
  assert.equal(manifest.Author, 'Dawid Niedzwiedz');
  for (const file of [
    'providers.js',
    'gemini.js',
    'discovery.js',
    'radar.js',
    'accounts.js',
    'account-art.js',
    'roster.js',
    'setup.js',
    'settings.js',
    manifest.PropertyInspectorPath,
    'plugin.js',
    'sessions.js',
  ])
    assert.deepEqual(plugin.get(root + file), fs.readFileSync(root + file));
  for (const [layout, { name: Name, size, type }] of Object.entries(layouts)) {
    assert.deepEqual(
      manifest.Profiles.find((p) => p.Name === Name),
      {
        Name,
        DeviceType: type ?? (layout.startsWith('xl') ? 2 : 0),
        AutoInstall: size === 0,
        DontAutoSwitchWhenInstalled: false,
        Readonly: false,
      },
    );
    const bundled = plugin.get(root + Name + '.streamDeckProfile');
    if (!size)
      assert.deepEqual(
        bundled,
        fs.readFileSync('dist/' + name + '-' + layout + '-' + version + '.streamDeckProfile'),
      );
    assert.deepEqual(bundled, Buffer.from(await buildProfile(layout)));
  }
  console.log(
    'Verified all ' +
      manifest.Profiles.length +
      ' profile templates, standalone copies and runtime files.',
  );
}
if (require.main === module) verify();
module.exports = { unpack };
