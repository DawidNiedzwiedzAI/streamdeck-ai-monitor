# AI Monitor for Stream Deck

**See how many tokens a task uses, how long it takes and how much of your allowance remains.** Put Codex on the blue row and Claude Code on the orange row, or pick just the keys you use.

[**Download for Windows and macOS**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Setup](#setup) · [Data and privacy](docs/data-sources.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

![Fourteen animated Stream Deck keys showing Codex and Claude Code usage, reset clocks, models, effort, task timers, token counts and estimated costs](docs/preview.gif)

_Example values. [View the still image](docs/preview.png)._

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

1. Install **Elgato Stream Deck 7.1 or later**. The plugin uses its bundled Node.js 24 runtime. Check [Elgato’s system requirements](https://help.elgato.com/hc/en-us/articles/34512594204049-Elgato-Stream-Deck-Software-System-Requirements) for your version. The plugin manifest allows Windows 10 or later and macOS 13 or later. The host app and provider tools may require a newer system.
2. Run a task locally with Codex or Claude Code. The **Tokens & cost**, **Task time**, **Model** and **Thinking** keys use local history. To also see allowances, sign in with the appropriate tools below. Either provider can be used on its own.
3. Download the same `.streamDeckPlugin` installer on either platform from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Choose **1.3.0 or newer** for macOS. Open the file and confirm installation in Stream Deck.
4. Choose your device and open **Actions → AI Monitor**. Drag the actions onto free keys. For a Stream Deck XL, create a profile called **AI Monitor** and use the order in the table above, with Codex in row one and Claude Code in row two. On smaller devices start with **Remaining**, **Task time** and **Tokens & cost**.

| Allowance                        | Windows                                                     | macOS                                                                                                   |
| -------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Codex weekly quota               | Microsoft Store `OpenAI.Codex` package                      | ChatGPT.app with the bundled Codex CLI, or a supported Codex.app in `/Applications` or `~/Applications` |
| Claude Enterprise monthly budget | Native Claude Code at `%USERPROFILE%\.local\bin\claude.exe` | Native Claude Code at `~/.local/bin/claude`                                                             |

**Switching computers?** Install the plugin and assign the keys on each host. Each computer displays its own local tasks. Existing Windows assignments survive the update. If upgrading from 1.1, add the two **Tokens & cost** keys next to the timers.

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

The installer and its SHA-256 checksum are written to `dist/`. Tests run on synthetic data without provider accounts. See [CONTRIBUTING.md](CONTRIBUTING.md) for a guide to adding providers and [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

Created by **Dawid Niedzwiedz**. Released under the [MIT License](LICENSE).

This independent community project is unaffiliated with Elgato, OpenAI and Anthropic. Product names belong to their respective owners.
