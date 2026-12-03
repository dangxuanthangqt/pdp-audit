import { describe, expect, it } from 'vitest';
import { jobsAhead, type ActiveJob } from '@/lib/ui/jobs-ahead';

const job = (over: Partial<ActiveJob>): ActiveJob => ({
  id: 1, type: 'scan', status: 'running', payload: { handle: 'a', fetchPdp: true, only: null },
  progress_current: 10, progress_total: 100, started_at: '2026-12-03T10:00:00', ...over,
});

describe('jobsAhead', () => {
  it('is empty when nothing is running or queued', () => {
    expect(jobsAhead([], 'scan', { handle: 'b' })).toEqual([]);
  });

  it('lists a running job ahead of the new one', () => {
    const running = job({});
    expect(jobsAhead([running], 'scan', { handle: 'b' })).toEqual([running]);
  });

  it('puts the running job first, then the queued ones in the order they were queued', () => {
    const q2 = job({ id: 3, status: 'queued', started_at: null, payload: { handle: 'c' } });
    const q1 = job({ id: 2, status: 'queued', started_at: null, payload: { handle: 'b' } });
    const running = job({ id: 5 });
    expect(jobsAhead([q2, running, q1], 'catalog', {}).map((j) => j.id)).toEqual([5, 2, 3]);
  });

  it('is empty when the same request is already unfinished: the server attaches to it, nothing new waits (also with others queued behind it)', () => {
    const same = job({ id: 1 });
    const other = job({ id: 2, status: 'queued', payload: { handle: 'other' } });
    expect(jobsAhead([same, other], 'scan', { handle: 'a' })).toEqual([]);
    expect(jobsAhead([other, same], 'scan', { handle: 'a' })).toEqual([]);
  });

  it('treats a key the request leaves out as equal only when the stored value is the default of that job type', () => {
    const scanNoPdp = job({ id: 1, payload: { handle: 'a', fetchPdp: false, only: null } });
    const scanOnly = job({ id: 3, status: 'queued', payload: { handle: 'a', fetchPdp: true, only: 'price' } });
    expect(jobsAhead([scanNoPdp], 'scan', { handle: 'a' })).toEqual([scanNoPdp]);
    expect(jobsAhead([scanOnly], 'scan', { handle: 'a' })).toEqual([scanOnly]);
    expect(jobsAhead([job({ id: 4 })], 'scan', { handle: 'a' })).toEqual([]); // all defaults: the same job
  });

  it('still sees a scan queued before offline scans were removed as the same request', () => {
    const legacy = job({ id: 1, payload: { handle: 'a', offline: false, gridId: null, fetchPdp: true, only: null } });
    expect(jobsAhead([legacy], 'scan', { handle: 'a' })).toEqual([]);
    const offlineLegacy = job({ id: 2, payload: { handle: 'a', offline: true, gridId: null, fetchPdp: true, only: null } });
    expect(jobsAhead([offlineLegacy], 'scan', { handle: 'a' })).toEqual([offlineLegacy]);
  });

  it('knows the defaults of catalog, check and odoo-load too', () => {
    const catalogOnly = job({ id: 1, type: 'catalog', payload: { collectionsOnly: true } });
    expect(jobsAhead([catalogOnly], 'catalog', {})).toEqual([catalogOnly]);
    expect(jobsAhead([job({ id: 2, type: 'catalog', payload: { collectionsOnly: false } })], 'catalog', {})).toEqual([]);
    const check = job({ id: 3, type: 'check', payload: { handle: 'a', only: 'name' } });
    expect(jobsAhead([check], 'check', { handle: 'a' })).toEqual([check]);
    const forced = job({ id: 4, type: 'odoo-load', payload: { force: true, upload: null } });
    expect(jobsAhead([forced], 'odoo-load', {})).toEqual([forced]);
    expect(jobsAhead([job({ id: 5, type: 'odoo-load', payload: { force: false, upload: null } })], 'odoo-load', {})).toEqual([]);
  });

  it('does not treat a stored job with an unknown extra key as the same request', () => {
    const odd = job({ id: 1, type: 'season', payload: { occasion: 'xmas', extra: 1 } });
    expect(jobsAhead([odd], 'season', { occasion: 'xmas' })).toEqual([odd]);
  });

  it('keeps a job of the same type when a requested value differs, or of another type with the same payload', () => {
    const scan = job({ id: 1 });
    const check = job({ id: 2, type: 'check', payload: { handle: 'a', only: null } });
    expect(jobsAhead([scan, check], 'scan', { handle: 'a', fetchPdp: false }).map((j) => j.id)).toEqual([1, 2]);
  });

  it('ignores a job that is neither running nor queued', () => {
    expect(jobsAhead([job({ status: 'done' })], 'scan', { handle: 'b' })).toEqual([]);
  });
});
