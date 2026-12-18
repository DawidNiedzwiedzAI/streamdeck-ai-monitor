'use strict';
const TAU = 2 * Math.PI;
const two = (v) => String(v).padStart(2, '0');
const round = (v) => Math.round(v * 10) / 10;
const point = (x, y) => round(x) + ' ' + round(y);
const formatTime = (d) => two(d.getHours()) + ':' + two(d.getMinutes());
const begin =
  '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">';
const end =
  '<rect x="1" y="1" width="142" height="142" rx="14" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></svg>';
function gradient(id, colors, x2 = 0, y2 = 1) {
  return (
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
    colors
      .map((c, i) => `<stop offset="${round(i / (colors.length - 1))}" stop-color="${c}"/>`)
      .join('') +
    '</linearGradient>'
  );
}
function label(value, y, size, fill = '#ffffff', x = 72) {
  return `<text x="${x}" y="${y}" font-family="Segoe UI" text-anchor="middle" font-weight="bold" font-size="${size}" fill="${fill}">${value}</text>`;
}
function dot(x, y, r, fill, op = 1) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" opacity="${round(op)}"/>`;
}
function star(x, y, r, op) {
  return `<path transform="translate(${point(x, y)}) scale(${round(r / 10)})" fill="white" opacity="${round(op)}" d="M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10Z"/>`;
}
function wave(y, a, phase, color, opacity) {
  let d = '';
  for (let x = -4; x <= 148; x += 4)
    d +=
      (x === -4 ? 'M' : 'L') +
      point(x, y + a * Math.sin(x / 24 + phase) + 1.4 * Math.cos(x / 10 - phase)) +
      ' ';
  return `<path d="${d}V150H-4Z" fill="${color}" opacity="${opacity}"/>`;
}
function countdown(ms) {
  const mins = Math.ceil(ms / 60000);
  if (ms >= 86400000)
    return Math.floor(ms / 86400000) + 'd ' + (Math.floor(ms / 3600000) % 24) + 'h';
  return Math.floor(mins / 60) + 'h ' + two(mins % 60) + 'm';
}
module.exports = {
  TAU,
  two,
  round,
  point,
  formatTime,
  begin,
  end,
  gradient,
  label,
  dot,
  star,
  wave,
  countdown,
};
