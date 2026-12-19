'use strict';
// A release reminder only. Nothing here runs on Stream Deck or fetches a price.
const lastReview = '2026-12-19';
const pendingChange = '2027-01-12'; // Google announced new Gemini 4 cache write pricing.

function reviewNotice(now = Date.now(), reviewed = lastReview, change = pendingChange) {
  const reasons = [];
  if (now >= Date.parse(reviewed) + 30 * 86400000)
    reasons.push('30 days since the last pricing review');
  if (change && now >= Date.parse(change)) reasons.push('provider change due on ' + change);
  return reasons.length
    ? 'Check OpenAI, Anthropic and Google rates before release (' +
        reasons.join(', ') +
        '). See docs/token-cost.md.'
    : '';
}
module.exports = { reviewNotice };
