// Where uploaded Odoo exports live: `<data>/odoo/uploads` (outside public/, never served). `odoo_imports.stored_path`
// and job payloads hold the path relative to the data dir, so moving PDP_DATA_DIR keeps them valid. Kept free of the
// workbook reader so the upload route can import it.

import path from 'node:path';
import { getDataDir } from '@/lib/db/paths';

export const uploadsDir = (): string => path.join(getDataDir(), 'odoo', 'uploads');

export const resolveStoredPath = (stored: string): string => path.resolve(getDataDir(), stored);

export const storedPathOf = (file: string): string => path.relative(getDataDir(), file).split(path.sep).join('/');

/** The stored file, refusing anything outside the uploads folder (a payload comes back from the jobs table). */
export function uploadFile(storedPath: string): string {
  const file = resolveStoredPath(storedPath);
  const rel = path.relative(uploadsDir(), file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Odoo upload path is outside the uploads folder');
  return file;
}
