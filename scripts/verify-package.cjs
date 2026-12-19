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
  const { buildProfile } = require('./profile.cjs');
  assert.equal(manifest.Profiles.length, 2);
  assert.equal(manifest.UUID + '.sdPlugin/', root);
  assert.equal(manifest.Author, 'Dawid Niedzwiedz');
  for (const [layout, Name, DeviceType] of [
    ['xl', 'AI Monitor XL', 2],
    ['classic', 'AI Monitor 15', 0],
  ]) {
    assert.deepEqual(
      manifest.Profiles.find((p) => p.DeviceType === DeviceType),
      {
        Name,
        DeviceType,
        AutoInstall: true,
        DontAutoSwitchWhenInstalled: false,
        Readonly: false,
      },
    );
    const bundled = plugin.get(root + Name + '.streamDeckProfile');
    assert.deepEqual(
      bundled,
      fs.readFileSync('dist/' + name + '-' + layout + '-' + version + '.streamDeckProfile'),
    );
    assert.deepEqual(bundled, Buffer.from(await buildProfile(layout)));
    console.log('Verified the bundled ' + Name + ' profile and standalone copy.');
  }
}
if (require.main === module) verify();
module.exports = { unpack };
