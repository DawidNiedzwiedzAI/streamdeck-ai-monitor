'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reviewNotice } = require('../scripts/pricing-review.cjs');

test('An announced price change triggers a release reminder even after a recent review', () => {
  const check = (day) => reviewNotice(Date.parse(day), '2030-01-01', '2030-01-10');
  assert.equal(check('2030-01-09T23:59:59Z'), '');
  assert.match(check('2030-01-10'), /2030-01-10/);
  assert.match(check('2030-02-01'), /30 days.*2030-01-10/);
});
test('Without a pending change the review reminder starts at 30 days', () => {
  const check = (day) => reviewNotice(Date.parse(day), '2030-01-01', null);
  assert.equal(check('2030-01-30T23:59:59Z'), '');
  assert.match(check('2030-01-31'), /30 days/);
});
