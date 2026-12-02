// What the database remembers about seeding the rules (meta keys, removed by db:rollback-rules), and what blocks the
// checking jobs when the rules cannot be read (since the cutover the database is the only source of the rules):
//   RULES_STALE          the stored rules cannot be brought up to date: checks stop rather than grade against them;
//                        the last good rules stay readable on the Rules page;
//   RULES_EMPTY          the tables hold no rule and rules/rules-seed.json could not fill them;
//   RULE_SCHEMA_TOO_NEW  the stored rules were written by a newer app: nothing is imported over them.
// Each block has a message for Vi (Vietnamese, plain words, no command to type) and a technical line (English, with what
// the developer does) shown under it, ready to copy.

import { eq } from 'drizzle-orm';
import type { DbHandle } from '@/lib/db/client';
import { meta } from '@/lib/db/schema/meta';
import { RULE_SCHEMA_TOO_NEW, RULES_EMPTY, RULES_STALE, WHOLE_RULES_UNIT, type RuleIssue } from '../rule-issue';

export const RULES_IMPORT_FINGERPRINT_META_KEY = 'rules_import_fingerprint';
export const RULES_IMPORT_ERROR_META_KEY = 'rules_import_error';

const BLOCKS = {
  [RULES_STALE]: {
    vi: 'Quy tắc đang lưu không dùng được với bản app này nên tạm dừng kiểm tra để tránh chấm sai. Quy tắc đang dùng vẫn xem được ở trang Quy tắc. Hãy báo lập trình viên (gửi kèm dòng lỗi bên dưới); nếu cần dùng ngay, khôi phục bản sao lưu mới nhất trong `data\\backups` theo hướng dẫn.',
    technical: (error: string) => `Stored rules cannot be upgraded: ${error} (developer: fix the upgrade step, or restore the latest backup of the database)`,
  },
  [RULES_EMPTY]: {
    vi: 'Chưa có quy tắc trong cơ sở dữ liệu. Hãy báo lập trình viên hoặc khôi phục bản sao lưu mới nhất.',
    technical: (error: string) => `Rules seed failed: ${error} (developer: fix rules/rules-seed.json, or restore the latest backup of the database)`,
  },
  [RULE_SCHEMA_TOO_NEW]: {
    vi: 'Quy tắc trong cơ sở dữ liệu do một bản app mới hơn ghi nên bản app này không đọc được; tạm dừng kiểm tra để tránh chấm sai. Hãy báo lập trình viên (gửi kèm dòng lỗi bên dưới) để cài bản app mới hơn, hoặc khôi phục bản sao lưu do chính bản app này tạo.',
    technical: (error: string) => `Stored rules were written by a newer app, nothing was written over them: ${error} (developer: install the newer build, or restore a backup made by this build)`,
  },
} as const;

export type RulesImportBlockCode = keyof typeof BLOCKS;

export interface RulesImportBlock {
  readonly code: RulesImportBlockCode;
  /** For Vi (Vietnamese). */
  readonly message: string;
  /** For the developer (English, says what to do), shown under the message. */
  readonly technical: string;
}

/** What `meta.rules_import_error` holds (JSON): written once per fingerprint. */
export interface RulesImportError {
  fingerprint: string | null;
  message: string;
  at: string;
}

export function rulesImportBlock(code: RulesImportBlockCode, error: string): RulesImportBlock {
  return { code, message: BLOCKS[code].vi, technical: BLOCKS[code].technical(error) };
}

/** The block as a blocking issue of the whole rules (what a page or a job refusal shows). */
export const rulesImportBlockIssue = (b: RulesImportBlock): RuleIssue => ({
  severity: 'error',
  code: b.code,
  unit: WHOLE_RULES_UNIT,
  path: '',
  message: `${b.message}\n${b.technical}`,
});

const MAX_ERROR_LINES = 10;
const MAX_ERROR_CHARS = 2000;

/** One bounded text for many problem lines (the stored failure and the technical line stay readable). */
export function boundedErrorText(lines: readonly string[]): string {
  const shown = lines.slice(0, MAX_ERROR_LINES).join('; ');
  const more = lines.length > MAX_ERROR_LINES ? `; and ${lines.length - MAX_ERROR_LINES} more` : '';
  const text = shown + more;
  return text.length > MAX_ERROR_CHARS ? `${text.slice(0, MAX_ERROR_CHARS - 1)}…` : text;
}

type Db = Pick<DbHandle, 'db'>;

const readMeta = (h: Db, key: string): string | null => h.db.select({ value: meta.value }).from(meta).where(eq(meta.key, key)).get()?.value ?? null;

export const writeMeta = (h: Db, key: string, value: string): void => {
  h.db.insert(meta).values({ key, value }).onConflictDoUpdate({ target: meta.key, set: { value } }).run();
};

export const deleteMeta = (h: Db, key: string): void => {
  h.db.delete(meta).where(eq(meta.key, key)).run();
};

export const readImportFingerprint = (h: Db): string | null => readMeta(h, RULES_IMPORT_FINGERPRINT_META_KEY);

/** The recorded failure; an unreadable value counts as a failure of no known fingerprint (it is retried). */
export function readImportError(h: Db): RulesImportError | null {
  const text = readMeta(h, RULES_IMPORT_ERROR_META_KEY);
  if (text === null) return null;
  try {
    const v = JSON.parse(text) as Partial<RulesImportError>;
    return { fingerprint: typeof v.fingerprint === 'string' ? v.fingerprint : null, message: String(v.message ?? text), at: String(v.at ?? '') };
  } catch {
    return { fingerprint: null, message: text, at: '' };
  }
}

export const recordImportError = (h: Db, e: RulesImportError): void => writeMeta(h, RULES_IMPORT_ERROR_META_KEY, JSON.stringify(e));
