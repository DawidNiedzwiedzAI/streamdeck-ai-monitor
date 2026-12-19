# Contributing to AI Monitor

Bug reports, compatibility fixes, new provider adapters and small UI improvements are welcome. Explain the behavior you want to change and which versions you tested.

## Local development

Use Node.js 24 and npm. Clone the repository and create a topic branch.

```sh
git clone https://github.com/DawidNiedzwiedzAI/streamdeck-ai-monitor.git
cd streamdeck-ai-monitor
git switch -c improve-task-timer
npm ci --ignore-scripts
npm run check
npm run pack
```

| Command            | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| `npm test`         | Run the offline suite with Node’s test runner                 |
| `npm run validate` | Check the plugin with the Elgato CLI                          |
| `npm run format`   | Apply Prettier                                                |
| `npm run assets`   | Rebuild fallback keys and action icons                        |
| `npm run preview`  | Render the example PNG and animated GIF with synthetic values |
| `npm run pack`     | Produce an installer and SHA-256 checksum in `dist/`          |

The CI matrix runs the offline suite, validation and packaging on Windows and macOS. A passing build cannot confirm provider sign-in or USB output.

For hardware testing, import the installer in Stream Deck and add the affected keys to an empty test page. Confirm that page changes stop unnecessary polling. Check an active task, a completed task and a missing provider. Capture screenshots only with synthetic data.

## Pull requests

- Keep the scope small and include a regression test when fixing data parsing or timing.
- Keep installed action UUIDs stable and preserve existing key behavior unless a change is documented.
- For a provider proposal, describe the supported plans, official local interface, units, reset semantics, permissions and failure modes first. Usage and task tracking should work independently.
- Update the README and data source notes if behavior changes. Review generated images for legibility on small keys.
- Never include real transcripts, account details, unredacted logs or profile exports.

## Maintainer release checklist

1. Set `package.json` to `X.Y.Z` and the manifest to `X.Y.Z.0`. Update the lockfile and changelog.
2. Run the clean build and check the package contents. Verify the SHA-256 hash in `dist/` with `Get-FileHash *.streamDeckPlugin` in PowerShell or `shasum -a 256 -c SHA256SUMS.txt` on macOS.
3. Review the staged diff and ensure the commit uses the intended author and a privacy-preserving email.
4. Push the reviewed commit, verify both CI jobs and create the matching `vX.Y.Z` tag. Attach the installer and `SHA256SUMS.txt` to a GitHub Release.
5. Check the public download and README links. Do not commit generated installers or local profiles.
