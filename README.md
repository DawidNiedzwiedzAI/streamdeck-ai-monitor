# AI Monitor for Stream Deck

**See how many tokens a task uses, how long it takes and how much of your allowance remains.** Put Codex on the blue row and Claude Code on the orange row, or pick just the keys you use.

[**Download for Windows and macOS**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Setup](#setup) · [Privacy](PRIVACY.md) · [Data sources](docs/data-sources.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

![Fourteen animated Stream Deck keys showing Codex and Claude Code usage, reset clocks, models, effort, task timers, token counts and estimated costs](docs/preview.gif)

_Example values. [View the still image](docs/preview.png)._

AI Monitor is free and open source. The [complete plugin code](com.dawidniedzwiedz.ai-monitor.sdPlugin/), [profile generator](scripts/profile.cjs) and [tests](test/) are available here under the MIT license.

## What each key does

| Key               | Codex                         | Claude Code                   | Press to                                                     |
| ----------------- | ----------------------------- | ----------------------------- | ------------------------------------------------------------ |
| **Remaining**     | Weekly allowance left         | Monthly budget left           | Request a refresh and see the last update time               |
| **Used / Budget** | Weekly percentage used        | USD remaining and monthly cap | See the other side of the balance                            |
| **Reset**         | Time until the weekly reset   | Time until the next UTC month | See the local date and time                                  |
| **Model**         | Current or last model         | Current or last model         | Refresh task details                                         |
| **Thinking**      | Reasoning effort              | Effort reported by the model  | Refresh task details                                         |
| **Task time**     | Elapsed time for this turn    | Elapsed time for this turn    | Refresh task details                                         |
| **Tokens & cost** | Turn tokens and estimated USD | Turn tokens and estimated USD | See input, output, cache hits, exact count, calls and agents |

**ACTIVE** counts up. **LAST** holds the duration of a completed turn. The monitor prefers the newest active task, then the most recent task. Selecting an older chat in an app does not change the display.

**TOKENS** follows that same turn, including identifiable subagents. The lower line shows an **estimated API equivalent** at standard text rates. Your subscription charge or Enterprise bill can differ. **PARTIAL** flags a known gap. Press once for two five-second detail views or press again to return early. [See how the total and price are calculated](docs/token-cost.md).

## Setup

**Version note.** The 1.5.0 source is a Marketplace candidate. The [1.4.0 release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/tag/v1.4.0) includes the XL profile only. Check the version on the download page before following the 1.5.0 instructions.

1. Install **Elgato Stream Deck 7.1 or later**. The plugin uses its bundled Node.js 24 runtime. Check [Elgato’s system requirements](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) for your version. The plugin manifest allows Windows 10 or later and macOS 13 or later. The host app and provider tools may require a newer system.
2. Run a task locally with Codex or Claude Code. The **Tokens & cost**, **Task time**, **Model** and **Thinking** keys use local history. To also see allowances, sign in with the appropriate tools below. Either provider can be used on its own.
3. Connect the device and open Stream Deck. Download the `.streamDeckPlugin` installer from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Open it and choose **Install**. The same file works on Windows and macOS.
4. On first installation, select **Install Profile(s)** if prompted. The 1.5.0 installer includes **AI Monitor XL** for Stream Deck XL and **AI Monitor 15** for the classic 15-key family. Select your profile from the device menu if needed.
5. For a custom layout or a smaller keypad, drag keys from **Actions → AI Monitor**. Start with **Remaining**, **Task time** and **Tokens & cost** for each provider. Actions use LCD keys only. There are no dial, touch strip or pedal controls.

### Moving from 1.4.0 or earlier

Version 1.5.0 uses a new plugin ID, `com.dawidniedzwiedz.ai-monitor`, to identify the author and product. Stream Deck treats the old `pl.local.duometer` build and this one as separate plugins. Existing keys do not migrate automatically.

1. Back up your profiles in Stream Deck. Keep your old installation while checking the new one.
2. Install the new plugin and select its matching profile. If you skipped the prompt, open the matching `.streamDeckProfile` from the same build once. For a custom page, reassign each old action to its new equivalent on a copy of the page.
3. Check that the counters update on the new page. Only remove the old plugin after you have verified that no layout you still need depends on it. If you need to roll back, select your old profile with the original plugin installed.

### Stream Deck XL layout

The first two rows follow the preview above. The eighth column and the bottom two rows stay free, leaving 18 keys for your own shortcuts.

| Row                  | 1         | 2      | 3     | 4     | 5        | 6         | 7             |
| -------------------- | --------- | ------ | ----- | ----- | -------- | --------- | ------------- |
| Codex (blue)         | Remaining | Used   | Reset | Model | Thinking | Task time | Tokens & cost |
| Claude Code (orange) | Remaining | Budget | Reset | Model | Thinking | Task time | Tokens & cost |

### 15-key layout

The [15-key family](https://docs.elgato.com/streamdeck/hid/stream-deck-classic/) uses a 5 × 3 grid. The first two rows keep the same functions in matching columns. The bottom row has a free center key.

| Row         | 1          | 2              | 3     | 4               | 5             |
| ----------- | ---------- | -------------- | ----- | --------------- | ------------- |
| Codex       | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Claude Code | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Extra       | Codex Used | Codex Thinking | Free  | Claude Thinking | Claude Budget |

**What was tested.** The 1.4.0 installer and live readings were tested with a connected Stream Deck XL on Apple silicon and Stream Deck 8.0. The 1.5.0 candidate was tested on macOS with real local provider data and simulated Stream Deck events. Automated tests verify both profile layouts and render the actions at 72 × 72 pixels. We have not tested a physical 15-key unit or a physical Windows setup. CI checks the installer on Windows and macOS.

**Switching computers?** Repeat the installation on each computer. The profile only assigns keys. It contains no account details, device serial number or session history. While the full layout is visible, the plugin checks both providers. You can remove either row.

### Allowance requirements

| Allowance                        | Windows                                                     | macOS                                                                                                   |
| -------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Codex weekly quota               | Microsoft Store `OpenAI.Codex` package                      | ChatGPT.app with the bundled Codex CLI, or a supported Codex.app in `/Applications` or `~/Applications` |
| Claude Enterprise monthly budget | Native Claude Code at `%USERPROFILE%\.local\bin\claude.exe` | Native Claude Code at `~/.local/bin/claude`                                                             |

For the initial usage reading, allow time for the provider CLI to start. Press **Remaining** to request another reading. Automatic checks run about every five minutes while usage keys are visible. Task details refresh about every 2.5 seconds.

## Compatibility and privacy

- Codex usage requires a weekly quota. Claude budget keys require an Enterprise account that reports a monthly USD spend limit. Model, effort and timer keys can work independently of usage.
- The plugin uses local session metadata and the installed provider tools. There is no separate API key field, hosted backend or plugin analytics. The provider tools may contact their own services.
- Claude task keys and the Codex token key process local session files that can contain sensitive text. The plugin does not retain message bodies or display chat titles. Check your organization's policies before enabling these keys on a managed device.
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

This independent community project is unaffiliated with Elgato, OpenAI and Anthropic. Product names belong to their respective owners.
