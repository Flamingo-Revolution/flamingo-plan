"""The policies of each city, adapted to it: city → its problems → one policy for each → where, how much, how, with what money.

rules.py says how far a place is from the target of each need. Here a programme is put together in five steps:

    1. PROBLEMS   the needs seen in the city (needs.csv), the furthest from the target first: `e-vecante` from rules.STRONG on, `e-lehte` below
    2. SCORE      every policy gets four parts of 0 to PART points (the profile to PROFILE): the profile, the indicators, the documented problems and the reports
                  (scoring.py). The votes it speaks to are beside them and count only for a visitor who asks (maintainer, 30 December 2026)
    3. PROGRAMME  the core (clean government, the same everywhere), then SIZE places for the policies with most points (maintainer, 29 December 2026),
                  with three limits: one policy for each problem, none for what the core answers; never two that contradict each other; and the last
                  places are kept for what the kind of city must have (profiles.toml, [profiles]) when nothing chosen gives it yet. One much like
                  a chosen one (same `grupi` in politikat.csv) shares its place, one for each place: one entry with two parts (`with`).
                  A planning principle (BROAD) is never chosen: it builds nothing itself. Cost plays no part: the estimates are too rough
                  (maintainer, 28 December 2026)
    4. ADAPTED    each policy gets: `ku`, the units with most residents without the service; `synimi`, the target
                  of the need; `si`, the figures that are unusual here among those that say how (`sqaron` in rules.csv); `parate`, the
                  open calls; `perpara`, what was already financed here on the same subject; `prova`, how sure the need is
    5. LEFT OUT   every problem that got no place, with the reason, and the policies that only residents can confirm

REPORTS (evidence.csv: studies, plans, audits, cases) either ask for a policy (`kerkon`: they propose it or put it among their
priorities) or support it (`mbeshtet`: they find the problem it answers, or tried it). Each institution gives the points of its type
(burimet.csv: one number when it supports, a higher one when it asks), once however many reports it wrote. The sum says how far reports back a policy in a city.
Reports on the whole country (no city in the row) are worth scoring.NATIONAL of one on the city. A report never brings in a policy that the figures rule out.

No political direction is used. A case under investigation is not a verdict, and is written so. What a case says about a service (water, floods,
schools) counts once evidence.csv ties it to a policy, by hand.

    npm run analysis

The visitor may weigh the parts of the score, the map and the political sides otherwise (/cilesimet/, src/scoring.ts); the totals here are with the standard weights.
`order` is the order of the steps: the places of the programme (1.1 shares place 1), then what the same steps would take next if there were
more places, then the rest by points; empty for the core and for what the rules exclude. `serves` is what the policy gives of the things the kind of city must have. With weights of the visitor's own, the
site starts from this order and moves a policy by the points it gains or loses.

data/generated/adapt/programmes.csv is the programme of every city as a plain table: place, order, policy, kind (`berthame`: the core,
`politike`), with (the policy of its group whose place it shares).
scores.csv has every policy in every city, with its four parts and the points of its votes, which are not in `total`; needs.csv how strong each need is in each city, beside the others;
evidence.csv the reports behind a policy (no place: the whole country). In a cell, `;` separates and `=` gives the value.
data/generated/adapt/programmes.json and these tables are what the page of each city shows (/<city>/, src/data/politikat/pershtatja.ts). To check the draft,
scripts/artifacts/<country>/adapt/ gets programmes.csv, problems.csv, left-out.csv, never.csv (the policies in no city's
programme, with the reason) and pilot.md, which are not published.
data/generated/adapt/materials.json is what the campaign materials print (materials.py).
"""
from __future__ import annotations

import itertools
import json
import statistics
from collections import Counter, defaultdict
from pathlib import Path

from . import households, materials, profiles, rules, scoring, spec as specs

SIZE = 10  # places of the programme, the core aside
UNUSUAL = 0.80  # a figure higher, or lower, than in this share of the others changes how a policy is done
BROAD = {"periferia-e-para", "qyteti-15-minuta"}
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
KIND = {"e-vecante": "Larg synimit", "e-perbashket": "Sipas pikëve", "lloji": "Për llojin e qytetit",
        "dokument": "E dokumentuar për këtë bashki"}
BACKS = ("mbeshtet", "kerkon")  # what a report does for a policy: the columns of burimet.csv with its points
CASE = "rast"  # the type of a case that no institution reported
PROOF = {**rules.PROOF, "dokument": "studim ose rast i dokumentuar, pa shifër", "vend": "raport për gjithë vendin, pa shifër për bashkinë", "": "pa shifër"}
num = rules.number


