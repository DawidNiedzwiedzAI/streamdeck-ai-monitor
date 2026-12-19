'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { ZipWriter, Uint8ArrayWriter, TextReader } = require('@zip.js/zip.js');
const plugin = path.join(__dirname, '..', 'com.dawidniedzwiedz.ai-monitor.sdPlugin');
const manifest = require(path.join(plugin, 'manifest.json'));

const layouts = {
  xl: {
    name: 'AI Monitor XL',
    model: '20GAT9902',
    rows: [
      ['week', 'used', 'reset', 'omodel', 'oeffort', 'otime', 'otokens'],
      ['cleft', 'ccash', 'creset', 'cmodel', 'ceffort', 'ctime', 'ctokens'],
    ],
  },
  classic: {
    name: 'AI Monitor 15',
    model: '20GBA9901',
    rows: [
      ['week', 'reset', 'omodel', 'otime', 'otokens'],
      ['cleft', 'creset', 'cmodel', 'ctime', 'ctokens'],
      ['used', 'oeffort', null, 'ceffort', 'ccash'],
    ],
  },
};
// Use a single template per capacity, independent of provider identity.
for (const [family, type] of [
  ['xl', 2],
  ['classic', 0],
]) {
  for (const entry of manifest.Profiles.filter(
    (p) => p.DeviceType === type && p.Name !== layouts[family].name,
  )) {
    const size = entry.AutoInstall ? 0 : Number(entry.Name.split(' ').pop());
    const model = layouts[family].model;
    const split = type === 2 ? { 6: 3, 8: 4, 10: 7, 11: 7 }[size] || size : 5;
    const rows = [];
    if (!size) rows.push(['setup']);
    for (let i = 0; i < size; i++) {
      const row = Math.floor(i / split);
      (rows[row] ??= []).push('slot');
    }
    layouts[family + '-' + (size || 'start')] = { name: entry.Name, model, rows, size, type };
  }
}
const profileFiles = Object.values(layouts).map((layout) => layout.name + '.streamDeckProfile');

// Synthetic, stable IDs. Never read or package an exported user profile.
function identifier(layout, label) {
  const bytes = createHash('sha256')
    .update(manifest.UUID + '/' + layout + '/' + label)
    .digest();
  bytes[6] = (bytes[6] & 15) | 0x80;
  bytes[8] = (bytes[8] & 63) | 0x80;
  return bytes.toString('hex', 0, 16).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

async function buildProfile(layout) {
  const { rows, name, model, size, type } = layouts[layout];
  const id = (label) => identifier(layout, label);
  const { Name, UUID, Version } = manifest;
  const actions = {};
  let slot = 0;
  for (const [y, row] of rows.entries()) {
    for (const [x, key] of row.entries()) {
      if (!key) continue;
      const action = manifest.Actions.find((a) => a.UUID === UUID + '.' + key);
      if (!action) throw Error('Missing profile action ' + key);
      actions[x + ',' + y] = {
        ActionID: id(key === 'slot' ? key + slot : key),
        LinkedTitle: true,
        Name: action.Name,
        Plugin: { Name, UUID, Version },
        Resources: null,
        Settings:
          key === 'slot' ? { size, slot: slot++ } : key === 'setup' ? { starter: type } : {},
        State: 0,
        States: [{ ShowTitle: false }],
        UUID: action.UUID,
      };
    }
  }
  const page = id('page'),
    pinned = id('pinned');
  const root = id('profile').toUpperCase() + '.sdProfile/';
  const zip = new ZipWriter(new Uint8ArrayWriter(), {
    level: 0,
    extendedTimestamp: false,
    lastModDate: new Date(2026, 0, 1),
  });
  const put = (file, data) => zip.add(root + file, new TextReader(JSON.stringify(data)));
  await put('manifest.json', {
    Device: { Model: model, UUID: '' },
    Name: name,
    Pages: { Current: page, Default: pinned, Pages: [page] },
    Version: '3.0',
  });
  for (const [uuid, Actions] of [
    [page, actions],
    [pinned, null],
  ]) {
    await put('Profiles/' + uuid.toUpperCase() + '/manifest.json', {
      Controllers: [{ Actions, Type: 'Keypad' }],
      Icon: '',
      Name: '',
    });
  }
  return zip.close();
}
async function writeProfiles() {
  for (const [layout, { name }] of Object.entries(layouts)) {
    fs.writeFileSync(path.join(plugin, name + '.streamDeckProfile'), await buildProfile(layout));
  }
}
if (require.main === module) writeProfiles();
module.exports = { buildProfile, profileFiles, layouts };
