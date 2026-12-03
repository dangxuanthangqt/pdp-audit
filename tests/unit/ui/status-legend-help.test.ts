// @vitest-environment jsdom
import { fireEvent, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { StatusLegendHelp } from '@/components/status/status-legend-help';
import { STATUSES } from '@/lib/checks/model';
import viMessages from '../../../messages/vi/index';
import { renderUi } from './helpers';

describe('StatusLegendHelp', () => {
  it('opens a list of the six result labels with the Guide sentence of each', () => {
    renderUi(h(StatusLegendHelp));
    expect(screen.queryByText(viMessages.common.statusLegend.title)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: viMessages.common.statusLegend.label }));
    expect(screen.getByText(viMessages.common.statusLegend.title)).toBeTruthy();
    for (const status of STATUSES) expect(screen.getAllByText(viMessages.common.status[status]).length).toBeGreaterThan(0);
    // Pending and Skipped were the labels with no explanation anywhere in the tables.
    expect(screen.getByText(/chưa có kết quả|kết quả đã cũ/i)).toBeTruthy();
  });
});
