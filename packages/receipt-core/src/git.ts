// Git diff capture: list changed files and a short summary for a session.
import { execFileSync } from 'node:child_process';
import type { FileChange } from './model.js';

export interface GitDiff {
  files: FileChange[];
  summary: string;
  isRepo: boolean;
}

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

export function isGitRepo(cwd = process.cwd()): boolean {
  try {
    const out = git(cwd, ['rev-parse', '--is-inside-work-tree']).trim();
    return out === 'true';
  } catch {
    return false;
  }
}

function parseStatusLine(line: string): FileChange | null {
  if (line.length < 4) return null;
  const x = line[0];
  const y = line[1];
  let rest = line.slice(3);
  let status: FileChange['status'];
  if (line.startsWith('??')) {
    status = 'untracked';
  } else if (x === 'R' || y === 'R') {
    status = 'renamed';
    const idx = rest.indexOf(' -> ');
    if (idx >= 0) rest = rest.slice(idx + 4);
  } else if (x === 'A' || y === 'A') {
    status = 'added';
  } else if (x === 'D' || y === 'D') {
    status = 'deleted';
  } else {
    status = 'modified';
  }
  // strip surrounding quotes from quoted paths
  if (rest.startsWith('"') && rest.endsWith('"')) rest = rest.slice(1, -1);
  return { path: rest, status };
}

function numstatMap(cwd: string): Map<string, { additions: number; deletions: number }> {
  const map = new Map<string, { additions: number; deletions: number }>();
  let out = '';
  try {
    out = git(cwd, ['diff', '--numstat']);
  } catch {
    return map;
  }
  for (const line of out.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    if (parts.length < 3) continue;
    const [add, del, ...pathParts] = parts;
    const path = pathParts.join('\t').replace(/^"|"$/g, '');
    const a = add === '-' ? 0 : Number(add) || 0;
    const d = del === '-' ? 0 : Number(del) || 0;
    map.set(path, { additions: a, deletions: d });
  }
  return map;
}

export function captureGitDiff(cwd = process.cwd()): GitDiff {
  if (!isGitRepo(cwd)) return { files: [], summary: 'not a git repository', isRepo: false };
  const statusOut = git(cwd, ['status', '--porcelain=v1']);
  const files: FileChange[] = [];
  for (const line of statusOut.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const f = parseStatusLine(line);
    if (f) files.push(f);
  }
  const nums = numstatMap(cwd);
  for (const f of files) {
    const n = nums.get(f.path);
    if (n) { f.additions = n.additions; f.deletions = n.deletions; }
  }
  let shortstat = '';
  try {
    shortstat = git(cwd, ['diff', '--shortstat']).trim();
  } catch { /* ignore */ }
  const untracked = files.filter((f) => f.status === 'untracked').length;
  const parts: string[] = [];
  if (files.length === 0) parts.push('no changes');
  else {
    parts.push(`${files.length} file${files.length === 1 ? '' : 's'} changed`);
    if (shortstat) parts.push(shortstat);
    if (untracked > 0) parts.push(`${untracked} untracked`);
  }
  return { files, summary: parts.join(', '), isRepo: true };
}
