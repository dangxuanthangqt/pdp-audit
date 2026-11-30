import { PageHeader } from '@/components/shell/page-header';
import { EmptyState } from '@/components/ui/empty-state';

// Placeholder: phase 08 builds the Dashboard inside the shell.
export default function HomePage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Tổng quan kết quả kiểm tra PDP." />
      <EmptyState title="Dashboard đang được xây dựng" description="Trang này sẽ hiển thị khi phase 08 hoàn tất. Health check: /api/health" />
    </>
  );
}
