"""One programme per municipality and political direction.

For municipality c and direction d, choose at most `size` measures x:

    0.  a measure that crosses a red line is out; the core is in; core and measures together serve every Flamingo
        principle and every European area, or the run fails; the measures also serve every kind of city the municipality is,
        and those required by name for a kind (`profiles.always`) are in
    1.  V(c)  = the most need any `need_size` measures can answer; the rest of the places are the direction's
        (V is set as if no kind of city had to be served; where both do not fit, the most need that does)
    2.  max     sum of D[m,d] over the chosen measures
        so that the need answered is at least (1 - epsilon) × V(c)
                measures that contradict each other are never together
                a measure suits the size of the municipality, and not all its targets are met already

Need is counted once per indicator, however many measures answer it. D is how much more often the lists of a direction
propose a measure than all lists do (a log ratio, pulled towards 0 when few lists speak). The core (clean government, no
building on green space) is added to every programme and never competes. An indicator without a figure is unknown, not zero: it is left out and listed.

The default programme, for a candidate who names no direction, is the same rule with nothing given up: all the need that can
be answered, then the measures that lists of every direction propose (D is the share of the direction that proposes it least).

Which SMP indicators count as a need is decided in one table (`files.roles`), one row for each with its role and the reason. The
run fails when that table and the measures disagree.

When two choices are equal, the one that answers more need wins, then the cheaper, then the first by id.

Settings: the country's `directions.toml`. Results, one folder of CSV files:

    programmes.csv  place, direction, kind, measure, title, indicator, value, target, cost, lists, list_total, stable,
                    principles, frameworks, profile
                    kind: core | need (answers a gap) | own (the direction's lists propose it more) | need+own
                    profile: the kinds of city the municipality is that the measure is for
                    stable: in how many of the runs (the main one and the sensitivity ones) it is chosen
    summary.csv     place, direction, measures, own, need_met, always, cost_3
    needs.csv       place, indicator, value, goal, need, answered_by
    profiles.csv    place, size, kinds, must_serve
"""
from __future__ import annotations

import csv
import math
import os
import statistics
import tomllib
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, replace
from functools import cache
from pathlib import Path

from .model import Spec
from .spec import read_csv


def _rows(path: Path) -> list[dict[str, str]]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def _split(s: str) -> list[str]:
    return [x.strip() for x in (s or "").split(";") if x.strip()]


@dataclass(frozen=True)
class Measure:
    id: str
    title: str
    service: str
    cost: str
    min_population: int
    #: (indicator, target rule, whether the measure moves the indicator itself)
    indicators: tuple[tuple[str, str, bool], ...]
    excludes: str
    sizes: frozenset[str]
    lists: dict[str, int]
    pull: dict[str, float]


@dataclass(frozen=True)
class Method:
    size: int
    need_size: int
    epsilon: float
    min_lists: int
    prior: float
    per_service: int
    need_gap: float


@dataclass
class Data:
    directions: list[str]
    measures: list[Measure]
    totals: dict[str, int]
    places: list[str]
    population_class: dict[str, int]
    values: dict[str, dict[str, float]]
    core: dict[str, list[str]]
    titles: dict[str, str]
    costs: dict[str, str]
    #: Figures the core points answer for: (indicator, target rule), as in Measure.indicators.
    core_indicators: dict[str, list[tuple[str, str]]]
    #: What each point serves: its Flamingo principles and European areas, and the same as ids for the output.
    serves: dict[str, frozenset[str]]
    agenda: dict[str, tuple[list[str], list[str]]]
    must_serve: frozenset[str]
    #: Size and kinds of each place, what its programmes must have a measure for, and the kinds each measure is for.
    size: dict[str, str]
    kinds: dict[str, list[str]]
    asks: dict[str, frozenset[str]]  # kinds, and `id:<measure>` for one required by name
    #: The kinds as the policies say them, for the output.
    profile: dict[str, frozenset[str]]
    suits: dict[str, frozenset[str]]


# ------------------------------------------------------------------------------------------------ reading

def config(spec: Spec) -> dict:
    path = Path(spec.path) / "directions.toml"
    if not path.exists():
        raise ValueError(f"{path} is missing: it sets the directions, the core and the method")
    return tomllib.loads(path.read_text(encoding="utf-8"))


