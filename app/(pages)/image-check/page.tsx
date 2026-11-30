import { AccuracyTable } from '@/components/features/image-check/accuracy-table';
import { ImageCheckWorkflow } from '@/components/features/image-check/image-check-workflow';
import { loadImageCheck } from '@/components/features/image-check/load-image-check';
import { LoadProblem } from '@/components/features/shared/load-problem';
import { PageHeader } from '@/components/shell/page-header';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Kiểm tra ảnh' };

export default async function ImageCheckPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const requested = (await searchParams).collection;
  const loaded = await loadImageCheck(typeof requested === 'string' ? requested : undefined);
  const header = (
    <PageHeader
      title="Kiểm tra ảnh"
      description="So ảnh sản phẩm với tiêu đề, mô tả, Cover/Inside và cấu hình. Claude Code chấm; app chuẩn bị dữ liệu và lưu kết quả."
    />
  );
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const { collections, initial, accuracy } = loaded.data;
  return (
    <>
      {header}
      {initial === null ? (
        <EmptyState title="Chưa có collection nào được quét" description="Quét một collection ở trang Nguồn dữ liệu · Jobs trước, rồi quay lại đây để chuẩn bị ảnh." />
      ) : (
        <ImageCheckWorkflow collections={collections} initial={initial} />
      )}
      <AccuracyTable rows={accuracy} />
    </>
  );
}
