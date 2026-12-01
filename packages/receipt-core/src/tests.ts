// Test-runner capture: run the test command and parse pass/fail counts.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { TestResult } from './model.js';

export interface TestRunOptions {
  cwd?: string;
  command?: string; // shell command, default 'npm test'
  timeoutMs?: number;
}

export function parseTestOutput(output: string): { passed?: number; failed?: number; skipped?: number } {
  let passed = 0, failed = 0, skipped = 0, found = false;
  const re = /(\d+)\s+(passed|failed|skipped|pending)/g;
  for (const line of output.split(/\r?\n/)) {
    if (!/^\s*Tests\b/i.test(line)) continue;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      found = true;
      const n = Number(m[1]);
      if (m[2] === 'passed') passed += n;
      else if (m[2] === 'failed') failed += n;
      else skipped += n;
    }
  }
  return {
    passed: found ? passed : undefined,
    failed: found ? failed : undefined,
    skipped: found && skipped > 0 ? skipped : undefined,
  };
}

export function runTests(opts: TestRunOptions = {}): TestResult {
  const cwd = opts.cwd ?? process.cwd();
  const command = opts.command ?? 'npm test';
  const timeoutMs = opts.timeoutMs ?? 10 * 60 * 1000;
  const start = Date.now();
  const durationMs = () => Date.now() - start;

  // Clear, actionable message when there is no test runner to invoke.
  if (!opts.command && !existsSync(path.join(cwd, 'package.json'))) {
    return {
      command,
      status: 'unknown',
      durationMs: durationMs(),
      output: `no package.json found in ${cwd} — not an npm project (or no test runner configured). Use --command to run a custom test command.`,
    };
  }

  const res = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    timeout: timeoutMs,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CI: 'true' },
  });
  const dur = durationMs();
  const output = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  const counts = parseTestOutput(output);
  const timedOut = res.error && (res.error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
  let status: TestResult['status'];
  if (timedOut || (res.error && !res.stdout && !res.stderr)) status = 'unknown';
  else status = res.status === 0 ? 'pass' : 'fail';
  const tail = output.trim().split(/\r?\n/).slice(-40).join('\n');
  const errCode = res.error ? (res.error as NodeJS.ErrnoException).code : undefined;
  const errMsg = errCode === 'ENOENT'
    ? `command not found: ${command.split(/\s+/)[0]} — is it installed and on PATH?`
    : undefined;
  return {
    command,
    status,
    passed: counts.passed,
    failed: counts.failed,
    skipped: counts.skipped,
    durationMs: dur,
    output: errMsg ?? (tail || undefined),
  };
}
