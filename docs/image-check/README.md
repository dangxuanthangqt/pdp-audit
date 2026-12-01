# Image check in the app

The image vs description check is done by **Claude Code itself** (`/check-images <collection>`); the app prepares the
work and stores the answers, exactly like the Python tool (`audit/checks/image_desc.py`). Grading rules:
[IMAGE_DESC_CHECK.md](IMAGE_DESC_CHECK.md). Running notes, sub-agent prompt, batch log:
[IMAGE_CHECK_NOTES.md](IMAGE_CHECK_NOTES.md). Slash command: `.claude/commands/check-images.md`. Both docs are Python's,
word for word apart from commands and paths (`tests/unit/image-check-extra/prompt-version-and-docs.test.ts`).

## Flow

1. **Prepare** (web "Chuẩn bị" → `POST /api/image-check/prepare`, or `npm run cli -- image-batch -c <collection>`):
   job `image-prepare` picks the products that need a check, downloads their images from the Shopify CDN (`?width=600`,
   0.25 s apart, cached) and writes the batch folder.
2. **Grade**: in Claude Code, `/check-images <collection>`. It reads the manifest (or one part per sub-agent), views the
   images and writes `results/*.json`; each sub-agent imports its own part with `npm run cli -- image-import …`.
3. **Import** (web "Nhập kết quả" → `POST /api/image-check/import`, or the CLI): job `image-import` validates every
   file and stores all of them or none.
