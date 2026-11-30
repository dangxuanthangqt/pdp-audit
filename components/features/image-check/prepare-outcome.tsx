import { z } from 'zod';

const Outcome = z.object({
  collection: z.string().catch(''),
  products: z.number().int(),
  image_error_count: z.number().int().catch(0),
  skipped: z.object({ done: z.number().int(), configuration: z.number().int(), already_checked: z.number().int(), no_images: z.number().int() }).partial().catch({}),
});

const SKIPPED_LABEL: Record<string, string> = {
  done: 'đã Done',
  configuration: 'cấu hình không kiểm tra',
  already_checked: 'đã check, chưa đổi',
  no_images: 'không có ảnh',
};

/** What the prepare job left out and what went wrong, in words: a batch of 0 products must say why. */
export function PrepareOutcome({ result }: { result: unknown }) {
  const r = Outcome.safeParse(result);
  if (!r.success) return null;
  const skipped = Object.entries(r.data.skipped).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${n} ${SKIPPED_LABEL[k] ?? k}`);
  return (
    <div className="flex flex-col gap-1 text-sm text-foreground-body">
      <p>{r.data.products === 0 ? 'Không có sản phẩm nào cần chấm.' : `Batch mới của ${r.data.collection || 'collection này'} có ${r.data.products} sản phẩm.`}{skipped.length ? ` Bỏ qua: ${skipped.join(', ')}.` : ''}</p>
      {r.data.image_error_count > 0 ? <p className="font-semibold text-status-manual">{r.data.image_error_count} ảnh không tải được nên Claude Code sẽ không thấy chúng. Bấm Chuẩn bị lần nữa để thử tải lại.</p> : null}
    </div>
  );
}
