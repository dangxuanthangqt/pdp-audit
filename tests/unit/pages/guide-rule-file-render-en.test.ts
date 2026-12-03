// @vitest-environment jsdom
// /guide/rule-file in English: the same page, every sentence from messages/en/guide-rule-file.json, the field names and
// values unchanged (they are data), and the bold names the English ones of the app.
import { cleanup, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en/index.ts';
import RuleFileGuidePage from '@/app/(pages)/guide/rule-file/page';
import { seriousViolations } from './render-helpers';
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

describe('/guide/rule-file (English)', () => {
  it('has the English title and parts, English sentences for the mistakes, and the English names of the app in bold', async () => {
    const view = render(h('div', null, await resolveAsyncComponents(await RuleFileGuidePage())));
    expect(screen.getAllByRole('heading', { level: 1 }).map((e) => e.textContent)).toEqual(['Writing the rules file']);
    expect(screen.getAllByRole('heading', { level: 2 }).map((e) => e.textContent)).toEqual([
      'What the file looks like', 'Product profile', 'Price methods', 'Shared settings', 'Common mistakes', 'Downloads', 'From file to rules',
    ]);
    expect(screen.getByRole('heading', { level: 4, name: 'A misspelled field name' })).toBeTruthy();
    expect([...new Set([...document.querySelectorAll('strong')].map((e) => e.textContent))].sort()).toEqual(
      ['Apply changes…', 'Check file', 'Discard this file', 'Download current rules', 'Download error report', 'Download schema', 'Import rules file', 'In short', 'Undo this change'].sort(),
    );
    expect(screen.getAllByRole('link').filter((a) => a.hasAttribute('download') && !a.getAttribute('href')!.includes('/errors/')).map((a) => a.textContent)).toEqual([
      'Download the minimal example', 'Download the example with every kind', 'Download current rules', 'Download schema',
    ]);
    expect(await seriousViolations(view.container)).toEqual([]);
  }, 90_000);

  it('says the sentence of the app in English: the misspelled field and the price written as text', async () => {
    render(h('div', null, await resolveAsyncComponents(await RuleFileGuidePage())));
    const english = (name: string) => screen.getByRole('heading', { level: 4, name }).closest('li')!.textContent!;
    expect(english('A misspelled field name')).toContain('Unknown field: "prise". Remove it or fix its name.');
    expect(english('A price written as text')).toContain(en.ruleIssues.field.priceToken);
  }, 90_000);
});
