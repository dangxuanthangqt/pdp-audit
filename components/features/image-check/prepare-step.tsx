'use client';

import { PackageOpen } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { prepareImageCheck, type ImagePreparePayload } from '@/components/features/shared/api-client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { BatchSummary } from './batch-summary';
import type { BatchSummary as Batch } from './image-check-api';
import { PrepareOutcome } from './prepare-outcome';
import { StepPanel } from './step-panel';
import { useImageJob } from './use-image-job';
import type { ImageCheckCollection } from './load-image-check';

interface PrepareStepProps {
  collections: readonly ImageCheckCollection[];
  collection: string;
  onCollection: (handle: string) => void;
  batch: Batch | null;
  /** The prepare job ended: the batch folder and the progress changed. */
  onFinished: () => void;
}

const LIMIT_MAX = 10_000;
const SENTIMENT = [['all', 'Tất cả'], ['only', 'Chỉ sentiment'], ['exclude', 'Bỏ sentiment']] as const;
const ONLY_CHANGED = 'Chỉ sản phẩm chưa check hoặc đã đổi từ lần check trước';
const BUBBLES = 'Gồm cả các bubble của collection';
/** One label style for every field and checkbox of the form (the project's "Thu gọn các dòng đạt" label). */
const FIELD_LABEL = 'text-sm font-medium text-foreground';

/** Step 1: choose what to check and write the batch folder (job image-prepare). The typed values stay when the API refuses. */
export function PrepareStep({ collections, collection, onCollection, batch, onFinished }: PrepareStepProps) {
  const { toast } = useToast();
  const [bubbles, setBubbles] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [sentiment, setSentiment] = useState<ImagePreparePayload['sentiment']>('all');
  const [limit, setLimit] = useState('');
  const [limitError, setLimitError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const collectionOptions = useMemo(() => collections.map((c) => ({ value: c.handle, label: `${c.title} (${c.handle}) · ${c.products} sản phẩm` })), [collections]);
  const { running, follow, reset, settled, panel } = useImageJob({ onSettled: onFinished });

  /** The outcome shown belongs to the collection it was prepared for: a new collection starts clean. */
  function changeCollection(handle: string) {
    reset();
    onCollection(handle);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const max = limit.trim() === '' ? null : Number(limit);
    if (max !== null && (!Number.isInteger(max) || max < 1 || max > LIMIT_MAX)) {
      setLimitError(`Số sản phẩm tối đa là số nguyên từ 1 đến ${LIMIT_MAX.toLocaleString('en-US')}, hoặc để trống.`);
      return;
    }
    setLimitError(null);
    setRequesting(true);
    try {
      const ticket = await prepareImageCheck({ collection, bubbles, onlyChanged, sentiment, limit: max });
      follow(ticket.id);
      toast({ title: ticket.existing ? `Đang có job chuẩn bị #${ticket.id} cho collection này, theo dõi job đó` : `Đã xếp job chuẩn bị #${ticket.id}: ${collection}`, variant: 'info' });
    } catch (e) {
      toast({ title: 'Không tạo được job chuẩn bị', description: e instanceof Error ? e.message : undefined, variant: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  return (
    <StepPanel step={1} title="Chuẩn bị" state={batch?.manifest ? 'Đã có batch' : 'Chưa chuẩn bị'} done={batch?.manifest != null}>
      <p className="max-w-prose text-sm text-pretty text-foreground">
        Chọn phạm vi rồi bấm Chuẩn bị: app tải ảnh sản phẩm về thư mục <code>ai-queue/</code> và viết manifest cho Claude Code.
      </p>
      <form onSubmit={(e) => void submit(e)} noValidate aria-label="Phạm vi chuẩn bị" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:min-w-64 sm:flex-1 sm:max-w-md">
            <label htmlFor="image-collection" className={FIELD_LABEL}>Collection</label>
            <Combobox
              id="image-collection"
              value={collection}
              onChange={changeCollection}
              options={collectionOptions}
              placeholder="Chưa có collection"
              searchPlaceholder="Tìm collection"
              emptyText="Không tìm thấy collection nào"
              disabled={running}
            />
          </div>
          <div className="flex w-full flex-col gap-1.5 sm:w-44">
            <label htmlFor="image-sentiment" className={FIELD_LABEL}>Sản phẩm sentiment</label>
            <Select id="image-sentiment" value={sentiment} onChange={(e) => setSentiment(e.target.value as ImagePreparePayload['sentiment'])}>
              {SENTIMENT.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </div>
          <div className="flex w-full flex-col gap-1.5 sm:w-44">
            <label htmlFor="image-limit" className={FIELD_LABEL}>Tối đa (để trống = hết)</label>
            <Input
              id="image-limit" inputMode="numeric" autoComplete="off" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="ví dụ 25"
              aria-invalid={limitError ? true : undefined} aria-describedby={limitError ? 'image-limit-error' : undefined}
            />
          </div>
        </div>
        <div className="-ml-3 flex flex-wrap gap-x-6">
          <div className="flex items-center [&>label:first-child]:shrink-0">
            <Checkbox id="image-only-changed" aria-label={ONLY_CHANGED} checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
            <label htmlFor="image-only-changed" className={`${FIELD_LABEL} cursor-pointer text-pretty`}>{ONLY_CHANGED}</label>
          </div>
          <div className="flex items-center [&>label:first-child]:shrink-0">
            <Checkbox id="image-bubbles" aria-label={BUBBLES} checked={bubbles} onChange={(e) => setBubbles(e.target.checked)} />
            <label htmlFor="image-bubbles" className={`${FIELD_LABEL} cursor-pointer text-pretty`}>{BUBBLES}</label>
          </div>
        </div>
        {limitError ? <p id="image-limit-error" role="alert" className="text-sm font-semibold text-status-fail">{limitError}</p> : null}
        <div>
          <Button type="submit" loading={requesting} disabled={running || collection === ''}>
            {requesting ? null : <PackageOpen aria-hidden="true" />}
            Chuẩn bị
          </Button>
        </div>
      </form>
      {panel}
      <PrepareOutcome result={settled?.status === 'done' ? settled.result : null} />
      {batch ? <BatchSummary batch={batch} /> : null}
    </StepPanel>
  );
}
