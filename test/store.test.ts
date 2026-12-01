import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recordSession, readSessions, storePath } from '../src/core/store.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'receipt-store-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('store', () => {
  it('appends a session to JSONL and reads it back', () => {
    const s = recordSession({ prompt: 'do the thing', cwd: dir });
    expect(existsSync(storePath(dir))).toBe(true);
    const all = readSessions(dir);
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(s.id);
    expect(all[0].prompt).toBe('do the thing');
  });

  it('appends multiple sessions', () => {
    recordSession({ prompt: 'one', cwd: dir });
    recordSession({ prompt: 'two', cwd: dir });
    expect(readSessions(dir).map((s) => s.prompt)).toEqual(['one', 'two']);
  });

  it('returns empty array when no store exists', () => {
    expect(readSessions(dir)).toEqual([]);
  });

  it('stores cost info', () => {
    const s = recordSession({ prompt: 'x', cwd: dir, cost: { source: 'manual', costUsd: 0.42 } });
    expect(readSessions(dir)[0].cost.costUsd).toBe(0.42);
    expect(s.cost.source).toBe('manual');
  });
});
