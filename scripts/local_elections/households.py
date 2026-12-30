"""How many votes a policy speaks to in each city, which score only for a visitor who asks, and how many households it affects.

Whom it reaches is `prek` in data/sources/politikat/grupet.csv, because the groups marked `po` there say who gains more, not who is served: street
lights matter more to women, but serve everyone.

    te-gjithe        every household
    pa-shifer        a group that nobody counts
    an indicator     the households of that figure, in %: `infrastructure.apartment_share` for those in blocks of flats
    groups           the households with someone of them, joined by `;`. With `banore-fshatra` only those in the villages; alone, all of these
    empty            the groups marked `po`, read the same way; none marked: every household

How a group becomes households is in grupet-familjet.csv beside it:

    baza          familje         the figure is already a share of the households
                  banore          a share of the residents: × the residents ÷ `per_familje` ÷ the households
                  mbi15           the same, but a share of the residents aged 15 or more
                  jashte-qytetit  what is left of the residents of the towns
                  te-gjitha       every household has one: says nothing when the policy has another group
                  pa-shifer       nobody counts the group
    per_familje   how many of the group live together in a household that has one

    njerez        how many people the group has, for the table of groups (`groups`); the score does not use it
                  empty           the residents of the figure, before they are divided by `per_familje`
                  gjithe          everyone who lives in these households
                  1               one in each household
                  total~share     a count of the whole country, given to the places by their residents aged 15 or more with this share: imputed
                  indicators      counts, added with `+`; a merged bashki is the sum of its parts
    votues        how many of these people can vote, for the votes (`voters`, `vote_shares`)
                  te-gjithe       all of them are 18 or more
                  te-rritur       as many as among all the residents: `adults`
                  mbi15           the group is counted from the age of 15: without as many of 15 to 17 as among all the residents of that age
                  a number        this share of them: 0.8 of those aged 15 to 29, twelve years of fifteen; 0 for who does not vote: pupils,
                                  and the diaspora, because votes from abroad are for the parliament only
                  prinder:0-14    not the children of these ages but their parents, two in each household
                  empty           nobody counts the group
    vota          the figure to count the voters from, a share of the residents aged 15 or more, where `treguesi` is too narrow: all the employed, not only those in industry
    kush          who these people are, in the words of the site

`*` in `treguesi` multiplies shares, `|` is the figure to use when the first is missing. Several groups are joined as if they were spread
independently: a household with a child and a grandparent counts once. Two groups with the same figure count once. Farmers are counted whole, not only in the villages.

The census has no households by the age of their members, so these are estimates, good for comparing and not for quoting to the unit. How many
of these households lack the service today is another matter, which the indicators of the score already count.

`votat` in grupet.csv narrows whom a policy reaches, for the votes alone: `industria` when its workers are only those in industry and construction,
or the ages of its children (`3-5` for a kindergarten), in place of those of the families with children. The census has children by five years of age, spread
evenly over each. A household with children of n years of age has 1 + 0.04 × n of them: 1.6 for the fifteen years of 0 to 14, as in `per_familje`; our estimate.

The votes of a group are its residents of 18 or more × the turnout. Nobody publishes who voted by group, so every group is taken to vote as much as the
whole bashki: the turnout then changes how many votes a group has and not its share, so no score depends on it. The files have only the voters and the share; the
visitor sets the turnout on /cilesimet/, 60% at the start (maintainer, 30 December 2026: TURNOUT in src/settings.ts).
They say how many votes a policy speaks to, not how many it wins. Their share (`vote_shares`) gives points only once a visitor weighs it on /cilesimet/.
The households give no points: they are kept for a part on conservative voting, not active yet, with `votes_share` - `share` as its proxy. Until then voter conservatism is taken as 0.
"""
from __future__ import annotations

from collections import defaultdict
from pathlib import Path

from . import profiles

VILLAGES, FARMERS = "banore-fshatra", "fermere"
BASES = {"familje", "banore", "mbi15", "jashte-qytetit", "te-gjitha", "pa-shifer"}
EVERYONE, UNCOUNTED = "te-gjithe", "pa-shifer"


