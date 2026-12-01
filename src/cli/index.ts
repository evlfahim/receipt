#!/usr/bin/env node
import { recordSession, updateSession, readSessions } from 'receipt-core';
import { captureGitDiff } from 'receipt-core';
import { runTests } from 'receipt-core';
import { captureCost, totalCost } from 'receipt-core';
import { renderHtml } from 'receipt-core';
import { renderMarkdown } from 'receipt-core';
import { listHistory, findSession } from 'receipt-core';
import { writeFileSync } from 'node:fs';

function parseArgs(argv: string[]): { cmd: string; flags: Record<string, string | string[]> } {
  const [cmd = '', ...rest] = argv;
  const flags: Record<string, string | string[]> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = rest[i + 1];
      if (next === undefined || next.startsWith('--')) {
        const prev = flags[key];
        flags[key] = prev === undefined ? 'true' : Array.isArray(prev) ? [...prev, 'true'] : [prev, 'true'];
      } else {
        const prev = flags[key];
        flags[key] = prev === undefined ? next : Array.isArray(prev) ? [...prev, next] : [prev, next];
        i++;
      }
    }
  }
  return { cmd, flags };
}

function usage(): never {
  console.error(`Usage: receipt <command> [options]
Commands:
  record --prompt "..." [--summary s] [--tag t]... [--cost-usd n] [--tokens-in n] [--tokens-out n] [--capture-git] [--capture-tests] [--test-command cmd] [--capture-cost] [--usage-file path] [--rate-in-per-mtok n] [--rate-out-per-mtok n] [--cwd dir]
  diff [--cwd dir]   show changed files and summary for the current repo
  test [--cwd dir] [--command cmd]   run tests and print the result
  cost [--cwd dir]   show cost/token totals for recorded sessions
  total [--cwd dir]   alias for cost
  list [--tag t] [--query q] [--limit n] [--cwd dir]   list past receipts
  open [--id id] [--cwd dir]   open a receipt (prints HTML to stdout)
  render [--id id] [--cwd dir] [--format html|md] [--out file]   render a receipt
  export [--id id] [--cwd dir] [--format html|md] [--out file]   alias for render`);
  process.exit(2);
}

const { cmd, flags } = parseArgs(process.argv.slice(2));
void 0;