def _number(x: str) -> float:
    """A whole number stays whole: 2, 1.5."""
    n = float(x)
    return int(n) if n.is_integer() else n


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
    points = {i: {b: _number(t[b]) for b in BACKS} for t in types for i in profiles._split(t["institucionet"])}
    case = next({b: _number(t[b]) for b in BACKS} for t in types if t["lloji"] == CASE)
    if odd := {i for r in studies for i in profiles._split(r["institucioni"])} - set(points):
        raise ValueError(f"burimet.csv: no type for {', '.join(sorted(odd))}")
    votes = defaultdict(lambda: defaultdict(dict))  # (place or "" for the whole country, policy) → institution → its reports → points
    does = defaultdict(lambda: defaultdict(set))  # the same → institution → (report, what it does), for scoring.scores()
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
    return dict(done=done, calls=calls, evidence=evidence, cases=cases, refs=refs, households=households.read(root, w), votes=dict(votes), does=dict(does), types={i: t["lloji"] for t in types for i in profiles._split(t["institucionet"])},
                points={t["lloji"]: {b: _number(t[b]) for b in BACKS} for t in types})


def backing(info: dict, place: str, policy: str) -> float:
    """The points reports give the policy here; for the place "", those on the whole country."""
    return sum(max(own.values(), default=0) for own in info["votes"].get((place, policy), {}).values())


def first(r: dict) -> tuple:
    """The order of the problems of a place: how far from the target, then how sure."""
    return -r["pesha"], ["konfirmuar", "nje-burim", "kunder"].index(r["prova"]), -r["raportet"], r["nevoja"]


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
    """Every need of every place that is not absent, the furthest from the target first."""
    out, by = {}, defaultdict(list)
    for r in (r for rs in w.of.values() for r in rs if r["roli"] == "nevoje"):
        by[r["cfare"]].append(r["politika"])
    for p in w.data.places:
        rows = []
        for n in w.needs:
            m = w.measured[n, p]
            if m["degree"] is None or m["degree"] < rules.NONE:
                continue
            worse, _ = scoring.standing(w, n, p)
            kind = "e-vecante" if m["degree"] >= rules.STRONG else "e-lehte"
            here, country = (max((backing(info, q, i) for i in by[n]), default=0) for q in (p, ""))
            rows.append(dict(place=p, nevoja=n, emri=w.needs[n][0]["emri"], lloji=kind, shkalla=m["degree"], pesha=m["degree"] * scoring.LESS.get(n, 1) * (scoring.ON_MAP if scoring.on_map(m) else 1), me_keq_se=worse, prova=m["proof"], raportet=here, vendi=country, said=m["said"]))
        out[p] = sorted(rows, key=first)
    return out


