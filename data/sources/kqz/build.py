"""Official election results by bashki and njësi, from the results sites of the Central Election Commission (KQZ):
the 14 May 2023 local elections and the 11 May 2025 parliamentary elections (the latest vote before 2027).

The site (https://iemis.kqz.gov.al/results2023/results2023.htm) is a JavaScript app that reads plain data files. This
script downloads those files to .cache/kqz/2023/ (once; --refresh to fetch again), decodes them and writes, next to
itself:

    kryetaret-2023.csv          every mayoral candidate in every bashki: votes, share, winner
    kryetaret-2023-njesi.csv    the same race counted by njësi administrative (the old communes and city units)
    pjesemarrja-2023.csv        per bashki: voters on the list, votes cast, valid and invalid, turnout, winner, margin
    keshillat-2023.csv          the council race: votes and seats of every party or coalition in every bashki
    parlamentare-2025.csv       2025 parliamentary vote by bashki: votes and share of every party or coalition
    parlamentare-2025-njesi.csv the same by njësi
    pjesemarrja-2025.csv        2025 per bashki: voters on the list, votes cast, valid, invalid, turnout, first two parties

The 2025 files (https://iemis.kqz.gov.al/results2025/) name the bashki and njësi themselves: input/results/
json_bashkia.txt and json_njesia.txt, [0] totals (`v6` voters on the list, `v8` votes cast, `v10` valid, `v11`
invalid, `v12` polling stations), [1] votes (`v3` acronym, `v4` party, `v5` votes). The votes from abroad (first
allowed in 2025) are counted by qark only, so they are not in any bashki's figures.

Run from the repo root: python3 data/sources/kqz/build.py

What the KQZ files hold, as the app reads them (js/results/results_kerko8.js):
    js/json_strukture9.js   the tree qark > bashki > njësi > polling station, with `v1` an id ("st53": bashkia 53),
                            `v2` polling stations and `v3` voters on the list
    js/json_subjekte8.js    json_bashkia_lh_array_fiks_2023: mayoral candidates (bashkia, ballot number, name,
                            party, acronym); json_bashkia_fiks_array_2023: council lists (bashkia, ballot number,
                            acronym, party, coalition, coalition acronym)
    input/results/json_all_summary_0_bashki_lh.txt   mayoral race by bashki: [0] totals (`v8` votes cast, `v10`
                            valid, `v11` invalid, `v12` polling stations counted), [1] votes (`v1` bashkia, `v2`
                            ballot number, `v3` votes)
    input/results/json_all_summary_0_njesi_lh.txt    the same by njësi (`v1` the njësi id of the tree)
    input/results/json_all_summary_1_bashki.txt      council race by bashki: [1] adds `v4`, the seats won
Two more totals (`v9`, `v13`) are not labelled anywhere in the app, so they are left out.

The files are dated 28/06/2023: they hold the count of 14 May. The mayoral race in Rrogozhinë was annulled and run
again on 23 July 2023, and Kukës voted again on 8 October 2023 (by-election): those reruns are not in these files.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

BASE = "https://iemis.kqz.gov.al/results2023/"
FILES = {
    "strukture.js": "js/json_strukture9.js",
    "subjekte.js": "js/json_subjekte8.js",
    "mayor_bashki.json": "input/results/json_all_summary_0_bashki_lh.txt",
    "mayor_njesi.json": "input/results/json_all_summary_0_njesi_lh.txt",
    "council_bashki.json": "input/results/json_all_summary_1_bashki.txt",
}
SOURCE = "KQZ, rezultatet e zgjedhjeve vendore 14 maj 2023"
URL = BASE + "results2023.htm"
#: KQZ names that do not slugify to the site's slug.
SLUG_FIX: dict[str, str] = {}
#: KQZ njësi names that differ from the unit slugs of places.csv (spelling, "Qendër - X", numbered city units).
#: Kamëz is left out on purpose: KQZ counts the city as one njësi, the map splits it into njesia-1, njesia-2 and Bathore.
UNIT_FIX = {
    ("divjake", "Gradisht"): "gradishte", ("durres", "Katund I ri"): "katundi-i-ri", ("elbasan", "Funarë"): "funar",
    ("elbasan", "Zavalin"): "zavaline", ("fier", "Mbrostar"): "mbrostar-ura", ("fier", "Qendër - FIER"): "qender",
    ("kavaje", "Helmes"): "helmas", ("kruje", "Kodër Thumanë"): "thumane", ("libohove", "Zagori"): "zagorie",
    ("librazhd", "Qendër - LIBRAZHD"): "librazhd-qender", ("malesi-e-madhe", "Qendër - MALESI E MADHE"): "qender",
    ("mallakaster", "Qender - MALLAKASTER"): "qender-dukas", ("prrenjas", "Prrenjas"): "perrenjas",
    ("prrenjas", "Rajce"): "rrajce", ("shkoder", "Ana Malit"): "ana-e-malit", ("shkoder", "Gur i zi"): "guri-i-zi",
    ("skrapar", "Vendresh"): "vendreshe",
    **{("tirane", f"Njësia Administrative Nr. {i}"): f"njesia-{i}" for i in range(1, 12)},
}


def slugify(s: str) -> str:
    s = html.unescape(s).lower().translate(str.maketrans("ëçé", "ece"))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def fetch(cache: Path, refresh: bool) -> None:
    cache.mkdir(parents=True, exist_ok=True)
    for name, path in FILES.items():
        dest = cache / name
        if dest.exists() and not refresh:
            continue
        req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0 (data import)"})
        with urllib.request.urlopen(req, timeout=120) as r:
            dest.write_bytes(r.read())
        print(f"  downloaded {path}", file=sys.stderr)


def js_objects(text: str, var: str) -> list[dict]:
    """The rows of a `var = {"data":[ {...}, ... ]}` literal in a KQZ script (which has // comments inside)."""
    start = text.index(var)
    end = text.index("]}", start)
    return [json.loads(m) for m in re.findall(r'\{"v1"[^{}]*\}', text[start:end])]


def pct(a: float, b: float) -> str:
    return f"{100 * a / b:.2f}" if b else ""


def build(root: Path, refresh: bool = False) -> dict[str, int]:
    cache = root / ".cache/kqz/2023"
    fetch(cache, refresh)
    out = Path(__file__).parent

    places = {r["id"]: r for r in csv.DictReader(open(root / "data/generated/layers/places.csv", encoding="utf-8"))}

    tree = (cache / "strukture.js").read_text(encoding="utf-8")
    tree = json.loads(tree[tree.index("{"):tree.rindex("}") + 1])
    bashki, njesi = {}, {}
    for q in tree["data"]:
        for b in q["child"]:
            name = html.unescape(b["bashkia"]).strip()
            slug = SLUG_FIX.get(name, slugify(name))
            if slug not in places:
                raise SystemExit(f"KQZ bashkia {name!r} → {slug!r} is not in places.csv: add it to SLUG_FIX")
            bid = b["v1"].removeprefix("st")
            bashki[bid] = {"slug": slug, "name": name, "qark": html.unescape(q["qarku"]).strip().title(),
                           "stations": int(b["v2"]), "registered": int(b["v3"])}
            for n in b["child"]:
                nname = html.unescape(n["njesi"]).strip()
                unit = f"{slug}/{UNIT_FIX.get((slug, nname), slugify(nname))}"
                njesi[n["v1"].removeprefix("st")] = {"bashkia": slug, "name": nname, "unit": unit if unit in places else "",
                                                     "stations": int(n["v2"]), "registered": int(n["v3"])}

    subj = (cache / "subjekte.js").read_text(encoding="utf-8")
    candidates = {(r["v1"], r["v2"]): {"name": html.unescape(r["v3"]).strip(), "party": html.unescape(r["v4"]).strip(),
                                       "acronym": html.unescape(r["v5"]).strip()}
                  for r in js_objects(subj, "json_bashkia_lh_array_fiks_2023")}
    lists = {(r["v1"], r["v2"]): {"acronym": html.unescape(r["v3"]).strip(), "party": html.unescape(r["v4"]).strip(),
                                  "coalition": html.unescape(r["v5"]).strip(), "coalition_acronym": html.unescape(r["v6"]).strip()}
             for r in js_objects(subj, "json_bashkia_fiks_array_2023")}

    def load(name: str) -> tuple[list[dict], list[dict]]:
        d = json.loads((cache / name).read_text(encoding="utf-8"))["data_main"]
        return d[0]["data"], d[1]["data"]

    # ---------------------------------------------------------------- mayors, by bashki
    totals, votes = load("mayor_bashki.json")
    totals = {r["v1"]: r for r in totals}
    rows, turnout = [], []
    for bid, b in sorted(bashki.items(), key=lambda kv: kv[1]["slug"]):
        t = totals[bid]
        valid = int(t["v10"])
        race = sorted(((candidates[(bid, r["v2"])], int(r["v3"]), int(r["v2"])) for r in votes if r["v1"] == bid),
                      key=lambda x: -x[1])
        for rank, (c, v, nr) in enumerate(race, 1):
            rows.append({"viti": 2023, "bashkia": b["slug"], "nr_ne_flete": nr, "kandidati": c["name"], "subjekti": c["party"],
                         "sigla": c["acronym"], "vota": v, "perqindja": pct(v, valid), "renditja": rank,
                         "fitues": "po" if rank == 1 else "jo", "burimi_emri": SOURCE, "burimi": URL})
        win, second = race[0], (race[1] if len(race) > 1 else None)
        turnout.append({
            "viti": 2023, "bashkia": b["slug"], "qarku": b["qark"], "zgjedhes": b["registered"], "votues": int(t["v8"]),
            "pjesemarrja": pct(int(t["v8"]), b["registered"]), "te_vlefshme": valid, "te_pavlefshme": int(t["v11"]),
            "qv": b["stations"], "kandidate": len(race), "fituesi": win[0]["name"], "fituesi_sigla": win[0]["acronym"],
            "fituesi_perqindja": pct(win[1], valid), "i_dyti_sigla": second[0]["acronym"] if second else "",
            "i_dyti_perqindja": pct(second[1], valid) if second else "",
            "diferenca_pp": f"{100 * (win[1] - second[1]) / valid:.2f}" if second and valid else "",
            "diferenca_vota": win[1] - second[1] if second else "",
            # the two sides' votes, so a share can be summed over the parts of a merged bashki
            "ps_vota": sum(v for c, v, _ in race if c["acronym"] == "PS"),
            "bf_vota": sum(v for c, v, _ in race if c["acronym"] == "BF"),
            "burimi_emri": SOURCE, "burimi": URL,
        })

    # ---------------------------------------------------------------- mayors, by njësi
    ntotals, nvotes = load("mayor_njesi.json")
    ntotals = {r["v1"]: r for r in ntotals}
    bid_of = {b["slug"]: bid for bid, b in bashki.items()}
    nrows = []
    for nid, n in sorted(njesi.items(), key=lambda kv: (kv[1]["bashkia"], kv[1]["name"])):
        t = ntotals.get(nid)
        if not t:
            continue
        valid, bid = int(t["v10"]), bid_of[n["bashkia"]]
        for r in sorted((r for r in nvotes if r["v1"] == nid), key=lambda r: -int(r["v3"])):
            c = candidates[(bid, r["v2"])]
            nrows.append({"viti": 2023, "bashkia": n["bashkia"], "njesia": n["name"], "njesia_id": n["unit"],
                          "zgjedhes": n["registered"], "votues": int(t["v8"]), "pjesemarrja": pct(int(t["v8"]), n["registered"]),
                          "kandidati": c["name"], "sigla": c["acronym"], "vota": int(r["v3"]), "perqindja": pct(int(r["v3"]), valid),
                          "burimi_emri": SOURCE, "burimi": URL})

    # ---------------------------------------------------------------- councils
    ctotals, cvotes = load("council_bashki.json")
    ctotals = {r["v1"]: r for r in ctotals}
    crows = []
    for bid, b in sorted(bashki.items(), key=lambda kv: kv[1]["slug"]):
        valid = int(ctotals[bid]["v10"])
        for r in sorted((r for r in cvotes if r["v1"] == bid), key=lambda r: -int(r["v3"])):
            l = lists.get((bid, r["v2"]), {"acronym": "", "party": f"nr. {r['v2']}", "coalition": "", "coalition_acronym": ""})
            crows.append({"viti": 2023, "bashkia": b["slug"], "nr_ne_flete": int(r["v2"]), "subjekti": l["party"], "sigla": l["acronym"],
                          "koalicioni": l["coalition"], "koalicioni_sigla": l["coalition_acronym"], "vota": int(r["v3"]),
                          "perqindja": pct(int(r["v3"]), valid), "mandate": int(r["v4"] or 0), "burimi_emri": SOURCE, "burimi": URL})

    def write(name: str, data: list[dict]) -> None:
        with open(out / name, "w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(data[0]))
            w.writeheader()
            w.writerows(data)

    write("kryetaret-2023.csv", rows)
    write("kryetaret-2023-njesi.csv", nrows)
    write("pjesemarrja-2023.csv", turnout)
    write("keshillat-2023.csv", crows)
    return {"kryetaret-2023.csv": len(rows), "kryetaret-2023-njesi.csv": len(nrows), "pjesemarrja-2023.csv": len(turnout),
            "keshillat-2023.csv": len(crows), "njësi pa përputhje me places.csv": sum(1 for n in njesi.values() if not n["unit"])}


BASE_2025 = "https://iemis.kqz.gov.al/results2025/"
FILES_2025 = {"bashki.json": "input/results/json_bashkia.txt", "njesi.json": "input/results/json_njesia.txt"}
SOURCE_2025 = "KQZ, rezultatet e zgjedhjeve parlamentare 11 maj 2025"
URL_2025 = BASE_2025


def build_2025(root: Path, refresh: bool = False) -> dict[str, int]:
    cache = root / ".cache/kqz/2025"
    cache.mkdir(parents=True, exist_ok=True)
    for name, path in FILES_2025.items():
        if refresh or not (cache / name).exists():
            req = urllib.request.Request(BASE_2025 + path, headers={"User-Agent": "Mozilla/5.0 (data import)"})
            with urllib.request.urlopen(req, timeout=120) as r:
                (cache / name).write_bytes(r.read())
            print(f"  downloaded {path}", file=sys.stderr)
    out = Path(__file__).parent
    places = {r["id"] for r in csv.DictReader(open(root / "data/generated/layers/places.csv", encoding="utf-8"))}
    un = lambda v: html.unescape(v).strip()  # noqa: E731

    def city(name: str) -> str:
        slug = SLUG_FIX.get(un(name), slugify(name))
        if slug not in places:
            raise SystemExit(f"KQZ 2025 bashkia {name!r} → {slug!r} is not in places.csv: add it to SLUG_FIX")
        return slug

    b = json.loads((cache / "bashki.json").read_text(encoding="utf-8"))["data_main"]
    totals = {city(r["v2"]): r for r in b[0]["data"]}
    votes: dict[str, list[tuple[str, str, int]]] = {}
    for r in b[1]["data"]:
        votes.setdefault(city(r["v1"]), []).append((un(r["v3"]), un(r["v4"]), int(r["v5"] or 0)))
    rows, turnout = [], []
    for slug in sorted(totals):
        t, valid = totals[slug], int(totals[slug]["v10"])
        ranked = sorted(votes[slug], key=lambda x: -x[2])
        for rank, (acr, party, v) in enumerate(ranked, 1):
            rows.append({"viti": 2025, "bashkia": slug, "sigla": acr, "subjekti": party, "vota": v, "perqindja": pct(v, valid),
                         "renditja": rank, "burimi_emri": SOURCE_2025, "burimi": URL_2025})
        first, second = ranked[0], ranked[1]
        turnout.append({"viti": 2025, "bashkia": slug, "qarku": un(t["v1"]).title(), "zgjedhes": int(t["v6"]), "votues": int(t["v8"]),
                        "pjesemarrja": pct(int(t["v8"]), int(t["v6"])), "te_vlefshme": valid, "te_pavlefshme": int(t["v11"]),
                        "qv": int(t["v12"]), "i_pari_sigla": first[0], "i_pari_perqindja": pct(first[2], valid),
                        "i_dyti_sigla": second[0], "i_dyti_perqindja": pct(second[2], valid),
                        "diferenca_pp": f"{100 * (first[2] - second[2]) / valid:.2f}",
                        "ps_vota": sum(v for a, _, v in ranked if a == "PS"), "pd_vota": sum(v for a, _, v in ranked if a == "PD-ASHM"),
                        "burimi_emri": SOURCE_2025, "burimi": URL_2025})

    n = json.loads((cache / "njesi.json").read_text(encoding="utf-8"))["data_main"]
    ntot = {(city(r["v2"]), un(r["v3"])): r for r in n[0]["data"]}
    nrows = []
    for r in n[1]["data"]:
        slug, raw = city(r["v0"]), un(r["v1"])
        t = ntot[(slug, raw)]
        nname = re.sub(r"\s*\([A-Z]{2,3}\)$", "", raw)  # "Golem (TR)": KQZ tells apart njësi of the same name by qark
        unit = f"{slug}/{UNIT_FIX.get((slug, nname), slugify(nname))}"
        nrows.append({"viti": 2025, "bashkia": slug, "njesia": nname, "njesia_id": unit if unit in places else "",
                      "zgjedhes": int(t["v6"]), "votues": int(t["v8"]), "pjesemarrja": pct(int(t["v8"]), int(t["v6"])),
                      "sigla": un(r["v3"]), "subjekti": un(r["v4"]), "vota": int(r["v5"] or 0),
                      "perqindja": pct(int(r["v5"] or 0), int(t["v10"])), "burimi_emri": SOURCE_2025, "burimi": URL_2025})
    nrows.sort(key=lambda r: (r["bashkia"], r["njesia"], -r["vota"]))

    def write(name: str, data: list[dict]) -> None:
        with open(out / name, "w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(data[0]))
            w.writeheader()
            w.writerows(data)

    write("parlamentare-2025.csv", rows)
    write("parlamentare-2025-njesi.csv", nrows)
    write("pjesemarrja-2025.csv", turnout)
    return {"parlamentare-2025.csv": len(rows), "parlamentare-2025-njesi.csv": len(nrows), "pjesemarrja-2025.csv": len(turnout),
            "njësi 2025 pa përputhje": len({(r["bashkia"], r["njesia"]) for r in nrows if not r["njesia_id"]})}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--refresh", action="store_true", help="download the KQZ files again")
    args = ap.parse_args()
    for k, v in {**build(Path("."), args.refresh), **build_2025(Path("."), args.refresh)}.items():
        print(f"{k}: {v}")
