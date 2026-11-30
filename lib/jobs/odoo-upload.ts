// Store an uploaded Odoo export for the worker (route side of decision W1): only `.xlsx`, at most 50 MB, a sanitised
// timestamped name under `<data>/odoo/uploads/`, then the cheap archive guard (central directory only, ~9 ms). A
// refused file is deleted. The workbook itself is never opened here: the `odoo-load` job validates and loads it.

import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { storedPathOf, uploadsDir } from '@/lib/scan/odoo-upload-paths';
import { guardXlsxArchive, XlsxArchiveRejected } from '@/lib/sources/xlsx-archive-guard';

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** The upload is refused; `status` is the HTTP status, the message is safe to show. */
export class UploadRefused extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'UploadRefused';
  }
}

export interface StoredUpload {
  storedPath: string;
  originalName: string;
  uploadedAt: string;
}

/** The user's file name, reduced to a safe base name: letters, digits, ".", "_" and "-" only, at most 100 characters. */
export function safeUploadName(name: string): string {
  const base = path.basename(name.replaceAll('\\', '/')).replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._]+/, '');
  const stem = base.replace(/\.xlsx$/i, '').slice(0, 95) || 'odoo-export';
  return `${stem}.xlsx`;
}

/** Refuse a wrong name or size before anything is written. */
function checkFile(file: { name: string; size: number }): void {
  const name = path.basename(file.name.replaceAll('\\', '/'));
  if (!/\.xlsx$/i.test(name) || name.startsWith('~$')) throw new UploadRefused(400, 'Only an Odoo export saved as .xlsx is accepted.');
  if (file.size === 0) throw new UploadRefused(400, 'The file is empty.');
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadRefused(413, `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
}

export async function storeOdooUpload(file: File, uploadedAt: string): Promise<StoredUpload> {
  checkFile(file);
  const dir = uploadsDir();
  await fs.mkdir(dir, { recursive: true });
  const stamp = uploadedAt.replace(/[-:]/g, '').replace('T', '-');
  const target = path.join(dir, `${stamp}-${randomBytes(3).toString('hex')}-${safeUploadName(file.name)}`);
  await fs.writeFile(target, Buffer.from(await file.arrayBuffer()), { flag: 'wx' });
  try {
    await guardXlsxArchive(target);
  } catch (e) {
    await fs.rm(target, { force: true });
    if (e instanceof XlsxArchiveRejected) throw new UploadRefused(400, e.message);
    throw e;
  }
  return { storedPath: storedPathOf(target), originalName: path.basename(file.name.replaceAll('\\', '/')).slice(0, 255), uploadedAt };
}
