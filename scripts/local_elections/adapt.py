"""The policies of each city, adapted to it: city → its problems → one policy for each → where, how much, how, with what money.

rules.py says how strongly a policy applies in a place. That alone gives almost every city the same list, because some needs are
strong nearly everywhere (43 of 46 municipalities have whole units without a bus stop). Here a programme is put together in five steps:

    1. PROBLEMS   the needs seen in the city (needs.csv), in two lists: `e-vecante`, where it is worse than at least DISTINCT of the
                  others, and `e-perbashket`, strong here but strong in most other places too. In each list, first what reports on this
                  very city back (REPORTS, below), then what two sources confirm, last what they disagree on; then what
                  reports on the whole country back; then the strongest, where a need that only OpenStreetMap
                  shows weighs ON_MAP of one that an institution measures, and those in LESS weigh less too (still seen, and still strong or not, as before)
    2. POLICY     one policy for each problem. Of those whose conditions hold here (HOLDS), in this order: it helps everyone with
                  the problem, not one group; reports on this city back it; it is made for this kind of city; reports on the whole
                  country back it; a grant is open for it here; it answers this problem and few others.
                  The other answers are kept beside it, for the political direction and the team to choose from.
                  A planning principle (BROAD) is only ever such another answer: it builds nothing itself.
                  When a policy much like it (same `grupi` in politikat.csv) is in the programme already, the two share its place:
                  one entry with two parts (`with`), each with its own reasons and target
    3. PROGRAMME  the core (clean government, the same everywhere), then SIZE places, a policy or a group in each: first what the
                  maintainer keeps in this city (mbajtur.csv), for the problem it answers here; up to OWN for what is special to the city;
                  what its kind of city must have (profiles.toml, [profiles]); up to DOCUMENTED that the evidence shows and no
                  figure does; what it has in common with the others; then the special problems left. Cost
                  plays no part: the estimates are too rough (maintainer, 28 December 2026). A problem of government that the core answers takes no place
    4. ADAPTED    each policy gets: `ku`, the units with most residents without the service; `synimi`, half of the way to where the
                  need starts; `si`, the figures that are unusual here among those that say how (`sqaron` in rules.csv); `parate`, the
                  open calls; `perpara`, what was already financed here on the same subject; `prova`, how sure the need is
    5. LEFT OUT   every problem that got no place, with the reason, and the policies that only residents can confirm

REPORTS (evidence.csv: studies, plans, audits, cases) either ask for a policy (`kerkon`: they propose it or put it among their
priorities) or support it (`mbeshtet`: they find the problem it answers, or tried it). Each institution gives the points of its type
(burimet.csv: one number when it supports, a higher one when it asks), once however many reports it wrote. The sum says how far reports back a policy in a city.
Once LIFTS policies in the programme of a city are backed by the same report, its points no longer help choose the others. Reports on the whole
country (no city in the row) have a sum of their own, looked at later: they move a policy up, but never open one by themselves. A
report never brings in a policy that the figures rule out.

Only reports are added up; need and money are not mixed into a score, and no political direction is used. Audits and cases on money, land and office go to the core
by themselves; a case under investigation is not a verdict, and is written so. What a case says about a service (water, floods,
schools) counts as evidence once evidence.csv ties it to a policy, by hand.

    npm run analysis

SCORES of all policies in each city (scores(), below) are for reading, side by side: four parts of 0 to PART points, for the profile, the
indicators, the documented problems and the reports. The visitor may weigh the parts, the map and the political sides otherwise
(/cilesimet/, src/scoring.ts); the totals here are with the standard weights. They choose nothing: the programme is still put together by the steps above.

data/generated/adapt/programmes.csv is the programme of every city as a plain table: place, order, policy, kind (`berthame`: the core,
`politike`), with (the policy of its group whose place it shares).
scores.csv has every policy in every city, with its four parts; needs.csv how strong each need is in each city, beside the others;
evidence.csv the reports behind a policy (no place: the whole country). In a cell, `;` separates and `=` gives the value.
data/generated/adapt/programmes.json and these tables are what the page of each city shows (/<city>/, src/data/politikat/pershtatja.ts). To check the draft,
scripts/artifacts/<country>/adapt/ gets programmes.csv, problems.csv, left-out.csv, never.csv (the policies in no city's
programme, with the reason) and pilot.md, which are not published.
data/generated/adapt/materials.json is what the campaign materials print (materials(), below).
"""
from __future__ import annotations

import itertools
import json
import math
import statistics
from collections import Counter, defaultdict
from pathlib import Path

from . import profiles, rules, spec as specs

SIZE, OWN, DOCUMENTED = 10, 5, 2
LIFTS = 5  # policies of one programme that a report can lift: a plan with twenty measures does not write it alone
DISTINCT = 0.75  # worse than three in four of the others: special to the city
UNUSUAL = 0.80  # a figure higher, or lower, than in this share of the others changes how a policy is done
HOLDS = 0.5  # a policy whose conditions hold less than half is not proposed
BROAD = {"periferia-e-para", "qyteti-15-minuta"}
#: For the young and new families only, not everyone who waits for a home; for those a regular line cannot reach, not every village without a bus;
#: for the young, not everyone without a place for culture; for professionals or remote workers, not everyone who returns; for those who can no
#: longer live alone, not every older person; for fields below a reservoir; for those who live by the water, not every
#: quarter without a park; for students, not every poor family. Such a policy also comes last for the place of a kind of city.
ONE_GROUP = {"banesa-te-rinjte", "ndihme-qiraje", "autobus-me-thirrje", "qendra-rinore", "banesa-profesionistet", "qender-pune-distance",
             "banesa-te-moshuar", "uje-per-thatesire", "parqe-brigje", "bursa-studente"}
UNITS = 3  # units named for each policy
#: Policy → the service whose missing units say where to start.
WHERE = {"linja-periferike": "transport", "lulishte-xhepi": "gjelberim", "hije-ne-rruge": "gjelberim", "kopsht-modular": "kopshte",
         "grupe-parashkollore": "kopshte", "transport-shkollor": "shkolla", "pike-shendetesore": "shendeti", "sport-lagje": "loje",
         "shkolla-te-hapura": "loje", "qendra-komunitare": "kulture", "qendra-rinore": "kulture",
         "autobus-me-thirrje": "transport"}
#: Figures the municipality can move itself. The others (how many are old, poor or have a car) only say who needs help.
MOVES = ("services.", "units.", "infrastructure.", "budget.", "smp:")
FIXED = {"smp:ndihma_ekonomike_perfitues_per_1000_njef", "smp:te_ardhurat_e_veta_per_fryme", "infrastructure.vacant_homes_share",
         "infrastructure.apartment_share"}
