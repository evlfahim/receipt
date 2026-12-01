import { describe, it, expect } from 'vitest';
import { renderHtml, escapeHtml } from '../src/core/render.js';
import { createSession, createReceipt } from '../src/core/model.js';

describe('escapeHtml', () => {
  it('escapes markup', () => {
    expect(escapeHtml('<a href="x">&\'')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  });
});

describe('renderHtml', () => {
  it('renders a full receipt page', () => {
    const s = createSession({
      id: 'test-1',
      prompt: 'Fix the bug',
      summary: 'Fixed it',
      tags: ['bugfix'],
      toolCalls: [{ id: 't1', name: 'read_file', startedAt: '2026-12-01T00:00:00Z', status: 'ok', durationMs: 120 }],
      files: [{ path: 'src/a.ts', status: 'modified', additions: 3, deletions: 1 }],
      tests: [{ command: 'npm test', status: 'pass', passed: 5, failed: 0, durationMs: 900 }],
      cost: { source: 'manual', costUsd: 0.0123, tokensIn: 100, tokensOut: 50 },
    });
    const html = renderHtml(createReceipt(s));
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Fix the bug');
    expect(html).toContain('read_file');
    expect(html).toContain('src/a.ts');
    expect(html).toContain('npm test');
    expect(html).toContain('$0.0123');
    expect(html).toContain('bugfix');
    expect(html).toContain('test-1');
  });

  it('renders empty sections gracefully', () => {
    const s = createSession({ id: 'empty', prompt: 'hi' });
    const html = renderHtml(s);
    expect(html).toContain('No tool calls recorded');
    expect(html).toContain('No files changed');
    expect(html).toContain('No test run recorded');
  });

  it('escapes prompt HTML', () => {
    const s = createSession({ id: 'x', prompt: '<script>alert(1)</script>' });
    const html = renderHtml(s);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
