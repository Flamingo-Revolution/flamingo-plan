"""Importer: a Plani Flamingo site repository (Albania, local elections 2027) → the standard dataset.

Reads what the site itself reads, without changing anything there:

    data/generated/national.json, data/generated/cities/*.json   access per bashki and njësi (`npm run data`)
    data/editorial/sheets.json                                    candidates, mandates, scandals, events, local points
    data/elections/kryetaret.csv, keshillat.csv                  mayors before 2015, councils after
    data/sources/instat/education-municipal-2023-2024.csv        class size (a metric of the catalogue)
    src/data/bashkite/population.ts                                        2023 census population
    src/editorial/cities/*.ts                                     local points written in code (needs `node`, optional)
"""
from __future__ import annotations

import csv
import json
import re
import shutil
import subprocess
from datetime import date
from pathlib import Path

from .model import (Assessment, Candidate, Case, Council, Dataset, Indicators, LocalPoint, Mandate, Municipality,
                    Source, Unit, UnitResult)

FIELD = {"konfirmuar": "confirmed", "nuk-konfirmohet": "refuted"}


def _ind(d: dict) -> Indicators:
    return Indicators(homes=d.get("homes", 0), floor_km2=d.get("floorKm2", 0.0), area_km2=d.get("areaKm2", 0.0),
                      counts=d.get("counts", {}), access=d.get("access", {}), quality=d.get("quality", {}),
                      rated=d.get("rated", {}), floor_without=d.get("floorWithout", {}), cycle_km=d.get("cycleKm", 0.0),
                      index=d.get("index", 0.0), homes_per_km2=d.get("homesPerKm2"))


def _srcs(xs) -> list[Source]:
    return [Source(label=s.get("label") or s.get("url", ""), url=s.get("url", ""), date=s.get("date")) for s in xs or []]


def _csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return [{k.strip(): (v or "").strip() for k, v in r.items()} for r in csv.DictReader(fh)]


def _census(repo: Path) -> dict[str, int]:
    p = repo / "src/data/bashkite/population.ts"
    if not p.exists():
        return {}
    return {k.strip("'\""): int(v) for k, v in re.findall(r"('[\w-]+'|[\w]+):\s*(\d+)", p.read_text(encoding="utf-8"))}


def _local_from_code(repo: Path, warn) -> dict[str, list[dict]]:
    """Local points written in src/editorial/cities/<slug>.ts, evaluated with node (type stripping, Node 22.18+)."""
    files = sorted((repo / "src/editorial/cities").glob("*.ts"))
    if not files or not shutil.which("node"):
        if files:
            warn("node not found: local points in src/editorial/cities/*.ts are skipped")
        return {}
    script = ("const out={};for(const f of process.argv.slice(1)){const m=await import(f);"
              "const s=f.split('/').pop().replace(/\\.ts$/,'');if(m.default?.local)out[s]=m.default.local}"
              "console.log(JSON.stringify(out))")
    try:
        r = subprocess.run(["node", "--input-type=module", "-e", script, *(str(f.resolve()) for f in files)],
                           capture_output=True, text=True, timeout=60, check=True)  # absolute paths: import() takes no bare names
        return json.loads(r.stdout)
    except (subprocess.SubprocessError, ValueError) as e:
        warn(f"could not read local points from code: {e}")
        return {}


#: The sheet's quality marks of a service, as scores 0–1 (src/data/problemet/quality.ts).
QUALITY = {"e-mire": 1.0, "mesatare": 0.6, "e-dobet": 0.3}


def service_edits(repo: str | Path) -> list[dict]:
    """The reviewed corrections of services from data/editorial/sheets.json, in the form osm.build takes."""
    path = Path(repo) / "data/editorial/sheets.json"
    sheets = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    out = []
    for city in sheets.values():
        for e in city.get("services") or []:
            out.append({k: v for k, v in {"osm": e.get("osm"), "pillar": e.get("pillar"), "at": e.get("at"), "state": e.get("state"),
                                          "quality": QUALITY.get(e["quality"]) if e.get("quality") else None}.items() if v})
    return out


