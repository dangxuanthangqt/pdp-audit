// @vitest-environment jsdom
// Row 17: one app-wide not-found page (app/not-found.tsx) in the UI language, with a way back, instead of Next's English 404.
import { cleanup, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as intlServer from 'next-intl/server';
import NotFound from '@/app/not-found';
import en from '@/messages/en/index.ts';
import vi_ from '@/messages/vi/index.ts';
import { seriousViolations } from './render-helpers';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('app/not-found.tsx', () => {
  it('Vietnamese: title, explanation and two ways back', async () => {
    const view = render(h('div', null, await NotFound()));
    expect(screen.getByRole('heading', { level: 1, name: 'Không tìm thấy trang này' })).toBeTruthy();
    expect(screen.getByText(/^Địa chỉ có thể bị gõ sai, hoặc sản phẩm, dịp hay collection này không còn trong dữ liệu\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Về Dashboard' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Xem Collections' }).getAttribute('href')).toBe('/collections');
    expect(await seriousViolations(view.container)).toEqual([]);
  });

  it('English: the same page from the English catalog', async () => {
    const original = intlServer.getTranslations;
    vi.spyOn(intlServer, 'getTranslations').mockImplementation(((namespace: string) => (original as (o: unknown) => unknown)({ locale: 'en', namespace })) as never);
    render(h('div', null, await NotFound()));
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to Dashboard' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'View Collections' }).getAttribute('href')).toBe('/collections');
  });

  it('has the same four keys in both languages', () => {
    const keys = (c: { errors: { notFound: Record<string, string> } }) => Object.keys(c.errors.notFound).sort();
    expect(keys(vi_ as never)).toEqual(['body', 'collections', 'home', 'title']);
    expect(keys(en as never)).toEqual(['body', 'collections', 'home', 'title']);
  });
});
