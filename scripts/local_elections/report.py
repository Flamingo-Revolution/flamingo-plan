"""Run the whole analysis on a dataset and write its outputs.

    out/
      national.json                 the election map ranked by access, the swing index, plan readiness
      municipalities/<slug>.json    one municipality: facts, access, swing, scored programme and tiers, unit
                                    priorities, the default texts of every material
      field-plan.csv                where to go first: swing and access side by side, with the units to start in
      recommendations.md            the programme of every municipality, readable
      campaign.md                   the plan's phases and the materials kit
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

from . import campaign
from .dataset import _plain
from .model import Dataset, Spec
from .programme import QUADRANTS, Scored, Scorer
from .swing import PARTS, swing_all
from .territory import hround, index_of, election_map, priorities_of, ranking


def _r(x: float | None) -> float | None:
    return None if x is None else hround(x, 1)


def _scored(s: Scored) -> dict:
    return {
        "id": s.rec.id, "title": s.rec.title, "group": s.rec.group, "domain": s.rec.domain, "tier": s.tier,
        "filler": s.filler, "priority": s.priority, "feasibility": s.feasibility, "quadrant": s.quadrant,
        "low_confidence": s.low_confidence, "components": s.components, "feasibility_parts": s.feasibility_parts,
        "experts": {"need": s.experts.need, "feasibility": s.experts.feasibility, "raters": len(s.experts.final),
                    "pending": s.experts.pending, "disagree": s.experts.disagree, "field": s.experts.field},
        "units": [u.slug for u in s.units], "basis": s.basis, "frameworks": s.rec.frameworks,
        "principles": s.rec.principles, "draft": s.rec.draft,
    }


def analyze(spec: Spec, ds: Dataset) -> dict:
    """Everything the outputs are made of, as plain data."""
    target = election_map(spec, ds)
    ranked = ranking(spec, target)
    scorer = Scorer(spec, ds)
    swings = swing_all(spec, ds, [m.slug for m in target])
    swing_by = {s.slug: s for s in swings}
    munis = {}
    for m, idx, rank in ranked:
        scored = scorer.score(m)
        tiers = scorer.tiers(scored)
        facts = campaign.facts(spec, ds, scorer, m, rank, len(ranked))
        units = ds.units_of(m.slug)
        local = [p for p in ds.local_points if p.municipality in (m.parts or [m.slug])]
        munis[m.slug] = {
            "slug": m.slug, "name": m.name, "region": m.region, "parts": m.parts, "population": m.metrics.get("population", m.population),
            "access_index": idx, "rank": rank, "rank_of": len(ranked), "indicators": _plain(m.indicators),
            "swing": {**_plain(swing_by[m.slug]), "index": _r(swing_by[m.slug].index),
                      "parts": {k: _r(v) for k, v in swing_by[m.slug].parts.items()}},
            "programme": {"must": [_scored(s) for s in tiers["must"]], "second": [_scored(s) for s in tiers["second"]],
                          "others": [_scored(s) for s in tiers["others"]],
                          "local": [_plain(p) for p in local]},
            "units": [{"slug": u.slug, "name": u.name, "kind": u.kind, "homes": u.indicators.homes,
                       "access_index": index_of(spec, u.indicators.access), "act_on": priorities_of(u, m, spec.priority_pillars)} for u in units],
            "facts": facts, "texts": campaign.texts(spec, facts),
        }
    return {
        "country": spec.country, "generated_from": ds.generated_at, "municipalities": munis,
        "ranking": [{"slug": m.slug, "name": m.name, "access_index": i, "rank": r} for m, i, r in ranked],
        "swing": [{"slug": s.slug, "name": ds.municipalities[s.slug].name, "index": _r(s.index),
                   "parts": {k: _r(v) for k, v in s.parts.items()}} for s in swings],
        "field_plan": campaign.field_plan(spec, ds, swings),
        "readiness": campaign.readiness(spec), "materials": campaign.materials(spec),
    }


def write(spec: Spec, result: dict, out: str | Path) -> Path:
    out = Path(out)
    (out / "municipalities").mkdir(parents=True, exist_ok=True)
    dump = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")  # noqa: E731
    dump(out / "national.json", {k: v for k, v in result.items() if k != "municipalities"})
    for slug, m in result["municipalities"].items():
        dump(out / "municipalities" / f"{slug}.json", m)

    with (out / "field-plan.csv").open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["order", "slug", "name", "region", "swing", "access_index", "units_first"])
        for i, r in enumerate(result["field_plan"], 1):
            w.writerow([i, r["slug"], r["name"], r["region"], r["swing"], r["access_index"],
                        "; ".join(f"{u['name']} ({u['access_index']})" for u in r["units_first"])])

    (out / "recommendations.md").write_text(_recommendations_md(spec, result), encoding="utf-8")
    (out / "campaign.md").write_text(_campaign_md(spec, result), encoding="utf-8")
    return out


def _recommendations_md(spec: Spec, r: dict) -> str:
    lv = spec.country.get("levels", {})
    lines = [f"# Programme recommendations · {spec.country['name']} · {spec.country.get('election', '')}", "",
             f"Computed from the dataset of {r['generated_from']}. Priority (need) and feasibility are 0–100 and kept apart. "
             "The musts are the three points with the most need that can be delivered within the mandate.", "",
             "| Quadrant | Meaning |", "| --- | --- |", *[f"| {k} | {v} |" for k, v in QUADRANTS.items()], ""]
    for slug, m in sorted(r["municipalities"].items(), key=lambda x: x[1]["rank"]):
        lines += [f"## {m['name']}", "",
                  f"{lv.get('municipality', 'Municipality')} {m['rank']}/{m['rank_of']} by access ({m['access_index']}), "
                  f"swing {m['swing']['index'] if m['swing']['index'] is not None else 'no data'}.", ""]
        if m["programme"]["local"]:
            lines += ["Local points: " + "; ".join(p["title"] + (" (draft)" if p["status"] == "draft" else "") for p in m["programme"]["local"]), ""]
        lines += ["| Tier | Point | Priority | Feasibility | Quadrant | Start in |", "| --- | --- | --: | --: | --- | --- |"]
        for t in ("must", "second"):
            for s in m["programme"][t]:
                flag = " *(filler)*" if s["filler"] else ""
                lines.append(f"| {t} | {s['title']}{flag} | {s['priority'] if s['priority'] is not None else '–'} | "
                             f"{s['feasibility']} | {s['quadrant'] or '–'} | {', '.join(s['units']) or '–'} |")
        lines.append("")
    return "\n".join(lines)


def _campaign_md(spec: Spec, r: dict) -> str:
    rd = r["readiness"]
    label = {"ready": "Ready", "partial": "Partial", "missing": "Missing"}
    lines = [f"# Campaign plan · {spec.country['name']}", "",
             f"{rd['ready']} ready, {rd['partial']} partial, {rd['missing']} missing.", ""]
    for i, p in enumerate(spec.phases, 1):
        lines += [f"## {i}. {p.title} ({p.when})", "", p.goal, ""]
        lines += [f"- **{label[s.state]}** · {s.title}: {s.body}" + (f" ({s.link})" if s.link else "") for s in p.steps]
        lines.append("")
    lines += ["## Where to go first", "", "Swing index (how open the race is) and access index (how well served), side by side.", "",
              "| # | Municipality | Swing | Access | Units to start in |", "| --: | --- | --: | --: | --- |"]
    for i, f in enumerate(r["field_plan"], 1):
        lines.append(f"| {i} | {f['name']} | {f['swing'] if f['swing'] is not None else '–'} | {f['access_index']} | "
                     + ", ".join(f"{u['name']} ({u['access_index']})" for u in f["units_first"]) + " |")
    lines += ["", "Swing parts: " + "; ".join(f"{k}: {v}" for k, v in PARTS.items()), "", "## Materials", "",
              "| Group | Material | Format | Status | In the ZIP |", "| --- | --- | --- | --- | --- |"]
    for m in r["materials"]:
        g = spec.material_groups.get(m["group"], {}).get("title", m["group"])
        lines.append(f"| {g} | {m['name']} | {m['format'] or ''} | {m['status']} | {'yes' if m['in_zip'] else 'if ticked'} |")
    return "\n".join(lines) + "\n"
