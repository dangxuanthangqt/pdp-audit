import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { loadOdooProduct } from '@/components/features/odoo-data/load-odoo-data';
import { OdooProductFields } from '@/components/features/odoo-data/odoo-product-fields';
import { OdooSourceLine } from '@/components/features/odoo-data/odoo-source-line';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { Panel } from '@/components/features/shared/panel';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ sku: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await params).sku };
}

export default async function OdooProductPage({ params }: Props) {
  const { sku } = await params;
  const loaded = await loadOdooProduct(sku);
  if (loaded.state !== 'ok') return <><PageHeader title={sku} /><LoadProblem problem={loaded} /></>;

  const p = loaded.data;
  const t = await getTranslations('sources.odooData');
  const tSection = await getTranslations('shell.sections');
  return (
    <>
      <PageHeader
        title={p.title}
        description={`SKU ${p.sku}`}
        crumbs={[
          { label: tSection('dashboard'), href: '/' },
          { label: tSection('sources'), href: '/sources' },
          { label: t('title'), href: '/sources/odoo' },
          { label: p.sku },
        ]}
      />
      <OdooSourceLine source={p.source} />
      <Panel title={t('detail.fields')} hint={t(p.active_online ? 'detail.online' : 'detail.offline')}>
        <OdooProductFields fields={p.fields} />
      </Panel>
      {p.components.length ? (
        <Panel title={t('detail.components')}>
          <ul className="flex flex-col divide-y divide-border text-sm">
            {p.components.map((c, i) => (
              <li key={`${c.sku}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 first:pt-0 last:pb-0">
                <span className="num wrap-anywhere">{c.sku}</span>
                <span className="num text-muted-foreground">{t('detail.qty', { qty: c.qty ?? '–' })}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}
