"""What the Plani Flamingo site reads: the analysis, as JSON in the shapes of its TypeScript types.

The site computes nothing itself: it renders these files. `local-elections site` writes them to
`data/generated/analysis/`:

    pillars.json     the mapped services: labels, colours, walking distance, OSM rule (small: the maps load it)
    spec.json        the rest of the country spec: the catalogue and its frameworks, principles, weights
    merged.json      the merged municipalities of the reform, with their units ({ city, units } per entry)
    programme.json   per municipality (the old map and the merged ones): every recommendation scored, in order,
                     with its tier
    swing.json       the swing index of the election map, most open first
    facts.json       per municipality of the election map: what the materials are filled with

Keys are camelCase, as the site's types have them. Quadrants and expert field checks use the site's words.
"""
from __future__ import annotations

import json
from pathlib import Path

from . import campaign
from .model import Dataset, Municipality, Spec, Unit
from .programme import Scorer
from .swing import swing_all
from .territory import election_map, merged_slug, ranking, receivers

QUADRANT = {"start": "fillo", "prepare": "pergatit", "verify": "verifiko", "quick": "shpejt", "later": "pret"}
FIELD = {"confirmed": "konfirmuar", "refuted": "nuk-konfirmohet"}


def _pillars(spec: Spec) -> dict:
    return {"pillars": {k: {"label": p.label, "short": p.short, "hint": p.hint, "walkM": _num(p.walk_m), "minutes": p.minutes,
                            "color": p.color, "rule": rule_text(p)} for k, p in spec.pillars.items()},
            "indexPillars": spec.index_pillars, "priorityPillars": spec.priority_pillars,
            "mapPillars": spec.map_pillars}


def _spec(spec: Spec) -> dict:
    w = spec.weights
    return {
        "country": spec.country,
        "frameworks": spec.frameworks,
        "flamingoPrinciples": spec.principles,
        "principles": spec.good_governance,
        "expertiseAreas": spec.expertise,
        "competences": {k: {"label": c.label, "score": c.score} for k, c in spec.competences.items()},
        "costLabels": {str(k): c.label for k, c in spec.costs.items()},
        "groups": spec.groups,
        "mapless": w.get("mapless_domains", []),
        "weights": {
            "need": w["need"], "priority": w["priority"],
            "expert": {"feasibilityShare": w["expert"]["feasibility_share"], "disagree": w["expert"]["disagree"],
                       "minRaters": w["expert"]["min_raters"]},
            "feasibility": w["feasibility"], "split": w["split"],
            "tier": {"priority": w["tier"]["priority"], "feasibility": w["tier"]["feasibility"], "size": w["tier"]["size"],
                     "minPriority": w["tier"]["min_priority"], "domainPenalty": w["tier"]["domain_penalty"]},
        },
        "recommendations": [
            {k: v for k, v in {
                "id": r.id, "domain": r.domain, "group": r.group, "title": r.title, "body": r.body, "scope": r.scope,
                "target": r.target, "need": r.need.method if r.need.method != "coverage_gap" else None, "ranked": r.ranked or None, "basis": r.basis, "competence": r.competence, "cost": r.cost,
                "months": r.months, "frameworks": r.frameworks, "flamingo": r.principles, "expertise": r.expertise,
                "principles": r.good_governance, "evidence": r.evidence, "draft": r.draft or None, "focus": r.focus or None,
            }.items() if v is not None}
            for r in spec.recommendations
        ],
    }


def _city(m: Municipality, rank: int, rank_of: int, n_units: int) -> dict:
    i = m.indicators
    return {
        "id": m.osm_id, "slug": m.slug, "name": m.name, "county": m.region,
        "population": {"value": m.population, "source": m.population_source} if m.population else None,
        "areaKm2": i.area_km2, "homes": i.homes, "units": n_units, "counts": i.counts, "access": i.access,
        "quality": i.quality, "rated": i.rated, "index": i.index, "rank": rank, "rankOf": rank_of, "cycleKm": i.cycle_km,
        "floorKm2": i.floor_km2, "floorWithout": i.floor_without, "center": m.center, "plus": m.parts,
    }


