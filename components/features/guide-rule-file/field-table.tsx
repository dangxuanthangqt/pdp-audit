import { Fragment } from 'react';
import { ScrollFadeRegion } from '@/components/features/image-check/scroll-fade-region';
import { TABLE_TH } from '@/components/features/image-check/image-check-table-classes';
import type { FieldRow, RequiredState } from './field-rows';
import { codeName, guideRuleFileText } from './rule-file-guide-text';

/** Values that have a name of their own in the app (`rules.labels.*`): shown beside the value, as the Rules page words them. */
const VALUE_LABELS: Readonly<Record<string, string>> = {
  group: 'rules.labels.productTypeGroup',
  method: 'rules.labels.priceMethod',
  cover_inside: 'rules.labels.coverInside',
};

/** "Required" comes second: it is the short column that answers "may I leave it out", so it stays in view while the wide "allowed values" column is the one that scrolls. */
const COLUMNS = ['field', 'required', 'meaning', 'allowed'] as const;
const TD = 'border-b border-border px-3 py-2 align-top';
const lastName = (path: string) => path.replace(/\[\]$/, '').split('.').pop()!;

type Text = Awaited<ReturnType<typeof guideRuleFileText>>;

function Required({ required, t }: { required: RequiredState; t: Text }) {
  if (required.state === 'ifParent') return <>{t.rich('table.ifParent', { parent: required.parent })}</>;
  return <>{t.text(required.state === 'yes' ? 'table.yes' : 'table.optional')}</>;
}

function Allowed({ row, t }: { row: FieldRow; t: Text }) {
  const label = VALUE_LABELS[lastName(row.path)];
  return (
    <div className="flex flex-col gap-1">
      <p>
        {t.rich(`table.type.${row.type.key}`, row.type.min ? { min: row.type.min } : {})}
        {row.type.atLeast !== undefined ? <>, {t.text('table.atLeast', { min: row.type.atLeast })}</> : null}
      </p>
      {row.values.length ? (
        <p>
          {t.text('table.oneOf')}{' '}
          {row.values.map((value, i) => (
            <Fragment key={value}>
              {i > 0 ? ', ' : null}
              {codeName(JSON.stringify(value))}
              {label ? <span className="text-muted-foreground"> ({t.app(`${label}.${value}`)})</span> : null}
            </Fragment>
          ))}
        </p>
      ) : null}
      {row.keyedBy.length ? (
        <p className="text-muted-foreground">
          {t.text('table.keyedBy')} {row.keyedBy.map((key, i) => <Fragment key={key}>{i > 0 ? ', ' : null}{codeName(key)}</Fragment>)}
        </p>
      ) : null}
    </div>
  );
}

/**
 * One table of the guide: field (path in the file) · meaning · allowed values · required. A named, focusable scroll region
 * (it scrolls sideways on a phone) holding a real table: a caption for the name, `th scope` for both headings and for the
 * field, and a word for "required" (never colour alone). Everything but the meaning is read from the file's JSON Schema.
 */
export async function FieldTable({ caption, rows }: { caption: string; rows: readonly FieldRow[] }) {
  const t = await guideRuleFileText();
  return (
    <ScrollFadeRegion label={caption}>
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm/6">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={`${TABLE_TH} text-left`}>{t.text(`table.${column}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.path}>
              <th scope="row" className={`${TD} w-48 min-w-44 font-normal`}>{codeName(row.path)}</th>
              <td className={`${TD} w-32 min-w-32 text-pretty`}><Required required={row.required} t={t} /></td>
              <td className={`${TD} min-w-72 text-pretty`}>{t.rich(`field.${row.meaningKey}`)}</td>
              <td className={`${TD} min-w-56 text-pretty`}><Allowed row={row} t={t} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollFadeRegion>
  );
}
