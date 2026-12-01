import Link from 'next/link';
import { DecisionLabel } from './decision-label';
import { COVER_INSIDE_LABEL, NAME_KIND_LABEL } from './labels/rule-label-text-vi';
import type { NameView, ProductTypeDetailView } from './product-type-detail-view-model';
import { ProductTypePriceTables } from './product-type-price-tables';
import { RecentRuleChanges } from './recent-rule-changes';
import { RuleIssueLines } from './rule-issue-lines';

const H4 = 'text-sm font-medium text-heading';
const PILL = 'inline-flex w-fit items-center rounded-full bg-item-hover px-2 py-0.5 text-xs font-medium text-foreground/80 ring-1 ring-foreground/5 ring-inset';

function NameBlock({ name }: { name: NameView }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className={H4}>Tên</h3>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className={PILL}>{NAME_KIND_LABEL[name.kind]}</span>
        {name.patternSet ? <Link href={name.patternSet.href} lang="en" className="font-mono text-xs underline underline-offset-4">{name.patternSet.name}</Link> : null}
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

/**
 * The expanded row of one product type (rule-standard-view-model.ts `detail`): prices on the left; name, Cover/Inside,
 * notes, the catalog rules that apply, the latest changes on the right. Issues sit under the cell they are about.
 */
export function ProductTypeRowDetail({ detail }: { detail: ProductTypeDetailView }) {
  const { description: d } = detail;
  return (
    <div className="flex flex-col gap-4">
      <RuleIssueLines issues={detail.issues} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          {detail.price ? <ProductTypePriceTables price={detail.price} /> : null}
          <DecisionLabel decision={detail.decision} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {detail.name ? <NameBlock name={detail.name} /> : null}
          <div className="flex flex-col gap-1">
            <h3 className={H4}>Mô tả (Cover / Inside)</h3>
            <span className={PILL}>{COVER_INSIDE_LABEL[d.coverInside]}</span>
            <DecisionLabel decision={d.decision} />
            <RuleIssueLines issues={d.issues} />
          </div>
          {detail.notes.length ? (
            <div className="flex flex-col gap-1">
              <h3 className={H4}>Ghi chú</h3>
              <ul lang="en" className="list-disc pl-5 text-sm text-pretty">
                {detail.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-col gap-1">
            <h3 className={H4}>
              Quy tắc áp dụng <span className="num font-normal text-muted-foreground">{detail.catalogRules.length}</span>
            </h3>
            <ul className="flex flex-wrap gap-1">
              {detail.catalogRules.map((r) => (
                <li key={r.id}>
                  <Link href={r.href} title={r.title} className="inline-flex min-h-6 items-center rounded-full border border-border px-2 font-mono text-xs hover:bg-foreground/8">
                    {r.id}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <RecentRuleChanges changes={detail.recentChanges} historyHref={detail.historyHref} linkLabel="Xem lịch sử của hồ sơ này" />
        </div>
      </div>
    </div>
  );
}
