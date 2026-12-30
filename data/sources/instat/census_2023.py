"""Extract the census 2023 tables by bashki, and the labour-force indicators by qark, from INSTAT's PDFs.

    python3 data/sources/instat/census_2023.py <download folder>

Downloads (once, into the folder) the 12 qark publications of the Census of Population and Housing 2023 and the
Labour Market 2025 report, reads them with `pdftotext -layout` (poppler-utils), and writes next to this script:

    census-2023-municipal.csv   one row per bashki (61): age groups (Tab. 2.2), returned from abroad since 2011
                                (Tab. 2.9), educational attainment 15+ (Tab. 2.10), disability status 5+ (Tab. 2.15),
                                household amenities (Tab. 2.18), dwellings vacant and in apartment blocks (Tab. 2.20),
                                inhabited dwellings with water and toilet (Tab. 2.21), women (Tab. 2.2), residents
                                aged 0–4, 5–9, 15–19 and 15–29 (Tab. 2.1), lone parents among family nuclei (Tab. 2.19)
    census-2023-prefectures.csv one row per qark (12), for what the census does not give by bashki: tenant households
                                (Tab. 1.27), Roma and Egyptians among those who declared an ethnicity (Tab. 1.12), and
                                households with a migrant member (Albania Migration Survey 2024, Annex 1, Table 3)
    lfs-2025-prefectures.csv    one row per qark (12): employment, unemployment and participation rates, employment by
                                sector (Labour Market 2025, Tab. 3.3–3.8). There is no employment by bashki.

Every table is checked against its own totals and against the census population in src/data/bashkite/population.ts.
The figures are counts as INSTAT publishes them; shares are computed in layers.toml, not here.
"""
from __future__ import annotations

import csv
import re
import subprocess
import sys
import unicodedata
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
REPO = HERE.parents[2]
QARK = {  # INSTAT media id, file name, qark slug as layers.toml names it
    "berat": (14327, "berati"), "diber": (14328, "dibra"), "durres": (14330, "durresi"), "elbasan": (14329, "elbasani"),
    "fier": (14331, "fieri"), "gjirokaster": (14332, "gjirokastra"), "korce": (14333, "korca"), "kukes": (14334, "kukesi"),
    "lezhe": (14321, "lezha"), "shkoder": (14322, "shkodra"), "tirane": (14323, "tirana"), "vlore": (14325, "vlora"),
}
MIGRATION_URL = "https://www.instat.gov.al/media/f1uhpx3m/world-bank_albania-migration-survey-report-2025_eng_interactive.pdf"
LFS_URL = "https://www.instat.gov.al/media/z2spcnzy/tregu-i-punes-2025____.pdf"
ALIAS = {"vau-i-dejes": "vau-dejes"}
NUM = re.compile(r"^\d{1,3}(?:[ \u00a0\u202f]\d{3})*$")
EDU = ["pop_15_plus", "edu_none", "edu_primary", "edu_lower_secondary", "edu_lower_technical", "edu_upper_secondary",
       "edu_post_secondary", "edu_short_tertiary", "edu_bachelor", "edu_master_doctorate", "edu_never"]
AMENITIES = {"Televizor": "hh_tv", "Makinë": "hh_car", "Kompjuter": "hh_computer", "Lidhja fizike e linjës së internetit": "hh_internet",
             "Kondicioner": "hh_air_conditioner", "Pjatalarëse": "hh_dishwasher", "Lavatriçe": "hh_washing_machine"}


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return ALIAS.get(s, s)


def num(s: str) -> int:
    return int(re.sub(r"\D", "", s))


def cells(line: str) -> list[str]:
    return [c for c in re.split(r"\s{2,}", line.strip()) if c]


def numbers(line: str) -> list[int] | None:
    """The numbers of a line made only of numbers, else None."""
    cs = cells(line)
    return [num(c) for c in cs] if cs and all(NUM.match(c) for c in cs) else None


