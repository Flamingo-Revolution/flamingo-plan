"""How much the programmes change when what we assumed changes: a test of the method, which it does not touch.

rules.py and adapt.py rest on choices nobody has checked yet (limits, places, points) and on figures that carry errors. Here the
same code runs again and again with other values, and each programme is compared with the published one:

    1. ONE BY ONE   each setting, the limits of each need, each source, the reports: one change, everything else as it is
    2. TOGETHER     RUNS random draws in which all of one kind change at once (KINDS), then everything. `rendi` only changes the order of
                    policies and needs that are otherwise level, which the method leaves to the alphabet: what moves there was never decided

What changes, and how far:

    figures    a random error, normal, NOISE of the usual spread between the municipalities (standard deviation). Not the yes/no ones and the counts of cases
    limits     `nga` and `plote` together, up to SHIFT of the way between them, or POINTS percentile points. An end at 0 or 100 stays: no need starts
               below zero. The conditions in rules.csv the same way
    settings   the constants of SETTINGS, to the value below or above
    reports    the points of each type of institution, half a point less or more

The measure is `mbetet`: the share of the policies of the published programme (core aside) that are still in the new one. Two policies
that share a place count as two. The size and kind of each city, the links between policies and needs, and the reports tied to policies by hand are not
varied: they are judgements to be read, not numbers to be moved.

    npm run sensitivity

writes to data/generated/sensitivity/: tests.csv (1), cities.csv and policies.csv (2) and
summary.json. It takes a minute or two, so it is not part of `npm run analysis`: run it again after a change in the method or the data. The same input gives the same output.
"""
from __future__ import annotations

import contextlib
import copy
import io
import json
import os
import random
import statistics
import zlib
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from types import SimpleNamespace

from . import adapt, profiles, rules, scoring, spec as specs

RUNS = {"te-gjitha": 200}  # the draws that say how steady each policy is; 60 are enough for the others, read only as means over all cities
FEWER = 60
NOISE, SHIFT, POINTS = 0.2, 0.2, 10
KINDS = ("shifrat", "kufijte", "vendimet", "rendi", "te-gjitha")
STEADY, SHAKY = 0.8, 0.5  # in this share of the draws a policy is steady; in less than this one it is shaky

#: (module, constant): the value below, the one above.
SETTINGS = {
    ("rules", "TOP"): (5, 15), ("scoring", "PROFILE"): (3, 10), ("scoring", "ANY_KIND"): (1.5, 3.5), ("scoring", "PER_CASE"): (3, 7), ("scoring", "NATIONAL"): (0.25, 0.75), ("scoring", "AT_FULL"): (0.7, 0.9),
    ("scoring", "HOLDS"): (0.35, 0.65), ("scoring", "ON_MAP"): (0.25, 0.75), ("scoring", "LESS"): (0.25, 0.75),
    ("rules", "STRONG"): (0.57, 0.77), ("rules", "NONE"): (0.05, 0.2), ("rules", "AGREE"): (0.4, 0.6), ("rules", "FURTHEST"): (2, 4),
}
MODULES = {"scoring": scoring, "rules": rules}
_ready: tuple = ()  # what every worker starts from


class Shuffled(str):
    """An id that is still itself, but sorts in a random order instead of the alphabet's."""
    salt = ""

    def __lt__(self, other):
        key = lambda s: (zlib.crc32(f"{self.salt}{s}".encode()), str(s))  # noqa: E731
        return key(self) < key(other)


@contextlib.contextmanager
def remembering():
    """The same answers without counting them again: within one run the figures do not change. The method itself is not touched."""
    whole, cuts = rules.statistics, {}

    def fast_quantiles(values, **how):
        k = tuple(values), *how.items()
        if k not in cuts:
            cuts[k] = whole.quantiles(k[0], **how)
        return cuts[k]

    def fast_mean(values):
        values = list(values)
        return values[0] if len(values) == 1 else whole.mean(values)

    rules.statistics = SimpleNamespace(**{**vars(whole), "quantiles": fast_quantiles, "mean": fast_mean})
    try:
        yield
    finally:
        rules.statistics = whole


