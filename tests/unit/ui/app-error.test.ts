// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import AppError from '@/app/error';
import { parseRuleYaml, RuleFileError, validateRuleData } from '@/lib/rules/load-rule-file';
import { loadAllRules, ruleErrorLines } from '@/lib/rules/load-all-rules';
import { RetailPricesFile } from '@/lib/rules/schemas-price';
import { brokenProfileSource } from '../../fixtures/rules-standard/broken-unit';
import { renderUi, seriousViolations } from './helpers';

const RULE_ERROR_TITLE = 'Quy tắc đang có lỗi, quét và kiểm tra tạm dừng';

describe('app/error.tsx', () => {
  it('shows a rule-file error in Vietnamese with the English detail and no stack', () => {
    const file = 'tests/unit/rules/bad-rules/retail_prices.yaml'; // a misspelt key, read like a rule file (never on disk)
    let error!: Error;
    try {
      validateRuleData(parseRuleYaml('configurations:\n  Lovepop Card:\n    prices: { non_lisence: 13 }\n', file), RetailPricesFile, file);
    } catch (e) {
      error = e as Error;
    }
    expect(error).toBeInstanceOf(RuleFileError);
    const reset = vi.fn();
    const { container } = renderUi(h(AppError, { error, reset }));
    expect(screen.getByRole('heading', { name: RULE_ERROR_TITLE })).toBeTruthy();
    const detail = screen.getByLabelText('Chi tiết lỗi');
    expect(detail.getAttribute('lang')).toBe('en');
    expect(detail.textContent).toBe(
      'tests/unit/rules/bad-rules/retail_prices.yaml: configurations["Lovepop Card"].prices: Unrecognized key: "non_lisence"',
    );
    expect(container.textContent).not.toMatch(/\bat\s+\S+\s+\(|node_modules|\.tsx?:\d+/); // no stack frames
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it('agrees with loadAllRules on the text it shows', () => {
    const res = loadAllRules({ source: brokenProfileSource() });
    if (res.ok) throw new Error('expected errors');
    renderUi(h(AppError, { error: new Error(ruleErrorLines(res.errors).join('\n')), reset: () => undefined }));
    expect(screen.getByLabelText('Chi tiết lỗi').textContent).toContain('product-types/lovepop-card › price.prices.non_license');
    // Rules live in the database now: a `<unit> › <path>: <message>` line is a rule error, not a generic crash.
    expect(screen.getByRole('heading', { name: RULE_ERROR_TITLE })).toBeTruthy();
  });

  it('treats a whole-unit rule line (no path) as a rule error', () => {
    renderUi(h(AppError, { error: new Error('rules: Rule tables are empty'), reset: () => undefined }));
    expect(screen.getByRole('heading', { name: RULE_ERROR_TITLE })).toBeTruthy();
  });

  it('does not treat a generic message containing › mid-line as a rule error', () => {
    renderUi(h(AppError, { error: new Error('Failed to render Tổng quan › Collections: fetch failed'), reset: () => undefined }));
    expect(screen.getByRole('heading', { name: 'Có lỗi khi hiển thị trang' })).toBeTruthy();
  });

  it('shows a generic message with the digest for any other error, still no stack', () => {
    const error = Object.assign(new Error('An error occurred in the Server Components render.'), { digest: '1234567890', stack: 'Error\n    at secret (/srv/app.ts:1:1)' });
    const { container } = renderUi(h(AppError, { error, reset: () => undefined }));
    expect(screen.getByRole('heading', { name: 'Có lỗi khi hiển thị trang' })).toBeTruthy();
    expect(screen.getByText('1234567890')).toBeTruthy();
    expect(container.textContent).not.toContain('/srv/app.ts');
  });

  it('has no serious axe violations', async () => {
    const { container } = renderUi(h(AppError, { error: new Error('rules/x.yaml: a.b: Invalid input'), reset: () => undefined }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