#: A target is never below what the law asks for: law 152/2015 allows at most 2,000 residents per firefighter, 0.75 for every 1,500.
LEAST = {"smp:zjarrfikes_per_1500_banore": 0.75, "budget.fire_staff_per_1500": 0.75}
#: The policy answers the need another way: a school bus brings no school nearer.
OTHER_WAY = {("transport-shkollor", "services.shkolla.access"), ("shkolla-te-hapura", "units.gjelberim_without")}
STATUS = {"convicted": "dënim", "investigation": "në hetim ose gjyq, pa vendim", "audit": "gjetje auditimi"}
KIND = {"e-vecante": "E veçantë për bashkinë", "e-perbashket": "E përbashkët me shumicën", "lloji": "Për llojin e qytetit",
        "dokument": "E dokumentuar për këtë bashki"}
BACKS = ("mbeshtet", "kerkon")  # what a report does for a policy: the columns of burimet.csv with its points
PART = 10  # the most points of each part of a score
ANY_KIND = 5  # profile points of a policy made for no kind of city in particular
PER_CASE = 5  # points of one documented case: two fill the part
ON_MAP = 0.5  # what a need known only from OpenStreetMap is worth, beside one that an institution or a report measures
#: Needs that count for less than their figure says. Support for disability: one source, and most municipalities with a figure
#: are at the very end of the scale, so it says little about which of them needs the policy more (maintainer, 28 December 2026).
LESS = {"pa-mbeshtetje": 0.5}
NATIONAL = 0.5  # what a point of a report on the whole country is worth, beside one on this city
CASE = "rast"  # the type of a case that no institution reported
PROOF = {**rules.PROOF, "dokument": "studim ose rast i dokumentuar, pa shifër", "vend": "raport për gjithë vendin, pa shifër për bashkinë", "": "pa shifër"}
num = rules.number


def below(x: float, others: list[float]) -> float:
    """The share of the other places with a lower figure; equal ones count half."""
    return sum((o < x) + 0.5 * (o == x) for o in others) / len(others) if others else 0.5


def condition(w, policy: str, place: str) -> float:
    """How far the policy's conditions hold; a missing figure does not hold it back."""
    limits = [rules.degree(known[place], r, known) for r in w.of[policy]
              if r["roli"] == "kusht" and place in (known := w.values.get(r["cfare"], {}))]
    return min(limits, default=1.0)


def read(root: Path, w, today: str) -> dict:
    """Grants, open calls, studies and cases, each by municipality of the new map and policy."""
    grants = root / "data/sources/grantet"
    row_of = {old: p for p in w.data.places for old in (w.munis[p] or [p])}
    region = {r["id"]: r["parent"].split(":")[-1] for r in w.places if r["level"] == "municipality"}
    links = {(r["lloji"], r["celesi"]): profiles._split(r["politikat"]) for r in profiles._rows(grants / "lidhjet.csv")}
    done, calls, evidence, cases = defaultdict(list), defaultdict(list), defaultdict(list), defaultdict(list)
    refs = defaultdict(list)  # the ids behind these texts, for the site
    for r in profiles._rows(grants / "projektet.csv"):
        for i in links.get(("keep", r["projekti"]), []):
            done[row_of[r["bashkia"]], i].append(f"{r['titulli_sq'] or r['titulli']} ({r['fillimi'][:4]}–{r['mbarimi'][:4]})")
    for r in profiles._rows(grants / "donatoret.csv"):
        for i in links.get(("donator", r["titulli"]), []) if not r["keep"] else ():
            done[row_of[r["bashkia"]], i].append(f"{r['titulli'].strip('` ')} ({r['fillimi'][:4]}–{r['mbarimi'][:4]})")
    for r in profiles._rows(grants / "te-tjera.csv"):
        for i in links.get(("tjeter", r["titulli_sq"]), []):
            done[row_of[r["bashkia"]], i].append(f"{r['titulli_sq']} ({r['vitet']})")
    for r in profiles._rows(grants / "skemat.csv"):
        is_open = bool(r["afati"]) and r["afati"] >= today
        if not is_open and r["pritet"] != "po":
            continue
        for p in w.data.places:
            olds, areas = w.munis[p] or [p], profiles._split(r["qarqet"])
            if areas and region[p] not in areas and not any(f"+{o}" in areas for o in olds):
                continue
            if r["popullsia_max"] and w.people[p] >= float(r["popullsia_max"]):
                continue
            refs["schemes", p].append(r["id"])
            for i in links.get(("skema", r["id"]), []):
                refs["calls", p, i].append(r["id"])
                calls[p, i].append((is_open, f"{r['emri']} ({'afati ' + r['afati'] if is_open else 'pritet thirrje tjetër'})"))
    dossier = profiles._rows(root / "data/sources/dosja/dosje-vendore.csv")
    # what may be cited: its cities, and how it is named
    studies = profiles._rows(root / "data/sources/studimet/studimet.csv")
    known = {("studim", r["id"]): (profiles._split(r["bashkite"]), ", ".join(filter(None, (r["titulli"], r["viti"])))) for r in studies}
    author = {r["id"]: profiles._split(r["institucioni"])[0] for r in studies}
    types = specs.read_csv(Path(w.spec.path) / "burimet.csv")
    points = {i: {b: int(t[b]) for b in BACKS} for t in types for i in profiles._split(t["institucionet"])}
    case = next({b: int(t[b]) for b in BACKS} for t in types if t["lloji"] == CASE)
    if odd := {i for r in studies for i in profiles._split(r["institucioni"])} - set(points):
        raise ValueError(f"burimet.csv: no type for {', '.join(sorted(odd))}")
    votes = defaultdict(lambda: defaultdict(dict))  # (place or "" for the whole country, policy) → institution → its reports → points
    does = defaultdict(lambda: defaultdict(set))  # the same → institution → (report, what it does), for scores()
    known |= {("dosje", r["id"]): ([r["bashkia"]], f"rast te Dosja: {r['titull']}") for r in dossier}
    for n, r in enumerate(specs.read_csv(Path(w.spec.path) / "evidence.csv"), 2):
        cities = profiles._split(r["bashkite"])
        named, title = known.get((r["lloji"], r["id"]), ([], ""))
        if not title or r["politika"] not in w.policies or r["si"] not in BACKS or not r["pse"] or not set(cities) <= set(named) or (named and not cities):
            raise ValueError(f"evidence.csv row {n}: unknown study, case, policy or `si`, no reason, or not the cities it names")
        for p in dict.fromkeys(row_of[c] for c in cities) or [""]:
            mine = votes[p, r["politika"]]
            by = author.get(r["id"]) or r["institucioni"]
            if by and by not in points:
                raise ValueError(f"evidence.csv row {n}: burimet.csv has no type for {by}")
            worth = (points[by] if by else case)[r["si"]]
            if by:
                does[p, r["politika"]][by].add((r["id"], r["si"]))
            mine[by or r["id"]][r["id"]] = max(mine[by or r["id"]].get(r["id"], 0), worth)
            for q in [p] if p else w.data.places:
                refs["evidence", q, r["politika"]].append(dict(kind=r["lloji"], id=r["id"], how=r["si"], national=not p, points=worth, say=r["pse"]))
                evidence[q, r["politika"]].append(f"{'e kërkon' if r['si'] == 'kerkon' else 'e mbështet'}{'' if p else ', për gjithë vendin'}: {r['pse']} ({title})")
    for es in (v for k, v in refs.items() if k[0] == "evidence"):  # this city first, then the weightiest
        es.sort(key=lambda e: (e["national"], -e["points"]))
    for r in dossier:
        if r["statusi"] in STATUS and r["kategori"] != "life-safety-state" and r["id"] not in rules.NOT_ITS_OWN:
            refs["cases", row_of[r["bashkia"]]].append((r["statusi"], r["id"]))
            cases[row_of[r["bashkia"]]].append((r["statusi"], f"{r['titull']} ({STATUS[r['statusi']]})"))
    return dict(done=done, calls=calls, evidence=evidence, cases=cases, refs=refs, votes=dict(votes), does=dict(does), types={i: t["lloji"] for t in types for i in profiles._split(t["institucionet"])},
                points={t["lloji"]: {b: int(t[b]) for b in BACKS} for t in types})


