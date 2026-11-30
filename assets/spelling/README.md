# Spelling word list

`pyspellchecker-en-0.9.1.json.gz` is the English word list of pyspellchecker 0.9.1 (MIT, see `LICENSE-pyspellchecker.txt`): `words` = every dictionary key (already lower-case, sorted by code point), `longest_word_length` = 45.

The Python audit tool only calls `SpellChecker(language="en").unknown([w])`. To reproduce it exactly: skip a 1-character punctuation word, skip a word longer than `longest_word_length + 3`, skip a word that parses with Python `float()` (except `nan`/`inf`/`infinity`), lower-case with Python `str.lower()`, then it is unknown when it is not in `words`. Regenerate with `scripts/python/export-spelling.py` (run-all.py does it).