def value(name: tuple[str, str], x):
    """The constant with the value x; LESS is a table with one value for all its needs."""
    return dict.fromkeys(scoring.LESS, x) if name[1] == "LESS" else x


@contextlib.contextmanager
def set_to(settings: dict):
    before = {k: getattr(MODULES[k[0]], k[1]) for k in settings}
    try:
        for (m, c), x in settings.items():
            setattr(MODULES[m], c, value((m, c), x))
        yield
    finally:
        for (m, c), x in before.items():
            setattr(MODULES[m], c, x)


def moved(row: dict, by: float) -> dict:
    """The row with both limits moved by `by` (−1 to 1) of the most they may move; above 0 the need starts later."""
    if not row["nga"] or not row["plote"]:
        return row
    if row["nga"][0] == "p":
        ends = {k: int(row[k][1:]) for k in ("nga", "plote")}
        step = by * POINTS * (1 if ends["plote"] > ends["nga"] else -1)
        return {**row, **{k: f"p{min(99, max(1, round(x + step)))}" for k, x in ends.items()}}
    lo, hi = float(row["nga"]), float(row["plote"])
    step = by * SHIFT * (hi - lo)
    new = {k: x if x in (0, 100) else x + step for k, x in (("nga", lo), ("plote", hi))}
    return row if row["nga"] == "1" and hi == 0 or new["nga"] == new["plote"] else {**row, **{k: str(x) for k, x in new.items()}}


def noisy(w, rnd: random.Random) -> dict:
    out = {}
    for name, known in w.values.items():
        if len(set(known.values())) <= 2 or "cases" in name:
            out[name] = known
            continue
        sd, share = statistics.pstdev(known.values()), w.indicators[name]["njesia"].startswith("%") and max(known.values()) <= 100
        low = 0 if min(known.values()) >= 0 else -float("inf")
        out[name] = {p: min(100 if share else float("inf"), max(low, x + rnd.gauss(0, NOISE * sd))) for p, x in known.items()}
    return out


def pointed(info: dict, points: dict) -> dict:
    """The reports with other points by type of institution; cases that no institution reported keep theirs."""
    votes = {k: {by: {r: max(points[info["types"][by]][si] for q, si in info["does"][k][by] if q == r) for r in own} if by in info["types"] else own
                 for by, own in v.items()} for k, v in info["votes"].items()}
    return {**info, "votes": votes, "points": {**info["points"], **points}}


def run(change: dict) -> dict[str, dict]:
    """The programmes with the change: place → policy → the need it answers first. Nothing in `change` gives the published ones. A place where the method stops is left out."""
    w0, info = _ready
    w = copy.copy(w0)
    if "salt" in change:
        kind = type("Shuffled", (Shuffled,), {"salt": change["salt"]})
        w.of, w.needs = ({kind(k): v for k, v in t.items()} for t in (w.of, w.needs))
        w.policies = {kind(k): v for k, v in w.policies.items()}
    if "noise" in change:
        w.values = noisy(w, random.Random(change["noise"]))
    if "without" in change:
        w.values = {k: v for k, v in w.values.items() if w.indicators[k]["burimi"].split(";")[0] != change["without"]}
    with set_to(change.get("settings", {})):  # the targets follow the figures and TOP
        rows = rules.aimed(w.raw_needs, w.indicators, w.values, w.data.places)
    again = defaultdict(list)
    for r in rows:
        again[r["nevoja"]].append(r)
    w.needs = {k: again[str(k)] for k in w.needs}
    if by := change.get("limits"):
        for n, rows in w.needs.items():
            w.needs[n] = [moved(r, by.get(n, 0)) for r in rows]
        w.of = {i: [moved(r, by.get(f"{i}/{r['cfare']}", 0)) if r["roli"] == "kusht" else r for r in rows] for i, rows in w.of.items()}
    if "points" in change:
        info = pointed(info, change["points"])
    if change.get("reports") is False:
        info = {**info, "votes": {}, "does": {}, "refs": defaultdict(list, {k: v for k, v in info["refs"].items() if k[0] not in ("evidence", "cases")})}
    with set_to(change.get("settings", {})), remembering(), contextlib.redirect_stdout(io.StringIO()):
        w.measured = {(n, p): rules.measure(rows, p, w.values, w.detail, w.indicators) for n, rows in w.needs.items() for p in w.data.places}
        w.results = [rules.apply(rows, w.policies[i], c, w.data, w.measured, w.values, w.detail, w.indicators) for i, rows in w.of.items() for c in w.data.places]
        own, points, out = adapt.problems(w, info), scoring.totals(w, info), {}
        for p in w.data.places:
            try:
                chosen, *_ = adapt.choose(w, points[p], own[p], p, after=False)
            except ValueError:  # adapt.py stops when the places are full before a kind of city gets its policy
                continue
            answered = {str(n["nevoja"]) for c in chosen for n in c["nevojat"]}
            out[p] = dict(policies={str(c["politika"]): str(c["nevojat"][0]["nevoja"]) if c["nevojat"] else "" for c in chosen}, answered=answered)
    return out


