"""The JSON files of the site as plain tables and maps, for the data catalogue (opendata.py).

An entry of datasets.toml with `table = "<name>"` reads its `file` through the function of that name here. A function takes the
path and the repository root and returns rows (written as CSV), or a GeoJSON FeatureCollection. In a cell `;` separates.

Left out on purpose: the `program` of the editorial sheet (the same national
text in every bashki), and what of spec.json only repeats data/politikat.csv.
"""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path


def _json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def _join(values) -> str:
    return "; ".join(str(v) for v in values if v not in (None, ""))


def _titles(root: Path) -> dict[str, str]:
    with (root / "data/politikat.csv").open(encoding="utf-8-sig", newline="") as fh:
        return {r["id"]: r["titulli"] for r in csv.DictReader(fh)}


def _pillars(x: dict) -> dict:
    return {f"{ours}_{p}": v for key, ours in (("counts", "numri"), ("access", "mbulimi"), ("floorWithout", "km2_pa"), ("quality", "cilesia"), ("rated", "vleresuar"))
            for p, v in (x.get(key) or {}).items()}


def _access(x: dict) -> dict:
    people = x.get("population") or {}
    return {"indeksi": x["index"], "renditja": x["rank"], "banore": people.get("value"), "burimi_i_banoreve": people.get("source"),
            "siperfaqja_km2": x["areaKm2"], "banesa": x["homes"], "korsi_biciklete_km": x["cycleKm"]}


# ------------------------------------------------------------------------------------------------ access to services

def bashkite(path: Path, root: Path) -> list[dict]:
    return [{"bashkia": c["slug"], "emri": c["name"], **_access(c), **_pillars(c)} for c in _json(path)["cities"]]


def bashkite_2027(path: Path, root: Path) -> list[dict]:
    return [{"bashkia": c["slug"], "emri": c["name"], "bashkon": _join(c["plus"]), **_access(c), **_pillars(c)} for c in (m["city"] for m in _json(path))]


def njesite(path: Path, root: Path) -> list[dict]:
    """`path` is the folder with one file per bashki."""
    out = []
    for f in sorted(path.glob("*.json")):
        d = _json(f)
        out += [{"njesia": f"{d['city']['slug']}/{u['slug']}", "emri": u["name"], "lloji": u["kind"], **_access(u),
                 "banesa_per_km2": u["homesPerKm2"], "vendbanimet": _join(u["places"]), **_pillars(u)} for u in d["units"]]
    return out


def sherbimet(path: Path, root: Path) -> list[dict]:
    d = _json(path)
    return [{"sherbimi": k, "emri": p["label"], "cfare": p["hint"], "rregulli_osm": p["rule"], "metra": p["walkM"], "minuta": p["minutes"],
             "ne_indeks": "po" if k in d["indexPillars"] else "jo", "ne_perparesi": "po" if k in d["priorityPillars"] else "jo"} for k, p in d["pillars"].items()]


def kufijte(path: Path, root: Path) -> dict:
    d = _json(path)
    return {"type": "FeatureCollection", "attribution": d["attribution"], "features": [
        {"type": "Feature", "geometry": c["geometry"], "properties": {"bashkia": c["slug"], "emri": c["name"], "indeksi": c["index"]}} for c in d["cities"]]}


# ------------------------------------------------------------------------------------------------ built form

def _polygons(g: dict) -> list:
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def morfologjia_njesite(path: Path, root: Path) -> list[dict]:
    d = _json(path)
    slug = {u["name"]: u["slug"] for u in _json(root / f"data/generated/cities/{d['city']}.json")["units"]}
    return [{**u, "njesia": f"{d['city']}/{slug[u['njesia']]}", "emri": u["njesia"]} | {"d": None} for u in d["units"]]


