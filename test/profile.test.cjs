'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildProfile } = require('../scripts/profile.cjs');
const { unpack } = require('../scripts/verify-package.cjs');
const manifest = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/manifest.json');

for (const [layout, model, type, rows] of [
  [
    'xl',
    '20GAT9902',
    2,
    [
      'week used reset omodel oeffort otime otokens',
      'cleft ccash creset cmodel ceffort ctime ctokens',
    ],
  ],
  [
    'classic',
    '20GBA9901',
    0,
    [
      'week reset omodel otime otokens',
      'cleft creset cmodel ctime ctokens',
      'used oeffort - ceffort ccash',
    ],
  ],
])
  test(layout + ' profile contains all 14 keys on one page and an empty pinned layer', async () => {
    const files = await unpack(await buildProfile(layout));
    const root = [...files.keys()].find((k) =>
      /^[A-F0-9-]{36}\.sdProfile\/manifest\.json$/.test(k),
    );
    assert.ok(root);
    assert.equal(files.size, 3);
    const profile = JSON.parse(files.get(root));
    assert.deepEqual(profile.Device, { Model: model, UUID: '' });
    assert.equal(profile.Name, manifest.Profiles.find((p) => p.DeviceType === type).Name);
    assert.equal(profile.Version, '3.0');
    const { Current, Default, Pages } = profile.Pages;
    assert.deepEqual(Pages, [Current]);
    const page = (id) =>
      JSON.parse(
        files.get(root.replace('manifest.json', 'Profiles/' + id.toUpperCase() + '/manifest.json')),
      );
    assert.deepEqual(page(Default).Controllers, [{ Type: 'Keypad', Actions: null }]);
    const controls = page(Current).Controllers;
    assert.equal(controls.length, 1);
    assert.equal(controls[0].Type, 'Keypad');
    const actions = controls[0].Actions;
    assert.equal(Object.keys(actions).length, 14);
    const ids = new Set();
    for (const [y, row] of rows.entries()) {
      for (const [x, kind] of row.split(' ').entries()) {
        const action = actions[x + ',' + y];
        if (kind === '-') {
          assert.equal(action, undefined);
          continue;
        }
        assert.equal(action.UUID, manifest.UUID + '.' + kind);
        assert.equal(action.Name, manifest.Actions.find((a) => a.UUID === action.UUID).Name);
        assert.deepEqual(action.Plugin, {
          Name: manifest.Name,
          UUID: manifest.UUID,
          Version: manifest.Version,
        });
        assert.deepEqual(action.Settings, {});
        assert.deepEqual(action.States, [{ ShowTitle: false }]);
        assert.equal(action.Resources, null);
        assert.match(action.ActionID, /^[a-f0-9-]{36}$/);
        ids.add(action.ActionID);
      }
    }
    assert.equal(ids.size, 14);
    assert.deepEqual(
      Object.values(actions)
        .map((a) => a.UUID)
        .sort(),
      manifest.Actions.filter(
        (a) =>
          !a.UUID.endsWith('account') &&
          !['slot', 'setup', 'scan'].includes(a.UUID.split('.').pop()) &&
          !a.UUID.split('.').pop().startsWith('g'),
      )
        .map((a) => a.UUID)
        .sort(),
    );
  });
