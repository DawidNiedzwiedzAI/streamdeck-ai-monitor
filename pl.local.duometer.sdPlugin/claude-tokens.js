'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { add, counter, claudeRate } = require('./pricing');

function ledger() {
  return { requests: new Map(), tools: new Set(), partial: false };
}
function ingestClaude(book, row) {
  const m = row.message;
  if (row.type !== 'assistant' || !m || m.model === '<synthetic>' || row.isApiErrorMessage) return;
  if (Array.isArray(m.content)) {
    for (const block of m.content) {
      if (block?.type === 'tool_use' && ['Task', 'Agent'].includes(block.name)) {
        if (typeof block.id === 'string' && block.id.length) book.tools.add(block.id);
        else book.partial = true;
      }
    }
  }
  // A streaming response may repeat a request across several assistant blocks.
  // Only retain the last reported counters for that request.
  const id = row.requestId || m.id;
  if (typeof id !== 'string' || !id) {
    book.partial = true;
    return;
  }
  if (m.usage) book.requests.set(id, claudeRate(m.model, m.usage));
  else if (!book.requests.has(id)) book.requests.set(id, null);
}

const children = new Map();
function readChild(file) {
  const stat = fs.statSync(file);
  const stored = children.get(file);
  if (stored?.size === stat.size && stored.mtime === stat.mtimeMs && stored.ino === stat.ino)
    return stored.book;
  const book = ledger();
  const limit = 16 * 1024 * 1024;
  if (stat.size > limit) book.partial = true;
  else {
    const text = fs.readFileSync(file, 'utf8');
    for (const line of text.split('\n')) {
      if (!line.includes('"assistant"')) continue;
      try {
        ingestClaude(book, JSON.parse(line));
      } catch {
        book.partial = true;
      }
    }
  }
  if (children.size >= 64) children.delete(children.keys().next().value);
  children.set(file, { book, size: stat.size, mtime: stat.mtimeMs, ino: stat.ino });
  return book;
}

// Entries from other turns can live in the same folder. Match the launch ID,
// never a timestamp, project name, file order or approximate duration.
function childIndex(file) {
  const dir = file.slice(0, -6);
  const sub = path.join(dir, 'subagents');
  const index = new Map();
  if (
    !fs.lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ||
    !fs.lstatSync(sub, { throwIfNoEntry: false })?.isDirectory()
  )
    return index;
  for (const entry of fs.readdirSync(sub, { withFileTypes: true })) {
    if (!entry.isFile() || !/^agent-[a-zA-Z0-9_-]+\.meta\.json$/.test(entry.name)) continue;
    const meta = path.join(sub, entry.name);
    try {
      if (fs.statSync(meta).size > 262144) continue;
      const { toolUseId, finished } = JSON.parse(fs.readFileSync(meta, 'utf8'));
      if (!toolUseId) continue;
      const log = meta.replace(/\.meta\.json$/, '.jsonl');
      if (!fs.lstatSync(log, { throwIfNoEntry: false })?.isFile()) continue;
      if (!index.has(toolUseId)) index.set(toolUseId, []);
      index.get(toolUseId).push({ log, finished });
    } catch {
      /* A metadata file may still be in the process of being written. */
    }
  }
  return index;
}
function claudeTotals(book, file) {
  const out = counter(),
    seen = new Set(),
    visited = new Set();
  if (!book) return null;
  let index;
  function walk(current, depth) {
    if (current.partial) out.partial = true;
    for (const [id, value] of current.requests) {
      if (seen.has(id)) continue;
      seen.add(id);
      add(out, value);
    }
    if (!current.tools.size) return;
    index ??= childIndex(file);
    for (const id of current.tools) {
      if (visited.has(id)) continue;
      visited.add(id);
      const matches = index.get(id);
      if (matches?.length !== 1 || depth >= 12 || out.agents >= 64) {
        out.partial = true;
        continue;
      }
      const { log, finished } = matches[0];
      try {
        const child = readChild(log);
        out.agents++;
        if (!finished || !child.requests.size) out.partial = true;
        walk(child, depth + 1);
      } catch {
        out.partial = true;
      }
    }
  }
  try {
    walk(book, 0);
  } catch {
    out.partial = true;
  }
  return out;
}
module.exports = { ledger, ingestClaude, claudeTotals };
