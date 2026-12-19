# Data sources and troubleshooting

## Provider detection

On the first appearance of the bundled Start key, the plugin requests its saved settings from Stream Deck and runs one discovery scan. You can repeat the scan by pressing Auto setup or choosing **Scan again** in the Providers panel. A scan runs in a separate worker. Providers are checked independently. Disabled providers are skipped entirely.

1. The existing verified executable lookup is used for [Codex account/read](https://developers.openai.com/codex/app-server/) with explicit refresh off and [Claude Code auth status](https://code.claude.com/docs/en/cli-reference) with JSON output. An explicit signed-out response excludes the provider from automatic selection. Plan labels are optional. No provider credentials are read directly.
2. A successful weekly or monthly reading adds the three allowance keys. Missing limits do not remove the four task keys when task history is available.
3. The scanner uses the task readers below without token aggregation. It accepts a readable task if sign-in or an allowance is confirmed. If sign-in is unknown and no allowance is available, only an active task or a task started in the last 20 minutes qualifies. Historical files alone cannot identify a subscription. If needed, use Enabled to keep seven keys.
4. The plugin asks Stream Deck to [switch to a bundled profile](https://docs.elgato.com/streamdeck/sdk/guides/profiles/). An empty first scan leaves Setup visible. A new scan from the panel waits for Apply. Automatic keys map a slot number to the selected action in plugin settings. The 14-key layouts use fixed actions, and the smaller layouts reuse templates by size. Neither path edits user profile files.

A restart restores the existing layout. Sign in, run a task and scan again after changing providers, plans or installations. An unsupported plan or a temporary outage can reduce the proposed count. Review it before applying. Returning to the previous profile is always possible in the Stream Deck application.

## What runs when a key is visible

The plugin registers with Stream Deck on its loopback WebSocket. SVG frames are sent to the Stream Deck software, which renders them on the device. Only relevant providers are polled. With no visible actions the renderer stops, the session worker exits and no new polls are scheduled. An already running usage check may finish.

| Keys          | Input                                                                                      | Processing                                                                                                                                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex usage   | Signed or Store-packaged Codex CLI (see below)                                             | Start `codex app-server` over standard input and output and request `account/rateLimits/read`. Accept only the 10,080-minute window.                                                                                                                                |
| Claude budget | Signed native Claude Code executable                                                       | Request `get_usage` over standard input and output in safe mode with session persistence disabled. Read USD amounts in cents. Compute reset at the first day of the next month, 00:00 UTC.                                                                          |
| Codex task    | `~/.codex/state_5.sqlite` and `~/.codex/thread_history_1.sqlite`                           | Open both databases read-only. Select model and effort for up to 20 recently updated user threads and read the last turn's status, start and duration. No title or message columns are selected.                                                                    |
| Claude task   | `~/.claude/projects/<project>/<session>.jsonl`                                             | Inspect up to 12 recently modified top-level session logs. Read up to 8 MiB from each tail initially and process complete appended lines on later checks. Ignore sidechains and tool results as task starts. Use assistant and completion events to stop the timer. |
| Codex tokens  | Same SQLite files and local rollout JSONL under `~/.codex/sessions` or `archived_sessions` | Read the indexed turn, de-duplicate usage snapshots and follow linked agent turns.                                                                                                                                                                                  |
| Claude tokens | Same Claude session and its `subagents/agent-*.meta.json` and `.jsonl` files               | Group assistant blocks by request and match agent logs to launch IDs.                                                                                                                                                                                               |

The provider programs manage authentication and may communicate with their respective services. The plugin does not open credential files, ask for a new API key, install hooks, send prompts to a model or write its own transcript log. Claude tasks and Codex token counts can require parsing events containing sensitive text. Processing stays on this computer. The worker keeps offsets, file metadata, task state, identifiers and numeric counters in memory. It sends the renderer only the model, effort, timestamps, status and optional numeric summary with a completeness flag.

The extra readers run only for providers with a visible **Tokens & cost** key. See [token accounting](token-cost.md) for the calculation and display states. The token keys do not require a separate request to the provider.

Usage and task keys have separate data paths. Use just the three usage keys for a provider to avoid its local task reader entirely. The task keys cannot show work from a different machine unless it appears in the expected local data. The signed-in provider account and local session history may differ on a shared machine.

## How allowance keys find the provider tools

**Windows.** The Codex adapter uses PowerShell `Get-AppxPackage` to locate the `OpenAI.Codex` Store package, checks the publisher ID and package directory, and runs its bundled `codex.exe`. The Claude adapter checks the Authenticode signature and publisher of `%USERPROFILE%\.local\bin\claude.exe`.

**macOS.** The plugin checks `/Applications` and then `~/Applications`. In each location it looks for `Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex` inside ChatGPT.app and Codex.app, then `Codex.app/Contents/Resources/codex`. For Claude Code it resolves the native installer's `~/.local/bin/claude` link. Before each launch, `/usr/bin/codesign` checks the resolved executable against an Apple Developer ID requirement, the provider's team ID and the CLI identifier. See [macos.js](../com.dawidniedzwiedz.ai-monitor.sdPlugin/macos.js) for the exact requirements.

If the task keys work but the allowance keys show **NO DATA**, check the plan, CLI sign-in and installation location. A command that works through a shell alias, npm wrapper or custom PATH may be unavailable to Stream Deck. The plugin skips missing or unverified binaries. Do not copy credentials into the plugin. Both systems read session data under the current user's home directory (`~`). Custom data directories are not detected.

**On a second computer**, install and configure AI Monitor there too. To check a new setup, run a local task, wait for the first usage event and watch **Tokens & cost** change. Press it to inspect the breakdown. Switch away and back to the profile to check that readings resume.

## Reading the display

| Display                | Meaning                                                          | What to check                                                                                                        |
| ---------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **SYNC** or three dots | A usage request is running                                       | Wait for the CLI to return.                                                                                          |
| **NO DATA**            | No matching allowance or provider response                       | Check the relevant installation and sign-in. Verify that your plan reports a weekly window or Enterprise USD budget. |
| **STALE**              | The latest request failed or the reading is over ten minutes old | Press Remaining. Expired readings and readings older than 30 minutes disappear.                                      |
| **IDLE** or a dash     | No reliable task state                                           | Start a task and wait for its first model event. A turn with no updates for 20 minutes can become unconfirmed.       |
| **STOP** or **ERROR**  | A task was interrupted or failed                                 | Review the provider application.                                                                                     |

Automatic usage requests normally run every five minutes and back off after errors. Manual requests have a 30-second cooldown. Switching back to a page can refresh a reading after a minute. Long-running turns, compacted logs and provider schema changes can affect timing. Verify billing and allowances in the provider's own interface.

## Reporting problems

Include the app version, plugin version, affected key and expected behavior. Use invented data. Do not attach raw databases, transcripts, credentials, usage screenshots or an exported Stream Deck profile.
