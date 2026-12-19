# AI Monitor for Stream Deck

Follow **Codex**, **Claude Code** and **Gemini in Antigravity CLI** on Windows and macOS. See which local account is working, check its remaining allowance and inspect the tokens and estimated API cost of a task.

[**Download the latest release**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Watch the 48-second demo](docs/demo.mp4) · [Setup](#setup) · [Accounts](docs/accounts.md) · [Privacy](PRIVACY.md) · [MIT](LICENSE)

![AI Monitor XL Live with three account keys, an active Codex task, a Claude account switch and SCAN in the second position of the bottom row](docs/preview.gif)

_[Full-size screenshot](docs/preview.png) · [Video download](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/download/v1.10.0/streamdeck-ai-monitor-1.10.0.mp4). All examples use fictional data and the plugin's own key artwork._

## What's new in 1.10.0

- **Account keys** show the provider, Work or Personal label, plan when known, and position in the list. A moving trail marks an active task on the selected profile. It follows the timer even on a deck without a visible timer key.
- **Live layouts** now cover XL, 15 keys, Mini, Plus and Neo. A scan updates readings in place. On XL, SCAN has moved to the second position in the bottom row.
- **Claude** can show a reported weekly percentage or a monthly Enterprise budget in USD. An optional Free shortcut opens Claude in your browser.

[Release notes](CHANGELOG.md) · [Upgrade an existing layout](#upgrading) · [Gemini setup](#gemini-in-antigravity-cli)

## Setup

1. Install **Elgato Stream Deck 7.1 or later**. The plugin uses its bundled Node.js 24 runtime. The manifest supports Windows 10 or later and macOS 13 or later. Check [Elgato's system requirements](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) and your provider's requirements.
2. Sign in to at least one [supported local tool](#allowance-requirements). Run a task to populate the task keys. There is no separate AI Monitor account or API key.
3. Open the `.streamDeckPlugin` installer from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Choose **Install**, then **Install Profile(s)**. Select the **Live** profile for your device.
4. If you skipped the profile prompt, import the matching `-start` file from the same release. Only one Live profile is needed. You can also drag individual actions from **AI Monitor** onto an existing page.

### Upgrading

**Already have XL Live from 1.9.0?** Install the new plugin, then open the new **AI Monitor XL Live** profile or import the new `xl-start` file. Look for an account key in column 1 and SCAN in row 4, column 2. Live profiles use new IDs so older assignments stay intact. Back up your custom pages before editing them. Installing the plugin alone leaves your existing keys in place.

For a custom page, add **Codex · Account**, **Claude · Account** or **Gemini · Account** to a free key for each provider you want to switch. Existing metric keys follow the selection. The two optional files without `-start`, `xl` and `classic`, keep the original fixed 14-key Codex and Claude layout.

### Live layouts

| Device       | Profile file marker         | Default keys                                                                                               |
| ------------ | --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| XL           | `xl-start`                  | One eight-key row per provider. SCAN in the second position of the bottom row leaves seven positions free. |
| 15 keys      | `classic-start`             | Account, Remaining, Model and Tokens per row. SCAN is at the bottom right. Two positions are free.         |
| Plus and Neo | `plus-start` or `neo-start` | Account above Remaining for each provider, a free key above SCAN.                                          |
| Mini         | `mini-start`                | Three columns of Account and Remaining. Select a key in Stream Deck and choose **Scan again**.             |

![15-key, Plus, Neo and Mini layouts rendered from the Live profiles](docs/classic-layout.png)

On a tasks-only profile, the 15-key layout can show task time in the Remaining position. Mini, Plus and Neo can show tokens there. Drag extra actions to free keys or another page. Replacing a reserved key gives its position to your shortcut.

### Switch accounts

Press the provider key, or click **Next account** in the Stream Deck inspector. Work profiles appear first on startup. A manual selection survives a scan or page change. It applies to that provider across the plugin on this computer. Your apps and command-line tools stay signed in to their existing accounts.

![Claude Enterprise monthly budget, an alternative Pro weekly quota and the optional Free web shortcut](docs/accounts.png)

The count reflects configured local profiles. Each additional account needs a separate signed-in tool environment. [Set up a second profile](docs/accounts.md#additional-cli-profiles) before scanning. The inspector lets you change the default profile label. If a plan is unknown, the key omits it.

For Claude Free in the browser, select **Claude · Account** and enable **Include Personal · Free (web only)**. Switch to Personal and press **OPEN CHAT**. It uses the active Claude session in your default browser. Check the account before typing. **FREE / NO STATS** on XL and 15 keys means the shortcut has no access to web usage. A signed-in Personal CLI profile takes priority.

### Add a provider or change a plan

Live scans once on first use after startup. After a new sign-in, press **SCAN** or choose **Scan again** in the inspector. The radar counts detected providers once each, including those with multiple accounts. An optional web shortcut alone does not count as a detected tool.

![Before and after scanning for Gemini, with the other rows in place](docs/auto-setup.png)

Select a metric or SCAN key to see **Providers**. **Automatic** uses available data. **Enabled** keeps metric positions active even when data is missing. **Disabled** stops monitoring the provider. Unavailable positions can stay dark. Older Auto setup layouts still support **Apply layout** on XL and 15 keys.

## What each key does

| Key           | Display                                   | Press to                                      |
| ------------- | ----------------------------------------- | --------------------------------------------- |
| Account       | Selected local profile and activity trail | Cycle through profiles                        |
| Remaining     | Weekly quota or monthly budget left       | Request a refresh and see when it was updated |
| Used / Budget | Weekly usage or USD left and monthly cap  | See the other side of the balance             |
| Reset         | Time until reset                          | See the local date and time                   |
| Model         | Model reported by the selected tool       | Refresh task details                          |
| Thinking      | Reasoning effort when available           | Refresh task details                          |
| Task time     | Elapsed time or last duration             | Refresh task details                          |
| Tokens & cost | Turn total and estimated API value        | Inspect the breakdown and exact count         |

**ACTIVE** counts up. **LAST** holds the duration of a completed turn. The monitor prefers the newest active local task, then the most recent task. Selecting an older chat in an app does not change the display. Gemini timing is approximate.

**TOKENS** estimates the USD value of observed tokens at standard API rates. Your actual charges and allowance are separate. Codex and Claude Code include identifiable subagents. Gemini counts the main Antigravity CLI transcript only.

Press once to see input, output and cache hits. After five seconds, the exact total and number of calls appear. **PARTIAL** flags a known gap. **USD —** means a model price is unavailable. [See the calculation, model coverage and review dates](docs/token-cost.md).

### Gemini in Antigravity CLI

**Antigravity CLI** (`agy`) is Google's terminal app. **Gemini** is the model family. The green row tracks the weekly **Gemini Models** allowance reported by Google and the latest local Gemini task in this CLI. Task readings exclude web chats, the desktop app, remote work and the [older Gemini CLI](https://github.com/google-gemini/gemini-cli/discussions/28017).

1. [Install Antigravity CLI](https://antigravity.google/docs/install/) on this computer. Use version 1.5.22 or later for [quota reporting](https://antigravity.google/docs/cli/commands/usage/).
2. In Terminal or PowerShell, run `agy login` and choose your Google account. The [free individual plan](https://antigravity.google/pricing/) works when Google reports a weekly Gemini allowance. Check it with `agy usage`. API key authentication does not provide this reading.
3. Run `agy`, choose a Gemini model and complete a task. The first model response gives the green keys something to display. The CLI may include a large amount of context even for a short prompt.
4. On XL Live, press **SCAN** if the green row is still dark. A supported weekly allowance can activate the row even before step 3. Once it is active, the task keys pick up the first response automatically.

### Moving from 1.4.0 or earlier

Version 1.6.0 introduced a new plugin ID, `com.dawidniedzwiedz.ai-monitor`, to identify the author and product. Stream Deck treats the old `pl.local.duometer` build and this one as separate plugins. Existing keys do not migrate automatically.

1. Back up your profiles in Stream Deck. Keep your old installation while checking the new one.
2. Install the new plugin and follow the profile prompts. The optional `xl` and `classic` files without `-start` install the fixed 14-key layout directly. For a custom page, reassign each old action to its new equivalent on a copy of the page.
3. Check that the counters update on the new page. Only remove the old plugin after you have verified that no layout you still need depends on it. If you need to roll back, select your old profile with the original plugin installed.

**Test coverage.** The Windows and macOS checks cover scanning, profile selection, rendering and package validation. Switching between paid Claude profiles is tested with synthetic readings. The Windows app check used a real Enterprise profile and the Free web shortcut. CI does not test physical hardware.

**Switching computers?** Install and scan on each computer separately. The profiles contain no account details, device serial number or session history.

### Allowance requirements

| Allowance                                        | Windows                                                     | macOS                                                                                                   |
| ------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Codex weekly quota                               | Microsoft Store `OpenAI.Codex` package                      | ChatGPT.app with the bundled Codex CLI, or a supported Codex.app in `/Applications` or `~/Applications` |
| Claude weekly quota or monthly Enterprise budget | Native Claude Code at `%USERPROFILE%\.local\bin\claude.exe` | Native Claude Code at `~/.local/bin/claude`                                                             |
| Gemini weekly quota                              | Signed Antigravity CLI at `%LOCALAPPDATA%\agy\bin\agy.exe`  | Signed `~/.local/bin/agy` or the `antigravity-cli` Homebrew cask                                        |

For the initial usage reading, allow time for the provider CLI to start. Press **Remaining** to request another reading. Automatic checks run about every five minutes while usage keys are visible. Task details refresh about every 2.5 seconds.

## Compatibility and privacy

- Codex usage requires a weekly quota. Claude usage requires a weekly reading or an Enterprise monthly USD spend limit. Model, effort and timer keys can work independently of usage.
- The plugin uses local session metadata and the installed provider tools. There is no separate API key field, hosted backend or plugin analytics. The provider tools may contact their own services.
- Claude and Gemini task keys and the Codex token key process local session files that can contain sensitive text. The plugin does not retain message bodies or display chat titles. Check your organization's policies before enabling these keys on a managed device.
- The integrations depend on local data formats that may change. See [data sources and troubleshooting](docs/data-sources.md) for what each key reads and how it fails.

[Account and directory guide](docs/accounts.md) · [Privacy notice](PRIVACY.md) · [Security](SECURITY.md)

## Development

Use Node.js 24 and npm. From a clean checkout, run

```sh
npm ci --ignore-scripts
npm run check
npm run pack
```

The installer, five Live layouts, two optional fixed layouts and SHA-256 checksums are written to `dist/`. Tests run on synthetic data without provider accounts. See [CONTRIBUTING.md](CONTRIBUTING.md) for a guide to adding providers and [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

Released under the [MIT License](LICENSE). **Dawid Niedzwiedz** conceived the product and designed the purpose and structure of each key. AI wrote the implementation and helped prepare documentation, listing text and demonstration media.

This independent community project is unaffiliated with Elgato, OpenAI, Anthropic and Google. Product names belong to their respective owners.
