// Fixed Vietnamese phrases stored with the rules: the decision provenance used in rules/catalog/*.yaml and the reasons the
// app writes on its own change sets. One place, so the writers and the page that translates them for display
// (components/features/rules-reports/rule-provenance-text.ts) cannot drift apart. Changing a phrase here leaves rows that
// were already stored with the old wording: add the old one to AUTO_SYNC_REASONS_STORED.

export const ORIGINAL_RULES = 'Quy tắc gốc';
export const ORIGINAL_RULES_FILE = 'File quy tắc gốc';

export const AUTO_SYNC_REASON = 'Đồng bộ từ file gốc (tự nhập khi file gốc đổi)';
/** Every wording the startup import has stored, current first. */
export const AUTO_SYNC_REASONS_STORED: readonly string[] = [AUTO_SYNC_REASON, 'Đồng bộ từ Python (tự nhập khi bản sao đổi)'];

/** Reason of the change set that fills an empty database from rules/rules-seed.json (since the cutover). */
export const SEED_REASON = 'Khởi tạo từ bộ quy tắc gốc (cơ sở dữ liệu trống)';

export const UPGRADE_REASON_PREFIX = 'Nâng cấu trúc lưu quy tắc: ';
