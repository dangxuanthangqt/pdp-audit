'use client';

import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { API } from '@/components/features/shared/api-client';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Select } from '@/components/ui/select';
import { AREAS, type Area } from '@/lib/domain/check-items';
import { REVIEW_STATUSES, STATUSES } from '@/lib/checks/model';
import { ExcelDownloadLink } from '@/components/features/shared/excel-download-link';

interface ReportFormProps {
  collections: readonly { handle: string; title: string }[];
  seasons: readonly { slug: string; occasion: string }[];
}

type Scope = 'all' | 'collection' | 'season';

/** The link that downloads the workbook (GET /api/export, same query keys as the listing filters). Pure: tested directly. */
export function exportHref(opts: { scope: Scope; collection: string; season: string; issues: boolean; area: string; status: string; review: string }): string {
  const q = new URLSearchParams();
  if (opts.scope === 'collection' && opts.collection) q.set('collection', opts.collection);
  if (opts.scope === 'season' && opts.season) q.set('season', opts.season);
  if (opts.issues) q.set('issues', '1');
  for (const key of ['area', 'status', 'review'] as const) if (opts[key]) q.set(key, opts[key]);
  const text = q.toString();
  return text ? `${API.export}?${text}` : API.export;
}

/** Filters for the Excel report. A plain download link is built from the choices, so nothing is lost if the download fails: retry the same link. */
export function ReportForm({ collections, seasons }: ReportFormProps) {
  const t = useTranslations('common');
  const tf = useTranslations('reports.form');
  const tArea = useTranslations('common.checkArea');
  const ids = { scope: useId(), collection: useId(), season: useId(), area: useId(), status: useId(), review: useId() };
  const [scope, setScope] = useState<Scope>('all');
  const [collection, setCollection] = useState('');
  const [season, setSeason] = useState('');
  const [issues, setIssues] = useState(false);
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('');
  const [review, setReview] = useState('');
  const href = useMemo(() => exportHref({ scope, collection, season, issues, area, status, review }), [scope, collection, season, issues, area, status, review]);
  // No '' option: an unpicked value matches nothing, so the button shows the muted placeholder (choice-controls.md "Select").
  const collectionOptions = useMemo(() => collections.map((c) => ({ value: c.handle, label: c.title })), [collections]);
  const seasonOptions = useMemo(() => seasons.map((s) => ({ value: s.slug, label: s.occasion })), [seasons]);
  const needsPick = (scope === 'collection' && !collection) || (scope === 'season' && !season);
  const label = 'w-fit text-sm font-medium text-foreground';

  return (
    <form onSubmit={(e) => e.preventDefault()} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.scope} className={label}>{tf('scope')}</label>
        <Select id={ids.scope} value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
          <option value="all">{tf('scopeAll')}</option>
          <option value="collection">{tf('scopeCollection')}</option>
          <option value="season">{tf('scopeSeason')}</option>
        </Select>
      </div>
      {scope === 'collection' ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.collection} className={label}>{tf('collection')}</label>
          <Combobox
            id={ids.collection}
            value={collection}
            onChange={setCollection}
            options={collectionOptions}
            placeholder={tf('collectionPlaceholder')}
            searchPlaceholder={tf('collectionSearch')}
            emptyText={tf('collectionEmpty')}
          />
        </div>
      ) : null}
      {scope === 'season' ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.season} className={label}>{tf('season')}</label>
          <Combobox
            id={ids.season}
            value={season}
            onChange={setSeason}
            options={seasonOptions}
            placeholder={tf('seasonPlaceholder')}
            searchPlaceholder={tf('seasonSearch')}
            emptyText={tf('seasonEmpty')}
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.area} className={label}>{tf('area')}</label>
        <Select id={ids.area} value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">{t('filter.all')}</option>
          {(Object.keys(AREAS) as Area[]).filter((k) => scope === 'season' || k !== 'season').map((k) => <option key={k} value={k}>{tArea(k)}</option>)}
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.status} className={label}>{tf('status')}</label>
        <Select id={ids.status} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('filter.all')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.review} className={label}>{tf('review')}</label>
        <Select id={ids.review} value={review} onChange={(e) => setReview(e.target.value)}>
          <option value="">{t('filter.all')}</option>
          <option value="blank">{tf('reviewBlank')}</option>
          {REVIEW_STATUSES.map((s) => <option key={s} value={s}>{t(`review.${s}`)}</option>)}
        </Select>
      </div>
      {/* One action row closes the form: the "issues only" choice, then the download (or what to pick first). */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-2 lg:col-span-3">
        <div className="-ml-3 flex items-center [&>label:first-child]:shrink-0">
          <Checkbox id="report-issues" aria-label={tf('issues')} checked={issues} onChange={(e) => setIssues(e.target.checked)} />
          <label htmlFor="report-issues" className={`${label} cursor-pointer text-pretty`}>{tf('issues')}</label>
        </div>
        {needsPick ? (
          <p className="text-sm text-foreground">{tf(scope === 'collection' ? 'pickCollection' : 'pickSeason')}</p>
        ) : (
          <ExcelDownloadLink href={href} label={tf('download')} variant="default" />
        )}
      </div>
    </form>
  );
}
