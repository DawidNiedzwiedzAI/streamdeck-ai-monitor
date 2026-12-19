# AI Monitor privacy notice

Effective December 19, 2026 · Maintainer: Dawid Niedzwiedz

AI Monitor is a free, open-source Stream Deck plugin. Its [source code](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor) is available under the MIT license. It has no developer-operated server, analytics, advertising, tracking IDs or separate account.

## What happens on your computer

- Visible keys determine which provider and data sources are used. A full profile activates both providers. To monitor only one, add just that provider's keys to an empty page.
- Task keys use local Codex or Claude Code session data. The plugin reads model names, effort, timestamps, status and, when requested, token counters and identifiers that relate calls and subagents. Parsing session files can involve sensitive conversation text. The plugin does not keep a transcript, display chat titles, send prompts to a model or transmit conversation content to the developer.
- Allowance keys start the provider's installed command-line tool. It handles sign-in and may contact OpenAI or Anthropic under that provider's terms. The plugin does not open the provider's credential files. The plugin does not require you to enter an API key.
- The plugin sends key images to Stream Deck over a local connection. People who can see your hardware, Stream Deck app or screen share may see usage figures, budgets, models and work activity. The plugin does not control how third-party apps store their own data.

## Retention and control

AI Monitor keeps readings, counters and file offsets in memory. It does not create its own usage database. Changing pages stops new polling when no monitor keys are visible. A pending request may finish. Quit Stream Deck or remove the plugin to clear its running state. Remove imported profiles separately in Stream Deck if you no longer want the layout. To remove original session files or account history, use the relevant provider's controls.

## Questions and support

The maintainer receives no usage records from the plugin and has no central copy to delete. For privacy questions or requests about support content, use [GitHub Issues](https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor/issues). Issues are public. Reference the issue number without posting private data. Never attach transcripts, credentials, usage screenshots, profile exports or database files. For security concerns, see [SECURITY.md](SECURITY.md).

See [data sources](docs/data-sources.md) for specific file paths and commands.
