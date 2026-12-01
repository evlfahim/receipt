import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureGitDiff, isGitRepo } from '../src/core/git.js';

let dir: string;
function git(args: string[]) { execFileSync('git', args, { cwd: dir, stdio: 'ignore' }); }

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'receipt-git-'));
  git(['init']);
  git(['config', 'user.email', 't@t']);
  git(['config', 'user.name', 't']);
  writeFileSync(join(dir, 'a.txt'), 'one\n');
  git(['add', 'a.txt']);
  git(['commit', '-m', 'init']);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('captureGitDiff', () => {
  it('reports no changes on clean repo', () => {
    const d = captureGitDiff(dir);
    expect(d.isRepo).toBe(true);
    expect(d.files).toEqual([]);
    expect(d.summary).toBe('no changes');
  });

  it('lists modified and untracked files with summary', () => {
    writeFileSync(join(dir, 'a.txt'), 'one\ntwo\n');
    writeFileSync(join(dir, 'b.txt'), 'new\n');
    const d = captureGitDiff(dir);
    const paths = d.files.map((f) => f.path).sort();
    expect(paths).toEqual(['a.txt', 'b.txt']);
    const a = d.files.find((f) => f.path === 'a.txt')!;
    expect(a.status).toBe('modified');
    expect(a.additions).toBe(1);
    const b = d.files.find((f) => f.path === 'b.txt')!;
    expect(b.status).toBe('untracked');
    expect(d.summary).toContain('2 files changed');
    expect(d.summary).toContain('1 untracked');
  });

  it('detects non-repo', () => {
    const d = captureGitDiff('/tmp');
    expect(d.isRepo).toBe(false);
  });

  it('isGitRepo returns false outside repo', () => {
    expect(isGitRepo('/tmp')).toBe(false);
  });
});
