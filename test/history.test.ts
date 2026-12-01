import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recordSession } from '../src/core/store.js';
import { listHistory, toHistoryEntry, findSession } from '../src/core/history.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'receipt-hist-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('history', () => {
  it('lists sessions newest first', () => {
    recordSession({ prompt: 'first', cwd: dir, startedAt: '2026-01-01T00:00:00Z' });
    recordSession({ prompt: 'second', cwd: dir, startedAt: '2026-01-02T00:00:00Z' });
    const h = listHistory(dir);
    expect(h.map((e) => e.prompt)).toEqual(['second', 'first']);
  });
  it('filters by tag and query', () => {
    recordSession({ prompt: 'fix bug', cwd: dir, tags: ['bug'], startedAt: '2026-01-01T00:00:00Z' });
    recordSession({ prompt: 'add feature', cwd: dir, tags: ['feat'], startedAt: '2026-01-02T00:00:00Z' });
    expect(listHistory(dir, { tag: 'bug' })).toHaveLength(1);
    expect(listHistory(dir, { query: 'feature' })).toHaveLength(1);
    expect(listHistory(dir, { limit: 1 })).toHaveLength(1);
  });
  it('maps test status and cost', () => {
    const s = recordSession({ prompt: 'x', cwd: dir, startedAt: '2026-01-01T00:00:00Z' });
    s.tests = [{ command: 'npm test', status: 'fail', failed: 1 }];
    s.cost = { source: 'manual', costUsd: 0.5, tokensIn: 10, tokensOut: 20 };
    const e = toHistoryEntry(s);
    expect(e.testsStatus).toBe('fail');
    expect(e.costUsd).toBe(0.5);
    expect(e.tokensIn).toBe(10);
  });
  it('findSession returns the session', () => {
    const s = recordSession({ prompt: 'x', cwd: dir });
    expect(findSession(dir, s.id)?.id).toBe(s.id);
    expect(findSession(dir, 'nope')).toBeNull();
  });
});
