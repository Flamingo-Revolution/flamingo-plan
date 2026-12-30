"""Which policies apply to a municipality, and how much: data → need → policy.

    indicators.csv  every figure we have: theme, level, role, which way is better, source
    needs.csv       what may be missing in a place, and every figure that shows it, with its limits
    rules.csv       the need each policy answers, and what must hold for it to work
    (all three in countries/<id>/; the policies themselves are in data/politikat.csv)

A need is the distance to a target. A figure speaks from the target, where there is no need, to `plote`, where the need is full, straight between
them. `synimi` in needs.csv says which target:

    top10   the average of the TOP municipalities that do best (target(), below): what others already reach (maintainer, 29 December 2026)
    norma   `nga`, a norm or a law, where the best figures are no aim: the smallest classes are in villages that empty
    empty   `nga`, for what no municipality can move (how many are old, poor or have a car): it says who needs help, and is no target

A limit is a number, or `p50`: that percentile of the municipalities, for figures with no natural limit.

Several figures may show the same need, so that no single source decides:

    1. figures of one source are averaged first: two readings of the same map are one witness, not two
    2. the need is the mean of the sources that have a figure
    3. `prova` says how sure it is: `konfirmuar` (two sources or more, no further apart than AGREE), `nje-burim`, or
       `kunder` (the sources disagree: to be checked, not hidden)
    4. a figure known only by region supports the others, but never shows a need alone

`agreement.csv` tests the needs themselves: whether their sources rank the municipalities alike. Where they do not, they
measure different things, or one of them is wrong.

A policy (rules.csv) has, by `roli`: `nevoje`, the need it answers (the strongest of several counts); `kusht`, a figure that must
hold (the weakest limits it; without a figure it is reported, not guessed); `sqaron`, a figure that helps decide how or where,
such as the mix of businesses on the map, and never opens the policy; `lloji`, the only kinds of city it is for;
`zgjedhje`, a political choice no figure can decide; `pa-te-dhena`, no figure shows it yet, and `pse` names the one to look for. A missing figure never hides a policy: it gives `pa-shifer`.

    npm run analysis

writes to data/generated/rules/ what the matrices of the site show (/metodologjia/matrica/): links.csv (policy × indicator),
figures.csv (municipality × indicator, every figure that is linked to a policy or known in SHOWN municipalities) and indicators.csv. The results themselves are still a draft: applies.csv, needs.csv,
agreement.csv and pilot.md go to scripts/artifacts/<country>/rules/, which is not published.
"""
from __future__ import annotations

import itertools
import statistics
from collections import Counter, defaultdict
from pathlib import Path
from types import SimpleNamespace

from . import profiles, spec as specs

PILOT = ["tirane", "durres", "bulqize"]  # the cities written out in pilot.md, to read the drafts

THEMES = {"ekonomia", "familja", "infrastruktura", "mjedisi", "qeverisja", "rruget", "siguria", "strehimi", "transporti"}
STATES = {"fort": "Vlen fort", "pjeserisht": "Vlen pjesërisht", "jo": "Nuk vlen", "pa-shifer": "I shkon, nevoja e pamatur",
          "zgjedhje": "Zgjedhje politike"}
PROOF = {"konfirmuar": "konfirmuar", "nje-burim": "vetëm një burim", "kunder": "burimet nuk përputhen"}
AGREE = 0.5  # sources more than half the scale apart disagree
STRONG, NONE = 0.67, 0.10  # from here it applies strongly; below this it does not
TOP = 10  # the target is the average of this many municipalities, those with the best figures
SHOWN = 10  # an indicator with figures for fewer municipalities is only listed
MIN_POINTS = 30  # fewer businesses on the map say nothing about their mix (as in src/data/treguesit/ekonomia.ts)
POINTS = {"trade": "tregti", "food": "ushqim-pije", "office": "zyra-sherbime", "vehicles": "automjete", "lodging": "akomodim",
          "production": "prodhim", "storage": "magazinim", "extraction": "nxjerrje"}
