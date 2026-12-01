import { readSessions } from './store.js';
import type { Session } from './model.js';

export interface HistoryEntry {
  id: string;
  startedAt: string;
  prompt: string;
  summary?: string;
  tags: string[];
  files: number;
  testsStatus: 'pass' | 'fail' | 'unknown' | 'none';
  costUsd?: number;
  tokensIn?: number;
  tokensOut?: number;
}

export function toHistoryEntry(s: Session): HistoryEntry {
  const tests = s.tests ?? [];
  let testsStatus: HistoryEntry['testsStatus'] = 'none';
  if (tests.length) {
    if (tests.some((t) => t.status === 'fail')) testsStatus = 'fail';
    else if (tests.every((t) => t.status === 'pass')) testsStatus = 'pass';
    else testsStatus = 'unknown';
  }
  return {
    id: s.id,
    startedAt: s.startedAt,
    prompt: s.prompt,
    summary: s.summary,
    tags: s.tags ?? [],
    files: (s.files ?? []).length,
    testsStatus,
    costUsd: s.cost?.costUsd,
    tokensIn: s.cost?.tokensIn,
    tokensOut: s.cost?.tokensOut,
  };
}

export function listHistory(cwd = process.cwd(), opts: { limit?: number; tag?: string; query?: string } = {}): HistoryEntry[] {
  let sessions = readSessions(cwd).slice().sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  if (opts.tag) sessions = sessions.filter((s) => (s.tags ?? []).includes(opts.tag!));
  if (opts.query) {
    const q = opts.query.toLowerCase();
    sessions = sessions.filter((s) => s.prompt.toLowerCase().includes(q) || (s.summary ?? '').toLowerCase().includes(q));
  }
  if (opts.limit !== undefined) sessions = sessions.slice(0, Math.max(0, opts.limit));
  return sessions.map(toHistoryEntry);
}

export function findSession(cwd: string, id: string): Session | null {
  const sessions = readSessions(cwd);
  return sessions.find((s) => s.id === id) ?? null;
}