def load(repo: str | Path, warn=print) -> Dataset:
    repo = Path(repo)
    national = json.loads((repo / "data/generated/national.json").read_text(encoding="utf-8"))
    census = _census(repo)
    edu = {r["slug"]: r for r in _csv(repo / "data/sources/instat/education-municipal-2023-2024.csv")} \
        if (repo / "data/sources/instat/education-municipal-2023-2024.csv").exists() else {}

    munis: dict[str, Municipality] = {}
    for c in national["cities"]:
        metrics: dict[str, float] = {}
        if c["slug"] in census:
            metrics["population"] = census[c["slug"]]
        if (e := edu.get(c["slug"])) and e.get("class_size_9_year"):
            metrics["class_size"] = float(e["class_size_9_year"])
        pop = c.get("population") or {}
        munis[c["slug"]] = Municipality(slug=c["slug"], name=c["name"], region=c.get("county", ""), indicators=_ind(c),
                                        population=pop.get("value"), population_source=pop.get("source"),
                                        center=c.get("center"), metrics=metrics, osm_id=c.get("id"), wikidata=c.get("wikidata"))

    units: list[Unit] = []
    for f in sorted((repo / "data/generated/cities").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for u in d["units"]:
            units.append(Unit(slug=u["slug"], municipality=d["city"]["slug"], name=u["name"], kind=u["kind"],
                              indicators=_ind(u), population=(u.get("population") or {}).get("value"),
                              population_source=(u.get("population") or {}).get("source"),
                              places=u.get("places", []), osm_id=u.get("id"), wikidata=u.get("wikidata")))

    elections = repo / "data/elections"
    unit_results = [
        UnitResult(municipality=r["bashkia"], year=int(r["viti"]), unit=r["njesia"] or None, town=r["qytet"] == "po",
                   mayor=r["kryetari"], party=r["partia"], side=r["krahu"] or None)
        for r in _csv(elections / "kryetaret.csv")
    ]
    councils = [
        Council(municipality=r["bashkia"], year=int(r["viti"]),
                seats={"ps": int(r["ps"]), "pd": int(r["pd"]), "tjeter": int(r["te_tjera"])}, total=int(r["gjithsej"]),
                source=Source(r["burimi_emri"] or r["burimi"], r["burimi"]) if r["burimi"] else None,
                checked=r.get("kontrolluar_me_kqz") or None)
        for r in _csv(elections / "keshillat.csv")
    ]

    sheets = json.loads((repo / "data/editorial/sheets.json").read_text(encoding="utf-8"))
    code_local = _local_from_code(repo, warn)
    ds = Dataset(country="albania", generated_at=date.today().isoformat(),
                 sources=[Source("OpenStreetMap contributors (ODbL)", "https://www.openstreetmap.org/copyright", national.get("fetchedAt")),
                          Source("INSTAT, Census 2023", "https://www.instat.gov.al/media/14303/cens-2023.pdf"),
                          Source("Plani Flamingo editorial data", "data/editorial/sheets.json")],
                 municipalities=munis, units=units, unit_results=unit_results, councils=councils)
    for slug, e in sheets.items():
        for c in e.get("candidates", []):
            ds.candidates.append(Candidate(id=c["id"], municipality=slug, name=c["name"], role=c.get("side", ""),
                                           party=c.get("party"), bio=c.get("bio", ""), status=c.get("status", "draft")))
        for m in e.get("mandates", []):
            ds.mandates.append(Mandate(municipality=slug, start=m["from"], end=m.get("to"), name=m.get("name", ""),
                                       party=m.get("party"), how=m.get("how", ""), candidate=m.get("candidate"),
                                       sources=_srcs(m.get("sources"))))
        for s in e.get("scandals", []):
            ds.scandals.append(Case(municipality=slug, date=s.get("date", ""), title=s["title"], kind=s.get("stage", ""),
                                    summary=s.get("summary", ""), people=s.get("people", []),
                                    sources=_srcs(s.get("sources")), status=s.get("status", "draft")))
        for v in e.get("events", []):
            ds.events.append(Case(municipality=slug, date=v.get("date", ""), title=v["title"], kind=v.get("kind", ""),
                                  summary=v.get("summary", ""), people=v.get("people", []),
                                  sources=_srcs(v.get("sources")), status=v.get("status", "draft")))
        # Rows of the sheet's Pikat vendore tab replace the points written in code.
        for p in e.get("local") or code_local.get(slug, []):
            ds.local_points.append(LocalPoint(id=p["id"], municipality=slug, title=p["title"], group=p.get("group", ""),
                                              body=p.get("body", ""), frameworks=p.get("frameworks", []),
                                              principles=p.get("flamingo", []), sources=_srcs(p.get("sources")),
                                              status=p.get("status", "draft")))
        for a in e.get("assessments", []):
            ds.assessments.append(Assessment(municipality=slug, recommendation=a["rec"], rater=a.get("by", ""),
                                             need=a.get("need"), feasibility=a.get("feasibility"),
                                             field=FIELD.get(a.get("field") or "", None), note=a.get("note", ""),
                                             status=a.get("status", "final")))
    for slug, pts in code_local.items():
        if slug not in sheets:
            warn(f"local points for unknown bashki {slug} skipped")
    return ds
