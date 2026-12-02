'use client';

import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DecisionFields } from '../fields/decision-fields';
import { FieldShell } from '../fields/field-shell';
import type { PairForm, TokenForm, TokenKind } from './form-primitives';

const NULL_KINDS: readonly TokenKind[] = ['not-sold', 'unknown'];

interface TokenFieldProps {
  /** The schema's path of the price (`price.prices.non_license`). */
  template: string;
  label: string;
  value: TokenForm;
  onChange: (value: TokenForm) => void;
  /** A plain amount (a pack, a bundle, the license price of a nesting card): no "not declared", no old/new. */
  amount?: boolean;
}

/**
 * One price: its kind (not declared, one price, by SKU age, not sold in this version, not confirmed yet) and the number(s)
 * it needs. The numbers are text; nothing is judged here, the server's sentence for this price shows under the group.
 */
export function TokenField({ template, label, value, onChange, amount = false }: TokenFieldProps) {
  const t = useTranslations('rulesProfileEdit.pair');
  const tNull = useTranslations('rules.labels.nullPrice');
  const kinds: TokenKind[] = amount ? ['number', ...NULL_KINDS] : ['none', 'number', 'oldnew', ...NULL_KINDS];
  if (!kinds.includes(value.kind)) kinds.unshift(value.kind);
  const kindLabel = (kind: TokenKind) => (kind === 'none' ? t('kindNone') : kind === 'number' ? t('kindNumber') : kind === 'oldnew' ? t('kindOldNew') : tNull(kind));
  const set = (patch: Partial<TokenForm>) => onChange({ ...value, ...patch });
  // The number boxes carry the error when there are any (the focus jump lands there); the kind select carries it when there are none.
  const hasNumbers = value.kind === 'number' || value.kind === 'oldnew';
  return (
    <FieldShell template={template} label={label} group>
      {(c) => (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${c.id}-kind`} className="text-xs text-muted-foreground">{t('kind')}</label>
            <Select id={`${c.id}-kind`} aria-invalid={hasNumbers ? undefined : c['aria-invalid']} aria-describedby={c['aria-describedby']} value={value.kind} onChange={(e) => set({ kind: e.target.value as TokenKind })}>
              {kinds.map((kind) => <option key={kind} value={kind}>{kindLabel(kind)}</option>)}
            </Select>
          </div>
          {value.kind === 'number' ? (
            <NumberBox c={c} id="amount" label={t('amount')} value={value.amount} onChange={(amount) => set({ amount })} />
          ) : null}
          {value.kind === 'oldnew' ? (
            <>
              <NumberBox c={c} id="old" label={t('old')} value={value.old} onChange={(old) => set({ old })} />
              <NumberBox c={c} id="new" label={t('new')} value={value.new} onChange={(next) => set({ new: next })} />
            </>
          ) : null}
        </div>
      )}
    </FieldShell>
  );
}

function NumberBox({ c, id, label, value, onChange }: { c: { id: string; 'aria-invalid': true | undefined; 'aria-describedby': string | undefined }; id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${c.id}-${id}`} className="text-xs text-muted-foreground">{label}</label>
      <Input id={`${c.id}-${id}`} aria-invalid={c['aria-invalid']} aria-describedby={c['aria-describedby']} value={value} inputMode="decimal" autoComplete="off" lang="en" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

interface PricePairFieldProps {
  /** The schema's path of the object that holds the two prices (`price.prices`, `price.packs[]`, `price.variants.*`): its prices are `<path>.non_license` and `<path>.license`. */
  template: string;
  value: PairForm;
  onChange: (value: PairForm) => void;
  amount?: boolean;
  /** Hide the decision (a pair whose decision the row shows itself). */
  withoutDecision?: boolean;
}

/** The two prices of a profile or of a row (non-license and license), side by side from `sm`, and their decision. */
export function PricePairField({ template, value, onChange, amount = false, withoutDecision = false }: PricePairFieldProps) {
  const t = useTranslations('rules.labels.priceTable');
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="grid gap-3 sm:grid-cols-2">
        <TokenField amount={amount} template={`${template}.non_license`} label={t('colNonLicense')} value={value.nonLicense} onChange={(nonLicense) => onChange({ ...value, nonLicense })} />
        <TokenField amount={amount} template={`${template}.license`} label={t('colLicense')} value={value.license} onChange={(license) => onChange({ ...value, license })} />
      </div>
      {withoutDecision ? null : <DecisionFields template={`${template}.decision`} value={value.decision} onChange={(decision) => onChange({ ...value, decision })} />}
    </div>
  );
}
