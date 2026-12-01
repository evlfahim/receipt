import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderHtml } from '../src/core/render.js';
import { validateReceipt } from '../src/core/model.js';

const FIXTURE = fileURLToPath(new URL('./fixtures/sample-session.json', import.meta.url));
const GOLDEN = fileURLToPath(new URL('./fixtures/sample-session.golden.html', import.meta.url));

describe('golden HTML output', () => {
  beforeAll(() => {
    process.env.TZ = 'UTC';
  });

  it('renders the sample fixture to the golden file', () => {
    const receipt = validateReceipt(JSON.parse(readFileSync(FIXTURE, 'utf8')));
    const html = renderHtml(receipt);
    if (process.env.UPDATE_GOLDEN === '1') {
      writeFileSync(GOLDEN, html);
    }
    expect(existsSync(GOLDEN)).toBe(true);
    expect(html).toBe(readFileSync(GOLDEN, 'utf8'));
  });
});
