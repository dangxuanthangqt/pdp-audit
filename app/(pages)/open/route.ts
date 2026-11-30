import { collectionHandleFrom } from '@/lib/fetch/storefront';

/**
 * GET /open?ref=<collection URL or handle> -> 303 to /collections/<handle> (Python `/open`). An empty or invalid reference goes
 * back to the Dashboard instead of showing an error page: the box on the Dashboard is a shortcut, not a form with validation.
 */
export function GET(request: Request): Response {
  const ref = new URL(request.url).searchParams.get('ref')?.trim() ?? '';
  let target = '/';
  if (ref) {
    try {
      target = `/collections/${encodeURIComponent(collectionHandleFrom(ref))}`;
    } catch {
      target = '/';
    }
  }
  return new Response(null, { status: 303, headers: { location: target } });
}
