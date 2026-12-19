'use strict';
const fs = require('node:fs');
const { join, resolve, relative } = require('node:path');
const { homedir } = require('node:os');
const families = { o: 'codex', c: 'claude', g: 'gemini' };
const slots = ['default', 'personal', 'work'];
const accountId = (kind) => (['oaccount', 'caccount', 'gaccount'].includes(kind) ? kind[0] : null);
const cleanSlot = (x) => (slots.includes(x) ? x : 'default');
function preferences(raw) {
  const ids = Object.keys(families);
  return {
    selected: Object.fromEntries(ids.map((id) => [id, cleanSlot(raw?.selected?.[id])])),
    labels: Object.fromEntries(ids.map((id) => [id, cleanSlot(raw?.labels?.[id])])),
    webFree: raw?.webFree === true,
  };
}
// No executable, environment value or path may be supplied by an imported profile.
function root(id, slot, home = homedir()) {
  if (!Object.hasOwn(families, id) || !slots.includes(slot)) throw Error('PROFILE');
  if (slot === 'default') return;
  const dir = join(home, '.streamdeck-ai-monitor', 'profiles', families[id], slot);
  const actual = fs.realpathSync.native(dir);
  if (
    relative(
      resolve(
        fs.realpathSync.native(home),
        '.streamdeck-ai-monitor',
        'profiles',
        families[id],
        slot,
      ),
      actual,
    ) !== '' ||
    !fs.lstatSync(dir).isDirectory()
  )
    throw Error('PROFILE');
  return dir;
}
function environment(id, slot = 'default', base = process.env, home = homedir()) {
  const dir = root(id, slot, home);
  const env = { ...base };
  // Keep config and session roots identical. Do not let an inherited API token
  // silently authorize a different profile in a child CLI.
  for (const k of Object.keys(env)) {
    if (
      (id === 'o' &&
        /^(CODEX_HOME|CODEX_API_KEY|OPENAI_API_KEY|OPENAI_ORG_ID|OPENAI_PROJECT_ID)$/i.test(k)) ||
      (id === 'c' &&
        /^(CLAUDE_CONFIG_DIR|CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_.*|CLAUDE_CODE_USE_.*)$/i.test(k)) ||
      (id === 'g' &&
        /^(GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_APPLICATION_CREDENTIALS|AGY_TOKEN)$/i.test(k))
    )
      delete env[k];
  }
  if (dir) {
    if (id === 'o') env.CODEX_HOME = dir;
    if (id === 'c') env.CLAUDE_CONFIG_DIR = dir;
    if (id === 'g') Object.assign(env, { HOME: dir, USERPROFILE: dir });
  }
  return env;
}
function taskDir(id, slot = 'default', home = homedir()) {
  const dir = root(id, slot, home);
  if (!dir) return;
  const path =
    id === 'c'
      ? join(dir, 'projects')
      : id === 'g'
        ? join(dir, '.gemini', 'antigravity-cli', 'brain')
        : dir;
  if (fs.existsSync(path) && relative(path, fs.realpathSync.native(path)) !== '')
    throw Error('PROFILE');
  return path;
}
function availableSlots(id, home = homedir()) {
  return slots.filter((slot) => {
    try {
      root(id, slot, home);
      return true;
    } catch {
      return false;
    }
  });
}
function card(id, entry, list, prefs) {
  const index = list.findIndex((e) => e.slot === entry?.slot);
  const plan = entry?.plan;
  const role = entry?.slot === 'default' ? prefs.labels[id] : entry?.slot;
  const work = ['business', 'team', 'enterprise', 'edu'].includes(plan);
  const personal = [
    'free',
    'go',
    'plus',
    'max',
    'pro',
    'ultra',
    'Pro',
    'Pro (More)',
    'Pro (Max)',
  ].includes(plan);
  return {
    role:
      role === 'work'
        ? 'Work'
        : role === 'personal'
          ? 'Personal'
          : work
            ? 'Work'
            : personal
              ? 'Personal'
              : 'Default',
    plan: plan ? plan[0].toUpperCase() + plan.slice(1) : null,
    index: index + 1,
    count: list.length,
    web: !!entry?.web,
    offline: !!entry?.offline,
  };
}
module.exports = {
  accountId,
  preferences,
  slots,
  root,
  environment,
  taskDir,
  availableSlots,
  card,
};
