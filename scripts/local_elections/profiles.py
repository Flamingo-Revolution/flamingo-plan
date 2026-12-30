"""The bashki of the new map as the policies see them: size, kinds, population, figures, and what each already does.

rules.py and adapt.py start from here. Nothing is chosen in this file. Settings: the country's `profiles.toml`.
"""
from __future__ import annotations

import csv
import io
import tomllib
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

from .model import Spec
from .spec import put, read_csv


def _rows(path: Path) -> list[dict[str, str]]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def _split(s: str) -> list[str]:
    return [x.strip() for x in (s or "").split(";") if x.strip()]


@dataclass
class Data:
    places: list[str]
    #: Lowest population of the size class of each place (SMP 2024), for `popullsia_min`.
    population_class: dict[str, int]
    values: dict[str, dict[str, float]]
    #: Size and kinds of each place, and what its programme must have a policy for.
    size: dict[str, str]
    kinds: dict[str, list[str]]
    asks: dict[str, frozenset[str]]  # kinds, and `id:<policy>` for one required by name
    #: The kinds as the policies say them, and as they count for `asks`.
    profile: dict[str, frozenset[str]]
    suits: dict[str, frozenset[str]]
    #: What a bashki already does, by place and policy: never suggested there.
    done: dict[tuple[str, str], dict]


# ------------------------------------------------------------------------------------------------ reading

def config(spec: Spec) -> dict:
    path = Path(spec.path) / "profiles.toml"
    if not path.exists():
        raise ValueError(f"{path} is missing: it sets the files, the profiles and the core")
    return tomllib.loads(path.read_text(encoding="utf-8"))


def load(spec: Spec, cfg: dict, root: Path) -> Data:
    files = {k: root / v for k, v in cfg["files"].items()}
    ours = {r["id"]: r for r in read_csv(files["policies"]) if r["lloji"] == "plani27"}
    core = cfg["core"]
    if missing := {*core["always"], *core["if_cases"]} - set(ours):
        raise ValueError(f"profiles.toml: policies not in the policies file: {', '.join(sorted(missing))}")
    if bare := [i for i, r in ours.items() if not _split(r["parimet"]) or not _split(r["kornizat"])]:
        raise ValueError(f"policies without a Flamingo principle or a European framework: {', '.join(bare)}")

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
    extra = frozenset(cfg["profiles"].get("extra", []))
    if odd := extra - set(ours):
        raise ValueError(f"profiles.toml, extra: no such policy: {', '.join(sorted(odd))}")
    suits |= dict.fromkeys(extra, frozenset())
    wanted = set(cfg["profiles"]["must_serve"])
    if odd := wanted - set().union(*suits.values()):
        raise ValueError(f"profiles.toml: no policy is for the kinds: {', '.join(sorted(odd))}")
    asks = {m: frozenset(wanted & {*kinds[m], *(["rural"] if kind_of[m] == "rural" else [])}) for m in places}
    # A policy required by name serves only itself, so that the kind still gets another one.
    always = cfg["profiles"].get("always", {})
    if odd := {i for ids in always.values() for i in ids} - set(ours):
        raise ValueError(f"profiles.toml: required for a kind of city but no such policy: {', '.join(sorted(odd))}")
    for k, ids in always.items():
        for i in ids:
            suits[i] = (suits[i] - {k}) | {f"id:{i}"}
        asks = {m: a | {f"id:{i}" for i in ids} if k in {*kinds[m], kind_of[m]} else a for m, a in asks.items()}

    return Data(places, size, {k: {p: v[p] for p in places if p in v} for k, v in values.items()}, kind_of, kinds, asks, profile, suits, carried_out(files["done"], places, ours, core))


def carried_out(path: Path, places: list[str], policies: dict, core: dict) -> dict[tuple[str, str], dict]:
    """What a bashki has already done (kryera.csv), by place and policy: only the rows with `gjendja` = po close a policy; those done in part
    (`pjeserisht`) or not working (`jo`) are shown on the site and change nothing here. The core is the same everywhere, so it cannot be listed."""
    out, others = {}, set()
    for r in _rows(path):
        p, i = key = r["bashkia"], r["politika"]
        if p not in places or i not in policies or i in core["always"] + core["if_cases"] or not r["pse"] or not r["burimi"].startswith("http"):
            raise ValueError(f"{path.name}: {p}, {i}: unknown bashki or policy, a core policy, or no reason or source")
        if r["gjendja"] not in ("po", "pjeserisht", "jo") or key in out or (r["gjendja"] == "po" and key in others):
            raise ValueError(f"{path.name}: {p}, {i}: unknown gjendja \"{r['gjendja']}\", or a policy that is done has a second row")
        if r["gjendja"] == "po":
            out[key] = r
        else:
            others.add(key)
    return out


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


# ------------------------------------------------------------------------------------------------ writing

def save(tables: dict[str, list[dict]], out: str | Path) -> Path:
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name, rows in tables.items():
        f = io.StringIO()
        w = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
        put(out / f"{name}.csv", f.getvalue())
    return out
