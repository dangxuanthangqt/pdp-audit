// @vitest-environment jsdom
// W1: a launcher keeps the finished job's panel (with its result) until the user closes it, and the Sources job history
// has a "Kết quả" column with the message and the report lines.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { JobHistory } from '@/components/features/sources/job-history';
import type { JobItem } from '@/components/features/sources/load-sources';
import { mockFetch } from './fetch-mock';
import { router } from './navigation-mock';
import { renderPageUi, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));
setupVirtualViewport();

const REPORT = { message: 'Tool (Node fetch):  HTTP 200', lines: ['1) lovepop.com access (Cloudflare)', '   Tool (Node fetch):  HTTP 200'] };
const JOB_DONE = { id: 7, type: 'check-access', status: 'done', progress_current: 1, progress_total: 1, progress_message: null, error: null, result: REPORT };

describe('JobLauncher keeps the result until closed', () => {
  it('shows the check-access report after the job ends, re-enables the button, closes on demand', async () => {
    mockFetch({ 'POST /api/jobs': { body: { job: { id: 7 } } }, 'GET /api/jobs/7': { body: JOB_DONE } });
    renderPageUi(h(JobLauncher, { type: 'check-access', label: 'Kiểm tra truy cập lovepop.com' }));
    const button = screen.getByRole('button', { name: 'Kiểm tra truy cập lovepop.com' });
    await userEvent.click(button);
    await waitFor(() => expect(router.refresh).toHaveBeenCalled(), { timeout: 5000 });
    expect(document.querySelector('pre')?.textContent).toContain('1) lovepop.com access (Cloudflare)');
    expect(button).toHaveProperty('disabled', false);
    await userEvent.click(screen.getByRole('button', { name: 'Đóng kết quả lần chạy #7' }));
    expect(document.querySelector('pre')).toBeNull();
  });
});

describe('JobHistory', () => {
  const job = (over: Partial<JobItem>): JobItem => ({
    id: 3, type: 'check-access', status: 'done', progress_current: 1, progress_total: 1, progress_message: null,
    created_at: '2026-11-30T10:00:00', started_at: '2026-11-30T10:00:01', finished_at: '2026-11-30T10:00:03', error: null, result: null, ...over,
  });

  it('has a "Kết quả" column with the message and the report lines in a details block', () => {
    renderPageUi(h(JobHistory, { jobs: [job({ result: REPORT }), job({ id: 2, type: 'scan', result: { message: '3 products scanned' } }), job({ id: 1, status: 'failed', error: 'boom' })] }));
    expect(screen.getByRole('columnheader', { name: 'Kết quả' })).toBeTruthy();
    expect(screen.getAllByText((_, el) => el?.tagName === 'P' && el.textContent === REPORT.message)).toHaveLength(1);
    expect(document.querySelector('details pre')?.textContent).toBe('1) lovepop.com access (Cloudflare)\n   Tool (Node fetch):  HTTP 200');
    expect(screen.getByText('3 products scanned')).toBeTruthy();
  });

  it('shows a stopped scan\'s JSON detail as "handle · Xong N", not as raw JSON; a plain message stays as text', () => {
    const detail = JSON.stringify({ v: 1, handle: 'woodland-pack', sku: 'VB2', source: 'network', outcome: 'ok', done: 1240, errors: 2, flash_sale: 5, not_in_odoo: 1 });
    renderPageUi(h(JobHistory, { jobs: [
      job({ id: 5, type: 'scan', status: 'failed', progress_message: detail, error: 'stopped' }),
      job({ id: 4, type: 'season', progress_message: 'Collection list 2/5: xmas' }),
    ] }));
    expect(screen.getByText('woodland-pack · Xong 1,240')).toBeTruthy();
    expect(screen.getByText('Collection list 2/5: xmas')).toBeTruthy();
    expect(document.body.textContent).not.toContain('"v":1');
  });

  it('names the rule impact job by its label, not by its type', () => {
    renderPageUi(h(JobHistory, { jobs: [job({ type: 'rules-impact', result: { outcome: 'done' } })] }));
    expect(screen.getByText('Xem trước tác động quy tắc')).toBeTruthy();
    expect(screen.queryByText('rules-impact')).toBeNull();
  });
});
