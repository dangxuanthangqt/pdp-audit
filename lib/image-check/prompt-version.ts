// Which sub-agent prompt graded a result: written to the top level of manifest.json and to
// `image_checks.prompt_version` on import, so the reviewer's "Đúng/Sai" verdicts can be counted per prompt.
//
// Format v<n>-<hash>: <n> is bumped by hand, so versions sort in the order they were used; <hash> is the first 8 hex
// of sha256 over the text that grades the images (the sub-agent prompt block of docs/image-check/IMAGE_CHECK_NOTES.md,
// then the "What to check" and "Grading" sections of docs/image-check/IMAGE_DESC_CHECK.md), so the version cannot stay
// the same when that text changes: tests/unit/image-check-extra/prompt-version-and-docs.test.ts recomputes it. Not
// computed at run time, because the docs are not part of the built app and a version must not change by itself.
export const PROMPT_VERSION = 'v1-fb66bb0b';
