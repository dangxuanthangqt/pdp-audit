// @vitest-environment jsdom
// The "Settings" button of /season and /collections (plan 261202-2229, phase 08 small version): it goes straight to the edit
// form of the one shared settings group that screen is made of, and its accessible name says which group.
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { SharedSettingsLink } from '@/components/features/rules-edit/shared-settings-link';
import { isSharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { renderUi, seriousViolations } from '../ui/helpers';

describe('SharedSettingsLink', () => {
  it.each([
    ['seasons', '/rules/shared/seasons/edit', /^Cài đặt Mùa vụ$/],
    ['collection-children', '/rules/shared/collection-children/edit', /^Cài đặt Bubble nhập tay$/],
  ] as const)('%s opens its own edit form and names the group', (unit, href, name) => {
    renderUi(h(SharedSettingsLink, { unit }));
    const link = screen.getByRole('link', { name });
    expect(link.getAttribute('href')).toBe(href);
    expect(link.textContent).toBe('Cài đặt'); // the visible word is inside the accessible name (WCAG label in name)
  });

  it('both targets are real shared groups, so the edit page does not answer 404', () => {
    expect(isSharedUnitName('seasons')).toBe(true);
    expect(isSharedUnitName('collection-children')).toBe(true);
  });

  it('has no serious accessibility violation', async () => {
    const { container } = renderUi(h(SharedSettingsLink, { unit: 'seasons' }));
    expect(await seriousViolations(container)).toEqual([]);
  });
});
