import { vi } from 'vitest';

/** Router stand-ins for components that call next/navigation hooks outside an App Router tree. `notFound` and `redirect` stay real. */
export const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() };
export const currentSearch = { value: '' };

export function navigationMock<T extends object>(actual: T): T {
  return {
    ...actual,
    useRouter: () => router,
    usePathname: () => '/collections/holiday-card-packs',
    useSearchParams: () => new URLSearchParams(currentSearch.value),
  };
}
