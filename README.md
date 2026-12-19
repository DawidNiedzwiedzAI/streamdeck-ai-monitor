# AI Monitor for Stream Deck

**AI Monitor detects Codex, Claude Code and Gemini (Antigravity CLI) on Windows and macOS.** See your remaining allowance and the model, time, token count and estimated API cost for your latest task. Use one provider or combine all three.

[**Download for Windows and macOS**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Setup](#setup) · [Privacy](PRIVACY.md) · [Data sources](docs/data-sources.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

[**First install**](#setup) · [**Set up Gemini**](#gemini-in-antigravity-cli) · [**Add a provider or change a plan**](#add-a-provider-or-change-a-plan) · [**Upgrading from 1.4.0**](#moving-from-140-or-earlier)

![XL Live examples with Codex, Claude Code and Gemini in dedicated rows and SCAN on the bottom row](docs/auto-setup.png)

_Examples rendered by the plugin with fictional data._

## How automatic detection works

**AI Monitor XL Live** scans once when you first open the page after Stream Deck starts. Codex uses the top row, Claude Code the second and Gemini the third. You can leave the page and come back without triggering a new scan.

Installed another supported tool? Sign in, then press **SCAN** on the bottom row. The radar shows **SCANNING**, briefly reports the number of providers found and returns to **SCAN**. Your shortcuts stay in place. There is no periodic search for new installations. Visible counters refresh independently.

| What the scan finds            | XL Live in Automatic mode                                                                                              |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| A supported allowance          | Three allowance keys and four task keys. Before the first local response the task keys can show a dash or **NO DATA**. |
| Local tasks only               | Four task keys in columns 4–7.                                                                                         |
| No usable source on first scan | The reserved row stays dark.                                                                                           |

Dark keys are reserved for later detection. Replacing a reserved key with a shortcut gives that position to the shortcut. A subsequent scan will leave it there.

The 15-key Start profile and earlier compact layouts fit the available readings into 3, 4 or 7 keys per provider. Use **Scan again** and **Apply layout** to change those layouts.

AI Monitor is free and open source. The [complete plugin code](com.dawidniedzwiedz.ai-monitor.sdPlugin/), [profile generator](scripts/profile.cjs) and [tests](test/) are available here under the MIT license.

## What each key does

![Animated example showing task time, model, effort, token totals, estimated costs and limits for Codex, Claude Code and Gemini](docs/preview.gif)

_[View the still image](docs/preview.png)._

| Key               | Codex                    | Claude Code              | Gemini (Antigravity CLI)          | Press to                                       |
| ----------------- | ------------------------ | ------------------------ | --------------------------------- | ---------------------------------------------- |
| **Remaining**     | Weekly quota left        | Monthly budget left      | Weekly quota left                 | Request a refresh and see the last update time |
| **Used / Budget** | Weekly % used            | USD left and monthly cap | Weekly % used                     | See the other side of the balance              |
| **Reset**         | Weekly reset             | Next UTC month           | Weekly reset                      | See the local date and time                    |
| **Model**         | Model name               | Model name               | Model name, e.g. Gemini Helium    | Refresh task details                           |
| **Thinking**      | Reasoning effort         | Reported effort          | Effort if present in the model ID | Refresh task details                           |
| **Task time**     | Elapsed time             | Elapsed time             | Approximate duration              | Refresh task details                           |
| **Tokens & cost** | Tokens and estimated USD | Tokens and estimated USD | Tokens and estimated USD          | Inspect the breakdown and exact count          |

**ACTIVE** counts up. **LAST** holds the duration of a completed turn. The monitor prefers the newest active task, then the most recent task. Selecting an older chat in an app does not change the display.

**TOKENS** shows the tokens used in that turn and an estimate at standard API rates in USD. Even on a free plan, you can see what the same tokens might cost through the paid API. Your actual charges and quota are separate. Codex and Claude Code include identifiable subagents. Gemini counts the main Antigravity CLI transcript only.

Press once to see input, output and cache hits. After five seconds, the exact total and number of calls appear. **PARTIAL** flags a known gap. **USD —** means a model price is unavailable. [See the calculation, model coverage and review dates](docs/token-cost.md).

## Setup

1. Install **Elgato Stream Deck 7.1 or later**. The plugin uses its bundled Node.js 24 runtime. Check [Elgato’s system requirements](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) for your version. The plugin manifest allows Windows 10 or later and macOS 13 or later. The host app and provider tools may require a newer system.
2. Run a local task with Codex, Claude Code or [Gemini in Antigravity CLI](#gemini-in-antigravity-cli). This gives the task keys a reading. To see the allowance, sign in with a [supported provider tool](#allowance-requirements).
3. Connect the device and open Stream Deck. Download the `.streamDeckPlugin` installer from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Open it and choose **Install**. The same file works on Windows and macOS.
4. Choose **Install Profile(s)**. On **Stream Deck XL**, open **AI Monitor XL Live** and let the scan finish. On a **15-key Stream Deck**, keep the one-key **Start** profile visible and accept the second prompt to install the matching layout.
5. If you skipped the prompt, import the matching `xl-start` or `classic-start` file from the release. On smaller devices, add individual actions to a custom page. Only LCD keys are supported.

**Upgrading from 1.6–1.8.1 on XL?** Install the new plugin, then select **AI Monitor XL Live**. If it is missing, import the `xl-start` profile once. The installer leaves existing pages intact. Installing the plugin alone or placing the SCAN action on an old page will not create new assignments there. You can copy your shortcuts into the free positions on Live.

### Gemini in Antigravity CLI

**Antigravity CLI** (`agy`) is Google's terminal app. **Gemini** is the model family. The green row tracks the weekly **Gemini Models** allowance reported by Google and the latest local Gemini task in this CLI. Task readings exclude web chats, the desktop app, remote work and the [older Gemini CLI](https://github.com/google-gemini/gemini-cli/discussions/28017).

1. [Install Antigravity CLI](https://antigravity.google/docs/install/) on this computer. Use version 1.5.22 or later for [quota reporting](https://antigravity.google/docs/cli/commands/usage/).
2. In Terminal or PowerShell, run `agy login` and choose your Google account. The [free individual plan](https://antigravity.google/pricing/) works when Google reports a weekly Gemini allowance. Check it with `agy usage`. API key authentication does not provide this reading.
3. Run `agy`, choose a Gemini model and complete a task. The first model response gives the green keys something to display. The CLI may include a large amount of context even for a short prompt.
4. On XL Live, press **SCAN** if the green row is still dark. A supported weekly allowance can activate the row even before step 3. Once it is active, the task keys pick up the first response automatically.

### Add a provider or change a plan

- **XL Live** — Sign in to the supported tool and press **SCAN** in column 4 of the bottom row. No restart or profile switch is required.
- **Compact layouts** — Select an AI Monitor key in the app, choose **Scan again**, review the readings and choose **Apply layout** to switch profiles. Pressing the older **Auto setup** action scans and switches directly.
- **Any layout** — Select a key in Stream Deck to inspect **Providers**. The panel distinguishes **Pro**, **Pro (More)** and **Pro (Max)** for Codex. Pressing **Remaining** refreshes just that provider's allowance.

| Providers setting | Effect                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| **Automatic**     | Select the groups that the scan can read.                                                               |
| **Enabled**       | Reserve all seven keys even when a reading is unavailable. Missing data can show a dash or **NO DATA**. |
| **Disabled**      | Stop monitoring this provider and exclude it from future scans. XL Live keeps its row dark.             |

Preferences take effect immediately across this computer's Stream Deck devices. Applying selects a bundled profile on the chosen device. Your custom profiles stay intact. Automatic keys in layouts of the same size share their assignments on this computer. Use fixed individual actions if you need different providers on different devices. New services require a plugin version with an adapter for that service.

### Moving from 1.4.0 or earlier

Version 1.6.0 introduced a new plugin ID, `com.dawidniedzwiedz.ai-monitor`, to identify the author and product. Stream Deck treats the old `pl.local.duometer` build and this one as separate plugins. Existing keys do not migrate automatically.

1. Back up your profiles in Stream Deck. Keep your old installation while checking the new one.
2. Install the new plugin and follow the profile prompts. The optional `xl` and `classic` files without `-start` install the fixed 14-key layout directly. For a custom page, reassign each old action to its new equivalent on a copy of the page.
3. Check that the counters update on the new page. Only remove the old plugin after you have verified that no layout you still need depends on it. If you need to roll back, select your old profile with the original plugin installed.

### Stream Deck XL layout

With all three providers and all readings available, the first three rows match the animated preview. With **SCAN** in row 4, column 4, XL Live leaves 10 keys free for shortcuts.

| Row                  | 1         | 2      | 3     | 4     | 5        | 6         | 7             |
| -------------------- | --------- | ------ | ----- | ----- | -------- | --------- | ------------- |
| Codex (blue)         | Remaining | Used   | Reset | Model | Thinking | Task time | Tokens & cost |
| Claude Code (orange) | Remaining | Budget | Reset | Model | Thinking | Task time | Tokens & cost |
| Gemini (green)       | Remaining | Used   | Reset | Model | Thinking | Task time | Tokens & cost |

### 15-key layout

Automatic layouts with up to 15 readings fit on one page. For 17, 18 or 21 readings, use **NEXT** and **BACK** in the bottom-right corner. With all three providers fully available, page one shows Codex and Claude Code. Page two shows Gemini.

![Codex and Claude Code in the fixed 14-key layout, with a free key in the bottom center](docs/classic-layout.png)

The [15-key family](https://docs.elgato.com/streamdeck/hid/stream-deck-classic/) uses a 5 × 3 grid. In the fixed Codex and Claude Code layout, the first two rows keep the same functions in matching columns. The bottom row has a free center key.

| Row         | 1          | 2              | 3     | 4               | 5             |
| ----------- | ---------- | -------------- | ----- | --------------- | ------------- |
| Codex       | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Claude Code | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Extra       | Codex Used | Codex Thinking | Free  | Claude Thinking | Claude Budget |

**What was tested.** The automated suite covers startup and manual scans, profile navigation, availability combinations and 72 × 72 rendering on Windows and macOS. A Windows integration check used real local clients with a simulated Stream Deck connection. CI does not test physical hardware.

**Switching computers?** Install and scan on each computer separately. The profiles contain no account details, device serial number or session history.

### Allowance requirements

| Allowance                        | Windows                                                     | macOS                                                                                                   |
| -------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Codex weekly quota               | Microsoft Store `OpenAI.Codex` package                      | ChatGPT.app with the bundled Codex CLI, or a supported Codex.app in `/Applications` or `~/Applications` |
| Claude Enterprise monthly budget | Native Claude Code at `%USERPROFILE%\.local\bin\claude.exe` | Native Claude Code at `~/.local/bin/claude`                                                             |
| Gemini weekly quota              | Signed Antigravity CLI at `%LOCALAPPDATA%\agy\bin\agy.exe`  | Signed `~/.local/bin/agy` or the `antigravity-cli` Homebrew cask                                        |

For the initial usage reading, allow time for the provider CLI to start. Press **Remaining** to request another reading. Automatic checks run about every five minutes while usage keys are visible. Task details refresh about every 2.5 seconds.

## Compatibility and privacy

- Codex usage requires a weekly quota. Claude budget keys require an Enterprise account that reports a monthly USD spend limit. Model, effort and timer keys can work independently of usage.
- The plugin uses local session metadata and the installed provider tools. There is no separate API key field, hosted backend or plugin analytics. The provider tools may contact their own services.
- Claude and Gemini task keys and the Codex token key process local session files that can contain sensitive text. The plugin does not retain message bodies or display chat titles. Check your organization's policies before enabling these keys on a managed device.
- The integrations depend on local data formats that may change. See [data sources and troubleshooting](docs/data-sources.md) for what each key reads and how it fails.

## Development

Use Node.js 24 and npm. From a clean checkout, run

```sh
npm ci --ignore-scripts
npm run check
npm run pack
```

The installer, optional XL and 15-key profiles and SHA-256 checksums are written to `dist/`. Tests run on synthetic data without provider accounts. See [CONTRIBUTING.md](CONTRIBUTING.md) for a guide to adding providers and [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

Released under the [MIT License](LICENSE). **Dawid Niedzwiedz** conceived the product and designed the purpose and structure of each key. AI wrote the implementation and helped prepare documentation, listing text and demonstration media.

This independent community project is unaffiliated with Elgato, OpenAI, Anthropic and Google. Product names belong to their respective owners.
