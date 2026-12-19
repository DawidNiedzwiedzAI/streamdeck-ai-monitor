# AI Monitor for Stream Deck

**Auto setup detects Codex and Claude Code on this computer and picks a layout for the data it can read.** Track time, tokens, estimated cost and remaining limits on Windows and macOS. You can use either provider on its own.

[**Download for Windows and macOS**](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest) · [Setup](#setup) · [Privacy](PRIVACY.md) · [Data sources](docs/data-sources.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

[**First install**](#setup) · [**Add a provider or change a plan**](#add-a-provider-or-change-a-plan) · [**Upgrading from 1.4.0**](#moving-from-140-or-earlier)

![Four automatic layouts on XL. Codex alone takes seven keys. Claude Code takes seven with an Enterprise budget or four with only task history. Both full rows take fourteen.](docs/auto-setup.png)

_Examples rendered by the plugin with fictional data. The XL has four rows. Only the occupied rows are shown._

## How automatic detection works

The first scan checks sign-in, local task history and supported limits separately for each provider. A plan name alone cannot tell us which readings are available.

| What the scan finds for one provider  | Keys added                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| Local tasks and a supported allowance | All 7                                                                                |
| Tasks without a supported allowance   | 4 · Model, Thinking, Task time, Tokens & cost                                        |
| An allowance without local tasks      | 3 · Remaining, Used or Budget, Reset                                                 |
| No usable source                      | None for that provider. If neither is available, the single Setup key stays visible. |

For example, Codex with a weekly limit and local history plus Claude Code with tasks only gives **11 keys**. A missing Claude Enterprise budget does not hide Claude's token counter. Individual fields can still be blank if the selected task has no matching event.

AI Monitor is free and open source. The [complete plugin code](com.dawidniedzwiedz.ai-monitor.sdPlugin/), [profile generator](scripts/profile.cjs) and [tests](test/) are available here under the MIT license.

## What each key does

![Animated example showing task time, model, effort, token totals and limits for both providers](docs/preview.gif)

_[View the still image](docs/preview.png)._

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
3. Connect the device and open Stream Deck. Download the `.streamDeckPlugin` installer from the [latest release](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/releases/latest). Open it and choose **Install**. The same file works on Windows and macOS.
4. On a **Stream Deck XL** or **15-key Stream Deck**, choose **Install Profile(s)** to open the one-key **Start** profile. Keep it visible during the first scan. Stream Deck may prompt you **a second time** to install the matching editable layout. Accept that prompt to open your keys.
5. If you skipped the prompt, import the matching `xl-start` or `classic-start` file from the release. You can also drag **Actions → AI Monitor → Auto setup** to a free key and press it. If Setup stays visible, sign in, run a local task and press it again.

On smaller devices, add individual actions to a custom page. Start with **Remaining**, **Task time** and **Tokens & cost**. Only LCD keys are supported. Automatic profile switching is available for XL and 15-key models.

### Add a provider or change a plan

**No computer restart is required.** The first Start profile scans automatically. Later, the saved layout stays in place across restarts, sign-outs and temporary network failures. Normal counter refreshes do not rearrange your keys.

1. Sign in to the newly supported tool and finish a task on this computer.
2. In the Stream Deck app, click **any AI Monitor key** to open **Providers**. Choose **Scan again**. Review the available task and limit indicators and the proposed key count.
3. Choose **Apply layout** and accept the profile prompt if it appears. To leave your current layout in place, skip Apply.

**Prefer a hardware shortcut?** Drag **Auto setup** to a free key, for example the bottom-right key on XL. Pressing it scans and switches directly if a layout is available. You can also return to **Start** and press **Setup**. The shortcut is optional, so a full 15-key layout still has a spare key. Pressing **Remaining** only refreshes that provider's allowance.

| Providers setting | Effect                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Automatic**     | Select the groups that the scan can read.                                                                               |
| **Enabled**       | Reserve all seven keys even when a reading is unavailable. Missing data can show a dash or **NO DATA**.                 |
| **Disabled**      | Stop monitoring this provider and exclude it from future scans. Scan and apply to reclaim its keys in a smaller layout. |

Preferences take effect immediately across this computer's Stream Deck devices. Applying selects a bundled profile on the chosen device. Your custom profiles stay intact. Automatic keys in layouts of the same size share their assignments on this computer. Use fixed individual actions if you need different providers on different devices. New services require a plugin version with an adapter for that service. Version 1.6.0 supports **Codex and Claude Code**.

### Moving from 1.4.0 or earlier

Version 1.6.0 uses a new plugin ID, `com.dawidniedzwiedz.ai-monitor`, to identify the author and product. Stream Deck treats the old `pl.local.duometer` build and this one as separate plugins. Existing keys do not migrate automatically.

1. Back up your profiles in Stream Deck. Keep your old installation while checking the new one.
2. Install the new plugin and follow the Start profile prompts. The optional `xl` and `classic` files without `-start` install the fixed 14-key layout directly. For a custom page, reassign each old action to its new equivalent on a copy of the page.
3. Check that the counters update on the new page. Only remove the old plugin after you have verified that no layout you still need depends on it. If you need to roll back, select your old profile with the original plugin installed.

### Stream Deck XL layout

With both providers fully available, the first two rows follow the animated preview above. The eighth column and the bottom two rows stay free, leaving 18 keys for your own shortcuts.

| Row                  | 1         | 2      | 3     | 4     | 5        | 6         | 7             |
| -------------------- | --------- | ------ | ----- | ----- | -------- | --------- | ------------- |
| Codex (blue)         | Remaining | Used   | Reset | Model | Thinking | Task time | Tokens & cost |
| Claude Code (orange) | Remaining | Budget | Reset | Model | Thinking | Task time | Tokens & cost |

### 15-key layout

![Both services on the classic 15-key layout, with a free key in the bottom center](docs/classic-layout.png)

The [15-key family](https://docs.elgato.com/streamdeck/hid/stream-deck-classic/) uses a 5 × 3 grid. In the full layout, the first two rows keep the same functions in matching columns. The bottom row has a free center key.

| Row         | 1          | 2              | 3     | 4               | 5             |
| ----------- | ---------- | -------------- | ----- | --------------- | ------------- |
| Codex       | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Claude Code | Remaining  | Reset          | Model | Task time       | Tokens & cost |
| Extra       | Codex Used | Codex Thinking | Free  | Claude Thinking | Claude Budget |

**What was tested.** On macOS with a connected Stream Deck XL, we installed the Start profile, verified live readings, switched to seven keys for each provider individually, then restored both rows using the Providers panel. The single-provider checks used the Disabled setting. Automated tests cover Windows and macOS, all 16 combinations of task and allowance availability, both device layouts, and 72 × 72 rendering. The Windows and 15-key tests did not use physical hardware.

**Switching computers?** Install and scan on each computer separately. The profiles contain no account details, device serial number or session history.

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