def group_shares(w, how: dict[str, dict], place: str, size: float) -> dict[str, float | None]:
    """Group → the share of the households here that have someone of it, 0 to 1; None without a figure. `size`: residents per household."""
    at = lambda i: w.values.get(i, {}).get(place)  # noqa: E731
    children = at("population.age_0_14_share")
    of = {"familje": 1, "banore": size, "mbi15": None if children is None else size * (1 - children / 100)}

    def figure(name: str) -> float | None:
        if "*" in name:
            parts = [figure(x) for x in name.split("*")]
            return None if None in parts else parts[0] * parts[1]
        x = at(name)
        return None if x is None else x / (1000 if "per_1000" in name else 100)

    out = {}
    for g, r in how.items():
        x = next((v for n in r["treguesi"].split("|") if n and (v := figure(n)) is not None), None)
        if r["baza"] == "te-gjitha":
            x = 1.0
        elif r["baza"] == "jashte-qytetit":
            x = None if x is None else 1 - x
        elif x is not None:
            x = None if of[r["baza"]] is None else x * of[r["baza"]] / float(r["per_familje"])
        out[g] = None if x is None else min(1.0, max(0.0, x))
    return out


def adults(w, place: str) -> float:
    """The share of the residents who are 18 or more: without those under 15, and without three of the fifteen years from 15 to 29."""
    return 1 - w.values["population.age_0_14_share"][place] / 100 - w.values["population.age_15_29_share"][place] / 100 * 3 / 15


INDUSTRY, PARENTS, FAMILIES = "industria", "prinder:", "familje-me-femije"
BASIS = ("population.age_0_14_share", "population.age_15_29_share")  # what the votes are counted from


def ages(text: str) -> tuple[int, int]:
    """`3-5` → 3, 5."""
    a, b = map(int, text.split("-"))
    if not 0 <= a <= b <= 14:
        raise ValueError(f"ages {text} are not within 0-14")
    return a, b