def backing(info: dict, place: str, policy: str, spent: set[str] = frozenset()) -> int:
    """The points reports give the policy here, without the `spent` ones; for the place "", those on the whole country."""
    return sum(max((n for r, n in own.items() if r not in spent), default=0) for own in info["votes"].get((place, policy), {}).values())


def used_up(info: dict, place: str, chosen) -> set[str]:
    """The reports that already back LIFTS of the policies chosen for the place."""
    times = Counter(r for i in chosen for r in {r for q in (place, "") for own in info["votes"].get((q, i), {}).values() for r in own})
    return {r for r, n in times.items() if n >= LIFTS}


def on_map(m: dict) -> bool:
    """Whether only OpenStreetMap shows the need."""
    return all(s.startswith("osm") for s in m["sources"])


def first(r: dict) -> tuple:
    """The order of the problems of a place."""
    return (["e-vecante", "e-perbashket", "e-lehte"].index(r["lloji"]), -r["raportet"], ["konfirmuar", "nje-burim", "kunder"].index(r["prova"]),
            -r["vendi"], -r["pesha"], -r["me_keq_se"], r["nevoja"])


def without(w) -> dict:
    """(place, service) → its units by residents without the service: the unit's share of the old municipality, on its census population."""
    unit = {r["njesia"]: r for r in profiles._rows(w.files["urbanisation"])}
    total = Counter()
    for u, r in unit.items():
        total[u.split("/")[0]] += float(r["popullsia"])
    row_of = {old: p for p in w.data.places for old in (w.munis[p] or [p])}
    out = defaultdict(list)
    for f in w.facts:
        _, _, end = f["variable"].partition("services.")
        service, _, what = end.partition(".")
        if f["place"] in unit and what == "access" and f["value"]:
            old = f["place"].split("/")[0]
            lives = float(unit[f["place"]]["popullsia"]) / total[old] * w.people[old]
            out[row_of[old], service].append((lives * (1 - float(f["value"]) / 100), w.names[f["place"]], unit[f["place"]]["klasa"]))
    return {k: sorted(v, reverse=True) for k, v in out.items()}


def problems(w, info: dict) -> dict[str, list[dict]]:
    """Every need of every place that is not absent, with how special it is to the place."""
    out, by = {}, defaultdict(list)
    for r in (r for rs in w.of.values() for r in rs if r["roli"] == "nevoje"):
        by[r["cfare"]].append(r["politika"])
    for p in w.data.places:
        rows = []
        for n in w.needs:
            m = w.measured[n, p]
            if m["degree"] is None or m["degree"] < rules.NONE:
                continue
            others = [d for o in w.data.places if o != p and (d := w.measured[n, o]["degree"]) is not None]
            worse = below(m["degree"], others)
            kind = "e-vecante" if worse >= DISTINCT else "e-perbashket" if m["degree"] >= rules.STRONG else "e-lehte"
            here, country = (max((backing(info, q, i) for i in by[n]), default=0) for q in (p, ""))
            rows.append(dict(place=p, nevoja=n, emri=w.needs[n][0]["emri"], lloji=kind, shkalla=m["degree"], pesha=m["degree"] * LESS.get(n, 1) * (ON_MAP if on_map(m) else 1), me_keq_se=worse, prova=m["proof"], raportet=here, vendi=country, said=m["said"]))
        out[p] = sorted(rows, key=first)
    return out


