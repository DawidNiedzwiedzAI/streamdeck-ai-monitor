# AI Monitor for Stream Deck

**See how many tokens a task uses, how long it takes and how much of your allowance remains.** Put Codex on the blue row and Claude Code on the orange row, or pick just the keys you use.

[**Download for Windows**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Setup](#setup) · [Data and privacy](docs/data-sources.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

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

1. Install **Elgato Stream Deck 7.1 or later** on **Windows 10 or 11**. The plugin uses Stream Deck’s bundled Node.js runtime. No separate Node.js installation is needed for normal use.
2. Sign in to the service you use. Codex requires the Windows **OpenAI.Codex** package with its bundled CLI. Claude Code uses the native Anthropic-signed installation at `%USERPROFILE%\.local\bin\claude.exe`.
3. Download the `.streamDeckPlugin` file from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Open it and confirm installation in Stream Deck.
4. Find **AI Monitor** in the Actions list. Drag any of the fourteen actions to empty keys. A full two-row layout fits the Stream Deck XL. On smaller devices, start with **Remaining**, **Task time** and **Tokens & cost**.

Upgrading from 1.1? Keep your current layout. Drag **Codex · Tokens & cost** and **Claude · Tokens & cost** next to their respective timers.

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
