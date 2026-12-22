"""The campaign: the plan in phases, the materials kit, and where to go first.

* **plan**: phases of steps, each `ready`, `partial` or `missing` (campaign.toml). `readiness` counts them.
* **facts**: what every material of a municipality is filled with: its name, access index and rank, the three
  services it lacks most, and three proposals (its local points first, then the musts of its programme). The text
  fields of campaign.toml are templates over these facts (`{name}`, `{lacks}`, `{proposals}`).
* **field plan**: the election map ordered by the swing index, with each municipality's access index and the units
  furthest from services beside it. The two are shown side by side, not merged into one score.
"""
from __future__ import annotations

from collections import Counter

from .model import Dataset, Municipality, Spec
from .programme import Scorer
from .swing import Swing
from .territory import by_weakness, hround, index_of


def readiness(spec: Spec) -> dict:
    states = Counter(s.state for p in spec.phases for s in p.steps)
    return {
        "ready": states["ready"], "partial": states["partial"], "missing": states["missing"],
        "phases": [{"id": p.id, "title": p.title, "when": p.when, **Counter(s.state for s in p.steps)} for p in spec.phases],
    }


def facts(spec: Spec, ds: Dataset, scorer: Scorer, m: Municipality, rank: int, rank_of: int) -> dict:
    ind = m.indicators
    share = lambda k: hround(100 * ind.floor_without.get(k, 0) / ind.floor_km2) if ind.floor_km2 else 0  # noqa: E731
    lack_tpl = spec.country.get("lack_text", "of homes have no {pillar} within {minutes} minutes on foot")
    lacks = [
        {"value": f"{share(k)}%", "pillar": k,
         "text": lack_tpl.format(pillar=spec.pillars[k].label.lower(), minutes=spec.pillars[k].minutes)}
        for k in by_weakness(ind.access, spec.priority_pillars) if ind.access[k] < 85 and share(k) > 0
    ][:3]
    members = m.parts or [m.slug]
    local = [p.title for p in ds.local_points if p.municipality in members and p.status != "draft"]
    must = [s.rec.title for s in scorer.tiers(scorer.score(m))["must"]]
    return {"slug": m.slug, "name": m.name, "index": hround(index_of(spec, ind.access)), "rank": rank, "rank_of": rank_of,
            "lacks": lacks, "proposals": (local + must)[:3]}


def texts(spec: Spec, f: dict) -> dict[str, str]:
    """The default texts of every material field for one municipality."""
    values = {
        "name": f["name"], "index": f["index"], "rank": f["rank"], "rank_of": f["rank_of"],
        "lacks": "\n".join(f"{x['value']} {x['text']}" for x in f["lacks"]),
        "proposals": "\n".join(f["proposals"]),
    }
    out = {}
    for key, field in spec.text_fields.items():
        try:
            out[key] = str(field.get("default", "")).format(**values)
        except (KeyError, IndexError):
            out[key] = str(field.get("default", ""))
    return out


def materials(spec: Spec) -> list[dict]:
    status = lambda m: "planned" if m.kind == "planned" else "ready" if m.checked or m.kind == "cards" else "proof"  # noqa: E731
    return [{"id": m.id, "group": m.group, "name": m.name, "format": m.format, "paper": m.paper, "how": m.how,
             "use": m.use, "fields": m.fields, "status": status(m),
             "in_zip": not spec.material_groups.get(m.group, {}).get("extra", False)} for m in spec.materials]


def field_plan(spec: Spec, ds: Dataset, swings: list[Swing], n_units: int = 3) -> list[dict]:
    min_homes = spec.weights.get("min_homes", 50)
    rows = []
    for s in swings:
        m = ds.municipalities[s.slug]
        units = sorted((u for u in ds.units_of(s.slug) if u.indicators.homes >= min_homes),
                       key=lambda u: index_of(spec, u.indicators.access))[:n_units]
        rows.append({"slug": s.slug, "name": m.name, "region": m.region, "swing": None if s.index is None else hround(s.index, 1),
                     "access_index": index_of(spec, m.indicators.access),
                     "units_first": [{"slug": u.slug, "name": u.name, "access_index": index_of(spec, u.indicators.access),
                                      "homes": u.indicators.homes} for u in units]})
    return rows
