#!/usr/bin/env python3
"""INSTAT's economic tables by bashki (active enterprises, building permits) → ndermarrjet.csv.

    python3 data/sources/ekonomia/build.py         from the root of the repository

Downloads the workbooks once into .cache/ekonomia/. Also saves there, not in data/, the wage (by bashki) and GDP per
resident (by qark) layers of INSTAT's GeoData Hub, whose licence (CC BY-NC-ND) does not allow publishing a changed copy.
Every bashki row is checked against its own parts, and the 61 against the national total."""
import csv, html, json, re, sys, urllib.request, zipfile
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from local_elections.osm import slugify  # noqa: E402

CACHE = ROOT / ".cache" / "ekonomia"
MEDIA = "https://www.instat.gov.al/media/"
FILES = {
    "aktiviteti": "xe3frsjr/t1.xlsx", "forma": "z4inxh01/t2.xlsx", "madhesia": "z2zhwsb4/t4.xlsx", "pronesia": "badllo2h/t5.xlsx",
    "gjinia": "3hrgroz2/t3.xlsx",
    "leje-numri": "nicnnk1d/numri-i-lejeve-te-ndertimit-sipas-bashkive_t3-2019_t3-2026.xlsx",
    "leje-siperfaqja": "qrpcfnvf/siperfaqja-e-lejeve-te-ndertimit-sipas-bashkive_t3-2019_t3-2026.xlsx",
    "leje-vlera": "fiqde4bf/vlera-e-lejeve-te-ndertimit-sipas-bashkive_t3-2019_t3-2026.xlsx",
}
HUB = "https://services7.arcgis.com/E9FE1JuiACmTPbPv/arcgis/rest/services/{}/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=false&f=json"
LAYERS = {"pagat": "municipality_gross_wage_2025_view", "pbb-qarqet": "prefecture_gdp_capita_2023_view"}
YEARS = [2021, 2022, 2023, 2024, 2025]
ALIAS = {"fushe-arres": "fushe-arrez", "vau-i-dejes": "vau-dejes", "malesia-e-madhe": "malesi-e-madhe"}


def fetch(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=60) as r:
            path.write_bytes(r.read())
    return path


def col(letters):
    n = 0
    for c in letters:
        n = n * 26 + ord(c) - 64
    return n


def sheet(path):
    z = zipfile.ZipFile(path)
    text = [html.unescape("".join(re.findall(r"<t[^>]*>([^<]*)", x))) for x in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode(), re.S)]
    for row in re.findall(r"<row.*?</row>", z.read("xl/worksheets/sheet1.xml").decode(), re.S):
        d = {}
        for attrs, v in re.findall(r"<c ([^>]*?)(?:/>|>(?:<f[^>]*>.*?</f>|<f[^>]*/>)?<v>([^<]*)</v></c>)", row):
            if v:
                d[col(re.search(r'r="([A-Z]+)', attrs)[1])] = text[int(v)] if 't="s"' in attrs else float(v)
        yield d