def parents(known: dict, place: str, text: str) -> float:
    """The parents of the children of these ages here, two in each household."""
    a, b = ages(text)
    return 2 * sum(known["children"][place][y // 5] / 5 for y in range(a, b + 1)) / (1 + 0.04 * (b - a + 1))


def vote_people(w, known: dict, r: dict, people: float | None, place: str) -> float | None:
    """The people of a group its voters are counted from: its own, or those of the wider figure `vota`."""
    if r["vota"] and r["vota"] not in w.values:
        return None
    return w.values[r["vota"]][place] / 100 * known["residents"][place] * (1 - w.values["population.age_0_14_share"][place] / 100) if r["vota"] else people


def voters(w, known: dict, people: dict[str, float | None], place: str) -> dict[str, float | None]:
    """Group → its share of the residents here who can vote, 0 to 1; None without a figure. `people`: group → its people here."""
    grown, out = adults(w, place), {}
    for g, count in people.items():
        r = known["how"][g]
        if count is None or not r["votues"]:
            out[g] = None
            continue
        n = parents(known, place, r["votues"].removeprefix(PARENTS)) if r["votues"].startswith(PARENTS) else count * ({"te-gjithe": 1, "te-rritur": grown, "mbi15": grown / (1 - w.values["population.age_0_14_share"][place] / 100)}.get(r["votues"]) or float(r["votues"]))
        out[g] = min(1.0, n / (grown * known["residents"][place]))
    return out


def for_all(groups: list[str], how: dict[str, dict]) -> bool:
    """Whether the policy is for everyone alike: no group narrows it."""
    return groups == [EVERYONE] or all(g in how and how[g]["baza"] == "te-gjitha" for g in groups)


def affected(w, groups: list[str], how: dict[str, dict], share: dict[str, float | None], place: str) -> float | None:
    """The share of the households that a policy for these groups (`prek`) reaches; None when none of them has a figure."""
    if for_all(groups, how):
        return 1.0
    if groups == [UNCOUNTED]:
        return None
    if "." in groups[0]:
        x = w.values.get(groups[0], {}).get(place)
        return None if x is None else x / 100
    village = VILLAGES in groups
    own = [g for g in groups if g != VILLAGES and how[g]["baza"] != "te-gjitha"]
    if not own:
        return share[VILLAGES]
    # the same figure counts once, by the larger share
    known = {how[g]["treguesi"]: g for g in sorted((g for g in own if share[g] is not None), key=lambda g: share[g])}
    if not known or village and share[VILLAGES] is None:
        return None
    without = 1.0
    for g in known.values():
        without *= 1 - share[g] * (share[VILLAGES] if village and g != FARMERS else 1)
    return 1 - without


def read(root: Path, w) -> dict:
    """Whom each policy reaches (`marks`), how a group becomes households (`how`) and the residents per household of each place (`size`)."""
    source = root / "data/sources/politikat"
    how = {r["grupi"]: r for r in profiles._rows(source / "grupet-familjet.csv")}
    marks = {r["id"]: profiles._split(r["prek"]) or [g for g in how if r.get(g) == "po"] for r in profiles._rows(source / "grupet.csv")}
    if odd := {g for gs in marks.values() for g in gs} - set(how) - {EVERYONE, UNCOUNTED} - set(w.values):
        raise ValueError(f"grupet.csv: `prek` or a group unknown to grupet-familjet.csv: {', '.join(sorted(odd))}")
    if odd := [r["grupi"] for r in how.values() if r["baza"] not in BASES or not float(r["per_familje"]) >= 1]:
        raise ValueError(f"grupet-familjet.csv: unknown `baza` or `per_familje` under 1: {', '.join(odd)}")
    counted = {g: r["njerez"].split("+") for g, r in how.items() if "." in r["njerez"] and "~" not in r["njerez"]}
    if odd := [g for g, r in how.items() if g not in counted and "~" not in r["njerez"] and r["njerez"] not in ("", "gjithe", "1") or r["njerez"] in ("gjithe", "1") and r["baza"] != "familje" or r["baza"] == "familje" and not r["njerez"]]:
        raise ValueError(f"grupet-familjet.csv: `njerez` does not go with `baza`: {', '.join(odd)}")
    if odd := ({i for names in counted.values() for i in names} | {r["njerez"].split("~")[1] for r in how.values() if "~" in r["njerez"]}) - set(w.values):
        raise ValueError(f"grupet-familjet.csv, njerez: no such indicator: {', '.join(sorted(odd))}")
    if odd := {i for n in how.values() for x in n["treguesi"].split("|") for i in x.split("*") if i} - set(w.values):
        raise ValueError(f"grupet-familjet.csv: no such indicator: {', '.join(sorted(odd))}")
    if odd := [g for g, r in how.items() if r["votues"] not in ("", "te-gjithe", "te-rritur", "mbi15") and not r["votues"].startswith(PARENTS) and not 0 <= float(r["votues"]) <= 1]:
        raise ValueError(f"grupet-familjet.csv: `votues` is not a share: {', '.join(odd)}")
    if odd := [g for g, r in how.items() if r["vota"] and (r["vota"] not in w.values or r["baza"] != "mbi15")]:
        raise ValueError(f"grupet-familjet.csv: `vota` is no indicator, or its group is not counted from the age of 15: {', '.join(odd)}")
    narrow = {r["id"]: r["votat"] for r in profiles._rows(source / "grupet.csv") if r["votat"]}
    if odd := [i for i, x in narrow.items() if ("punetore" if x == INDUSTRY else FAMILIES) not in marks[i]]:
        raise ValueError(f"grupet.csv: `votat` narrows a group that the policy does not reach: {', '.join(odd)}")
    for x in [x for x in narrow.values() if x != INDUSTRY] + [r["votues"].removeprefix(PARENTS) for r in how.values() if r["votues"].startswith(PARENTS)]:
        ages(x)
    alone = lambda gs: len(gs) > 1 and any(g not in how for g in gs)  # noqa: E731
    if odd := [i for i, gs in marks.items() if alone(gs) or any("." in g and not w.indicators[g]["njesia"].startswith("%") for g in gs)]:
        raise ValueError(f"grupet.csv: `prek` mixes groups with something else, or is no percentage: {', '.join(odd)}")
    return dict(how=how, marks=marks, narrow=narrow, children=children(root, w), counts=counts(root, w, counted), size={p: w.values["population.total"][p] / w.values["population.households"][p] for p in w.data.places},
                # kept as they are: how many people live here is not a figure to doubt, and an error in it (sensitivity.py) could leave a small place empty
                residents={p: w.values["population.total"][p] for p in w.data.places}, homes={p: w.values["population.households"][p] for p in w.data.places})


def counts(root: Path, w, counted: dict[str, list[str]]) -> dict[str, dict[str, float]]:
    """Group → place → its people, where they are counted one by one. The facts have these only for the old municipalities, so a merged one adds up its parts."""
    layers, facts = root / "data/generated/layers", defaultdict(dict)
    wanted = {i for names in counted.values() for i in names}
    for r in profiles._rows(layers / "facts.csv"):
        if r["variable"] in wanted and r["value"] and not r["proxy"]:
            facts[r["variable"]][r["place"]] = float(r["value"])
    parts = {r["id"]: r["parts"].split() or [r["id"]] for r in profiles._rows(layers / "places.csv") if r["level"] == "municipality"}
    return {g: {p: sum(facts[i][x] for i in names for x in parts[p]) for p in w.data.places if all(x in facts[i] for i in names for x in parts[p])} for g, names in counted.items()}


def children(root: Path, w) -> dict[str, list[int]]:
    """Place → its residents aged 0 to 4, 5 to 9 and 10 to 14, census 2023; a merged one adds up its parts."""
    census = {r["slug"]: (int(r["age_0_4"]), int(r["age_5_9"]), int(r["age_0_14"]) - int(r["age_0_4"]) - int(r["age_5_9"])) for r in profiles._rows(root / "data/sources/instat/census-2023-municipal.csv")}
    parts = {r["id"]: r["parts"].split() or [r["id"]] for r in profiles._rows(root / "data/generated/layers/places.csv") if r["level"] == "municipality"}
    return {p: [sum(census[x][k] for x in parts[p]) for k in range(3)] for p in w.data.places}


def sizes(w, known: dict) -> tuple[dict, dict, dict]:
    """(place, group) → its people and its households, before they are rounded; the level of the figure; and whether it is a count of the whole country
    spread over the places. None where the place has no figure."""
    how, at = known["how"], lambda i, p: w.values.get(i, {}).get(p)
    raw, level, spread = {}, {}, {}
    for p in w.data.places:
        share, size = group_shares(w, how, p, known["size"][p]), known["size"][p]
        # one person to a household: the share before `per_familje` and before it is kept under 1
        alone = group_shares(w, {g: {**r, "per_familje": "1", "baza": "banore" if r["baza"] == "te-gjitha" else r["baza"]} for g, r in how.items()}, p, 1)
        homes, residents = known["homes"][p], known["residents"][p]
        for g, r in how.items():
            x, imputed = share[g], ""
            if "~" in r["njerez"]:
                total, by = r["njerez"].split("~")
                weigh = lambda q: at(by, q) * known["residents"][q] * (1 - at("population.age_0_14_share", q) / 100)  # noqa: E731
                people = float(total) * weigh(p) / sum(weigh(q) for q in w.data.places) if by in w.values else None
                imputed, x = "po", None if people is None else people / float(r["per_familje"]) / homes
            elif g in known["counts"]:
                people = known["counts"][g].get(p)
                if r["baza"] == "familje" and people is not None:  # counted by household too: no need of the rounded share
                    x = people / float(r["per_familje"]) / homes
            elif x is None:
                people = None
            elif r["baza"] == "familje":
                people = x * homes * (size if r["njerez"] == "gjithe" else 1)
            else:
                people = alone[g] * residents
            raw[p, g] = people, None if x is None else x * homes
            used = next((n.split("*") for n in r["treguesi"].split("|") if n and all(at(i, p) is not None for i in n.split("*"))), [])
            level[p, g] = "" if imputed or x is None else "qark" if any(w.indicators[i]["niveli"] == "qark" for i in used) else "bashki"
            spread[p, g] = imputed
    return raw, level, spread


def groups(w, known: dict) -> list[dict]:
    """One row for each group in each place, for data/generated/adapt/groups.csv: its people, the households with someone of it, and its votes.
    `level` is `qark` when a figure behind the row is that of the whole qark. `imputed` is `po` when the place has no figure of its own: a count of the
    whole country is spread over the places, or the group gets its share in the other places together. A group with no figure anywhere stays empty."""
    out, at = [], lambda i, p: w.values.get(i, {}).get(p)
    raw, level, spread = sizes(w, known)
    for (p, g), pair in raw.items():
        cells, full, imputed = [], [], spread[p, g]
        for n, (value, of) in enumerate(zip(pair, ("population.total", "population.households"))):
            have = [q for q in w.data.places if raw[q, g][n] is not None]
            if value is None and have:
                value, imputed = at(of, p) * sum(raw[q, g][n] for q in have) / sum(at(of, q) for q in have), "po"
            full.append(value)
            cells.append((rounded(value), "" if value is None else round(100 * value / at(of, p), 1)))
        (people, people_share), (homes, homes_share) = cells
        base = vote_people(w, known, known["how"][g], full[0], p)
        votes = voters(w, known, {g: base}, p)[g]
        out.append(dict(place=p, group=g, people=people, households=homes, people_share=people_share, households_share=homes_share,
                        voters=rounded(None if votes is None else votes * adults(w, p) * at("population.total", p)), votes_share="" if votes is None else round(100 * votes, 1), level=level[p, g], imputed=imputed, vote_people=rounded(base)))
    return out


def rounded(x: float | None) -> int | str:
    """To the ten under 1,000 and to the hundred above: these are estimates."""
    return "" if x is None else int(round(x, -1 if x < 1000 else -2))


def shares(w, known: dict, place: str) -> dict[str, tuple[float | None, bool]]:
    """Policy → the share of the households here that it affects, and whether it is for everyone. A policy not judged yet is left out: the build of the site names it."""
    share = group_shares(w, known["how"], place, known["size"][place])
    return {i: (affected(w, gs, known["how"], share, place), for_all(gs, known["how"])) for i in w.policies if (gs := known["marks"].get(i)) is not None}


def vote_shares(w, known: dict) -> dict[str, dict[str, float | None]]:
    """Place → policy → the share of the votes here that the groups it reaches have, 0 to 1. Every group votes as much as
    the whole bashki, so it is their share of the residents of 18 or more. None when nobody counts its groups."""
    out, how = {}, known["how"]
    # without the ages of the residents (sensitivity.py takes sources away) only a policy for everyone has a share
    full = all(p in w.values.get(i, {}) for i in BASIS for p in w.data.places)
    raw = sizes(w, known)[0] if full else {}
    for p in w.data.places:
        vote, industry = dict.fromkeys(how), None
        if full:
            share = group_shares(w, how, p, known["size"][p])
            # a group whose households have no figure has no votes either
            vote = {g: None if share[g] is None else v for g, v in voters(w, known, {g: vote_people(w, known, r, raw[p, g][0], p) for g, r in how.items()}, p).items()}
            industry = voters(w, known, {"punetore": raw[p, "punetore"][0]}, p)["punetore"]

        def only(i: str) -> dict[str, float | None]:
            """What `votat` narrows for a policy: its workers to those in industry, its families to those with children of these ages."""
            x = known["narrow"].get(i)
            if not x or not full:
                return {}
            return {"punetore": industry} if x == INDUSTRY else {FAMILIES: min(1.0, parents(known, p, x) / (adults(w, p) * known["residents"][p]))}
        out[p] = {i: affected(w, gs, how, {**vote, **only(i)}, p) for i in w.policies if (gs := known["marks"].get(i)) is not None}
    return out


def table(w, known: dict) -> list[dict]:
    """One row for each policy in each place, for data/generated/adapt/households.csv."""
    out, marks, votes = [], known["marks"], vote_shares(w, known)
    for p in w.data.places:
        share, total = group_shares(w, known["how"], p, known["size"][p]), w.values["population.households"][p]
        for i, (x, everyone) in shares(w, known, p).items():
            of = votes[p][i]
            out.append(dict(place=p, policy=i, voters=rounded(None if of is None else of * adults(w, p) * w.values["population.total"][p]), votes_share="" if of is None else round(100 * of, 1), households=rounded(None if x is None else x * total),
                            share="" if x is None else round(100 * x, 1), everyone="po" if everyone else "", groups=";".join(marks[i]), unknown=";".join(g for g in marks[i] if g == UNCOUNTED or g in share and share[g] is None)))
    return out
