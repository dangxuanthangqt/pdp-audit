'use client';

import { FileSpreadsheet, Upload } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { useFollowedJob } from '@/components/jobs/use-followed-job';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/ui/cn';
import { API, ApiError, apiSend, jobIdFrom } from '@/components/features/shared/api-client';

/** Upload size limit of phase 05 (the route refuses more); checked here too so the user hears it before waiting. */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Reason a file cannot be uploaded, or null when it is fine. Pure, so it is tested without a browser. */
export function uploadProblem(file: { name: string; size: number }): string | null {
  if (!/\.xlsx$/i.test(file.name)) return 'Chỉ nhận file Excel .xlsx (bản xuất từ Odoo).';
  if (file.size === 0) return 'File rỗng.';
  if (file.size > MAX_UPLOAD_BYTES) return `File lớn hơn ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`;
  return null;
}

/**
 * Drop zone + button for the Odoo export. The file is only stored and checked by the server (a job validates it), so after
 * the upload this shows that job's progress; the result and warnings appear in the upload history when it ends.
 * A failed upload keeps the chosen file selected, so the user can retry without choosing it again.
 */
export function OdooUploadForm() {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { running, follow, panel } = useFollowedJob(() => setFile(null));

  function choose(next: File | null) {
    setFile(next);
    setProblem(next ? uploadProblem(next) : null);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0] ?? null);
  }

  async function upload() {
    if (!file || problem) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const body = await apiSend(API.odooUpload, form);
      const id = jobIdFrom(body);
      if (id === null) throw new ApiError('Máy chủ nhận file nhưng không trả mã job kiểm tra.', 200, body);
      follow(id);
      toast({ title: `Đã tải ${file.name} lên, đang kiểm tra (job #${id})`, variant: 'info' });
    } catch (error) {
      toast({ title: 'Không tải được file Odoo', description: error instanceof Error ? error.message : undefined, variant: 'error' });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        // Drop zone (file-upload.md): thin dashed hairline on a faint page tint; dragging a file in darkens both a step.
        className={cn(
          'flex flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors sm:px-6 sm:py-8',
          dragging ? 'border-foreground/40 bg-background' : 'border-foreground/25 bg-background/60',
        )}
      >
        <FileSpreadsheet aria-hidden="true" className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium text-pretty text-foreground">Kéo file Odoo .xlsx vào đây, hoặc chọn bằng nút bên dưới.</p>
        {/* Not a tab stop: invisible, it would take focus with nothing on screen; the button below opens it. */}
        <input ref={input} id="odoo-file" type="file" tabIndex={-1} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
        <Button variant="secondary" onClick={() => input.current?.click()}>
          Chọn file .xlsx
        </Button>
        <label htmlFor="odoo-file" className="sr-only">
          File Odoo .xlsx
        </label>
      </div>
      {file ? (
        <p className="text-sm wrap-anywhere text-foreground">
          Đã chọn: <span className="num">{file.name}</span> ({(file.size / 1024).toFixed(0)} KB)
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="text-sm font-medium text-pretty text-status-fail">
          {problem}
        </p>
      ) : null}
      <div>
        <Button loading={uploading} disabled={!file || problem !== null || running} onClick={() => void upload()}>
          {uploading ? null : <Upload aria-hidden="true" />}
          Tải lên và kiểm tra
        </Button>
      </div>
      {panel}
    </div>
  );
}
