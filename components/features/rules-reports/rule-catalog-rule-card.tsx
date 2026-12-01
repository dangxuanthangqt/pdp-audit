import { ChevronRight, CircleCheck, CircleMinus } from 'lucide-react';
import Link from 'next/link';
import { SUMMARY, SUMMARY_CHEVRON } from '@/components/features/listing/check-details';
import { StatusBadge } from '@/components/status/status-badge';
import { ITEM_LABEL, type CheckItem } from '@/lib/domain/check-items';
import { cn } from '@/lib/ui/cn';
import { DecisionLabel } from './decision-label';
import { CATALOG_PARAM_INVALID_LABEL, CATALOG_STATUS_LABEL, PRICE_METHOD_LABEL } from './labels/rule-label-text-vi';
import type { AppliesToView, CatalogRuleView } from './rule-catalog-view-model';
import { RuleIssueLines } from './rule-issue-lines';

const DT = 'text-muted-foreground';
const CHIP = 'inline-flex min-h-6 items-center rounded-full border border-border px-2 font-mono text-xs';

function appliesToText(a: AppliesToView): string {
  if (a.kind === 'all-audited') return 'Mọi hồ sơ audit';
  if (a.kind === 'not-audited') return 'Hồ sơ không audit';
  return `Hồ sơ tính giá “${PRICE_METHOD_LABEL[a.method]}”`;
}

/** One catalog rule as a block to read, anchored on its code (`id=<ID>`, the target of every /rules link). */
export function RuleCatalogRuleCard({ rule }: { rule: CatalogRuleView }) {
  const active = rule.status === 'active';
  const StatusIcon = active ? CircleCheck : CircleMinus;
  return (
    <article id={rule.anchorId} aria-labelledby={`${rule.anchorId}-title`} className="flex scroll-mt-24 flex-col gap-2 border-b border-border py-4 first:pt-0 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <code className="rounded-lg bg-item-hover px-2 py-0.5 text-xs font-semibold">{rule.id}</code>
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-foreground/5 ring-inset', active ? 'bg-status-pass-bg text-status-pass' : 'bg-item-hover text-foreground/80')}>
          <StatusIcon aria-hidden="true" className="size-3.5" />
          {CATALOG_STATUS_LABEL[rule.status]}
        </span>
      </div>
      <h3 id={`${rule.anchorId}-title`} lang="en" className="text-base font-semibold text-pretty text-heading">{rule.title}</h3>
      <p lang="en" className="-mt-1 text-xs text-muted-foreground">{rule.checkItems.map((c) => ITEM_LABEL[c as CheckItem] ?? c).join(' · ')}</p>
      <p className="max-w-[90ch] text-sm text-pretty">{rule.purpose}</p>
      <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
        <dt className={DT}>Kết quả</dt>
        <dd className="flex flex-col gap-1">
          {rule.outcomes.map((o, i) => (
            <span key={`${o.status}-${i}`} className="flex flex-wrap items-start gap-2">
              <StatusBadge status={o.status} size="sm" />
              <span className="min-w-0 flex-1 text-pretty">{o.when}</span>
            </span>
          ))}
        </dd>
        <dt className={DT}>Áp dụng cho</dt>
        <dd>
          <details>
            <summary className={SUMMARY}>
              <ChevronRight aria-hidden="true" className={SUMMARY_CHEVRON} />
              {appliesToText(rule.appliesTo)} · <span className="num">{rule.productTypes.length}</span> hồ sơ
            </summary>
            <ul className="mt-1 flex flex-wrap gap-1">
              {rule.productTypes.map((p) => (
                <li key={p.slug}><Link href={p.href} lang="en" className={cn(CHIP, 'font-sans hover:bg-foreground/8')}>{p.configuration}</Link></li>
              ))}
            </ul>
          </details>
        </dd>
        {rule.params.length ? (
          <>
            <dt className={DT}>Tham số</dt>
            <dd className="flex flex-wrap gap-1">
              {rule.params.map((p) => (p.href ? (
                <Link key={p.param} href={p.href} className={cn(CHIP, 'hover:bg-foreground/8')}>{p.param}</Link>
              ) : (
                <span key={p.param} className={CHIP} title={CATALOG_PARAM_INVALID_LABEL}>{p.param} · {CATALOG_PARAM_INVALID_LABEL}</span>
              )))}
            </dd>
          </>
        ) : null}
        <dt className={DT}>Mã kiểm</dt>
        <dd><code lang="en" className="text-xs wrap-anywhere">{rule.code}</code></dd>
      </dl>
      <DecisionLabel decision={rule.decision} />
      <RuleIssueLines issues={rule.issues} />
    </article>
  );
}
