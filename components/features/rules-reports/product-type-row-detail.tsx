import { Copy, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { DecisionLabel } from './decision-label';
import type { NameView, ProductTypeDetailView } from './product-type-detail-view-model';
import { ProductTypePriceTables } from './product-type-price-tables';
import { RecentRuleChanges } from './recent-rule-changes';
import { RuleIssueLines } from './rule-issue-lines';

const H4 = 'text-sm font-medium text-heading';
const PILL = 'inline-flex w-fit items-center rounded-full bg-item-hover px-2 py-0.5 text-xs font-medium text-foreground/80 ring-1 ring-foreground/5 ring-inset';

function NameBlock({ name }: { name: NameView }) {
  const t = useTranslations('rules');
  return (
    <div className="flex flex-col gap-1">
      <h3 className={H4}>{t('productTypes.detail.name')}</h3>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className={PILL}>{t(`labels.nameKind.${name.kind}`)}</span>
        {name.patternSet ? <Link href={name.patternSet.href} lang="en" className={`${LINK_CHIP} font-mono`}>{name.patternSet.name}</Link> : null}
      </p>
      {name.patterns.length ? (
        <ul lang="en" className="flex flex-col gap-0.5 text-sm">
          {name.patterns.map((p, i) => (
            <li key={`${p.value}-${i}`}>
              <code className="text-xs wrap-anywhere">{p.value}</code>
              <RuleIssueLines issues={p.issues} className="mt-0.5" />
            </li>
          ))}
        </ul>
      ) : null}
      {name.note ? <p lang="en" className="text-xs text-muted-foreground">{name.note}</p> : null}
      <DecisionLabel decision={name.decision} />
      <RuleIssueLines issues={name.issues} />
    </div>
  );
}

/** Edit and Duplicate: the way into the profile form (Delete is only at the foot of the edit page). */
function EntryButtons({ slug, name }: { slug: string; name: string }) {
  const t = useTranslations('rulesProfileEdit.entry');
  const secondary = buttonVariants({ variant: 'secondary', size: 'sm' });
  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/rules/product-types/${slug}/edit`} className={secondary} aria-label={t('editLabel', { name })}>
        <Pencil aria-hidden="true" />
        {t('edit')}
      </Link>
      <Link href={`/rules/product-types/new?from=${encodeURIComponent(slug)}`} className={secondary} aria-label={t('duplicateLabel', { name })}>
        <Copy aria-hidden="true" />
        {t('duplicate')}
      </Link>
    </div>
  );
}

/**
 * The expanded row of one product type (rule-standard-view-model.ts `detail`): prices on the left; name, Cover/Inside,
 * notes, the catalog rules that apply, the latest changes on the right. Issues sit under the cell they are about.
 */
export function ProductTypeRowDetail({ detail, slug, name }: { detail: ProductTypeDetailView; slug: string; name: string }) {
  const t = useTranslations('rules');
  const { description: d } = detail;
  return (
    <div className="flex flex-col gap-4">
      <EntryButtons slug={slug} name={name} />
      <RuleIssueLines issues={detail.issues} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          {detail.price ? <ProductTypePriceTables price={detail.price} /> : null}
          <DecisionLabel decision={detail.decision} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {detail.name ? <NameBlock name={detail.name} /> : null}
          <div className="flex flex-col gap-1">
            <h3 className={H4}>{t('productTypes.detail.description')}</h3>
            <span className={PILL}>{t(`labels.coverInside.${d.coverInside}`)}</span>
            <DecisionLabel decision={d.decision} />
            <RuleIssueLines issues={d.issues} />
          </div>
          {detail.notes.length ? (
            <div className="flex flex-col gap-1">
              <h3 className={H4}>{t('productTypes.detail.notes')}</h3>
              <ul lang="en" className="list-disc pl-5 text-sm text-pretty">
                {detail.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <h3 className={H4}>
              {t.rich('productTypes.detail.catalogRules', {
                shown: formatInteger(detail.catalogRules.length),
                num: (chunks: ReactNode) => <span className="num font-normal text-muted-foreground">{chunks}</span>,
              })}
            </h3>
            <ul className="flex flex-wrap gap-1">
              {detail.catalogRules.map((r) => (
                <li key={r.id}>
                  <Link href={r.href} title={r.title} className={`${LINK_CHIP} font-mono`}>
                    {r.id}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <RecentRuleChanges changes={detail.recentChanges} historyHref={detail.historyHref} linkLabel={t('productTypes.detail.historyLink')} />
        </div>
      </div>
    </div>
  );
}
