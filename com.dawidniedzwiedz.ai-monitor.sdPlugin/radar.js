'use strict';
const { begin, end, gradient, label, point, dot, round, TAU } = require('./svg');

// No motion or repeated image transfers for a reserved, inactive key.
const dark = begin + '<rect width="144" height="144" fill="#000"/></svg>';
function radar(now, { busy = false, found, error = false } = {}) {
  const result = Number.isInteger(found);
  const text = busy ? 'SCANNING' : error ? 'RETRY' : result ? found + ' FOUND' : 'SCAN';
  const accent = error ? '#ffb56b' : result ? '#70ffb6' : '#65f6ff';
  const phase = (TAU * (now % (busy ? 1500 : 6000))) / (busy ? 1500 : 6000);
  const at = (a, r) => point(72 + Math.cos(a) * r, 54 + Math.sin(a) * r);
  let s =
    begin +
    '<defs>' +
    gradient('bg', ['#07122d', '#202064', '#6542c8'], 0.85, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>' +
    '<circle cx="72" cy="54" r="42" fill="#071b3d"/>' +
    '<path d="M27 54H117M72 9V99" stroke="#90d5ff" opacity=".25"/>';
  for (const r of [14, 27, 41])
    s += `<circle cx="72" cy="54" r="${r}" fill="none" stroke="#94dcff" stroke-width="${r === 41 ? 2.8 : 1.6}" opacity="${r === 41 ? 0.9 : 0.38}"/>`;
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    s += `<path d="M${at(a, 45)} L${at(a, i % 3 ? 46 : 49)}" stroke="#baddff" stroke-width="2" opacity=".66"/>`;
  }
  const angle = phase - 1.05;
  for (let i = 0; i < 10; i++) {
    const a = angle - i * 0.14;
    s += `<path d="M72 54L${at(a, 40)} L${at(a - 0.15, 40)}Z" fill="${accent}" opacity="${(10 - i) * 0.045}"/>`;
  }
  s += `<path d="M72 54 L${at(angle, 40)}" stroke="${accent}" stroke-linecap="round" stroke-width="3.7"/>`;
  const signals = [
    [51, 42, '#55cbff'],
    [90, 34, '#ffb460'],
    [85, 73, '#59f8b4'],
  ];
  for (const [i, [x, y, color]] of signals.entries()) {
    const pulse = round(1.6 * Math.sin(phase - i * 2));
    s += dot(x, y, 8 + pulse, color, 0.22) + dot(x, y, 4.2, color);
  }
  s +=
    dot(72, 54, 4, '#fff') +
    '<rect x="7" y="104" rx="14" width="130" height="34" fill="#0b1139" opacity=".87"/>';
  return (
    s +
    label(
      text,
      129,
      text.length > 7 ? 21 : text.length > 5 ? 24 : 28,
      result || error ? accent : '#fff',
    ) +
    end
  );
}
module.exports = { radar, dark };