def morfologjia_zonat(path: Path, root: Path) -> dict:
    d = _json(path)
    kinds = [t["label"] for t in d["types"]] + ["Hapësirë e hapur në qytet"]
    # the grid of morphology.py: its latitude is the middle of the outlines of the units
    lats = [y for u in _json(root / f"public/data/cities/{d['city']}.json")["units"] for poly in _polygons(u["geometry"]) for ring in poly for _, y in ring]
    kx, ky = 111320 * math.cos(math.radians((min(lats) + max(lats)) / 2)), 111132
    out = []
    for i, j, kind, n, cover in d["cells"]:
        x0, x1 = (round(v * d["cell"] / kx, 6) for v in (i, i + 1))
        y0, y1 = (round(v * d["cell"] / ky, 6) for v in (j, j + 1))
        out.append({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]},
                    "properties": {"bashkia": d["city"], "lloji": kinds[kind], "ndertesa": n, "mbulimi": cover}})
    return {"type": "FeatureCollection", "features": out}


# ------------------------------------------------------------------------------------------------ programmes and method

def programet(path: Path, root: Path) -> list[dict]:
    title, out = _titles(root), []
    for place, c in _json(path).items():
        for kind, ps in (("berthame", c["core"]), ("politike", c["policies"])):
            for p in ps:
                needs = p.get("needs", [])
                out.append({
                    "bashkia": place, "politika": p["id"], "titulli": title[p["id"]], "lloji": kind, "pse": p.get("why"), "prova": p.get("proof"),
                    "per_t_u_kontrolluar": p.get("check"), "nevojat": _join(n["name"] for n in needs),
                    "shifrat": _join(f"{f['indicator']} = {f['value']}" for n in needs for f in n["figures"]),
                    "synimet": _join(f"{f['indicator']} = {f['target']}" for n in needs for f in n["figures"] if f.get("target") is not None),
                    "ku": _join(w["name"] for w in p.get("where", [])), "si": _join(h["say"] for h in p.get("how", [])),
                    "raportet": _join(e["id"] for e in p["evidence"]), "piket_e_raporteve": p.get("backing"),
                    "thirrjet": _join(p.get("calls", [])), "bere_me_pare": _join(p.get("done", [])), "ne_vend_te": _join(p.get("instead", []))})
    return out


def jashte_programit(path: Path, root: Path) -> list[dict]:
    return [{"bashkia": place, "problemi": x["name"], "pse": x["why"]} for place, c in _json(path).items() for x in c["left"]]


def materialet(path: Path, root: Path) -> list[dict]:
    title = _titles(root)
    return [{"bashkia": place, "politika": i, "titulli": title[i], "shifra": x["value"], "fjalia": x["text"], "burimi": x["source"],
             "ne_krye": "po" if i in {y["policy"] for y in c["lacks"]} else "jo"} for place, c in _json(path).items() for i, x in c["problems"].items()]


def kornizat(path: Path, root: Path) -> list[dict]:
    d = _json(path)
    return ([{"lloji": "korniza", "id": k, "emri": v["name"], "shpjegimi": v["by"], "url": v["url"]} for k, v in d["frameworks"].items()]
            + [{"lloji": "parim-flamingo", "id": k, "emri": v["label"], "shpjegimi": v["hint"], "url": ""} for k, v in d["flamingoPrinciples"].items()]
            + [{"lloji": "parim-qeverisjeje", "id": k, "emri": v, "shpjegimi": "", "url": ""} for k, v in d["principles"].items()]
            + [{"lloji": "ekspertiza", "id": k, "emri": v, "shpjegimi": "", "url": ""} for k, v in d["expertiseAreas"].items()])


def qendrueshmeria(path: Path, root: Path) -> list[dict]:
    d = _json(path)
    return ([{"cfare": "mbetet", "id": k, "vlera": v} for k, v in d["kept"].items()] + [{"cfare": "prova", "id": k, "vlera": v} for k, v in d["runs"].items()]
            + [{"cfare": "politika", "id": k, "vlera": v} for k, v in d["policies"].items()] + [{"cfare": "doli", "id": k, "vlera": v} for k, v in d["lost"].items()])


# ------------------------------------------------------------------------------------------------ elections, politics

