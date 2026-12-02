import { getTranslations } from 'next-intl/server';
import { Panel } from '@/components/features/shared/panel';
import { GuideScreenItemList, type GuideListContext } from './guide-screen-item-list';
import { GUIDE_SECTION_IDS, type GuidePart, type GuideSectionId, type GuideSections, type GuideTable } from './guide-screen-spec-types';
import { guideTextKey, uiLabelNode } from './guide-screen-ui-label';

const H3 = 'text-base font-semibold text-heading';
const H4 = 'text-sm font-semibold text-heading';

/** One table of "Các cột trong bảng": its name (UI text, or the guide's own heading, or none) and the rows of its columns. */
async function GuideScreenTable({ table, context, heading }: { table: GuideTable; context: GuideListContext; heading: 'h3' | 'h4' }) {
  const t = await getTranslations();
  const prefix = context.path.replace(/columns$/, '');
  const ownKey = guideTextKey(context.namespace, `${prefix}tables.${table.id}`);
  const title = table.title ? await uiLabelNode(table.title) : t.has(ownKey) ? t(ownKey) : null;
  const Heading = heading;
  return (
    <div className="flex flex-col gap-2">
      {title ? <Heading className={heading === 'h3' ? H3 : H4}>{title}</Heading> : null}
      <GuideScreenItemList items={table.items} context={context} />
    </div>
  );
}

/** Rows of one section, or its tables (each under its own heading). */
function GuideScreenSectionContent({ sections, id, context, tableHeading }: {
  sections: GuideSections;
  id: GuideSectionId;
  context: GuideListContext;
  tableHeading: 'h3' | 'h4';
}) {
  if (id === 'columns') {
    return (
      <div className="flex flex-col gap-5">
        {(sections.columns ?? []).map((table) => (
          <GuideScreenTable key={table.id} table={table} context={{ ...context, path: `${context.path}columns` }} heading={tableHeading} />
        ))}
      </div>
    );
  }
  return <GuideScreenItemList items={sections[id] ?? []} context={{ ...context, path: `${context.path}${id}` }} />;
}

/** A top-level section of a guide page: one card (h2, anchor = section id). Nothing when the section has no rows. */
export async function GuideScreenSectionPanel({ sections, id, context }: { sections: GuideSections; id: GuideSectionId; context: GuideListContext }) {
  if (!sections[id]?.length) return null;
  const t = await getTranslations('guide.screenPage.sections');
  return (
    <Panel id={id} title={t(id)}>
      <GuideScreenSectionContent sections={sections} id={id} context={{ ...context, path: '' }} tableHeading="h3" />
    </Panel>
  );
}

/** A part of a page with tabs (a Rules tab): one card (h2 = tab name), its sections as h3 with their own anchors. */
export async function GuideScreenPartPanel({ part, context }: { part: GuidePart; context: GuideListContext }) {
  const t = await getTranslations('guide.screenPage.sections');
  const ids = GUIDE_SECTION_IDS.filter((id): id is Exclude<GuideSectionId, 'purpose'> => id !== 'purpose' && !!part.sections[id]?.length);
  return (
    <Panel id={part.id} title={await uiLabelNode(part.label)}>
      <div className="flex flex-col gap-6">
        {ids.map((id) => (
          <section key={id} aria-labelledby={`${part.id}-${id}`} className="flex flex-col gap-2">
            <h3 id={`${part.id}-${id}`} className={`${H3} scroll-mt-20`}>{t(id)}</h3>
            <GuideScreenSectionContent sections={part.sections} id={id} context={{ ...context, path: `${part.messageKey}.` }} tableHeading="h4" />
          </section>
        ))}
      </div>
    </Panel>
  );
}