def choose(w, points: list[dict], own: list[dict], place: str, after: bool = True) -> tuple[list[dict], list[dict], dict[str, float]]:
    """Steps 2 and 3: the programme of one place, the problems left out, and the policies in order, as `order` in scores.csv.
    `points`: every policy with its score here (scoring.totals()); without `after`, nothing is put in order after the programme."""
    core = set(w.cfg["core"]["always"]) | set(w.cfg["core"]["if_cases"])
    answers = {i: [r["cfare"] for r in rs if r["roli"] == "nevoje"] for i, rs in w.of.items()}
    row, problem = {r["id"]: r for r in points}, {r["nevoja"]: r for r in own}
    able = [i for i, r in row.items() if i not in core and i not in BROAD and r["state"] not in ("jo", "zgjedhje") and r["holds"]]
    exact = lambda r: sum((r["exact"], *(n or 0 for k, n in r["parts"].items() if k not in ("indicators", "reports"))))  # noqa: E731
    ranked = sorted(able, key=lambda i: (-row[i]["total"], -exact(row[i]), i))
    chosen: dict[str, dict] = {}
    handled: set[str] = set()

    # the problem each answers first: the one with most points, or without a figure the first one it is for
    lead = {i: max(row[i]["needs"], key=scoring.worth)["need"] if row[i]["needs"] else next(iter(answers[i]), "") for i in able}
    group = {i: w.policies[i]["grupi"] for i in able}
    against = {i: {w.policies[i]["perjashton"], *(c for c in able if w.policies[c]["perjashton"] == i)} - {""} for i in able}
    core_needs = {n for n in w.needs if w.needs[n][0]["tema"] == "qeverisja" and any(n in answers[i] for i in core)}

    def leader(i: str) -> str:
        """The policy of the same group that holds a place already, if any: the first two share it."""
        return next((c for c in chosen if group[i] and group[c] == group[i] and not chosen[c]["me"]), "")

    def full(c: str) -> bool:
        return any(x["me"] == c for x in chosen.values())

    def clash(i: str) -> bool:
        return not against[i].isdisjoint(chosen)

    def free(i: str) -> bool:
        """Nothing chosen contradicts it, and its problem has no answer yet; one that shares a place may answer the same problem."""
        n = lead[i]
        return i not in chosen and not clash(i) and (not full(c) if (c := leader(i)) else not n or n not in handled and n not in core_needs)

    def why(i: str, for_kind: bool) -> str:
        n = problem.get(lead[i])
        if n and n["shkalla"] >= rules.STRONG:
            return "e-vecante"
        if for_kind or row[i]["fit"] == "po":
            return "lloji"
        return "e-perbashket" if n else "dokument" if row[i]["here"] or row[i]["cases"] else "e-perbashket"

    def put(i: str, for_kind: bool = False) -> None:
        n = lead[i]
        needs = sorted((problem[a] for a in answers[i] if a in problem), key=lambda r: (r["nevoja"] != n, -r["shkalla"]))
        chosen[i] = dict(politika=i, me=leader(i), arsyeja=why(i, for_kind), nevojat=needs, tjera=[x for x in ranked if x != i and n and n in answers[x]][:3])
        handled.update({n} - {""})

    places = lambda: sum(not c["me"] for c in chosen.values())  # noqa: E731
    serves = lambda i: w.data.suits[i] & w.data.asks[place]  # noqa: E731
    unmet = lambda: {a for a in w.data.asks[place] if not any(a in w.data.suits[c] for c in chosen) and any(a in w.data.suits[i] and i not in chosen and not clash(i) and not leader(i) for i in ranked)}  # noqa: E731
    left = ranked
    while places() < SIZE:
        left = [i for i in left if free(i)]  # what is not free now never is again
        now = left
        if keep := (needed := unmet()) and SIZE - places() <= len(needed):  # the last places are for what the kind of city must have, even for a problem with an answer
            now = [i for i in ranked if serves(i) & needed and i not in chosen and not clash(i) and not leader(i)]
        if not now:
            break
        put(now[0], bool(keep))
    for i in ranked:  # the second of a group comes in beside the first when it stands as high as the last place
        if leader(i) and free(i) and row[i]["total"] >= min(row[c]["total"] for c in chosen if not chosen[c]["me"]):
            put(i)
    for a in sorted(a for a in w.data.asks[place] if not any(a in w.data.suits[c] for c in chosen)):
        print(f"  {place}: no policy for its kind ({a}) suits it")
    answered = {a for i in chosen for a in answers[i]}

    def why_not(r: dict) -> str:
        n = r["nevoja"]
        if n in core_needs:
            return "e mbulon bërthama"
        if not any(n in a for a in answers.values()):
            return "nuk kemi politikë për të"
        can = [i for i in ranked if n in answers[i]]
        return "asnjë politikë jona nuk i shkon kësaj bashkie" if not can else "përjashtohet me një politikë tjetër të programit" if all(map(clash, can)) \
            else "nevojë e lehtë" if r["lloji"] == "e-lehte" else "nuk pati vend në program"

    out = [dict(r, pse=why_not(r)) for r in own if r["nevoja"] not in answered]
    leads = [c for c in chosen.values() if not c["me"]]
    programme = [dict(c) for one in leads for c in (one, *(x for x in chosen.values() if x["me"] == one["politika"]))]
    # the places, those who share one, then what would come next by the same rules, then the rest
    order: dict[str, float] = {}
    for n, one in enumerate(leads, 1):
        order[one["politika"]] = n
        for m, x in enumerate((x for x in chosen.values() if x["me"] == one["politika"]), 1):
            order[x["politika"]] = round(n + 0.1 * m, 1)
    n = len(leads)
    while after and (left := [i for i in left if free(i) and not leader(i)]):
        put(left[0])
        n += 1
        order[left[0]] = n
    return programme, out, order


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
            goal = max(start, LEAST.get(ind, 0)) if start > x else start
            targets[ind] = round(goal, 2)
            goals.append(f"{w.indicators[ind]['emri']}: {num(x)} → {num(goal)}{unit(w.indicators[ind])}")
    how, unusual = [], []
    for r in w.of[i]:
        known = w.values.get(r["cfare"], {})
        if r["roli"] == "sqaron" and place in known and len(known) > rules.SHOWN:
            at, ind = scoring.below(known[place], [v for p, v in known.items() if p != place and p in w.data.places]), w.indicators[r["cfare"]]
            if at >= UNUSUAL or at <= 1 - UNUSUAL:
                unusual.append(dict(indicator=r["cfare"], value=round(known[place], 2), high=at >= UNUSUAL, say=r["pse"]))
                how.append(f"{ind['emri']}: {num(known[place])}{unit(ind)}, ndër më {'të lartat' if at >= UNUSUAL else 'të ulëtat'}: {r['pse'][0].lower() + r['pse'][1:]}")
    proof = item["nevojat"][0]["prova"] if item["nevojat"] else "dokument" if backing(info, place, i) else "vend" if backing(info, "", i) else ""
    maps = proof == "nje-burim" and all(set(w.measured[p["nevoja"], place]["sources"]) == {"osm"} for p in item["nevojat"])
    needs = []
    for p in item["nevojat"]:
        others = [d for o in w.data.places if o != place and (d := w.measured[p["nevoja"], o]["degree"]) is not None]
        needs.append(dict(name=p["emri"], proof=p["prova"], worse=scoring.standing(w, p["nevoja"], place)[1], strong=sum(d >= rules.STRONG for d in others), of=len(others),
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


def build(root: Path, country: str, today: str):
    w = rules.work(root, country)
    info, gaps = read(root, w, today), without(w)
    own = problems(w, info)
    if odd := set(scoring.LESS) - set(w.needs):
        raise ValueError(f"scoring.py: no such need: {', '.join(sorted(odd))}")
    if odd := (set(WHERE) | BROAD) - set(w.policies):
        raise ValueError(f"adapt.py: no such policy: {', '.join(sorted(odd))}")
    groups = Counter(r["grupi"] for r in w.policies.values() if r["grupi"])
    if odd := {g for g, n in groups.items() if n < 2}:
        raise ValueError(f"politikat.csv: a `grupi` with one policy: {', '.join(sorted(odd))}")
    if odd := {i for i, r in w.policies.items() if r["grupi"] and r["perjashton"] and w.policies[r["perjashton"]]["grupi"] == r["grupi"]}:
        raise ValueError(f"politikat.csv: in one `grupi` with the policy it contradicts: {', '.join(sorted(odd))}")
    state = {(r["place"], r["politika"]): r["gjendja"] for r in w.results}
    programmes, left, site, order = [], [], {}, {}
    before = scoring.totals(w, info)
    for p in w.data.places:
        core = w.cfg["core"]["always"] + (w.cfg["core"]["if_cases"] if info["cases"][p] or w.data.values[w.cfg["core"]["cases"]].get(p, 0) > 0 else [])
        blank = dict.fromkeys(("me", "problemi", "ku", "synimi", "si", "deshmi", "parate", "perpara", "prova", "verifiko", "ose"), "")
        points = []
        for i in core:  # audits are followed up; the rest is a matter of interests
            mine = scoring.core_cases(w, i, info["cases"][p])
            points.append(dict(id=i, evidence=info["refs"]["evidence", p, i], cases=scoring.core_cases(w, i, info["refs"]["cases", p])))
            programmes.append({**blank, "place": p, "politika": i, "titulli": w.policies[i]["titulli"], "arsyeja": "berthame", "deshmi": "; ".join(info["evidence"][p, i]), "problemi": "; ".join(mine), "kosto": w.policies[i]["kosto"]})
        chosen, out, order[p] = choose(w, before[p], own[p], p)
        adapted = [adapt(w, info, gaps, p, c) for c in chosen]
        site[p] = dict(schemes=info["refs"]["schemes", p], core=points, policies=[r["site"] for r in adapted], left=[dict(name=r["emri"], why=r["pse"]) for r in out if r["lloji"] != "e-lehte"])
        programmes += adapted
        left += out
    columns = ["place", "politika", "titulli", "me", "arsyeja", "problemi", "ku", "synimi", "si", "deshmi", "parate", "perpara", "prova", "verifiko", "kosto", "ose"]
    flat = lambda r: {**{k: v for k, v in r.items() if k not in ("said", "pesha")}, "shkalla": f"{r['shkalla']:.2f}", "me_keq_se": f"{r['me_keq_se']:.2f}"}  # noqa: E731
    return w, site, scoring.scores(w, info, site, order), {"programmes": [{k: r[k] for k in columns} for r in programmes], "problems": [flat(r) for p in w.data.places for r in own[p]], "left-out": [flat(r) for r in left],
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


def write(root: Path, country: str, today: str) -> None:
    """data/generated/adapt/ for the site, and drafts to check in scripts/artifacts/. Calls with a deadline before `today` are closed."""
    w, site, points, tables = build(root, country, today)
    page = root / "data/generated/adapt/programmes.json"  # what the page of each city shows
    page.parent.mkdir(parents=True, exist_ok=True)
    specs.put(page, json.dumps(site, ensure_ascii=False, indent=1) + "\n")
    specs.put(page.with_name("materials.json"), json.dumps(materials.materials(w, site, points), ensure_ascii=False, indent=1) + "\n")
    profiles.save(scoring.score_tables(w, points), page.parent)
    known = households.read(root, w)
    profiles.save({"households": households.table(w, known), "groups": households.groups(w, known)}, page.parent)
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