def lekundja(path: Path, root: Path) -> list[dict]:
    r1 = lambda v: None if v is None else round(v, 1)  # noqa: E731
    out = []
    for s in _json(path):
        p, f = s["parts"], s["facts"]
        seats = f.get("seats") or {}
        out.append({"bashkia": s["slug"], "bashkon": _join(s["members"]) if len(s["members"]) > 1 else "", "indeksi": r1(s["index"]),
                    "ndryshime": r1(p["changes"]), "ngushtesia": r1(p["closeness"]), "hapesira": r1(p["room"]), "dobesia": r1(p["weakness"]),
                    "krahet": " | ".join(" ".join(x or "?" for x in t) for t in s["trails"]), "sa_ndryshime": f["changes"], "nga_krahasime": f["pairs"],
                    **{f"vende_{k}": seats.get(k) for k in ("ps", "pd", "tjeter", "total")}, "raste": f["cases"], "ngjarje": f["events"]})
    return out


def _links(x: dict) -> list[dict]:
    """The sources with an address: a row without one is not shown on the site, nor here."""
    own = [*x.get("sources", []), *x.get("links", []), *(s for c in x.get("career", []) for s in c.get("sources", []))]
    return list({s["url"]: s for s in own if s.get("url", "").startswith("http")}.values())


def _sheet(path: Path, tab: str, row) -> list[dict]:
    out = []
    for slug, c in _json(path).items():
        names = {p["id"]: p["name"] for p in c.get("candidates", [])}
        out += [{"bashkia": slug, **row(x, names), "burimi_emri": _join(s["label"] for s in links), "burimi": " ; ".join(s["url"] for s in links)}
                for x in c.get(tab, []) if (links := _links(x))]
    return out


def skandalet(path: Path, root: Path) -> list[dict]:
    return _sheet(path, "scandals", lambda x, names: {"data": x["date"], "titulli": x["title"], "faza": x["stage"], "permbledhja": x["summary"],
                                                      "personat": _join(names.get(p, p) for p in x.get("people", [])), "statusi": x["status"]})


def ngjarjet(path: Path, root: Path) -> list[dict]:
    return _sheet(path, "events", lambda x, names: {"data": x["date"], "titulli": x["title"], "lloji": x["kind"], "permbledhja": x["summary"],
                                                    "personat": _join(names.get(p, p) for p in x.get("people", [])), "statusi": x["status"]})


def mandatet(path: Path, root: Path) -> list[dict]:
    return _sheet(path, "mandates", lambda x, names: {"nga": x["from"], "deri": x.get("to"), "kryetari": x.get("name") or names.get(x.get("candidate")),
                                                      "partia": x["party"], "si": x["how"], "shenim": x.get("note")})


def kryetaret(path: Path, root: Path) -> list[dict]:
    return _sheet(path, "candidates", lambda x, names: {"emri": x["name"], "roli": x["role"], "ne_detyre": "po" if x["side"] == "incumbent" else "jo",
                                                        "partia": x.get("party"), "karriera": _join(f"{c.get('years', '')}: {c['role']}" for c in x.get("career", [])), "statusi": x["status"]})


TABLES = {f.__name__.replace("_", "-"): f for f in (
    bashkite, bashkite_2027, njesite, sherbimet, kufijte, morfologjia_njesite, morfologjia_zonat, programet, jashte_programit, materialet, kornizat,
    qendrueshmeria, lekundja, skandalet, ngjarjet, mandatet, kryetaret)}


def read(name: str, path: Path, root: Path) -> tuple[list[str], list[dict[str, str]]] | dict:
    """(columns, rows) with every cell as text, as read_csv gives them, or a FeatureCollection. Columns empty in every row are dropped."""
    if name not in TABLES:
        raise ValueError(f"datasets.toml: table = {name!r}: use {', '.join(TABLES)}")
    got = TABLES[name](path, root)
    if isinstance(got, dict):
        return got
    names = [n for n in dict.fromkeys(k for r in got for k in r) if any(r.get(n) not in (None, "") for r in got)]
    return names, [{n: "" if r.get(n) is None else str(r[n]) for n in names} for r in got]
