# Account switching

[Setup](../README.md#setup) · [Data sources](data-sources.md) · [Privacy](../PRIVACY.md)

![Monthly, weekly and browser-only Claude examples with sample values](accounts.png)

The first key in a Live row shows the provider, profile label, reported subscription and position in the list. Select the key in Stream Deck to inspect the profile. Press the physical key or use **Next account** in the inspector to cycle. Work profiles are numbered first. The first successful discovery after starting the plugin prefers Work. Once you manually switch, a scan or a page change keeps your choice. The choice applies to that provider across the local plugin, including individual metric keys. It does not change sign-in or the account used to start a task.

## Activity indicator

A moving light trail marks an active local task on the selected account. Its white tip travels clockwise every 4.5 seconds, followed by a tapered gradient covering about 58% of the perimeter. Codex uses violet, blue and cyan. Claude uses coral, orange and gold. Gemini uses turquoise, green and lime. The trail follows the same task status as **ACTIVE** on the timer. It disappears when the task ends or the status becomes unavailable. Web shortcuts and offline accounts stay unlit.

The account key uses the shared local task reader even on compact layouts without a timer. It does not enable token counting or make extra requests to a provider. The indicator can lag behind a turn by a few seconds. Gemini detection depends on the local planner events described in [Data sources](data-sources.md).

## What counts as a profile

- The default CLI profile is checked on startup. The default label follows the reported plan where possible. Select **Personal** or **Work** in the inspector to override it. The label only describes the profile. If the tool does not report a recognized plan the tile shows only the provider, role and counter.
- Extra profiles use separate local config and task directories. Only an affirmative sign-in result adds an extra CLI profile. Two folders signed in to the same identity can count twice. The count is local to this computer.
- **Include Personal · Free (web only)** is an optional manual Claude label. It cannot verify browser sign-in, read browser activity or report a quota. Selecting it hides all CLI readings in that row. **Open Chat** opens a new chat at https://claude.ai/new using the default browser's active session. Check the browser account before writing. There is no account identifier in the link. **Free / No stats** is an explanatory key on XL and 15-key layouts. A signed-in Personal CLI profile takes priority. Uncheck the option to remove the label.

For Claude, a reported Enterprise monthly spending limit is shown in USD. A supported weekly allowance appears as a percentage. A personal paid plan requires its own signed-in Claude Code environment. A missing reading is never substituted from a different profile.

## Additional CLI profiles

Use a separate, private directory under your home folder for each supported tool and role. Create only the directories you intend to use. The role folder can be `personal` or `work`. Never copy credential files. Use the vendor's sign-in command in a dedicated shell with the variable set for that shell only. Run tasks in that same environment so their history stays separate.

| Tool            | Directory relative to home                        | Process environment      |
| --------------- | ------------------------------------------------- | ------------------------ |
| Claude Code     | `.streamdeck-ai-monitor/profiles/claude/personal` | `CLAUDE_CONFIG_DIR`      |
| Codex           | `.streamdeck-ai-monitor/profiles/codex/work`      | `CODEX_HOME`             |
| Antigravity CLI | `.streamdeck-ai-monitor/profiles/gemini/work`     | `HOME` and `USERPROFILE` |

These paths are examples. Replace the last component with `work` or `personal` for the other role. Check that the CLI reports signed out in a new directory before signing in. If the OS keychain or a shared server reuses the default login, stop. Do not log out of a shared session to test this. Use a fresh directory per identity and never change identities inside a directory containing another account's history. Press **SCAN** after configuration. The plugin does not search arbitrary folders or enumerate browser accounts.

### Example for a second Claude account

If your usual Claude Code installation uses Work, start a separate shell for Personal. Set the profile location for just this shell and check the account before signing in. Use the same environment for subsequent tasks.

**Windows PowerShell**

```powershell
$env:CLAUDE_CONFIG_DIR = Join-Path $HOME '.streamdeck-ai-monitor/profiles/claude/personal'
New-Item -ItemType Directory -Force -Path $env:CLAUDE_CONFIG_DIR | Out-Null
claude auth status
```

**macOS**

```sh
export CLAUDE_CONFIG_DIR="$HOME/.streamdeck-ai-monitor/profiles/claude/personal"
mkdir -p "$CLAUDE_CONFIG_DIR"
claude auth status
```

If the new directory is signed out, run `claude auth login` in that shell, select the intended account and check the status again. Follow your organization's rules for company accounts. Use **SCAN** and check the label before relying on the counters. If the CLI shares a login between environments on your system, the monitor cannot isolate those accounts for you.

## Layouts

| Model        | Default Live arrangement                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| XL           | Three rows of eight keys and SCAN in row 4, column 2                                                                |
| 15 keys      | Account, remaining, model and tokens per row. Task time replaces an unavailable allowance. SCAN in the lower right. |
| Plus and Neo | One column per provider, account above remaining. One free position and SCAN.                                       |
| Mini         | One column per provider. Use **Scan again** in the inspector.                                                       |

On six and eight keys the lower key falls back to tokens when only task data is available. Replace any assignment from the Actions list. A scan updates existing Live keys in place. All previews use sample values. See the [Live layout examples](../README.md#live-layouts).