def load(spec: Spec, cfg: dict, root: Path) -> Data:
    files = {k: root / v for k, v in cfg["files"].items()}
    ds, method = cfg["directions"], Method(**cfg["method"])
    recs = {r.id: r for r in spec.recommendations}

    camps = {(r["shteti"], r["partia"]): _split(r["krahu"]) for r in _rows(files["parties"])}
    policies = read_csv(files["policies"])
    proposals = [r for r in policies if r["lloji"] == "evrope" and r["perdoret"] == "po"]
    support = defaultdict(list)  # our policy → the European proposals that name it
    for p in proposals:
        for i in _split(p["mbeshtet"]):
            support[i].append(p)

    def count(rows, d: str) -> int:  # lists, not rows: one party in one race counts once
        return len({(p["qyteti"], p["viti"], p["partia"]) for p in rows if d in camps[p["shteti"], p["partia"]]})

    totals = {d: count(proposals, d) for d in ds}
    default = cfg["default"]
    anyone = lambda rows: len({(p["qyteti"], p["viti"], p["partia"]) for p in rows if camps[p["shteti"], p["partia"]]})  # noqa: E731
    ours = {r["id"]: r for r in policies if r["lloji"] == "plani27"}
    fixed = {*cfg["core"]["always"], *cfg["core"]["if_cases"], *(i for x in cfg["red_lines"] for i in x["blocks"])}
    if missing := fixed - set(ours):
        raise ValueError(f"directions.toml: points not in the policies file: {', '.join(sorted(missing))}")
    areas = cfg["european_areas"]
    if missing := {f for fs in areas.values() for f in fs} - set(spec.frameworks):
        raise ValueError(f"directions.toml: frameworks not in the spec: {', '.join(sorted(missing))}")
    agenda = {i: (_split(r["parimet"]), _split(r["kornizat"])) for i, r in ours.items()}
    if bare := [i for i, (p, f) in agenda.items() if not p or not f]:
        raise ValueError(f"policies without a Flamingo principle or a European framework: {', '.join(bare)}")
    serves = {i: frozenset(p) | {a for a, fs in areas.items() if set(f) & set(fs)} for i, (p, f) in agenda.items()}
    measures = []
    for r in policies:
        if r["lloji"] != "plani27" or not r["ndikimi"] or r["id"] in fixed:  # not tagged as a measure yet, or already decided
            continue
        lists = {d: count(support[r["id"]], d) for d in ds}
        mean = sum(lists.values()) / sum(totals.values())
        pull = {d: math.log((lists[d] + method.prior * mean) / (totals[d] + method.prior) / mean) if mean else 0.0 for d in ds}
        # The default has no lists of its own: a measure is typical of it when every direction proposes it.
        common = all(n >= method.min_lists for n in lists.values())
        pull[default] = min(lists[d] / totals[d] for d in ds) if common else 0.0
        lists[default] = anyone(support[r["id"]])
        measures.append(Measure(r["id"], r["titulli"], r["kompetenca"], r["kosto"], int(r["popullsia_min"]),
                                tuple((i, t, True) for i, t in zip(_split(r["treguesi"]), _split(r["synimi"]), strict=True)),
                                r["perjashton"], frozenset(_split(r["madhesia"])), lists, pull))
    for s in cfg.get("shared", []):
        rec = recs[s["point"]]
        # A point that European lists propose too is a measure already: it gets the need it answers, not a second entry.
        # Still no direction's own, for or against, until enough lists of one propose it.
        known = next((n for n, m in enumerate(measures) if m.id == rec.id), None)
        if known is not None:
            m = measures[known]
            measures[known] = replace(m, indicators=(*m.indicators, (s["indicator"], s["target"], s["moves"])),
                                      pull={d: x if m.lists[d] >= method.min_lists else 0.0 for d, x in m.pull.items()})
            continue
        measures.append(Measure(rec.id, rec.title, "", str(rec.cost), 0, ((s["indicator"], s["target"], s["moves"]),), "", frozenset(_split(ours[rec.id]["madhesia"])),
                                dict.fromkeys([*ds, default], 0), dict.fromkeys([*ds, default], 0.0)))
    core_indicators = {i: list(zip(_split(ours[i]["treguesi"]), _split(ours[i]["synimi"]), strict=True))
                       for i in (*cfg["core"]["always"], *cfg["core"]["if_cases"])}
    check_roles(_rows(files["roles"]), {r["tregues"] for r in _rows(files["indicators"])},
                {i for m in measures for i, _, _ in m.indicators}, {i for v in core_indicators.values() for i, _ in v})

    # The municipalities of the new map: those merged into another give way to it.
    munis = {r["id"]: r["parts"].split() for r in _rows(files["layers"] / "places.csv") if r["level"] == "municipality"}
    gone = {p for parts in munis.values() for p in parts}
    places = [m for m in munis if m not in gone]

    values: dict[str, dict[str, float]] = defaultdict(dict)
    for r in _rows(files["layers"] / "facts.csv"):
        if r["place"] in munis and r["value"] and not r["proxy"]:
            values[r["variable"]][r["place"]] = float(r["value"])
    people = values["population.total"]
    for r in _rows(files["indicators"]):
        if r["vlera"] and not r["pa_shirit"]:
            values["smp:" + r["tregues"]][r["slug"]] = float(r["vlera"])
    for name, v in values.items():  # SMP knows only the old municipalities: weigh the merged ones by population
        if name.startswith("smp:"):
            for m, parts in munis.items():
                known = [p for p in parts if p in v]
                if parts and len(known) == len(parts):
                    v[m] = sum(v[p] * people[p] for p in known) / sum(people[p] for p in known)

    old = {r["slug"]: cfg["classes"][r["madhesia"]] for r in _rows(files["classes"])}
    levels = sorted(set(cfg["classes"].values()))
    size = {m: max([old[p] for p in munis[m]] + [x for x in levels if x <= people[m]]) if munis[m] else old[m] for m in places}

    kind_of, kinds = place_profiles(files, cfg["profiles"]["metropolitan"], {m: munis[m] or [m] for m in places}, people)
    suits = {i: frozenset(_split(r["profili"])) for i, r in ours.items()}
    profile = dict(suits)
    wanted = set(cfg["profiles"]["must_serve"])
    if odd := wanted - set().union(*suits.values()):
        raise ValueError(f"directions.toml: no policy is for the kinds: {', '.join(sorted(odd))}")
    asks = {m: frozenset(wanted & {*kinds[m], *(["rural"] if kind_of[m] == "rural" else [])}) for m in places}
    # A measure required by name serves only itself, so that the kind still gets another one.
    always = cfg["profiles"].get("always", {})
    if odd := {i for ids in always.values() for i in ids} - {m.id for m in measures}:
        raise ValueError(f"directions.toml: required for a kind of city but not a measure: {', '.join(sorted(odd))}")
    for k, ids in always.items():
        for i in ids:
            suits[i] = (suits[i] - {k}) | {f"id:{i}"}
        asks = {m: a | {f"id:{i}" for i in ids} if k in {*kinds[m], kind_of[m]} else a for m, a in asks.items()}

    core, cases = cfg["core"], values.get(cfg["core"]["cases"], {})
    points = {m: core["always"] + (core["if_cases"] if cases.get(m, 0) > 0 else []) for m in places}
    return Data([default, *ds], measures, {default: anyone(proposals), **totals}, places, size, {k: {p: v[p] for p in places if p in v} for k, v in values.items()},
                points, {i: r["titulli"] for i, r in ours.items()}, {i: r["kosto"] for i, r in ours.items()},
                core_indicators, serves, agenda, frozenset(spec.principles) | frozenset(areas),
                kind_of, kinds, asks, profile, suits)


