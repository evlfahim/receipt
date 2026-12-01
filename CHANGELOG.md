# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-01

### Added

- One-page HTML receipt per agent session: prompt, tool calls, files changed, tests, cost
- Local-first JSONL storage in `.receipt/sessions.jsonl` (no accounts or paid services)
- Self-contained HTML export (inline CSS) and Markdown export
- Cost and token tracking per session with a running total
- Git diff capture: changed files and a short summary per session
- Test-runner capture: run tests, parse pass/fail, attach result to the receipt
- CLI commands: `record`, `render`, `list`, `export`, `open`, `diff`, `test`, `cost`
- Searchable history of past receipts (`list --tag`, `list --query`)
- Standalone `receipt-core` package shared by the CLI and the VS Code extension
- VS Code extension: webview panel rendering the current session (`Receipt: Render Current Session`)
- Unit, golden-file and CLI end-to-end tests
