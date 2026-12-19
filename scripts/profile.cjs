'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { ZipWriter, Uint8ArrayWriter, TextReader } = require('@zip.js/zip.js');
const plugin = path.join(__dirname, '..', 'com.dawidniedzwiedz.ai-monitor.sdPlugin');
const manifest = require(path.join(plugin, 'manifest.json'));
const { providers } = require(path.join(plugin, 'providers'));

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
for (const [family, type, model] of [
  ['mini', 1, '20GAI9901'],
  ['plus', 7, '20GBD9901'],
  ['neo', 9, '20GBJ9901'],
]) {
  const name = manifest.Profiles.find((p) => p.DeviceType === type && p.AutoInstall).Name;
  layouts[family + '-start'] = {
    name,
    model,
    type,
    size: 0,
    live: true,
    fallback: 'tokens',
    rows: [
      providers.map((p) => p.id + 'account'),
      [...providers.map((p) => p.allowance[0]), ...(type === 1 ? [] : ['scan'])],
    ],
  };
}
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
    if (entry.AutoInstall) {
      layouts[family + '-start'] = {
        name: entry.Name,
        model,
        type,
        size: 0,
        live: true,
        fallback: type === 0 ? 'time' : null,
        rows:
          type === 2
            ? [
                ...providers.map((p) => [p.id + 'account', ...p.allowance, ...p.tasks]),
                [null, 'scan'],
              ]
            : providers.map((p, i) => [
                p.id + 'account',
                p.allowance[0],
                p.tasks[0],
                p.tasks[3],
                i === 2 ? 'scan' : null,
              ]),
      };
      continue;
    }
    const widths =
      type === 2
        ? {
            6: [3, 3],
            8: [4, 4],
            9: [3, 3, 3],
            10: [7, 3],
            11: [7, 4],
            12: [4, 4, 4],
            13: [7, 3, 3],
            14: [7, 7],
            15: [7, 4, 4],
            17: [7, 7, 3],
            18: [7, 7, 4],
            21: [7, 7, 7],
          }[size] || [size]
        : Array.from({ length: Math.ceil(size / 5) }, (_, i) => Math.min(5, size - i * 5));
    const rows = size ? widths.map((n) => Array(n).fill('slot')) : [['setup']];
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
  const { rows, name, model, size, type, live } = layouts[layout];
  // Give Live a distinct ID so importing it never overwrites a customized 1.x Start page.
  const id = (label) => identifier(live ? layout + '-accounts' : layout, label);
  const { Name, UUID, Version } = manifest;
  const pages = [{}];
  function add(page, position, key, label, settings) {
    const action = manifest.Actions.find((a) => a.UUID === UUID + '.' + key);
    if (!action) throw Error('Missing profile action ' + key);
    pages[page][position] = {
      ActionID: id(label),
      LinkedTitle: true,
      Name: action.Name,
      Plugin: { Name, UUID, Version },
      Resources: null,
      Settings: settings,
      State: 0,
      States: [{ ShowTitle: false }],
      UUID: action.UUID,
    };
  }
  if (type === 0 && size > 15) {
    // Leave the bottom-right key on each page for navigation. Keep full rows together.
    pages.push({});
    for (let i = 0; i < size; i++) {
      const n = i % 14;
      add(Math.floor(i / 14), (n % 5) + ',' + Math.floor(n / 5), 'slot', 'slot' + i, {
        size,
        slot: i,
      });
    }
    for (const page of [0, 1])
      add(page, '4,2', 'slot', 'pageKey' + page, { size, turnPage: 1 - page });
  } else {
    let slot = 0;
    for (const [y, row] of rows.entries())
      for (const [x, key] of row.entries()) {
        if (!key) continue;
        if (key === 'slot') {
          add(0, x + ',' + y, key, 'slot' + slot, { size, slot });
          slot++;
        } else
          add(
            0,
            x + ',' + y,
            key,
            key,
            key === 'setup'
              ? { starter: type }
              : live && key !== 'scan'
                ? {
                    live: true,
                    ...(layouts[layout].fallback && providers.some((p) => p.allowance[0] === key)
                      ? { fallback: layouts[layout].fallback }
                      : {}),
                  }
                : {},
          );
      }
  }
  const page = id('page'),
    pinned = id('pinned');
  const pageIDs = pages.map((_, i) => (i ? id('page' + i) : page));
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
    Pages: { Current: page, Default: pinned, Pages: pageIDs },
    Version: '3.0',
  });
  for (const [uuid, Actions] of [...pages.map((a, i) => [pageIDs[i], a]), [pinned, null]]) {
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