if (cmd === 'record') {
  const prompt = flags.prompt as string | undefined;
  if (!prompt) usage();
  const tags = flags.tag === undefined ? undefined : Array.isArray(flags.tag) ? flags.tag : [flags.tag as string];
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const captureCostFlag = flags['capture-cost'] !== undefined;
  const costFlags = ['usage-file', 'tokens-in', 'tokens-out', 'cost-usd', 'rate-in-per-mtok', 'rate-out-per-mtok'];
  const hasCostFlags = costFlags.some((k) => flags[k] !== undefined);
  if (hasCostFlags && !captureCostFlag) {
    console.error('note: cost flags given without --capture-cost; cost will not be attached (add --capture-cost)');
  }
  const cost = captureCostFlag ? captureCost({
    cwd,
    usageFile: flags['usage-file'] as string | undefined,
    tokensIn: flags['tokens-in'] !== undefined ? Number(flags['tokens-in']) : undefined,
    tokensOut: flags['tokens-out'] !== undefined ? Number(flags['tokens-out']) : undefined,
    costUsd: flags['cost-usd'] !== undefined ? Number(flags['cost-usd']) : undefined,
    rateInPerMTok: flags['rate-in-per-mtok'] !== undefined ? Number(flags['rate-in-per-mtok']) : undefined,
    rateOutPerMTok: flags['rate-out-per-mtok'] !== undefined ? Number(flags['rate-out-per-mtok']) : undefined,
  }) : undefined;
  const session = recordSession({
    prompt,
    cwd,
    summary: flags.summary as string | undefined,
    tags,
    cost: cost as never,
  });
  let printed = false;
  let exitCode = 0;
  if (flags['capture-tests'] !== undefined) {
    const tr = runTests({ cwd, command: flags['test-command'] as string | undefined });
    const updated = updateSession(session.id, { tests: [tr] }, cwd);
    console.log(`recorded session ${updated?.id ?? session.id} (tests: ${tr.status}${tr.passed !== undefined ? `, ${tr.passed} passed` : ''}${tr.failed ? `, ${tr.failed} failed` : ''})`);
    if (tr.status === 'unknown' && tr.output) console.error(`  ${tr.output}`);
    if (tr.status !== 'pass') exitCode = 1;
  }
  if (captureCostFlag && cost) {
    const c = cost;
    console.log(`recorded session ${session.id} (cost: ${c.source}${c.costUsd !== undefined ? `, $${c.costUsd.toFixed(4)}` : ''}${c.tokensIn !== undefined ? `, ${c.tokensIn} in` : ''}${c.tokensOut !== undefined ? `, ${c.tokensOut} out` : ''})`);
    printed = true;
  }
  printed = printed || flags['capture-tests'] !== undefined || flags['capture-cost'] !== undefined;
  if (flags['capture-git'] !== undefined) {
    const diff = captureGitDiff(cwd);
    if (!diff.isRepo) {
      console.error('note: not a git repository — skipping git capture (run inside a git repo or omit --capture-git)');
    } else {
      session.files = diff.files;
      if (!session.summary && diff.summary) session.summary = diff.summary;
      const updated = updateSession(session.id, { files: diff.files, summary: session.summary ?? diff.summary }, cwd);
      if (!printed) console.log(`recorded session ${updated?.id ?? session.id} (${diff.files.length} files: ${diff.summary})`);
      printed = true;
    }
  }
  if (!printed) console.log(`recorded session ${session.id}`);
  if (exitCode) process.exit(exitCode);
} else if (cmd === 'test') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const tr = runTests({ cwd, command: flags.command as string | undefined });
  console.log(`tests: ${tr.status}`);
  if (tr.passed !== undefined) console.log(`  passed: ${tr.passed}`);
  if (tr.failed !== undefined) console.log(`  failed: ${tr.failed}`);
  if (tr.skipped !== undefined) console.log(`  skipped: ${tr.skipped}`);
  console.log(`  duration: ${tr.durationMs}ms`);
  if (tr.output) console.log('--- output tail ---\n' + tr.output);
  if (tr.status !== 'pass') process.exit(1);
} else if (cmd === 'diff') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const diff = captureGitDiff(cwd);
  if (!diff.isRepo) { console.error('not a git repository — run `receipt record` inside a git repo, or cd into one'); process.exit(1); }
  console.log(diff.summary);
  for (const f of diff.files) {
    const nums = (f.additions !== undefined || f.deletions !== undefined) ? ` (+${f.additions ?? 0}/-${f.deletions ?? 0})` : '';
    console.log(`  ${f.status.padEnd(10)} ${f.path}${nums}`);
  }
} else if (cmd === 'cost' || cmd === 'total') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const sessions = readSessions(cwd);
  const t = totalCost(sessions);
  console.log(`sessions: ${t.sessions}`);
  console.log(`tokens in: ${t.tokensIn}  out: ${t.tokensOut}`);
  console.log(`total cost: ${t.currency} ${t.costUsd.toFixed(4)}`);
} else if (cmd === 'list') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const entries = listHistory(cwd, {
    tag: flags.tag as string | undefined,
    query: flags.query as string | undefined,
    limit: flags.limit !== undefined ? Number(flags.limit) : undefined,
  });
  if (!entries.length) { console.log('no receipts found — run `receipt record --prompt "..."` to create one'); process.exit(0); }
  for (const e of entries) {
    const when = e.startedAt.replace('T', ' ').slice(0, 19);
    const tests = e.testsStatus === 'none' ? '-' : e.testsStatus;
    const cost = e.costUsd !== undefined ? ` $${e.costUsd.toFixed(4)}` : '';
    const tags = e.tags.length ? ` [${e.tags.join(',')}]` : '';
    console.log(`${e.id}  ${when}  ${tests.padEnd(7)} ${String(e.files).padStart(3)} files${cost}${tags}`);
    console.log(`  ${e.prompt.slice(0, 120)}`);
  }
} else if (cmd === 'open') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const id = flags.id as string | undefined;
  const sessions = readSessions(cwd);
  const session = id ? sessions.find((x) => x.id === id) : sessions[sessions.length - 1];
  if (!session) {
    if (id) console.error(`session not found: ${id} — run \`receipt list\` to see available sessions`);
    else console.error('no sessions recorded — run \`receipt record --prompt "..."\` to create one');
    process.exit(1);
  }
  process.stdout.write(renderHtml(session));
} else if (cmd === 'render' || cmd === 'export') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const sessions = readSessions(cwd);
  const id = flags.id as string | undefined;
  const session = id ? sessions.find((x) => x.id === id) : sessions[sessions.length - 1];
  if (!session) {
    if (id) console.error(`session not found: ${id} — run \`receipt list\` to see available sessions`);
    else console.error('no sessions recorded — run \`receipt record --prompt "..."\` to create one');
    process.exit(1);
  }
  const format = (flags.format as string | undefined) ?? 'html';
  const out = flags.out as string | undefined;
  const content = format === 'md' || format === 'markdown' ? renderMarkdown(session) : renderHtml(session);
  if (out) { writeFileSync(out, content, 'utf8'); console.log(`wrote ${out}`); }
  else process.stdout.write(content);
} else if (cmd === 'help' || cmd === '--help' || cmd === '-h' || cmd === '') {
  usage();
} else {
  console.error(`Unknown command: ${cmd}`);
  usage();
}
