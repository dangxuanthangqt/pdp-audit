# Review — phase 08 (docs, d7355a6)

Date: 2026-12-01 · Verdict: **APPROVE** with warnings · no critical findings.
(The reviewer returned findings inline; the controller saved this summary.)

## Measured
- Sync test 41/41; eslint clean. Controller: tsc=0, full `npm test` 4377 passed / 23 skipped.
- Docs match code on commands, flags, exit codes, issue codes/severities, export format, UNITS_BY_JOB.

## Warnings
- W1 dev-setup:204 says `pre-rules-rollback-*` never pruned; code prunes to PDP_BACKUP_KEEP (rollback-rules-migration.ts:99, backup.ts). Only `pre-migrate-*` escapes.
- W2 Unbuilt pages in present tense: 06:11, 06:128, 02:629/632/633 → add "(trang Quy tắc đang làm)".
- W3 06 §6.2 "CSDL là bản duy nhất" not marked as post-cutover; 06:110 split "xem lịch sử" (phase 10) vs "hoàn tác" (plan sau).
- W4 Cutover 6.2: N/V not printed on "No rule changes" (take V from export); "Synced:" branch → stop, run Mac sync procedure, rebuild, redeploy; name which machine/checkout runs the sync.

## Suggestions
- S1 dev-setup:159 `decision` optional. S2 02:487 row 8 "(đứng trước các dòng 1-7)". S3 test wording honesty (Mục đích anywhere in section; disabled stale sections). S4 two old Python file names in on-screen messages — accepted.

## Not proven
- Sync test mutation behaviour by reviewer (implementer did mutate spec 03: 4 tests red).
