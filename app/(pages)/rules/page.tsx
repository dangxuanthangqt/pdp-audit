import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadRulesView } from '@/components/features/rules-reports/load-rules';
import { RulesViewer } from '@/components/features/rules-reports/rules-viewer';
import { Banner } from '@/components/shell/banner';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quy tắc' };

export default async function RulesPage() {
  const loaded = await loadRulesView();
  const header = <PageHeader title="Quy tắc" description="Các file YAML đang dùng để check. Chỉ xem: muốn đổi rule thì sửa file rồi tải lại trang." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;

  const invalid = loaded.data.filter((f) => f.errors.length > 0).length;
  return (
    <>
      {header}
      {invalid ? (
        <Banner variant="error" title={`${invalid} file luật đang sai định dạng`}>
          Quét và kiểm tra sẽ không chạy cho đến khi các file hợp lệ. Chi tiết nằm trong từng file bên dưới.
        </Banner>
      ) : null}
      <RulesViewer files={loaded.data} />
    </>
  );
}
