'use strict';
const { begin, end, label, gradient, dot, wave, round, TAU } = require('./svg');
const palettes = {
  o: ['CODEX', '#081632', '#1148ab', '#087cce', '#72e9ff'],
  c: ['CLAUDE', '#301128', '#a33933', '#da581a', '#ffca81'],
  g: ['GEMINI', '#032824', '#006d54', '#05965a', '#77ffbf'],
};
const escapeText = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// Trail colors run from the fading tail to the bright tip. Keep the middle
// close to each account's base hue so the moving light reads as part of the key.
const trails = {
  o: ['#ff5ad8', '#de53ff', '#8457ff', '#426cff', '#219dff', '#05dfff', '#2affdf', '#c4faff'],
  c: ['#ca52ff', '#ff50aa', '#ff3850', '#ff511e', '#ff8b12', '#ffcf15', '#fff044', '#fff4bd'],
  g: ['#605aff', '#30acff', '#0ce9ff', '#0cffba', '#27ff72', '#acff2d', '#70ffac', '#d2ffea'],
};
// The rounded square has four 100-unit straights and four radius-16 corners.
// Sample equal distances on the perimeter, including the turns.
const lap = 108;
const track = Array.from({ length: lap }, (_, step) => {
  const side = (step * 4) / lap;
  const arc = 4 * Math.PI;
  const distance = (side % 1) * (100 + 2 * arc) - arc;
  const straight = Math.max(0, Math.min(100, distance));
  const angle = (distance - straight) / 16;
  let x = 22 + straight + 16 * Math.sin(angle);
  let y = 22 - 16 * Math.cos(angle);
  for (let i = 0; i < Math.floor(side); i++) [x, y] = [144 - y, x];
  return { x: round(x), y: round(y) };
});