def choose(w, info: dict, state: dict, own: list[dict], place: str, kept: list[str]) -> tuple[list[dict], list[dict]]:
    """Steps 2 and 3: the programme of one place, and the problems left out."""
    core = set(w.cfg["core"]["always"]) | set(w.cfg["core"]["if_cases"])
    answers = {i: [r["cfare"] for r in rs if r["roli"] == "nevoje"] for i, rs in w.of.items()}
    kinds = {*w.data.kinds[place], *(["rural"] if w.data.size[place] == "rural" else [])}
    asks = w.data.asks[place]
    is_open = lambda i: any(o for o, _ in info["calls"][place, i])  # noqa: E731
    fits = lambda i: state[place, i] not in ("jo", "zgjedhje") and i not in core  # noqa: E731
    chosen: dict[str, dict] = {}
    handled = set()

    def places() -> int:
        """The places taken: a policy that joined one of its group takes none."""
        return sum(not c["me"] for c in chosen.values())

    def joins(i: str) -> str:
        """The policy of the same group that holds a place already, if any."""
        group = w.policies[i]["grupi"]
        return next((c for c in chosen if group and not chosen[c]["me"] and w.policies[c]["grupi"] == group), "")

    def back(i: str, where: str = place) -> int:
        """The points of the policy now: a report that already backs LIFTS policies of the programme gives no more."""
        return backing(info, where, i, used_up(info, place, chosen))

    def in_turn(rows: list[dict]):
        """The problems one by one, the first of those left each time: their order changes as reports are used up."""
        rows = list(rows)
        while rows:
            now = lambda r, q: max((back(i, q) for i in answers if r["nevoja"] in answers[i]), default=0)  # noqa: E731
            r = min(rows, key=lambda r: first({**r, "raportet": now(r, place), "vendi": now(r, "")}))
            rows.remove(r)
            yield r

    def clash(i: str) -> str:
        other = w.policies[i]["perjashton"]
        if other in chosen or any(w.policies[c]["perjashton"] == i for c in chosen):
            return "përjashtohet me një politikë tjetër të programit"
        return ""

    def able(n: str) -> list[str]:
        """The policies for a need that suit the place, the best first."""
        return sorted((i for i in answers if n in answers[i] and i not in BROAD and fits(i) and condition(w, i, place) >= HOLDS),
                      key=lambda i: (i in ONE_GROUP, -back(i), not w.data.profile[i] & kinds, -back(i, ""), not is_open(i), len(answers[i]), i))

    def in_core(n: str) -> bool:
        return w.needs[n][0]["tema"] == "qeverisja" and any(n in answers[i] for i in core)

    def why_not(r: dict) -> str:
        n, can = r["nevoja"], able(r["nevoja"])
        if in_core(n):
            return "e mbulon bërthama"
        if not can:
            return "nuk kemi politikë për të" if not any(n in a for a in answers.values()) \
                else "asnjë politikë jona nuk i shkon kësaj bashkie"
        return clash(can[0]) if all(map(clash, can)) else "nevojë e lehtë" if r["lloji"] == "e-lehte" else "nuk pati vend në program"

    def solve(problem: dict) -> bool:
        """Give the problem a policy; False when it takes no new place."""
        n = problem["nevoja"]
        if n in handled or in_core(n):
            return False
        can = able(n)
        if have := [i for i in can if i in chosen]:
            chosen[have[0]]["nevojat"].append(problem)
            handled.add(n)
            return False
        free = [i for i in can if not clash(i)]
        if not free:
            return False
        lead = joins(free[0])
        chosen[free[0]] = dict(politika=free[0], me=lead, arsyeja=problem["lloji"], nevojat=[problem], tjera=[i for i in can if i != free[0]] + sorted(i for i in BROAD if n in answers[i] and fits(i)))
        handled.add(n)
        return not lead

    def take(rows: list[dict], most: int) -> None:
        n = 0
        for r in in_turn(rows):
            if n >= most or places() >= SIZE:
                break
            n += solve(r)

    special, shared = ([r for r in own if r["lloji"] == k] for k in ("e-vecante", "e-perbashket"))
    def add(can: list[str], why: str) -> None:
        can = sorted((i for i in can if fits(i) and i not in chosen and not clash(i)),
                     key=lambda i: (i in ONE_GROUP, -back(i), state[place, i] == "pa-shifer", -back(i, ""), not is_open(i), i))
        if can and places() < SIZE:
            mine = [r for r in own if r["nevoja"] in answers[can[0]] and r["nevoja"] not in handled]
            handled.update(r["nevoja"] for r in mine)
            chosen[can[0]] = dict(politika=can[0], me=joins(can[0]), arsyeja=why, nevojat=mine, tjera=can[1:4] if why == "lloji" else [])

    unmet = lambda some: [a for a in sorted(some, key=lambda a: (not a.startswith("id:"), a)) if not any(a in w.data.suits[i] for i in chosen)]  # noqa: E731
    serve = lambda a: add([i for i in w.policies if a in w.data.suits[i]], "lloji")  # noqa: E731
    general = asks & {"rural", "brendshme"}  # most policies for the common problems are for these too: only a place is kept
    for i in kept:  # on top of OWN: the last of the places give way, not another special problem
        mine = [r for r in own if r["nevoja"] in answers.get(i, []) and r["nevoja"] not in handled]
        if not fits(i) or clash(i) or not mine:
            raise ValueError(f"mbajtur.csv: {place}, {i}: does not suit this bashki or answers no problem of it")
        handled.update(r["nevoja"] for r in mine)
        chosen[i] = dict(politika=i, me=joins(i), arsyeja=mine[0]["lloji"], nevojat=mine, tjera=[x for x in able(mine[0]["nevoja"]) if x != i])
    take(special, OWN)
    for a in unmet(asks - general):
        serve(a)
    known = [i for i in w.policies if backing(info, place, i) and state[place, i] == "pa-shifer"]
    while (sum(c["arsyeja"] == "dokument" and not c["me"] for c in chosen.values()) < DOCUMENTED and places() + len(unmet(general)) < SIZE
           and (can := [i for i in known if back(i)])):
        i = min(can, key=lambda i: (-back(i), i))
        known.remove(i)
        add([i], "dokument")
    for r in in_turn(shared):
        if places() + len(unmet(general)) >= SIZE:
            break
        solve(r)
    for a in unmet(general):
        serve(a)
    take(shared, SIZE)
    take(special, SIZE)
    # A kind of city none of whose policies suits this place (size, conditions, no such need) is left without one.
    if still := [a for a in unmet(asks) if any(fits(i) and not clash(i) for i in w.policies if a in w.data.suits[i])]:
        raise ValueError(f"{place}: nothing in the programme for {', '.join(still)}")
    for a in unmet(asks):
        print(f"  {place}: no policy for its kind ({a}) suits it")
    out = [dict(r, pse=why_not(r)) for r in own if r["nevoja"] not in handled]
    order = ["e-vecante", "lloji", "dokument", "e-perbashket"]
    leads = sorted((c for c in chosen.values() if not c["me"]), key=lambda c: order.index(c["arsyeja"]))
    return [c for lead in leads for c in (lead, *(x for x in chosen.values() if x["me"] == lead["politika"]))], out


def never(w, programmes: list[dict]) -> list[dict]:
    """The policies in no programme, each with the reason: most are a choice for people, or lack a figure, and that is as it should be."""
    used, core = {r["politika"] for r in programmes}, set(w.cfg["core"]["always"]) | set(w.cfg["core"]["if_cases"])
    beside, states = Counter(i for r in programmes for i in r["ose"].split(";") if i), defaultdict(Counter)
    answers = {i: {r["cfare"] for r in rs if r["roli"] == "nevoje"} for i, rs in w.of.items()}
    for r in w.results:
        states[r["politika"]][r["gjendja"]] += 1
    out = []
    for i in w.policies:
        if i in used:
            continue
        s = states[i]
        by_core = answers[i] and all(w.needs[n][0]["tema"] == "qeverisja" and any(n in answers[c] for c in core) for n in answers[i])
        why = "zgjedhje politike" if s["zgjedhje"] else "nevojën e mbulon bërthama" if by_core else "parim planifikimi, vetëm si alternativë" if i in BROAD \
            else "një politikë tjetër i përgjigjet më parë së njëjtës nevojë" if s["fort"] or s["pjeserisht"] else "mungojnë të dhënat"
        out.append(dict(politika=i, titulli=w.policies[i]["titulli"], arsyeja=why, fort=s["fort"], alternative=beside[i]))
    return sorted(out, key=lambda r: (r["arsyeja"], r["politika"]))


