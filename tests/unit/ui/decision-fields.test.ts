// @vitest-environment jsdom
// The decision of a value ("who settled it"), folded by default. Nothing is filled in for the person: a button does it on
// request. Four empty boxes mean no decision; the server's complaint about a missing part shows under that box.
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { DecisionDefaults, DecisionFields } from '@/components/features/rules-edit/fields/decision-fields';
import { FieldContext } from '@/components/features/rules-edit/fields/field-context';
import type { DecisionForm } from '@/components/features/rules-edit/profile/form-primitives';
import type { IssueView } from '@/components/features/rules-edit/review/draft-api-types';
import { renderUi } from './helpers';

const EMPTY: DecisionForm = { by: '', on: '', source: '', note: '' };
const issue = (path: string): IssueView => ({
  code: 'UNIT_SCHEMA_INVALID', severity: 'error', unit: 'product-types/x', path, sentence: { key: 'ruleIssues.zod.too_small', params: { bound: 'notEmpty', minimum: '1' } },
  location: { display: `product-types/x › ${path}`, filePointer: null, technical: `product-types/x › ${path}: Too small` },
});

function Harness({ start = EMPTY, issues = new Map<string, IssueView[]>(), changed = false }: { start?: DecisionForm; issues?: Map<string, IssueView[]>; changed?: boolean }) {
  const [value, setValue] = useState(start);
  const fields = h(DecisionFields, { template: 'price.decision', value, onChange: setValue, changedHint: changed });
  return h(FieldContext, { issues, required: new Set<string>(), children: h(DecisionDefaults, { actor: 'dang', today: '2026-12-02', children: fields }) });
}

describe('DecisionFields', () => {
  it('is folded: the summary says nobody recorded it, and the four boxes are inside', () => {
    renderUi(h(Harness));
    const details = screen.getByText('Chưa ghi ai quyết định.').closest('details')!;
    expect(details.open).toBe(false);
    expect(within(details).getByText('Quyết định')).toBeTruthy();
  });

  it('a recorded decision shows as the usual decision line in the summary', () => {
    renderUi(h(Harness, { start: { by: 'Vi', on: '2026-11-12', source: 'retail_prices.yaml', note: '' } }));
    expect(screen.queryByText('Chưa ghi ai quyết định.')).toBeNull();
    expect(screen.getByText(/Vi · 2026-11-12/)).toBeTruthy();
  });

  it('opened: four labelled boxes (the date is a date box); typing changes the value', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness));
    await user.click(screen.getByText('Quyết định'));
    await user.type(screen.getByLabelText('Người quyết'), 'Vi');
    await user.type(screen.getByLabelText('Nguồn'), 'chat');
    await user.type(screen.getByLabelText('Ghi chú'), 'ok');
    expect((screen.getByLabelText('Ngày (năm-tháng-ngày)') as HTMLInputElement).type).toBe('date');
    expect((screen.getByLabelText('Người quyết') as HTMLInputElement).value).toBe('Vi');
    expect(screen.queryByText('Chưa ghi ai quyết định.')).toBeNull();
  });

  it('"Điền: tôi, hôm nay" fills who, the day and the source on request, and leaves the note alone; nothing is filled before', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: { ...EMPTY, note: 'giữ' } }));
    await user.click(screen.getByText('Quyết định'));
    expect((screen.getByLabelText('Người quyết') as HTMLInputElement).value).toBe('');
    await user.click(screen.getByRole('button', { name: 'Điền: tôi, hôm nay' }));
    expect((screen.getByLabelText('Người quyết') as HTMLInputElement).value).toBe('dang');
    expect((screen.getByLabelText('Ngày (năm-tháng-ngày)') as HTMLInputElement).value).toBe('2026-12-02');
    expect((screen.getByLabelText('Nguồn') as HTMLInputElement).value).toBe('Edited in the app');
    expect((screen.getByLabelText('Ghi chú') as HTMLInputElement).value).toBe('giữ');
  });

  it('a complaint of the server about one part sits under that box, which is invalid and described by it; the others are not', async () => {
    const user = userEvent.setup();
    renderUi(h(Harness, { start: { ...EMPTY, by: 'Vi' }, issues: new Map([['price.decision.source', [issue('price.decision.source')]]]) }));
    await user.click(screen.getByText('Quyết định'));
    const source = screen.getByLabelText('Nguồn');
    expect(source.getAttribute('aria-invalid')).toBe('true');
    const described = source.getAttribute('aria-describedby')!;
    expect(document.getElementById(described)?.textContent).toContain('Không được để trống');
    expect(screen.getByLabelText('Người quyết').getAttribute('aria-invalid')).toBeNull();
  });

  it('opens by itself when one of its parts has an error (the message is not hidden in a folded block)', () => {
    renderUi(h(Harness, { issues: new Map([['price.decision.decided_by', [issue('price.decision.decided_by')]]]) }));
    expect(screen.getByText('Chưa ghi ai quyết định.').closest('details')!.open).toBe(true);
  });

  it('says the decision is still the previous one when the part changed and the decision did not', () => {
    renderUi(h(Harness, { start: { by: 'Vi', on: '', source: 's', note: '' }, changed: true }));
    expect(screen.getByText('Phần này đã đổi, quyết định vẫn là của lần trước.')).toBeTruthy();
  });
});
