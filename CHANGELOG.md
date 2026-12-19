# Changelog

## 1.10.0 · 2026-12-19

- Added an Account key for each provider. Work comes first on startup. Press the key to monitor another configured local profile without changing the tool's sign-in. Scanning keeps a manual selection.
- Added moving activity trails in each provider's colors. The trails use the task reader even on small layouts without a timer.
- Added Live layouts for 15 keys, Mini, Plus and Neo. XL Live now has eight keys per provider and SCAN in row 4, column 2. A scan counts each detected provider once, even with a web shortcut selected.
- Added weekly Claude Code allowance readings when available alongside support for monthly Enterprise budgets. The optional Claude Free shortcut opens a new chat in the browser's active session and hides the CLI readings.
- Kept unknown plan names off the account key and separated readings when switching profiles.
- **Upgrade** by installing the plugin and opening the new Live profile for your device. Import the matching `-start` file if needed. Older pages keep their assignments. [Setup](README.md#upgrading) · [Account guide](docs/accounts.md) · [Video](docs/demo.mp4)

## 1.9.0 · 2026-12-19

- Added **AI Monitor XL Live**. Codex, Claude Code and Gemini light up in dedicated rows without moving shortcuts or switching profiles.
- Added a single startup scan when Live first appears and an animated **SCAN** key on the bottom row. Discovery only runs again on request.
- A supported allowance activates all seven positions so the first local task can appear automatically. An unavailable provider leaves its row dark on startup.
- To upgrade, install the plugin and open XL Live. Import the `xl-start` profile if needed. Existing custom pages, compact layouts and 15-key navigation remain available.

## 1.8.1 · 2026-12-19

- Fixed missing or ambiguous Codex Pro labels in **Providers**. The panel now shows **Pro**, **Pro (More)** or **Pro (Max)** using the names reported by Codex.
- Existing keys, layouts, quotas and cost calculations are unchanged. Select any AI Monitor key and choose **Scan again** to refresh the label.

## 1.8.0 · 2026-12-19

- The green **Gemini · Tokens & cost** key shows a standard USD API estimate for Helium, Hydrogen, Neon and Carbon. Press it to see the breakdown, exact total and call count. Existing 1.7.0 keys and profiles work without a rescan.
- Calculate each main transcript step at its own rate, discount reported cache hits and count thinking once. Unknown prices leave the token total visible with **USD —**. The estimate is independent of the free plan and weekly quota.
- Reviewed OpenAI and Anthropic prices, documented [accounting assumptions and review dates](docs/token-cost.md#release-pricing-review), and added a build reminder for future reviews.

## 1.7.0 · 2026-12-19

- Added seven green keys for [Gemini in Google Antigravity CLI](README.md#gemini-in-antigravity-cli). Check the weekly quota, usage and reset independently of the model, thinking level, approximate duration and token count. The token key shows main transcript calls without a dollar estimate.
- Extended automatic setup to three providers. A full XL layout uses 21 keys. On the 15-key model, NEXT and BACK connect two pages when the readings exceed one page.
- Kept 1.6.0 action IDs and the optional fixed Codex and Claude Code profiles. After updating, use **Providers → Scan again → Apply layout** to include Gemini.
- Added tests for all 64 task and limit combinations, CLI discovery, weekly resets, local token accounting and page switching. Updated the visual guide and privacy notice.

## 1.6.0 · 2026-12-19

- Added automatic detection for Codex and Claude Code. The first Start profile checks sign-in, task history and supported allowances independently. On XL and 15-key devices, it opens a matching editable profile with only the required key slots.
- Added a Providers panel to every action, with Automatic, Enabled and Disabled preferences, a scan preview and an explicit layout switch. The optional Auto setup key can re-scan directly from the device.
- Kept the original 14 individual actions and full layouts from 1.5.0. Upgrades from 1.4.0 or earlier require a separate installation and profile. [Read the migration guide](README.md#moving-from-140-or-earlier).
- Added a shared registry, tests for missing providers and all layout capacities, and visual setup examples. The available providers are Codex and Claude Code.

## 1.5.0 · Unreleased candidate

- Changed the plugin and action UUID prefix from `pl.local.duometer` to `com.dawidniedzwiedz.ai-monitor`. This is a separate installation. Follow the [migration steps](README.md#moving-from-140-or-earlier) before removing the old plugin.
- Added a 15-key profile with all fourteen actions and a free center key on the bottom row. Kept the two-row XL layout under the new plugin identity.
- Added checks for both packaged profiles and 72-pixel key rendering. Documented testing limits, provider requirements and [privacy](PRIVACY.md).

## 1.4.0 · 2026-12-19

- Bundled an editable **AI Monitor XL** profile in the Windows and macOS installer. On first installation with a Stream Deck XL connected, choose **Install Profile(s)** to switch to the new layout.
- Placed seven Codex keys in the first row and seven Claude Code keys in the second. The other 18 keys are free. All existing action identifiers are unchanged.
- Added an optional standalone copy for upgrades and skipped prompts. Builds generate both copies from the same synthetic layout and verify the final installer on both platforms.

## 1.3.0 · 2026-12-19

- Added macOS support to the same installer as Windows. All fourteen actions keep their UUIDs and the same token accounting, task timers and detail views.
- Added signed CLI discovery for Codex and Claude Code on macOS. Local task and token keys can run independently of allowance checks.
- Tested live Codex and Claude Code readings with a Stream Deck XL and Stream Deck 8.0 on Apple silicon. Added Windows and macOS CI jobs for offline tests, validation and packaging.
- Added setup and troubleshooting instructions for using one Stream Deck with multiple computers.

## 1.2.0 · 2026-12-18

- Added separate animated **Tokens & cost** keys for Codex and Claude Code. Both follow the turn shown by the timer and include identifiable local subagents.
- Press a key for input, output and cache hits, followed by the full token count, model calls and agent count.
- Added standard API cost estimates, a partial-data indicator and an unavailable-price state. See [token accounting](docs/token-cost.md) for limitations.
- Kept all existing action identifiers. Add the new keys to free slots after updating.

## 1.1.0 · 2026-12-18

First public release.

- Added a six-key Codex row with weekly allowance, used percentage, reset time, model, reasoning effort and turn duration.
- Added a six-key Claude Code row with Enterprise monthly USD spend tracking, reset time and task metadata.
- Made each key independently assignable. Animated SVGs update only while keys are visible.
- Removed the experimental chat title display and title lookups from the local prototype.
- Included English documentation, synthetic previews, offline tests and a versioned installer with a SHA-256 checksum.