SERVICES = {"transport": "04570", "housing": "10661", "development": "04130", "agriculture": "04220", "irrigation": "04240", "forests": "04260",
            "roads": "04520", "waste": "05100", "public_services": "06260", "sport": "08130", "culture": "08220", "education": "09120",
            "social": "10430", "police": "03140"}
TRANSFERS = {"fire": "zjarri", "roads": "rruget", "social": "sociale", "irrigation": "ujitja", "forests": "pyjet", "waste": "mbetjet", "total": "totali"}
#: Cases that are in the city but not about its municipality: another office, a private dispute.
NOT_ITS_OWN = {"shkoder-kesh", "shkoder-rrjolli", "kruje-legalizimi"}
FURTHEST = 3  # how far past `plote` a figure still counts for severity, as a multiple of the way from `nga`: one source must not outweigh the rest
FEW = 20  # a unit is without a service when less than this % of its homes reach it


def number(x: float) -> str:
    return f"{x:,.1f}".rstrip("0").rstrip(".").replace(",", " ").replace(".", ",").replace(" ", ".")


def derived(root: Path, files: dict[str, Path], parts: dict[str, list[str]], people: dict[str, float]) -> tuple[dict, dict]:
    """The figures no layer has: units left without a service (with their names), urban share, the economy (INSTAT and the map), grants, transfers, budgets."""
    unit = {r["njesia"]: r for r in profiles._rows(files["urbanisation"])}
    names, homes_of = {}, defaultdict(list)
    for r in profiles._rows(files["layers"] / "places.csv"):
        if r["level"] == "unit":
            names[r["id"]] = r["name"]
            homes_of[r["parent"]].append(r["id"])
    access: dict[str, dict[str, float]] = defaultdict(dict)
    for r in profiles._rows(files["layers"] / "facts.csv"):
        if r["place"] in names and r["variable"] in ("services.transport.access", "services.gjelberim.access") and r["value"]:
            access[r["variable"]][r["place"]] = float(r["value"])
    sources = root / "data/sources"
    firms = {r["bashkia"]: r for r in profiles._rows(sources / "ekonomia/ndermarrjet.csv")}
    points = {r["bashkia"]: r for r in profiles._rows(sources / "pikat/bashkite.csv")}
    transfers = {r["slug"]: r for r in profiles._rows(sources / "buxheti/transfertat.csv")}
    jobs = {r["prefecture"]: r for r in profiles._rows(sources / "instat/lfs-2025-prefectures.csv")}
    posts = {r["bashkia"]: float(r["vende_bosh"]) for r in profiles._rows(sources / "shendeti/spitalet-vende-bosh.csv") if r["e_fundit"] == "po"}
    operations = {r["bashkia"]: (float(r["operacione_2024"]), float(r["plani_2024"])) for r in profiles._rows(sources / "shendeti/operacionet.csv")}
    climate = {r["bashkia"]: r for r in profiles._rows(sources / "klima/klima.csv")}
    region = {r["id"]: r["parent"].split(":")[-1] for r in profiles._rows(files["layers"] / "places.csv") if r["level"] == "municipality"}
    eu = Counter(r["bashkia"] for r in profiles._rows(sources / "grantet/projektet.csv"))
    donors = profiles._rows(sources / "grantet/donatoret.csv")
    nature = {r["bashkia"]: r for r in profiles._rows(sources / "zonat-e-mbrojtura/bashkite.csv")}
    # what /problemet/ lists on money, land and office; an audit finding is no case of a person, and counts through evidence.csv
    tried = Counter(r["bashkia"] for r in profiles._rows(sources / "dosja/dosje-vendore.csv")
                    if r["statusi"] in ("convicted", "investigation") and r["kategori"] != "life-safety-state" and r["id"] not in NOT_ITS_OWN)
    budget = {(r["slug"], r["kodi"]): r for r in profiles._rows(sources / "buxheti/sherbimet.csv")}
    pupils, young = ({r["place"]: float(r["value"]) for r in profiles._rows(files["layers"] / "facts.csv") if r["variable"] == v and r["value"]}
                     for v in ("services.kindergarten_children", "population.age_0_14_share"))

    values, detail = defaultdict(dict), {}
    for p, olds in parts.items():
        units = [u for o in olds for u in homes_of[o]]
        for name, variable, only_towns in (("units.transport_without", "services.transport.access", False),
                                           ("units.gjelberim_without", "services.gjelberim.access", True)):
            known = [u for u in units if u in access[variable] and not (only_towns and unit[u]["klasa"] == "rural")]
            if known:
                without = [names[u] for u in known if access[variable][u] < FEW]
                values[name][p] = 100 * len(without) / len(known)
                detail[name, p] = f"{len(without)} nga {len(known)}" + (f": {', '.join(without[:4])}{' …' if len(without) > 4 else ''}" if without else "")
        share = 0.0
        for o in olds:  # the units' populations are weights inside an old municipality only, as in profiles.place_profiles
            c = Counter()
            for u, r in unit.items():
                if u.startswith(o + "/"):
                    c[r["klasa"]] += float(r["popullsia"])
            share += (1 - c["rural"] / c.total()) * people[o]
        values["population.urban_share"][p] = 100 * share / sum(people[o] for o in olds)
        everyone = sum(people[o] for o in olds)

        def total(rows: dict[str, dict], *columns: str) -> float | None:
            """The sum over the old municipalities; None when a part is hidden or missing: an empty cell is not zero."""
            cells = [rows[o][c] for o in olds for c in columns]
            return sum(map(float, cells)) if all(cells) else None

        active, years = total(firms, "ndermarrje_2025"), (2023, 2024, 2025)
        values["economy.enterprises_per_1000"][p] = 1000 * active / everyone
        values["economy.growth"][p] = 100 * (active / total(firms, "ndermarrje_2021") - 1)
        values["economy.permits_per_1000"][p] = 1000 * total(firms, *(f"leje_ndertimi_{y}" for y in years)) / everyone
        values["economy.permit_value_per_resident"][p] = 1000 * total(firms, *(f"vlera_lejeve_mln_leke_{y}" for y in years)) / everyone
        for name, column in (("goods", "prodhues_mallrash"), ("ten_plus", "me_10_plus_te_punesuar"), ("legal", "persona_juridike"),
                             ("foreign", "te_huaja_ose_te_perbashketa")):
            if (n := total(firms, column)) is not None:
                values[f"economy.{name}_share"][p] = 100 * n / active
        for name in ("industry", "services"):
            row = jobs[region[p]]
            values[f"economy.{name}_jobs_share"][p] = 100 * float(row[f"employed_{name}"]) / float(row["employed"])
        mapped = total(points, "ekonomi")
        values["points.mapped"][p] = 100 * (mapped - total(points, "nxjerrje")) / active
        for name, column in POINTS.items() if mapped >= MIN_POINTS else ():
            n = total(points, column)
            values[f"points.{name}_share"][p] = 100 * n / mapped
            detail[f"points.{name}_share", p] = f"{n:.0f} nga {mapped:.0f} në hartë"
        for name, column in (("industrial", "toke_industriale_km2"), ("commercial", "toke_tregtare_km2"), ("quarry", "gurore_km2")):
            values[f"points.{name}_km2"][p] = total(points, column)
        if (km2 := total(nature, "e_mbrojtur_km2")) is not None:
            values["territory.protected_share"][p] = 100 * km2 / total(nature, "siperfaqja_km2")
        for name, column in (("summer_max", "max_muaji_i_nxehte"), ("winter_min", "min_muaji_i_ftohte")):
            values[f"climate.{name}"][p] = sum(float(climate[o][column]) * people[o] for o in olds) / everyone
        values["climate.high_village_min"][p] = min(float(climate[o]["min_fshati_i_larte"]) for o in olds)  # one hard winter is enough
        own = [r for r in donors if r["bashkia"] in olds]
        if any(o in posts for o in olds):  # no figure where there is no hospital, or no recent notice
            values["services.hospital_open_posts"][p] = sum(posts.get(o, 0) for o in olds)
        if any(o in operations for o in olds):
            values["services.hospital_operations"][p] = 100 * sum(operations[o][0] for o in olds if o in operations) / sum(operations[o][1] for o in olds if o in operations)
        values["dosja.cases"][p] = sum(tried[o] for o in olds)
        values["grants.eu_projects"][p] = sum(eu[o] for o in olds)
        values["grants.donor_projects"][p] = len(own)
        values["grants.donor_eur_per_resident"][p] = sum(float(r["shuma"] or 0) for r in own) / everyone
        for name, column in TRANSFERS.items():
            values[f"transfer.{name}_per_resident"][p] = 1000 * total(transfers, f"{column}_mije_lek") / everyone
        for name, (code, column, scale) in {"budget.fire_staff_per_1500": ("03280", "punonjes_2026", 1500),
                                            **{f"budget.{k}_per_resident": (c, "shpenzime_2026_mije_lek", 1000) for k, c in SERVICES.items()}}.items():
            known = [budget.get((o, code), {}).get(column) for o in olds]
            if all(known):  # "0" is a figure, an empty cell is not
                values[name][p] = scale * sum(map(float, known)) / everyone
        if all(o in pupils for o in olds):
            values["instat.kindergarten_per_child"][p] = 100 * sum(pupils[o] for o in olds) / sum(people[o] * young[o] / 100 for o in olds)
    return values, detail


