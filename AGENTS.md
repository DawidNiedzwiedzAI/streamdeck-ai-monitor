# Project context

This repository ships one Stream Deck plugin for Windows and macOS, AI Monitor, maintained by Dawid Niedzwiedz. The canonical remote is `https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor.git`. Keep unrelated applications in their own repositories.

## Where to start

Read `README.md`, `docs/data-sources.md` and the latest entry in `CHANGELOG.md`. Check `git status` and the current branch before editing. The runnable source is the `com.dawidniedzwiedz.ai-monitor.sdPlugin/` directory. The folder and action UUIDs are stable installation identifiers. Renaming them breaks saved key assignments.

- `manifest.json` declares three Account actions, 21 metrics, SCAN, Setup and a hidden dynamic slot. Live templates for XL, 15 keys, Mini, Plus and Neo are defined in `scripts/profile.cjs`. Keep all labels, documentation and comments in English.
- Read [the account guide](docs/accounts.md). `accounts.js` validates local slots. `roster.js` orders Work first and preserves manual selection on rescan. `account-art.js` draws a tapered trail for active tasks and the optional Claude Free web shortcut. Account keys share the existing task reader without enabling token counts. Never move data between accounts, enumerate browser sessions or embed identity in a URL.
- `providers.js` maps provider IDs to adapters and key metadata. `discovery.js` checks supported capabilities. `setup.js` handles the first visible Live page each session and manual scans. `radar.js` draws the SCAN states. Keep discovery out of the counter polling loop. Legacy Setup selects bundled profiles and connects the Providers panel in `settings.html` to the runtime. Keep saved settings free of account and usage data.
- `plugin.js` handles Stream Deck events, the localhost socket, visible-key scheduling, backoff and the task worker. Provider codes `o`, `c` and `g` mean Codex, Claude Code and Gemini.
- `usage.js` reads the weekly Codex quota. `meter.js` reads the monthly Claude Code Enterprise USD allowance or a supported weekly percentage. `gemini.js` checks signed Antigravity CLI for the weekly Gemini quota and reads main transcript task data. Price Gemini calls by their own model ID. Keep call counts in the second detail view. Keep percentages and integer cents separate. Keep Windows Store and Authenticode checks on Windows. On macOS, `macos.js` verifies resolved native CLIs with pinned Developer ID requirements. Never fall back to an arbitrary executable on PATH. Keep shared accounting and rendering independent of the platform.
- `sessions.js` runs local, read-only adapters in a worker. It selects a recent active user turn or the last completed task. Keep task display independent of usage availability.
- `codex-tokens.js` and `claude-tokens.js` aggregate calls for the selected turn. Read [token accounting](docs/token-cost.md) first. Match agents by IDs, deduplicate calls and mark known gaps. Keep counters optional and never return conversation content to the renderer.
- `pricing.js` stores standard text rates in USD per million tokens. At release time check [pricing review notes](docs/token-cost.md#release-pricing-review) and the [release checklist](CONTRIBUTING.md#maintainer-release-checklist). Recheck official rates and calculation assumptions when due or when adding models or changing accounting. Record the review even if rates are unchanged. Test the relevant boundaries. `token-art.js` renders the token keys and both detail views.
- `svg.js` contains primitives. `budget.js` renders all usage rows. `art.js` dispatches frames and renders model, effort and task time.
- `scripts/` generates synthetic profiles and release media. XL Live places Account in column one and SCAN at (1,3), zero-based. Protect all seven free positions. Keep the profile names, stable IDs and import flags consistent. `npm run pack` checks 37 bundled templates and seven standalone profiles. Never use a user's exported profile as build input.
- Keep screenshots, GIF and MP4 in sync with the plugin. `scripts/layout-preview.cjs` uses the real layouts, artwork and pricing functions with fictional values. Run `npm run preview` and `npm run demo` (FFmpeg required for video). Update README and release links, inspect every scene and validate the uploaded assets. See the [release checklist](CONTRIBUTING.md#maintainer-release-checklist).

## Boundaries

Keep the plugin usable with only one provider installed. No title keys, credential extraction, hidden telemetry, chat exports or personal fixtures. Do not query provider APIs directly with stored login tokens. Do not read real user logs for unit tests. Use synthetic SQLite and JSONL fixtures. Do not edit a user's live Stream Deck profile as part of the build.

## Changing the plugin

Run `npm ci --ignore-scripts` with Node 24, then `npm run check` and `npm run pack`. Use `npm run assets` after changing fallback art or IDs and `npm run preview` after changing rendered output. Inspect the diff, example values and package contents. Update version fields and release notes together. Check the Windows and macOS CI jobs before a release. A local build does not publish to GitHub. See `CONTRIBUTING.md` for the release process.

## Extending the provider list

Keep one shared renderer and one lifecycle. For another service, extend the registry, action metadata, layouts and capability tests described in CONTRIBUTING.md. Do not infer the new service from the absence of another provider. Give it a dedicated adapter, independent polling state and fixtures. Model missing capabilities explicitly. Never invent monetary or token equivalents. A separate distribution makes sense if permissions or installation requirements diverge.
