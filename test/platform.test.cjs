'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { macBinary } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/macos');
const manifest = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/manifest.json');

test('One Node 24 entry point supports both Stream Deck platforms', () => {
  assert.deepEqual(Object.fromEntries(manifest.OS.map((o) => [o.Platform, o.MinimumVersion])), {
    windows: '10',
    mac: '13',
  });
  assert.equal(manifest.Nodejs.Version, '24');
  assert.equal(manifest.CodePath, 'plugin.js');
});

const home = '/Users/Example User';
const files = {
  realpath: async (file) => file,
  stat: async () => ({ isFile: () => true }),
  access: async () => {},
};
test('Codex verifies the ChatGPT bundle and skips an untrusted copy', async () => {
  const paths = [];
  const file = await macBinary('codex', home, files, async (command, args) => {
    assert.equal(command, '/usr/bin/codesign');
    assert.deepEqual(args.slice(0, 2), ['--verify', '--strict']);
    assert.match(args[2], /anchor apple generic.*"2DC432GLL2" and identifier "codex"/);
    paths.push(args[3]);
    if (paths.length === 1) throw Error('bad signature');
  });
  assert.equal(
    paths[0],
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
  );
  assert.equal(file, paths[1]);
  assert.match(file, /^\/Applications\/Codex\.app\//);
});

test('Classic user installation works when system bundles are missing', async () => {
  const target = home + '/Applications/Codex.app/Contents/Resources/codex';
  const file = await macBinary(
    'codex',
    home,
    {
      ...files,
      realpath: async (p) => {
        if (p !== target) throw Error('missing');
        return p;
      },
    },
    async () => {},
  );
  assert.equal(file, target);
});

test('Claude verifies and returns the resolved native executable on each lookup', async () => {
  let version = 1;
  const seen = [];
  const lookup = () =>
    macBinary(
      'claude',
      home,
      {
        ...files,
        realpath: async (p) => {
          assert.equal(p, home + '/.local/bin/claude');
          return home + '/.local/share/claude/versions/' + version;
        },
      },
      async (command, args) => {
        assert.equal(command, '/usr/bin/codesign');
        assert.match(
          args[2],
          /anchor apple generic.*"Q6L2SF6YDW" and identifier "com.anthropic.claude-code"/,
        );
        seen.push(args[3]);
      },
    );
  const a = await lookup();
  version++;
  const b = await lookup();
  assert.notEqual(a, b);
  assert.deepEqual(seen, [a, b]);
});

test('No fallback to PATH, an unsigned CLI or a non-executable file', async () => {
  for (const name of ['codex', 'claude']) {
    await assert.rejects(
      macBinary(name, home, files, async () => {
        throw Error('rejected');
      }),
      /NO_SIGNED_CLI/,
    );
    let checked = 0;
    for (const override of [
      {
        access: async () => {
          throw Error('denied');
        },
      },
      { stat: async () => ({ isFile: () => false }) },
    ]) {
      await assert.rejects(
        macBinary(name, home, { ...files, ...override }, async () => checked++),
        /NO_SIGNED_CLI/,
      );
    }
    assert.equal(checked, 0);
  }
  await assert.rejects(macBinary('other', home, files), /PROVIDER/);
});

if (process.platform === 'darwin') {
  test('macOS rejects an executable signed by a different publisher', async () => {
    const other = { ...files, realpath: async () => '/usr/bin/true' };
    await assert.rejects(macBinary('claude', home, other), /NO_SIGNED_CLI/);
  });
}

if (process.platform === 'win32') {
  test('Windows uses the Store package and Authenticode before spawning native tools', async (t) => {
    const child = require('node:child_process');
    const path = require('node:path');
    const fs = require('node:fs');
    const { promisify } = require('node:util');
    const root = path.join('C:\\Program Files\\WindowsApps', 'OpenAI.Codex_1.0_x64__2p2nqsd0c76g0');
    const codex = path.join(root, 'app', 'resources', 'codex.exe');
    const claude = path.join(require('node:os').homedir(), '.local', 'bin', 'claude.exe');
    const powershell = path.join(
      process.env.SystemRoot,
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe',
    );
    const original = child.execFile;
    t.after(() => {
      child.execFile = original;
    });
    // Intercept the adapters before loading them. Never execute real provider tools in CI.
    child.execFile = Object.assign(
      () => {
        throw Error('unexpected command');
      },
      {
        [promisify.custom]: async (file, args) => {
          if (file === claude) {
            assert.deepEqual(args, ['auth', 'status', '--json']);
            return { stdout: JSON.stringify({ loggedIn: true, subscriptionType: 'pro' }) };
          }
          assert.equal(file, powershell);
          const query = args.at(-1);
          if (query.includes('Get-AppxPackage')) {
            assert.match(query, /OpenAI\.Codex.*2p2nqsd0c76g0/);
            return { stdout: root };
          }
          assert.match(query, /Get-AuthenticodeSignature.*claude\.exe/);
          assert.match(query, /Anthropic, PBC/);
          return { stdout: 'OK' };
        },
      },
    );
    const spawns = [];
    t.mock.method(child, 'spawn', (file, args) => {
      spawns.push([file, args]);
      throw Error('mock spawn');
    });
    const {
      readWeekly,
      codexAccount,
    } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/usage');
    const {
      readMonthly,
      claudeAccount,
    } = require('../com.dawidniedzwiedz.ai-monitor.sdPlugin/meter');
    t.mock.method(fs, 'existsSync', (file) => file === codex);
    t.mock.method(fs.promises, 'stat', async (file) => {
      assert.equal(file, claude);
      return { ino: 1, size: 2, mtimeMs: 3, ctimeMs: 4 };
    });
    await assert.rejects(readWeekly(), /mock spawn/);
    await assert.rejects(readMonthly(), /mock spawn/);
    assert.deepEqual(spawns[0], [codex, ['app-server', '--listen', 'stdio://']]);
    await assert.rejects(codexAccount(), /mock spawn/);
    assert.deepEqual(spawns[2], [codex, ['app-server', '--listen', 'stdio://']]);
    assert.deepEqual(await claudeAccount(), { signedIn: true, plan: 'pro' });
    assert.equal(spawns[1][0], claude);
    assert.ok(spawns[1][1].includes('--safe-mode'));
    assert.ok(spawns[1][1].includes('--no-session-persistence'));
  });
}
