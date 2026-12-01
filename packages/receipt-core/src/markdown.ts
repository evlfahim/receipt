import type { Receipt, Session, ToolCall, FileChange, TestResult } from './model.js';
import { createReceipt, validateReceipt } from './model.js';

function fmtTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

function fmtDuration(ms?: number): string {
  if (ms === undefined) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function mdInline(s: unknown): string {
  return String(s ?? '').replace(/([\\`*_[\]])/g, '\\$1');
}

function renderToolCalls(calls: ToolCall[]): string {
  if (!calls.length) return '_No tool calls recorded._\n';
  return calls.map((c) => {
    const head = `- **${mdInline(c.name)}** (${c.status}) — ${fmtTime(c.startedAt)}${c.durationMs !== undefined ? ` · ${fmtDuration(c.durationMs)}` : ''}`;
    const io = [
      c.input !== undefined ? `  - input:\n\n    \`\`\`\n    ${typeof c.input === 'string' ? c.input : JSON.stringify(c.input, null, 2)}\n    \`\`\`` : '',
      c.output !== undefined ? `  - output:\n\n    \`\`\`\n    ${typeof c.output === 'string' ? c.output : JSON.stringify(c.output, null, 2)}\n    \`\`\`` : '',
    ].filter(Boolean).join('\n');
    return io ? `${head}\n${io}` : head;
  }).join('\n') + '\n';
}

function renderFiles(files: FileChange[]): string {
  if (!files.length) return '_No files changed._\n';
  const totalAdd = files.reduce((a, f) => a + (f.additions ?? 0), 0);
  const totalDel = files.reduce((a, f) => a + (f.deletions ?? 0), 0);
  const rows = files.map((f) => `| ${f.status} | \`${f.path}\` | ${f.additions !== undefined || f.deletions !== undefined ? `+${f.additions ?? 0}/−${f.deletions ?? 0}` : '—'} |`).join('\n');
  return `${files.length} file${files.length === 1 ? '' : 's'} · +${totalAdd}/−${totalDel}\n\n| Status | Path | +/− |\n| --- | --- | --- |\n${rows}\n`;
}

function renderTests(tests: TestResult[]): string {
  if (!tests.length) return '_No test run recorded._\n';
  return tests.map((t) => {
    const counts = [
      t.passed !== undefined ? `passed ${t.passed}` : '',
      t.failed !== undefined ? `failed ${t.failed}` : '',
      t.skipped !== undefined ? `skipped ${t.skipped}` : '',
    ].filter(Boolean).join(' · ');
    const out = t.output ? `\n\n\`\`\`\n${t.output}\n\`\`\`\n` : '';
    return `- **${t.status}** \`${t.command}\` — ${fmtDuration(t.durationMs)}${counts ? ` · ${counts}` : ''}${out}`;
  }).join('\n') + '\n';
}

export function renderMarkdown(input: Receipt | Session): string {
  const receipt = 'session' in input ? validateReceipt(input) : createReceipt(input);
  const s = receipt.session;
  const testPass = s.tests.filter((t) => t.status === 'pass').length;
  const testFail = s.tests.filter((t) => t.status === 'fail').length;
  const duration = s.endedAt ? Math.max(0, Date.parse(s.endedAt) - Date.parse(s.startedAt)) : undefined;
  const tags = s.tags?.length ? `\n\n${s.tags.map((t) => `\`${t}\``).join(' ')}` : '';

  return `# Receipt — ${s.id}

${fmtTime(s.startedAt)}${s.endedAt ? ` → ${fmtTime(s.endedAt)}` : ''}${duration !== undefined ? ` · ${fmtDuration(duration)}` : ''}${tags}

## Prompt

${s.prompt}
${s.summary ? `\n> ${s.summary}\n` : ''}
## Cost & tokens

| Cost | Tokens in | Tokens out | Source |
| --- | --- | --- | --- |
| ${s.cost.costUsd !== undefined ? `${s.cost.currency ?? 'USD'} $${s.cost.costUsd.toFixed(4)}` : '—'} | ${s.cost.tokensIn !== undefined ? String(s.cost.tokensIn) : '—'} | ${s.cost.tokensOut !== undefined ? String(s.cost.tokensOut) : '—'} | ${s.cost.source} |

## Files changed (${s.files.length})

${renderFiles(s.files)}
## Tests (${testPass} pass / ${testFail} fail)

${renderTests(s.tests)}
## Tool calls (${s.toolCalls.length})

${renderToolCalls(s.toolCalls)}
---

_Generated ${fmtTime(receipt.generatedAt)} · receipt v${receipt.version}_
`;
}
