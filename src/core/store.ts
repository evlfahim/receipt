import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createSession, validateSession, type Session } from './model.js';

export const DEFAULT_STORE_DIR = '.receipt';
export const SESSIONS_FILE = 'sessions.jsonl';

export function storePath(cwd = process.cwd()): string {
  return join(cwd, DEFAULT_STORE_DIR, SESSIONS_FILE);
}

export function ensureStore(cwd = process.cwd()): string {
  const p = storePath(cwd);
  mkdirSync(dirname(p), { recursive: true });
  if (!existsSync(p)) appendFileSync(p, '');
  return p;
}

export function appendSession(session: Session, cwd = process.cwd()): Session {
  const valid = validateSession(session);
  const p = ensureStore(cwd);
  appendFileSync(p, JSON.stringify(valid) + '\n', 'utf8');
  return valid;
}

export function readSessions(cwd = process.cwd()): Session[] {
  const p = storePath(cwd);
  if (!existsSync(p)) return [];
  const out: Session[] = [];
  const lines = readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
  for (const [i, line] of lines.entries()) {
    try {
      out.push(validateSession(JSON.parse(line)));
    } catch (e) {
      throw new Error(`Invalid session at ${p}:${i + 1}: ${(e as Error).message}`);
    }
  }
  return out;
}

export function recordSession(input: {
  prompt: string;
  cwd?: string;
  id?: string;
  startedAt?: string;
  endedAt?: string;
  summary?: string;
  tags?: string[];
  cost?: Session['cost'];
}): Session {
  const session = createSession({
    id: input.id,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    prompt: input.prompt,
    summary: input.summary,
    tags: input.tags,
    cost: input.cost,
  });
  return appendSession(session, input.cwd);
}

export function updateSession(id: string, patch: Partial<Session>, cwd = process.cwd()): Session | null {
  const p = storePath(cwd);
  if (!existsSync(p)) return null;
  const lines = readFileSync(p, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const s = JSON.parse(lines[i]) as Session;
      if (s.id === id) {
        const updated = validateSession({ ...s, ...patch });
        lines[i] = JSON.stringify(updated);
        writeFileSync(p, lines.join('\n') + '\n', 'utf8');
        return updated;
      }
    } catch { /* ignore */ }
  }
  return null;
}
