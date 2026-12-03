// @vitest-environment jsdom
// /guide/how-it-works in English: the same page, every sentence from messages/en/guide-how-it-works.json (a missing key
// throws), row keys and Odoo columns unchanged because they are data.
import { cleanup, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HowItWorksGuidePage from '@/app/(pages)/guide/how-it-works/page';
import { resolveAsyncComponents } from './resolve-server-components';

vi.mock('next-intl/server', async () => {
  const { createTranslator } = await vi.importActual<typeof import('next-intl')>('next-intl');
  const messages = (await import('@/messages/en/index.ts')).default;
  const translator = (namespace?: string) =>
    createTranslator({ locale: 'en', messages, namespace, onError: (error: Error) => { throw error; } } as Parameters<typeof createTranslator>[0]);
  const namespaceOf = (arg?: string | { namespace?: string }) => (typeof arg === 'string' ? arg : arg?.namespace);
  return { getTranslations: async (arg?: string | { namespace?: string }) => translator(namespaceOf(arg)), getLocale: async () => 'en', setRequestLocale: () => {} };
});

afterEach(cleanup);

describe('/guide/how-it-works (English)', () => {
  it('has the English title and parts, and keeps the data names as they are', async () => {
    render(h('div', null, await resolveAsyncComponents(await HowItWorksGuidePage())));
    expect(screen.getAllByRole('heading', { level: 1 }).map((e) => e.textContent)).toEqual(['How the app compares and grades']);
    expect(screen.getAllByRole('heading', { level: 2 }).map((e) => e.textContent)).toEqual([
      'Three data sources', 'What one check does', 'The first three questions', 'Checking the price', 'Checking the name',
      'Description and images', 'Reading the results', 'Review and Done',
    ]);
    expect(document.body.textContent).toContain('x_taxonomy_license');
    expect(document.body.textContent).toContain('Site $19, Odoo $24 – sync issue?');
  }, 90_000);
});
