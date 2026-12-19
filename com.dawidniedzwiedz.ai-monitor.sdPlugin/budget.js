'use strict';
const {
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
} = require('./svg');
function clock(ms, reset, t, detail, stale, blue, green, weekly) {
  const bg = green
    ? ['#03423a', '#059868', '#60e9ad']
    : blue
      ? ['#06458a', '#138adc', '#65ebff']
      : ['#8c270c', '#c04a21', '#ffac59'];
  const dial = green
    ? ['#022821', '#025843', '#018859']
    : blue
      ? ['#091746', '#083883', '#1274be']
      : ['#451325', '#852526', '#be4e19'];
  const light = green
    ? ['#73ffad', '#f2fff9', '#a4ffef']
    : blue
      ? ['#6eeeff', '#f5fbff', '#a7efff']
      : ['#ffbb77', '#fffcf6', '#fff2ab'];
  const accent = green ? '#ceffe5' : blue ? '#c0f6ff' : '#ffe5b9';
  const a = TAU * t;
  let svg =
    begin +
    '<defs>' +
    gradient('face', bg, 0.8, 1) +
    gradient('dark', dial, 0.7, 1) +
    gradient('light', light, 1, 1) +
    '</defs>';
  svg += '<rect width="144" height="144" fill="url(#face)"/>';
  svg +=
    dot(72, 72, 65, 'url(#dark)') +
    '<circle cx="72" cy="72" r="63" stroke="#ffffff" stroke-opacity=".25" stroke-width="4" fill="none"/>';
  const frac = Math.max(
    0,
    Math.min(
      0.99995,
      ms /
        (weekly
          ? 604800000
          : reset.getTime() - Date.UTC(reset.getUTCFullYear(), reset.getUTCMonth() - 1, 1)),
    ),
  );
  const xy = (f) => [72 + 63 * Math.sin(TAU * f), 72 - 63 * Math.cos(TAU * f)];
  if (frac > 0)
    svg += `<path d="M72 9A63 63 0 ${frac > 0.5 ? 1 : 0} 1 ${point(...xy(frac))}" fill="none" stroke="url(#light)" stroke-width="5" stroke-linecap="round"/>`;
  svg +=
    dot(...xy(frac), 7 + Math.sin(a), blue ? '#88edff' : '#ffccff', 0.4) +
    dot(...xy(frac), 4, '#fff');
  for (let i = 7; i >= 0; i--)
    svg += dot(...xy(t - i * 0.011), 4.3 - 0.42 * i, '#fff', 1 - i * 0.11);
  svg += star(39, 36, 4, 0.6 + 0.3 * Math.cos(a)) + star(103, 110, 5, 0.65 + 0.3 * Math.sin(a));
  if (detail) {
    svg += label(
      reset.toLocaleString('en-US', { month: 'short' }) + ' ' + reset.getDate(),
      65,
      29,
      accent,
    );
    svg += label(formatTime(reset), 99, 37);
  } else {
    svg += label(stale ? 'STALE' : 'RESET', 51, stale ? 18 : 21, accent);
    const value = countdown(ms);
    const size = value.length >= 7 ? 26 : value.length >= 6 ? 30 : 37;
    if (ms < 3600000) svg += label(Math.ceil(ms / 60000) + ' min', 91, 34);
    else svg += label(value, 91, size);
  }
  if (!detail) {
    svg +=
      '<circle cx="72" cy="111" r="10" fill="none" stroke="' +
      (blue ? '#b3edff' : '#ffdfbb') +
      '" stroke-width="2.8"/>';
    svg += `<path d="M72 105V111L${point(72 + 6 * Math.cos(a), 111 + 6 * Math.sin(a))}" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  } else svg += label('RESET', 119, 15, blue ? '#befaff' : '#ffdbb0');
  return svg + end;
}

function compact(cents) {
  return (cents / 100).toFixed(2).replace(/\.00$/, '');
}
function percent(left) {
  if (left > 0 && left < 0.01) return '&lt;0.01%';
  if (left < 100 && left > 99.99) return '&gt;99.99%';
  return Number(left.toFixed(2)).toString() + '%';
}
function frame(kind, data, now, opts = {}) {
  const t = (now % 6000) / 6000;
  const phase = TAU * t;
  const { unit, role, theme } = require('./providers').catalog.get(kind);
  if (!['weeklyPercent', 'monthlyCents'].includes(unit)) throw Error('Unsupported allowance unit');
  const blue = unit === 'weeklyPercent';
  const weekly = blue || data?.weekly === true;
  const secondary = role === 'used';
  const reset = role === 'reset';
  const green = theme === 'mint';
  const name = opts.hasAccount
    ? weekly
      ? 'WEEKLY'
      : 'MONTHLY'
    : green
      ? 'GEMINI'
      : blue
        ? 'CODEX'
        : 'CLAUDE';
  if (!data || now >= data.reset || now - data.readAt > 1800000) {
    const title = secondary ? (weekly ? 'USED' : 'BUDGET') : reset ? 'RESET' : name;
    const msg = opts.busy ? '•••' : opts.error ? 'NO DATA' : '—';
    return (
      begin +
      '<defs>' +
      gradient(
        'bg',
        green ? ['#043b31', '#06ae6a'] : blue ? ['#072152', '#0c92df'] : ['#591a32', '#d5551c'],
        1,
        1,
      ) +
      '</defs><rect width="144" height="144" fill="url(#bg)"/>' +
      label(title, 54, 23) +
      label(msg, 99, msg.length > 5 ? 17 : 43) +
      end
    );
  }
  const stale = opts.error || now - data.readAt > 10 * 60000;
  if (reset)
    return clock(
      data.reset - now,
      new Date(data.reset),
      t,
      opts.detail,
      stale,
      blue,
      green,
      weekly,
    );
  const low = data.left <= 10,
    caution = data.left <= 25;
  const [ink, mid, base, glow] = green
    ? ['#012c24', '#02654d', '#0cbd73', low ? '#ffbf90' : caution ? '#ffe89a' : '#77ffbd']
    : blue
      ? secondary
        ? ['#041843', '#0742a0', '#099fe2', '#6df6ff']
        : low
          ? ['#0a1351', '#3b43b9', '#0095e5', '#ffb785']
          : caution
            ? ['#082762', '#2254b6', '#08a7eb', '#ffe688']
            : ['#081d57', '#0a55b2', '#0a9cee', '#5defff']
      : secondary
        ? ['#38152e', '#873023', '#e76e17', '#ffdc7f']
        : low
          ? ['#410c2d', '#9e1d3d', '#ea3d48', '#ffb18e']
          : caution
            ? ['#531338', '#a43324', '#fc771a', '#ffe299']
            : ['#43244d', '#92302a', '#dc582d', '#ffe499'];
  let svg =
    begin +
    '<defs>' +
    gradient('bg', [ink, mid, base], 0.8, 1) +
    gradient('level', [glow, base, mid]) +
    gradient('pill', [mid, ink], 1, 0) +
    '</defs><rect width="144" height="144" fill="url(#bg)"/>';
  const y = 138 - 1.29 * data.left;
  if (!secondary && data.left > 0) {
    svg +=
      wave(y - 2, 4, phase + 2, glow, 0.4) +
      wave(y, 4, -phase, blue ? '#d2faff' : '#fff2c7', 0.96) +
      wave(y + 2, 4, -phase, 'url(#level)', 1);
  }
  if (secondary) {
    svg += wave(127, 6, phase, glow, 0.37) + wave(135, 6, -phase, glow, 0.68);
    for (let i = 0; i < 8; i++) {
      const x = i % 2 ? 134 - 3 * Math.cos(phase + i) : 10 + 4 * Math.sin(phase + i);
      const h = 140 - ((t * 132 + 37 * i) % 132);
      svg += dot(x, h, 1.3 + (i % 3) * 0.55, glow, 0.45 + 0.25 * Math.sin(i + phase));
    }
  }
  svg += star(14, 32 + 5 * Math.sin(phase), 6, 0.75) + star(131, 99 + 4 * Math.cos(phase), 6, 0.95);
  const title = stale
    ? 'STALE'
    : opts.busy
      ? 'SYNC'
      : secondary
        ? weekly === !!opts.detail
          ? 'LEFT'
          : 'USED'
        : opts.detail
          ? formatTime(new Date(data.readAt))
          : name;
  svg +=
    '<rect x="21" y="13" width="102" height="29" rx="14.5" fill="' +
    (green ? '#012c24' : blue ? '#041945' : '#260b24') +
    '" opacity=".70"/>' +
    label(title, 35, title.length > 6 ? 18 : 20);
  const amount = weekly
    ? percent(secondary && !opts.detail ? 100 - data.left : data.left)
    : secondary
      ? '$' + compact(opts.detail ? data.used : data.remaining)
      : percent(data.left);
  const size = amount.startsWith('&')
    ? 30
    : amount.length >= 8
      ? 26
      : amount.length === 7
        ? 31
        : amount.length === 6
          ? 36
          : amount.length === 5
            ? 42
            : blue
              ? 49
              : 52;
  svg += label(amount, 91, size, ink) + label(amount, 88, size);
  if (secondary && weekly) svg += label('WEEKLY', 116, 20, '#d4faff');
  else if (secondary)
    svg += label('of $' + compact(data.limit), 116, data.limit >= 1000000 ? 17 : 21, '#fff0c9');
  else {
    svg += label('LEFT', 110, 16, blue ? '#ebfcff' : '#ffe9dc');
    svg +=
      '<rect x="18" y="117" width="108" height="10" rx="5" fill="' +
      (green ? '#003426' : blue ? '#00235b' : '#330826') +
      '" opacity=".85"/>';
    if (data.left > 0)
      svg += `<rect x="20" y="119" width="${Math.max(3, round(1.04 * data.left))}" height="6" rx="3" fill="${glow}"/>`;
    svg += star(20 + 1.04 * data.left, 122, 4 + Math.sin(phase), 0.85);
  }
  return svg + end;
}
module.exports = { render: frame };
