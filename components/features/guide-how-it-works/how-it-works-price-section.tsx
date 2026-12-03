import { Block, TEXT } from '@/components/features/guide-rule-file/rule-file-guide-layout';
import { codeName } from '@/components/features/guide-rule-file/rule-file-guide-text';
import { Panel } from '@/components/features/shared/panel';
import { howItWorksText } from './how-it-works-guide-text';
import { HowItWorksPriceDiagram } from './how-it-works-price-diagram';
import { HowItWorksTable } from './how-it-works-table';

/** Why `price` cannot compare, in the order the check stops (docs/spec/02 §4). */
const CANNOT = ['multiVariant', 'noPrice', 'noProfile'] as const;
/** Site price against the reference (docs/spec/02 §5.1). */
const COMPARE = ['equal', 'higher', 'lowerOld', 'lowerNew'] as const;
/** The four rows that compare the site with Odoo directly, by row key (docs/spec/02 §8, §9). */
const ODOO_ROWS = [
  { key: 'price_signals', id: 'signals' },
  { key: 'odoo_msrp', id: 'msrp' },
  { key: 'odoo_retail', id: 'retail' },
  { key: 'odoo_compare_at', id: 'compareAt' },
] as const;

/** §4: where the reference price comes from, the comparison rule with SKU age, the peer group, the Odoo rows, one example. */
export async function HowItWorksPriceSection() {
  const t = await howItWorksText();
  return (
    <Panel id="price" title={t.text('parts.price')}>
      <p className={TEXT}>{t.rich('price.intro')}</p>
      <HowItWorksPriceDiagram />
      <Block title={t.text('price.reference.title')}>
        <p className={TEXT}>{t.rich('price.reference.body')}</p>
      </Block>
      <Block title={t.text('price.cannot.title')}>
        <ul className={`${TEXT} flex list-disc flex-col gap-1.5 pl-5`}>
          {CANNOT.map((id) => <li key={id}>{t.rich(`price.cannot.${id}`)}</li>)}
        </ul>
      </Block>
      <Block title={t.text('price.compare.title')}>
        <HowItWorksTable
          caption={t.text('price.compare.caption')}
          head={[t.text('price.compare.head.case'), t.text('price.compare.head.result')]}
          rows={COMPARE.map((id) => ({ id, cells: [t.text(`price.compare.${id}.case`), t.rich(`price.compare.${id}.result`)] }))}
        />
        <p className={TEXT}>{t.rich('price.compare.age')}</p>
      </Block>
      <Block title={t.text('price.peer.title')}>
        <p className={TEXT}>{t.rich('price.peer.body')}</p>
        <p className={TEXT}>{t.rich('price.peer.needsCatalog')}</p>
      </Block>
      <Block title={t.text('price.odoo.title')}>
        <p className={TEXT}>{t.rich('price.odoo.intro')}</p>
        <HowItWorksTable
          caption={t.text('price.odoo.caption')}
          head={[t.text('price.odoo.head.item'), t.text('price.odoo.head.compares'), t.text('price.odoo.head.result')]}
          rows={ODOO_ROWS.map(({ key, id }) => ({
            id,
            cells: [codeName(key), t.rich(`price.odoo.${id}.compares`), t.rich(`price.odoo.${id}.result`)],
          }))}
        />
      </Block>
      <Block title={t.text('price.example.title')}>
        <p className={TEXT}>{t.rich('price.example.body')}</p>
      </Block>
    </Panel>
  );
}
