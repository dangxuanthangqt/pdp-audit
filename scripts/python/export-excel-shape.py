"""Step 10: structure of the Python Excel export (audit.export.build_workbook) for one scanned collection.

The workbook is rebuilt in memory from the DB copy and described: sheets, header cells, column widths, fills, fonts, freeze
panes, auto-filter, row counts, cell values. File bytes are NOT compared (zip metadata is not deterministic).

Writes excel-shape.json (committed).
"""
from __future__ import annotations

import io

from _common import GOLDEN, open_copy, write_json

COLLECTION = "advent-countdown-calendars"     # 15 products, scanned, mixed statuses
TWO_SHEET_VIEW = "christmas-bouquets"


def describe(workbook_bytes: bytes, max_rows: int | None = None) -> dict:
    import openpyxl
    from openpyxl.utils import get_column_letter

    wb = openpyxl.load_workbook(io.BytesIO(workbook_bytes))
    sheets = []
    for ws in wb.worksheets:
        header = [c.value for c in ws[1]]
        sheets.append({
            "title": ws.title,
            "dimensions": ws.dimensions,
            "max_row": ws.max_row, "max_column": ws.max_column,
            "freeze_panes": ws.freeze_panes,
            "auto_filter": ws.auto_filter.ref,
            "header": header,
            "header_style": {"bold": ws["A1"].font.b, "fill": ws["A1"].fill.fgColor.rgb, "fill_type": ws["A1"].fill.fill_type},
            "column_widths": {get_column_letter(i): ws.column_dimensions[get_column_letter(i)].width
                              for i in range(1, ws.max_column + 1)},
            "rows": [[c.value for c in row] for row in ws.iter_rows(min_row=2, max_row=None if max_rows is None else max_rows + 1)],
            "status_fill_by_row": [r[9].fill.fgColor.rgb if ws.title != "Summary" and len(r) > 9 and r[9].fill.fill_type else None
                                   for r in ws.iter_rows(min_row=2, max_row=None if max_rows is None else max_rows + 1)],
            "cell_types": sorted({type(c.value).__name__ for row in ws.iter_rows(min_row=2) for c in row}),
        })
    return {"sheet_order": wb.sheetnames, "sheets": sheets}


def main() -> None:
    from audit import export, views

    conn = open_copy()
    shapes = {}
    shapes["one_collection_all_rows"] = describe(export.build_workbook(conn, [(COLLECTION, None)]))
    shapes["one_collection_issues_in_price_area"] = describe(export.build_workbook(
        conn, [(COLLECTION, views.Filters(show_done=True, issues=True, area="price"))]), max_rows=10)
    shapes["two_collections"] = describe(export.build_workbook(conn, [(COLLECTION, None), (TWO_SHEET_VIEW, None)]), max_rows=10)
    write_json(GOLDEN / "excel-shape.json", {
        "constants": {"columns": export.COLUMNS, "widths": export.WIDTHS, "fills": export.FILLS},
        "filters_fields": sorted(views.Filters.__dataclass_fields__),
        "shapes": shapes,
    })
    one = shapes["one_collection_all_rows"]
    print("sheets:", one["sheet_order"], "| rows per sheet:", {s["title"]: s["max_row"] for s in one["sheets"]})


if __name__ == "__main__":
    main()