def check(rules: list[dict], needs: list[dict], indicators: dict[str, dict], policies: dict[str, dict], kinds: set[str]) -> None:
    bad = []
    for i in indicators.values():
        if i["tema"] and i["tema"] not in THEMES or i["roli"] not in ("nevoje", "kusht", "kontekst", "berthame") or i["kahu"] not in ("", "lart", "poshte"):
            bad.append(f"indicator {i['id']}: theme, role or direction")
    names, used = {}, set()
    for n, r in enumerate(needs, 2):
        at, i = f"needs.csv row {n} ({r['nevoja']})", indicators.get(r["treguesi"])
        if names.setdefault(r["nevoja"], (r["emri"], r["tema"])) != (r["emri"], r["tema"]) or r["tema"] not in THEMES:
            bad.append(f"{at}: name or theme")
        if not r["pse"]:
            bad.append(f"{at}: no reason")
        if r["synimi"] not in ("", "top10", "norma"):
            bad.append(f"{at}: `synimi` is top10, norma or empty")
        if not r["treguesi"]:
            continue
        if r["treguesi"] in used:
            bad.append(f"{at}: {r['treguesi']} already shows another need")
        used.add(r["treguesi"])
        if not i:
            bad.append(f"{at}: no such indicator")
        elif i["roli"] not in ("nevoje", "berthame") or not i["niveli"]:
            bad.append(f"{at}: {i['id']} is {i['roli']} and cannot show a need" if i["niveli"] else f"{at}: {i['id']} has no figures")
        elif not r["nga"] or not r["plote"] or r["nga"] == r["plote"]:
            bad.append(f"{at}: needs two different limits")
        elif r["nga"][0] != "p" and r["plote"][0] != "p" and (float(r["plote"]) > float(r["nga"])) != (i["kahu"] == "poshte"):
            bad.append(f"{at}: the limits run against the indicator's direction")
    by = defaultdict(list)
    for n, r in enumerate(rules, 2):
        by[r["politika"]].append(r["roli"])
        at, what = f"rules.csv row {n} ({r['politika']})", r["cfare"]
        if r["politika"] not in policies:
            bad.append(f"{at}: no such policy")
        if not r["pse"]:
            bad.append(f"{at}: no reason")
        if r["roli"] == "lloji":
            if not (ks := set(what.split(";"))) <= kinds:
                bad.append(f"{at}: unknown kind {ks - kinds}")
        elif r["roli"] == "nevoje":
            if what not in names:
                bad.append(f"{at}: no such need")
        elif r["roli"] == "kusht":
            if indicators.get(what, {}).get("roli") != "kusht" or not r["nga"] or not r["plote"] or r["nga"] == r["plote"]:
                bad.append(f"{at}: needs an indicator with the role `kusht` and two different limits")
        elif r["roli"] == "sqaron":
            if not indicators.get(what, {}).get("niveli"):
                bad.append(f"{at}: no such indicator, or no figures")
        elif r["roli"] not in ("zgjedhje", "pa-te-dhena"):
            bad.append(f"{at}: wrong role")
    for p, roles in by.items():
        shows = Counter([n["treguesi"] for r in rules if r["politika"] == p and r["roli"] == "nevoje" for n in needs if n["nevoja"] == r["cfare"] and n["treguesi"]]
                        + [r["cfare"] for r in rules if r["politika"] == p and r["roli"] in ("kusht", "sqaron")])
        if twice := [i for i, n in shows.items() if n > 1]:
            bad.append(f"rules.csv, {p}: linked twice to {', '.join(twice)}")
        if len({"zgjedhje", "nevoje", "pa-te-dhena"} & set(roles)) != 1:
            bad.append(f"rules.csv, {p}: needs one of a need, `zgjedhje` or `pa-te-dhena`")
    if missing := set(policies) - set(by):
        bad.append(f"rules.csv: policies without a rule: {', '.join(sorted(missing))}")
    if bad:
        raise ValueError("\n".join(bad))


