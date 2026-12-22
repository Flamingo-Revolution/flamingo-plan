"""Data layers: the simplest common shape for everything known about a place, whatever the source.

Eight layers, two kinds of thing:

* **facts**, numbers about a place: `population`, `social` (social classes), `services`, `infrastructure`,
  `governance` (how the municipality is run: plans, budgets, documented cases). All five live in one long table, one row per number: `place, variable, value, year, source`. The layer is the first part of
  the variable id (`population.total`, `services.shkolla.access`). A new source (a census table, an OSM extract, a
  yearbook) only has to produce rows like these.
* **statements**, linked to the facts by variable id: `problems` (a variable is bad in a place, or residents say so),
  `recommendations` (the catalogue: what a point does and which variable it moves) and `programme` (the points chosen
  for a place, each naming the problem it answers).

On disk, one folder of CSV files (open in any spreadsheet):

    places.csv           id, level, name, parent, parts      country > region > municipality > unit
    variables.csv        id, layer, label, unit              the dictionary: every variable a fact may use
    sources.csv          id, label, url, date
    facts.csv            place, variable, value, year, source
    problems.csv         id, place, variable, title, value, origin, source
    recommendations.csv  id, variable, domain, scope, title
    programme.csv        place, point, kind, tier, priority, feasibility, problem

What goes in is set in the country spec's `layers.toml`: the variable dictionary, the sources, the CSV tables to
read (a column → variable map each), and the rules that turn a fact into a problem.
"""
from __future__ import annotations

import csv
import fnmatch
import re
import tomllib
import unicodedata
from dataclasses import asdict, dataclass, fields
from pathlib import Path

from .model import Dataset, Indicators, Spec
from .programme import Scorer
from .territory import election_map

LAYERS = ("population", "social", "services", "infrastructure", "governance", "problems", "recommendations", "programme")
FACT_LAYERS = LAYERS[:5]
LEVELS = ("country", "region", "municipality", "unit")


@dataclass
class Place:
    id: str
    level: str
    name: str
    parent: str = ""
    #: A municipality made by a merger: the old ones it is made of, space-separated.
    parts: str = ""


@dataclass
class Variable:
    id: str
    layer: str
    label: str
    unit: str = ""


@dataclass
class SourceRef:
    id: str
    label: str
    url: str = ""
    date: str = ""


@dataclass
class Fact:
    place: str
    variable: str
    value: float
    year: str = ""
    source: str = ""
    #: Empty when the figure is the place's own; else the place it was taken from (its qark, say), as a stand-in.
    proxy: str = ""


@dataclass
class Problem:
    id: str
    place: str
    variable: str
    title: str
    value: str = ""
    #: 'data' (a rule on a fact), 'residents', 'experts', ...
    origin: str = "data"
    source: str = ""


@dataclass
class Rec:
    id: str
    variable: str
    domain: str
    scope: str
    title: str


@dataclass
class Point:
    place: str
    point: str
    #: 'catalogue' (a recommendation) or 'local' (a point only this place has)
    kind: str
    tier: str = ""
    priority: str = ""
    feasibility: str = ""
    problem: str = ""


@dataclass
class Layers:
    places: list[Place]
    variables: list[Variable]
    sources: list[SourceRef]
    facts: list[Fact]
    problems: list[Problem]
    recommendations: list[Rec]
    programme: list[Point]


FILES = {"places": Place, "variables": Variable, "sources": SourceRef, "facts": Fact, "problems": Problem,
         "recommendations": Rec, "programme": Point}


# ----------------------------------------------------------------------------------------------------- config


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def config(spec: Spec) -> dict:
    path = Path(spec.path) / "layers.toml"
    if not path.exists():
        raise FileNotFoundError(f"{path}: the spec has no layers.toml")
    with path.open("rb") as fh:
        return tomllib.load(fh)


def variables(spec: Spec, cfg: dict) -> list[Variable]:
    """The dictionary: the variables written in layers.toml, plus three per pillar of the spec (from the map), worded
    as `[pillar_variables]` says."""
    out = [Variable(id=k, layer=k.split(".")[0], label=v["label"], unit=v.get("unit", "")) for k, v in cfg.get("variables", {}).items()]
    words = {"count": ["{label}: count", "facilities"], "access": ["{label}, within {minutes} min on foot", "% of homes"],
             "quality": ["{label}: quality", "0–100"], **cfg.get("pillar_variables", {})}
    for key, p in spec.pillars.items():
        for part, (label, unit) in words.items():
            out.append(Variable(f"services.{key}.{part}", "services", label.format(label=p.label, minutes=p.minutes), unit))
    return out