def _unit(u: Unit, rank: int) -> dict:
    i = u.indicators
    return {k: v for k, v in {
        "id": u.osm_id, "slug": u.slug, "name": u.name, "kind": u.kind, "areaKm2": i.area_km2, "homes": i.homes,
        "homesPerKm2": i.homes_per_km2 if i.homes_per_km2 is not None else (round(i.homes / i.area_km2) if i.area_km2 else 0),
        "population": {"value": u.population, "source": u.population_source} if u.population else None,
        "wikidata": u.wikidata, "places": u.places, "counts": i.counts, "access": i.access, "quality": i.quality,
        "rated": i.rated, "cycleKm": i.cycle_km, "index": i.index, "rank": rank,
    }.items() if v is not None}


def export(spec: Spec, ds: Dataset, out: str | Path) -> dict[str, int]:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    target = election_map(spec, ds)  # adds the merged municipalities to ds
    ranks = {m.slug: (r, len(target)) for m, _, r in ranking(spec, target)}
    merged = [ds.municipalities[merged_slug(spec, r)] for r in receivers(spec)]
    scorer = Scorer(spec, ds)

    programme = {}
    for m in [x for x in ds.municipalities.values() if not x.parts] + merged:
        scored = scorer.score(m)
        tiers = scorer.tiers(scored)
        pick = {s.rec.id: n for n, s in enumerate(tiers["must"] + tiers["second"])}
        programme[m.slug] = [{
            "id": s.rec.id, "priority": s.priority, "components": s.components, "feasibility": s.feasibility,
            "feasibilityModel": s.feasibility_model, "feasibilityParts": s.feasibility_parts,
            "quadrant": QUADRANT.get(s.quadrant) if s.quadrant else None, "lowConfidence": s.low_confidence,
            "experts": {"pending": s.experts.pending, "raters": s.experts.raters, "need": s.experts.need,
                        "feasibility": s.experts.feasibility, "spread": s.experts.spread, "disagree": s.experts.disagree,
                        "field": FIELD.get(s.experts.field) if s.experts.field else None},
            "units": [u.slug for u in s.units], "basis": s.basis,
            "tier": s.tier if s.rec.id in pick else None, "pick": pick.get(s.rec.id), "filler": s.filler if s.rec.id in pick else None,
        } for s in scored]

    swings = swing_all(spec, ds, [m.slug for m in target])
    swing = [{"slug": s.slug, "members": s.members, "index": s.index, "parts": s.parts, "trails": s.trails,
              "facts": {"changes": s.facts["changes"], "pairs": s.facts["pairs"],
                        **({"seats": {"ps": s.facts["seats"]["ps"], "pd": s.facts["seats"]["pd"],
                                      "tjeter": s.facts["seats"]["tjeter"], "total": s.facts["seats"]["total"]}}
                           if s.facts["seats"] else {}),
                        "cases": s.facts["cases"], "events": s.facts["events"]}} for s in swings]

    facts = {}
    for m in target:
        r, of = ranks[m.slug]
        f = campaign.facts(spec, ds, scorer, m, r, of)
        facts[m.slug] = {"lacks": [{"value": x["value"], "text": x["text"]} for x in f["lacks"]], "proposals": f["proposals"]}

    files = {
        "pillars.json": _pillars(spec), "spec.json": _spec(spec),
        "merged.json": [{"city": _city(m, ranks[m.slug][0], ranks[m.slug][1], len(ds.units_of(m.slug))),
                         "units": [_unit(u, n + 1) for n, u in enumerate(ds.units_of(m.slug))]} for m in merged],
        "programme.json": programme, "swing.json": swing, "facts.json": facts,
    }
    for name, data in files.items():
        (out / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return {name: len(data) for name, data in files.items()}


def _num(x: float) -> float | int:
    return int(x) if float(x).is_integer() else x


def rule_text(p) -> str:
    """A pillar's OpenStreetMap rule in one line, for the methodology page: `amenity=school OR …`."""
    def clause(c) -> str:
        parts = []
        for key, values in c.tags.items():
            pos = [v for v in values if not v.startswith("!")]
            neg = [v[1:] for v in values if v.startswith("!")]
            if pos:
                parts.append(f"{key}=*" if "*" in pos else f"{key}={'|'.join(pos)}")
            parts += [f"{key}!={v}" for v in neg]
        return " AND ".join(parts)
    text = " OR ".join(f"({clause(c)})" if len(p.match) > 1 and " AND " in clause(c) else clause(c) for c in p.match)
    if p.exclude:
        ex = " OR ".join(clause(c) for c in p.exclude)
        text = f"{f'({text})' if len(p.match) > 1 else text} AND NOT {f'({ex})' if len(p.exclude) > 1 else ex}"
    return text
