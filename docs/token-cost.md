# Tokens and estimated cost

Add **Codex · Tokens & cost**, **Claude · Tokens & cost** or **Gemini · Tokens** to a free key. Each follows the same user turn as that provider's timer. The number grows as the local app reports model calls and stays on the last task when work ends. Starting a new prompt starts a new total. If several tasks run concurrently, the newest active one takes precedence.

## Reading the key

- **TOKENS** shows the compact total. K, M and B mean thousands, millions and billions. A moving dot indicates an active task.
- **CALL / CALLS** on Gemini shows the number of main transcript calls. The plugin does not assign a dollar price to Antigravity CLI tasks.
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

The [local rate table](../com.dawidniedzwiedz.ai-monitor.sdPlugin/pricing.js) was reviewed on 2026-12-18 against [OpenAI API pricing](https://developers.openai.com/api/docs/pricing/), the [GPT-5.4](https://developers.openai.com/api/docs/models/gpt-5.4) and [GPT-5.5](https://developers.openai.com/api/docs/models/gpt-5.5) model pages, and [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing). Rates ship with the plugin. Unknown models keep their token count and suppress the dollar estimate.

- OpenAI long-context prices are approximated per call for supported models above 272,000 input tokens. Reported cache writes use the short rate. If the log has no separate write count, the remaining input uses the ordinary rate.
- Claude uses the reported five-minute and one-hour cache writes. Missing duration metadata defaults to five minutes. Claude Haiku 5.5 uses its higher rate above 100,000 input tokens.
- Tool fees, separate media prices, service tiers, discounts, regional pricing, tax and negotiated terms are outside the calculation. A subscription, credits or an enterprise contract can cover usage differently.

Use the provider's [ChatGPT plan information](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business) or [Claude Enterprise account information](https://support.claude.com/en/articles/9797531-what-is-the-enterprise-plan) for billing. The **Remaining** and **Used / Budget** keys show provider-reported allowances separately. The estimate never reduces those balances.
