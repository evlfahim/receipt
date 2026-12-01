import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '../src/core/markdown.js';
import { createSession } from '../src/core/model.js';

const session = createSession({
  id: 'test-1',
  prompt: 'Fix the bug',
  summary: 'Fixed it',
  tags: ['bugfix'],
  cost: { tokensIn: 100, tokensOut: 50, costUsd: 0.01, source: 'manual' },
});
session.files = [{ path: 'src/a.ts', status: 'modified', additions: 3, deletions: 1 }];
session.tests = [{ command: 'npm test', status: 'pass', passed: 5, durationMs: 1200 }];
session.toolCalls = [{ id: 't1', name: 'read', startedAt: new Date().toISOString(), status: 'ok' }];

describe('renderMarkdown', () => {
  it('renders a full receipt', () => {
    const md = renderMarkdown(session);
    expect(md).toContain('# Receipt — test-1');
    expect(md).toContain('Fix the bug');
    expect(md).toContain('Fixed it');
    expect(md).toContain('bugfix');
    expect(md).toContain('src/a.ts');
    expect(md).toContain('npm test');
    expect(md).toContain('read');
    expect(md).toContain('$0.0100');
  });
  it('handles empty sections', () => {
    const md = renderMarkdown(createSession({ prompt: 'x' }));
    expect(md).toContain('No tool calls');
    expect(md).toContain('No files changed');
    expect(md).toContain('No test run');
  });
});