def draw(w, info: dict, kind: str, n: int) -> dict:
    """The change of one random draw. The same kind and number always give the same one."""
    rnd, whole = random.Random(f"{kind}-{n}"), kind == "te-gjitha"
    change: dict = {}
    if whole or kind == "shifrat":
        change["noise"] = f"{kind}-{n}"
    if whole or kind == "kufijte":
        change["limits"] = {k: rnd.uniform(-1, 1) for k in [*w.needs, *(f"{i}/{r['cfare']}" for i, rows in w.of.items() for r in rows if r["roli"] == "kusht")]}
    if whole or kind == "vendimet":
        change["settings"] = {k: rnd.choice([lo, getattr(MODULES[k[0]], k[1]) if k[1] != "LESS" else 0.5, hi]) for k, (lo, hi) in SETTINGS.items()}
        change["points"] = {t: (lambda a, b: {"mbeshtet": min(a, b), "kerkon": max(a, b)})(*(max(0, x[b] + rnd.choice([-0.5, 0, 0.5])) for b in adapt.BACKS)) for t, x in info["points"].items()}
    if whole or kind == "rendi":
        change["salt"] = f"{kind}-{n}"
    return change


def _start(root: Path, country: str, today: str) -> None:
    global _ready
    w = rules.work(root, country)
    _ready = w, adapt.read(root, w, today)


def tests(w, info: dict) -> list[tuple[dict, dict]]:
    """Every single change, with what the table says of it."""
    out = []
    for (m, c), ends in SETTINGS.items():
        for side, x in zip(("poshte", "larte"), ends):
            now = 0.5 if c == "LESS" else getattr(MODULES[m], c)
            out.append((dict(lloji="vendim", id=c, emri=c, ana=side, nga=now, ne=x), {"settings": {(m, c): x}}))
    for n, rows in w.needs.items():
        for side, by in (("poshte", -1), ("larte", 1)):
            if any(moved(r, by) != r for r in rows):
                out.append((dict(lloji="kufi", id=n, emri=rows[0]["emri"], ana=side, nga="", ne=""), {"limits": {n: by}}))
    for s in dict.fromkeys(w.indicators[r["treguesi"]]["burimi"].split(";")[0] for r in w.need_rows if r["treguesi"]):
        out.append((dict(lloji="burim", id=s, emri=s, ana="pa", nga="", ne=""), {"without": s}))
    flat = {t: dict.fromkeys(adapt.BACKS, 1) for t in info["points"]}
    out.append((dict(lloji="raporte", id="nje-pike", emri="Çdo institucion një pikë", ana="", nga="", ne=""), {"points": flat}))
    out.append((dict(lloji="raporte", id="pa-raporte", emri="Pa raporte dhe raste", ana="pa", nga="", ne=""), {"reports": False}))
    return out