def target(row: dict, ind: dict, known: dict[str, float]) -> dict:
    """The row of needs.csv with the target in place of `nga`. When even the best are past the point where the need is full, it is full at the worst figure."""
    if row["synimi"] != "top10" or not known:
        return row
    up = ind["kahu"] == "lart"
    best = sorted(known.values(), reverse=up)
    aim = statistics.mean(best[:TOP])
    full = row["plote"] if row["plote"][0] != "p" else str(statistics.quantiles(known.values(), n=100, method="inclusive")[int(row["plote"][1:]) - 1])
    if (float(full) >= aim) if up else (float(full) <= aim):
        full = str(best[-1])
    return {**row, "nga": f"{aim:.4f}".rstrip("0").rstrip("."), "plote": full}


def aimed(rows: list[dict], indicators: dict, values: dict, places: list[str]) -> list[dict]:
    """needs.csv with the targets in it."""
    return [target(r, indicators[r["treguesi"]], {p: v for p, v in values.get(r["treguesi"], {}).items() if p in places}) if r["treguesi"] else r for r in rows]


def degree(x: float, row: dict, known: dict[str, float], most: float = 1.0) -> float:
    """How far a figure has gone from `nga` to `plote`, 0 to 1; with a higher `most`, also how far past it."""
    def limit(s: str) -> float:
        return statistics.quantiles(known.values(), n=100, method="inclusive")[int(s[1:]) - 1] if s[0] == "p" else float(s)
    lo, hi = limit(row["nga"]), limit(row["plote"])
    if hi == lo:
        raise ValueError(f"{row}: both limits are {number(lo)} on these figures")
    return max(0.0, min(most, (x - lo) / (hi - lo)))


