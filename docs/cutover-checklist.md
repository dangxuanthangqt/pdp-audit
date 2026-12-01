# Cutover checklist: from the Python tool to PDP Audit (the new app)

Phase 10, steps 6 and 7. Work through it top to bottom on Vi's Windows computer, except where a step says **Mac dev
machine** (the rules sync, see `docs/dev-setup.md`, "Rules: database, sync and checks"); tick each box, write the result
next to it. The Python folder (`lovepop-pdp-audit`) is never changed or deleted by any step: it is the way back.

Paths below assume both folders sit side by side, e.g. `...\Lovepop_audit\lovepop-pdp-audit` and
`...\Lovepop_audit\pdp-audit-web`. Commands run in a terminal opened in `pdp-audit-web`.

## Before the day

- [ ] Parallel run done for the period Vi chose, logged in `docs/parallel-run-log.md`: every day either "0 differences"
      or each difference explained (rule changed on purpose / newer data in one tool).
- [ ] Windows checks of `docs/dev-setup.md` ("Windows: still to verify") done and written down there.
- [ ] Pick a quiet day (not in the middle of a holiday season).
- [ ] Before giving Vi a build that adds a migration (the rules build adds `0001_rules_tables`), check it against her
      parallel-run database: on her machine, `npm run db:backup` **with the build installed there** (the new build would
      migrate the file before copying it; never copy the raw file while the app runs: the WAL part would be missing),
      bring that backup to the dev Mac, then `npm run db:check-migrations -- --db <that copy>` with the new build. It
      must print `OK`; `MISMATCH` (exit 1) = do not install this build on her machine.
- [ ] Rule history wording (2026-12-02): a database that synced the rules before commit `14369ef` keeps change sets
      whose reason and old decision values name the previous tool, and they show on `/rules/history`. Before Vi uses
      the build with the rules pages: stop the app and the worker, `npm run db:rollback-rules` (it refuses if any
      change set was made in the app, and writes a backup first), then start the app: the rule tables are re-created
      and filled by one clean sync. Only automatic syncs exist before the cutover, so nothing of Vi's is lost.
- [ ] The last rule files Vi sent through the shared folder are the ones in `..\lovepop-pdp-audit` (sha256 compared
      with `tests/unit/rules/copied-files-sha256.json`, as every week of the parallel run).

## Step 6: just before the cutover

1. [ ] **Stop the Python tool**: close its black window. Nothing may write `audit.db` from now on.
2. [ ] **Last rules sync** (maintainer; the Python tool is stopped, the new app may run): take the Python rules one last
   time, before anything is migrated.
   - Vi's Windows computer: put her current Python rule files (the 9 files the sync reads) in the shared folder.
   - **Mac dev machine**, in the checkout the deployed build came from, after copying those files into
     `../lovepop-pdp-audit`: `npm run rules:sync`.
     - It prints `No rule changes`: the build on Vi's computer already carries these rules; go on.
     - It prints `Synced: … (change set #N, rules version …)`: **stop the cutover here.** Run the sync procedure of
       `docs/dev-setup.md` on the Mac (review the copies, parity red where expected, golden re-export, one commit of
       copies + golden), rebuild, install the new build on Vi's computer (`setup.bat`), then start this step again.
       Write N here: ______
   - **Mac dev machine**: `npm run rules:check` exit 0, and `npm test` green.
   - Vi's Windows computer: start the new app once (it imports the rules of its build by itself at start), then
     `npm run rules:export -- --out data\rules-at-cutover.json`: exit 0 (no blocking rule issue). Write V = the
     `"rules_version"` of that file's header here: ______ (keep the file with the backups of step 4). Once the rules pages
     ship, the rules history page also shows the latest change set with source `python-sync`.
   - From here on Vi sends rule changes to the maintainer as requests, no longer as Python files
     (`docs/spec/06-mo-rong-quy-tac.md`, section 6.2).
