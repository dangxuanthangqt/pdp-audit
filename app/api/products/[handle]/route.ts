// GET /api/products/[handle] → ProductDetail (lib/views/types.ts): the product's rows, reviews, Done state, Odoo record
// and the collections that list it. Keyed by handle like the products table; 404 for an unknown handle.
import { getDbHandle } from '@/lib/db/client';
import { handle, HttpError, routeParam } from '@/lib/views/api-boundary';
import { productDetail } from '@/lib/views/product-detail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handle('api/products/[handle]', async (_request, ctx) => {
  const product = await routeParam(ctx, 'handle');
  const detail = productDetail(getDbHandle(), product);
  if (!detail) throw new HttpError(404, `No product with handle '${product}'.`);
  return Response.json(detail);
});