# ----------------------------------------------------------------------------------------------------- facts


def from_indicators(place: str, ind: Indicators, source: str, year: str) -> list[Fact]:
    """What the map measured (OpenStreetMap, through `local-elections access`): services and infrastructure."""
    f = lambda v, x: Fact(place, v, x, year, source)  # noqa: E731
    out = [f("infrastructure.homes", ind.homes), f("infrastructure.floor_km2", ind.floor_km2),
           f("infrastructure.area_km2", ind.area_km2), f("infrastructure.cycle_km", ind.cycle_km)]
    if ind.homes_per_km2 is not None:
        out.append(f("infrastructure.homes_per_km2", ind.homes_per_km2))
    for k, n in ind.counts.items():
        out.append(f(f"services.{k}.count", n))
    for k, a in ind.access.items():
        out.append(f(f"services.{k}.access", a))
    for k, q in ind.quality.items():
        if q is not None:
            out.append(f(f"services.{k}.quality", q))
    return out


def _number(v: str | None) -> float | None:
    v = (v or "").strip()
    return float(v) if v else None


def from_politics(ds: Dataset, spec: Spec, slug: str, source: str) -> list[Fact]:
    """The political record (politics.json): documented cases and disruptions, counted as the swing index counts
    them (a source URL required; events since `swing.events_since`). A merged municipality sums its parts."""
    parts = ds.municipalities[slug].parts or [slug]
    since = spec.swing.get("events_since", "")
    cases = sum(1 for c in ds.scandals if c.municipality in parts and c.sourced)
    events = sum(1 for e in ds.events if e.municipality in parts and e.sourced and e.date >= since)
    return [Fact(slug, "governance.documented_cases", cases, "", source),
            Fact(slug, "governance.disruptions", events, since[:4], source)]


def from_table(path: Path, t: dict, place_ids: dict[str, str], merged: dict[str, list[str]]) -> tuple[list[Fact], list[str]]:
    """A wide CSV (a census or yearbook table), one row per place, as `[[tables]]` says: `columns` maps a column to a
    variable, `shares` makes a percentage from columns (`[[numerator columns], denominator column]`). With
    `additive = true` the columns are counts, and a merged municipality gets the sum of its parts.
    Returns the facts and the rows whose place could not be matched."""
    with path.open(encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.DictReader(fh))
    prefix = t.get("level", "municipality")
    skip = set(t.get("skip", []))
    by_place: dict[str, dict[str, str]] = {}
    unmatched = []
    for r in rows:
        if r[t["place"]] in skip:
            continue
        place = place_ids.get(f"{prefix}:{slugify(r[t['place']])}")
        if place:
            by_place[place] = r
        else:
            unmatched.append(r[t["place"]])
    if t.get("additive"):
        for slug, parts in merged.items():
            if all(p in by_place for p in parts):
                cols = set(t.get("columns", {})) | {c for num, den in t.get("shares", {}).values() for c in [*num, den]}
                by_place[slug] = {c: str(sum(_number(by_place[p][c]) or 0 for p in parts)) for c in cols}
    year, source = str(t.get("year", "")), t["source"]
    facts = []
    for place, r in by_place.items():
        for col, var in t.get("columns", {}).items():
            if (v := _number(r.get(col))) is not None:
                facts.append(Fact(place, var, v, year, source))
        for var, (num, den) in t.get("shares", {}).items():
            d = _number(r.get(den))
            if d:
                facts.append(Fact(place, var, round(100 * sum(_number(r.get(c)) or 0 for c in num) / d, 1), year, source))
    return facts, unmatched


# ----------------------------------------------------------------------------------------------------- build


