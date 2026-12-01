import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLI = new URL('../dist/cli/index.js', import.meta.url).pathname;

function run(args: string[], cwd: string): string {
  return execFileSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' });
}

describe('CLI', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'receipt-cli-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('record -> list -> render -> export -> open', () => {
    const out = run(['record', '--prompt', 'test prompt', '--tag', 'demo', '--cost-usd', '0.01'], dir);
    expect(out).toMatch(/recorded session/);
    const list = run(['list'], dir);
    expect(list).toContain('test prompt');
    expect(list).toContain('demo');
    const html = run(['render', '--format', 'html'], dir);
    expect(html).toContain('<html');
    expect(html).toContain('test prompt');
    const md = run(['export', '--format', 'md'], dir);
    expect(md).toContain('test prompt');
    const outFile = join(dir, 'receipt.html');
    run(['export', '--out', outFile], dir);
    expect(existsSync(outFile)).toBe(true);
    expect(readFileSync(outFile, 'utf8')).toContain('test prompt');
    const open = run(['open'], dir);
    expect(open).toContain('test prompt');
  });

  it('render with unknown id exits non-zero', () => {
    run(['record', '--prompt', 'x'], dir);
    let code = 0;
    try { run(['render', '--id', 'nope'], dir); } catch (e: any) { code = e.status; }
    expect(code).not.toBe(0);
  });
});
