"""The points of every policy in every city: four parts, of 0 to PART each but the profile, of 0 to PROFILE.

rules.py says how far a place is from the target of each need; adapt.py reads the reports and cases (read()) and chooses the programme from
the points here (choose()). Every number the points depend on is below; those of the reports are in countries/<country>/burimet.csv.
What each part counts is told in scores(). The votes are beside the four parts, not in the total.

The site counts the same points again with the weights of the visitor (/cilesimet/): src/scoring.ts repeats PART, PROFILE, PER_CASE, ON_MAP and NATIONAL,
so change them in both; the build stops when the two do not agree. sensitivity.py moves these numbers to see what changes: other modules
read them as `scoring.NAME`, never `from .scoring import NAME`, or they would keep the old value.

score_tables() makes scores.csv, needs.csv and evidence.csv of data/generated/adapt/.
"""
from __future__ import annotations

import math
from collections import Counter

from . import households, profiles, rules

HOLDS = 0.5  # a policy whose conditions hold less than half is not proposed
PART = 10  # the most points of each part of a score, but the profile
PROFILE = 5  # the most points of the profile: the kind of city says less than its own figures (maintainer, 30 December 2026)
ANY_KIND = 2.5  # profile points of a policy made for no kind of city in particular: half, as before (Claude's choice, unconfirmed)
PER_CASE = 5  # points of one documented case: two fill the part
ON_MAP = 0.5  # what a need known only from OpenStreetMap is worth, beside one that an institution or a report measures
#: Needs that count for less than their figure says. Support for disability: one source, and most municipalities with a figure
#: are at the very end of the scale, so it says little about which of them needs the policy more (maintainer, 28 December 2026).
#: The three from the climate map: an average of 1981–2010 says where it is hot or cold, not that a classroom is cold or a road closed.
#: Home internet: the operators build the network, and the census figure is of the whole municipality, not of its villages (maintainer, 30 December 2026).
LESS = {"pa-mbeshtetje": 0.5, "vape": 0.5, "klasa-ftohte": 0.5, "dimer-i-ashper": 0.5, "pa-internet": 0.5}
AT_FULL = 0.8  # the share of the indicator points of a need that has just reached its limit; the rest is for going past it
SEVERE = 2  # all of them from here: twice as far as the limit
NATIONAL = 0.5  # what a point of a report on the whole country is worth, beside one on this city


def below(x, others: list) -> float:
    """The share of the other places with a lower figure; equal ones count half."""
    return sum((o < x) + 0.5 * (o == x) for o in others) / len(others) if others else 0.5


def condition(w, policy: str, place: str) -> float:
    """How far the policy's conditions hold; a missing figure does not hold it back."""
    limits = [rules.degree(known[place], r, known) for r in w.of[policy]
              if r["roli"] == "kusht" and place in (known := w.values.get(r["cfare"], {}))]
    return min(limits, default=1.0)


def on_map(m: dict) -> bool:
    """Whether only OpenStreetMap shows the need."""
    return all(s.startswith("osm") for s in m["sources"])


def standing(w, need: str, place: str) -> tuple[float, int]:
    """The share of the other places where the need is less (as in `below`), and how many they are. When both are full, by severity:
    a late payment of 8% and one of 88% are both full, not alike. A need that only the map shows here is compared without it: the map is too rough."""
    mine = w.measured[need, place]
    at = lambda m: (m["degree"], m["severity"] if m["degree"] >= 1 and not on_map(mine) else 0)  # noqa: E731
    others = [at(m) for o in w.data.places if o != place and (m := w.measured[need, o])["degree"] is not None]
    return below(at(mine), others), sum(o < at(mine) for o in others)


def severity(m: dict) -> float:
    """The need from 0 to 1 for the points: AT_FULL of it when it reaches its limit, all of it at SEVERE times that. The map says nothing past the limit."""
    past = min(1.0, max(0.0, m["severity"] - 1) / (SEVERE - 1)) if m["degree"] >= 1 and not on_map(m) else 0.0
    return AT_FULL * m["degree"] + (1 - AT_FULL) * past


def beside(w, need: str, place: str) -> dict:
    """The need next to the other places with figures: worse than how many, far from the target or not (as in `problems`), and strong in how many."""
    others = [d for o in w.data.places if o != place and (d := w.measured[need, o]["degree"]) is not None]
    share, worse = standing(w, need, place)
    return dict(worse=worse, special=w.measured[need, place]["degree"] >= rules.STRONG, strong=sum(d >= rules.STRONG for d in others), of=len(others))


def worth(need: dict) -> float:
    """The points of a need, less when only the map shows it."""
    return need["points"] * (ON_MAP if need["osm"] else 1)


def core_cases(w, policy: str, cases: list[tuple[str, str]]) -> list[str]:
    """Of the cases of a place, (status, id or text), those a policy of the core answers: audits are followed up, the rest is a matter of interests."""
    return [c for status, c in cases if policy in w.cfg["core"]["if_cases"] and (status == "audit") == (policy == "ndjekja-auditimit")]


