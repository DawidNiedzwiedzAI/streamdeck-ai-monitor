'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildProfile } = require('../scripts/profile.cjs');
const { unpack } = require('../scripts/verify-package.cjs');
const manifest = require('../pl.local.duometer.sdPlugin/manifest.json');

test('XL profile contains one portable keypad page and an empty pinned layer', async () => {
  const files = await unpack(await buildProfile());
  const root = [...files.keys()].find((k) => /^[A-F0-9-]{36}\.sdProfile\/manifest\.json$/.test(k));
  assert.ok(root);
  assert.equal(files.size, 3);
  const profile = JSON.parse(files.get(root));
  assert.deepEqual(profile.Device, { Model: '20GAT9902', UUID: '' });
  assert.equal(profile.Name, manifest.Profiles[0].Name);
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
  const rows = [
    'week used reset omodel oeffort otime otokens',
    'cleft ccash creset cmodel ceffort ctime ctokens',
  ];
  assert.equal(Object.keys(actions).length, 14);
  const ids = new Set();
  for (const [y, row] of rows.entries()) {
    for (const [x, kind] of row.split(' ').entries()) {
      const action = actions[x + ',' + y];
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
});