def adapt(w, info: dict, gaps: dict, place: str, item: dict) -> dict:
    """Step 4: the same policy, as it would be done here."""
    i, unit = item["politika"], lambda x: "%" if x["njesia"].startswith("%") else f" {x['njesia']}" if x["njesia"] else ""
    where, units = "", []
    if service := WHERE.get(i):
        # Green pockets and shade are for streets of a town, village groups for villages.
        only = {"gjelberim": ("qytet", "ndermjetem"), "kopshte": ("rural",) if i == "grupe-parashkollore" else None}.get(service)
        units = [(n, name) for n, name, klass in gaps.get((place, service), []) if n >= 100 and (not only or klass in only)][:UNITS]
        where = "; ".join(f"{name} (rreth {num(round(n, -2))} banorë pa shërbim afër)" for n, name in units)
    goals, targets = [], {}
    for r in (r for p in item["nevojat"] for r in w.needs[p["nevoja"]] if r["treguesi"]):
        ind, known = r["treguesi"], w.values.get(r["treguesi"], {})
        if place not in known or not ind.startswith(MOVES) or ind in FIXED or (i, ind) in OTHER_WAY or w.indicators[ind]["njesia"].startswith("1 po"):
            continue
        x, start = known[place], float(r["nga"]) if r["nga"][0] != "p" else statistics.quantiles(known.values(), n=100, method="inclusive")[int(r["nga"][1:]) - 1]
        if rules.degree(x, r, known) > 0:
            goal = max(x + (start - x) / 2, LEAST.get(ind, 0)) if start > x else x + (start - x) / 2
            targets[ind] = round(goal, 2)
            goals.append(f"{w.indicators[ind]['emri']}: {num(x)} → {num(goal)}{unit(w.indicators[ind])}")
    how, unusual = [], []
    for r in w.of[i]:
        known = w.values.get(r["cfare"], {})
        if r["roli"] == "sqaron" and place in known and len(known) > rules.SHOWN:
            at, ind = below(known[place], [v for p, v in known.items() if p != place and p in w.data.places]), w.indicators[r["cfare"]]
            if at >= UNUSUAL or at <= 1 - UNUSUAL:
                unusual.append(dict(indicator=r["cfare"], value=round(known[place], 2), high=at >= UNUSUAL, say=r["pse"]))
                how.append(f"{ind['emri']}: {num(known[place])}{unit(ind)}, ndër më {'të lartat' if at >= UNUSUAL else 'të ulëtat'}: {r['pse'][0].lower() + r['pse'][1:]}")
    proof = item["nevojat"][0]["prova"] if item["nevojat"] else "dokument" if backing(info, place, i) else "vend" if backing(info, "", i) else ""
    maps = proof == "nje-burim" and all(set(w.measured[p["nevoja"], place]["sources"]) == {"osm"} for p in item["nevojat"])
    needs = []
    for p in item["nevojat"]:
        others = [d for o in w.data.places if o != place and (d := w.measured[p["nevoja"], o]["degree"]) is not None]
        needs.append(dict(name=p["emri"], proof=p["prova"], worse=sum(d < p["shkalla"] for d in others), strong=sum(d >= rules.STRONG for d in others), of=len(others),
                          figures=[dict(indicator=t, value=round(w.values[t][place], 2), **({"target": targets[t]} if t in targets else {}))
                                   for r in w.needs[p["nevoja"]] if (t := r["treguesi"]) and place in w.values.get(t, {})]))
    refs = info["refs"]
    site = dict(id=i, **({"with": item["me"]} if item["me"] else {}), why=item["arsyeja"], proof=proof, check="harta" if maps else "banoret" if proof in ("", "vend") else "", needs=needs,
                where=[dict(name=name, people=round(n, -2)) for n, name in units], how=unusual, evidence=refs["evidence", place, i], backing=backing(info, place, i),
                calls=refs["calls", place, i], done=list(dict.fromkeys(info["done"][place, i])), instead=item["tjera"][:3])
    return dict(site=site, place=place, politika=i, titulli=w.policies[i]["titulli"], me=item["me"], arsyeja=item["arsyeja"],
                problemi="; ".join(f"{p['emri']} ({p['shkalla']:.2f}, më keq se {100 * p['me_keq_se']:.0f}% e bashkive)" for p in item["nevojat"]),
                ku=where, synimi="; ".join(goals), si="; ".join(how), deshmi="; ".join(info["evidence"][place, i]),
                parate="; ".join(t for _, t in sorted(info["calls"][place, i], reverse=True)), perpara="; ".join(dict.fromkeys(info["done"][place, i])),
                prova=proof, verifiko="harta mund të jetë e paplotë: kontrollo në vend" if maps else "pyet banorët" if proof in ("", "vend") else "",
                kosto=w.policies[i]["kosto"], ose=";".join(item["tjera"][:3]))


def beside(w, need: str, place: str) -> dict:
    """The need next to the other places with figures: worse than how many, special or not (as in `problems`), and strong in how many."""
    others = [d for o in w.data.places if o != place and (d := w.measured[need, o]["degree"]) is not None]
    d = w.measured[need, place]["degree"]
    return dict(worse=sum(o < d for o in others), special=below(d, others) >= DISTINCT, strong=sum(d >= rules.STRONG for d in others), of=len(others))


