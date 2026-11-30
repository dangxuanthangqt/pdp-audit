import { useState, type ComponentProps } from 'react';
import { BulkActionBar } from '@/components/data-table/bulk-action-bar';
import { DataTable, createDataTableColumnHelper, type RowSelectionState } from '@/components/data-table/data-table';
import { StatusBadge } from '@/components/status/status-badge';
import { repeatRows } from './fixture-rows';

// JSX lives here so the test files themselves stay plain `.test.ts` (the suites' include globs match *.test.ts).
export type Row = ReturnType<typeof repeatRows>[number];

const col = createDataTableColumnHelper<Row>();
export const columns = col.columns([
  col.accessor('sku', { header: 'SKU', cell: (i) => <span className="num">{i.getValue()}</span> }),
  col.accessor('check_item', { header: 'Check' }),
  col.accessor('status', { header: 'Kết quả', cell: (i) => <StatusBadge status={i.getValue()} />, enableSorting: false }),
  col.accessor('reason', { header: 'Lý do' }),
]);

type TableProps = Partial<Omit<ComponentProps<typeof DataTable<Row>>, 'columns'>>;

export function TestTable({ data, ...rest }: TableProps) {
  return <DataTable<Row> data={data ?? repeatRows(20)} columns={columns} getRowId={(r) => r.id} label="Kết quả kiểm tra" {...rest} />;
}

/** A table whose rows can be filtered while rows are selected, wired to a BulkActionBar like a real page. */
export function FilterableSelectionDemo({ all, onAction, onSelection }: { all: Row[]; onAction: (selectedIds: string[]) => void; onSelection?: (s: RowSelectionState) => void }) {
  const [limit, setLimit] = useState(all.length);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const ids = Object.keys(selection).filter((id) => selection[id]);
  return (
    <>
      <button onClick={() => setLimit(5)}>Lọc 5 dòng</button>
      <button onClick={() => setLimit(all.length)}>Hiện tất cả</button>
      <TestTable
        data={all.slice(0, limit)}
        enableSelection
        rowSelection={selection}
        onRowSelectionChange={(next) => {
          setSelection(next);
          onSelection?.(next);
        }}
      />
      <BulkActionBar
        selectedCount={ids.length}
        actions={[{ id: 'ok', label: 'Đánh dấu Ổn', onAction: () => Promise.resolve(onAction(ids)) }]}
        onClear={() => setSelection({})}
      />
    </>
  );
}
