# AI Monitor privacy notice

Effective December 19, 2026 · Maintainer: Dawid Niedzwiedz

AI Monitor is a free, open-source Stream Deck plugin. Its [source code](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor) is available under the MIT license. It has no developer-operated server, analytics, advertising, tracking IDs or separate account.

## What happens on your computer

- Each Live layout checks enabled providers once when first visible after startup. SCAN, **Scan again**, legacy Start setup and Auto setup can also run this check. For each, the plugin asks the verified local tool about sign-in and allowance availability and checks local task metadata. Account responses can contain identifying information. The adapter passes on only sign-in status and the plan name, and the panel shows recognized plan names only. For Gemini the plugin uses the exit status of `agy login --status` and extracts the weekly quota from `agy usage --json`. Automatic detection does not read credential files.
- During regular operation, only visible keys for enabled providers trigger new polls. **Disabled** stops further monitoring. An in-flight check may finish. An Account key uses local task status for its activity trail. Selecting a profile changes the local source used by that provider across devices. The plugin checks the default tool directory and configured role directories described in [Accounts](docs/accounts.md).
- The optional Claude Free shortcut opens `https://claude.ai/new` in the default browser only when you request it. Your browser contacts Claude under its active session. The plugin receives no browser account, cookies, chat history or usage information.
- Task keys use local Codex, Claude Code or Antigravity CLI session data. The plugin reads model names, effort, timestamps, status and, when requested, token counters and identifiers that relate calls and subagents. Parsing session files can involve sensitive conversation text. The plugin does not keep a transcript, display chat titles, send prompts to a model or transmit conversation content to the developer.
- Allowance keys start the provider's installed command-line tool. It handles sign-in and may contact OpenAI, Anthropic or Google under that provider's terms. The plugin does not open the provider's credential files. The plugin does not require you to enter an API key.
- The plugin sends key images to Stream Deck over a local connection. People who can see your hardware, Stream Deck app or screen share may see profile roles, plans, counts, usage figures, budgets, models and work activity. The plugin does not control how third-party apps store their own data.

## Retention and control

Stream Deck saves the provider modes, profile slot choices, default label overrides, the web shortcut preference, setup completion flag and selected action names by layout size in plugin settings on this computer. The plugin does not save account identities, credentials, reported plan names or usage figures there. AI Monitor keeps readings, counters and file offsets in memory. It does not create its own usage database. Changing pages stops new polling when no monitor keys are visible. A pending request may finish. Quit Stream Deck or remove the plugin to clear its running state. Remove imported profiles separately in Stream Deck if you no longer want the layout. To remove original session files or account history, use the relevant provider's controls.

## Questions and support

The maintainer receives no usage records from the plugin and has no central copy to delete. For privacy questions or requests about support content, use [GitHub Issues](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/issues). Issues are public. Reference the issue number without posting private data. Never attach transcripts, credentials, usage screenshots, profile exports or database files. For security concerns, see [SECURITY.md](SECURITY.md).

See [data sources](docs/data-sources.md) for specific file paths and commands.
