// What the ported web tests (Python FastAPI TestClient) call in the Next.js app: route handlers directly, and
// Server Component pages through tests/helpers/render-server-page.ts. The DB comes from lib/db/client
// getDbHandle() (env PDP_DATA_DIR → a temp dir in the test), replacing the monkeypatched `webapp._conn`.

import type { ReactNode } from 'react';

type Params = Record<string, string>;
export type SearchParams = Record<string, string | string[] | undefined>;
export interface RouteContext<P extends Params = Params> {
  params: Promise<P>;
}

export type RouteHandler<P extends Params = Params> = (request: Request, ctx: RouteContext<P>) => Response | Promise<Response>;

/** A Next.js App Router page module: default export receives params / searchParams as promises. */
export interface PageModule<P extends Params = Params> {
  default: (props: { params: Promise<P>; searchParams: Promise<SearchParams> }) => ReactNode | Promise<ReactNode>;
}

/** POST /api/reviews {key, handle, item, review_status?, note?} → {ok, review_status, note}; 400 on a bad item. */
export interface ReviewsRoute { POST: RouteHandler }
/** POST /api/reviews/bulk {rows: [{key, handle, item}], review_status?, note?} → {ok, updated}. */
export interface ReviewsBulkRoute { POST: RouteHandler }
/**
 * POST /api/signoffs (Python /api/done, /api/undone, /api/signoff-note):
 *   {action: "done", handles, note?} → {ok, done}; {action: "undo", key, handle} → {ok}; {action: "note", key, note}.
 */
export interface SignoffsRoute { POST: RouteHandler }
/** POST /api/collections/[handle]/done-all-pass → {ok, done}: skips products with issues or a Needs-fix review. */
export interface DoneAllPassRoute { POST: RouteHandler<{ handle: string }> }
/** GET /api/export?collection=…&issues=1 | ?season=<slug> → xlsx (Python /export.xlsx). */
export interface ExportRoute { GET: RouteHandler }
/** GET /open?ref=<collection URL or handle> → 303 to /collections/<handle> (Python /open). */
export interface OpenRoute { GET: RouteHandler }

export type DashboardPage = PageModule;
export type CollectionPage = PageModule<{ handle: string }>;
export type SeasonPage = PageModule<{ slug: string }>;
