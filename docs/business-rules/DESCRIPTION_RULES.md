# Description checks (automatic, text only)

Added 2026-11-27 after the first image run (funny-christmas-cards) showed text problems that need no images.
Code: `audit/checks/content.py`. Rule data: `data/rules/description_rules.yaml` (source of truth). Tests:
`tests/test_description.py`. Area "Description" in the UI and the Excel export. Not run on configurations that
are not audited (shown as SKIPPED).

| Item | Check | Result |
|---|---|---|
| D1 `desc_present` | The description has a product paragraph of at least `min_paragraph_words` (12) words. Lines under `Size:` / `Quantity:` / `Dimensions:` (until a `Description:` line) and `Cover:` / `Inside:` lines don't count. | MANUAL when missing (e.g. LP5809, LP4288: only size and quantity). |
| D2 `desc_cover_inside` | Single cards show both a `Cover:` and an `Inside:` line. **Vi 2026-11-27: missing = MANUAL.** Single card = configuration ending in "Card" without "Sentiment", "Pack" or "Bundle" (so sentiment sets, packs and bundles are SKIPPED). `cover_inside_exempt` / `cover_inside_extra` in the YAML adjust the list. | MANUAL when one or both are missing; the reason says which. |
| D3 `desc_spelling` | Possible typos: words not in the English dictionary (pyspellchecker), the `spell_whitelist`, the brand whitelist of naming_rules.yaml, or license names. Not checked: Capitalised words (names), hyphenated words (wordplay such as "purr-fect"), contractions, stretched words ("SOOOO"), URLs, non-ASCII words. ALL-CAPS words of 4+ letters are checked (card text such as "MIDLY"). | MANUAL with the words listed (suggestion only). |

When a correct word is flagged, add it to `spell_whitelist` (lower case).

## Vi's decisions (2026-11-27)
- Packs/bundles whose text is only the "Included in …" list: D1 stays **MANUAL**.
- Product lines that never use Cover/Inside lines are **not flagged** (`cover_inside_exempt`): Ornament Card,
  Nesting Card, Playpop Card, Moments Card, Lovepop Press Card.
- **Loooooong Card uses a "Front:" line** (the text on the card) instead of Cover/Inside (Vi, later on 2026-11-27).
  `front_required` in the YAML: missing "Front:" = MANUAL (37 of 54 have it; 17 flagged). The image check compares
  the card text with it (`front_text` in the manifest). Loooooong & Sentiment Card sets are not affected (sets are
  skipped by D2).
- Lovepop Card: **old cards are not flagged, new ones are** (`cover_inside_old_exempt`). Old = SKU number ≤
  `old_sku_max` (5000, config/settings.yaml), the same cut-off as the price rules. The data shows the break there:
  below 5000 most Lovepop Cards describe the cover in prose; from 5000 up almost all have Cover/Inside lines.
  Result: 89 newer Lovepop Cards without Cover/Inside lines.
- Other single cards (Suncatcher, Mini Bouquet, Light & Music, Removable Sculpture, Paperpop, Plushpop) are flagged
  whatever their age (the "old" exemption was asked only for Lovepop Card).
- After these decisions, D2 over the catalog: 167 MANUAL (Lovepop Card 89, Suncatcher Card 25, Mini Bouquet Card 18,
  Loooooong Card 17, Light & Music Card 6, Removable Sculpture Card 6, Paperpop Card 5, Plushpop Card 1).

## First run over the catalog index (8,256 products, 2026-11-27)
- D1: 404 MANUAL. Single products with only Size/Quantity, and many packs/bundles whose text is only the
  "Included in …" list plus size (question for Vi: should packs need a paragraph too?).
- D2: 823 MANUAL: Lovepop Card 632 (older cards describe the cover in prose, without Cover/Inside lines),
  Loooooong Card 54, Suncatcher Card 25, Ornament Card 22, Nesting Card 20, Playpop Card 19, Mini Bouquet Card 18,
  Moments Card 11, Lovepop Press Card 10, Removable Sculpture Card 6, Paperpop Card 5, Plushpop Card 1
  (question for Vi: are the configurations where every product lacks them exempt by design?).
- D3: ~185 MANUAL, with real typos such as "MIDLY", "scenerio", "AWESOMNESS", "hearfull", "suncacher".
