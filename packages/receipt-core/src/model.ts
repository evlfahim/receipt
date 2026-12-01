// Receipt data model: typed JSON schema for a session/receipt.

export interface ToolCall {
  id: string;
  name: string;
  input?: unknown;
  output?: unknown;
  startedAt: string; // ISO 8601
  endedAt?: string; // ISO 8601
  durationMs?: number;
  status: 'ok' | 'error' | 'pending';
}

export interface FileChange {
  path: string;
  status: 'added' | 'modified' | 'deleted' | 'renamed' | 'untracked';
  additions?: number;
  deletions?: number;
}

export interface TestResult {
  command: string;
  status: 'pass' | 'fail' | 'skipped' | 'unknown';
  passed?: number;
  failed?: number;
  skipped?: number;
  durationMs?: number;
  output?: string;
}

export interface CostInfo {
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  currency?: string;
  source: 'usage' | 'manual' | 'unknown';
}

export interface Session {
  id: string; // unique id (uuid or slug)
  startedAt: string; // ISO 8601
  endedAt?: string; // ISO 8601
  prompt: string;
  toolCalls: ToolCall[];
  files: FileChange[];
  tests: TestResult[];
  cost: CostInfo;
  summary?: string;
  tags?: string[];
}

export interface Receipt {
  version: 1;
  session: Session;
  generatedAt: string; // ISO 8601
}

export const RECEIPT_SCHEMA = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://receipt.local/schema/session.json',
  title: 'Receipt Session',
  type: 'object',
  required: ['id', 'startedAt', 'prompt', 'toolCalls', 'files', 'tests', 'cost'],
  additionalProperties: false,
  properties: {
    id: { type: 'string', minLength: 1 },
    startedAt: { type: 'string', format: 'date-time' },
    endedAt: { type: 'string', format: 'date-time' },
    prompt: { type: 'string', minLength: 1 },
    toolCalls: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name', 'startedAt', 'status'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1 },
          name: { type: 'string', minLength: 1 },
          input: true,
          output: true,
          startedAt: { type: 'string', format: 'date-time' },
          endedAt: { type: 'string', format: 'date-time' },
          durationMs: { type: 'number', minimum: 0 },
          status: { enum: ['ok', 'error', 'pending'] },
        },
      },
    },
    files: {
      type: 'array',
      items: {
        type: 'object',
        required: ['path', 'status'],
        additionalProperties: false,
        properties: {
          path: { type: 'string', minLength: 1 },
          status: { enum: ['added', 'modified', 'deleted', 'renamed', 'untracked'] },
          additions: { type: 'number', minimum: 0 },
          deletions: { type: 'number', minimum: 0 },
        },
      },
    },
    tests: {
      type: 'array',
      items: {
        type: 'object',
        required: ['command', 'status'],
        additionalProperties: false,
        properties: {
          command: { type: 'string', minLength: 1 },
          status: { enum: ['pass', 'fail', 'skipped', 'unknown'] },
          passed: { type: 'number', minimum: 0 },
          failed: { type: 'number', minimum: 0 },
          skipped: { type: 'number', minimum: 0 },
          durationMs: { type: 'number', minimum: 0 },
          output: { type: 'string' },
        },
      },
    },
    cost: {
      type: 'object',
      required: ['source'],
      additionalProperties: false,
      properties: {
        tokensIn: { type: 'number', minimum: 0 },
        tokensOut: { type: 'number', minimum: 0 },
        costUsd: { type: 'number', minimum: 0 },
        currency: { type: 'string', minLength: 3, maxLength: 3 },
        source: { enum: ['usage', 'manual', 'unknown'] },
      },
    },
    summary: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
  },
} as const;

