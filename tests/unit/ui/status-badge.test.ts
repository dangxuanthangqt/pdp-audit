// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from '@/components/status/status-badge';
import { STATUSES } from '@/lib/checks/model';
import { STATUS_META } from '@/lib/ui/status-meta';
import viMessages from '@/messages/vi/index.ts';
import { loadCheckRows } from './fixture-rows';
import { renderUi, seriousViolations } from './helpers';

describe('StatusBadge', () => {
  it.each(STATUSES)('%s shows an icon, a text label and its own token colour', (status) => {
    const { container } = renderUi(h(StatusBadge, { status }));
    const badge = container.querySelector(`[data-status="${status}"]`)!;
    expect(badge.textContent).toBe(viMessages.common.status[status]);
    expect(badge.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(badge.className).toContain(STATUS_META[status].tone.split(' ')[0]!);
  });

  it('FAIL uses the status-fail token, not the brand red primary', () => {
    const { container } = renderUi(h(StatusBadge, { status: 'FAIL' }));
    const cls = container.querySelector('[data-status="FAIL"]')!.className;
    expect(cls).toContain('text-status-fail');
    expect(cls).not.toMatch(/(^|\s)(bg|text)-primary/);
  });

  it('every status found in the golden check results has metadata', () => {
    const seen = new Set(loadCheckRows().map((r) => r.status));
    for (const s of seen) expect(Object.keys(STATUS_META)).toContain(s);
  });

  it('renders an unknown status neutrally with its raw text', () => {
    renderUi(h(StatusBadge, { status: 'WEIRD' }));
    expect(screen.getByText('WEIRD')).toBeTruthy();
  });

  it('has no serious or critical axe violations', async () => {
    const { container } = renderUi(
      h('ul', null, ...STATUSES.map((s) => h('li', { key: s }, h(StatusBadge, { status: s })))),
    );
    expect(await seriousViolations(container)).toEqual([]);
  });
});