def shown(ind: dict, place: str, values: dict, detail: dict) -> str:
    unit = ind["njesia"]
    return f"{ind['emri']}: " + (detail.get((ind["id"], place)) or number(values[ind["id"]][place]) + ("%" if unit.startswith("%") else ""))


def measure(need: list[dict], place: str, values: dict, detail: dict, indicators: dict) -> dict:
    """One need in one place: its degree, its severity (the same without stopping at 1, up to FURTHEST), how sure it is, and what each source says."""
    by_source, past, regional, said, without = defaultdict(list), defaultdict(list), set(), [], []
    for r in need:
        if not r["treguesi"]:
            without.append(r["pse"])
            continue
        ind = indicators[r["treguesi"]]
        known = values.get(ind["id"], {})
        if place not in known:
            without.append(f"pa shifër: {ind['emri']}")
            continue
        source = ind["burimi"].split(";")[0]
        d = degree(known[place], r, known)
        by_source[source].append(d)
        past[source].append(degree(known[place], r, known, FURTHEST))
        if ind["niveli"] == "qark":
            regional.add(source)
        said.append(f"{shown(ind, place, values, detail)} → {d:.2f} [{source}{', qark' if ind['niveli'] == 'qark' else ''}]")
    each = {s: statistics.mean(v) for s, v in by_source.items()}
    if not set(each) - regional:
        return dict(degree=None, severity=None, proof="", sources=each, said=said + without)
    spread = max(each.values()) - min(each.values())
    proof = "nje-burim" if len(each) == 1 else "konfirmuar" if spread <= AGREE else "kunder"
    return dict(degree=statistics.mean(each.values()), severity=statistics.mean(map(statistics.mean, past.values())), proof=proof, sources=each, said=said + without)


