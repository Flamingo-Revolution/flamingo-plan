"""Governance by bashki, from sources already in this repository: the general local plan (AKPT) and the published
2026 budget (each bashki's site).

    python3 data/sources/qeverisja/build.py

Writes governance-municipal.csv next to this script, one row per bashki (61):

    ppv_approved           1 if the AKPT lists an approved PPV, 0 if it is still being drafted
    ppv_year               year of the original approval
    ppv_changes            later changes, revisions or corrections the AKPT lists
    budget_2026_final      1 if a final 2026 budget or PBA 2026–2028 was found, 0 if only a draft; empty when no
                           document was found (site unreachable or not searched yet: unknown, not a "no")
"""
from __future__ import annotations

import csv
from pathlib import Path

HERE = Path(__file__).parent
SOURCES = HERE.parent


def read(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def main() -> None:
    budget: dict[str, int] = {}
    for r in read(SOURCES / "buxheti/buxheti.csv"):
        if r["cycle"] == "2026-2028":
            budget[r["slug"]] = max(budget.get(r["slug"], 0), 1 if r["status"] == "perfundimtar" else 0)
    rows = []
    for r in read(SOURCES / "akpt/ppv.csv"):
        assert r["status"] in ("miratuar", "ne_hartim"), r
        rows.append({"slug": r["slug"], "ppv_approved": int(r["status"] == "miratuar"),
                     "ppv_year": r["ppv_date"][:4], "ppv_changes": r["changes"] or "0",
                     "budget_2026_final": budget.get(r["slug"], "")})
    assert len(rows) == 61 and set(budget) <= {r["slug"] for r in rows}
    with (HERE / "governance-municipal.csv").open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"Wrote governance-municipal.csv: {len(rows)} bashki, {sum(r['ppv_approved'] for r in rows)} with an approved PPV, "
          f"budget found for {len(budget)} ({sum(budget.values())} final)")


if __name__ == "__main__":
    main()