def main():
    slugs = {c["slug"]: c["name"] for c in json.loads((ROOT / "data/generated/national.json").read_text())["cities"]}

    def place(name):
        s = slugify(re.sub(r"\s*/.*", "", str(name)).strip())
        return ALIAS.get(s, s)

    def table(key):
        """{slug: values in column order}, and the national row."""
        rows, nation = {}, None
        for d in sheet(fetch(MEDIA + FILES[key], CACHE / f"{key}.xlsx")):
            label = next((v for v in d.values() if isinstance(v, str)), "")
            nums = {c: v for c, v in d.items() if isinstance(v, float)}
            if not nums or max(nums.values()) in YEARS:  # no figures, or the header row of years
                continue
            s = place(label)
            if re.match(r"(qarku|prefectura|prefecture)", s):
                continue
            if s in slugs and (s not in rows or key.startswith("leje")):  # permits: a qark has its main city's name and comes first
                rows[s] = nums
            elif nation is None:
                nation = nums
            else:
                print("  row not placed:", key, repr(label), len(nums))
        assert set(rows) == set(slugs), (key, set(slugs) - set(rows))
        return rows, nation

    out, hidden = {s: {} for s in slugs}, defaultdict(list)
    cell = lambda v: "" if v is None else int(v)  # noqa: E731
    for key, parts in {"aktiviteti": ["mallra", "sherbime"], "forma": ["person_fizik", "person_juridik"],
                       "madhesia": ["1_4", "5_9", "10_plus"], "pronesia": ["shqiptare", "te_huaja"], "gjinia": ["burra", "gra"]}.items():
        rows, nation = table(key)
        if key == "forma":  # INSTAT swapped Klos and Mat in 2025: the other tables and the years before have them the right way
            for c in sorted(nation)[-3:]:
                rows["klos"][c], rows["mat"][c] = rows["mat"][c], rows["klos"][c]
        cols = sorted(nation)
        w = len(parts) + 1
        assert len(cols) == w * len(YEARS), (key, cols)
        for i, y in enumerate(YEARS):
            total, *rest = cols[i * w:(i + 1) * w]
            for s, r in rows.items():
                t, p = r[total], [r.get(c) for c in rest]  # a part INSTAT hides (few enterprises) stays empty
                if None in p:
                    hidden[key, y].append(s)
                elif t != sum(p):
                    print(f"  {key} {y} {s}: total {t:.0f}, parts {sum(p):.0f}")
                if out[s].setdefault(("total", y), t) != t:
                    print(f"  {key} {y} {s}: {t:.0f} here, {out[s]['total', y]:.0f} in the first table")
                for name, v in zip(parts, p):
                    out[s][name, y] = v
            got = sum(r.get(total, 0) for r in rows.values())
            if got != nation[total]:
                print(f"  {key} {y}: 61 bashki {got:.0f}, national {nation[total]:.0f}")

    for key in ("leje-numri", "leje-vlera", "leje-siperfaqja"):
        quarters = {}
        for d in sheet(CACHE / f"{key}.xlsx") if (CACHE / f"{key}.xlsx").exists() else sheet(fetch(MEDIA + FILES[key], CACHE / f"{key}.xlsx")):
            q = {c: m for c, v in d.items() if isinstance(v, str) and (m := re.match(r"\s*(I{1,3}|IV)\s*-\s*(\d\d)", v))}
            if len(q) > 20:
                quarters = {c: (2000 + int(m[2]), m[1]) for c, m in q.items()}
                break
        assert len(set(quarters.values())) == len(quarters)
        rows, nation = table(key)
        for y in YEARS:
            cs = [c for c, q in quarters.items() if q[0] == y]
            assert len(cs) == 4
            for s in slugs:
                out[s][key, y] = sum(rows[s].get(c, 0) for c in cs)
            got, want = sum(out[s][key, y] for s in slugs), sum(nation[c] for c in cs)
            if abs(got - want) > 0.001 * want:
                print(f"  {key} {y}: 61 bashki {got:.0f}, national {want:.0f}")

    pop = {r["place"]: float(r["value"]) for r in csv.DictReader((ROOT / "data/generated/layers/facts.csv").open())
           if r["variable"] == "population.total" and r["source"] == "census-2023"}
    with (HERE / "ndermarrjet.csv").open("w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["bashkia", "emri", *[f"ndermarrje_{y}" for y in YEARS], "rritja_2021_2025_pct", "ndermarrje_per_1000", "prodhues_mallrash", "prodhues_mallrash_pct",
                    "prodhues_sherbimesh", "me_1_4_te_punesuar", "me_5_9_te_punesuar", "me_10_plus_te_punesuar", "te_huaja_ose_te_perbashketa", "persona_juridike",
                    *[f"leje_ndertimi_{y}" for y in (2023, 2024, 2025)], *[f"vlera_lejeve_mln_leke_{y}" for y in (2023, 2024, 2025)],
                    "drejtuar_nga_gra", *[f"siperfaqja_lejeve_m2_{y}" for y in (2023, 2024, 2025)]])
        for s in sorted(slugs):
            o, n = out[s], [out[s]["total", y] for y in YEARS]
            w.writerow([s, slugs[s], *[int(v) for v in n], round(100 * (n[-1] / n[0] - 1), 1), round(1000 * n[-1] / pop[s], 1), cell(o["mallra", 2025]),
                        "" if o["mallra", 2025] is None else round(100 * o["mallra", 2025] / n[-1], 1), cell(o["sherbime", 2025]), *[cell(o[k, 2025]) for k in ("1_4", "5_9", "10_plus", "te_huaja", "person_juridik")],
                        *[int(o["leje-numri", y]) for y in (2023, 2024, 2025)], *[round(o["leje-vlera", y] / 1000, 1) for y in (2023, 2024, 2025)],
                        cell(o["gra", 2025]), *[round(o["leje-siperfaqja", y]) for y in (2023, 2024, 2025)]])
    with (HERE / "ndermarrjet-vite.csv").open("w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["bashkia", "emri", "viti", "ndermarrje", "prodhues_mallrash", "me_10_plus_te_punesuar", "persona_juridike", "drejtuar_nga_gra", "te_huaja_ose_te_perbashketa",
                    "leje_ndertimi", "siperfaqja_lejeve_m2", "vlera_lejeve_mln_leke"])
        for s in sorted(slugs):
            for y in YEARS:
                o = out[s]
                w.writerow([s, slugs[s], y, int(o["total", y]), *[cell(o[k, y]) for k in ("mallra", "10_plus", "person_juridik", "gra", "te_huaja")],
                            int(o["leje-numri", y]), round(o["leje-siperfaqja", y]), round(o["leje-vlera", y] / 1000, 1)])
    print("hidden by INSTAT, 2025:", {k: v for (k, y), v in hidden.items() if y == 2025})
    print("61 bashki,", int(sum(out[s]["total", 2025] for s in slugs)), "enterprises at the end of 2025")

    for name, layer in LAYERS.items():
        f = json.loads(fetch(HUB.format(layer), CACHE / f"{name}.json").read_text())["features"]
        with (CACHE / f"{name}.csv").open("w", newline="") as fh:
            w = csv.writer(fh, lineterminator="\n")
            a = [x["attributes"] for x in f]
            val = "GROSS_WAGE" if name == "pagat" else "GDP_CAPITA"
            w.writerow(["vendi", "qarku", "botimi", val.lower()])
            w.writerows([x.get("NAME_MUNICIPALITY") or x["NAME_PREFECTURE"], x["NAME_PREFECTURE"], x["DATA_REF"], x[val]] for x in a)
        print(f".cache/ekonomia/{name}.csv: {len(f)} rows")


if __name__ == "__main__":
    main()
