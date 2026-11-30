import Link from 'next/link';
import { Banner } from '@/components/shell/banner';
import { formatDay, percent } from '@/components/features/shared/format';
import { JobLauncher } from '@/components/features/shared/job-launcher';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import type { SeasonPanel as SeasonPanelData, SeasonSummary } from '@/lib/views/types';

function CollectionsCell({ s }: { s: SeasonSummary }) {
  return (
    <details>
      <summary className="min-h-6">
        {s.collections.length} collection
        {s.pdps ? ` (${s.pdps} PDP, ${s.fail} lỗi, ${percent(s.done, s.pdps)}% đã Done)` : ''}
        {s.not_loaded ? <span className="ml-1 text-xs text-foreground-muted">· {s.not_loaded} chưa tải danh sách</span> : null}
      </summary>
      <ul className="mt-1 flex flex-col gap-0.5 text-xs">
        {s.collections.length ? (
          s.collections.map((c) => (
            <li key={c.handle}>
              <Link href={`/collections/${encodeURIComponent(c.handle)}`} className="underline">{c.title}</Link>
              {c.scanned ? ` · ${c.products ?? 0} sản phẩm, ${c.fail} lỗi, ${c.done} Done` : <span className="text-foreground-muted"> · chưa quét</span>}
            </li>
          ))
        ) : (
          <li className="text-foreground-muted">Không có collection nào khớp</li>
        )}
      </ul>
    </details>
  );
}

interface SeasonPanelProps {
  panel: SeasonPanelData;
  jobDisabledReason?: string;
}

/**
 * "Priority – upcoming seasons": each dated occasion in the look-ahead window with Part A (collections) and Part B (Odoo
 * SKUs not in one). The page only reads the holiday cache (decision 2); a stale cache shows "Lịch lễ cũ" with the job.
 */
export function SeasonPanel({ panel, jobDisabledReason }: SeasonPanelProps) {
  const sources = [...panel.web_sources, 'calendar rules'].join(', ');
  const refresh = <JobLauncher type="holidays" label="Làm mới lịch lễ" icon="calendar" variant="secondary" disabledReason={jobDisabledReason} />;
  return (
    <Panel
      id="season-panel"
      title={<>Ưu tiên mùa sắp tới<EnglishTerm>Priority – upcoming seasons</EnglishTerm></>}
      hint={`${panel.lookahead} ngày tới`}
      actions={panel.calendar_stale ? undefined : refresh}
    >
      {panel.calendar_stale ? (
        <Banner variant="warning" title="Lịch lễ cũ" action={refresh}>
          {panel.fetched_at ? `Lấy lần cuối ngày ${formatDay(panel.fetched_at)}; ngày của các dịp có thể đã đổi hoặc thiếu năm tới.` : 'Chưa lấy lịch lễ lần nào.'}{' '}
          Làm mới lịch lễ để cập nhật ngày các dịp.
        </Banner>
      ) : null}
      <p className="text-xs text-foreground-muted">
        Nguồn: <span lang="en">{sources}</span>
        {panel.fetched_at ? `, lấy ngày ${formatDay(panel.fetched_at)}` : ''}
      </p>
      {panel.errors.length ? (
        <Banner variant="warning" title="Một số ngày lễ chưa lấy được">
          <span lang="en">{panel.errors.join('; ')}</span>
        </Banner>
      ) : null}
      {panel.rows.length ? (
        <div role="region" aria-label="Bảng mùa sắp tới (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <caption className="sr-only">Các dịp sắp tới trong {panel.lookahead} ngày</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                <th scope="col" className="px-2 py-2">Dịp</th>
                <th scope="col" className="px-2 py-2">Ngày</th>
                <th scope="col" className="px-2 py-2">Còn</th>
                <th scope="col" className="px-2 py-2">Collection theo mùa</th>
                <th scope="col" className="px-2 py-2">Chưa nằm trong collection (Odoo)</th>
              </tr>
            </thead>
            <tbody>
              {panel.rows.map(({ u, s, date_label, when, label }) => (
                <tr key={s.slug} className="border-b border-border align-top">
                  <td className="px-2 py-2 font-semibold">
                    <Link href={`/season/${encodeURIComponent(s.slug)}`}>{label}</Link>
                  </td>
                  <td className="px-2 py-2" title={`Nguồn: ${u.source}${u.other_sources ? `. Nguồn khác: ${u.other_sources}` : ''}`}>
                    {date_label}
                    {u.other_sources ? <span lang="en" className="block text-xs text-foreground-muted">other source: {u.other_sources}</span> : null}
                  </td>
                  <td className="px-2 py-2 text-xs">{when}</td>
                  <td className="px-2 py-2"><CollectionsCell s={s} /></td>
                  <td className="px-2 py-2">
                    <Link href={`/season/${encodeURIComponent(s.slug)}`} className="num">{s.part_b}</Link>
                    {s.not_loaded || s.stale ? <span className="ml-1 text-xs text-foreground-muted" title="Có danh sách collection chưa tải hoặc cũ hơn 24 giờ: mở trang mùa và bấm Làm mới">(xấp xỉ)</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Không có dịp nào có ngày trong {panel.lookahead} ngày tới.</p>
      )}
      {panel.undated.length ? (
        <p className="text-sm">
          <b>Dịp chưa có ngày, cần kiểm tra:</b> <span lang="en">{panel.undated.join(', ')}</span> (không nguồn nào trả ngày cho năm nay hoặc năm sau).
        </p>
      ) : null}
    </Panel>
  );
}