def kept(base: dict, new: dict, place: str) -> float:
    was = base[place]["policies"]
    return sum(i in new[place]["policies"] for i in was) / len(was)


def build(root: Path, country: str, today: str) -> tuple[dict, dict]:
    _start(root, country, today)
    w, info = _ready
    places = w.data.places
    base = run({})
    published = json.loads((root / "data/generated/adapt/programmes.json").read_text(encoding="utf-8"))
    if odd := [p for p in places if set(base[p]["policies"]) != {c["id"] for c in published[p]["policies"]}]:
        raise ValueError(f"sensitivity.py: not the published programme for {', '.join(odd)}; run npm run analysis first")
    single = tests(w, info)
    draws = [(k, n) for k in KINDS for n in range(RUNS.get(k, FEWER))]
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 1) - 2), initializer=_start, initargs=(root, country, today)) as pool:
        results = list(pool.map(run, [c for _, c in single] + [draw(w, info, k, n) for k, n in draws], chunksize=4))
    stopped = Counter(p for new in results for p in places if p not in new)

    rows = []
    for (said, _), new in zip(single, results):
        shares = {p: kept(base, new, p) for p in new}
        rows.append({**said, "bashki": sum(x < 1 for x in shares.values()), "mbetet": round(statistics.mean(shares.values()), 4), "ndalon": ";".join(p for p in places if p not in new)})

    by_kind = defaultdict(list)
    for (k, _), new in zip(draws, results[len(single):]):
        by_kind[k].append(new)
    share = {(k, p): statistics.mean(kept(base, new, p) for new in by_kind[k] if p in new) for k in KINDS for p in places}
    cities = [dict(place=p, **{k: round(share[k, p], 4) for k in KINDS}) for p in places]
    policies, why = [], Counter()
    for p in places:
        had = {k: [new[p] for new in by_kind[k] if p in new] for k in KINDS}  # the draws in which it got a programme
        seen = {k: Counter(i for one in had[k] for i in one["policies"]) for k in KINDS}
        reason = {c["id"]: c["why"] for c in published[p]["policies"]}
        for i, need in base[p]["policies"].items():
            policies.append(dict(place=p, policy=i, slot="program", why=reason[i], need=need, **{k: round(seen[k][i] / len(had[k]), 4) for k in KINDS}))
            for one in had["te-gjitha"]:
                if i not in one["policies"]:
                    why["pa-nevoje" if not need else "tjeter-politike" if need in one["answered"] else "problemi-doli"] += 1
        for i, _ in [x for x in seen["te-gjitha"].most_common() if x[0] not in base[p]["policies"]][:5]:
            policies.append(dict(place=p, policy=i, slot="jashte", why="", need="", **{k: round(seen[k][i] / len(had[k]), 4) for k in KINDS}))
    mine = [r for r in policies if r["slot"] == "program"]
    summary = dict(date=today, runs={k: len(by_kind[k]) for k in KINDS}, noise=NOISE, shift=SHIFT, points=POINTS, steady=STEADY, shaky=SHAKY, stopped=dict(places=dict(stopped.most_common()), draws=sum(len(new) < len(places) for new in results[len(single):]), of=len(draws)),
                   kept={k: round(statistics.mean(share[k, p] for p in places), 4) for k in KINDS}, lost=dict(why),
                   policies=dict(all=len(mine), steady=sum(r["te-gjitha"] >= STEADY for r in mine), shaky=sum(r["te-gjitha"] < SHAKY for r in mine)))
    return summary, dict(tests=rows, cities=cities, policies=policies)


def write(root: Path, country: str, today: str) -> None:
    summary, tables = build(root, country, today)
    out = profiles.save(tables, root / "data/generated/sensitivity")
    specs.put(out / "summary.json", json.dumps(summary, ensure_ascii=False, indent=1) + "\n")
    print(f"Wrote {out}: " + ", ".join(f"{k}.csv ({len(v)})" for k, v in tables.items()))
    print(json.dumps(summary, ensure_ascii=False))