def scores(w, info: dict, site: dict) -> dict[str, list[dict]]:
    """All policies in every place, with the four parts of their score and what each rests on, the highest first.

    profile     PART when made for one of the city's kinds, ANY_KIND when for no kind in particular, 0 when mostly (`tjeter`) or only (`jo`) for
                others, or for another size
    indicators  how strong the need is, held back by the policy's conditions (rules.py); ON_MAP of it when only
                OpenStreetMap shows it, and LESS of it for the needs named there; none when no figure does
    problems    PER_CASE for each documented case tied to the policy
    reports     the points of the reports on this city, and NATIONAL of those on the whole country

    `state` (what rules.py says of it here), `holds` (its conditions do) and `degrees` (of every need it answers) give no points: /politikat/test/ answers from them.
    """
    studies = {e["id"] for k, es in info["refs"].items() if k[0] == "evidence" for e in es if e["kind"] == "studim"}

    def reports(place: str, i: str) -> Counter:
        """How many institutions of each type (burimet.csv) back it, by what their reports do: "klsh:kerkon", or "klsh:kerkon+mbeshtet"."""
        own = {by: {si for r, si in does if r in studies} for by, does in sorted(info["does"].get((place, i), {}).items())}
        return Counter(f"{info['types'][by]}:{'+'.join(sorted(sis))}" for by, sis in own.items() if sis)

    def points(backs: Counter) -> int:
        """An institution counts once, by the most it does."""
        return sum(n * max(info["points"][kind][b] for b in does.split("+")) for (kind, does), n in ((k.split(":"), n) for k, n in backs.items()))

    out, state = {}, {(r["place"], r["politika"]): r["gjendja"] for r in w.results}
    for p in w.data.places:
        kinds = {*w.data.kinds[p], *(["rural"] if w.data.size[p] == "rural" else [])}
        core = {c["id"]: c["cases"] for c in site[p]["core"]}
        chosen = {c["id"] for c in site[p]["policies"]}
        rows = []
        for i, policy in w.policies.items():
            only = [set(r["cfare"].split(";")) for r in w.of[i] if r["roli"] == "lloji"]
            did = w.data.done.get((p, i))
            fit = "kryer" if did else "madhesia" if w.data.size[p] not in profiles._split(policy["madhesia"]) else "popullsia" if rules.small(policy, p, w.data) \
                else "jo" if any(not o & kinds for o in only) \
                else "po" if only or w.data.profile[i] & kinds else "tjeter" if w.data.profile[i] else "kudo"
            meant = set().union(*only, w.data.profile[i])
            known_needs = [(m["degree"], r["cfare"], on_map(m)) for r in w.of[i] if r["roli"] == "nevoje" and (m := w.measured[r["cfare"], p])["degree"] is not None]
            holds = condition(w, i, p)
            # the strongest need an institution measures and the strongest only the map shows: the visitor may weigh the map otherwise
            needs = [dict(need=need, name=w.needs[need][0]["emri"], proof=w.measured[need, p]["proof"], strength=round(PART * degree), **beside(w, need, p), osm=osm, less=need in LESS, points=round(PART * degree * holds * LESS.get(need, 1), 4),
                          figures=[dict(indicator=t, value=round(w.values[t][p], 2)) for r in w.needs[need] if (t := r["treguesi"]) and p in w.values.get(t, {})])
                     for osm in (False, True) for degree, need, _ in [max((n for n in known_needs if n[2] == osm), default=(None, "", osm))] if need]
            worth = max((n["points"] * (ON_MAP if n["osm"] else 1) for n in needs), default=None)
            limits = [dict(indicator=r["cfare"], value=round(known[p], 2)) for r in w.of[i]
                      if r["roli"] == "kusht" and p in (known := w.values.get(r["cfare"], {})) and rules.degree(known[p], r, known) < 1]
            evidence = info["refs"].get(("evidence", p, i), [])
            cases = list(dict.fromkeys([e["id"] for e in evidence if e["kind"] == "dosje"] + core.get(i, [])))
            by_type = {"here": reports(p, i), "country": reports("", i)}
            here, country = map(points, by_type.values())
            parts = dict(profile={"po": PART, "kudo": ANY_KIND}.get(fit, 0), indicators=None if worth is None else math.floor(worth + 0.5),
                         problems=min(PART, PER_CASE * len(cases)), reports=min(PART, math.floor(here + NATIONAL * country + 0.5)))
            rows.append(dict(id=i, place="berthame" if i in core else "program" if i in chosen else "", total=sum(n or 0 for n in parts.values()), parts=parts, fit=fit, **({"done": {"say": did["pse"], "href": did["burimi"]}} if did else {}), kinds=sorted(meant & kinds if fit == "po" else meant),
                             choice=any(r["roli"] == "zgjedhje" for r in w.of[i]), state=state[p, i], holds=holds >= HOLDS,
                             degrees={r["cfare"]: None if (d := w.measured[r["cfare"], p]["degree"]) is None else round(d, 6) for r in w.of[i] if r["roli"] == "nevoje"},
                             needs=needs,
                             limits=limits, cases=cases, evidence=[e for e in evidence if e["kind"] == "studim"], here=here, country=country, by_type=by_type))
        out[p] = sorted(rows, key=lambda r: (-r["total"], w.policies[r["id"]]["titulli"]))
    return out


def score_tables(w, points: dict) -> dict[str, list[dict]]:
    """The scores as three plain tables: what depends on the policy here, on the place alone, and on the report alone."""
    yes = lambda x: "po" if x else ""  # noqa: E731
    cell = lambda pairs: ";".join(f"{k}={v}" for k, v in pairs)  # noqa: E731
    shown = lambda figures: cell((f["indicator"], f["value"]) for f in figures)  # noqa: E731
    rows, needs, evidence = [], [], {}
    for p, all_here in points.items():
        for s in all_here:
            measured, mapped = (next((n for n in s["needs"] if n["osm"] == osm), {}) for osm in (False, True))
            rows.append(dict(place=p, policy=s["id"], slot=s["place"], total=s["total"], **{k: "" if v is None else v for k, v in s["parts"].items()},
                             fit=s["fit"], kinds=";".join(s["kinds"]), state=s["state"], choice=yes(s["choice"]), holds=yes(s["holds"]), limits=shown(s["limits"]),
                             needs=";".join(s["degrees"]), measured_need=measured.get("need", ""), measured_points=measured.get("points", ""),
                             mapped_need=mapped.get("need", ""), mapped_points=mapped.get("points", ""), cases=";".join(s["cases"]),
                             here=s["here"], here_by=cell(s["by_type"]["here"].items()), country=s["country"], country_by=cell(s["by_type"]["country"].items())))
            for e in s["evidence"]:
                evidence.setdefault((s["id"], "" if e["national"] else p, e["id"], e["how"], e["say"]), e["points"])
        for need, shows in w.needs.items():
            m = w.measured[need, p]
            known = m["degree"] is not None
            by = beside(w, need, p) if known else dict(worse="", special="", strong="", of="")
            needs.append(dict(place=p, need=need, name=shows[0]["emri"], degree=round(m["degree"], 6) if known else "", strength=round(PART * m["degree"]) if known else "",
                              proof=m["proof"], worse=by["worse"], special=yes(by["special"]), strong=by["strong"], of=by["of"], osm=yes(known and on_map(m)), less=yes(need in LESS),
                              figures=shown(dict(indicator=t, value=round(w.values[t][p], 2)) for r in shows if (t := r["treguesi"]) and p in w.values.get(t, {}))))
    return {"scores": rows, "needs": needs,
            "evidence": [dict(policy=i, place=p, study=study, how=how, points=n, say=say) for (i, p, study, how, say), n in evidence.items()]}


