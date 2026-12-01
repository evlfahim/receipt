#!/usr/bin/env node
import { recordSession, updateSession } from '../core/store.js';
import { captureGitDiff } from '../core/git.js';
import { runTests } from '../core/tests.js';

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
  console.error('Usage: receipt <command> [options]\nCommands:\n  record --prompt "..." [--summary s] [--tag t]... [--cost-usd n] [--tokens-in n] [--tokens-out n] [--capture-git] [--capture-tests] [--test-command cmd] [--cwd dir]\n  diff [--cwd dir]   show changed files and summary for the current repo\n  test [--cwd dir] [--command cmd]   run tests and print the result');
  process.exit(2);
}

const { cmd, flags } = parseArgs(process.argv.slice(2));
void 0;

if (cmd === 'record') {
  const prompt = flags.prompt as string | undefined;
  if (!prompt) usage();
  const tags = flags.tag === undefined ? undefined : Array.isArray(flags.tag) ? flags.tag : [flags.tag as string];
  const cost: Record<string, unknown> = { source: 'unknown' };
  if (flags['cost-usd'] !== undefined) { cost.costUsd = Number(flags['cost-usd']); cost.source = 'manual'; }
  if (flags['tokens-in'] !== undefined) { cost.tokensIn = Number(flags['tokens-in']); cost.source = 'usage'; }
  if (flags['tokens-out'] !== undefined) { cost.tokensOut = Number(flags['tokens-out']); cost.source = 'usage'; }
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const session = recordSession({
    prompt,
    cwd,
    summary: flags.summary as string | undefined,
    tags,
    cost: cost as never,
  });
  if (flags['capture-tests'] !== undefined) {
    const tr = runTests({ cwd, command: flags['test-command'] as string | undefined });
    const updated = updateSession(session.id, { tests: [tr] }, cwd);
    console.log(`recorded session ${updated?.id ?? session.id} (tests: ${tr.status}${tr.passed !== undefined ? `, ${tr.passed} passed` : ''}${tr.failed ? `, ${tr.failed} failed` : ''})`);
  }
  let printed = flags['capture-tests'] !== undefined;
  if (flags['capture-git'] !== undefined) {
    const diff = captureGitDiff(cwd);
    session.files = diff.files;
    if (!session.summary && diff.summary) session.summary = diff.summary;
    const updated = updateSession(session.id, { files: diff.files, summary: session.summary ?? diff.summary }, cwd);
    if (!printed) console.log(`recorded session ${updated?.id ?? session.id} (${diff.files.length} files: ${diff.summary})`);
    printed = true;
  }
  if (!printed) console.log(`recorded session ${session.id}`);
} else if (cmd === 'test') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const tr = runTests({ cwd, command: flags.command as string | undefined });
  console.log(`tests: ${tr.status}`);
  if (tr.passed !== undefined) console.log(`  passed: ${tr.passed}`);
  if (tr.failed !== undefined) console.log(`  failed: ${tr.failed}`);
  if (tr.skipped !== undefined) console.log(`  skipped: ${tr.skipped}`);
  console.log(`  duration: ${tr.durationMs}ms`);
  if (tr.output) console.log('--- output tail ---\n' + tr.output);
  if (tr.status === 'fail') process.exit(1);
} else if (cmd === 'diff') {
  const cwd = (flags.cwd as string | undefined) ?? process.cwd();
  const diff = captureGitDiff(cwd);
  if (!diff.isRepo) { console.log('not a git repository'); process.exit(1); }
  console.log(diff.summary);
  for (const f of diff.files) {
    const nums = (f.additions !== undefined || f.deletions !== undefined) ? ` (+${f.additions ?? 0}/-${f.deletions ?? 0})` : '';
    console.log(`  ${f.status.padEnd(10)} ${f.path}${nums}`);
  }
} else if (cmd === 'help' || cmd === '--help' || cmd === '-h' || cmd === '') {
  usage();
} else {
  console.error(`Unknown command: ${cmd}`);
  usage();
}
