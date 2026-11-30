---
description: Check images vs description for one collection (Claude Code views the images itself)
argument-hint: <collection handle or URL> [limit]
---
Run the image/description audit for collection: $ARGUMENTS

1. Read `docs/image-check/IMAGE_CHECK_NOTES.md` first (state, token-saving rules, the sub-agent prompt, consistency review,
   open decisions) and follow `docs/image-check/IMAGE_DESC_CHECK.md` for the grading rules.
2. `npm run cli -- image-status -c <handle>` to see what is left.
3. `npm run cli -- image-batch -c <handle>` (600 px by default; add `--limit N`, `--only-sentiment` or `--no-sentiment`
   as needed). If it says the collection has not been scanned, run `npm run cli -- scan -c <handle>` first
   (`--offline` if lovepop.com is blocking the tool). If 0 products need a check, tell Vi and stop.
   If Vi already pressed "Chuẩn bị" on the web page for this collection today, `ai-queue/<handle>/manifest.json` is that
   batch: use it and skip this step (running it again starts a new results folder).
4. Small batch (≤ 15 products): grade it yourself into `ai-queue/<handle>/results/results.json`. Larger: `image-batch`
   has split the manifest in order into parts of ~25 (`manifest-part-N.json`); run one
   sub-agent per part with the prompt in the notes file. Use `same_as` to view each identical image only once.
5. Import every part, do the consistency review, re-import changed parts.
6. Update the Batch log and Next steps in `docs/image-check/IMAGE_CHECK_NOTES.md`, so Vi can /clear before the next batch.
7. Reply in Vietnamese: counts by PASS/FAIL/MANUAL, the FAIL list and the notable MANUALs (SKU, what is seen vs
   what is claimed), the approximate token cost, and the link to the collection page.
Prefer MANUAL over guessing when text in an image is hard to read. Never invent what an image shows.
