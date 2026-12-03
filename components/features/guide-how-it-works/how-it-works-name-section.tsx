import { TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { codeName } from '@/components/features/guide-rule-file/rule-file-guide-text';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksTable } from './how-it-works-table';

/**
 * The nine name rows N1–N9 with the row key the app stores and shows, and whether they need Odoo (docs/spec/03 §1).
 * `catalog`: N8 needs no Odoo but compares with every product read by "Refresh site products".
 */
export const NAME_ROWS = [
  { code: 'N1', key: 'name_pattern', id: 'pattern', odoo: 'yes' },
  { code: 'N2', key: 'name_pack_hyphen', id: 'packHyphen', odoo: 'no' },
  { code: 'N3', key: 'name_trademark', id: 'trademark', odoo: 'no' },
  { code: 'N4', key: 'name_format', id: 'format', odoo: 'no' },
  { code: 'N5', key: 'name_spelling', id: 'spelling', odoo: 'no' },
  { code: 'N6', key: 'name_recipient', id: 'recipient', odoo: 'yes' },
  { code: 'N7', key: 'name_license', id: 'license', odoo: 'yes' },
  { code: 'N8', key: 'name_duplicate', id: 'duplicate', odoo: 'catalog' },
  { code: 'N9', key: 'name_odoo', id: 'odooName', odoo: 'yes' },
] as const;

/** §5: the nine name checks in one table. */
export async function HowItWorksNameSection() {
  const t = await howItWorksText();
  return (
    <Panel id="name" title={t.text('parts.name')}>
      <p className={TEXT}>{t.rich('name.intro')}</p>
      <HowItWorksTable
        caption={t.text('name.caption')}
        head={[t.text('name.head.item'), t.text('name.head.question'), t.text('name.head.odoo')]}
        rows={NAME_ROWS.map(({ code, key, id, odoo }) => ({
          id,
          cells: [<>{code} · {codeName(key)}</>, t.rich(`name.${id}`), t.text(`name.${odoo}`)],
        }))}
      />
    </Panel>
  );
}