def place_profiles(files: dict[str, Path], metropolitan: int, places: dict[str, list[str]], people: dict[str, float]) -> tuple[dict[str, str], dict[str, list[str]]]:
    """Size (Degree of Urbanisation) and kinds of each place, from the old municipalities it is made of. The site works them out
    too (src/data/politikat/politikat.ts) and its build stops if the two differ."""
    units: dict[str, Counter] = defaultdict(Counter)
    for r in _rows(files["urbanisation"]):
        units[r["njesia"].split("/")[0]][r["klasa"]] += float(r["popullsia"])
    known = {r["slug"]: _split(r["profili"]) for r in _rows(files["kinds"])}
    size, kinds = {}, {}
    for m, parts in places.items():
        whole = sum(people[p] for p in parts)
        share = {k: sum(units[p][k] / units[p].total() * people[p] for p in parts) / whole for k in ("qytet", "rural")}
        size[m] = ("metropol" if whole >= metropolitan else "qytet") if share["qytet"] >= 0.5 else "rural" if share["rural"] > 0.5 else "ndermjetem"
        own = {k for p in parts for k in known.get(p, [])}
        kinds[m] = sorted(own if own & {"port", "industrial", "kufitar"} else own | {"brendshme"})
    return size, kinds


def check_roles(rows: list[dict[str, str]], known: set[str], by_measures: set[str], by_core: set[str]) -> None:
    """Every SMP indicator has a role and a reason, and those that count as a need are the ones the policies answer."""
    if odd := known ^ {r["tregues"] for r in rows}:
        raise ValueError(f"SMP indicators without a role, or unknown: {', '.join(sorted(odd))}")
    if bad := [r["tregues"] for r in rows if r["roli"] not in ("nevoje", "berthame", "kapacitet", "kontekst") or not r["pse"]]:
        raise ValueError(f"SMP indicators with a wrong role or no reason: {', '.join(bad)}")
    for role, used in (("nevoje", by_measures), ("berthame", by_core)):
        if odd := {"smp:" + r["tregues"] for r in rows if r["roli"] == role} ^ {i for i in used if i.startswith("smp:")}:
            raise ValueError(f"role {role} and the policies disagree on: {', '.join(sorted(odd))}")


