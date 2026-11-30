// GET /api/rules attaches a rule loader error to its file whatever path separator the loader used (W8): on Windows
// RuleFileError.file is "rules\\retail_prices.yaml", the route's list uses "rules/retail_prices.yaml".
import { describe, expect, it, vi } from 'vitest';
import { RuleFileError } from '@/lib/rules/load-rule-file';

vi.mock('@/lib/rules/load-all-rules', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rules/load-all-rules')>()),
  loadAllRules: () => ({ ok: false, errors: [new RuleFileError('rules\\retail_prices.yaml', ['configurations.x.prices: Invalid input'])] }),
}));

const { GET } = await import('@/app/api/rules/route');
const { ruleStatus } = await import('@/lib/views/data-status');

describe('rule error keys are normalised to "/"', () => {
  it('the rules route shows the error on rules/retail_prices.yaml', async () => {
    const res = await GET(new Request('http://127.0.0.1:3000/api/rules'), { params: Promise.resolve({}) });
    const body = (await res.json()) as { rules: { file: string; error?: string }[] };
    expect(body.rules.find((r) => r.file === 'rules/retail_prices.yaml')?.error).toBe('rules\\retail_prices.yaml: configurations.x.prices: Invalid input');
  });

  it('the data status panel does the same', () => {
    const r = ruleStatus({ ok: false, errors: [new RuleFileError('rules\\retail_prices.yaml', ['bad'])] });
    expect(r.filter((x) => x.name === 'retail_prices.yaml')).toEqual([expect.objectContaining({ error: 'rules\\retail_prices.yaml: bad' })]);
  });
});
