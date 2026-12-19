'use strict';

// All runtime dispatch, including the session worker, uses explicit IDs.
const providers = [
  {
    id: 'o',
    name: 'Codex',
    session: 'codex',
    account: (slot) => require('./usage').codexAccount(slot),
    read: (slot) => require('./usage').readWeekly(slot),
    allowance: ['week', 'used', 'reset'],
    tasks: ['omodel', 'oeffort', 'otime', 'otokens'],
    theme: 'ocean',
    unit: 'weeklyPercent',
  },
  {
    id: 'c',
    name: 'Claude Code',
    session: 'claude',
    account: (slot) => require('./meter').claudeAccount(slot),
    read: (slot) => require('./meter').readMonthly(slot),
    allowance: ['cleft', 'ccash', 'creset'],
    tasks: ['cmodel', 'ceffort', 'ctime', 'ctokens'],
    theme: 'ember',
    unit: 'monthlyCents',
  },
  {
    id: 'g',
    name: 'Gemini (Antigravity CLI)',
    session: 'gemini',
    account: (slot) => require('./gemini').geminiAccount(slot),
    read: (slot) => require('./gemini').readGemini(slot),
    allowance: ['gleft', 'gused', 'greset'],
    tasks: ['gmodel', 'geffort', 'gtime', 'gtokens'],
    theme: 'mint',
    unit: 'weeklyPercent',
  },
];
const catalog = new Map();
for (const p of providers) {
  for (const [group, roles] of [
    ['allowance', ['remaining', 'used', 'reset']],
    ['tasks', ['model', 'effort', 'time', 'tokens']],
  ]) {
    p[group].forEach((kind, i) => {
      if (catalog.has(kind) || !roles[i]) throw Error('Invalid action definition');
      catalog.set(kind, { provider: p.id, theme: p.theme, group, role: roles[i], unit: p.unit });
    });
  }
}
function modes(input) {
  return Object.fromEntries(
    providers.map(({ id }) => [
      id,
      ['enabled', 'disabled'].includes(input?.[id]) ? input[id] : 'auto',
    ]),
  );
}
function selectKeys(status, preferences, registry = providers) {
  const keys = [];
  for (const p of registry) {
    const mode = preferences[p.id],
      state = status[p.id];
    if (mode === 'disabled') continue;
    if (mode === 'enabled' || state?.allowance) keys.push(...p.allowance);
    if (mode === 'enabled' || state?.tasks) keys.push(...p.tasks);
  }
  return keys;
}
module.exports = { providers, catalog, modes, selectKeys };
