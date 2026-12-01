'use client';

import { useState } from 'react';
import { DataTable, createDataTableColumnHelper, type RowSelectionState } from '@/components/data-table/data-table';
import { StatusBadge } from '@/components/status/status-badge';
import type { CheckStatus } from '@/lib/ui/status-meta';

// The project's list row IS the DataTable row (components/data-table, rebuilt in phase 03). Shown live with a few edge-case
// rows (S8: long Vietnamese name, $0, long SKU) so the new tokens can be judged on the real component.

export interface DemoRow {
  id: string;
  sku: string;
  title: string;
  price: string;
  status: CheckStatus;
}

export const DEMO_ROWS: DemoRow[] = [
  { id: '1', sku: 'LP-10293-XMAS-25', title: 'Thiệp pop-up Ông già Noel cưỡi tuần lộc', price: '$15.99', status: 'PASS' },
  { id: '2', sku: 'LP-20871-THANKS-LONG-SKU-0042', title: 'Bộ thiệp Lễ Tạ ơn những chú gà tây vui nhộn, hộp 12 chiếc kèm phong bì in hoạ tiết lá phong', price: '$64.00', status: 'FAIL' },
  { id: '3', sku: 'LP-00017', title: 'Hoa giấy Petal Pressed', price: '$0.00', status: 'MANUAL' },
  { id: '4', sku: 'LP-55120-HNY', title: 'Thiệp chúc mừng năm mới', price: '$12.99', status: 'NO_REFERENCE' },
];

const col = createDataTableColumnHelper<DemoRow>();
export const demoColumns = col.columns([
  col.accessor('sku', { header: 'SKU', cell: (i) => <code className="text-xs">{i.getValue()}</code> }),
  col.accessor('title', { header: 'Sản phẩm' }),
  col.accessor('price', { header: 'Giá', cell: (i) => <span className="num">{i.getValue()}</span> }),
  col.accessor('status', { header: 'Kết quả', cell: (i) => <StatusBadge status={i.getValue()} size="sm" />, enableSorting: false }),
]);

/** Stable row id (module level, as the DataTable contract asks). */
export const demoRowId = (r: DemoRow): string => r.id;
export const demoRowLabel = (r: DemoRow): string => r.title;

export function ListRowTableDemo() {
  const [selection, setSelection] = useState<RowSelectionState>({ '2': true });
  return (
    <DataTable<DemoRow>
      data={DEMO_ROWS}
      columns={demoColumns}
      getRowId={demoRowId}
      getRowLabel={demoRowLabel}
      label="Bảng mẫu kết quả kiểm tra"
      enableSelection
      rowSelection={selection}
      onRowSelectionChange={setSelection}
      columnWidths={{ sku: '15rem', title: '22rem', price: '6rem', status: '10rem' }}
    />
  );
}
