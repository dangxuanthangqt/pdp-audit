'use client';

import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { LINK_CHIP } from '@/components/ui/link-chip-classes';
import { BoolToggle } from '../fields/bool-toggle';
import { DecisionFields } from '../fields/decision-fields';
import { EnumSelect } from '../fields/enum-select';
import { TextField } from '../fields/text-field';
import { useFieldIssues } from '../fields/field-context';
import type { ProfileForm } from './profile-form-model';
import { useChoices, type FieldInfo } from './profile-field-info';
import type { SlugState } from './profile-slug-guard';

interface Props {
  form: ProfileForm;
  onChange: (patch: Partial<ProfileForm>) => void;
  info: readonly FieldInfo[];
  mode: 'edit' | 'new';
  slug: SlugState;
  /** The profile's decision changed? (the reminder under it). */
  changedHint: boolean;
}

/** The code line under the configuration box, and the way out when the code is taken. */
function CodeLine({ slug }: { slug: SlugState }) {
  const t = useTranslations('rulesProfileEdit');
  if (slug.kind === 'empty' || slug.kind === 'taken') return null;
  const text = slug.kind === 'same' ? t('general.slugSame', { slug: slug.slug }) : t('general.slug', { slug: slug.slug });
  return <span className="font-mono" lang="en">{text}</span>;
}

/** Configuration (and the code it gives), group, audit, and the profile's own decision. Turning audit off hides price and name; what was entered waits. */
export function ProfileGeneralSection({ form, onChange, info, mode, slug, changedHint }: Props) {
  const t = useTranslations('rulesProfileEdit');
  const tAudit = useTranslations('rules.labels.auditFilter');
  const groups = useChoices(info, 'group', 'productTypeGroup');
  const configurationIssues = useFieldIssues('configuration');
  const taken =
    slug.kind === 'taken' ? (
      <span className="flex flex-wrap items-center gap-2">
        {t('slug.taken', { slug: slug.slug })}
        <Link href={`/rules/product-types/${slug.slug}/edit`} className={`${LINK_CHIP} font-medium`}>
          {t('slug.open')}
          <ArrowUpRight aria-hidden="true" className="size-3" />
        </Link>
      </span>
    ) : undefined;
  return (
    <Panel title={t('section.general')} id="profile-general">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <TextField
            template="configuration" label={t('general.configuration')} value={form.configuration} onChange={(configuration) => onChange({ configuration })}
            hint={<><span>{t('general.configurationHint')}</span> <CodeLine slug={slug} /></>} localError={taken} className="max-w-xl"
          />
          {slug.kind === 'renamed' && configurationIssues.length === 0 ? (
            <Banner variant="info" title={t('rename.title')}>{t('rename.body', { old: slug.from, new: slug.slug })}</Banner>
          ) : null}
        </div>
        <EnumSelect
          template="group" label={t('general.group')} value={form.group} onChange={(group) => onChange({ group })} choices={groups}
          empty={mode === 'new' || form.group === '' ? t('general.groupChoose') : undefined}
        />
        <BoolToggle
          template="audited" label={t('general.audit')} hint={t('general.auditHint')} yes={tAudit('audited')} no={tAudit('not-audited')}
          value={form.audited ? 'yes' : 'no'} onChange={(v) => onChange({ audited: v !== 'no' })}
        />
      </div>
      {form.audited ? null : <p role="status" className="text-sm text-pretty text-muted-foreground">{t('general.auditOffNote')}</p>}
      <DecisionFields template="decision" value={form.decision} onChange={(decision) => onChange({ decision })} changedHint={changedHint} />
    </Panel>
  );
}