def build(spec: Spec, ds: Dataset, root: str | Path = ".", extra_problems: list[Problem] | None = None,
          warn=print) -> Layers:
    cfg = config(spec)
    root = Path(root)
    target = election_map(spec, ds)  # adds the merged municipalities to the dataset
    in_election = {m.slug for m in target}
    regions = cfg.get("regions", {})
    country = spec.country["id"]

    # places
    places = [Place(country, "country", spec.country["name"])]
    for name in sorted({m.region for m in ds.municipalities.values() if m.region}):
        places.append(Place(f"region:{regions.get(name, slugify(name))}", "region", name, country))
    region_id = {p.name: p.id for p in places if p.level == "region"}
    for m in ds.municipalities.values():
        places.append(Place(m.slug, "municipality", m.name, region_id.get(m.region, country), " ".join(m.parts)))
    for u in ds.units:
        places.append(Place(f"{u.municipality}/{u.slug}", "unit", u.name, u.municipality))
    # how a table names a place: "<level>:<slug of its name or id>"
    lookup = {f"{p.level}:{slugify(p.name)}": p.id for p in places}
    lookup |= {f"{p.level}:{slugify(p.id.split(':')[-1])}": p.id for p in places}

    # facts: tables first, then what the dataset already holds
    merged = {m.slug: m.parts for m in ds.municipalities.values() if m.parts}
    facts: list[Fact] = []
    for t in cfg.get("tables", []):
        path = root / t["file"]
        if not path.exists():
            warn(f"table {t['file']}: not found, skipped")
            continue
        got, unmatched = from_table(path, t, lookup, merged)
        facts += got
        if unmatched:
            warn(f"table {t['file']}: no place for {', '.join(unmatched)}")
    osm = cfg.get("map", {})
    for m in ds.municipalities.values():
        facts += from_indicators(m.slug, m.indicators, osm.get("source", ""), str(osm.get("year", "")))
    for u in ds.units:
        pid = f"{u.municipality}/{u.slug}"
        facts += from_indicators(pid, u.indicators, osm.get("source", ""), str(osm.get("year", "")))
        if u.population:
            facts.append(Fact(pid, "population.total", u.population, "", osm.get("population_source", "")))
    if pol := cfg.get("politics"):
        for m in ds.municipalities.values():
            facts += from_politics(ds, spec, m.slug, pol["source"])
    have = {(f.place, f.variable) for f in facts}
    for name, mc in cfg.get("metrics", {}).items():
        for m in ds.municipalities.values():
            if name in m.metrics and (m.slug, mc["variable"]) not in have:
                facts.append(Fact(m.slug, mc["variable"], m.metrics[name], str(mc.get("year", "")), mc.get("source", "")))

    # proxies: a table with `proxy = true` (a qark's rates) stands in for each municipality below it that has no
    # figure of its own, marked with the place it comes from. Counts should not be proxied, only rates and shares.
    parent = {p.id: p.parent for p in places if p.level == "municipality"}
    have = {(f.place, f.variable) for f in facts}
    proxied = {var for t in cfg.get("tables", []) if t.get("proxy") for var in [*t.get("columns", {}).values(), *t.get("shares", {})]}
    for f in [f for f in facts if f.variable in proxied and not f.proxy]:
        for m, up in parent.items():
            if up == f.place and (m, f.variable) not in have:
                facts.append(Fact(m, f.variable, f.value, f.year, f.source, f.place))

    # problems: every rule on every municipality of the election map
    labels = {v.id: v for v in variables(spec, cfg)}
    problems: list[Problem] = []
    for f in facts:
        if f.place not in in_election or f.proxy:  # a stand-in figure is not the place's own problem
            continue
        for rule in cfg.get("problems", []):
            if not fnmatch.fnmatch(f.variable, rule["variable"]):
                continue
            bad = ("below" in rule and f.value < rule["below"]) or ("above" in rule and f.value > rule["above"])
            if bad:
                v = labels.get(f.variable) or Variable(f.variable, "", f.variable)
                problems.append(Problem(f"{f.place}:{f.variable}", f.place, f.variable,
                                        rule.get("title", "{label}: {value} {unit}").format(label=v.label, value=f.value, unit=v.unit),
                                        _cell(f.value), "data", f.source))
            break  # the first rule that matches the variable decides (a rule without a line makes no problem)
    problems += extra_problems or []

    # recommendations: the catalogue, each with the variable it moves
    metric_var = {k: v["variable"] for k, v in cfg.get("metrics", {}).items()}

    def var_of(r) -> str:
        n = r.need
        if n.method == "metric_percentile":
            return metric_var.get(n.metric or "", "")
        if n.method == "share_units_without":
            return f"services.{n.pillar}.count"
        return f"services.{r.domain}.access" if r.domain in spec.pillars else ""

    # `[links]` names the variable of a point the scorer has no measure for (governance, economy); the scoring is
    # not changed by it, only the link from the point to the facts and problems.
    links = cfg.get("links", {})
    for rid in set(links) - {r.id for r in spec.recommendations}:
        warn(f"layers.toml [links]: unknown recommendation {rid}")
    recs = [Rec(r.id, var_of(r) or links.get(r.id, ""), r.domain, r.scope, r.title) for r in spec.recommendations]
    rec_var = {r.id: r.variable for r in recs}

    # programme: the musts and second priority of each municipality of the election map, then its local points
    scorer = Scorer(spec, ds)
    by_place = {}
    for p in problems:
        by_place.setdefault((p.place, p.variable), p.id)
    programme: list[Point] = []
    for m in target:
        tiers = scorer.tiers(scorer.score(m))
        for tier in ("must", "second"):
            for s in tiers[tier]:
                programme.append(Point(m.slug, s.rec.id, "catalogue", tier, "" if s.priority is None else str(s.priority),
                                       str(s.feasibility), by_place.get((m.slug, rec_var[s.rec.id]), "")))
        for lp in ds.local_points:
            if lp.municipality in (m.parts or [m.slug]):
                programme.append(Point(m.slug, lp.id, "local", "local"))

    sources = [SourceRef(k, v["label"], v.get("url", ""), str(v.get("date", ""))) for k, v in cfg.get("sources", {}).items()]
    return Layers(places, variables(spec, cfg), sources, facts, problems, recs, programme)


