import { formatTimestamp } from '@/components/features/shared/format';
import { FACTS_CLASS, Fact } from './step-panel';
import type { BatchSummary as Batch } from './image-check-api';

/** The batch folder of the collection: what the last "Chuẩn bị" wrote (manifest summary and the part files). */
export function BatchSummary({ batch }: { batch: Batch }) {
  const m = batch.manifest;
  if (!m) return <p className="text-sm text-status-manual">Thư mục batch có, nhưng manifest.json không đọc được. Bấm Chuẩn bị để tạo lại.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-pretty wrap-anywhere text-foreground">
        Batch chuẩn bị lúc <span className="num">{formatTimestamp(m.created_at)}</span>
        {m.prompt_version ? <> · prompt <code>{m.prompt_version}</code></> : null} · ảnh rộng {m.width}px · thư mục <code>{`ai-queue/${batch.batch}/`}</code>
      </p>
      <dl aria-label="Tóm tắt batch" className={FACTS_CLASS}>
        <Fact label="Sản phẩm" value={m.products} />
        <Fact label="Ảnh" value={m.images} />
        <Fact label="Ảnh khác nhau" value={m.unique_images} />
        <Fact label="Part cho sub-agent" value={batch.parts.length || 'Không chia'} />
      </dl>
    </div>
  );
}