export const RECEIPT_SCHEMA_DOC = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://receipt.local/schema/receipt.json',
  title: 'Receipt',
  type: 'object',
  required: ['version', 'session', 'generatedAt'],
  additionalProperties: false,
  properties: {
    version: { const: 1 },
    generatedAt: { type: 'string', format: 'date-time' },
    session: RECEIPT_SCHEMA,
  },
} as const;

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid receipt: ${issues.join('; ')}`);
    this.name = 'ValidationError';
  }
}

function isIsoDate(s: unknown): boolean {
  return typeof s === 'string' && !Number.isNaN(Date.parse(s));
}

function checkString(v: unknown, path: string, issues: string[], minLen = 1) {
  if (typeof v !== 'string' || v.length < minLen) issues.push(`${path} must be a string (min length ${minLen})`);
}

function checkIso(v: unknown, path: string, issues: string[]) {
  if (!isIsoDate(v)) issues.push(`${path} must be an ISO 8601 date-time string`);
}

function checkNumber(v: unknown, path: string, issues: string[], min = 0) {
  if (typeof v !== 'number' || Number.isNaN(v) || v < min) issues.push(`${path} must be a number >= ${min}`);
}

export function validateSession(input: unknown): Session {
  const issues: string[] = [];
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError(['session must be an object']);
  }
  const s = input as Record<string, unknown>;
  checkString(s.id, 'id', issues);
  checkIso(s.startedAt, 'startedAt', issues);
  if (s.endedAt !== undefined) checkIso(s.endedAt, 'endedAt', issues);
  checkString(s.prompt, 'prompt', issues);

  if (!Array.isArray(s.toolCalls)) issues.push('toolCalls must be an array');
  else s.toolCalls.forEach((tc, i) => {
    const p = `toolCalls[${i}]`;
    if (typeof tc !== 'object' || tc === null) { issues.push(`${p} must be an object`); return; }
    const t = tc as Record<string, unknown>;
    checkString(t.id, `${p}.id`, issues);
    checkString(t.name, `${p}.name`, issues);
    checkIso(t.startedAt, `${p}.startedAt`, issues);
    if (t.endedAt !== undefined) checkIso(t.endedAt, `${p}.endedAt`, issues);
    if (t.durationMs !== undefined) checkNumber(t.durationMs, `${p}.durationMs`, issues);
    if (!['ok', 'error', 'pending'].includes(t.status as string)) issues.push(`${p}.status must be ok|error|pending`);
  });

  if (!Array.isArray(s.files)) issues.push('files must be an array');
  else s.files.forEach((f, i) => {
    const p = `files[${i}]`;
    if (typeof f !== 'object' || f === null) { issues.push(`${p} must be an object`); return; }
    const file = f as Record<string, unknown>;
    checkString(file.path, `${p}.path`, issues);
    if (!['added', 'modified', 'deleted', 'renamed', 'untracked'].includes(file.status as string))
      issues.push(`${p}.status must be added|modified|deleted|renamed|untracked`);
    if (file.additions !== undefined) checkNumber(file.additions, `${p}.additions`, issues);
    if (file.deletions !== undefined) checkNumber(file.deletions, `${p}.deletions`, issues);
  });

  if (!Array.isArray(s.tests)) issues.push('tests must be an array');
  else s.tests.forEach((t, i) => {
    const p = `tests[${i}]`;
    if (typeof t !== 'object' || t === null) { issues.push(`${p} must be an object`); return; }
    const test = t as Record<string, unknown>;
    checkString(test.command, `${p}.command`, issues);
    if (!['pass', 'fail', 'skipped', 'unknown'].includes(test.status as string))
      issues.push(`${p}.status must be pass|fail|skipped|unknown`);
    for (const k of ['passed', 'failed', 'skipped', 'durationMs'] as const)
      if (test[k] !== undefined) checkNumber(test[k], `${p}.${k}`, issues);
    if (test.output !== undefined && typeof test.output !== 'string') issues.push(`${p}.output must be a string`);
  });

  if (typeof s.cost !== 'object' || s.cost === null) issues.push('cost must be an object');
  else {
    const c = s.cost as Record<string, unknown>;
    if (!['usage', 'manual', 'unknown'].includes(c.source as string)) issues.push('cost.source must be usage|manual|unknown');
    if (c.tokensIn !== undefined) checkNumber(c.tokensIn, 'cost.tokensIn', issues);
    if (c.tokensOut !== undefined) checkNumber(c.tokensOut, 'cost.tokensOut', issues);
    if (c.costUsd !== undefined) checkNumber(c.costUsd, 'cost.costUsd', issues);
    if (c.currency !== undefined) checkString(c.currency, 'cost.currency', issues, 3);
  }

  if (s.summary !== undefined && typeof s.summary !== 'string') issues.push('summary must be a string');
  if (s.tags !== undefined) {
    if (!Array.isArray(s.tags) || s.tags.some((t) => typeof t !== 'string')) issues.push('tags must be an array of strings');
  }

  if (issues.length) throw new ValidationError(issues);
  return s as unknown as Session;
}

export function validateReceipt(input: unknown): Receipt {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError(['receipt must be an object']);
  }
  const r = input as Record<string, unknown>;
  const issues: string[] = [];
  if (r.version !== 1) issues.push('version must be 1');
  checkIso(r.generatedAt, 'generatedAt', issues);
  let session: Session;
  try {
    session = validateSession(r.session);
  } catch (e) {
    if (e instanceof ValidationError) issues.push(...e.issues.map((i) => `session.${i}`));
    else throw e;
    session = r.session as Session;
  }
  if (issues.length) throw new ValidationError(issues);
  return { version: 1, session, generatedAt: r.generatedAt as string };
}

export function createSession(partial: Partial<Session> & Pick<Session, 'prompt'>): Session {
  const now = new Date().toISOString();
  const session: Session = {
    id: partial.id ?? `session-${Date.now().toString(36)}`,
    startedAt: partial.startedAt ?? now,
    endedAt: partial.endedAt,
    prompt: partial.prompt,
    toolCalls: partial.toolCalls ?? [],
    files: partial.files ?? [],
    tests: partial.tests ?? [],
    cost: partial.cost ?? { source: 'unknown' },
    summary: partial.summary,
    tags: partial.tags,
  };
  return validateSession(session);
}

export function createReceipt(session: Session, generatedAt = new Date().toISOString()): Receipt {
  return validateReceipt({ version: 1, session: validateSession(session), generatedAt });
}
