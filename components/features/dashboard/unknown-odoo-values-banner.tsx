import Link from 'next/link';
import { ODOO_FIELD_LABEL } from '@/components/features/rules-reports/labels/rule-label-text-vi';
import { loadUnknownOdooValues } from '@/components/features/rules-reports/load-unknown-odoo-values';
import { UNKNOWN_ODOO_VALUES_ANCHOR } from '@/components/features/rules-reports/unknown-odoo-values-block';
import { Banner } from '@/components/shell/banner';
import { buttonVariants } from '@/components/ui/button';

/** Sentences shown on the dashboard; the full list is the /rules/history block. */
const SHOWN = 3;
/** The loader lists 50 by default; the title counts every new value, so all rows are read (a few dozen at most). */
const ALL_ROWS = Number.MAX_SAFE_INTEGER;
/** Field label inside a sentence: lower-case first letter ("license", "trạng thái Shopify"). */
const fieldInSentence = (label: string) => label.charAt(0).toLocaleLowerCase('vi') + label.slice(1);

/**
 * Dashboard notice (plan 261201-1558 phase 10, user decision): only the values an Odoo load saw as new (`isNew`) and no
 * rule names yet; a configuration that only lacks a product type stays on /rules/history. Nothing new, or the values
 * cannot be read: nothing is rendered (the dashboard never fails for it). Ordinary banner, no dashboard motion.
 */
export async function UnknownOdooValuesBanner() {
  const loaded = await loadUnknownOdooValues({ limit: ALL_ROWS });
  if (loaded.state !== 'ok') return null;
  const fresh = loaded.data.values.filter((v) => v.isNew);
  if (!fresh.length) return null;
  return (
    // The link sits under the sentences, not in Banner's `action` slot: that slot does not wrap, and at 375px its
    // button squeezed the sentences into a one-word column.
    <Banner variant="warning" title={`Odoo có ${fresh.length} giá trị chưa có trong quy tắc`}>
      <ul className="flex flex-col gap-0.5">
        {fresh.slice(0, SHOWN).map((v) => (
          <li key={`${v.field}\u0000${v.value}`}>
            Odoo có giá trị {fieldInSentence(ODOO_FIELD_LABEL[v.field])} mới: &apos;<span lang="en">{v.value}</span>&apos; (<span className="num">{v.products.toLocaleString('en-US')}</span> sản phẩm)
          </li>
        ))}
      </ul>
      <Link href={`/rules/history#${UNKNOWN_ODOO_VALUES_ANCHOR}`} className={`${buttonVariants({ variant: 'secondary', size: 'sm' })} mt-3`}>
        Xem đủ ở Quy tắc › Lịch sử
      </Link>
    </Banner>
  );
}
