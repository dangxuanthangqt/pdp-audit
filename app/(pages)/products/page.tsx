import { redirect } from 'next/navigation';

// "/products" has no list of its own (products are opened from a collection or by handle); the breadcrumb of a product page links here.
export default function ProductsIndexPage(): never {
  redirect('/collections');
}
