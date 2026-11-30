import Link from 'next/link';
import { ProgressBar } from '@/components/features/shared/progress-bar';
import { formatTimestamp } from '@/components/features/shared/format';
import { EnglishTerm, Panel } from '@/components/features/shared/panel';
import type { SeasonView } from '@/lib/views/types';

/** Part A: seasonal collections (home-page collections whose title or handle matches an occasion keyword). */
export function SeasonPartA({ view }: { view: SeasonView }) {
  const collections = view.season.collections;
  return (
    <Panel
      id="season-part-a"
      title={<>A. Collection theo mùa<EnglishTerm>Seasonal collections</EnglishTerm></>}
      hint={<span lang="en">title or handle matches: {view.keywords.join(', ')}</span>}
    >
      {collections.length ? (
        <div role="region" aria-label="Bảng collection theo mùa (cuộn ngang nếu thiếu chỗ)" tabIndex={0} className="relative overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <caption className="sr-only">Collection theo mùa của {view.title}</caption>
            <thead>
              <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
                <th scope="col" className="px-2 py-2">Collection</th>
                <th scope="col" className="px-2 py-2 text-right">Sản phẩm</th>
                <th scope="col" className="px-2 py-2 text-right">Lỗi</th>
                <th scope="col" className="px-2 py-2 text-right">Kiểm thủ công</th>
                <th scope="col" className="px-2 py-2">Done</th>
                <th scope="col" className="px-2 py-2">Lần quét cuối</th>
                <th scope="col" className="px-2 py-2">Danh sách sản phẩm</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.handle} className="border-b border-border">
                  <td className="px-2 py-2">
                    <Link href={`/collections/${encodeURIComponent(c.handle)}`} className="font-semibold">{c.title}</Link>
                    <span className="num ml-2 text-xs text-foreground-muted">{c.handle}</span>
                  </td>
                  <td className="num px-2 py-2 text-right">{c.products ?? ''}</td>
                  <td className="num px-2 py-2 text-right">{c.scanned ? c.fail : ''}</td>
                  <td className="num px-2 py-2 text-right">{c.scanned ? c.manual : ''}</td>
                  <td className="px-2 py-2">{c.loaded && c.products ? <ProgressBar done={c.done} total={c.products} label={`Tiến độ Done của ${c.title}`} /> : null}</td>
                  <td className="px-2 py-2 text-xs">{c.last_scanned_at ? formatTimestamp(c.last_scanned_at) : 'Chưa quét'}</td>
                  <td className="px-2 py-2 text-xs">{!c.loaded ? 'Chưa tải' : c.stale ? 'Cũ hơn 24 giờ' : 'Mới'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-foreground-body">Không có collection nào có tên hoặc handle khớp từ khóa của mùa này (config/seasons.yaml).</p>
      )}
    </Panel>
  );
}