3. [ ] **Stop the new app**: close the "PDP Audit" window (or Ctrl+C in it).
4. [ ] **Back up both databases**
   - Python: copy `lovepop-pdp-audit\data\audit.db` (and `audit.db-wal` / `audit.db-shm` if they exist) to a
     safe folder, e.g. `Desktop\pdp-backup-<date>\`.
   - New app: `npm run db:backup`, then also copy the file it prints (`data\backups\audit-<time>.db`) to the same safe
     folder.
5. [ ] **Bring the latest Python reviews, Done marks and image results over** (the migration is idempotent):
   - First look, change nothing: `npm run db:migrate-python -- --from ..\lovepop-pdp-audit\data\audit.db --dry-run`
   - Then the real run: the same command without `--dry-run`.
   - **Migration guard (`--force`).** The real run is refused (exit 2, nothing changed) when the app database holds
     data the new app wrote: any job row (every scan, check, refresh or Odoo load done in the app during the parallel
     run), a review Python does not have or that is newer than Python's or flagged "rule wrong", or a Done that Python
     does not have or that is newer. The dry run lists exactly that data. Choose one:
     - Only test data was made in the app (normal for the parallel run, where Python stayed the real tool): run again
       with `--force`. Python's rows come over; for reviews and Done the app's row is kept only when it is strictly
       newer than Python's (same time: the app's wins). Scan results come from Python. A backup
       (`data\backups\pre-python-migration-<time>.db`) is taken first.
     - Real work was done in the app that must win everywhere: do not use `--force`; ask the maintainer.
     - Want Python's data only, nothing from the parallel run: migrate into a new file,
       `--to data\pdp-audit-new.db`, then (app stopped) replace `data\pdp-audit.db` with it (delete
       `pdp-audit.db-wal` and `pdp-audit.db-shm` first).
   - The report must end with "Review sample: 20/20 reviews show on the right product".
6. [ ] **Full checks** (maintainer):
   - `npm test`, `npm run check:port-map` (249/249 ported tests), `npm run test:parity` with `PARITY_PYTHON_DB` set
     (0 unexplained differences), the 742 image fingerprints (golden suites, see `docs/dev-setup.md`).
   - `npm run compare:python`: 0 differences right after the migration (both sides hold the same results).
7. [ ] Write the numbers here: reviews ___ , Done ___ , image checks ___ , compare: ___ differences.

## Step 7: cutover

1. [ ] Vi starts the new app with `Start PDP Audit.bat` and works only there from now on.
2. [ ] Keep the Python folder exactly as it is (do not delete, do not update) for at least 2 weeks.
3. [ ] Write the cutover date here: ________ (needed for the rollback export below).
4. [ ] After Vi's written confirmation (last section): phase 09 of the rules plan
       (`plans/261201-1055-unified-rule-standard/phase-09-cutover-retire-python-sync.md`): the rules in the app database
       become the only source and the Python sync is retired.

## Rollback (only if the new app has to be abandoned)

1. Close the "PDP Audit" window.
2. Export what Vi decided in the new app since the cutover:
   `npm run export:reviews -- --since <cutover date, YYYY-MM-DD>`
   It writes `reviews.csv`, `signoffs.csv` (Done) and `image-feedback.csv` into `data\exports\rollback-<time>\`
   (opens in Excel; a cell that starts with `=`, `+`, `-` or `@` gets a leading `'` so Excel shows it as text).
   The database is only read.
3. Double-click the Python tool's `Start PDP Audit.bat`: it opens the Python database as it was at step 6 (the new app
   never writes it; the migration and `compare:python` read a temporary copy and create no file in the Python folder).
4. Re-enter in the Python tool, by hand, the reviews and Done marks from the CSV files that still matter. Image
   feedback ("Đúng/Sai") has no place in the Python tool; keep the CSV.
5. Rules: before phase 09 the rules in the app equal the Python files (step 6.2). After phase 09, every rule changed in
   the app since then must be copied by hand into the Python rule files (`npm run rules:export` lists the current rules;
   the change sets after the cutover date say what changed). Nothing copies them back automatically.

## Accepted low debts (reviewer group D, recorded, not blocking)

- **S5** The Odoo export in use is the newer by file time of the latest valid upload and the newest file dropped in
  `data\odoo\` (`docs/decisions/python-deviations.md` entry 6): use one way (upload in the app) and it never matters.
- **S6** Re-running `db:migrate-python`: reviews and Done keep the app row unless Python's is strictly newer, and meta
  stamps move only forward (entry 2); step 6 migrates once from a stopped Python after a dry run, so a same-second edit
  in both tools cannot happen.
- **S11** Marking Done on a product that vanished from the database between page load and click is skipped (the API
  returns it under `skipped`) without a message; a reload shows the real state.

## Image check: points to accept (group E review)

- **Deviation 13, fingerprint:** a migrated image result keeps the fingerprint Python recorded and is recomputed only
  when Python has none, so a result already stale in Python stays stale (`docs/decisions/python-deviations.md`).
  Accepted by (name, date): ______
- **Migrated results have no prompt version:** the 742 results from Python show as one "no version" group in the
  accuracy table. Only results imported in the app carry a prompt version.
- **Known limitations 7 and 8** (`docs/image-check/README.md`): `manifest.json` is read without the symlink check
  used for result files (only fingerprints and a summary come from it), and the stored prompt version is the one in
  the manifest at prepare time, not necessarily the prompt the grader read.

## Vi's written confirmation

<!-- Left empty on purpose: Vi writes the date, their name and "I confirm the switch to the new app" here herself. -->