# ----------------------------------------------------------------------------------------------------- disk


def _cell(v) -> str:
    if isinstance(v, float):
        return str(int(v)) if v.is_integer() else f"{v:.4g}" if abs(v) < 1000 else str(round(v, 2))
    return str(v)


def save(layers: Layers, folder: str | Path) -> Path:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    for name, cls in FILES.items():
        cols = [f.name for f in fields(cls)]
        with (out / f"{name}.csv").open("w", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(cols)
            for row in getattr(layers, name):
                w.writerow([_cell(v) for v in asdict(row).values()])
    return out


def load(folder: str | Path) -> Layers:
    f = Path(folder)
    got = {}
    for name, cls in FILES.items():
        p = f / f"{name}.csv"
        rows = []
        if p.exists():
            with p.open(encoding="utf-8-sig", newline="") as fh:
                for r in csv.DictReader(fh):
                    if name == "facts":
                        r["value"] = float(r["value"])
                    rows.append(cls(**r))
        got[name] = rows
    return Layers(**got)


def read_problems(path: str | Path) -> list[Problem]:
    """Problems written by hand (from residents or experts), in the columns of problems.csv."""
    with Path(path).open(encoding="utf-8-sig", newline="") as fh:
        return [Problem(**{k: (r.get(k) or "") for k in (f.name for f in fields(Problem))}) for r in csv.DictReader(fh)]


# ----------------------------------------------------------------------------------------------------- checks


def validate(layers: Layers) -> list[str]:
    """Broken links between the files, as readable lines (empty: fine)."""
    out: list[str] = []
    places = {p.id for p in layers.places}
    vars_ = {v.id for v in layers.variables}
    srcs = {s.id for s in layers.sources}
    for p in layers.places:
        if p.level not in LEVELS:
            out.append(f"place {p.id}: level {p.level} is not one of {', '.join(LEVELS)}")
        if p.parent and p.parent not in places:
            out.append(f"place {p.id}: unknown parent {p.parent}")
    for v in layers.variables:
        if v.layer not in FACT_LAYERS:
            out.append(f"variable {v.id}: layer {v.layer} is not one of {', '.join(FACT_LAYERS)}")
    bad = lambda what, xs: out.append(f"{len(xs)} {what}, e.g. {sorted(xs)[0]}") if xs else None  # noqa: E731
    bad("facts with an unknown place", {f.place for f in layers.facts} - places)
    bad("facts with an unknown variable", {f.variable for f in layers.facts} - vars_)
    bad("facts with an unknown source", {f.source for f in layers.facts if f.source} - srcs)
    bad("facts with no source", {f"{f.place} {f.variable}" for f in layers.facts if not f.source})
    bad("problems with an unknown place", {p.place for p in layers.problems} - places)
    bad("problems with an unknown variable", {p.variable for p in layers.problems if p.variable} - vars_)
    bad("recommendations with an unknown variable", {r.variable for r in layers.recommendations if r.variable} - vars_)
    problems = {p.id for p in layers.problems}
    bad("programme points naming an unknown problem", {p.problem for p in layers.programme if p.problem} - problems)
    return out


def coverage(layers: Layers) -> list[tuple[str, str, dict[str, int]]]:
    """For each variable of the dictionary: (layer, id, places with a fact by level). An empty count is a variable
    the standard asks for and no source fills yet."""
    level = {p.id: p.level for p in layers.places}
    have: dict[str, dict[str, set[str]]] = {}
    for f in layers.facts:
        lv = level.get(f.place, "?") + (" (proxy)" if f.proxy else "")
        have.setdefault(f.variable, {}).setdefault(lv, set()).add(f.place)
    return [(v.layer, v.id, {lv: len(ps) for lv, ps in have.get(v.id, {}).items()}) for v in layers.variables]
