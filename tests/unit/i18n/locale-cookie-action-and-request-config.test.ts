import { beforeEach, describe, expect, it, vi } from 'vitest';

// The VI/EN action writes exactly one hardened cookie and nothing for an unknown value; the request config turns that
// cookie into the locale and its catalog. `next/headers` is replaced by an in-memory cookie jar.
const jar = new Map<string, string>();
const set = vi.fn((name: string, value: string) => void jar.set(name, value));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined), set }),
}));

const { setLocaleAction } = await import('@/i18n/set-locale-action');
// The global setup makes next-intl's getRequestConfig return the callback itself, so it can be called directly.
const requestConfig = (await import('@/i18n/request')).default as unknown as () => Promise<{ locale: string; messages: { shell: unknown }; timeZone: string }>;

beforeEach(() => {
  jar.clear();
  set.mockClear();
});

describe('setLocaleAction', () => {
  it('stores en with path=/, sameSite=lax, httpOnly and a one-year maxAge', async () => {
    const form = new FormData();
    form.set('locale', 'en');
    await setLocaleAction(form);
    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith('NEXT_LOCALE', 'en', { path: '/', sameSite: 'lax', httpOnly: true, maxAge: 31_536_000 });
  });

  it.each([['xx'], ['EN'], ['']])('writes no cookie for %j', async (value) => {
    await setLocaleAction(value);
    expect(set).not.toHaveBeenCalled();
  });
});

describe('i18n/request.ts', () => {
  it('no cookie → Vietnamese catalog and a time zone', async () => {
    const config = await requestConfig();
    expect(config.locale).toBe('vi');
    expect(config.messages.shell).toEqual((await import('@/messages/vi/index.ts')).default.shell);
    expect(config.timeZone).toBeTruthy();
  });

  it('cookie en → English catalog; an unknown cookie → Vietnamese', async () => {
    jar.set('NEXT_LOCALE', 'en');
    const config = await requestConfig();
    expect(config.locale).toBe('en');
    expect(config.messages.shell).toEqual((await import('@/messages/en/index.ts')).default.shell);
    jar.set('NEXT_LOCALE', 'fr');
    expect((await requestConfig()).locale).toBe('vi');
  });
});