def build(root: Path, country: str, today: str):
    w = rules.work(root, country)
    info, gaps = read(root, w, today), without(w)
    own = problems(w, info)
    if odd := set(LESS) - set(w.needs):
        raise ValueError(f"adapt.py: no such need: {', '.join(sorted(odd))}")
    if odd := (set(WHERE) | BROAD | ONE_GROUP) - set(w.policies):
        raise ValueError(f"adapt.py: no such policy: {', '.join(sorted(odd))}")
    groups = Counter(r["grupi"] for r in w.policies.values() if r["grupi"])
    if odd := {g for g, n in groups.items() if n < 2}:
        raise ValueError(f"politikat.csv: a `grupi` with one policy: {', '.join(sorted(odd))}")
    if odd := {i for i, r in w.policies.items() if r["grupi"] and r["perjashton"] and w.policies[r["perjashton"]]["grupi"] == r["grupi"]}:
        raise ValueError(f"politikat.csv: in one `grupi` with the policy it contradicts: {', '.join(sorted(odd))}")
    state = {(r["place"], r["politika"]): r["gjendja"] for r in w.results}
    kept = defaultdict(list)
    for r in specs.read_csv(path) if (path := Path(w.spec.path) / "mbajtur.csv").exists() else []:
        if r["bashkia"] not in w.data.places or r["politika"] not in w.policies or not r["pse"]:
            raise ValueError(f"mbajtur.csv: {r['bashkia']}, {r['politika']}: unknown bashki or policy, or no reason")
        kept[r["bashkia"]].append(r["politika"])
    programmes, left, site = [], [], {}
    for p in w.data.places:
        core = w.cfg["core"]["always"] + (w.cfg["core"]["if_cases"] if info["cases"][p] or w.data.values[w.cfg["core"]["cases"]].get(p, 0) > 0 else [])
        blank = dict.fromkeys(("me", "problemi", "ku", "synimi", "si", "deshmi", "parate", "perpara", "prova", "verifiko", "ose"), "")
        points = []
        for i in core:  # audits are followed up; the rest is a matter of interests
            mine = [t for s, t in info["cases"][p] if i in w.cfg["core"]["if_cases"] and (s == "audit") == (i == "ndjekja-auditimit")]
            points.append(dict(id=i, evidence=info["refs"]["evidence", p, i], cases=[c for s, c in info["refs"]["cases", p]
                                                                                     if i in w.cfg["core"]["if_cases"] and (s == "audit") == (i == "ndjekja-auditimit")]))
            programmes.append({**blank, "place": p, "politika": i, "titulli": w.policies[i]["titulli"], "arsyeja": "berthame", "deshmi": "; ".join(info["evidence"][p, i]), "problemi": "; ".join(mine), "kosto": w.policies[i]["kosto"]})
        chosen, out = choose(w, info, state, own[p], p, kept[p])
        adapted = [adapt(w, info, gaps, p, c) for c in chosen]
        site[p] = dict(schemes=info["refs"]["schemes", p], core=points, policies=[r["site"] for r in adapted], left=[dict(name=r["emri"], why=r["pse"]) for r in out if r["lloji"] != "e-lehte"])
        programmes += adapted
        left += out
    columns = ["place", "politika", "titulli", "me", "arsyeja", "problemi", "ku", "synimi", "si", "deshmi", "parate", "perpara", "prova", "verifiko", "kosto", "ose"]
    flat = lambda r: {**{k: v for k, v in r.items() if k not in ("said", "pesha")}, "shkalla": f"{r['shkalla']:.2f}", "me_keq_se": f"{r['me_keq_se']:.2f}"}  # noqa: E731
    return w, site, scores(w, info, site), {"programmes": [{k: r[k] for k in columns} for r in programmes], "problems": [flat(r) for p in w.data.places for r in own[p]], "left-out": [flat(r) for r in left],
            "never": never(w, programmes)}


def alike(programmes: dict[str, set[str]]) -> float:
    """Mean share of policies two places have in common, over all pairs."""
    return statistics.mean(len(a & b) / len(a | b) for a, b in itertools.combinations(programmes.values(), 2))


def pilot(w, tables: dict, places: list[str]) -> str:
    rows, titles = tables["programmes"], {i: r["titulli"] for i, r in w.policies.items()}
    lines = ["# Piloti: politikat e përshtatura për çdo bashki", "",
             "Draft. Rregullat janë në krye të `scripts/local_elections/adapt.py`; pragjet i ka caktuar Plani27 dhe presin kontroll. Banorët nuk janë pyetur ende."]
    for p in places:
        mine = [r for r in rows if r["place"] == p]
        lines += ["", f"## {w.names[p]}", "", f"Lloji: {w.data.size[p]}{''.join(', ' + k for k in w.data.kinds[p])}. Banorë: {num(w.people[p])}.", "", "**Bërthama, njësoj kudo:** "
                  + "; ".join(r["titulli"] for r in mine if r["arsyeja"] == "berthame") + "."]
        for r in mine:
            if r["arsyeja"] == "berthame" and (r["problemi"] or r["deshmi"]):
                lines += ["", f"- {r['titulli']}. Këtu: {'; '.join(filter(None, (r['problemi'], r['deshmi'])))}."]
        for n, r in enumerate((r for r in mine if r["arsyeja"] != "berthame"), 1):
            lines += ["", f"### {n}. {r['titulli']}", "", f"*{KIND[r['arsyeja']]}{' · bashkë me: ' + titles[r['me']] if r['me'] else ''} · prova: {PROOF[r['prova']]}{' · kosto ' + r['kosto'] + ' nga 3' if r['kosto'] else ''}*", ""]
            for label, key in (("Problemi", "problemi"), ("Ku fillon", "ku"), ("Synimi", "synimi"), ("Çfarë e ndryshon këtu", "si"), ("Dëshmi", "deshmi"),
                               ("Para të hapura", "parate"), ("Financuar më parë", "perpara"), ("Për t’u verifikuar", "verifiko")):
                if r[key]:
                    lines.append(f"- **{label}:** {r[key]}")
            if r["ose"]:
                lines.append("- **Ose:** " + "; ".join(titles[i] for i in r["ose"].split(";")))
        lines += ["", "**Mbeti jashtë:**", ""] + [f"- {r['emri']} ({r['shkalla']}): {r['pse']}" for r in tables["left-out"] if r["place"] == p and r["lloji"] != "e-lehte"]
    return "\n".join(lines) + "\n"