4. The product rows show the verdicts at once. A later scan that changes the images, title, description, Cover/Inside or
   Odoo configuration makes the row PENDING again ("changed since the image check"): the stored result keeps the
   content fingerprint it looked at (`lib/image-check/fingerprint.ts`, identical to Python's).
5. **Đúng/Sai**: the reviewer marks each of the six AI verdicts correct or incorrect (`POST /api/image-check/feedback`);
   the accuracy is reported per prompt version.

## Batch folder

One folder per collection: `ai-queue/<collection>/` at the project root (git-ignored; env `PDP_AI_QUEUE_DIR` moves it,
tests use a temp folder).

| Path | Written by | What |
|---|---|---|
| `manifest.json` | image-prepare | Python's manifest, same keys and `json.dumps(ensure_ascii=False, indent=2)` layout, plus top-level `prompt_version` |
| `manifest-part-N.json` | image-prepare | Above 15 products: the manifest in order, ~25 products per part (one sub-agent each) |
| `images/<handle>/w600/NN.ext` | image-prepare | The images; reused by later batches only for the same URL (`sources.json` beside them records it; a different or unrecorded URL downloads again). A byte-identical later copy is listed in `same_as` |
| `results/*.json` | Claude Code | `results.json` (small batch) or `part-N.json`; read in natural order by a batch import |
| `results-<time>/`, `results-<time>.json` | image-prepare | Results of the previous batch, moved aside when a new batch starts |

## Jobs

| Type | Payload (normalised by `lib/image-check/job-payloads.ts`) |
|---|---|
| `image-prepare` | `{collection, bubbles: false, handles: null \| [handle], onlyChanged: true, sentiment: "all" \| "only" \| "exclude", limit: null \| n, width: 600}`. `bubbles` adds the page's bubble collections, each product once (page order first) |
| `image-import` | `{path}`: a batch folder (`xmas`) or one results file (`xmas/results/part-1.json`), relative to the AI queue |

`image-prepare` result: `{message, collection, collections, products, images, unique_images, width, prompt_version,
skipped: {done, configuration, already_checked, no_images}, image_errors (first 20), image_error_count,
parts: [{file, products, images_to_view}], manifest_path, results_dir}`. `image-import` result: `{message, imported,
counts: {PASS, FAIL, MANUAL}, files, collection, prompt_version, issues: [{handle, sku, status, summary}]}`. A refused
import fails the job; its error lists every problem in Python's words (each under its file name when several files).

## API

All four routes use the same guard as the other API routes (Host must be this machine, same-origin `Origin`, no
`Sec-Fetch-Site: cross-site`); POST bodies must be `application/json`, at most 1 MB (415 / 413 otherwise).

| Route | Request | Answer |
|---|---|---|
| `POST /api/image-check/prepare` | the `image-prepare` payload (only `collection` required) | 202 `{job}`; 409 `{error, job}` same job already queued or running; 400 `{error}` |
| `POST /api/image-check/import` | `{batch: <collection>, file?: "part-1.json"}` (a file name in `results/`, never a path) | 202 `{job}` with payload `{path}`; 404 `{error}` no batch folder or no results file yet; 409; 400 |
| `POST /api/image-check/feedback` | `{handle, checkKey, verdict: "correct" \| "incorrect" \| null, note?}` (`null` removes the verdict) | 200 `{ok, handle, prompt_version, checked_at, feedback: {<checkKey>: {verdict, note, at}}}`; 404 never image-checked; 400 |
| `GET /api/image-check/feedback?handle=<h>` | | the same object without `ok`; 404 never image-checked |
| `GET /api/image-check/feedback` | | `{accuracy: [{prompt_version, judged, correct, incorrect, accuracy, by_check: {<checkKey>: {correct, incorrect}}}]}` |
| `GET /api/image-check/status?collection=<h>&bubbles=1` | `bubbles=0` for the page alone | `{status, batch, prompt_version}`, see below |

`status` (Python `image-status`): `{collection, bubbles, products, checked, pending, pending_sentiment, pending_other,
collections: [{handle, label, scanned, products, pending}]}`. `batch`: `null` before the first batch, else `{batch, dir,
manifest: {created_at, prompt_version, products, images, unique_images, width} | null, parts: [file], results: [{file,
bytes, modified_at}]}`. Jobs are followed with `GET /api/jobs/<id>` like every other job. The six verdicts of a
product are in its image row's `detail.image_checks` from `GET /api/products/<handle>` (the listing defers them).

## Command line

```bash
npm run cli -- image-status -c pop-up-christmas-cards [--no-bubbles]
npm run cli -- image-batch -c pop-up-christmas-cards [--limit N] [--handle H …] [--handles-file F] [--recheck] \
  [--no-sentiment | --only-sentiment] [--width 600] [--bubbles] [-v]
npm run cli -- image-import ai-queue/pop-up-christmas-cards                 # every results/*.json, all or none
npm run cli -- image-import ai-queue/pop-up-christmas-cards/results/part-2.json
```

`image-batch` and `image-import` are jobs on the shared queue (a running worker does them, else the CLI runs them
in-process); `image-status` only reads. Exit 0 ok, 1 failed.

## Prompt version

`PROMPT_VERSION` (`lib/image-check/prompt-version.ts`) is `v<n>-<hash>`: `<hash>` = the first 8 hex of sha256 over the
sub-agent prompt block of IMAGE_CHECK_NOTES.md and the "What to check" and "Grading" sections of IMAGE_DESC_CHECK.md;
`<n>` is bumped by hand so versions sort. Editing that text without a new version fails the test. The version goes to
the top level of `manifest.json` and, on import, to `image_checks.prompt_version` (taken from the batch's manifest;
results imported without one, e.g. migrated from Python, have none).

## Feedback

Stored in `image_checks.feedback` as a list of `{check_key, verdict, note, prompt_version, result_checked_at, at}`.
Only the entries whose `result_checked_at` is the current result's `checked_at` are shown and editable; a new check of
the product therefore starts with none, and the older entries stay and keep counting for their prompt version.

## Security

The import reads only files that resolve inside the AI queue after following symlinks (`lib/image-check/queue-paths.ts`);
the web route takes a collection handle and a plain file name, never a path. The manifest holds what the Python one
holds: public product text, the Odoo configuration and product type, no prices or revenue. The prepare job requests
only the image URLs stored for the products, never a storefront page. It downloads only https from the hosts in
`PDP_IMAGE_HOSTS` (default `cdn.shopify.com`), follows at most 3 redirects and checks each hop, and refuses an image
over 15 MB; a refusal is listed in the batch's `image_errors`.

## Known limitations

- `manifest.json` is read by the import and the batch summary without the symlink check that the results files get. Only
  fingerprints and the prompt version are taken from it, and the sub-agent cannot create links, so the risk is small;
  it stays as it is for now.
- `prompt_version` is the one the manifest had when the batch was prepared, not the prompt the grader actually read.
  That is exact as long as the prompt text changes only together with a new `PROMPT_VERSION` (a test enforces it);
  a grader running an older copy of the prompt would still be recorded under the new version.

Differences from Python and why: `docs/decisions/python-deviations.md` entries 10 to 15.
