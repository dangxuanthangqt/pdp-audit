// @vitest-environment jsdom
// A finished job's result is visible (W1): the snapshot carries `result`, JobProgress shows its message and report
// lines (check-access) plus what a message alone hides (re-opened products, unread PDP pages, skipped items, warnings),
// and keeps the finished panel until the user closes it.
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { JobProgress } from '@/components/jobs/job-progress';
import { jobResultView } from '@/lib/ui/job-result';
import { jobSnapshotSchema, type JobSnapshot } from '@/lib/ui/job-snapshot';
import { renderUi } from './helpers';

const done = (result: unknown): JobSnapshot => ({ id: 9, status: 'done', progress_current: 1, progress_total: 1, progress_message: null, error: null, result });

describe('jobResultView', () => {
  it('message and the report lines of check-access', () => {
    expect(jobResultView({ message: 'HTTP 200', lines: ['=====', '1) lovepop.com access', '   Tool: HTTP 200'] })).toEqual({
      message: 'HTTP 200', lines: ['=====', '1) lovepop.com access', '   Tool: HTTP 200'],
    });
  });

  it('lists what the message only counts: re-opened products, unread PDP pages, skipped items, warnings, errors', () => {
    const v = jobResultView({
      message: '3 products scanned, 2 checked, 0 done (not re-checked), 1 re-opened because they changed',
      summary: { htmlErrors: ['penguin: HTTP 500'], gridError: 'Constructor: HTTP 503' },
      check: { reopened: [['LP16001', ['title: A → B', 'price: $5 → $6']]] },
      skipped: ['item 3: no handle'], warnings: ['Product without SKU skipped'], errors: ['xmas: HTTP 404'],
    });
    expect(v.lines).toEqual([
      'Re-opened because the content changed (1):', '  LP16001: title: A → B; price: $5 → $6',
      'PDP pages that could not be read (1):', '  penguin: HTTP 500',
      'Live grid: Constructor: HTTP 503',
      'Skipped, unexpected shape (1):', '  item 3: no handle',
      'Warnings (1):', '  Product without SKU skipped',
      'Could not be read (1):', '  xmas: HTTP 404',
    ]);
  });

  it('caps long lists and ignores shapes it does not know', () => {
    const v = jobResultView({ skipped: Array.from({ length: 25 }, (_, i) => `s${i}`) });
    expect(v.lines.at(-1)).toBe('  … 5 more');
    expect(v.lines).toHaveLength(22);
    expect(jobResultView(null)).toEqual({ message: null, lines: [] });
    expect(jobResultView({ message: 42, lines: 'x', check: { reopened: 'nope' }, summary: [] })).toEqual({ message: null, lines: [] });
  });

  it('odoo-load: one Vietnamese line per new Odoo value, then how many more the job saw', () => {
    const v = jobResultView({
      message: 'Odoo export loaded',
      unknownValues: [{ field: 'license_name', value: 'Bluey', products: 12 }, { field: 'recipient', value: 'For Grandpa', products: 1 }],
      unknownValuesTotal: 5,
    });
    expect(v.lines).toEqual([
      'Giá trị Odoo mới (5):',
      "  Odoo có giá trị license_name mới: 'Bluey' (12 sản phẩm)",
      "  Odoo có giá trị recipient mới: 'For Grandpa' (1 sản phẩm)",
      '  … và 3 giá trị khác',
    ]);
  });

  it('odoo-load: at most 50 value lines; no "more" line when the job listed them all; an older result adds nothing', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ field: 'category', value: `c${i}`, products: 1 }));
    const capped = jobResultView({ unknownValues: many, unknownValuesTotal: 60 }).lines;
    expect(capped.filter((l) => l.startsWith('  Odoo có giá trị'))).toHaveLength(50);
    expect(capped.at(-1)).toBe('  … và 10 giá trị khác');
    const all = jobResultView({ unknownValues: [{ field: 'occasion', value: 'Diwali', products: 3 }], unknownValuesTotal: 1 }).lines;
    expect(all).toEqual(['Giá trị Odoo mới (1):', "  Odoo có giá trị occasion mới: 'Diwali' (3 sản phẩm)"]);
    expect(jobResultView({ message: 'Odoo export loaded', unknownValues: [], unknownValuesTotal: 0 }).lines).toEqual([]);
    expect(jobResultView({ message: 'Odoo export loaded' }).lines).toEqual([]);
    expect(jobResultView({ unknownValues: 'nope', unknownValuesTotal: 'x' }).lines).toEqual([]);
  });
});

describe('the snapshot carries the result', () => {
  it('keeps `result` from the API body and accepts a body without it', () => {
    const body = { id: 9, type: 'check-access', status: 'done', progress_current: 1, progress_total: 1, progress_message: null, error: null, result: { message: 'HTTP 200' } };
    expect(jobSnapshotSchema.parse(body).result).toEqual({ message: 'HTTP 200' });
    expect(jobSnapshotSchema.parse({ ...body, result: undefined }).result).toBeUndefined();
  });
});

describe('JobProgress when the job is done', () => {
  it('shows the result message and the report lines, and offers to close the panel', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const onDismiss = vi.fn();
      const fetchJob = vi.fn().mockResolvedValue(done({ message: 'HTTP 200', lines: ['1) lovepop.com access', '   Tool: HTTP 200'] }));
      renderUi(h(JobProgress, { jobId: 9, fetchJob, onDismiss }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText('HTTP 200', { selector: 'p' })).toBeTruthy();
      expect(document.querySelector('pre')?.textContent).toBe('1) lovepop.com access\n   Tool: HTTP 200');
      await userEvent.click(screen.getByRole('button', { name: 'Đóng kết quả lần chạy #9' }));
      expect(onDismiss).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('JobResultBlock folded in the job history', () => {
  it('uses the chevron disclosure and tags only the English report lines as lang="en"', async () => {
    const { JobResultBlock } = await import('@/components/jobs/job-result-block');
    renderUi(
      h(JobResultBlock, {
        collapsed: true,
        result: { message: 'Odoo export loaded', warnings: ['row 3: no SKU'], unknownValues: [{ field: 'occasion', value: 'Diwali', products: 3 }], unknownValuesTotal: 1 },
      }),
    );
    const summary = document.querySelector('details > summary');
    expect(summary?.querySelector('svg')).not.toBeNull();
    expect(summary?.textContent).toContain('Chi tiết');
    const pre = document.querySelector('pre')!;
    expect(pre.getAttribute('lang')).toBeNull();
    expect(pre.querySelector('[lang="en"]')?.textContent).toContain('row 3: no SKU');
    const vietnamese = [...pre.querySelectorAll('span')].find((s) => s.textContent?.includes('Giá trị Odoo mới'));
    expect(vietnamese?.closest('[lang="en"]')).toBeNull();
    expect(pre.textContent).toBe(`Warnings (1):\n  row 3: no SKU\n${vietnamese?.textContent}`);
  });
});