def small(policy: dict, place: str, data) -> bool:
    """Fewer people than the policy needs (`popullsia_min`), by the same size classes as SMP 2024."""
    return int(policy["popullsia_min"] or 0) > data.population_class[place]


def apply(rules: list[dict], policy: dict, place: str, data, measured: dict, values: dict, detail: dict, indicators: dict) -> dict:
    """One policy in one place: state, degree, how sure it is and the reason."""
    def out(state, d=None, proof="", why=()):
        return dict(place=place, politika=policy["id"], gjendja=state, shkalla="" if d is None else f"{d:.2f}", prova=proof, arsyeja="; ".join(why))

    if done := data.done.get((place, policy["id"])):
        return out("jo", 0, why=["e kryer tashmë: " + done["pse"]])
    if choice := [r["pse"] for r in rules if r["roli"] == "zgjedhje"]:
        return out("zgjedhje", why=choice)
    if data.size[place] not in profiles._split(policy["madhesia"]):
        return out("jo", 0, why=["nuk është për bashki të kësaj madhësie"])
    if small(policy, place, data):
        return out("jo", 0, why=[f"vetëm për bashki me mbi {int(policy['popullsia_min']) // 1000} mijë banorë"])
    for r in rules:
        if r["roli"] == "lloji" and not set(r["cfare"].split(";")) & set(data.kinds[place]):
            return out("jo", 0, why=["vetëm për: " + r["cfare"].replace(";", ", ")])

    limit, said = 1.0, [f"duhen të dhëna: {r['pse']}" for r in rules if r["roli"] == "pa-te-dhena"]
    for r in rules:
        if r["roli"] == "kusht":
            ind, known = indicators[r["cfare"]], values.get(r["cfare"], {})
            if place not in known:
                said.append(f"kusht pa shifër: {ind['emri']}")
                continue
            d = degree(known[place], r, known)
            limit = min(limit, d)
            said.append(f"{shown(ind, place, values, detail)} (kusht, {d:.2f})")
    found = [measured[r["cfare"], place] for r in rules if r["roli"] == "nevoje"]
    said = [s for f in found for s in f["said"]] + said
    known = [f for f in found if f["degree"] is not None]
    best = max(known, key=lambda f: f["degree"], default=None)
    if limit < NONE:
        return out("jo", limit * (best["degree"] if best else 1), best["proof"] if best else "", said)
    if best is None or best["degree"] * limit < NONE and len(known) < len(found):  # a need without a figure may still be there
        return out("pa-shifer", why=said)
    d = best["degree"] * limit
    return out("fort" if d >= STRONG else "pjeserisht" if d >= NONE else "jo", d, best["proof"], said)


