import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureCost, readUsageFile, totalCost, usageFilePath } from '../src/core/cost.js';
import { createSession } from '../src/core/model.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'receipt-cost-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('readUsageFile', () => {
  it('returns empty object when file missing', () => {
    expect(readUsageFile(join(dir, 'nope.json'))).toEqual({});
  });
  it('parses a valid usage file', () => {
    const p = join(dir, 'usage.json');
    writeFileSync(p, JSON.stringify({ tokensIn: 100, tokensOut: 50, costUsd: 0.01, currency: 'usd' }));
    expect(readUsageFile(p)).toEqual({ tokensIn: 100, tokensOut: 50, costUsd: 0.01, currency: 'USD' });
  });
  it('throws on invalid values', () => {
    const p = join(dir, 'usage.json');
    writeFileSync(p, JSON.stringify({ tokensIn: -1 }));
    expect(() => readUsageFile(p)).toThrow();
  });
});

describe('captureCost', () => {
  it('uses manual flags', () => {
    const c = captureCost({ cwd: dir, tokensIn: 10, tokensOut: 5, costUsd: 0.5 });
    expect(c.source).toBe('usage');
    expect(c.tokensIn).toBe(10);
    expect(c.costUsd).toBe(0.5);
  });
  it('reads from usage file', () => {
    mkdirSync(join(dir, '.receipt'), { recursive: true });
    writeFileSync(usageFilePath(dir), JSON.stringify({ tokensIn: 1000, tokensOut: 200 }));
    const c = captureCost({ cwd: dir });
    expect(c.tokensIn).toBe(1000);
    expect(c.source).toBe('usage');
  });
  it('estimates cost from rates when not provided', () => {
    const c = captureCost({ cwd: dir, tokensIn: 1_000_000, tokensOut: 500_000, rateInPerMTok: 3, rateOutPerMTok: 15 });
    expect(c.costUsd).toBeCloseTo(3 + 7.5);
  });
  it('marks manual source when only cost given', () => {
    const c = captureCost({ cwd: dir, costUsd: 1.23 });
    expect(c.source).toBe('manual');
  });
  it('returns unknown when nothing provided', () => {
    const c = captureCost({ cwd: dir });
    expect(c.source).toBe('unknown');
  });
});

describe('totalCost', () => {
  it('sums sessions', () => {
    const a = createSession({ prompt: 'a', cost: { source: 'usage', tokensIn: 10, tokensOut: 5, costUsd: 0.1 } });
    const b = createSession({ prompt: 'b', cost: { source: 'manual', costUsd: 0.2 } });
    const t = totalCost([a, b]);
    expect(t.sessions).toBe(2);
    expect(t.tokensIn).toBe(10);
    expect(t.tokensOut).toBe(5);
    expect(t.costUsd).toBeCloseTo(0.3);
  });
});
