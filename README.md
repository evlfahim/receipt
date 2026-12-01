# Receipt

A local-first receipt for AI/agent work: one exportable page capturing the prompt, tool calls, files changed, tests run and cost — so you see what changed and why instead of scrolling a chat log.

No accounts, no paid services. Sessions are stored locally as JSONL in `.receipt/sessions.jsonl` inside the repo you work in.

## Why it's better

| Tool | Shows | Misses |
| --- | --- | --- |
| Chat logs | The conversation | The diff, test results, spend |
| Agentlas-OS | A heavyweight OS/runtime | A single-session artifact |
| lcc | What was cut from context | The whole session |
| unprice / signet | Spend only | Files and tests |
| **Receipt** | Prompt + tool calls + files + tests + cost, in one page | — |

## Features

- One-page HTML receipt per agent session: prompt, tool calls, files changed, tests, cost
- Local-first: JSONL storage in the repo, no accounts or paid services
- Export as self-contained HTML (inline CSS, no external assets) and Markdown
- Cost and token tracking per session with a running total
- Diff summary and test-result badges pulled from git and the test runner
- CLI to record a session and render the receipt
- Searchable history of past receipts
- VS Code extension wrapping the same core (webview showing the receipt)

## Install / build

```sh
npm install
npm run build
```

This builds the `receipt-core` package, the CLI (`dist/cli/index.js`) and the VS Code extension.

## CLI

Run via `node dist/cli/index.js <command>` or, after `npm link`, via `receipt <command>`.

### Record a session

```sh
receipt record --prompt "add retry logic to the fetcher" \
  --summary "added retry with backoff" \
  --tag backend --tag retry \
  --capture-git --capture-tests --capture-cost \
  --tokens-in 12000 --tokens-out 3400
```

Flags:

- `--prompt` (required) — the prompt/task that was given
- `--summary` — short summary (falls back to the git diff summary if `--capture-git` is used)
- `--tag` — repeatable tag
- `--capture-git` — capture changed files and a short summary from the current repo
- `--capture-tests` — run the test runner and attach the result (`--test-command` to override)
- `--capture-cost` — attach cost/token usage (`--tokens-in`, `--tokens-out`, `--cost-usd`, `--usage-file`, `--rate-in-per-mtok`, `--rate-out-per-mtok`)
  - Cost flags are only attached when `--capture-cost` is passed; passing them without the flag prints a note and leaves cost unset.
- `--cwd` — repo directory (defaults to cwd)

### Inspect

```sh
receipt list                 # recent receipts
receipt list --tag backend   # filter by tag
receipt list --query retry   # filter by prompt text
receipt diff                 # changed files + summary for the current repo
receipt test                 # run tests and print the result
receipt cost                 # running totals across recorded sessions
```

### Render / export

```sh
receipt open                 # print the latest receipt as HTML to stdout
receipt open --id <id>       # print a specific receipt
receipt render --out receipt.html            # HTML (default)
receipt render --format md --out receipt.md  # Markdown
receipt export --format md --out receipt.md  # alias for render
```

The HTML output is self-contained (inline CSS, no external assets) and can be opened in any browser or attached to a PR/issue. Markdown export is plain text for pasting into chat or docs.

## Storage

Sessions live in `.receipt/sessions.jsonl` (one JSON object per line) in the repo root. Delete the file to reset history. The `.receipt/` directory is local-only — add it to `.gitignore` if you don't want to commit it.

## VS Code plugin

The extension lives in `extensions/receipt-vscode` and wraps the same `receipt-core` package.

- Build it: `npm run build` (or `npm run build:ext`)
- In VS Code, open the repo and run the command **Receipt: Render Current Session** (`receipt.renderCurrentSession`) from the Command Palette. It opens a webview panel showing the latest recorded session, or an empty-state message if none exists.
- To try it locally: `cd extensions/receipt-vscode && npx @vscode/vsce package` (or press F5 in VS Code with the extension folder open) and install the `.vsix`.

The core logic (model, recorder, git/test/cost capture, renderer) is a standalone npm package (`packages/receipt-core`, published as `receipt-core`), so the CLI and the extension share one implementation and the core works without VS Code.

## Tests

```sh
npm test          # vitest (builds receipt-core first)
npm run typecheck # tsc --noEmit across core + CLI
```

## Layout

- `packages/receipt-core` — standalone core library (model, store, git, tests, cost, history, render, markdown)
- `src/cli` — CLI entry point (thin wrapper over receipt-core)
- `extensions/receipt-vscode` — VS Code extension (webview wrapper)
- `test` — unit, golden-file and CLI end-to-end tests

## License

MIT
