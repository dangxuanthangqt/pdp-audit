import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import type { ProductDetail } from '@/lib/views/types';

function Fact({ term, children, mono }: { term: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5 text-sm last:border-b-0">
      <dt className="font-semibold text-foreground">{term}</dt>
      <dd className={mono ? 'num wrap-anywhere' : 'wrap-anywhere'}>{children}</dd>
    </div>
  );
}

const show = (value: string | null | undefined): string => (value && value.length ? value : '–');

/** Odoo values come from the export: scalars as text, lists and objects as compact JSON, empty as a dash. */
function odooText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '–';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function SiteVsOdoo({ product }: { product: ProductDetail }) {
  const odoo = product.odoo ? Object.entries(product.odoo).sort(([a], [b]) => a.localeCompare(b)) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Trên site (lovepop.com)" id="site-facts">
        <dl>
          <Fact term="Tên" mono={false}><span lang="en">{product.title}</span></Fact>
          <Fact term="SKU" mono>{show(product.sku)}</Fact>
          <Fact term="Handle" mono>{product.handle}</Fact>
          <Fact term="Configuration">{show(product.configuration)}</Fact>
          <Fact term="License">{show(product.license)}</Fact>
          <Fact term="Giá bán" mono>{show(product.price)}</Fact>
          <Fact term="Giá gạch" mono>{show(product.compare_at)}</Fact>
          <Fact term="Tồn kho">{product.available ? 'Còn hàng' : 'Hết hàng'}</Fact>
          <Fact term="Flash Sale">{product.flash_sale === null ? 'Chưa rõ (chưa tải trang PDP)' : product.flash_sale ? 'Có' : 'Không'}</Fact>
          <Fact term="Cover"><span lang="en">{show(product.cover)}</span></Fact>
          <Fact term="Inside"><span lang="en">{show(product.inside)}</span></Fact>
          <Fact term="Mô tả"><span lang="en" className="whitespace-pre-line">{show(product.description_text)}</span></Fact>
        </dl>
      </Panel>
      <Panel title="Trong Odoo" id="odoo-facts">
        {odoo ? (
          <dl lang="en">
            {odoo.map(([key, value]) => (
              <Fact key={key} term={key} mono>
                {odooText(value)}
              </Fact>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-foreground-body">Sản phẩm này không có trong file Odoo đang nạp (hoặc chưa khớp SKU).</p>
        )}
      </Panel>
    </div>
  );
}
