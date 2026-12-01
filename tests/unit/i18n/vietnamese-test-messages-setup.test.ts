// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { createElement as h } from 'react';
import { describe, expect, it } from 'vitest';
import { formatInteger } from '@/i18n/format-integer';
import en from '@/messages/en/index.ts';

// Proves the global setup (tests/helpers/i18n/use-vietnamese-messages.ts): real catalogs, Vietnamese by default,
// English when a test asks for it, stable translators, loud failures.
const VI = 'Kiểm tra trang sản phẩm lovepop.com so với dữ liệu Odoo.';
const EN = 'Checks lovepop.com product pages against Odoo data.';

function Description() {
  return h('p', null, useTranslations('shell.metadata')('description'));
}

describe('messages in tests', () => {
  it('server: Vietnamese by default, English on request', async () => {
    expect(await getLocale()).toBe('vi');
    expect((await getTranslations('shell.metadata'))('description')).toBe(VI);
    expect((await getTranslations({ locale: 'en', namespace: 'shell.metadata' }))('description')).toBe(EN);
  });

  it('client: Vietnamese without a provider, English under <NextIntlClientProvider locale="en">', () => {
    render(h('div', null, h(Description), h(NextIntlClientProvider, { locale: 'en', messages: en, children: h(Description) })));
    expect(screen.getAllByRole('paragraph').map((p) => p.textContent)).toEqual([VI, EN]);
  });

  it('server translators are stable and a missing key throws', async () => {
    expect(await getTranslations('shell')).toBe(await getTranslations('shell'));
    const t = (await getTranslations('shell')) as unknown as (key: string) => string;
    expect(() => t('metadata.nope')).toThrow();
  });
});

describe('formatInteger', () => {
  it('keeps "1,240" in every locale', () => {
    expect(formatInteger(1240)).toBe('1,240');
    expect(formatInteger(10000)).toBe('10,000');
    expect(formatInteger(0)).toBe('0');
  });
});
