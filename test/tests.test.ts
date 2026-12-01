import { describe, it, expect } from 'vitest';
import { parseTestOutput, runTests } from 'receipt-core';

describe('parseTestOutput', () => {
  it('parses vitest-style summary', () => {
    const out = '\n Test Files  3 passed (3)\n      Tests  17 passed (17)\n   Duration  1.23s\n';
    const r = parseTestOutput(out);
    expect(r.passed).toBe(17);
    expect(r.failed).toBe(0);
  });
  it('parses failing counts', () => {
    const out = 'Tests  10 passed, 2 failed (12)\n';
    const r = parseTestOutput(out);
    expect(r.passed).toBe(10);
    expect(r.failed).toBe(2);
  });
  it('returns undefined when no test line present', () => {
    expect(parseTestOutput('hello world').passed).toBeUndefined();
  });
});

describe('runTests', () => {
  it('reports pass for a passing command', () => {
    const r = runTests({ command: 'node -e "console.log(\'Tests  1 passed (1)\')"' });
    expect(r.status).toBe('pass');
    expect(r.passed).toBe(1);
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
  });
  it('reports fail for a failing command', () => {
    const r = runTests({ command: 'node -e "console.log(\'Tests  1 passed, 1 failed (2)\'); process.exit(1)"' });
    expect(r.status).toBe('fail');
    expect(r.failed).toBe(1);
  });
});

describe('runTests no-runner handling', () => {
  it('returns unknown with clear message when no package.json', () => {
    const r = runTests({ cwd: '/tmp/receipt-nonexistent-dir-xyz' });
    expect(r.status).toBe('unknown');
    expect(r.output).toMatch(/no package\.json/);
  });
  it('still runs custom command without package.json', () => {
    const r = runTests({ cwd: '/tmp', command: 'node -e "console.log(\'Tests  1 passed (1)\')"' });
    expect(r.status).toBe('pass');
  });
});
