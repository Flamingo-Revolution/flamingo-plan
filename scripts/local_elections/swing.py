"""The swing index: how open each municipality's race looks for an independent, 0 (settled) to 100 (open).

An indicator from the dataset, not a forecast. Four parts, each 0–100, weighted equally; a part without data is left
out of the mean (and the result says so):

* **changes**: how often the side holding the municipality changed, over `swing.years` of the spec. For years before
  `swing.units_until` the municipality was several old units: the side of the main town (or, without one, of most
  units). Later, the mandate that began in that cycle. `today`: the incumbent's side.
* **closeness**: how close the council of `swing.council_year` was: 100 when the two largest sides had equal seats.
* **room**: the share of that council's seats outside the `swing.major` sides.
* **weakness**: documented cases plus disruptions (events) since `swing.events_since`, capped at `swing.weakness_cap`.

A merged municipality is one race: its parts are summed, and one trail is kept per old municipality.
"""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field

from .model import Dataset, Spec
from .territory import parts_of, jsum

PARTS = {
    "changes": "How often the governing side changed",
    "closeness": "How close the last council was",
    "room": "Council seats outside the major sides",
    "weakness": "Documented cases and disruptions since the last election",
}


@dataclass
class Swing:
    slug: str
    members: list[str]
    index: float | None  # None: no political data at all
    parts: dict[str, float | None]
    trails: list[list[str | None]]
    facts: dict = field(default_factory=dict)


def _side_by_units(spec: Spec, ds: Dataset, slug: str, year: int) -> str | None:
    rows = [r for r in ds.unit_results if r.municipality == slug and r.year == year]
    homes = {u.slug: u.indicators.homes for u in ds.units if u.municipality == slug}
    main = next((r for r in rows if r.unit is None), None)
    if main is None:
        towns = sorted((r for r in rows if r.town), key=lambda r: -homes.get(r.unit or "", 0))
        main = towns[0] if towns else None
    if main and main.side:
        return main.side
    count = Counter(r.side for r in rows if r.side).most_common(2)
    if count and (len(count) == 1 or count[0][1] > count[1][1]):
        return count[0][0]
    return None


def _side_by_mandate(spec: Spec, ds: Dataset, slug: str, year: int) -> str | None:
    cycles = sorted(spec.swing["cycles"])
    nxt = next((c for c in cycles if c > year), 9999)
    mandates = sorted((m for m in ds.mandates if m.municipality == slug), key=lambda m: m.start)
    m = next((m for m in mandates if year <= int(m.start[:4]) < nxt), None)
    return spec.side_of(m.party) if m else None


def _incumbent_side(spec: Spec, ds: Dataset, slug: str) -> str | None:
    c = next((c for c in ds.candidates if c.municipality == slug and c.role == "incumbent"), None)
    return spec.side_of(c.party) if c else None


def _facts(spec: Spec, ds: Dataset, slug: str) -> dict:
    sw = spec.swing
    trail = []
    for y in sw["years"]:
        if y == "today":
            trail.append(_incumbent_side(spec, ds, slug))
        elif int(y) < sw.get("units_until", 0):
            trail.append(_side_by_units(spec, ds, slug, int(y)))
        else:
            trail.append(_side_by_mandate(spec, ds, slug, int(y)))
    changes = pairs = 0
    for a, b in zip(trail, trail[1:]):
        if a and b:
            pairs += 1
            changes += a != b
    council = next((c for c in ds.councils if c.municipality == slug and c.year == sw["council_year"]), None)
    since = sw.get("events_since", "")
    return {
        "trail": trail, "changes": changes, "pairs": pairs, "council": council,
        "cases": jsum(1 for s in ds.scandals if s.municipality == slug and s.sourced),
        "events": jsum(1 for e in ds.events if e.municipality == slug and e.sourced and e.date >= since),
    }


def swing_of(spec: Spec, ds: Dataset, slug: str) -> Swing:
    sw = spec.swing
    members = parts_of(spec, slug) or [slug]
    allf = [_facts(spec, ds, s) for s in members]
    changes, pairs = jsum(f["changes"] for f in allf), jsum(f["pairs"] for f in allf)
    cases, events = jsum(f["cases"] for f in allf), jsum(f["events"] for f in allf)
    seats = None
    if all(f["council"] for f in allf):  # seats are added up only when every part has its council
        side_ids = [s.id for s in spec.sides]
        seats = {s: jsum(f["council"].seats.get(s, 0) for f in allf) for s in side_ids}
        seats["total"] = jsum(f["council"].total for f in allf)
    major = sw.get("major", [])
    parts: dict[str, float | None] = {"changes": changes / pairs * 100 if pairs else None, "closeness": None, "room": None}
    if seats and seats["total"]:
        top = sorted((v for k, v in seats.items() if k != "total"), reverse=True) + [0, 0]
        parts["closeness"] = (1 - (top[0] - top[1]) / seats["total"]) * 100
        parts["room"] = jsum(v for k, v in seats.items() if k not in major and k != "total") / seats["total"] * 100
    cap = sw.get("weakness_cap", 3)
    # Without any case or event in the whole dataset, nobody has documented them yet: no data, not "no weakness".
    parts["weakness"] = min(cases + events, cap) / cap * 100 if (ds.scandals or ds.events) else None
    have = [v for v in parts.values() if v is not None]
    # Unrounded: whoever shows them rounds (the site with Math.round, the reports with hround).
    return Swing(slug, members, jsum(have) / len(have) if have else None, parts, [f["trail"] for f in allf],
                 {"changes": changes, "pairs": pairs, "seats": seats, "cases": cases, "events": events})


def swing_all(spec: Spec, ds: Dataset, slugs: list[str]) -> list[Swing]:
    return sorted((swing_of(spec, ds, s) for s in slugs), key=lambda s: -(s.index if s.index is not None else -1))