def fit_of(w, i: str, p: str, only: list[set[str]], kinds: set[str]) -> str:
    """Whether the policy is made for this kind of city: `po`, `kudo` (for no kind in particular), `tjeter` (mostly for others), `jo` (only for others);
    or why it cannot be: `kryer` (done already), `madhesia` and `popullsia` (for another size)."""
    policy = w.policies[i]
    if w.data.done.get((p, i)):
        return "kryer"
    if w.data.size[p] not in profiles._split(policy["madhesia"]):
        return "madhesia"
    if rules.small(policy, p, w.data):
        return "popullsia"
    if any(not o & kinds for o in only):
        return "jo"
    if only or w.data.profile[i] & kinds:
        return "po"
    return "tjeter" if w.data.profile[i] else "kudo"


def figures_of(w, need: str, place: str) -> list[dict]:
    return [dict(indicator=t, value=round(w.values[t][place], 2)) for r in w.needs[need] if (t := r["treguesi"]) and place in w.values.get(t, {})]


def needs_of(w, i: str, p: str, holds: float, compare: bool) -> list[dict]:
    """The strongest need an institution measures and the strongest only the map shows: the visitor may weigh the map otherwise."""
    known = [(m["degree"], r["cfare"], on_map(m)) for r in w.of[i] if r["roli"] == "nevoje" and (m := w.measured[r["cfare"], p])["degree"] is not None]
    out = []
    for osm in (False, True):
        degree, need, _ = max((n for n in known if n[2] == osm), default=(None, "", osm))
        if need:
            m = w.measured[need, p]
            out.append(dict(need=need, name=w.needs[need][0]["emri"], proof=m["proof"], strength=round(PART * degree), **(beside(w, need, p) if compare else {}),
                            osm=osm, less=need in LESS, points=round(PART * severity(m) * holds * LESS.get(need, 1), 4), figures=figures_of(w, need, p)))
    return out


def report_types(info: dict, studies: set[str], place: str, i: str) -> Counter:
    """How many institutions of each type (burimet.csv) back it, by what their reports do: "klsh:kerkon", or "klsh:kerkon+mbeshtet"."""
    own = {by: {si for r, si in does if r in studies} for by, does in sorted(info["does"].get((place, i), {}).items())}
    return Counter(f"{info['types'][by]}:{'+'.join(sorted(sis))}" for by, sis in own.items() if sis)


def report_points(info: dict, backs: Counter) -> float:
    """An institution counts once, by the most it does."""
    return sum(n * max(info["points"][kind][b] for b in does.split("+")) for (kind, does), n in ((k.split(":"), n) for k, n in backs.items()))


def scores(w, info: dict, site: dict, order: dict[str, dict[str, float]], compare: bool = True) -> dict[str, list[dict]]:
    """All policies in every place, with the four parts of their score and what each rests on, the highest first.

    profile     PROFILE when made for one of the city's kinds, ANY_KIND when for no kind in particular, 0 when mostly (`tjeter`) or only (`jo`) for
                others, or for another size
    indicators  how severe the need is (severity(), above), held back by the policy's conditions (rules.py); ON_MAP of it when only
                OpenStreetMap shows it, and LESS of it for the needs named there; none when no figure does
    problems    PER_CASE for each documented case tied to the policy
    reports     the points of the reports on this city, and NATIONAL of those on the whole country
    votes       the share of the votes here that the groups it reaches have (`prek` in grupet.csv, vote_shares() in households.py), out of PART: all of
                it when it is for everyone; none when nobody counts its groups. Not in the total: src/scoring.ts adds it when the visitor gives it a weight

    `state` (what rules.py says of it here), `holds` (its conditions do) and `degrees` (of every need it answers) give no points: /politikat/test/ answers from them.
    """
    studies = {e["id"] for k, es in info["refs"].items() if k[0] == "evidence" for e in es if e["kind"] == "studim"}
    votes = households.vote_shares(w, info["households"])
    out, state = {}, {(r["place"], r["politika"]): r["gjendja"] for r in w.results}
    for p in w.data.places:
        kinds = {*w.data.kinds[p], *(["rural"] if w.data.size[p] == "rural" else [])}
        core = {c["id"]: c["cases"] for c in site[p]["core"]}
        chosen = {c["id"] for c in site[p]["policies"]}
        rows = []
        for i in w.policies:
            only = [set(r["cfare"].split(";")) for r in w.of[i] if r["roli"] == "lloji"]
            meant = set().union(*only, w.data.profile[i])
            fit, did = fit_of(w, i, p, only, kinds), w.data.done.get((p, i))
            holds = condition(w, i, p)
            needs = needs_of(w, i, p, holds, compare)
            strongest = max(map(worth, needs), default=None)
            limits = [dict(indicator=r["cfare"], value=round(known[p], 2)) for r in w.of[i]
                      if r["roli"] == "kusht" and p in (known := w.values.get(r["cfare"], {})) and rules.degree(known[p], r, known) < 1]
            evidence = info["refs"].get(("evidence", p, i), [])
            cases = list(dict.fromkeys([e["id"] for e in evidence if e["kind"] == "dosje"] + core.get(i, [])))
            by_type = {"here": report_types(info, studies, p, i), "country": report_types(info, studies, "", i)}
            here, country = (report_points(info, backs) for backs in by_type.values())
            reports = here + NATIONAL * country
            share = votes[p].get(i)
            parts = dict(profile={"po": PROFILE, "kudo": ANY_KIND}.get(fit, 0), indicators=None if strongest is None else math.floor(strongest + 0.5),
                         problems=min(PART, PER_CASE * len(cases)), reports=min(PART, math.floor(reports + 0.5)))
            rows.append(dict(
                id=i, place="berthame" if i in core else "program" if i in chosen else "", total=sum(n or 0 for n in parts.values()), parts=parts,
                exact=(strongest or 0) + min(PART, reports),  # before rounding: choose() in adapt.py puts level policies in order by it
                votes=None if share is None else math.floor(PART * share + 0.5),
                fit=fit, **({"done": {"say": did["pse"], "href": did["burimi"]}} if did else {}), kinds=sorted(meant & kinds if fit == "po" else meant),
                choice=any(r["roli"] == "zgjedhje" for r in w.of[i]), state=state[p, i], holds=holds >= HOLDS,
                degrees={r["cfare"]: None if (d := w.measured[r["cfare"], p]["degree"]) is None else round(d, 6) for r in w.of[i] if r["roli"] == "nevoje"},
                needs=needs, limits=limits, cases=cases, evidence=[e for e in evidence if e["kind"] == "studim"], here=here, country=country, by_type=by_type))
        out[p] = sorted(rows, key=lambda r: (-r["total"], w.policies[r["id"]]["titulli"]))
        behind = [r for r in out[p] if r["id"] not in order[p] and r["place"] != "berthame" and r["state"] != "jo"]  # by points, level ones on one step
        steps, last = sorted({r["total"] for r in behind}, reverse=True), max(order[p].values(), default=0) // 1
        numbers = order[p] | {r["id"]: last + 1 + steps.index(r["total"]) for r in behind}
        for r in out[p]:
            r["order"] = numbers.get(r["id"])
            r["serves"] = sorted(w.data.asks[p] & w.data.suits[r["id"]]) if r["id"] in numbers else []
    return out


