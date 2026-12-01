import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { cn } from '@/lib/ui/cn';
import { ScrollableArea } from './scrollable-area';
import type { ProductDetail } from '@/lib/views/types';

/**
 * One term/value pair (description-list.md): side by side from a 24rem card (10.5rem term column fits `product_configuration`), term above value below that. Long values
 * (raw Odoo HTML, the description) stop at ~10rem and scroll inside, so one field cannot stretch the whole card.
 */
function Fact({ term, children, mono, long }: { term: string; children: ReactNode; mono?: boolean; long?: boolean }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 border-b border-border py-2 text-sm last:border-b-0 @sm:grid-cols-[10.5rem_minmax(0,1fr)]">
      <dt className="font-medium wrap-anywhere text-muted-foreground">{term}</dt>
      <dd className={cn('text-pretty wrap-anywhere text-foreground', mono && 'num')}>
        {/* A long value scrolls in a box named after its term; it is a Tab stop only while it really scrolls. */}
        {long ? <ScrollableArea role="group" label={term} className="max-h-40 overflow-y-auto">{children}</ScrollableArea> : children}
      </dd>
    </div>
  );
}

/** Values past this length (raw Odoo HTML, descriptions, component lists) get the capped, scrolling cell. */
const LONG_VALUE = 280;
const isLong = (text: string | null | undefined): boolean => (text?.length ?? 0) > LONG_VALUE;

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
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="Trên site (lovepop.com)" id="site-facts">
        <dl className="@container">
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
          <Fact term="Mô tả" long={isLong(product.description_text)}><span lang="en" className="whitespace-pre-line">{show(product.description_text)}</span></Fact>
        </dl>
      </Panel>
      <Panel title="Trong Odoo" id="odoo-facts">
        {odoo ? (
          <dl lang="en" className="@container">
            {odoo.map(([key, value]) => (
              <Fact key={key} term={key} mono long={isLong(odooText(value))}>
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
