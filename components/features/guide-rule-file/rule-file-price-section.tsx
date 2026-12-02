import { Panel } from '@/components/features/shared/panel';
import { PRICE_METHODS } from '@/lib/rules/standard/schemas-product-type-price';
import { FieldTable } from './field-table';
import { fieldRows } from './field-rows';
import { Block, TEXT } from './rule-file-guide-layout';
import { codeName, guideRuleFileText } from './rule-file-guide-text';

/** §3: one small table per price method (the fields differ by method), each with what the method is for. */
export async function RuleFilePriceSection() {
  const t = await guideRuleFileText();
  return (
    <Panel id="price" title={t.text('parts.price')}>
      <p className={TEXT}>{t.rich('price.intro')}</p>
      {PRICE_METHODS.map((method) => (
        <Block key={method} title={<>{codeName(JSON.stringify(method))} · {t.app(`rules.labels.priceMethod.${method}`)}</>}>
          <p className={TEXT}>{t.rich(`price.${method}`)}</p>
          <FieldTable caption={t.text('price.caption', { method })} rows={fieldRows('product-type', method)} />
        </Block>
      ))}
    </Panel>
  );
}
