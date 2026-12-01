# Receipt

> A local-first 'receipt' for AI/agent work: one exportable page capturing the prompt, tool calls, files changed, tests run and cost, so you see what changed and why instead of scrolling a chat log.

Task: Receipt: local-first receipt for AI/agent work that captures prompt, tool calls, files changed, tests and cost into one exportable page; better than chat logs by showing what changed and why, later a VS Code plugin #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Chat logs that show conversation but not the diff, test results or spend
- Agentlas-OS's heavyweight OS/runtime install for a single-session artifact
- lcc's context-cutting receipts (which show what was cut, not the whole session)
- unprice/signet's spend-only receipts (which ignore files and tests)

## Features
- One-page HTML receipt per agent session: prompt, tool calls, files changed, tests, cost
- Local-first: JSON/SQLite storage in the repo, no accounts or paid services
- Export as self-contained HTML (and Markdown) for sharing
- Cost and token tracking per session with a running total
- Diff summary and test-result badges pulled from git and the test runner
- CLI to record a session and render the receipt
- VS Code plugin wrapping the same core (webview showing the receipt)
- Searchable history of past receipts

## Stack
TypeScript/Node (CLI + static HTML renderer), plain web for the receipt page, SQLite or JSONL for storage, no paid services

## Becoming a plugin
VS Code extension: thin wrapper that shells out to the CLI (or imports the core package) and renders the receipt in a webview; core logic stays in a standalone npm package so it works without VS Code

## Steps
- [x] 1. Scaffold the project: npm init, TypeScript, vitest, and a src/core + src/cli layout
- [x] 2. Define the session/receipt data model (prompt, tool calls, files, tests, cost) as a typed JSON schema
- [x] 3. Implement the recorder: CLI command that appends a session entry to local storage (JSONL)
- [x] 4. Implement git diff capture: list changed files and a short summary per session
- [x] 5. Implement test-runner capture: run tests, parse pass/fail, attach result to the receipt
- [x] 6. Implement cost/token capture: read token usage or a manual cost entry and store per session
- [x] 7. Build the HTML renderer: one self-contained page with prompt, tool calls, files, tests, cost
- [x] 8. Add Markdown export alongside HTML
- [x] 9. Add a history view: list past receipts and open one
- [x] 10. Write CLI commands: record, render, list, export
- [x] 11. Add unit tests for the model, recorder, and renderer
- [x] 12. Add a sample fixture session and a golden-file test for the HTML output
- [x] 13. Extract core into a standalone package (receipt-core) with the CLI as a thin wrapper
- [x] 14. Scaffold the VS Code extension: package.json, webview panel, command to render current session
- [x] 15. Wire the extension to the core package and verify it renders a receipt in VS Code
- [x] 16. Write the README: how to run the CLI, how to export, and how to turn it into a VS Code plugin
- [ ] 17. Make markdown timestamp formatting deterministic (ISO UTC) to match the HTML renderer
- [ ] 18. Give `receipt test`/`record --capture-tests` a clear 'no test runner / not an npm project' message and non-zero exit on failure
- [ ] 19. Make `--capture-cost` actually gate cost capture (or fix the README) so flags behave as documented
- [ ] 20. Add helpful hints to empty-state errors (e.g. 'run receipt record') and handle non-git record gracefully
