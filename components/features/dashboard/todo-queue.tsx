import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Panel } from '@/components/features/shared/panel';
import { STATUS_META } from '@/lib/ui/status-meta';
import { cn } from '@/lib/ui/cn';
import type { Dashboard } from '@/lib/views/types';
import { CountUpNumber } from './count-up-number';
import { FinalValue } from './final-value';

interface Todo {
  label: string;
  hint?: string;
  value: number;
  href: string;
  icon: LucideIcon;
  tone: string;
}

/**
 * "Việc cần làm" (mock .todo): one link per thing Vi still has to look at, with its count. Labels are the old tile labels
 * (E2E reads them inside the "Số liệu tổng" region with the number <p> just before each label <p>); grid placement puts the
 * count on the right. "Review đang chờ sửa" of the mock is not repeated here: it is the "Cần sửa" tile beside it.
 */
export function TodoQueue({ tiles }: { tiles: Dashboard['tiles'] }) {
  const items: Todo[] = [
    {
      label: 'Có dòng Lỗi',
      hint: 'Sửa trên site hoặc đánh dấu quy tắc sai',
      value: tiles.fail,
      href: '/collections?scanned=1',
      icon: STATUS_META.FAIL.icon,
      tone: STATUS_META.FAIL.tone,
    },
    {
      label: 'Có dòng Kiểm thủ công',
      hint: 'Quy tắc không tự kết luận được',
      value: tiles.manual,
      href: '/collections?scanned=1',
      icon: STATUS_META.MANUAL.icon,
      tone: STATUS_META.MANUAL.tone,
    },
    {
      label: 'Có dòng Thiếu tham chiếu',
      hint: 'Nạp lại file Odoo ở Nguồn dữ liệu',
      value: tiles.no_reference,
      href: '#missing-references',
      icon: STATUS_META.NO_REFERENCE.icon,
      tone: STATUS_META.NO_REFERENCE.tone,
    },
    {
      label: 'Kiểm tra ảnh đang chờ',
      value: tiles.pending_images,
      href: '/image-check',
      icon: STATUS_META.PENDING.icon,
      tone: STATUS_META.PENDING.tone,
    },
  ];
  return (
    <Panel id="todo-queue" title="Việc cần làm" className="dash-enter dash-i-5 self-start">
      <ul className="-mx-2 flex flex-col gap-1">
        {items.map(({ label, hint, value, href, icon: Icon, tone }) => (
          <li key={label}>
            <Link
              href={href}
              className="dash-lift grid min-h-14 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-2xl p-2 text-foreground hover:bg-item-hover"
            >
              <span className={cn('col-start-1 row-span-2 row-start-1 flex size-9 items-center justify-center rounded-xl', tone)}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <p
                className={cn(
                  'num col-start-3 row-span-2 row-start-1 min-w-11 rounded-full px-2.5 py-0.5 text-center text-sm font-semibold tabular-nums',
                  tone,
                )}
              >
                <CountUpNumber value={value} />
              </p>
              <p className={cn('col-start-2 row-start-1 font-semibold text-pretty', !hint && 'row-span-2')}>{label}</p>
              {hint ? <span className="col-start-2 row-start-2 text-xs text-pretty text-muted-foreground">{hint}</span> : null}
              <FinalValue value={value} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
