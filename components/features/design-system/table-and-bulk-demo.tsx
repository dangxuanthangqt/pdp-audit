'use client';

import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { BulkActionBar } from '@/components/data-table/bulk-action-bar';
import { DataTable, type RowSelectionState } from '@/components/data-table/data-table';
import { DemoCard, StateExample } from './design-system-section';
import { DEMO_ROWS, demoColumns, demoRowId, demoRowLabel, type DemoRow } from './list-row-table-demo';

// The real DataTable and BulkActionBar with fixed in-page rows (the same sample rows as the list-row demo). The bulk action
// only resolves locally: nothing is sent anywhere.

const EMPTY: DemoRow[] = [];
const WIDTHS = { sku: '15rem', title: '22rem', price: '6rem', status: '10rem' };

export function TableDemo() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <DemoCard title="Bảng: sắp xếp, chọn dòng, tên dài">
        <DataTable<DemoRow> data={DEMO_ROWS} columns={demoColumns} getRowId={demoRowId} getRowLabel={demoRowLabel} label="Bảng mẫu có chọn dòng" enableSelection columnWidths={WIDTHS} />
      </DemoCard>
      <DemoCard title="Bảng rỗng">
        <StateExample label="Giữ hàng tiêu đề, một dòng chữ mờ, ẩn chọn tất cả" className="items-stretch">
          <DataTable<DemoRow> data={EMPTY} columns={demoColumns} getRowId={demoRowId} label="Bảng mẫu không có dòng" enableSelection columnWidths={WIDTHS} />
        </StateExample>
      </DemoCard>
    </div>
  );
}

export function BulkBarDemo() {
  const [selection, setSelection] = useState<RowSelectionState>({ '1': true, '3': true });
  const count = Object.values(selection).filter(Boolean).length;
  return (
    <DemoCard title="Thanh thao tác hàng loạt: hiện khi có dòng được chọn" className="min-w-0">
      <DataTable<DemoRow>
        data={DEMO_ROWS}
        columns={demoColumns}
        getRowId={demoRowId}
        getRowLabel={demoRowLabel}
        label="Bảng mẫu có dòng đang chọn"
        enableSelection
        rowSelection={selection}
        onRowSelectionChange={setSelection}
        columnWidths={WIDTHS}
      />
      <BulkActionBar
        selectedCount={count}
        actions={[{ id: 'done', label: `Đánh dấu Done (${count} sản phẩm)`, icon: CheckCircle2, variant: 'default', onAction: () => Promise.resolve() }]}
        onClear={() => setSelection({})}
      />
    </DemoCard>
  );
}
