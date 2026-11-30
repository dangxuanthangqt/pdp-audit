import type { ComponentProps } from 'react';
import { DataTable, createDataTableColumnHelper } from '@/components/data-table/data-table';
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
