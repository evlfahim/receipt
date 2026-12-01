import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  validateSession, validateReceipt, createSession, createReceipt, ValidationError,
  recordSession, readSessions, updateSession, renderHtml, escapeHtml,
} from '../src/core/index.js';

const base = {
  id: 's1',
  startedAt: '2026-12-01T05:00:00.000Z',
  prompt: 'do the thing',
  toolCalls: [],
  files: [],
  tests: [],
  cost: { source: 'unknown' as const },
};

describe('model validation', () => {
  it('rejects non-object session', () => {
    expect(() => validateSession(null)).toThrow(ValidationError);
    expect(() => validateSession([])).toThrow(ValidationError);
  });
  it('rejects missing id', () => {
    expect(() => validateSession({ ...base, id: '' })).toThrow(ValidationError);
  });
  it('rejects invalid startedAt', () => {
    expect(() => validateSession({ ...base, startedAt: 'not-a-date' })).toThrow(ValidationError);
  });
  it('rejects invalid endedAt', () => {
    expect(() => validateSession({ ...base, endedAt: 'yesterday' })).toThrow(ValidationError);
  });
  it('rejects negative durationMs', () => {
    const s = { ...base, toolCalls: [{ id: 't', name: 'x', startedAt: base.startedAt, status: 'ok', durationMs: -1 }] };
    expect(() => validateSession(s)).toThrow(ValidationError);
  });
  it('rejects bad file status', () => {
    const s = { ...base, files: [{ path: 'a.ts', status: 'weird' }] };
    expect(() => validateSession(s)).toThrow(ValidationError);
  });
  it('rejects negative additions', () => {
    const s = { ...base, files: [{ path: 'a.ts', status: 'added', additions: -2 }] };
    expect(() => validateSession(s)).toThrow(ValidationError);
  });
  it('rejects bad test status', () => {
    const s = { ...base, tests: [{ command: 'npm test', status: 'maybe' }] };
    expect(() => validateSession(s)).toThrow(ValidationError);
  });
  it('rejects bad cost source', () => {
    expect(() => validateSession({ ...base, cost: { source: 'magic' } })).toThrow(ValidationError);
  });
  it('rejects non-string tags', () => {
    expect(() => validateSession({ ...base, tags: ['ok', 42] })).toThrow(ValidationError);
  });
  it('collects multiple issues', () => {
    try {
      validateSession({ id: '', startedAt: 'x', prompt: '', toolCalls: 'no', files: [], tests: [], cost: {} });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).issues.length).toBeGreaterThan(2);
    }
  });
  it('validateReceipt rejects wrong version', () => {
    expect(() => validateReceipt({ version: 2, session: base, generatedAt: base.startedAt })).toThrow(ValidationError);
  });
  it('validateReceipt rejects bad generatedAt', () => {
    expect(() => validateReceipt({ version: 1, session: base, generatedAt: 'nope' })).toThrow(ValidationError);
  });
  it('createSession preserves provided fields', () => {
    const s = createSession({ id: 'fixed', prompt: 'p', summary: 'sum', tags: ['a'], startedAt: base.startedAt });
    expect(s.id).toBe('fixed');
    expect(s.summary).toBe('sum');
    expect(s.tags).toEqual(['a']);
  });
  it('createReceipt stamps generatedAt', () => {
    const r = createReceipt(validateSession(base), '2026-12-01T06:00:00.000Z');
    expect(r.generatedAt).toBe('2026-12-01T06:00:00.000Z');
  });
});

describe('recorder (store)', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'receipt-unit-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('recordSession returns a validated session', () => {
    const s = recordSession({ prompt: 'p', cwd: dir, id: 'fixed-id' });
    expect(s.id).toBe('fixed-id');
    expect(readSessions(dir)[0].id).toBe('fixed-id');
  });
  it('updateSession patches the latest matching session', () => {
    const s = recordSession({ prompt: 'p', cwd: dir, id: 'upd' });
    const updated = updateSession('upd', { summary: 'done' }, dir);
    expect(updated?.summary).toBe('done');
    expect(readSessions(dir)[0].summary).toBe('done');
    expect(readSessions(dir)[0].id).toBe(s.id);
  });
  it('updateSession returns null for unknown id', () => {
    recordSession({ prompt: 'p', cwd: dir });
    expect(updateSession('nope', { summary: 'x' }, dir)).toBeNull();
  });
  it('updateSession returns null when no store exists', () => {
    expect(updateSession('x', { summary: 'y' }, dir)).toBeNull();
  });
  it('readSessions throws on corrupt line', () => {
    recordSession({ prompt: 'p', cwd: dir });
    appendFileSync(join(dir, '.receipt', 'sessions.jsonl'), 'not-json\n');
    expect(() => readSessions(dir)).toThrow(/Invalid session/);
  });
});

describe('renderer', () => {
  it('renders cost with currency and fixed decimals', () => {
    const s = createSession({ id: 'c', prompt: 'p', cost: { source: 'manual', costUsd: 1.5, currency: 'EUR' } });
    const html = renderHtml(s);
    expect(html).toContain('EUR $1.5000');
  });
  it('renders em-dash when cost missing', () => {
    const s = createSession({ id: 'c', prompt: 'p' });
    expect(renderHtml(s)).toContain('—');
  });
  it('renders tool call input/output JSON', () => {
    const s = createSession({
      id: 't', prompt: 'p',
      toolCalls: [{ id: 't1', name: 'run', startedAt: base.startedAt, status: 'ok', input: { a: 1 }, output: 'done' }],
    });
    const html = renderHtml(s);
    expect(html).toContain('&quot;a&quot;: 1');
    expect(html).toContain('done');
  });
  it('renders file totals', () => {
    const s = createSession({
      id: 'f', prompt: 'p',
      files: [
        { path: 'a.ts', status: 'modified', additions: 2, deletions: 1 },
        { path: 'b.ts', status: 'added', additions: 3 },
      ],
    });
    const html = renderHtml(s);
    expect(html).toContain('+5/−1');
  });
  it('renders test output tail', () => {
    const s = createSession({
      id: 't', prompt: 'p',
      tests: [{ command: 'npm test', status: 'fail', passed: 1, failed: 2, output: 'boom' }],
    });
    const html = renderHtml(s);
    expect(html).toContain('boom');
    expect(html).toContain('failed 2');
  });
  it('renders duration when endedAt set', () => {
    const s = createSession({ id: 'd', prompt: 'p', startedAt: '2026-12-01T05:00:00.000Z', endedAt: '2026-12-01T05:00:02.500Z' });
    expect(renderHtml(s)).toContain('2.5s');
  });
  it('escapes file paths and tags', () => {
    const s = createSession({
      id: 'e', prompt: 'p', tags: ['<b>'],
      files: [{ path: '<img>.ts', status: 'modified' }],
    });
    const html = renderHtml(s);
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;img&gt;.ts');
  });
  it('escapeHtml handles null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});