# ------------------------------------------------------------------------------------------------ need

def lower_is_better(rule: str) -> bool:
    return rule.startswith("max") or rule == "q1"


def goal(data: Data, indicator: str, rule: str, place: str) -> float | None:
    """The long-term goal: N, or the best quarter of municipalities of similar size. None when an expert must set it."""
    if rule == "rritet":
        return None
    if rule in ("q1", "q3"):
        peers = [v for p, v in data.values.get(indicator, {}).items() if data.population_class[p] == data.population_class[place]]
        return statistics.quantiles(peers, n=4, method="inclusive")[0 if rule == "q1" else 2] if len(peers) > 1 else None
    return float(rule.split(":")[1])


def target(value: float | None, g: float | None, rule: str) -> float | None:
    """Where it should be by the end of the mandate; a place already there keeps its level."""
    if value is None or g is None:
        return None
    if lower_is_better(rule):
        return min(value, g)
    return value if value >= g else value + (g - value) / 2 if rule.startswith("gjysma") else g


def needs(data: Data, need_gap: float) -> dict[str, dict[str, float]]:
    """Need from 0 to 1 by place and indicator; 0 when the goal is met, absent when there is no figure."""
    out: dict[str, dict[str, float]] = {p: {} for p in data.places}
    for ind, rule in {(i, t) for m in data.measures for i, t, _ in m.indicators}:
        v, low = data.values.get(ind, {}), lower_is_better(rule)
        for p, x in v.items():
            g = goal(data, ind, rule, p)
            if g is None:
                continue
            gap = max(0.0, (x - g if low else g - x) / g) if g else 0.0
            worse = sum((o < x) if low else (o > x) for o in v.values()) + 0.5 * (sum(o == x for o in v.values()) - 1)
            out[p][ind] = need_gap * min(1.0, gap) + (1 - need_gap) * worse / max(1, len(v) - 1) if gap > 0 else 0.0
    return out


# ------------------------------------------------------------------------------------------------ choosing

def own(m: Measure, d: str, method: Method) -> bool:
    return m.lists[d] >= method.min_lists and m.pull[d] > 0


