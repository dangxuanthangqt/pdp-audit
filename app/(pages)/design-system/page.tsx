import type { Metadata } from 'next';
import { PageHeader } from '@/components/shell/page-header';
import { AccentNextToStatus } from '@/components/features/design-system/accent-next-to-status';
import { ButtonStates } from '@/components/features/design-system/button-states';
import { CardAndListRow } from '@/components/features/design-system/card-and-list-row';
import { ColorSwatches } from '@/components/features/design-system/color-swatches';
import { ContrastTable } from '@/components/features/design-system/contrast-table';
import { DesignSystemSection } from '@/components/features/design-system/design-system-section';
import { DrawerAndToastDemo } from '@/components/features/design-system/drawer-and-toast-demo';
import { EmptyAndLoadingStates } from '@/components/features/design-system/empty-and-loading-states';
import { FilterBarDemo } from '@/components/features/design-system/filter-bar-demo';
import { FormControlStates } from '@/components/features/design-system/form-control-states';
import { Foundations } from '@/components/features/design-system/foundations';
import { JobProgressDemo, LightboxDemo } from '@/components/features/design-system/job-and-media-demo';
import { ModalPreview } from '@/components/features/design-system/modal-preview';
import { RaisedAndVivid } from '@/components/features/design-system/raised-and-vivid';
import { readDesignTokens } from '@/components/features/design-system/read-design-tokens';
import { StatusBadgeGallery } from '@/components/features/design-system/status-badge-gallery';
import { BulkBarDemo, TableDemo } from '@/components/features/design-system/table-and-bulk-demo';
import { TypeScale } from '@/components/features/design-system/type-scale';

// TEMPORARY review page for the D9 gate (phases 01–03); phase 03 added the table, filter, bulk bar, job, image and
// load-error blocks. Not in the nav, not handed to Vi; phase 11 deletes it with
// components/features/design-system/**. Assembled from the real components, never redrawn.

export const metadata: Metadata = { title: 'Design system', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function DesignSystemPage() {
  const tokens = readDesignTokens();
  return (
    <>
      <PageHeader title="Design system" description="Trang tạm để duyệt token và component trước khi làm lại từng màn. Chỉ chế độ sáng." />
      <div className="flex flex-col gap-10">
        <DesignSystemSection id="mau" title="Màu" note="Ô màu đọc thẳng từ styles/tokens.css. Màu nhấn Xanh lá chỉ tô nút chính và vài điểm nhỏ; link, mục đang chọn, viền focus là gần đen.">
          <ColorSwatches tokens={tokens} />
          <ContrastTable tokens={tokens} />
        </DesignSystemSection>
        <DesignSystemSection id="chu" title="Chữ" note="Một họ chữ Inter, có bộ tiếng Việt. Phân vai bằng cỡ và độ đậm.">
          <TypeScale />
        </DesignSystemSection>
        <DesignSystemSection id="nen-tang" title="Khoảng cách, bo góc, viền, bóng">
          <Foundations />
        </DesignSystemSection>
        <DesignSystemSection id="noi-va-gradient" title="Bề mặt nổi và gradient nhấn">
          <RaisedAndVivid />
        </DesignSystemSection>
        <DesignSystemSection id="nut" title="Nút">
          <ButtonStates />
          <AccentNextToStatus />
        </DesignSystemSection>
        <DesignSystemSection id="badge" title="Trạng thái">
          <StatusBadgeGallery />
        </DesignSystemSection>
        <DesignSystemSection id="o-nhap" title="Ô nhập, select, checkbox">
          <FormControlStates />
        </DesignSystemSection>
        <DesignSystemSection id="card" title="Card và dòng danh sách">
          <CardAndListRow />
        </DesignSystemSection>
        <DesignSystemSection id="bang" title="Bảng">
          <TableDemo />
        </DesignSystemSection>
        <DesignSystemSection id="loc" title="Lọc">
          <FilterBarDemo />
        </DesignSystemSection>
        <DesignSystemSection id="hang-loat" title="Thanh thao tác hàng loạt">
          <BulkBarDemo />
        </DesignSystemSection>
        <DesignSystemSection id="tien-do-job" title="Tiến độ job">
          <JobProgressDemo />
        </DesignSystemSection>
        <DesignSystemSection id="anh-lon" title="Ảnh lớn">
          <LightboxDemo />
        </DesignSystemSection>
        <DesignSystemSection id="hop-thoai" title="Hộp thoại">
          <ModalPreview />
        </DesignSystemSection>
        <DesignSystemSection id="lop-noi" title="Drawer và toast">
          <DrawerAndToastDemo />
        </DesignSystemSection>
        <DesignSystemSection id="rong" title="Rỗng, đang tải, lỗi">
          <EmptyAndLoadingStates />
        </DesignSystemSection>
      </div>
    </>
  );
}
