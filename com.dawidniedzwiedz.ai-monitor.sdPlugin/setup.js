'use strict';
const { catalog, providers, modes, selectKeys } = require('./providers');
const manifest = require('./manifest.json');
const { discover } = require('./discovery');
const { radar, dark } = require('./radar');
const { begin, end, gradient, dot, label, wave } = require('./svg');

function statusImage(title = 'SETUP', caption = 'Tap to scan', now = 0) {
  const phase = now / 650;
  return (
    begin +
    '<defs>' +
    gradient('bg', ['#0a1a39', '#153873', '#165592'], 0.85, 1) +
    '</defs>' +
    '<rect width="144" height="144" fill="url(#bg)"/>' +
    wave(136, 7, phase, '#48dcff', 0.45) +
    wave(141, 6, -phase, '#60deff', 0.6) +
    '<path d="M43 40a29 29 0 0 1 58 0" fill="none" stroke="#88dfff" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M72 40l15 -17" stroke="white" stroke-width="5" stroke-linecap="round"/>' +
    dot(72, 40, 6, '#ffb04e') +
    label(title, 82, title.length > 6 ? 22 : 29) +
    label(caption, 112, 17, '#c7efff') +
    end
  );
}
function target(type, size, keys = []) {
  return manifest.Profiles.find(
    (p) =>
      p.DeviceType === type &&
      (size === 0
        ? p.AutoInstall
        : size === 14 && !keys.some((k) => catalog.get(k)?.provider === 'g')
          ? !p.AutoInstall && !p.Name.includes(' Auto ')
          : p.Name.endsWith(' Auto ' + size)),
  )?.Name;
}
function saved(input) {
  const layouts = {};
  for (const [size, list] of Object.entries(input?.layouts || {})) {
    if (
      Array.isArray(list) &&
      list.length <= catalog.size &&
      String(list.length) === size &&
      new Set(list).size === list.length &&
      list.every((k) => catalog.has(k))
    )
      layouts[size] = list;
  }
  return { modes: modes(input?.modes), layouts, configured: input?.configured === true };
}
function ordered(keys) {
  // On XL, keep a complete seven-key row together even when the other row is shorter.
  const groups = providers.map((p) => keys.filter((k) => catalog.get(k).provider === p.id));
  return groups.sort((a, b) => b.length - a.length).flat();
}
// Live uses one fixed position per metric. Never pack a row into an absent provider's space.
function isLive(k) {
  return k.action === 'scan' || (k.settings.live === true && catalog.has(k.action));
}
function liveKeys(report, preferences, previous = new Set()) {
  const available = new Set();
  for (const p of providers) {
    const state = report?.[p.id],
      mode = preferences[p.id];
    if (mode === 'disabled' || (mode !== 'enabled' && state?.login === 'signed out')) continue;
    const keep = mode === 'enabled' || state?.allowance;
    // A verified allowance can precede the first transcript. Start the task reader
    // now so the first local response appears without another discovery pass.
    for (const key of p.allowance) if (keep || previous.has(key)) available.add(key);
    for (const key of p.tasks) if (keep || state?.tasks || previous.has(key)) available.add(key);
  }
  return available;
}
function createSetup({ plugin, send, keys, change, seed, detect = discover, devices = [] }) {
  const types = new Map(devices.map((d) => [d.id, d.type]));
  let config,
    report,
    scanning = false,
    issue = '',
    revision = 0;
  const inspectors = new Set();
  let started = false,
    active = new Set(),
    resultUntil = 0,
    found = 0;
  const liveVisible = () => [...keys.values()].some(isLive);
  const typeOf = (k) => types.get(k.device) ?? k.settings.starter;
  function resolve(k) {
    if (!config || k.action === 'setup' || k.action === 'scan') return null;
    if (isLive(k)) return active.has(k.action) ? k.action : null;
    const { size, slot } = k.settings;
    const kind =
      k.action === 'slot'
        ? Number.isInteger(size) && Number.isInteger(slot)
          ? config.layouts[size]?.[slot]
          : null
        : k.action;
    const info = catalog.get(kind);
    return info && config.modes[info.provider] !== 'disabled' ? kind : null;
  }
  function changePage(k) {
    const { size, turnPage } = k.settings;
    if (
      k.action !== 'slot' ||
      ![0, 1].includes(turnPage) ||
      typeOf(k) !== 0 ||
      ![17, 18, 21].includes(size)
    )
      return;
    send({
      event: 'switchToProfile',
      context: plugin,
      device: k.device,
      payload: { profile: target(0, size), page: turnPage },
    });
  }
  function status(k, now) {
    if (k.action === 'scan')
      return radar(now, {
        busy: scanning,
        error: !!issue,
        found: now < resultUntil ? found : undefined,
      });
    if (isLive(k)) return dark;
    if (k.action === 'slot' && [0, 1].includes(k.settings.turnPage))
      return statusImage(
        k.settings.turnPage ? 'NEXT' : 'BACK',
        'Page ' + (k.settings.turnPage + 1),
        now,
      );
    if (!config) return statusImage('LOADING', 'Preferences', now);
    if (k.action === 'setup') {
      if (scanning) return statusImage('SCANNING', 'Please wait', now);
      if (issue) return statusImage('RETRY', 'Tap to scan', now);
      if (report && !selection().length) return statusImage('SETUP', 'No data yet', now);
      return statusImage('SETUP', 'Tap to scan', now);
    }
    if (k.action === 'slot' && !config.layouts[k.settings.size]?.[k.settings.slot])
      return statusImage('SETUP', 'Open settings', now);
    return statusImage('OFF', 'Disabled', now);
  }
  const selection = () => (report ? ordered(selectKeys(report, config.modes)) : []);
  function notify() {
    if (!config) return;
    const selected = selection();
    for (const context of inspectors) {
      const k = keys.get(context);
      if (!k) continue;
      const supported = !!k.device && !!target(typeOf(k), selected.length, selected);
      const live = liveVisible();
      send({
        event: 'sendToPropertyInspector',
        context,
        action: manifest.UUID + '.' + k.action,
        payload: {
          scanning,
          issue,
          supported,
          live,
          count: report ? (live ? active.size : selected.length) : null,
          providers: providers.map(({ id, name }) => {
            const data = report?.[id];
            return {
              id,
              name,
              mode: config.modes[id],
              login: data?.login,
              plan: data?.plan,
              tasks: data?.tasks,
              allowance: data?.allowance,
            };
          }),
        },
      });
    }
  }
  function persist() {
    send({ event: 'setGlobalSettings', context: plugin, payload: config });
  }
  function apply(context, allowEmpty = false) {
    const k = keys.get(context);
    if (!k || !report || scanning || isLive(k)) return;
    const list = selection(),
      size = list.length;
    const profile = target(typeOf(k), size, list);
    if (!profile || !k.device || (!size && !allowEmpty)) return;
    if (size) config.layouts[size] = list;
    config.configured = true;
    persist();
    change();
    if (size || k.action !== 'setup')
      send({ event: 'switchToProfile', context: plugin, device: k.device, payload: { profile } });
  }
  async function scan(context, applyOnSuccess = false) {
    if (!config || scanning || !keys.has(context)) return;
    const ticket = ++revision;
    const origin = keys.get(context);
    scanning = true;
    if (liveVisible()) started = true;
    resultUntil = 0;
    issue = '';
    notify();
    change();
    try {
      const data = await detect({ ...config.modes });
      if (ticket !== revision) return;
      report = data;
      active = liveKeys(report, config.modes, active);
      found = providers.filter(
        (p) =>
          config.modes[p.id] !== 'disabled' && (report[p.id]?.allowance || report[p.id]?.tasks),
      ).length;
      resultUntil = Date.now() + 5000;
      for (const [id, value] of Object.entries(report)) {
        if (value.reading) seed(id, value.reading);
        delete value.reading;
      }
    } catch {
      if (ticket !== revision) return;
      report = null;
      issue = 'Scan failed. Try again.';
    }
    if (ticket !== revision) return;
    scanning = false;
    change();
    notify();
    if (applyOnSuccess && origin === keys.get(context)) apply(context);
  }
  function first() {
    if (!config || scanning) return;
    if (liveVisible()) {
      if (!started) {
        started = true;
        if (!report) scan([...keys].find(([, k]) => isLive(k))[0]);
      }
      return;
    }
    if (config.configured || report || issue) return;
    for (const [context, k] of keys) {
      if (k.action === 'setup' && [0, 2].includes(k.settings.starter) && k.device) {
        scan(context, true);
        return;
      }
    }
  }
  function handle(msg) {
    const { event, payload, context } = msg;
    switch (event) {
      case 'deviceDidConnect':
        types.set(msg.device, msg.deviceInfo?.type);
        notify();
        return true;
      case 'didReceiveGlobalSettings': {
        const next = saved(payload?.settings);
        if (config && JSON.stringify(config) === JSON.stringify(next)) return true;
        config = next;
        active = liveKeys(null, config.modes);
        resultUntil = 0;
        revision++;
        scanning = false;
        report = null;
        issue = '';
        change();
        notify();
        first();
        return true;
      }
      case 'propertyInspectorDidDisappear':
        inspectors.delete(context);
        return true;
      case 'propertyInspectorDidAppear':
        inspectors.add(context);
        notify();
        return true;
      case 'sendToPlugin':
        if (!keys.has(context)) return true;
        inspectors.add(context);
        if (config) {
          if (payload?.command === 'modes') {
            const next = modes(payload.modes);
            if (JSON.stringify(next) !== JSON.stringify(config.modes)) {
              revision++;
              scanning = false;
              report = null;
              issue = '';
              config.modes = next;
              active = liveKeys(null, next, active);
              resultUntil = 0;
              issue = '';
              persist();
              change();
            }
          }
          if (payload?.command === 'scan') scan(context);
          if (payload?.command === 'apply' && !liveVisible()) apply(context, true);
          notify();
        }
        return true;
      default:
        return false;
    }
  }
  return {
    handle,
    changePage,
    resolve,
    status,
    first,
    notify,
    scan,
    forget: (context) => inspectors.delete(context),
    enabled: (id) => !!config && config.modes[id] !== 'disabled',
    end() {
      revision++;
      scanning = false;
      inspectors.clear();
    },
  };
}
module.exports = { createSetup, statusImage, target, saved, ordered, isLive, liveKeys };
