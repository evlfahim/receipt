import { describe, it, expect } from 'vitest';
import { createSession, createReceipt, validateSession, validateReceipt, ValidationError, RECEIPT_SCHEMA } from '../src/core/index.js';

const validSession = {
  id: 's1',
  startedAt: '2026-12-01T05:00:00.000Z',
  prompt: 'do the thing',
  toolCalls: [{ id: 't1', name: 'read_file', startedAt: '2026-12-01T05:00:01.000Z', status: 'ok' }],
  files: [{ path: 'src/a.ts', status: 'modified', additions: 3, deletions: 1 }],
  tests: [{ command: 'npm test', status: 'pass', passed: 5, failed: 0 }],
  cost: { tokensIn: 100, tokensOut: 50, costUsd: 0.01, source: 'usage' },
};

describe('validateSession', () => {
  it('accepts a valid session', () => {
    expect(validateSession(validSession).id).toBe('s1');
  });
  it('rejects missing prompt', () => {
    expect(() => validateSession({ ...validSession, prompt: '' })).toThrow(ValidationError);
  });
  it('rejects bad status enum', () => {
    const bad = { ...validSession, toolCalls: [{ id: 't', name: 'x', startedAt: validSession.startedAt, status: 'weird' }] };
    expect(() => validateSession(bad)).toThrow(ValidationError);
  });
  it('rejects bad cost source', () => {
    const bad = { ...validSession, cost: { source: 'magic' } };
    expect(() => validateSession(bad)).toThrow(ValidationError);
  });
});

describe('createSession / createReceipt', () => {
  it('creates a session with defaults', () => {
    const s = createSession({ prompt: 'hi' });
    expect(s.toolCalls).toEqual([]);
    expect(s.cost.source).toBe('unknown');
    expect(s.id).toBeTruthy();
  });
  it('creates a receipt', () => {
    const r = createReceipt(validateSession(validSession));
    expect(r.version).toBe(1);
    expect(r.session.id).toBe('s1');
  });
  it('validates receipt', () => {
    const r = createReceipt(validateSession(validSession));
    expect(validateReceipt(r).version).toBe(1);
  });
});

describe('schema', () => {
  it('exposes a JSON schema', () => {
    expect(RECEIPT_SCHEMA.type).toBe('object');
    expect(RECEIPT_SCHEMA.required).toContain('prompt');
  });
});
