import type { Receipt, Session, ToolCall, FileChange, TestResult } from './model.js';
import { createReceipt, validateReceipt } from './model.js';

export function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return escapeHtml(iso);
  return escapeHtml(d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC'));
}

function fmtDuration(ms?: number): string {
  if (ms === undefined) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function statusBadge(status: string): string {
  const cls = status === 'pass' || status === 'ok' ? 'ok' : status === 'fail' || status === 'error' ? 'err' : 'warn';
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

function renderToolCalls(calls: ToolCall[]): string {
  if (!calls.length) return '<p class="empty">No tool calls recorded.</p>';
  return `<ul class="tool-list">${calls.map((c) => `
    <li>
      <div class="tool-head"><strong>${escapeHtml(c.name)}</strong>${statusBadge(c.status)}</div>
      <div class="tool-meta">${fmtTime(c.startedAt)}${c.durationMs !== undefined ? ` · ${fmtDuration(c.durationMs)}` : ''}</div>
      ${c.input !== undefined ? `<pre class="tool-io">${escapeHtml(typeof c.input === 'string' ? c.input : JSON.stringify(c.input, null, 2))}</pre>` : ''}
      ${c.output !== undefined ? `<pre class="tool-io out">${escapeHtml(typeof c.output === 'string' ? c.output : JSON.stringify(c.output, null, 2))}</pre>` : ''}
    </li>`).join('')}</ul>`;
}

function renderFiles(files: FileChange[]): string {
  if (!files.length) return '<p class="empty">No files changed.</p>';
  const totalAdd = files.reduce((a, f) => a + (f.additions ?? 0), 0);
  const totalDel = files.reduce((a, f) => a + (f.deletions ?? 0), 0);
  return `<p class="file-total">${files.length} file${files.length === 1 ? '' : 's'} · +${totalAdd}/−${totalDel}</p>
  <table class="files"><thead><tr><th>Status</th><th>Path</th><th>+/−</th></tr></thead><tbody>
  ${files.map((f) => `<tr><td>${statusBadge(f.status)}</td><td class="path">${escapeHtml(f.path)}</td><td class="nums">${f.additions !== undefined || f.deletions !== undefined ? `+${f.additions ?? 0}/−${f.deletions ?? 0}` : '—'}</td></tr>`).join('')}
  </tbody></table>`;
}

function renderTests(tests: TestResult[]): string {
  if (!tests.length) return '<p class="empty">No test run recorded.</p>';
  return tests.map((t) => `
  <div class="test-block">
    <div class="test-head">${statusBadge(t.status)}<code>${escapeHtml(t.command)}</code><span class="tool-meta">${fmtDuration(t.durationMs)}</span></div>
    <div class="tool-meta">${t.passed !== undefined ? `passed ${t.passed}` : ''}${t.failed !== undefined ? ` · failed ${t.failed}` : ''}${t.skipped !== undefined ? ` · skipped ${t.skipped}` : ''}</div>
    ${t.output ? `<pre class="tool-io">${escapeHtml(t.output)}</pre>` : ''}
  </div>`).join('');
}

const CSS = `
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; max-width: 880px; margin: 0 auto; padding: 2rem 1.25rem 4rem; line-height: 1.5; color: #1a1a1a; background: #fafafa; }
@media (prefers-color-scheme: dark) { body { background: #14161a; color: #e6e6e6; } .card { background: #1e2126; border-color: #2c3038; } pre, code { background: #262a31; } table.files th, table.files td { border-color: #2c3038; } }
h1 { font-size: 1.6rem; margin: 0 0 .25rem; }
h2 { font-size: 1.05rem; text-transform: uppercase; letter-spacing: .06em; color: #666; border-bottom: 1px solid #ddd; padding-bottom: .3rem; margin: 2rem 0 .75rem; }
.meta { color: #666; font-size: .85rem; margin-bottom: 1rem; }
.card { background: #fff; border: 1px solid #e5e5e5; border-radius: 10px; padding: 1rem 1.25rem; margin: .75rem 0; }
.prompt { font-size: 1.05rem; white-space: pre-wrap; }
.badge { display: inline-block; font-size: .7rem; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; padding: .15rem .5rem; border-radius: 999px; margin-left: .5rem; vertical-align: middle; }
.badge.ok { background: #dcfce7; color: #166534; }
.badge.err { background: #fee2e2; color: #991b1b; }
.badge.warn { background: #fef9c3; color: #854d0e; }
.empty { color: #888; font-style: italic; }
.tool-list { list-style: none; padding: 0; margin: 0; }
.tool-list li { border-bottom: 1px solid #eee; padding: .6rem 0; }
.tool-list li:last-child { border-bottom: none; }
.tool-head { display: flex; align-items: center; gap: .25rem; }
.tool-meta { font-size: .8rem; color: #777; margin: .15rem 0; }
pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .8rem; }
pre.tool-io { background: #f4f4f5; border-radius: 6px; padding: .5rem .75rem; overflow-x: auto; white-space: pre-wrap; word-break: break-word; margin: .35rem 0 0; }
table.files { width: 100%; border-collapse: collapse; font-size: .9rem; }
table.files th, table.files td { text-align: left; padding: .4rem .5rem; border-bottom: 1px solid #eee; }
table.files th { font-size: .75rem; text-transform: uppercase; color: #777; }
.path { font-family: ui-monospace, monospace; }
.nums { font-variant-numeric: tabular-nums; color: #555; }
.file-total { font-size: .85rem; color: #555; }
.test-block { border: 1px solid #eee; border-radius: 8px; padding: .6rem .8rem; margin: .5rem 0; }
.test-head { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.tags { display: flex; gap: .4rem; flex-wrap: wrap; margin-top: .5rem; }
.tag { background: #e0e7ff; color: #3730a3; font-size: .75rem; padding: .15rem .55rem; border-radius: 999px; }
.cost-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: .5rem; }
.cost-cell { background: #fff; border: 1px solid #e5e5e5; border-radius: 8px; padding: .6rem .8rem; }
@media (prefers-color-scheme: dark) { .cost-cell { background: #1e2126; border-color: #2c3038; } }
.cost-cell .k { font-size: .72rem; text-transform: uppercase; color: #777; letter-spacing: .05em; }
.cost-cell .v { font-size: 1.15rem; font-weight: 600; font-variant-numeric: tabular-nums; }
`;

export function renderHtml(input: Receipt | Session): string {
  const receipt = 'session' in input ? validateReceipt(input) : createReceipt(input);
  const s = receipt.session;
  const testPass = s.tests.filter((t) => t.status === 'pass').length;
  const testFail = s.tests.filter((t) => t.status === 'fail').length;
  const duration = s.endedAt ? Math.max(0, Date.parse(s.endedAt) - Date.parse(s.startedAt)) : undefined;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Receipt — ${escapeHtml(s.id)}</title>
<style>${CSS}</style>
</head>
<body>
<header>
  <h1>Receipt</h1>
  <div class="meta">${escapeHtml(s.id)} · ${fmtTime(s.startedAt)}${s.endedAt ? ` → ${fmtTime(s.endedAt)}` : ''}${duration !== undefined ? ` · ${fmtDuration(duration)}` : ''}</div>
  ${s.tags?.length ? `<div class="tags">${s.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
</header>

<section class="card">
  <h2>Prompt</h2>
  <p class="prompt">${escapeHtml(s.prompt)}</p>
  ${s.summary ? `<p class="meta">${escapeHtml(s.summary)}</p>` : ''}
</section>

<section>
  <h2>Cost &amp; tokens</h2>
  <div class="cost-grid">
    <div class="cost-cell"><div class="k">Cost</div><div class="v">${escapeHtml(s.cost.costUsd !== undefined ? `${s.cost.currency ?? 'USD'} $${s.cost.costUsd.toFixed(4)}` : '—')}</div></div>
    <div class="cost-cell"><div class="k">Tokens in</div><div class="v">${s.cost.tokensIn !== undefined ? s.cost.tokensIn.toLocaleString() : '—'}</div></div>
    <div class="cost-cell"><div class="k">Tokens out</div><div class="v">${s.cost.tokensOut !== undefined ? s.cost.tokensOut.toLocaleString() : '—'}</div></div>
    <div class="cost-cell"><div class="k">Source</div><div class="v">${escapeHtml(s.cost.source)}</div></div>
  </div>
</section>

<section>
  <h2>Files changed (${s.files.length})</h2>
  ${renderFiles(s.files)}
</section>

<section>
  <h2>Tests (${testPass} pass / ${testFail} fail)</h2>
  ${renderTests(s.tests)}
</section>

<section>
  <h2>Tool calls (${s.toolCalls.length})</h2>
  ${renderToolCalls(s.toolCalls)}
</section>

<footer class="meta">Generated ${fmtTime(receipt.generatedAt)} · receipt v${receipt.version}</footer>
</body>
</html>`;
}
