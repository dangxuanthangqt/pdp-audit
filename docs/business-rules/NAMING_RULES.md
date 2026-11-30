# Naming (Front-end Title) Rules

Rule data: `data/rules/naming_rules.yaml`. The Product Configuration always comes from Odoo, **never from the title**,
otherwise a wrongly named product would be classified by its wrong name and never caught.

Each PDP gets these name checks, shown as separate rows in the UI:

## N1. Suffix/pattern matches the configuration
- The title must match one of the configuration's patterns (see the YAML header for the syntax).
- Matching is exact, including ™/®. Ignore leading/trailing whitespace here; N4 reports it.
- `{name}` must be non-empty.
- Fail reason shows the expected pattern(s), e.g. `Expected "… Plushpop Card", got "… Pop-Up Card"`.
- `Assorted Pack` → always `PASS`. Skip-list configurations → `SKIPPED`.
- Loooooong Card: either "(Expands to 2 feet)" or "(Expands to 18 inches)" passes. The correct size can only be told from the image.
- Ornament Card: the generic "{name} Ornament Card" form passes N1, but the price check will be `MANUAL` because the type is unknown.

## N2. "#-Pack" hyphen
- Anywhere in the title, `\b(\d+) Pack\b` without a hyphen → `FAIL` ("Missing hyphen: use '3-Pack'").
  The goal is consistency: always "#-Pack".

## N3. Trademark symbols
- For each key in `trademarks`: if the word appears in the title without its required symbol → `FAIL` ("Missing ™ after HeartFelt Charm Card").
- Flag a wrong symbol (® vs ™), a doubled symbol, and a space before the symbol.

## N4. Formatting
- Double spaces, leading/trailing spaces, and stray punctuation (e.g. " ,", "..", unmatched quotes or brackets) → `FAIL`.
- Capitalization: titles are Title Case. Flag lowercase major words, but do not flag:
  small words (a, an, and, the, of, for, to, in, on, with, or, at, by, from), words inside quotes, or whitelisted brand words.
  This check is heuristic, so flag violations as `MANUAL` (not `FAIL`).

## N5. Spelling
- Spell-check the words in the title (e.g. `pyspellchecker`, English), skipping whitelisted words (`spellcheck_whitelist`), license
  names from Odoo, numbers, and words inside quotes.
- Unknown word → `MANUAL` ("Possible typo: 'Birhtday'"). Never auto-correct.
- Let Vi add words to the whitelist from the UI (button "Add to dictionary" → appends to the YAML).

## N6. Recipient (sentiment sets)
- Pattern `… Sentiment Set[ for {recipient}]`: "for …" is optional.
- If present, compare it to Odoo `x_taxonomy_recipient` after normalization. The Odoo values are taxonomy labels, not title words,
  e.g. "Any mom", "Any dad", "Anyone", "Anyone you love", "Any romantic partner", "Daughter", "Grandmother", "Teacher/professor",
  "Mother-in-law", "Like a Mom". Build `config/recipient_aliases.yaml` that maps each Odoo value to the title words it allows
  (e.g. "Any mom" → Mom, Mother; "Grandmother" → Grandma, Grandmother; "Teacher/professor" → Teacher, Professor).
  Generate a first draft from all distinct Odoo values plus the "for …" phrases actually found in titles, then ask Vi to confirm it.
- Mismatch → `FAIL` ("Title says 'for Dad', Odoo Recipient = Any mom").
  Odoo recipient is generic ("Anyone", "Anyone you love", "Not Set", "Not Applicable") but the title names a recipient → `MANUAL`.

