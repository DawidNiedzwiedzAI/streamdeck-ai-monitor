'use strict';
const fs = require('node:fs/promises');
const { homedir } = require('node:os');
const { join } = require('node:path').posix;
const execute = require('node:util').promisify(require('node:child_process').execFile);

// Stream Deck is a GUI application. Never depend on a shell's PATH or source a profile.
const bundled = 'Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const vendors = {
  gemini: { team: 'EQHXZ8M8AV', id: 'cli' },
  codex: { team: '2DC432GLL2', id: 'codex' },
  claude: { team: 'Q6L2SF6YDW', id: 'com.anthropic.claude-code' },
};
function candidates(provider, home) {
  if (provider === 'gemini') return [join(home, '.local/bin/agy')];
  if (provider === 'claude') return [join(home, '.local/bin/claude')];
  if (provider !== 'codex') throw Error('PROVIDER');
  return ['/Applications', join(home, 'Applications')].flatMap((base) => [
    join(base, 'ChatGPT.app', bundled),
    join(base, 'Codex.app', bundled),
    join(base, 'Codex.app/Contents/Resources/codex'),
  ]);
}

async function macBinary(provider, home = homedir(), files = fs, verify = execute) {
  const paths = candidates(provider, home);
  if (provider === 'gemini') {
    for (const prefix of ['/opt/homebrew', '/usr/local']) {
      const root = join(prefix, 'Caskroom', 'antigravity-cli');
      // Bypass shell wrappers and verify the actual cask payload.
      const versions = await files.readdir(root).catch(() => []);
      for (const v of versions
        .filter((v) => /^\d+\.\d+\.\d+,\d+$/.test(v))
        .sort((a, b) => b.localeCompare(a, 'en', { numeric: true })))
        paths.push(join(root, v, 'antigravity'));
    }
  }
  const { team, id } = vendors[provider];
  const requirement =
    'anchor apple generic and certificate 1[field.1.2.840.113635.100.6.2.6] exists ' +
    'and certificate leaf[field.1.2.840.113635.100.6.1.13] exists ' +
    `and certificate leaf[subject.OU] = "${team}" and identifier "${id}"`;
  for (const candidate of paths) {
    try {
      // Resolve the native installer's version symlink before verifying and spawning.
      const file = await files.realpath(candidate);
      if (!(await files.stat(file)).isFile()) continue;
      await files.access(file, fs.constants.X_OK);
      await verify('/usr/bin/codesign', ['--verify', '--strict', '-R=' + requirement, file], {
        timeout: 12000,
        maxBuffer: 16384,
      });
      return file;
    } catch {
      // A missing or untrusted copy must never be executed. Try the next known location.
    }
  }
  throw Error('NO_SIGNED_CLI');
}
module.exports = { macBinary };
