# Changelog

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