const frames = new Map();
function activityFrame(id, now) {
  // 36 frames per lap at the shared 8 fps. Only the trailing 63 of 108
  // steps are drawn, leaving a clear gap even at a corner.
  const frame = Math.floor(now / 125) % 36;
  const key = id + frame;
  if (frames.has(key)) return frames.get(key);
  const colors = trails[id];
  const widths = [2.5, 4, 5, 6, 6.5, 7, 7];
  const head = frame * 3;
  const tail = head + lap - 9 * widths.length;
  let defs = '',
    body = '',
    glow = '';
  for (const [i, width] of widths.entries()) {
    const points = Array.from({ length: 10 }, (_, j) => track[(tail + 9 * i + j) % lap]);
    const a = points[0],
      b = points.at(-1);
    const d = 'M' + points.map((p) => p.x + ' ' + p.y).join(' ');
    defs +=
      `<linearGradient id="trail${i}" gradientUnits="userSpaceOnUse" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}">` +
      `<stop offset="0" stop-color="${colors[i]}" stop-opacity="${Math.min(1, i / 2)}"/>` +
      `<stop offset="1" stop-color="${colors[i + 1]}" stop-opacity="${Math.min(1, (i + 1) / 2)}"/></linearGradient>`;
    if (i >= 2) glow += `<path d="${d}" stroke="${colors[i]}" stroke-width="${width + 5}"/>`;
    body += `<path d="${d}" stroke="url(#trail${i})" stroke-width="${width}"/>`;
  }
  const { x, y } = track[head];
  const result =
    '<defs>' +
    defs +
    '</defs>' +
    '<g id="activity" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<g opacity=".18">' +
    glow +
    '</g>' +
    body +
    '</g>' +
    dot(x, y, 10, colors.at(-2), 0.3) +
    dot(x, y, 7.5, colors.at(-1), 0.4) +
    dot(x, y, 5.4, colors.at(-1), 0.7) +
    dot(x, y, 4, 'white');
  frames.set(key, result);
  return result;
}
function accountFace(id, data, now, single = false) {
  const [name, ink, mid, bright, accent] = palettes[id];
  const processing = data?.processing && !data.web && !data.offline;
  const phase = (TAU * (now % 5600)) / 5600;
  const plan = escapeText(data?.web ? 'Free · Web' : data?.offline ? 'Offline' : data?.plan || '');
  const role = escapeText(data?.role || 'Account');
  const n = data?.count || 0,
    i = data?.index || 0;
  const pos = single ? 'Only' : i && n ? i + '/' + n : '…';
  const work = role === 'Work';
  let s =
    begin +
    '<defs>' +
    gradient('bg', [ink, mid, bright], 0.85, 1) +
    gradient('pin', [ink, mid], 1, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>' +
    wave(104, 7, phase, accent, 0.16) +
    wave(114, 8, -phase, accent, 0.28) +
    (processing ? '<g transform="translate(4 4) scale(.944)">' : '') +
    '<rect x="10" y="9" width="124" height="31" rx="14" fill="' +
    ink +
    '" opacity=".78"/>' +
    label(name, 32, 23) +
    label(role, plan ? 69 : 81, role.length > 6 ? 26 : 31) +
    (plan ? label(plan, 94, plan.length > 9 ? 19 : 22, '#fff5ee') : '') +
    '<rect x="16" y="102" width="112" height="36" rx="18" fill="' +
    ink +
    '" opacity=".92"/>';
  // Annotate the account type with a briefcase or avatar. Pulse the active indicator.
  s += dot(38, 120, 13 + Math.sin(phase), accent, 0.16);
  s += work
    ? '<path d="M29 115H47V126H29Z M35 115V112H41V115 M29 119Q38 124 47 119" fill="none" stroke="' +
      accent +
      '" stroke-width="2.1" stroke-linejoin="round"/>'
    : dot(38, 116, 4.2, accent) + '<path d="M30 127C30 118 46 118 46 127Z" fill="' + accent + '"/>';
  s += label(pos, 129, 25, 'white', 77);
  if (n > 1)
    s +=
      '<path d="M107 114L113 120 107 126" fill="none" stroke="' +
      accent +
      '" stroke-width="3.7" stroke-linecap="round" stroke-linejoin="round"/>';
  else s += dot(110, 120, 4 + Math.sin(phase), accent, 0.92);
  if (processing) s += '</g>' + activityFrame(id, now);
  return s + end;
}
function openChat(now) {
  const t = (TAU * (now % 4500)) / 4500;
  let s =
    begin +
    '<defs>' +
    gradient('bg', ['#35142c', '#a53d2b', '#ed7922'], 0.8, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>' +
    wave(112, 6, t, '#f99340', 0.3) +
    wave(130, 5, -t, '#ffc285', 0.45) +
    '<path d="M56 13H88Q102 13 102 26V43Q102 55 88 55H68L52 66V55Q42 54 42 43V26Q42 13 56 13Z" fill="#381526" stroke="#ffd19e" stroke-width="4" stroke-linejoin="round"/>';
  for (let i = 0; i < 3; i++) s += dot(58 + 14 * i, 35 - 2.7 * Math.sin(2 * t - i), 4.4, '#ffdea6');
  return s + label('OPEN', 96, 32) + label('CHAT', 129, 34) + end;
}
function freeNotice() {
  return (
    begin +
    '<defs>' +
    gradient('bg', ['#261827', '#642836', '#993e29'], 1, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>' +
    '<rect x="14" y="12" width="116" height="31" rx="14" fill="#34121e"/>' +
    label('FREE', 35, 24, '#ffd3a1') +
    label('NO', 83, 35) +
    label('STATS', 121, 34) +
    end
  );
}
function unavailable(id) {
  const [, ink, mid, , accent] = palettes[id];
  return (
    begin +
    '<defs>' +
    gradient('bg', [ink, mid], 0, 1) +
    '</defs><rect width="144" height="144" fill="url(#bg)"/>' +
    label('OFFLINE', 64, 25, accent) +
    label('RESCAN', 98, 24) +
    end
  );
}
module.exports = { accountFace, unavailable, openChat, freeNotice };
