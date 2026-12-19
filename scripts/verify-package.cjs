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
  const root = 'pl.local.duometer.sdPlugin/';
  const manifest = JSON.parse(plugin.get(root + 'manifest.json'));
  assert.equal(manifest.Version, version + '.0');
  assert.deepEqual(manifest.OS.map((o) => o.Platform).sort(), ['mac', 'windows']);
  assert.deepEqual(manifest.Profiles, [
    {
      Name: 'AI Monitor XL',
      DeviceType: 2,
      AutoInstall: true,
      DontAutoSwitchWhenInstalled: false,
      Readonly: false,
    },
  ]);
  const bundled = plugin.get(root + manifest.Profiles[0].Name + '.streamDeckProfile');
  assert.deepEqual(
    bundled,
    fs.readFileSync('dist/' + name + '-xl-' + version + '.streamDeckProfile'),
  );
  const { buildProfile } = require('./profile.cjs');
  assert.deepEqual(bundled, Buffer.from(await buildProfile()));
  console.log('Verified the bundled XL profile and standalone copy.');
}
if (require.main === module) verify();
module.exports = { unpack };
