'use client';

import { FileInput } from 'lucide-react';
import { useMemo, useState } from 'react';
import { importImageResults } from '@/components/features/shared/api-client';
import { formatTimestamp } from '@/components/features/shared/format';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { useToast } from '@/components/ui/toast';
import type { BatchSummary } from './image-check-api';
import { ImportOutcome } from './import-outcome';
import { ImportRefusal } from './import-refusal';
import { StepPanel } from './step-panel';
import { useImageJob } from './use-image-job';

interface ImportStepProps {
  collection: string;
  batch: BatchSummary | null;
  /** The import job ended: stored results change the progress and the product rows. */
  onFinished: () => void;
}

const ALL_FILES = '';

/** Step 3: store what Claude Code wrote (job image-import). All results files together, or one file. All or nothing. */
export function ImportStep({ collection, batch, onFinished }: ImportStepProps) {
  const { toast } = useToast();
  const [file, setFile] = useState(ALL_FILES);
  const [requesting, setRequesting] = useState(false);
  const { running, follow, settled, panel } = useImageJob({ onSettled: onFinished, ownsFailure: true });
  const results = useMemo(() => batch?.results ?? [], [batch]);
  const fileOptions = useMemo(
    () => [{ value: ALL_FILES, label: `Tất cả ${results.length} file` }, ...results.map((r) => ({ value: r.file, label: `${r.file} · ${formatTimestamp(r.modified_at)}` }))],
    [results],
  );
  const chosen = results.some((r) => r.file === file) ? file : ALL_FILES;

  async function start() {
    setRequesting(true);
    try {
      const ticket = await importImageResults(collection, chosen === ALL_FILES ? undefined : chosen);
      follow(ticket.id);
      toast({ title: ticket.existing ? `Đang có job nhập #${ticket.id} cho collection này, theo dõi job đó` : `Đã xếp job nhập #${ticket.id}: ${collection}`, variant: 'info' });
    } catch (e) {
      toast({ title: 'Không tạo được job nhập', description: e instanceof Error ? e.message : undefined, variant: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  return (
    <StepPanel step={3} title="Nhập kết quả" state={results.length ? `${results.length} file kết quả` : 'Chưa có file kết quả'} done={settled?.status === 'done'}>
      <p className="max-w-prose text-sm text-pretty text-foreground">
        App đọc <code>ai-queue/{collection}/results/*.json</code>, kiểm tra từng file rồi lưu. Một lỗi trong bất kỳ file nào thì không lưu gì cả.
      </p>
      {results.length > 1 ? (
        <div className="flex w-full max-w-md flex-col gap-1.5">
          <label htmlFor="image-results-file" className="text-sm font-medium text-foreground">File nhập</label>
          <Combobox
            id="image-results-file"
            value={chosen}
            onChange={setFile}
            options={fileOptions}
            searchPlaceholder="Tìm file"
            emptyText="Không tìm thấy file nào"
            disabled={running}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button loading={requesting} disabled={running || results.length === 0} onClick={() => void start()}>
          {requesting ? null : <FileInput aria-hidden="true" />}
          Nhập kết quả
        </Button>
        {results.length === 0 ? <p className="text-sm text-pretty text-muted-foreground">Chạy bước 2 xong thì file kết quả xuất hiện ở đây.</p> : null}
      </div>
      {panel}
      {settled?.status === 'failed' ? <ImportRefusal error={settled.error ?? 'Job nhập thất bại, không có thông báo lỗi.'} /> : null}
      {settled?.status === 'done' ? <ImportOutcome result={settled.result} /> : null}
    </StepPanel>
  );
}