def fetch(url: str, dest: Path) -> Path:
    if not dest.exists():
        print(f"  downloading {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "census-extract"})
        dest.write_bytes(urllib.request.urlopen(req, timeout=120).read())
    return dest


def pages(pdf: Path) -> list[str]:
    return subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout.split("\f")


def table(ps: list[str], title: str) -> list[str]:
    """The pages of a table: from the page that opens with its title (not the contents) to the next table."""
    start = next(i for i, p in enumerate(ps) if title in p and p.count("Tab.") < 4)
    out = [ps[start]]
    for p in ps[start + 1:]:
        if re.search(r"Tab\. ?\d", p):
            break
        out.append(p)
    return out


# ------------------------------------------------------------------------------------------------ the tables


def ages(ps: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.2: bashki in columns; the first block (Gjithsej) gives total, 0-14, 15-64, 65+."""
    lines = table(ps, "Tab. 2.2 ")[0].splitlines()
    i = next(i for i, l in enumerate(lines) if "Gjithsej | Total" in l)
    names = [n for n in cells(lines[i - 1])]
    vals = [numbers(re.sub(r"^.*(Total|0-14|15-64|65\+)", "", lines[j])) for j in range(i, i + 6)]
    vals = [v for v in vals if v]
    out = {}
    for k, name in enumerate(names):
        total, a, b, c = (v[k] for v in vals[:4])
        assert a + b + c == total, (name, total, a, b, c)
        out[slugify(name)] = {"municipality": name, "population": total, "age_0_14": a, "age_15_64": b, "age_65_plus": c}
    return out


def women(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.2 again: the totals of its three blocks are everyone, men and women."""
    rows = []
    for line in table(ps, "Tab. 2.2 ")[0].splitlines():
        v = numbers(line.split("Total", 1)[1]) if "Gjithsej | Total" in line else None
        if v and len(v) == len(names):
            rows.append(v)
    assert len(rows) == 3 and all(a == b + c for a, b, c in zip(*rows)), (names, "men and women do not add up")
    return {slugify(n): {"women": rows[2][k]} for k, n in enumerate(names)}


def triples(tokens: list[str], n: int) -> list[int] | None:
    """The totals of a row of `n` places, the first the qark, each with total, men and women. The columns touch, so "1 105 590 515" can be
    cut in several ways: the right one is where men and women add up to the total everywhere and the places to the qark. None if not one."""
    found = []

    def value(i: int, j: int) -> int | None:
        part = tokens[i:j]
        if not part or len(part[0]) > 3 or (len(part) > 1 and part[0].startswith("0")) or any(len(t) != 3 for t in part[1:]):
            return None
        return int("".join(part))

    def walk(i: int, out: list[int]) -> None:
        if len(out) == n:
            if i == len(tokens) and out[0] == sum(out[1:]):
                found.append(out)
            return
        for a in (1, 2, 3):
            for b in (1, 2, 3):
                for c in (1, 2, 3):
                    if i + a + b + c <= len(tokens):
                        t, m, w = value(i, i + a), value(i + a, i + a + b), value(i + a + b, i + a + b + c)
                        if None not in (t, m, w) and t == m + w:
                            walk(i + a + b + c, [*out, t])

    walk(0, [])
    return found[0] if len(found) == 1 else None


def young(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.1: residents aged 0 to 4, 5 to 9, 15 to 19, and 15 to 29 (three five-year groups), bashki in columns after the qark (Tab. 2.2 order)."""
    text, rows = "\n".join(table(ps, "Tab. 2.1 ")), {}
    for line in text.splitlines():
        if m := re.match(r"^\s*(\d+-\d+|85\+)\s+(\d.*)$", line):
            v = triples(m[2].split(), len(names) + 1)
            assert v, (names, "Tab. 2.1 cannot be read", line)
            rows[m[1]] = v[1:]
    assert len(rows) == 18, (names, sorted(rows))
    return {slugify(n): {"age_15_29": sum(rows[g][k] for g in ("15-19", "20-24", "25-29")), "age_0_4": rows["0-4"][k], "age_5_9": rows["5-9"][k],
                         "age_15_19": rows["15-19"][k], "_young": sum(rows[g][k] for g in ("0-4", "5-9", "10-14")), "_all": sum(v[k] for v in rows.values())}
            for k, n in enumerate(names)}


def lone_parents(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.19: family nuclei. The first row of each bashki is all of them: total, couples without and with children, lone parents; then
    one row by number of children, the second of which carries the name. The lone parents of these rows add up to the first."""
    out: dict[str, dict[str, int]] = {}
    total, alone, name = None, 0, ""
    for line in "\n".join(table(ps, "Tab. 2.19 ")).splitlines():
        v = numbers(re.sub(r"^\s*(Gjithsej \| Total|Gjithsej|Total)", "", line))
        if v and len(v) == 4 and v[0] == sum(v[1:]):
            total, alone, name = v, 0, ""
        elif total and (m := re.match(r"^\s*(.*?)\s*\b([123])(\+?)\s{2,}(\d.*)$", line)) and len(c := cells(m[4])) == 4:
            name, alone = m[1].strip() or name, alone + (0 if c[3] == "-" else num(c[3]))
            if m[3]:
                assert alone == total[3], (name, alone, total)
                out[slugify(name)] = {"family_nuclei": total[0], "lone_parents": total[3]}
                total = None
    assert set(out) == {slugify(n) for n in names}, (names, list(out))
    return out


def tenure(ps: list[str]) -> dict[str, int]:
    """Tab. 1.27: private households of the qark by tenure: owners, tenants, other. The table has no bashki."""
    rows = [v for line in "\n".join(table(ps, "Tab.1.27 ")).splitlines()
            if (v := numbers(re.sub(r"^\s*(Gjithsej|Total)\b", "", line))) and len(v) == 5][:4]
    total, owner, tenant, other = (v[0] for v in rows)
    assert total == owner + tenant + other, rows
    return {"private_households": total, "hh_tenant": tenant}


def ethnicity(ps: list[str]) -> dict[str, int]:
    """Tab. 1.12: Roma and Egyptians in the qark, and who gave an answer. Many did not: the share is of those who did."""
    rows = {}
    for line in "\n".join(table(ps, "Tab.1.12 ")).splitlines():
        cs = cells(line)
        if "|" in cs[0] if cs else False:
            if len(cs) == 4 and all(NUM.match(c) or c == "-" for c in cs[1:]):
                rows[cs[0].split("|")[1].strip()] = 0 if cs[1] == "-" else num(cs[1])
    total = rows.pop("Total")
    assert sum(rows.values()) == total, (total, rows)
    return {"ethnicity_declared": total - rows["Prefer not to answer"] - rows["Not available"], "roma": rows["Roma"], "egyptian": rows["Egyptian"]}


def migrant_households(ps: list[str]) -> dict[str, tuple[int, int]]:
    """Annex 1, Table 3 of the migration survey: households with a migrant member and all households, by qark, from the frame of the census."""
    text = "\n".join(ps)
    out = {}
    for line in text[text.rindex("Table 3. Distribution of migrant"):].splitlines()[:40]:
        cs = cells(line)
        if len(cs) == 5 and re.match(r"^\d\d$", cs[0]):
            m, n, t = map(num, cs[2:])
            assert m + n == t, cs
            out[slugify(cs[1])] = (m, t)
    assert set(out) == set(QARK), out
    return out


def education(ps: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.10: one row per bashki and sex; the first row of each bashki is both sexes."""
    out: dict[str, dict[str, int]] = {}
    for line in "\n".join(table(ps, "Tab. 2.10 ")).splitlines():
        cs = cells(re.sub(r"^\s*(Gjithsej|Meshkuj|Femra|Total|Male|Female)\b", "", line))
        if len(cs) == 12 and not NUM.match(cs[0]) and all(NUM.match(c) for c in cs[1:]):
            s = slugify(cs[0])
            if s not in out:
                v = [num(c) for c in cs[1:]]
                assert sum(v[1:]) == v[0], (cs[0], v)
                out[s] = dict(zip(EDU, v))
    return out


def returned(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.9: citizens who lived abroad and came back after 1 January 2011, bashki in columns (Tab. 2.2 order);
    the first row is the total, then one row per year ("-" is none), which must add up to it."""
    rows = []
    for line in "\n".join(table(ps, "Tab.2.9 ")).splitlines():
        cs = cells(re.sub(r"^\s*(Gjithsej|Total|20\d\d)\b", "", line))
        if len(cs) == len(names) and all(NUM.match(c) or c == "-" for c in cs):
            rows.append([0 if c == "-" else num(c) for c in cs])
    total, years = rows[0], rows[1:]
    assert years and all(sum(y[k] for y in years) == total[k] for k in range(len(names))), (names, "years do not add up")
    return {slugify(n): {"returned_since_2011": total[k]} for k, n in enumerate(names)}


def difficulty(ps: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.15: population 5+ with and without a difficulty (disability status), by age group; the first row of
    each bashki is both sexes."""
    out: dict[str, dict[str, int]] = {}
    for line in "\n".join(table(ps, "Tab. 2.15 ")).splitlines():
        cs = cells(re.sub(r"^\s*(Gjithsej|Meshkuj|Femra|Total|Male|Female)\b", "", line))
        if len(cs) == 13 and not NUM.match(cs[0]) and all(NUM.match(c) for c in cs[1:]):
            s = slugify(cs[0])
            if s not in out:
                v = [num(c) for c in cs[1:]]
                assert all(v[i] == v[i + 1] + v[i + 2] for i in (0, 3, 6, 9)) and v[0] == v[3] + v[6] + v[9], (cs[0], v)
                out[s] = {"pop_5_plus": v[0], "with_difficulty": v[1], "with_difficulty_65_plus": v[10]}
    return out


def amenities(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.18: amenities in rows, the qark total then the bashki in columns, in the order of Tab. 2.2 (names
    may wrap over two header lines; `main` checks the order against the households of Tab. 2.21)."""
    out: dict[str, dict[str, int]] = {slugify(n): {} for n in names}
    text = "\n".join(table(ps, "Tab. 2.18 "))
    order = names
    for line in text.splitlines():
        label = line.split("|")[0].strip()
        if label in AMENITIES:
            v = numbers(line.split("|", 1)[1].split("  ", 1)[1]) if "|" in line else None
            assert v and len(v) == len(order) + 1 and sum(v[1:]) == v[0], (label, line)
            for name, x in zip(order, v[1:]):
                out[slugify(name)][AMENITIES[label]] = x
    return out


def dwellings(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.21: bashki in column groups of three (dwellings, households, population), over several pages. The rows
    come in a fixed order, 6 for water (total, piped in the dwelling, ...) and 6 for the toilet (total, flush inside,
    ...), and on continuation pages without their labels. A few figures are printed with a digit missing ("14 48"):
    one is rebuilt as its group's total minus the other rows, and must start with the digits printed."""
    out: dict[str, dict[str, int]] = {}
    for page in table(ps, "Tab. 2.21"):
        here = sorted((n for n in names if re.search(rf"(^|\s){re.escape(n)}(\s|$)", page, re.M)), key=lambda n: page.index(n))
        rows = [[num(c) if NUM.match(c) else c for c in cs] for l in page.splitlines()
                if (cs := cells(l)) and len(cs) == 3 * len(here) and all(re.match(r"^\d+(?: \d+)*$", c) for c in cs)]
        if not here or not rows:
            continue
        assert len(rows) == 12, (here, len(rows))
        for k, name in enumerate(here):
            col = [r[3 * k] for r in rows]  # dwellings
            for g in (0, 6):
                bad = [i for i in range(g, g + 6) if isinstance(col[i], str)]
                assert len(bad) <= 1 and not (bad and bad[0] == g), (name, "unreadable", bad)
                if bad:
                    i, printed = bad[0], re.sub(r"\D", "", col[bad[0]])
                    col[i] = col[g] - sum(col[j] for j in range(g + 1, g + 6) if j != i)
                    assert str(col[i]).startswith(printed), (name, printed, col[i])
                    print(f"    {name}: Tab. 2.21 row {i} printed {printed!r}, rebuilt as {col[i]}")
                assert sum(col[g + 1:g + 6]) == col[g], (name, "rows do not add up", g)
            assert col[0] == col[6] and isinstance(rows[0][3 * k + 1], int), (name, "totals")
            out[slugify(name)] = {"dwellings_inhabited": col[0], "households": rows[0][3 * k + 1],
                                  "dwellings_piped_water": col[1], "dwellings_flush_toilet": col[7]}
    return out


def vacancy(ps: list[str], names: list[str]) -> dict[str, dict[str, int]]:
    """Tab. 2.20: conventional dwellings, bashki in columns (Tab. 2.2 order). Three groups of five rows (all, inhabited, vacant), each a
    total, then detached, semi-detached, terraced and apartment block ("-" is none). Vacant says nothing of why: second homes count too."""
    rows = []
    for line in "\n".join(table(ps, "Tab. 2.20 ")).splitlines():
        cs = cells(re.sub(r"^\s*(Gjithsej \| Total|dwelling)\b", "", line))
        if len(cs) == len(names) and all(NUM.match(c) or c == "-" for c in cs):
            rows.append([0 if c == "-" else num(c) for c in cs])
    assert len(rows) == 15, (names, len(rows))
    out = {}
    for k, name in enumerate(names):
        every, lived, vacant = ([r[k] for r in rows[g:g + 5]] for g in (0, 5, 10))
        assert all(sum(g[1:]) == g[0] for g in (every, lived, vacant)), (name, "types do not add up")
        assert all(a == b + c for a, b, c in zip(every, lived, vacant)), (name, "inhabited and vacant do not add up")
        out[slugify(name)] = {"dwellings": every[0], "dwellings_vacant": vacant[0], "blocks_inhabited": lived[4], "blocks_vacant": vacant[4],
                              "_lived": lived[0]}
    return out


def lfs(ps: list[str]) -> list[dict]:
    text = "\n".join(ps)

    def block(title: str, ncols: int) -> dict[str, list[str]]:
        part = text[text.index(title):]
        rows = {}
        for line in part.splitlines()[:30]:
            cs = cells(line)
            if len(cs) == ncols + 1 and cs[0] != "Total" and all(re.match(r"^[\d.,]+$", c) for c in cs[1:]):
                rows[slugify(cs[0])] = cs[1:]
            if len(rows) == 12:
                break
        assert len(rows) == 12, title
        return rows

    rate = lambda s: float(s.replace(",", "."))  # noqa: E731
    count = lambda s: int(s.replace(".", ""))  # noqa: E731
    emp, unemp, part = (block(t, 6) for t in ("SHKALLA E PUNËSIMIT SIPAS QARQEVE", "SHKALLA E PAPUNËSISË SIPAS QARQEVE",
                                              "SHKALLA E PJESËMARRJES NË FORCAT E PUNËS SIPAS QARQEVE"))
    sect = block("PUNËSIMI SIPAS QARQEVE DHE SEKTORËVE", 8)
    out = []
    for q in QARK:
        s = [count(x) for x in sect[q]]
        assert abs(s[1] + s[3] + s[5] - s[7]) <= 2, (q, s)  # survey weights: sectors may miss the total by rounding
        out.append({"prefecture": q, "year": 2025, "employment_rate": rate(emp[q][1]), "unemployment_rate": rate(unemp[q][1]),
                    "participation_rate": rate(part[q][1]), "employed": s[7], "employed_agriculture": s[1],
                    "employed_industry": s[3], "employed_services": s[5]})
    return out


# ------------------------------------------------------------------------------------------------ main


def census_population() -> dict[str, int]:
    text = (REPO / "src/data/bashkite/population.ts").read_text(encoding="utf-8")
    return {k.strip("'"): int(v) for k, v in re.findall(r"('[\w-]+'|\w+):\s*(\d+)", text)}


def write(path: Path, rows: list[dict]) -> None:
    with path.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def main(folder: str) -> None:
    dl = Path(folder)
    dl.mkdir(parents=True, exist_ok=True)
    known = census_population()
    rows, by_qark = [], []
    migrants = migrant_households(pages(fetch(MIGRATION_URL, dl / "albania-migration-survey-2025.pdf")))
    for qark, (mid, name) in QARK.items():
        ps = pages(fetch(f"https://www.instat.gov.al/media/{mid}/cens-2023-{name}.pdf", dl / f"cens-2023-{name}.pdf"))
        a = ages(ps)
        names = [v["municipality"] for v in a.values()]
        e, h, d = education(ps), amenities(ps, names), dwellings(ps, names)
        ret, dif, vac = returned(ps, names), difficulty(ps), vacancy(ps, names)
        sex, age, nuclei = women(ps, names), young(ps, names), lone_parents(ps, names)
        households = sum(v["households"] for v in d.values())
        assert abs(migrants[qark][1] / households - 1) < 0.01, (qark, migrants[qark], households, "not the households of the census")
        by_qark.append({"prefecture": qark, **tenure(ps), **ethnicity(ps), "households": migrants[qark][1], "hh_with_migrants": migrants[qark][0]})
        for s, v in a.items():
            assert age[s].pop("_all") == v["population"], (s, "age groups of Tab. 2.1 do not add up to the population")
            assert age[s].pop("_young") == v["age_0_14"], (s, "children of Tab. 2.1 and 2.2 differ")
            assert s in known, f"{s}: not a bashki slug of the site"
            assert v["population"] == known[s], (s, v["population"], known[s])
            tv = h[s]["hh_tv"] / d[s]["households"]
            assert 0.85 < tv <= 1.0, (s, "TV per household", round(tv, 2), "columns of Tab. 2.18 out of order?")
            missing = [t for t, x in (("2.9", ret), ("2.10", e), ("2.15", dif), ("2.18", h), ("2.20", vac), ("2.21", d)) if s not in x]
            assert not missing, (s, missing)
            assert abs(vac[s].pop("_lived") / d[s]["dwellings_inhabited"] - 1) < 0.02, (s, "inhabited dwellings of Tab. 2.20 and 2.21 differ")
            rows.append({"slug": s, **v, "qark": qark, **e[s], **h[s], **d[s], **ret[s], **dif[s], **vac[s], **sex[s], **age[s], **nuclei[s]})
        print(f"  {qark}: {', '.join(a)}")
    assert {r["slug"] for r in rows} == set(known), set(known) ^ {r["slug"] for r in rows}
    rows.sort(key=lambda r: r["slug"])
    write(HERE / "census-2023-municipal.csv", rows)
    write(HERE / "census-2023-prefectures.csv", by_qark)
    write(HERE / "lfs-2025-prefectures.csv", lfs(pages(fetch(LFS_URL, dl / "tregu-i-punes-2025.pdf"))))
    print(f"Wrote census-2023-municipal.csv ({len(rows)} bashki), census-2023-prefectures.csv and lfs-2025-prefectures.csv (12 qarqe)")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/tmp/instat-census-2023")