def agreement(needs: dict[str, list[dict]], measured: dict, places: list[str]) -> list[dict]:
    """Do the sources of a need rank the municipalities alike? Spearman's rank correlation for every pair."""
    out = []
    for n, rows in needs.items():
        sources = list(dict.fromkeys(s for p in places for s in measured[n, p]["sources"]))
        proofs = Counter(measured[n, p]["proof"] for p in places)
        base = dict(nevoja=n, emri=rows[0]["emri"], burime=len(sources), **{k.replace("-", "_"): proofs[k] for k in PROOF}, pa_shifer=proofs[""])
        pairs = list(itertools.combinations(sources, 2))
        for a, b in pairs or [(sources[0] if sources else "", "")]:
            both = [(m[a], m[b]) for p in places if a in (m := measured[n, p]["sources"]) and b in m] if b else []
            flat = len(both) < 10 or any(len(set(v)) == 1 for v in zip(*both))
            rho = None if flat else statistics.correlation(*(ranks(list(v)) for v in zip(*both)))
            out.append(base | dict(burimi_1=a, burimi_2=b, bashki=len(both) if b else "", perputhja="" if rho is None else f"{rho:.2f}"))
    return out


def ranks(v: list[float]) -> list[float]:
    return [sum(o < x for o in v) + (v.count(x) - 1) / 2 for x in v]


def work(root: Path, country: str = "albania") -> SimpleNamespace:
    """Everything the tables are written from; adapt.py starts here too."""
    spec = specs.load(country)
    cfg = profiles.config(spec)
    data = profiles.load(spec, cfg, root)
    files = {k: root / v for k, v in cfg["files"].items()}
    indicators = {r["id"]: r for r in specs.read_csv(Path(spec.path) / "indicators.csv")}
    rules, need_rows = (specs.read_csv(Path(spec.path) / f) for f in ("rules.csv", "needs.csv"))
    policies = {r["id"]: r for r in specs.read_csv(files["policies"]) if r["lloji"] == "plani27"}

    places = profiles._rows(files["layers"] / "places.csv")
    facts = profiles._rows(files["layers"] / "facts.csv")
    names = {r["id"]: r["name"] for r in places}
    munis = {r["id"]: r["parts"].split() or [r["id"]] for r in places if r["level"] == "municipality"}
    people = {r["place"]: float(r["value"]) for r in facts if r["variable"] == "population.total" and r["place"] in munis}
    extra, detail = derived(root, files, {p: munis[p] for p in data.places}, people)
    region = defaultdict(dict)  # a region's figure standing in for its municipalities
    for r in facts:
        if r["proxy"] and r["value"] and r["place"] in data.places and indicators[r["variable"]]["niveli"] == "qark":
            region[r["variable"]][r["place"]] = float(r["value"])
    values = {**data.values, **extra, **region}

    if odd := {i for i in values if i not in indicators}:
        raise ValueError(f"figures without a row in indicators.csv: {', '.join(sorted(odd))}")
    check(rules, need_rows, indicators, policies, {k for ks in data.kinds.values() for k in ks})
    needs, of = defaultdict(list), defaultdict(list)
    raw, need_rows = need_rows, aimed(need_rows, indicators, values, data.places)
    for r in need_rows:
        needs[r["nevoja"]].append(r)
    for r in rules:
        of[r["politika"]].append(r)
    measured = {(n, p): measure(rows, p, values, detail, indicators) for n, rows in needs.items() for p in data.places}
    results = [apply(rs, policies[p], c, data, measured, values, detail, indicators) for p, rs in of.items() for c in data.places]
    return SimpleNamespace(root=root, spec=spec, cfg=cfg, data=data, files=files, indicators=indicators, need_rows=need_rows, needs=needs, of=of, policies=policies,
                           raw_needs=raw, places=places, facts=facts, names=names, munis=munis, people=people, values=values, detail=detail, measured=measured, results=results)


