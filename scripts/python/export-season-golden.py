"""Step 9: season / holiday golden data, fully offline.

Only the RuleProvider (fixed days, ranges, computed rules) is used for dates; Google / Hebcal / Nager are never called.
"Today" is a fixed parameter (never the clock). The calendar goes into an in-memory DB, never into the DB copy.

Writes
  season-golden.json        committed: per fixed `today` the upcoming list + undated occasions; rule dates for 2024-2030;
                            Part A collections per occasion (from the DB copy's collections / children / on_site marks);
                            slug / date_label / when_label cases
  large/season-part-b.json  Part B (Odoo-occasion SKUs not in any Part A collection) per occasion: Odoo-derived, gitignored
"""
from __future__ import annotations

import datetime as dt

from _common import GOLDEN, LARGE, open_copy, write_json

TODAYS = [dt.date(2026, 11, 30), dt.date(2026, 7, 1), dt.date(2027, 1, 20), dt.date(2027, 4, 15)]
RULE_YEARS = range(2024, 2031)
SLUG_CASES = ["Mother’s Day", "St. Patrick’s Day", "4th of July", "Dia de los Muertos", "Galentine’s Day", "New Year", "Christmas in July",
              "Black History Month", "O'Brien", "  Spaced   Out  ", "", "Ünïcode Day", "Day 2"]


def upcoming_for(today: dt.date, cfg: dict) -> dict:
    from audit import db, holidays, seasons
    conn = db.connect(":memory:")
    holidays.refresh_calendar(conn, holidays.calendar_years(today), [holidays.RuleProvider()], cfg)
    ups, undated = holidays.upcoming(conn, today, cfg)
    return {
        "today": today.isoformat(), "years": holidays.calendar_years(today),
        "upcoming": [{"occasion": u.occasion, "name": u.name, "start": u.start.isoformat(), "end": u.end.isoformat(),
                      "source": u.source, "days_until": u.days_until, "other_sources": u.other_sources,
                      "date_label": seasons.date_label(u.start, u.end),
                      "when_label": seasons.when_label(u.start, u.end, today)}
                     for u in ups],
        "undated": undated,
    }


def rule_dates(cfg: dict) -> dict:
    from audit import holidays
    out = {}
    for y in RULE_YEARS:
        out[str(y)] = [{"occasion": h.occasion, "name": h.name, "start": h.start.isoformat(), "end": h.end.isoformat(),
                        "source": h.source}
                       for h in sorted(holidays.RuleProvider().holidays(y, cfg["occasions"]), key=lambda h: (h.occasion, h.name))]
    return out


def part_a_and_b(conn, cfg: dict):
    from audit import seasons
    index = seasons.build_index(conn)
    part_a, part_b = {}, {}
    all_cols = conn.execute("SELECT handle, title FROM collections ORDER BY handle").fetchall()
    for occ, occ_cfg in cfg["occasions"].items():
        keyword_matches = sorted(c["handle"] for c in all_cols if seasons.matches_collection(occ_cfg, c["handle"], c["title"]))
        cols = seasons.seasonal_collections(conn, occ_cfg)
        handles = [c["handle"] for c in cols]
        part_a[occ] = {"slug": seasons.slug(occ), "keyword_matches_all_collections": keyword_matches,
                       "seasonal_collections_in_order": handles}
        b = seasons.part_b(conn, occ, handles, index)
        part_b[occ] = {"handles": b.handles, "not_on_site": b.not_on_site}
    return part_a, part_b


def main() -> None:
    from audit import holidays, seasons

    cfg = holidays.load_config()
    conn = open_copy()
    part_a, part_b = part_a_and_b(conn, cfg)
    write_json(GOLDEN / "season-golden.json", {
        "config": {"lookahead_days": cfg.get("lookahead_days"), "occasion_count": len(cfg["occasions"]),
                   "occasions": list(cfg["occasions"])},
        "upcoming_by_today": [upcoming_for(t, cfg) for t in TODAYS],
        "rule_dates_by_year": rule_dates(cfg),
        "part_a": part_a,
        "part_b_counts": {o: {"handles": len(v["handles"]), "not_on_site": len(v["not_on_site"])} for o, v in part_b.items()},
        "slug_cases": [{"text": s, "slug": seasons.slug(s), "words": seasons._words(s)} for s in SLUG_CASES],
        "occasion_from_slug": {seasons.slug(o): seasons.occasion_from_slug(cfg, seasons.slug(o)) for o in cfg["occasions"]},
        "date_label_cases": [{"start": a.isoformat(), "end": b.isoformat(), "label": seasons.date_label(a, b)} for a, b in (
            (dt.date(2026, 11, 26), dt.date(2026, 11, 26)), (dt.date(2026, 12, 4), dt.date(2026, 12, 12)),
            (dt.date(2026, 12, 26), dt.date(2027, 1, 1)), (dt.date(2026, 3, 1), dt.date(2026, 5, 31)))],
        "when_label_cases": [{"start": a.isoformat(), "end": b.isoformat(), "today": t.isoformat(), "label": seasons.when_label(a, b, t)}
                             for a, b, t in ((dt.date(2026, 12, 1), dt.date(2026, 12, 1), dt.date(2026, 11, 30)),
                                             (dt.date(2026, 12, 5), dt.date(2026, 12, 5), dt.date(2026, 11, 30)),
                                             (dt.date(2026, 11, 30), dt.date(2026, 11, 30), dt.date(2026, 11, 30)),
                                             (dt.date(2026, 11, 1), dt.date(2026, 11, 30), dt.date(2026, 11, 20)))],
    })
    write_json(LARGE / "season-part-b.json", part_b)
    n_a = sum(len(v["seasonal_collections_in_order"]) for v in part_a.values())
    print(f"season-golden.json: {len(TODAYS)} todays, {len(cfg['occasions'])} occasions, Part A rows {n_a}, "
          f"Part B handles {sum(len(v['handles']) for v in part_b.values())}")


if __name__ == "__main__":
    main()