def choose(data: Data, need: dict[str, float], place: str, d: str, method: Method) -> tuple[list[str], float]:
    """The programme and the share it answers of the need that `size` measures could. Exact: only choices that cannot win are dropped."""
    bit = {i: 1 << n for n, i in enumerate(sorted(need))}
    worth = {b: need[i] for i, b in bit.items()}
    value = cache(lambda mask: sum(w for b, w in worth.items() if mask & b))
    answers = lambda m: sum(bit[i] for i, _, _ in m.indicators if need.get(i, 0) > 0)  # noqa: E731
    # A measure whose every known target is met has nothing left to do here.
    fits = [m for m in data.measures if m.min_population <= data.population_class[place] and data.size[place] in m.sizes
            and (not m.indicators or answers(m) or any(i not in need for i, _, _ in m.indicators))]
    gain = lambda m: m.pull[d] if own(m, d, method) else min(0.0, m.pull[d])  # noqa: E731

    cost = {m.id: int(m.cost) for m in fits}
    rank = lambda score, ids: (-round(score, 9), sum(cost[i] for i in ids), sorted(ids))  # noqa: E731  (lowest is best)
    # What the core leaves unserved of the two agendas, and the kinds of city this is, the measures must serve.
    serves = {m.id: data.serves[m.id] | (data.suits[m.id] & data.asks[place]) for m in fits}
    missing = data.must_serve.difference(*(data.serves[i] for i in data.core[place])) | data.asks[place]
    # Weighed one by one: what answers a need or is for this kind of city. The rest only fills the direction's places.
    needed = sorted((m for m in fits if answers(m) or data.suits[m.id] & data.asks[place]), key=lambda m: m.id)
    free: list[Measure] = []
    for m in sorted((m for m in fits if m not in needed and own(m, d, method)), key=lambda m: (-m.pull[d], m.id)):
        if m.excludes not in {f.id for f in free} and sum(f.service == m.service for f in free) < method.per_service:
            free.append(m)

    # Measures that share a need stand together, so that a need no later measure touches is only a number: its worth. Two
    # choices that later measures cannot tell apart are then compared, and one worse in both direction and need is dropped.
    group = {m.id: answers(m) for m in needed}
    while True:
        wider = {i: sum(b for b in worth if any(b & g2 and g2 & g for g2 in group.values())) for i, g in group.items()}
        if wider == group:
            break
        group = wider
    steps = sorted(needed, key=lambda m: (group[m.id], m.id))
    states = [(0, 0, 0.0, ())]  # how many, needs answered, direction, measures
    for n, m in enumerate(steps):
        hits, plus = answers(m), gain(m)
        states += [(k + 1, mask | hits, score + plus, (*ids, m.id)) for k, mask, score, ids in states
                   if k < method.size and m.excludes not in ids]
        later = steps[n + 1:]
        open_needs = sum(b for b in worth if any(answers(x) & b for x in later))
        clash = frozenset(x.excludes for x in (*later, *free))
        # Kept in the order of the final comparison: direction, need, cost, id. Only equal ones look past the first two.
        alike = defaultdict(list)
        served = lambda ids: missing.intersection(frozenset().union(*(serves[i] for i in ids)))  # noqa: E731
        for state in states:
            k, mask, _, ids = state
            alike[k, mask & open_needs, clash.intersection(ids), served(ids) if missing else missing].append(state)
        states = []
        for some in alike.values():
            most = -1.0
            for state in sorted(some, key=lambda t: (-round(t[2], 9), -round(value(t[1]), 9), sum(map(cost.get, t[3])), sorted(t[3]))) if len(some) > 1 else some:
                if (v := round(value(state[1]), 9)) > most:
                    most = v
                    states.append(state)

    options, reach = [], []
    for k, mask, score, ids in states:
        extra = [m for m in free if m.excludes not in ids][: method.size - k]
        left = missing.difference(*(serves[i] for i in ids), *(serves[m.id] for m in extra))
        if left <= data.asks[place]:  # the agendas are served: it counts for the most need there is to answer
            reach.append((value(mask), k))
        if not left:
            ids += tuple(m.id for m in extra)
            score, spent, order = rank(score + sum(m.pull[d] for m in extra), ids)
            options.append((score, -round(value(mask), 9), spent, order, ids, mask, k))
    if not options:
        raise ValueError(f"{place}, {d}: no programme serves {', '.join(sorted(missing))}")
    # The need to keep is set without the kinds of city, so that these take their places from the direction, not from the need.
    # Where both do not fit, and for the default, which gives up nothing by choice: the most a programme that has them can answer.
    most = max(v for v, _ in reach)
    enough = min((1 - method.epsilon) * max((v for v, k in reach if k <= method.need_size), default=most), max(-o[1] for o in options))
    *_, ids, mask, _ = min(o for o in options if -o[1] >= enough - 1e-9)
    chosen = list(ids)
    while len(chosen) < method.size:  # room left: answer more need rather than pad with weak positions
        left = [(round(value(mask) - value(mask | answers(m)), 9), cost[m.id], m.id, m) for m in needed
                if m.id not in chosen and m.excludes not in chosen]
        if not left or min(left)[0] >= 0:
            break
        *_, i, m = min(left)
        chosen.append(i)
        mask |= answers(m)
    return chosen, value(mask) / most if most else 1.0


# ------------------------------------------------------------------------------------------------ writing

def _asked(runs: list[Method], default: bool) -> list[Method]:
    """The main run and the sensitivity ones; without a direction there is nothing to give need up for."""
    return [replace(r, epsilon=0.0, need_size=r.size) if default else r for r in runs]


