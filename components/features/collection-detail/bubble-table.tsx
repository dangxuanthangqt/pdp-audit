import Link from 'next/link';
import { formatTimestamp } from '@/components/features/shared/format';
import type { ChildRow } from '@/lib/views/types';

interface BubbleTableProps {
  items: readonly ChildRow[];
  source: 'page' | 'manual' | null;
  parentTitle: string;
}

/** "Bubble X on Y": the sub-collections shown as round links on the collection page, with their own counts once scanned. */
export function BubbleTable({ items, source, parentTitle }: BubbleTableProps) {
  if (!items.length) return null;
  return (
    <details open className="rounded-card border border-border bg-card p-4">
      <summary className="min-h-6 font-heading font-semibold text-foreground">
        Bubble trên trang {parentTitle} ({items.length})
        {source === 'manual' ? <span className="ml-2 text-sm font-normal text-foreground-muted">danh sách nhập tay từ collection_children.yaml, trang chưa được đọc</span> : null}
      </summary>
      <div className="relative mt-3 overflow-x-auto" role="region" aria-label="Bảng bubble (cuộn ngang nếu thiếu chỗ)" tabIndex={0}>
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">Bubble của collection {parentTitle}</caption>
          <thead>
            <tr className="border-b border-border-strong text-left font-heading text-xs text-foreground">
              <th scope="col" className="px-2 py-2">Bubble</th>
              <th scope="col" className="px-2 py-2">Collection</th>
              <th scope="col" className="px-2 py-2 text-right">Sản phẩm</th>
              <th scope="col" className="px-2 py-2 text-right">Lỗi</th>
              <th scope="col" className="px-2 py-2 text-right">Kiểm thủ công</th>
              <th scope="col" className="px-2 py-2 text-right">Ảnh chờ</th>
              <th scope="col" className="px-2 py-2">Lần quét cuối</th>
            </tr>
          </thead>
          <tbody>
            {items.map((k) => (
              <tr key={k.handle} className="border-b border-border">
                <td className="px-2 py-2">{k.label ?? '–'}</td>
                <td className="px-2 py-2">
                  <Link href={`/collections/${encodeURIComponent(k.handle)}`} className="num">
                    {k.handle}
                  </Link>
                </td>
                {k.scanned ? (
                  <>
                    <td className="num px-2 py-2 text-right">{k.products ?? 0}</td>
                    <td className="num px-2 py-2 text-right">{k.fail ?? 0}</td>
                    <td className="num px-2 py-2 text-right">{k.manual ?? 0}</td>
                    <td className="num px-2 py-2 text-right">{k.pending ?? 0}</td>
                    <td className="px-2 py-2">{formatTimestamp(k.last_scanned_at)}</td>
                  </>
                ) : (
                  <td colSpan={5} className="px-2 py-2 text-foreground-muted">
                    Chưa quét
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