FELT = 10  # %: a smaller share is no headline
LEGAL = 2000  # residents for one firefighter: the most the law allows (152/2015: one for 1.500–2.000)
HEADLINES, SHEET = 3, 10  # problems with their policy on a material; policies on the programme sheet


def materials(w, site: dict, points: dict) -> dict:
    """What the campaign materials say of each city: up to HEADLINES problems, each with the policy that answers it, and SHEET policies.

    A problem gets in only if phrases.csv has a sentence for one of its figures. The table leaves out what is no problem in itself
    (how many are old or have a car), figures of the whole region, and those a passer-by would not understand. First what two sources
    confirm; then what one shows; last what rests on the map alone, where a missing service may be missing only from the map. Within
    each, what is worse here than in most other cities. Sources that disagree say nothing on a poster, nor does a share under FELT, or a
    figure compared with the other cities (`{mesi}`) that is no worse than in half of them.

    `problems` has the same kind of sentence for every policy that has one there, chosen or not, for the menu Politikat of the editor.

    `si` says how the figure is read: `sa` as it is, `mungon` what is missing to 100%, `renie` a fall, `per-1500` how many residents one
    of them serves, when the source counts them for 1.500.
    """
    phrases = {r["treguesi"]: r for r in specs.read_csv(Path(w.spec.path) / "phrases.csv")}
    if odd := {i for i, r in phrases.items() if i not in w.values or r["si"] not in ("sa", "mungon", "renie", "per-1500")}:
        raise ValueError(f"phrases.csv: unknown indicator or `si`: {', '.join(sorted(odd))}")

    def said(indicator: str, value: float) -> dict | None:
        """The figure as the first word of its sentence, or none when it is no problem to print."""
        r = phrases[indicator]
        text, middle = r["teksti"], statistics.median(w.values[indicator].values())
        if "{mesi}" in text:  # "over 30", "under 14": rounded so that it still holds for half of them
            over = "mbi {mesi}" in text
            if value >= middle if over else value <= middle:
                return None
            text = text.replace("{mesi}", str(math.floor(middle) if over else math.ceil(middle)))
        if r["si"] == "per-1500":
            residents = round(1500 / value / 100) * 100
            shown = f"{residents:,}".replace(",", ".") if residents > LEGAL else ""
        elif r["si"] == "sa" and not text.startswith("e "):
            shown = (f"{value:.1f}" if value < 30 else f"{value:.0f}").removesuffix(".0").replace(".", ",")
        else:
            x = {"sa": value, "mungon": 100 - value, "renie": -value}[r["si"]]
            shown = f"{int(x + 0.5)}%" if x >= FELT else ""
        return {"value": shown, "text": text, "source": r["burimi"]} if shown else None

    def short(body: str) -> str:
        """The first statement of a policy's description."""
        line = body.removeprefix("Kudo: ").split(". ")[0].split("; ")[0].rstrip(".")
        return f"{line[0].upper()}{line[1:]}."

    def sentences(needs: list[dict]) -> list[tuple]:
        return [(n, f, line) for n in needs if n["proof"] != "kunder" for f in n["figures"]
                if f["indicator"] in phrases and (line := said(f["indicator"], f["value"]))]

    out = {}
    for place, c in site.items():
        problems = {s["id"]: lines[0][2] for s in points[place] if (lines := sentences([n for n in s["needs"] if n["strength"] > 0]))}
        found = []
        for p in c["policies"]:
            lines = sentences(p["needs"])
            if lines:
                n, f, line = lines[0]
                problems[p["id"]] = line
                on_map = line["source"] == "OpenStreetMap"
                found.append(((on_map, n["proof"] != "konfirmuar", -n["worse"] / max(n["of"], 1)), p["id"], {**line, "indicator": f["indicator"]}))
        # two that share a place in the programme share a line of the sheet too: the first to come has it and names the other
        home = {p["id"]: p.get("with", p["id"]) for p in c["policies"]}
        best = {}  # one headline for each place
        for x in sorted(found, key=lambda x: x[0]):
            best.setdefault(home[x[1]], x)
        found = list(best.values())[:HEADLINES]
        paired = [i for _, i, _ in found]
        ids, beside = list(paired), defaultdict(list)
        for i in (p["id"] for p in c["policies"] if p["id"] not in paired):
            if first := next((x for x in ids if home[x] == home[i]), None):
                beside[first].append(i)
            else:
                ids.append(i)
        ids = ids[:SHEET]
        out[place] = {
            "lacks": [{**x, "policy": i} for _, i, x in found],  # the ids and the source of each are for src/pages/[city]/profili.xlsx.ts
            "proposals": [w.policies[i]["titulli"] for i in paired],
            "policies": [{"id": i, "title": w.policies[i]["titulli"], "body": short(w.policies[i]["pershkrimi"]),
                          **({"with": [w.policies[x]["titulli"] for x in beside[i]]} if beside[i] else {})} for i in ids],
            "sources": list(dict.fromkeys(x["source"] for *_, x in found)),
            "problems": problems,
        }
    return out


def write(root: Path, country: str, today: str) -> None:
    """data/generated/adapt/ for the site, and drafts to check in scripts/artifacts/. Calls with a deadline before `today` are closed."""
    w, site, points, tables = build(root, country, today)
    page = root / "data/generated/adapt/programmes.json"  # what the page of each city shows
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(json.dumps(site, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    page.with_name("materials.json").write_text(json.dumps(materials(w, site, points), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    profiles.save(score_tables(w, points), page.parent)
    profiles.save({"programmes": [dict(place=p, order=n, policy=i, kind=kind, **{"with": other}) for p, c in site.items() for n, (i, kind, other) in enumerate(
        [*((x["id"], "berthame", "") for x in c["core"]), *((x["id"], "politike", x.get("with", "")) for x in c["policies"])], 1)]}, page.parent)
    out = profiles.save(tables, root / "scripts/artifacts" / country / "adapt")
    (out / "pilot.md").write_text(pilot(w, tables, rules.PILOT), encoding="utf-8")
    print(f"Wrote {out}: " + ", ".join(f"{k}.csv ({len(v)})" for k, v in tables.items()))
    sets = defaultdict(set)
    for r in tables["programmes"]:
        if r["arsyeja"] != "berthame":
            sets[r["place"]].add(r["politika"])
    print(f"{len(set().union(*sets.values()))} policies used; two programmes share {100 * alike(sets):.0f}% of theirs on average, core aside")
