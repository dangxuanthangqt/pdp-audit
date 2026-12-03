// @vitest-environment jsdom
// The EN / VI switch in the shell (English is the default locale) (i18n phase 02) and what switching changes: the same shell, read from the en catalog.
import { screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { createElement as h } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/shell/app-shell';
import { StatusBadge } from '@/components/status/status-badge';
import en from '@/messages/en/index.ts';
import { renderUi } from './helpers';

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ refresh: vi.fn() }) }));

describe('EN / VI switch', () => {
  it('is a form that works without JS: two submit buttons posting `locale`, the current language pressed', () => {
    renderUi(h(AppShell, { children: null }));
    const group = screen.getByRole('group', { name: 'Ngôn ngữ' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => [b.textContent, b.getAttribute('aria-label'), b.getAttribute('type'), b.getAttribute('name'), b.getAttribute('value'), b.getAttribute('lang'), b.getAttribute('aria-pressed')])).toEqual([
      ['EN', 'EN (English)', 'submit', 'locale', 'en', 'en', 'false'],
      ['VI', 'VI (Tiếng Việt)', 'submit', 'locale', 'vi', 'vi', 'true'],
    ]);
    // each button carries a decorative flag next to its visible code
    for (const b of buttons) expect(b.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(group.closest('form')).not.toBeNull();
    expect(group.closest('#primary-nav')).not.toBeNull(); // the sidebar card from lg, the menu sheet below it
  });

  it('shows the shell and the status labels in English under the en catalog', () => {
    renderUi(h(NextIntlClientProvider, { locale: 'en', messages: en, children: h(AppShell, { children: h(StatusBadge, { status: 'PASS' }) }) }));
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Skip navigation, go to the main content' })).toBeTruthy();
    expect(screen.getByText('Pass')).toBeTruthy();
    expect(within(nav).getByRole('button', { name: /English/ }).getAttribute('aria-pressed')).toBe('true');
  });
});
