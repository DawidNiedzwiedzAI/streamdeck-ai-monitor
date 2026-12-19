# Tokens and estimated cost

Add **Codex · Tokens & cost**, **Claude · Tokens & cost** or **Gemini · Tokens & cost** to a free key. Each follows the same user turn as that provider's timer. The number grows as the local app reports model calls and stays on the last task when work ends. Starting a new prompt starts a new total. If several tasks run concurrently, the newest active one takes precedence.

## Reading the key

- **TOKENS** shows the compact total. K, M and B mean thousands, millions and billions. A moving dot indicates an active task.
- **CALL / CALLS** in the second detail view shows the number of counted model calls. **MAIN ONLY** on Gemini limits the count and price to the main CLI transcript.
- **~$** is the approximate USD value of the observed tokens. Positive costs below one cent display as **<$0.01**. **USD —** means at least one included call has no usable price.
- **PARTIAL** means a known gap, such as a missing worker log, an unresolved launch, an incomplete record or a limit on how much the reader can process. Both figures cover just the known calls.
- **WAITING** means an active task has no usable counts yet. **NO DATA** means no usable counts are available for the selected task.

Press the key once. For five seconds, **IN** shows all input, **OUT** shows output and **HIT** shows the cached portion already included in IN. **IN + OUT** gives the total before display rounding. The next five seconds show the unrounded total, the number of model calls and either the number of matched subagents or **MAIN ONLY** for Gemini. Press again to leave details early.

## Counting one prompt

A single prompt can trigger many calls. Each call can process earlier context again, including cached context. The total can be much larger than the context window or the text you typed.

**Codex.** The worker reads the indexed byte range for the selected turn, checks the task ID and processes local `token_count` events. A cumulative counter identifies duplicate snapshots. Each distinct call contributes its `last_token_usage`. Cached input is part of input and reasoning is part of output. The worker follows spawn records and root turn IDs. If root metadata is absent, only a directly identified new agent with a single matching turn qualifies. Overlapping timestamps alone never qualify. The reader processes up to four 8 MiB chunks per turn per poll, up to 256 turns, 64 child candidates per parent and 12 levels. It can catch up on later polls.

**Claude Code.** A genuine user prompt starts a new ledger. Tool results and task notifications keep the previous prompt active. The last usage report for each request ID (or message ID if unavailable) wins. Input includes ordinary input, cache creation and cache reads. Agent and Task tool IDs must match local subagent metadata. Duplicate requests count once, including across worker logs. The reader follows up to 64 agents and 12 levels and skips child logs over 16 MiB. The initial main session tail is limited to 8 MiB.

**Gemini (Antigravity CLI).** The reader counts model `PLANNER_RESPONSE` events after the latest explicit `USER_INPUT` in the main transcript. For each `step_index`, the last valid usage record wins. Add `input_tokens` and `output_tokens` once. Cache reads and thinking tokens are already part of those counters. This excludes separate subagent transcripts, other clients and remote tasks. The weekly quota comes directly from Google and can reflect activity outside this task.

Local formats are version-dependent. Missing events, older or compacted history, remote workers, background jobs and unreported calls can leave gaps even if the app exposes no indication that anything is missing. **PARTIAL** is a warning when a gap can be detected. The plugin cannot certify complete accounting. See [data sources](data-sources.md) for privacy and compatibility.

## What the estimate means

For each call, multiply uncached input, cache reads, cache writes and output by their respective standard text rates, divide by one million, then sum across calls and models. Round only for display. A cached token contributes one token but normally costs less than a fresh input token.

The [local rate table](../com.dawidniedzwiedz.ai-monitor.sdPlugin/pricing.js) ships with each release. The plugin applies the installed rates even when replaying an older task. This lets you compare the same work across plans. A free subscription can show a positive API equivalent with no charge. If any counted call lacks a known rate, the task keeps its token count and displays **USD —**. A **PARTIAL** estimate covers only the valid calls we observed.

### How the providers differ

| Provider                 | Input accounting                                                                                                                                                                                              | Rate selection                                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex                    | Subtract cache reads and reported writes from total input. Apply the read and 30-minute write rates separately. Input without a separate cache count uses the ordinary rate. Reasoning is included in output. | Above 272,000 input tokens including cache, double input and cache rates and multiply output by 1.5 for the whole call. GPT-5.4 mini has no long tier. Per-call pricing approximates session-based long-context terms. |
| Claude Code              | Add fresh input, cache reads and cache writes. Use the reported five-minute and one-hour write counts. Treat writes without a duration as five-minute writes.                                                 | For Haiku 5.5, use the higher prices for the whole call above 100,000 input tokens including cache. Other supported Claude models use the same rates across lengths.                                                   |
| Gemini (Antigravity CLI) | Subtract `cache_read_tokens` from input and price those hits separately. If the field is absent, assume zero hits. Thinking is part of output. There is no separate write premium in this snapshot.           | Strip a recognized effort suffix such as `-low` before matching the exact model ID. Use the model reported on each step. A missing model cannot inherit another step's rate.                                           |

The estimate excludes tool fees, separate media prices, service tiers, discounts, regional pricing, taxes and negotiated terms. The plugin does not convert an allowance percentage or a number of model calls into dollars.

### Gemini example

Standard USD per million text tokens, checked against [Google AI Studio pricing](https://aistudio.google.com/docs/pricing#gemini-helium) on 2026-12-19.

| Model ID                             | Uncached input | Cache read | Output including thinking |
| ------------------------------------ | -------------: | ---------: | ------------------------: |
| `gemini-helium`, `gemini-4-hydrogen` |          $1.50 |     $0.075 |                     $7.50 |
| `gemini-4-neon`                      |          $3.00 |      $0.15 |                    $15.00 |
| `gemini-4-carbon`                    |          $4.00 |      $0.20 |                    $20.00 |

The example preview shows 55,100 input tokens including 12,000 cache hits and 3,100 output tokens on Helium. The key shows **58.2K** and **~$0.09**. The unrounded estimate is `(43,100 × 1.50 + 12,000 × 0.075 + 3,100 × 7.50) / 1,000,000 = $0.0888`.

### Release pricing review

**Reviewed 2026-12-19 for 1.8.0.** The supported OpenAI and Anthropic rates matched the existing table. Added standard Gemini rates for the four IDs above. Check the [OpenAI pricing table](https://developers.openai.com/api/docs/pricing/), the model pages for [GPT-6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra), [GPT-5.5](https://developers.openai.com/api/docs/models/gpt-5.5), [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4) and [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini), [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [Google pricing](https://aistudio.google.com/docs/pricing) during reviews.

**Next known change.** Google [announced a Gemini 4 cache write premium](https://aistudio.google.com/docs/caching#gemini-4-caching-pricing-changes) for 2027-01-12. For the first release on or after that date, confirm the effective date, affected model IDs, opt-out behavior and whether CLI logs separate writes. A cache miss alone cannot establish that a write occurred. Document any remaining approximation. Follow the [release checklist](../CONTRIBUTING.md#maintainer-release-checklist).

Use the provider's [ChatGPT plan information](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business) or [Claude Enterprise account information](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan) for billing. The **Remaining** and **Used / Budget** keys show provider-reported allowances separately. The estimate never reduces those balances.
