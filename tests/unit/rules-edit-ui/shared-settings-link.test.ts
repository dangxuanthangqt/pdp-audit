// @vitest-environment jsdom
// The edit button of /season and /collections (plan 261202-2229, phase 08 small version): it goes straight to the edit form of
// the one shared settings group that screen is made of, and its text says what it edits there. Not a bare "Cài đặt": that is
// the sidebar item of another, read-only page.
import { screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { SharedSettingsLink } from '@/components/features/rules-edit/shared-settings-link';
import { isSharedUnitName } from '@/lib/rules/standard/schemas-shared';
import { renderUi, seriousViolations } from '../ui/helpers';

describe('SharedSettingsLink', () => {
  it.each([
    ['seasons', '/rules/shared/seasons/edit', 'Sửa mùa vụ'],
    ['collection-children', '/rules/shared/collection-children/edit', 'Sửa bubble nhập tay'],
  ] as const)('%s opens its own edit form, named for what it edits', (unit, href, text) => {
    renderUi(h(SharedSettingsLink, { unit }));
    const link = screen.getByRole('link', { name: text });
    expect(link.getAttribute('href')).toBe(href);
    expect(link.getAttribute('aria-label')).toBeNull(); // the visible text is the whole name
  });

  it('no screen shows the bare word of the read-only Settings page', () => {
    const { container } = renderUi(h('div', null, h(SharedSettingsLink, { unit: 'seasons' }), h(SharedSettingsLink, { unit: 'collection-children' })));
    expect(screen.queryByRole('link', { name: /^Cài đặt/ })).toBeNull();
    expect(container.querySelectorAll('a')).toHaveLength(2);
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
