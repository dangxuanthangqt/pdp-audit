// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTranslator } from 'next-intl';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiSend, createJob, jobIdFrom, saveReview } from '@/components/features/shared/api-client';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { OdooUploadForm, MAX_UPLOAD_BYTES, uploadProblem } from '@/components/features/sources/odoo-upload-form';
import { ScanJobForm } from '@/components/features/sources/scan-job-form';
import messages from '@/messages/vi/index.ts';
import { mockFetch } from './fetch-mock';
import { router } from './navigation-mock';
import { renderPageUi, seriousViolations, setupVirtualViewport } from './render-helpers';

vi.mock('next/navigation', async (orig) => (await import('./navigation-mock')).navigationMock(await orig<object>()));

setupVirtualViewport();

const JOB_DONE = { id: 7, status: 'done', progress_current: 3, progress_total: 3, progress_message: null, error: null };
const JOB_RUNNING = { id: 7, status: 'running', progress_current: 1, progress_total: 3, progress_message: 'đang đọc', error: null };

describe('api-client', () => {
  it('rejects with the message the API sent, the status and the body', async () => {
    mockFetch({ 'POST /api/reviews': { status: 400, body: { error: 'Unknown check item: nope' } } });
    const error = await saveReview({ key: 'k', handle: 'h', item: 'nope' }, { review_status: 'OK' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Unknown check item: nope');
    expect((error as ApiError).status).toBe(400);
  });

  it('accepts FastAPI-style `detail` and falls back to the status when the body says nothing', async () => {
    mockFetch({ 'POST /a': { status: 422, body: { detail: 'bad input' } }, 'POST /b': { status: 502, body: [] } });
    await expect(apiSend('/a', {})).rejects.toThrow('bad input');
    await expect(apiSend('/b', {})).rejects.toThrow('Máy chủ trả về lỗi 502');
  });

  it('turns a network failure into a message the user can act on', async () => {
    mockFetch({ 'POST /a': new TypeError('fetch failed') });
    await expect(apiSend('/a', {})).rejects.toThrow(/Không kết nối được tới máy chủ/);
  });

  it('reads the job id from every shape the API may use', () => {
    expect(jobIdFrom({ id: 3 })).toBe(3);
    expect(jobIdFrom({ job: { id: 4 } })).toBe(4);
    expect(jobIdFrom({ job_id: 5 })).toBe(5);
    expect(jobIdFrom({ id: '3' })).toBeNull();
    expect(jobIdFrom(null)).toBeNull();
  });

  it('createJob follows a 409 to the job already running, and rejects other errors', async () => {
    const api = mockFetch({ 'POST /api/jobs': () => ({ status: 409, body: { id: 12, error: 'already running' } }) });
    expect(await createJob('catalog', {})).toEqual({ id: 12, existing: true });
    expect(api.calls[0]!.body).toEqual({ type: 'catalog', payload: {} });
    mockFetch({ 'POST /api/jobs': { status: 400, body: { error: 'Invalid collection handle' } } });
    await expect(createJob('scan', { handle: 'a/b' })).rejects.toThrow('Invalid collection handle');
    mockFetch({ 'POST /api/jobs': { body: { ok: true } } });
    await expect(createJob('scan', { handle: 'x' })).rejects.toThrow('Máy chủ không trả về mã lần chạy.');
  });
});

describe('JobLauncher', () => {
  it('queues the job, shows its progress, and refreshes the page when it ends', async () => {
    const polls = [JOB_RUNNING, JOB_DONE];
    const api = mockFetch({ 'POST /api/jobs': { body: { id: 7 } }, 'GET /api/jobs/7': () => ({ body: polls.shift() ?? JOB_DONE }) });
    renderPageUi(h(JobLauncher, { type: 'scan', payload: { handle: 'holiday-card-packs', offline: true }, label: 'Kiểm tra collection' }));
    const button = screen.getByRole('button', { name: 'Kiểm tra collection' });
    await userEvent.click(button);
    expect(api.callsTo('POST', '/api/jobs')[0]!.body).toEqual({ type: 'scan', payload: { handle: 'holiday-card-packs', offline: true } });
    expect(await screen.findByText(/Đã xếp lần chạy #7/)).toBeTruthy();
    expect(button).toHaveProperty('disabled', true); // no second job while this one runs
    await waitFor(() => expect(router.refresh).toHaveBeenCalled(), { timeout: 5000 });
    await waitFor(() => expect(button).toHaveProperty('disabled', false));
  });

  it('reports an API error in a toast and stays usable', async () => {
    mockFetch({ 'POST /api/jobs': { status: 500, body: { error: 'queue is full' } } });
    renderPageUi(h(JobLauncher, { type: 'catalog', label: 'Làm mới catalog' }));
    await userEvent.click(screen.getByRole('button', { name: 'Làm mới catalog' }));
    expect(await screen.findByText('queue is full')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Làm mới catalog' })).toHaveProperty('disabled', false);
  });

  it('is off, with the reason shown, while the rules are invalid', () => {
    renderPageUi(h(JobLauncher, { type: 'scan', label: 'Kiểm tra', disabledReason: 'file luật sai' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toHaveProperty('disabled', true);
    expect(screen.getByText('file luật sai')).toBeTruthy();
  });
});

describe('Odoo upload form', () => {
  const file = (name: string, size = 10) => new File([new Uint8Array(size)], name, { type: 'application/octet-stream' });
  const tProblem = createTranslator({ locale: 'vi', messages, namespace: 'sources.upload.problem' });
  /** The Vietnamese text the form shows for uploadProblem's answer (null when the file is fine). */
  const problemText = (f: { name: string; size: number }) => {
    const problem = uploadProblem(f);
    return problem ? tProblem(problem.code, problem.values) : null;
  };

  it('validates the file name and size before sending', () => {
    expect(problemText({ name: 'odoo.xlsx', size: 10 })).toBeNull();
    expect(problemText({ name: 'ODOO.XLSX', size: 10 })).toBeNull();
    expect(problemText({ name: 'odoo.csv', size: 10 })).toMatch(/\.xlsx/);
    expect(problemText({ name: 'odoo.xlsx', size: 0 })).toBe('File rỗng.');
    expect(problemText({ name: 'odoo.xlsx', size: MAX_UPLOAD_BYTES + 1 })).toMatch(/50 MB/);
  });

  it('refuses a non-.xlsx file with a message and does not call the API', async () => {
    const api = mockFetch();
    renderPageUi(h(OdooUploadForm));
    await userEvent.upload(document.getElementById('odoo-file') as HTMLInputElement, file('odoo.csv'), { applyAccept: false });
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('.xlsx'));
    expect(screen.getByRole('button', { name: 'Tải lên và kiểm tra' })).toHaveProperty('disabled', true);
    expect(api.calls).toHaveLength(0);
  });

  it('uploads the file as multipart, then follows the validation job', async () => {
    const api = mockFetch({ 'POST /api/sources/odoo/upload': { body: { job_id: 7 } }, 'GET /api/jobs/7': { body: JOB_DONE } });
    renderPageUi(h(OdooUploadForm));
    await userEvent.upload(document.getElementById('odoo-file') as HTMLInputElement, file('odoo-export.xlsx', 2048));
    expect(screen.getByText('odoo-export.xlsx')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }));
    await waitFor(() => expect(api.callsTo('POST', '/api/sources/odoo/upload')).toHaveLength(1));
    const form = api.calls[0]!.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect((form.get('file') as File).name).toBe('odoo-export.xlsx');
    await waitFor(() => expect(router.refresh).toHaveBeenCalled(), { timeout: 5000 });
  });

  it('keeps the chosen file when the upload fails so the user can retry', async () => {
    mockFetch({ 'POST /api/sources/odoo/upload': { status: 413, body: { error: 'File is too large' } } });
    renderPageUi(h(OdooUploadForm));
    await userEvent.upload(document.getElementById('odoo-file') as HTMLInputElement, file('odoo-export.xlsx'));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }));
    expect(await screen.findByText('File is too large')).toBeTruthy();
    expect(screen.getByText('odoo-export.xlsx')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tải lên và kiểm tra' })).toHaveProperty('disabled', false);
  });

  it('has no serious axe violations', async () => {
    const view = renderPageUi(h(OdooUploadForm));
    expect(await seriousViolations(view.container)).toEqual([]);
  });
});

describe('Scan form', () => {
  it('accepts a handle or a collection URL, queues a scan with the offline flag, and keeps the input on failure', async () => {
    const api = mockFetch({ 'POST /api/jobs': { status: 500, body: { error: 'no worker' } } });
    renderPageUi(h(ScanJobForm));
    const input = screen.getByRole('textbox', { name: /Kiểm tra collection/ });
    await userEvent.type(input, 'https://www.lovepop.com/collections/holiday-card-packs?page=2');
    await userEvent.click(screen.getByRole('checkbox', { name: /Offline/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(await screen.findByText('no worker')).toBeTruthy();
    expect(api.calls[0]!.body).toEqual({ type: 'scan', payload: { handle: 'holiday-card-packs', offline: true } });
    expect((input as HTMLInputElement).value).toContain('holiday-card-packs');
  });

  it('rejects an invalid handle without calling the API', async () => {
    const api = mockFetch();
    renderPageUi(h(ScanJobForm));
    await userEvent.type(screen.getByRole('textbox', { name: /Kiểm tra collection/ }), 'a/b c');
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/handle collection/);
    expect(api.calls).toHaveLength(0);
  });
});
