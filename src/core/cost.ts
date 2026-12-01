// Cost/token capture: read token usage from a usage file or manual entry.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CostInfo, Session } from './model.js';

export const USAGE_FILE = 'usage.json';

export interface UsageFile {
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  currency?: string;
}

export interface CostCaptureOptions {
  cwd?: string;
  usageFile?: string; // path to a usage JSON file; default <cwd>/.receipt/usage.json
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  currency?: string;
  // optional per-token pricing (USD per 1M tokens) to estimate cost when not provided
  rateInPerMTok?: number;
  rateOutPerMTok?: number;
}

export function usageFilePath(cwd = process.cwd()): string {
  return join(cwd, '.receipt', USAGE_FILE);
}

export function readUsageFile(path: string): UsageFile {
  if (!existsSync(path)) return {};
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`Usage file ${path} must contain a JSON object`);
  }
  const out: UsageFile = {};
  for (const k of ['tokensIn', 'tokensOut', 'costUsd'] as const) {
    const v = (raw as Record<string, unknown>)[k];
    if (v !== undefined) {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) throw new Error(`Usage file ${path}: ${k} must be a non-negative number`);
      out[k] = n;
    }
  }
  const cur = (raw as Record<string, unknown>).currency;
  if (cur !== undefined) {
    if (typeof cur !== 'string' || cur.length !== 3) throw new Error(`Usage file ${path}: currency must be a 3-letter code`);
    out.currency = cur.toUpperCase();
  }
  return out;
}

export function captureCost(opts: CostCaptureOptions = {}): CostInfo {
  const cwd = opts.cwd ?? process.cwd();
  const filePath = opts.usageFile ?? usageFilePath(cwd);
  const fromFile = readUsageFile(filePath);
  const tokensIn = opts.tokensIn ?? fromFile.tokensIn;
  const tokensOut = opts.tokensOut ?? fromFile.tokensOut;
  let costUsd = opts.costUsd ?? fromFile.costUsd;
  const currency = opts.currency ?? fromFile.currency ?? 'USD';

  // estimate cost from token counts when not explicitly provided
  if (costUsd === undefined && (tokensIn !== undefined || tokensOut !== undefined)) {
    const rateIn = opts.rateInPerMTok ?? 0;
    const rateOut = opts.rateOutPerMTok ?? 0;
    if (rateIn > 0 || rateOut > 0) {
      costUsd = ((tokensIn ?? 0) * rateIn + (tokensOut ?? 0) * rateOut) / 1_000_000;
    }
  }

  const hasUsage = tokensIn !== undefined || tokensOut !== undefined;
  const hasManual = opts.costUsd !== undefined || fromFile.costUsd !== undefined;
  let source: CostInfo['source'] = 'unknown';
  if (hasUsage) source = 'usage';
  else if (hasManual) source = 'manual';

  const cost: CostInfo = { source, currency };
  if (tokensIn !== undefined) cost.tokensIn = tokensIn;
  if (tokensOut !== undefined) cost.tokensOut = tokensOut;
  if (costUsd !== undefined) cost.costUsd = costUsd;
  return cost;
}

export interface CostTotals {
  sessions: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  currency: string;
}

export function totalCost(sessions: Session[]): CostTotals {
  const totals: CostTotals = { sessions: sessions.length, tokensIn: 0, tokensOut: 0, costUsd: 0, currency: 'USD' };
  for (const s of sessions) {
    totals.tokensIn += s.cost.tokensIn ?? 0;
    totals.tokensOut += s.cost.tokensOut ?? 0;
    totals.costUsd += s.cost.costUsd ?? 0;
    if (s.cost.currency) totals.currency = s.cost.currency;
  }
  return totals;
}