## N7. License name: right brand and character
**Changed by Vi on 2026-11-13** (replaces the "most common form" rule below): the Odoo license name is fixed, the site
title varies a little. A variation is fine as long as it is the same brand/character; only a wrong brand or
character is an error.
- Title contains the Odoo license name (any case, ™/®, quote style, "," "." optional) → `PASS`.
- "&" and "and" are the same ("Mickey & Friends" = "Mickey and Friends").
- Otherwise look for *other* license names in the title. Vi 2026-11-13: on a licensed product every license name is
  checked, including ordinary words such as "Up", "Elf", "Wicked"; such words are only ignored when the product has
  no license. To avoid false hits the match is case-sensitive, never part of a hyphenated word ("Up" in "Pop-Up"),
  and a name inside a longer license name is not counted ("Friends" inside "Mickey and Friends"):
  - none → `PASS` ("title wording varies, accepted");
  - another license of the **same brand** (brand = Odoo `lp_licensed_brand_id`, most common per license) → `PASS` with
    a note, e.g. license Mickey Mouse, title "Mickey and Friends";
  - another license of a **different brand** → `FAIL` ("Title names 'Star Wars' (Star Wars), but the Odoo license is
    'Harry Potter' (Warner Bros)");
  - brand unknown for either side → `MANUAL`.

### Old rule (superseded)
- Only for licensed products. Group the products by Odoo License Property.
- Within each group, find how the license name is written in the titles (e.g. "Harry Potter™" vs "Harry Potter" vs "Harry Potter ™").
  The most common form is the standard.
- A title that uses a different form, or does not contain the license name at all → `FAIL` ("Group standard is 'Harry Potter™'").
- Like the price mode, compute this over the whole catalog index, not only the open collection.
- There is no fixed brand guideline per license. Consistency within the group is the rule.

## N8. Duplicate titles
- The same title (case-insensitive, whitespace-normalized) on two or more different PDPs → `FAIL` ("Duplicate of <handle>").
  Computed over the catalog index.

## N9. Site title vs Odoo front-end name
- Compare the site title with Odoo `x_front_end_name_edit` (normalize whitespace and curly/straight quotes ’ ').
- Differ → `FAIL` ("Odoo: '…', site: '…' – sync issue?"). Show a character-level diff.

## Implementation notes (Phase 3, 2026-11-12)
Check items: `name_pattern` (N1), `name_pack_hyphen` (N2), `name_trademark` (N3), `name_format` (N4), `name_spelling` (N5),
`name_recipient` (N6), `name_license` (N7), `name_duplicate` (N8), `name_odoo` (N9). Code: `audit/checks/naming.py`.
- Not in Odoo → N1 `MANUAL`; N6/N7/N9 `SKIPPED`; the title-only checks (N2–N5, N8) still run.
- Configuration with no naming rule → N1 `NO_REFERENCE`.
- N1 fail reason is explained against the closest accepted pattern.
- N2 matches "# Pack" case-insensitively ("4 pack" also fails).
- N3 also flags a doubled ™/® or a space before ™/® anywhere in the title (license names included).
- N4 `FAIL`: leading/trailing/double spaces, non-breaking space/tab/line break, space before , . : ; ! ?, doubled
  punctuation, unmatched () [] “” or ". Capitalization (`MANUAL`): space-separated words only (so "Mother-in-law" is not
  split), a small word right after ":" must be capitalized, words with inner capitals (iPhone) are skipped,
  `capitalization_whitelist` in the YAML (feet, inches).
- N5: pyspellchecker (English). Words in quotes, ALL-CAPS words, one-letter words, censored words (with *) and words of
  Odoo license names are skipped; contractions ('s, 're, 've, 'll, 'd, 'm, 't) are stripped; a hyphenated word is
  reported as a whole and can be whitelisted as a whole ("Purr-fect"). The whitelist was seeded from the live catalog
  (proper nouns, licensed characters, Spanish words, intentional wordplay).
- N6: recipient = the text after "Sentiment Set for "; aliases in `config/recipient_aliases.yaml` (DRAFT until Vi
  confirms). `language_prefixes` (Spanish) are ignored in front of the recipient. An Odoo recipient missing from the
  aliases file → `MANUAL`.
- N7: see the rule above (brand/character, Vi 2026-11-13).
- N8: duplicate key = title with whitespace and quote style normalized, case-insensitive (so "Mother’s" = "Mother's").
  N8 uses the catalog index; without it the result is `MANUAL` ("run refresh-catalog").
- Vi 2026-11-13: Stickerpop / Playpop Card / Playpop Explorers titles have a colon after the brand ("Stickerpop™: …
  (5-Pack)"); Little Blooms ends "(Notecard 5-Pack)"; is/are/be/this/it/my/you/as/x/de/los may stay lowercase;
  recipient words that are close are accepted (Friend ~ Bestie), a different person is not (Grandfather ≠ Pop).

## Output per name check
`site_value` (the title, with the offending part highlighted when possible), `rule_text`, `status`, `reason`.
