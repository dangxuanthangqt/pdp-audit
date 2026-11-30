// FastAPI TestClient `get(url)` for App Router pages: call the page (an async Server Component), resolve nested
// async components, and render the tree to HTML. `notFound()` / `redirect()` errors become 404 / 3xx like a real
// request. Client components render as in SSR.

import { createElement, isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PageModule, SearchParams } from './contracts/web-contract';

export interface PageResult {
  status: number;
  text: string;
  location?: string;
}

type AnyComponent = (props: Record<string, unknown>) => unknown;
const isAsyncFn = (f: unknown): f is AnyComponent => typeof f === 'function' && f.constructor.name === 'AsyncFunction';

/** Resolve async (server) components in the tree so react-dom/server can render it synchronously. */
async function resolveTree(node: unknown): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveTree));
  if (!isValidElement(node)) return node as ReactNode;
  const { type, props } = node as { type: unknown; props: Record<string, unknown> };
  if (isAsyncFn(type)) return resolveTree(await type(props));
  if (props && 'children' in props) {
    const children = await resolveTree(props.children);
    return createElement(type as string, { ...props, key: node.key ?? undefined }, children);
  }
  return node as ReactNode;
}

function digestOf(err: unknown): string | undefined {
  const d = (err as { digest?: unknown } | null)?.digest;
  return typeof d === 'string' ? d : undefined;
}

/** Render `page` for a URL like "/collections/xmas?issues=1" with the dynamic segments in `params`. */
export async function renderPage<P extends Record<string, string>>(page: PageModule<P>, url: string, params = {} as P): Promise<PageResult> {
  const u = new URL(url, 'http://127.0.0.1');
  const searchParams: SearchParams = {};
  for (const [k, v] of u.searchParams) {
    const prev = searchParams[k];
    searchParams[k] = prev === undefined ? v : [...(Array.isArray(prev) ? prev : [prev]), v];
  }
  try {
    const tree = await resolveTree(await page.default({ params: Promise.resolve(params), searchParams: Promise.resolve(searchParams) }));
    return { status: 200, text: renderToStaticMarkup(createElement('div', null, tree)) };
  } catch (err) {
    const digest = digestOf(err);
    if (digest?.startsWith('NEXT_HTTP_ERROR_FALLBACK;')) return { status: Number(digest.split(';')[1]), text: '' };
    if (digest?.startsWith('NEXT_REDIRECT;')) {
      const [, , location, status] = digest.split(';');
      return { status: Number(status) || 307, text: '', location };
    }
    throw err;
  }
}