def build(root: Path, country: str = "albania"):
    w = work(root, country)
    data, indicators, need_rows, needs, of, policies = w.data, w.indicators, w.need_rows, w.needs, w.of, w.policies
    names, values, detail, measured, results = w.names, w.values, w.detail, w.measured, w.results
    # What the matrices show. A policy is linked to every figure of the needs it answers, and to its conditions.
    links = [dict(politika=p, roli=r["roli"], nevoja=r["cfare"] if r["roli"] == "nevoje" else "", treguesi=i, pse=r["pse"])
             for p, rs in of.items() for r in rs
             for i in ([n["treguesi"] for n in needs[r["cfare"]]] if r["roli"] == "nevoje" else [r["cfare"]])]
    limits = {r["treguesi"]: r for r in need_rows if r["treguesi"]}
    count = {i: len(set(values.get(i, {})) & set(data.places)) for i in indicators}
    linked = {k["treguesi"] for k in links}
    shown_ids = [i for i in indicators if count[i] >= SHOWN or i in linked]
    if bare := [i for i in shown_ids if not indicators[i]["shkurt"]]:
        raise ValueError(f"indicators.csv: no short name for the matrices: {', '.join(bare)}")
    figures = [dict(place=p, treguesi=i, vlera=f"{values[i][p]:.2f}".rstrip("0").rstrip("."),
                    shkalla=f"{degree(values[i][p], limits[i], values[i]):.2f}" if i in limits else "", hollesi=detail.get((i, p), ""))
               for i in shown_ids for p in data.places if p in values.get(i, {})]
    named = {r["treguesi"]: r for r in need_rows}
    published = {"links": links, "figures": figures, "indicators": [
        {**i, "nevoja": named.get(i["id"], {}).get("emri", ""), "nga": named.get(i["id"], {}).get("nga", ""), "plote": named.get(i["id"], {}).get("plote", ""), "synimi": named.get(i["id"], {}).get("synimi", ""),
         "bashki_me_shifer": count[i["id"]]} for i in indicators.values()]}
    drafts = {
        "applies": results,
        "needs": [dict(place=p, nevoja=n, shkalla="" if m["degree"] is None else f"{m['degree']:.2f}", prova=m["proof"],
                       burime=len(m["sources"]), arsyeja="; ".join(m["said"])) for (n, p), m in measured.items()],
        "agreement": agreement(needs, measured, data.places)}
    return published, drafts, policies, names, len(data.places)


def pilot(results: list[dict], policies: dict, names: dict, places: list[str], total: int) -> str:
    by = {(r["politika"], r["place"]): r for r in results}
    order = list(dict.fromkeys(r["politika"] for r in results))
    cell = lambda r: STATES[r["gjendja"]] + (f" ({r['shkalla']})" + (f", {PROOF[r['prova']]}" if r["prova"] and r["gjendja"] != "jo" else "") if r["gjendja"] in ("fort", "pjeserisht") else "")  # noqa: E731
    lines = ["# Piloti: cilat politika vlejnë ku", "",
             "Draft. Pragjet janë propozime, për t’u kontrolluar me gjykim të shëndoshë. Të dhënat e çdo nevoje: `needs.csv`; politikat: `rules.csv`.", "",
             "| Politika | " + " | ".join(names[p] for p in places) + f" | Në {total} bashki |", "|---" * (len(places) + 2) + "|"]
    for p in order:
        n = Counter(r["gjendja"] for r in results if r["politika"] == p)
        lines.append(f"| {policies[p]['titulli']} | " + " | ".join(cell(by[p, c]) for c in places)
                     + " | " + ", ".join(f"{STATES[s].lower()} {n[s]}" for s in STATES if n[s]) + " |")
    for c in places:
        lines += ["", f"## {names[c]}", ""] + [f"- **{policies[p]['titulli']}**: {cell(by[p, c])}. {by[p, c]['arsyeja']}" for p in order]
    return "\n".join(lines) + "\n"


def write(root: Path, country: str) -> None:
    """data/generated/rules/ for the site, and drafts to check in scripts/artifacts/."""
    published, drafts, policies, names, total = build(root, country)
    site = profiles.save(published, root / "data/generated/rules")
    out = profiles.save(drafts, root / "scripts/artifacts" / country / "rules")
    (out / "pilot.md").write_text(pilot(drafts["applies"], policies, names, PILOT, total), encoding="utf-8")
    for folder, tables in ((site, published), (out, drafts)):
        print(f"Wrote {folder}: " + ", ".join(f"{k}.csv ({len(v)})" for k, v in tables.items()))
