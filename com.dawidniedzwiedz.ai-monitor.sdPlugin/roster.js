'use strict';
const { providers } = require('./providers');
const { accountId, card } = require('./accounts');
function roster() {
  const lists = new Map();
  const selected = new Map();
  const current = (id) => selected.get(id);
  const source = (id) => current(id)?.slot || 'default';
  const blocked = (id) => !!(current(id)?.web || current(id)?.offline);
  const entries = (id) => lists.get(id) || [];
  // Use the same Work classification for the tile, its number and startup priority.
  function order(id, list, prefs) {
    const rank = (e) => (card(id, e, list, prefs).role === 'Work' ? 0 : 1);
    list.sort((a, b) => rank(a) - rank(b));
  }
  function reorder(id, prefs) {
    order(id, entries(id), prefs);
  }
  function load(data, prefs, modes) {
    const report = {};
    for (const { id } of providers) {
      const { extra = [], ...primary } = data[id] || {};
      primary.slot = 'default';
      const list = [];
      if (modes[id] !== 'disabled') {
        if (
          primary.login !== 'signed out' &&
          (primary.login === 'signed in' || primary.allowance || primary.tasks)
        )
          list.push(primary);
        for (const entry of extra)
          if (entry.login === 'signed in' && ['personal', 'work'].includes(entry.slot))
            list.push(entry);
        if (id === 'c' && prefs.webFree && !list.some((e) => e.slot === 'personal'))
          list.push({
            slot: 'personal',
            plan: 'free',
            web: true,
            login: 'Web only',
            tasks: false,
            allowance: false,
          });
      }
      order(id, list, prefs);
      lists.set(id, list);
      const last = current(id);
      // The first successful discovery prefers a work account. Later scans retain
      // the user's choice, including the default CLI when it belongs to a person.
      const firstWork = list.length && card(id, list[0], list, prefs).role === 'Work';
      const preferred =
        last?.web && !prefs.webFree
          ? 'default'
          : (last?.slot ?? (firstWork ? list[0].slot : prefs.selected[id]));
      let pick = list.find((e) => e.slot === preferred);
      // Never silently fall back from an explicitly chosen private profile to a work account.
      if (!pick && preferred !== 'default' && modes[id] !== 'disabled')
        pick = { slot: preferred, offline: true, login: 'Unavailable' };
      if (
        !pick &&
        preferred === 'default' &&
        source(id) === 'default' &&
        current(id) &&
        list.length &&
        modes[id] !== 'disabled'
      )
        pick = { slot: 'default', offline: true, login: 'Unavailable' };
      pick ??= list[0];
      if (pick) selected.set(id, pick);
      else selected.delete(id);
      report[id] = pick || primary;
    }
    return report;
  }
  function view(id, prefs) {
    const item = current(id);
    return item ? card(id, item, entries(id), prefs) : null;
  }
  function cycle(id, prefs) {
    const list = entries(id),
      n = list.length;
    if (!n) return;
    const previous = list.indexOf(current(id));
    if (n === 1 && previous === 0) return;
    const item = list[(previous + 1) % n];
    prefs.selected[id] = item.slot;
    selected.set(id, item);
    return item;
  }
  return { load, view, cycle, source, blocked, current, entries, accountId, reorder };
}
module.exports = { roster };
