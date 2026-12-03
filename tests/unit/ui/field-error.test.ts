// @vitest-environment jsdom
// An issue under its field: the sentence in the app's language, the technical line folded with a copy button, an error
// is marked for the focus jump, a warning is not. Real field shell, real catalog.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { FieldContext, RowScope } from '@/components/features/rules-edit/fields/field-context';
import { FieldError } from '@/components/features/rules-edit/fields/field-error';
import { TextField } from '@/components/features/rules-edit/fields/text-field';
import type { IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { renderUi } from './helpers';

const issue = (severity: IssueView['severity'], key = 'ruleIssues.zod.required'): IssueView => ({
  code: 'UNIT_SCHEMA_INVALID', severity, unit: 'product-types/lovepop-card', path: 'price.prices.license', sentence: { key, params: {} },
  location: { display: 'product-types/lovepop-card › price.prices.license', filePointer: null, technical: 'product-types/lovepop-card › price.prices.license: Invalid input' },
});

describe('FieldError', () => {
  it('shows the sentence, folds the technical line, and copies it', async () => {
    const user = userEvent.setup();
    renderUi(h(FieldError, { id: 'e', issues: [issue('error')] }));
    expect(screen.getByText('Thiếu trường bắt buộc này.')).toBeTruthy();
    const details = screen.getByText('Dòng kỹ thuật').closest('details')!;
    expect(details.open).toBe(false);
    await user.click(screen.getByText('Dòng kỹ thuật'));
    expect(within(details).getByText(/price\.prices\.license: Invalid input/).getAttribute('lang')).toBe('en');
    await user.click(screen.getByRole('button', { name: /Sao chép/ }));
    expect(await navigator.clipboard.readText()).toBe('product-types/lovepop-card › price.prices.license: Invalid input'); // user-event's clipboard
  });

  it('nothing for no issue; an anchor error can take the focus, a warning cannot', () => {
    const none = renderUi(h(FieldError, { id: 'e', issues: [] }));
    expect(none.container.querySelector('ul')).toBeNull();
    none.unmount();
    const error = renderUi(h(FieldError, { id: 'e', anchor: true, issues: [issue('error')] }));
    expect(error.container.querySelector('[data-error-anchor]')).toBeTruthy();
    error.unmount();
    const warning = renderUi(h(FieldError, { id: 'e', anchor: true, issues: [issue('warning')] }));
    expect(warning.container.querySelector('[data-error-anchor]')).toBeNull();
  });
});

describe('a field with an issue', () => {
  const show = (issues: Map<string, IssueView[]>, template = 'group', rid: string | null = null) => {
    const field = h(TextField, { template, label: 'Nhóm', value: '', onChange: () => {} });
    return renderUi(h(FieldContext, { issues, required: new Set(['group']), children: rid ? h(RowScope, { rid, children: field }) : field }));
  };

  it('has a real label with "(bắt buộc)" from the schema, is invalid and described by the sentence for an error', () => {
    show(new Map([['group', [issue('error')]]]));
    const input = screen.getByLabelText(/^Nhóm/);
    expect(screen.getByText('(bắt buộc)')).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby')!.split(' ').at(-1)!)?.textContent).toContain('Thiếu trường bắt buộc này.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a warning is shown but does not make the field invalid', () => {
    show(new Map([['group', [issue('warning')]]]));
    expect(screen.getByText('Thiếu trường bắt buộc này.')).toBeTruthy();
    expect(screen.getByLabelText(/^Nhóm/).getAttribute('aria-invalid')).toBeNull();
  });

  it('inside a row it reads the issues of its own row only', () => {
    show(new Map([['price.packs[].name#r2', [issue('error')]]]), 'price.packs[].name', 'r1');
    expect(screen.queryByText('Thiếu trường bắt buộc này.')).toBeNull();
    show(new Map([['price.packs[].name#r2', [issue('error')]]]), 'price.packs[].name', 'r2');
    expect(screen.getByText('Thiếu trường bắt buộc này.')).toBeTruthy();
  });

  it('rule data is English text with no spell check', () => {
    show(new Map());
    const input = screen.getByLabelText(/^Nhóm/);
    expect(input.getAttribute('lang')).toBe('en');
    expect(input.getAttribute('spellcheck')).toBe('false');
  });
});