def totals(w, info: dict) -> dict[str, list[dict]]:
    """The scores before anything is chosen: the programme is chosen from them."""
    core = w.cfg["core"]["always"] + w.cfg["core"]["if_cases"]
    site = {p: dict(core=[dict(id=i, cases=core_cases(w, i, info["refs"].get(("cases", p), []))) for i in core], policies=[]) for p in w.data.places}
    return scores(w, info, site, dict.fromkeys(w.data.places, {}), compare=False)


def score_tables(w, points: dict) -> dict[str, list[dict]]:
    """The scores as three plain tables: what depends on the policy here, on the place alone, and on the report alone."""
    yes = lambda x: "po" if x else ""  # noqa: E731
    cell = lambda pairs: ";".join(f"{k}={v}" for k, v in pairs)  # noqa: E731
    shown = lambda figures: cell((f["indicator"], f["value"]) for f in figures)  # noqa: E731
    rows, needs, evidence = [], [], {}
    for p, all_here in points.items():
        for s in all_here:
            measured, mapped = (next((n for n in s["needs"] if n["osm"] == osm), {}) for osm in (False, True))
            rows.append(dict(place=p, policy=s["id"], slot=s["place"], total=s["total"], **{k: "" if v is None else v for k, v in (s["parts"] | {"votes": s["votes"]}).items()},
                             fit=s["fit"], kinds=";".join(s["kinds"]), state=s["state"], choice=yes(s["choice"]), holds=yes(s["holds"]), limits=shown(s["limits"]),
                             needs=";".join(s["degrees"]), measured_need=measured.get("need", ""), measured_points=measured.get("points", ""),
                             mapped_need=mapped.get("need", ""), mapped_points=mapped.get("points", ""), cases=";".join(s["cases"]),
                             order="" if s["order"] is None else f"{s['order']:g}", serves=";".join(s["serves"]), here=s["here"], here_by=cell(s["by_type"]["here"].items()), country=s["country"], country_by=cell(s["by_type"]["country"].items())))
            for e in s["evidence"]:
                evidence.setdefault((s["id"], "" if e["national"] else p, e["id"], e["how"], e["say"]), e["points"])
        for need, shows in w.needs.items():
            m = w.measured[need, p]
            known = m["degree"] is not None
            by = beside(w, need, p) if known else dict(worse="", special="", strong="", of="")
            needs.append(dict(place=p, need=need, name=shows[0]["emri"], degree=round(m["degree"], 6) if known else "", strength=round(PART * m["degree"]) if known else "", severity=round(PART * severity(m), 1) if known else "",
                              proof=m["proof"], worse=by["worse"], special=yes(by["special"]), strong=by["strong"], of=by["of"], osm=yes(known and on_map(m)), less=yes(need in LESS),
                              figures=shown(figures_of(w, need, p))))
    return {"scores": rows, "needs": needs,
            "evidence": [dict(policy=i, place=p, study=study, how=how, points=n, say=say) for (i, p, study, how, say), n in evidence.items()]}
