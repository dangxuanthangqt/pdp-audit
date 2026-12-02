'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { formatInteger } from '@/i18n/format-integer';
import { hasRuleLink, ruleLinkKey } from '@/lib/rules/locate/rule-link-key';
import type { RuleTarget } from '@/lib/rules/locate/resolve-rule-targets';
import { ruleTargetHref } from '../rules-edit-routes';
import { useRuleLinks } from './rule-links-context';

type Translate = ReturnType<typeof useTranslations<'ruleLinks'>>;

/** Plain name of a place to edit: "Giá của Bookmark Card", "Ngưỡng chung: SKU cũ". A place the messages do not name yet shows its field name. */
function targetLabel(t: Translate, target: RuleTarget, configuration: string): string {
  if (target.kind === 'new-profile') return t('addProfile');
  const key = (target.kind === 'profile' ? `target.profile.${target.field}` : `target.shared.${target.unit}.${target.field}`) as Parameters<Translate>[0];
  return t.has(key) ? t(key, { configuration }) : target.field;
}

function TargetChip({ target, configuration }: { target: RuleTarget; configuration: string }) {
  const t = useTranslations('ruleLinks');
  const label = targetLabel(t, target, configuration);
  const text = target.kind === 'new-profile' ? t('addProfile') : t('edit');
  return (
    <Link href={ruleTargetHref(target)} aria-label={target.kind === 'new-profile' ? text : t('editTarget', { target: label })} title={label} className={LINK_CHIP}>
      {text}
    </Link>
  );
}

/**
 * What a person does about a result row: the most specific place first as a chip (a profile's own field, else a shared one), the
 * others under a small "Chỗ khác" disclosure (a native <details>: open inline, so a table cell never clips a floating menu).
 * No target at all: the rule is fixed in the app, and a small note says so instead of a button.
 */
export function EditRuleLinks({ targets, configuration }: { targets: readonly RuleTarget[]; configuration: string }) {
  const t = useTranslations('ruleLinks');
  if (targets.length === 0) return <span className="text-xs text-muted-foreground">{t('fixed')}</span>;
  const [first, ...others] = targets;
  return (
    <div className="flex flex-col items-start gap-1">
      <TargetChip target={first!} configuration={configuration} />
      {others.length ? (
        <details className="group text-xs">
          <summary className="-ml-1 flex min-h-6 w-fit cursor-pointer list-none items-center gap-0.5 rounded-full px-1 text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            {t('others', { shown: formatInteger(others.length) })}
          </summary>
          <ul aria-label={t('othersList')} className="mt-1 flex flex-col items-start gap-1">
            {others.map((target) => (
              <li key={ruleTargetHref(target)}>
                <Link href={ruleTargetHref(target)} title={targetLabel(t, target, configuration)} className={LINK_CHIP}>
                  {targetLabel(t, target, configuration)}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** The chip of one check row, read from the links of the page. Nothing for a row a person would not act on, or when the page gave no links. */
export function EditRuleChip({ configuration, item, status }: { configuration: string; item: string; status: string }) {
  const links = useRuleLinks();
  const targets = hasRuleLink(status) ? links[ruleLinkKey(configuration, item)] : undefined;
  if (!targets) return null;
  // A row with no reference value and no editable rule is short of data, not of a rule: "fixed in the app" would mislead, so say nothing.
  if (targets.length === 0 && status === 'NO_REFERENCE') return null;
  return <EditRuleLinks targets={targets} configuration={configuration} />;
}
