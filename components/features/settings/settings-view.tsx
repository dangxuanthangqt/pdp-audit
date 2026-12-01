import { CheckCircle2, CircleSlash, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Panel } from '@/components/features/shared/panel';
import { Banner } from '@/components/shell/banner';
import { RuleErrorsPanel } from '@/components/shell/rule-errors-panel';
import { BackupButton } from './backup-button';
import type { SecretHeaderState, SettingsView } from './load-settings';

/**
 * Label / value pair (description-list.md). The layout follows the width of the <dl> (@container), not the screen:
 * stacked under 384px, a 7rem label column from 384px, 12rem from 576px. `pair` keeps two equal columns below 576px
 * (the Odoo column map: both sides are short codes, stacking would double the block's height).
 */
function Row({ term, children, pair = false }: { term: string; children: ReactNode; pair?: boolean }) {
  const columns = pair
    ? 'grid-cols-2 gap-4 @xl:grid-cols-[12rem_minmax(0,1fr)] @xl:gap-6'
    : 'gap-0.5 @sm:grid-cols-[7rem_minmax(0,1fr)] @sm:gap-6 @xl:grid-cols-[12rem_minmax(0,1fr)]';
  return (
    <div className={`grid items-baseline border-b border-border py-2.5 text-sm last:border-b-0 ${columns}`}>
      <dt className="min-w-0 wrap-anywhere text-muted-foreground">{term}</dt>
      <dd className="min-w-0 font-medium wrap-anywhere text-foreground">{children}</dd>
    </div>
  );
}

const DL = '@container';

const SECRET: Record<SecretHeaderState, { icon: typeof CheckCircle2; label: string; tone: string }> = {
  configured: { icon: CheckCircle2, label: 'Đã cấu hình', tone: 'text-status-pass' },
  not_set: { icon: CircleSlash, label: 'Chưa cấu hình', tone: 'text-status-skipped' },
  invalid: { icon: XCircle, label: 'Có cấu hình nhưng sai định dạng', tone: 'text-status-fail' },
};

/** Settings are read-only here: values come from the environment (.env) and the rules in the database. The secret header shows only its state. */
export function SettingsPanels({ view }: { view: SettingsView }) {
  const secret = SECRET[view.secretHeader];
  const SecretIcon = secret.icon;
  return (
    <>
      <Panel title="Kết nối" id="settings-connection">
        <dl className={DL}>
          <Row term="URL cửa hàng"><span className="num">{view.storeUrl}</span></Row>
          <Row term="Tốc độ gọi tối đa"><span className="num">{view.requestsPerSecond}</span> request mỗi giây (lovepop.com từng trả 429 khi gọi nhanh hơn)</Row>
          <Row term="Giữ HTML trang PDP"><span className="num">{view.pdpHtmlMaxAgeHours}</span> giờ trước khi tải lại</Row>
          <Row term="Secret header Cloudflare">
            <span className={`inline-flex items-center gap-1.5 font-medium ${secret.tone}`}>
              <SecretIcon aria-hidden="true" className="size-4" />
              {secret.label}
            </span>
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Chỉ hiện trạng thái; giá trị đặt trong biến môi trường CF_SECRET_HEADER_NAME / CF_SECRET_HEADER_VALUE và không bao giờ hiện hay ghi log.</span>
          </Row>
        </dl>
      </Panel>
      <Panel title="Máy này" id="settings-machine">
        <dl className={DL}>
          <Row term="Múi giờ"><span className="num">{view.timezone}</span> (ngày lễ và cửa sổ 90 ngày tính theo múi giờ này)</Row>
          <Row term="Thư mục dữ liệu"><span className="num">{view.dataDir}</span></Row>
          <Row term="File database"><span className="num">{view.dbFile}</span></Row>
        </dl>
      </Panel>
      <Panel title="Sao lưu" hint="data/backups, giữ các bản mới nhất" id="settings-backup">
        <BackupButton />
      </Panel>
      <Panel title="Cột trong file Odoo" hint="Bảng cột Odoo trong CSDL, chỉ đọc" id="settings-odoo-columns">
        {view.odooColumns ? (
          <dl lang="en" className={DL}>
            {view.odooColumns.map(([field, column]) => (
              <Row key={field} term={field} pair><span className="num">{column}</span></Row>
            ))}
          </dl>
        ) : (
          <Banner variant="error" title="Không đọc được vì bảng cột Odoo trong CSDL đang lỗi. Xem chi tiết ở trang Quy tắc." />
        )}
      </Panel>
      {view.thresholds ? (
        <Panel title="Ngưỡng chung" hint="Quy tắc trong CSDL, chỉ đọc" id="settings-thresholds">
          <dl className={DL}>
            <Row term="old_sku_max"><span className="num">{view.thresholds.oldSkuMax ?? '–'}</span> (SKU có phần số ≤ giá trị này là SKU cũ)</Row>
            <Row term="wreath_new_min"><span className="num">{view.thresholds.wreathNewMin ?? '–'}</span> (wreath từ số CP này là giá mới)</Row>
          </dl>
        </Panel>
      ) : null}
      {view.ruleErrors.length ? <RuleErrorsPanel lines={view.ruleErrors} /> : null}
    </>
  );
}
