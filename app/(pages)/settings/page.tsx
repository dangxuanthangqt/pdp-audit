import { LoadProblem } from '@/components/features/shared/load-problem';
import { loadSettings } from '@/components/features/settings/load-settings';
import { SettingsPanels } from '@/components/features/settings/settings-view';
import { PageHeader } from '@/components/shell/page-header';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cài đặt' };

export default async function SettingsPage() {
  const loaded = await loadSettings();
  const header = <PageHeader title="Cài đặt" description="Cấu hình đang dùng, chỉ xem. Không chỉnh quy tắc ở đây." />;
  if (loaded.state !== 'ok') return <>{header}<LoadProblem problem={loaded} /></>;
  return <>{header}<SettingsPanels view={loaded.data} /></>;
}
