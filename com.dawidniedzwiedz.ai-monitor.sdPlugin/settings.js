'use strict';
const byId = (id) => document.getElementById(id);
const modes = {};
const controls = new Map();
function makeRow(provider, send) {
  const area = document.createElement('section');
  area.dataset.id = provider.id;
  const row = document.createElement('div');
  row.className = 'row';
  const label = document.createElement('label');
  label.textContent = provider.name;
  const select = document.createElement('select');
  label.htmlFor = select.id = 'mode-' + provider.id;
  for (const [key, name] of [
    ['auto', 'Automatic'],
    ['enabled', 'Enabled'],
    ['disabled', 'Disabled'],
  ])
    select.add(new Option(name, key));
  select.onchange = () => {
    modes[provider.id] = select.value;
    byId('apply').disabled = true;
    send({ command: 'modes', modes });
  };
  select.title =
    'Automatic picks available keys. Enabled reserves seven. Disabled stops monitoring.';
  const description = document.createElement('small');
  row.append(label, description);
  area.append(row, select);
  byId('providers').append(area);
  controls.set(provider.id, { select, description });
}
function update(data, send) {
  for (const item of data.providers) {
    if (!controls.has(item.id)) makeRow(item, send);
    const { select, description } = controls.get(item.id);
    select.value = modes[item.id] = item.mode;
    select.disabled = data.scanning;
    description.textContent =
      item.mode === 'disabled'
        ? 'Monitoring off'
        : data.scanning
          ? 'Checking access…'
          : [
              item.login || 'Ready to scan',
              item.plan,
              item.tasks && 'Tasks',
              item.allowance && 'Limits',
            ]
              .filter(Boolean)
              .join(' · ');
  }
  byId('scan').disabled = data.scanning;
  byId('apply').hidden = data.live;
  byId('apply').disabled = data.live || data.scanning || data.count === null || !data.supported;
  byId('message').textContent =
    data.issue ||
    (data.scanning
      ? 'Checking local tools and session history…'
      : data.live
        ? data.count === null
          ? 'Scan to update Live rows.'
          : data.count + ' metrics active. Layout unchanged.'
        : !data.supported
          ? 'Use individual actions here. Layouts fit XL and 15 keys.'
          : data.count === null
            ? 'Scan to preview the available keys.'
            : data.count === 0
              ? 'No keys yet. Sign in, run a task, then scan again.'
              : data.count + ' keys ready. Apply to switch profiles.');
}
window.connectElgatoStreamDeckSocket = (port, uuid, event, info, actionInfo) => {
  const { action } = JSON.parse(actionInfo);
  const socket = new WebSocket('ws://127.0.0.1:' + port);
  const send = (payload) =>
    socket.send(JSON.stringify({ event: 'sendToPlugin', context: uuid, action, payload }));
  socket.onopen = () => {
    socket.send(JSON.stringify({ event, uuid }));
    send({ command: 'status' });
  };
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.event === 'sendToPropertyInspector' && Array.isArray(msg.payload?.providers))
      update(msg.payload, send);
  };
  socket.onclose = () => {
    byId('message').textContent = 'Connection closed. Select this key again.';
    for (const input of document.querySelectorAll('button,select')) input.disabled = true;
  };
  byId('scan').onclick = () => send({ command: 'scan' });
  byId('apply').onclick = () => send({ command: 'apply' });
};