def _choose_all(job: tuple[Data, dict[float, dict[str, float]], str, list[Method]]) -> dict[str, list[tuple[list[str], float]]]:
    """Every direction and run of one place, for a process of its own: places do not depend on each other."""
    data, need, p, runs = job
    out = {}
    for d in data.directions:
        asked = _asked(runs, d == data.directions[0])
        done = {r: choose(data, need[r.need_gap], p, d, r) for r in dict.fromkeys(asked)}
        out[d] = [done[r] for r in asked]
    return out


def build(spec: Spec, root: str | Path = ".") -> dict[str, list[dict]]:
    cfg = config(spec)
    data, method = load(spec, cfg, Path(root)), Method(**cfg["method"])
    runs = [method] + [replace(method, **s) for s in cfg.get("sensitivity", [])]
    need_of = {g: needs(data, g) for g in {r.need_gap for r in runs}}
    by_id = {m.id: m for m in data.measures}
    fmt = lambda x: "" if x is None else f"{x:.{1 if abs(x) >= 2 else 2}f}".rstrip("0").rstrip(".")  # noqa: E731

    tags = lambda i: dict(principles=";".join(data.agenda[i][0]), frameworks=";".join(data.agenda[i][1]))  # noqa: E731

    jobs = [(data, {g: n[p] for g, n in need_of.items()}, p, runs) for p in data.places]
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
        all_results = dict(zip(data.places, pool.map(_choose_all, jobs), strict=True))

    programmes, summary, gaps = [], [], []
    for p in data.places:
        need = need_of[method.need_gap][p]
        rules = {i: (t, moves) for m in data.measures for i, t, moves in m.indicators}
        answered = defaultdict(set)
        for d in data.directions:
            results = all_results[p][d]
            chosen, met = results[0]
            seen = Counter(i for ids, _ in results for i in ids)
            assert len(chosen) <= method.size and not any(by_id[i].excludes in chosen for i in chosen)
            for i in data.core[p]:
                ci = data.core_indicators[i]
                programmes.append(dict(place=p, direction=d, kind="core", measure=i, title=data.titles[i], indicator=";".join(x for x, _ in ci),
                                       value=";".join(fmt(data.values.get(x, {}).get(p)) for x, _ in ci),
                                       target=";".join(fmt(target(data.values.get(x, {}).get(p), goal(data, x, t, p), t)) for x, t in ci),
                                       cost=data.costs[i], lists="", list_total="", stable=f"{len(runs)}/{len(runs)}", **tags(i), profile=""))
            for i in chosen:
                m = by_id[i]
                hits = [x for x, _, _ in m.indicators if need.get(x, 0) > 0]
                for x in hits:
                    answered[x].add(i)
                shown = [x for x, _, moves in m.indicators if moves]
                kind = "+".join(k for k, ok in (("need", hits), ("own", own(m, d, method))) if ok)
                programmes.append(dict(
                    place=p, direction=d, kind=kind, measure=i, title=m.title, indicator=";".join(shown),
                    value=";".join(fmt(data.values.get(x, {}).get(p)) for x in shown),
                    target=";".join(fmt(target(data.values.get(x, {}).get(p), goal(data, x, rules[x][0], p), rules[x][0])) for x in shown),
                    cost=m.cost, lists=m.lists[d], list_total=data.totals[d], stable=f"{seen[i]}/{len(runs)}", **tags(i),
                    profile=";".join(sorted(data.profile[i] & {*data.kinds[p], *(["rural"] if data.size[p] == "rural" else [])}))))
            summary.append(dict(place=p, direction=d, measures=len(chosen), own=sum(own(by_id[i], d, method) for i in chosen),
                                need_met=f"{met:.3f}", always=sum(seen[i] == len(runs) for i in chosen),
                                cost_3=sum(by_id[i].cost == "3" for i in chosen)))
        for x, (rule, _) in sorted(rules.items()):
            if rule != "rritet":
                gaps.append(dict(place=p, indicator=x, value=fmt(data.values.get(x, {}).get(p)), goal=fmt(goal(data, x, rule, p)),
                                 need=f"{need[x]:.3f}" if x in need else "", answered_by=";".join(sorted(answered[x]))))
    return {"programmes": programmes, "summary": summary, "needs": gaps,
            "profiles": [dict(place=p, size=data.size[p], kinds=";".join(data.kinds[p]), must_serve=";".join(sorted(data.asks[p])).replace("id:", "")) for p in data.places]}


def save(tables: dict[str, list[dict]], out: str | Path) -> Path:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name, rows in tables.items():
        with open(out / f"{name}.csv", "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
    return out
