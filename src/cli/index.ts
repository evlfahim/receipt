#!/usr/bin/env node
import { recordSession } from '../core/store.js';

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
  console.error('Usage: receipt <command> [options]\nCommands:\n  record --prompt "..." [--summary s] [--tag t]... [--cost-usd n] [--tokens-in n] [--tokens-out n] [--cwd dir]');
  process.exit(2);
}

const { cmd, flags } = parseArgs(process.argv.slice(2));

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
  console.log(`recorded session ${session.id}`);
} else if (cmd === 'help' || cmd === '--help' || cmd === '-h' || cmd === '') {
  usage();
} else {
  console.error(`Unknown command: ${cmd}`);
  usage();
}
