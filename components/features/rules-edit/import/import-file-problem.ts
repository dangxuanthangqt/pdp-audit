// What the import screen says about a file before it is sent, and about the server's refusals of an upload. Only the
// name and size are looked at: the client never reads the content (the server checks it). Texts: `rulesEdit.picker.problem.*`.

import { ApiError } from '@/components/features/shared/api-client';
import { apiErrorCode } from '../review/draft-api-client';

/**
 * The server's limit (MAX_RULE_FILE_BYTES in lib/rules/edit/rule-file-upload.ts, which pulls node:crypto and cannot be
 * imported into the browser); tests/unit/rules-edit-ui/import-file-problem.test.ts checks the two are equal.
 */
export const MAX_IMPORT_FILE_MB = 2;
export const MAX_IMPORT_FILE_BYTES = MAX_IMPORT_FILE_MB * 1024 * 1024;

export type PickerProblemCode = 'notJson' | 'empty' | 'tooLarge' | 'notUtf8' | 'unreadable' | 'rulesUnreadable';
/** A code with the values of its sentence, or a text already worded (a generic error). */
export type ProblemView = { code: PickerProblemCode; values?: { mb: string } } | { text: string };

const TOO_LARGE: ProblemView = { code: 'tooLarge', values: { mb: String(MAX_IMPORT_FILE_MB) } };

/** Why this file is not sent: wrong extension, empty, too large (in that order); null when it can go. */
export function importFileProblem(file: { name: string; size: number }): ProblemView | null {
  if (!/\.json$/i.test(file.name)) return { code: 'notJson' };
  if (file.size === 0) return { code: 'empty' };
  return file.size > MAX_IMPORT_FILE_BYTES ? TOO_LARGE : null;
}

/** One file is taken; `many` says more were dropped. */
export function takeFirstFile(files: ArrayLike<File>): { file: File | null; many: boolean } {
  return { file: files[0] ?? null, many: files.length > 1 };
}

const CHARS_KEPT_AT_END = 12;
const SHORT_NAME = 28;

/** A file name in two parts for a one-line display cut in the middle: the head may be cut, the tail (with the extension) never. */
export function fileNameParts(name: string): { head: string; tail: string; cut: boolean } {
  if (name.length <= SHORT_NAME) return { head: name, tail: '', cut: false };
  return { head: name.slice(0, -CHARS_KEPT_AT_END), tail: name.slice(-CHARS_KEPT_AT_END), cut: true };
}

/** The refusals of POST /api/rules/drafts (upload) that have a sentence of their own; null → the generic error text. */
export function serverFileProblem(error: unknown): ProblemView | null {
  if (!(error instanceof ApiError)) return null;
  switch (apiErrorCode(error)) {
    case 'bad-type':
      return { code: 'notJson' };
    case 'too-large':
      return TOO_LARGE;
    case 'empty':
      return { code: 'empty' };
    case 'not-utf8':
      return { code: 'notUtf8' };
    case 'RULES_UNREADABLE':
      return { code: 'rulesUnreadable' };
    default:
      if (error.status === 413) return TOO_LARGE;
      return error.status === 400 || error.status === 411 ? { code: 'unreadable' } : null;
  }
}

/**
 * Whether the browser can still read the chosen file (one byte, only to know it can: nothing is decided from what it says).
 * A file moved, deleted or changed on disk after it was chosen cannot be sent again: the person has to choose it again.
 */
export function fileReadable(file: Blob): Promise<boolean> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(true);
    reader.onerror = () => resolve(false);
    reader.readAsArrayBuffer(file.slice(0, 1));
  });
}
