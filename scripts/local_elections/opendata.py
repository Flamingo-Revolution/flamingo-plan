"""The data catalogue: every file behind the analysis, described and measured, like the datasets of a CKAN portal.

`countries/<id>/datasets.toml` describes each dataset (title, source, licence, level, the column naming the place).
`export` measures the files (rows, columns and their types, which bashki each covers), copies them to
`public/data/katalogu/` so the site can serve them, and writes `datasets.json`, which /te-dhenat/katalogu/ renders.

The map files of the data build (public/data/cities/<slug>.json) are compact, for the site's maps. The catalogue
offers them as standard GeoJSON, one file per bashki: services (points), units (polygons with their coverage) and
the cells without services (squares).
"""
from __future__ import annotations

import csv
import io
import json
import math
import re
import tomllib
from datetime import date
from pathlib import Path
from urllib.parse import unquote, urlparse

from . import jsontables
from .model import Spec
from .spec import put as put_text

FORMATS = {".csv": "csv", ".geojson": "geojson"}
#: Columns with this many distinct values or fewer get a filter in the explorer, and their values listed.
FILTER_MAX = 80
LEVELS = {"country": "Kombëtare", "region": "Sipas qarkut", "municipality": "Sipas bashkisë", "unit": "Sipas njësisë",
          "mixed": "Vend, qark, bashki dhe njësi"}


def config(spec: Spec) -> dict:
    path = Path(spec.path) / "datasets.toml"
    if not path.exists():
        raise FileNotFoundError(f"{path}: the spec has no datasets.toml")
    with path.open("rb") as fh:
        return tomllib.load(fh)


def slugify(s: str) -> str:
    s = s.lower().translate(str.maketrans("ëçé", "ece"))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


# ------------------------------------------------------------------------------------------------ reading files

def read_csv(path: Path) -> tuple[list[str], list[dict[str, str]]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        r = csv.DictReader(fh)
        return list(r.fieldnames or []), list(r)


def published(d: dict, names: list[str], rows: list[dict], tables: dict[str, list[dict]]) -> tuple[list[str], list[dict]]:
    """The part of a CSV the site stands behind: without the rows of `leave_out`, the rows whose id is not in the
    dataset `within` names, and the columns of `hide`."""
    for col in [*d.get("leave_out", {}), *d.get("within", {}), *d.get("hide", [])]:
        if col not in names:
            raise KeyError(f"datasets.toml: {d['id']}: no column {col!r} in {d['file']}")
    for col, values in d.get("leave_out", {}).items():
        rows = [r for r in rows if r[col] not in values]
    for col, other in d.get("within", {}).items():
        if other not in tables:
            raise KeyError(f"datasets.toml: {d['id']}: within {other!r}: no such CSV dataset before it")
        ids = {r[next(iter(r))] for r in tables[other]}
        rows = [r for r in rows if r[col] in ids]
    kept = [n for n in names if n not in d.get("hide", [])]
    return kept, [{n: r[n] for n in kept} for r in rows]


def to_csv(names: list[str], rows: list[dict]) -> bytes:
    fh = io.StringIO()
    w = csv.DictWriter(fh, names, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    return fh.getvalue().encode("utf-8")


def _kind(values: list[str]) -> str:
    if not values:
        return "bosh"
    if all(re.fullmatch(r"-?\d+(\.\d+)?", v) for v in values):
        return "numër"
    if all(re.fullmatch(r"\d{4}-\d{2}-\d{2}", v) for v in values):
        return "datë"
    if all(v.startswith(("http://", "https://")) for v in values):
        return "lidhje"
    return "tekst"


def _num(x: float) -> float | int:
    return int(x) if float(x).is_integer() else round(x, 4)


def columns(names: list[str], rows: list[dict], labels: dict[str, str]) -> list[dict]:
    """What is in each column: its type, how many rows fill it, its range or, when few, its values."""
    out = []
    for name in names:
        vals = [str(r.get(name)) for r in rows if r.get(name) not in (None, "")]
        kind = _kind(vals)
        distinct = sorted(set(vals))
        col = {"name": name, "type": kind, "filled": len(vals), "distinct": len(distinct)}
        if name in labels:
            col["label"] = labels[name]
        if kind == "numër":
            nums = [float(v) for v in vals]
            col["min"], col["max"] = _num(min(nums)), _num(max(nums))
        # A filter when the column is a category: short text, or a few whole numbers such as years.
        short = all(len(v) <= 48 for v in distinct)
        few = kind == "tekst" or (kind == "numër" and len(distinct) <= 12 and all(re.fullmatch(r"-?\d+", v) for v in distinct))
        if short and few and 1 < len(distinct) <= FILTER_MAX and len(distinct) < len(vals):
            col["values"] = sorted(distinct, key=lambda v: (float(v) if kind == "numër" else 0, v))
        out.append(col)
    return out


def _flat(props: dict) -> dict:
    return {k: (json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v) for k, v in props.items()}


def _bbox(features: list[dict]) -> list[float] | None:
    xs, ys = [], []

    def walk(c):
        if c and isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for x in c:
                walk(x)
    for f in features:
        if f.get("geometry"):
            walk(f["geometry"]["coordinates"])
    return [min(xs), min(ys), max(xs), max(ys)] if xs else None


# ------------------------------------------------------------------------------------------------ per-city GeoJSON

def city_geojson(kind: str, m: dict, spec: Spec, lat0: float) -> dict:
    """One bashki's map file as a GeoJSON FeatureCollection of `kind`: services, units or gaps."""
    pillars = spec.pillars
    units = m["units"]
    unit_name = lambda i: units[i]["name"] if i is not None and 0 <= i < len(units) else None  # noqa: E731
    feats = []
    if kind == "services":
        for s in m["services"]:
            feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": s["c"]}, "properties": {
                "pillar": s["p"], "kategoria": pillars[s["p"]].label if s["p"] in pillars else s["p"], "emri": s.get("n"),
                "njesia": unit_name(s.get("u")), "osm": f"https://www.openstreetmap.org/{s['o']}" if s.get("o") else None}})
    elif kind == "units":
        for u in units:
            props = {"njesia": u["name"], "lloji": u.get("kind"), "indeksi": u.get("index")}
            for k, v in (u.get("access") or {}).items():
                props[f"mbulimi_{k}"] = v
            feats.append({"type": "Feature", "geometry": u.get("geometry"), "properties": props})
    elif kind == "gaps":
        cell = m.get("cell", 250)
        dx, dy = cell / (111320 * math.cos(lat0 * math.pi / 180)), cell / 110574
        for g in m["gaps"]:
            x, y = g["c"]
            ring = [[x, y], [round(x + dx, 5), y], [round(x + dx, 5), round(y + dy, 5)], [x, round(y + dy, 5)], [x, y]]
            feats.append({"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]}, "properties": {
                "banesa": g["h"], "njesia": unit_name(g.get("u")),
                "mungon": ", ".join(pillars[p].label if p in pillars else p for p in g["m"]), "sa": len(g["m"])}})
    else:
        raise ValueError(f"datasets.toml: per_city = {kind!r}: use services, units or gaps")
    return {"type": "FeatureCollection", "attribution": m.get("attribution"), "fetchedAt": m.get("fetchedAt"), "features": feats}


def _units_kind(kind: str) -> str:
    return {"services": "Point", "units": "MultiPolygon", "gaps": "Polygon"}[kind]


# ------------------------------------------------------------------------------------------------ places

class Places:
    """places.csv: which raw place values of a file belong to each bashki."""

    def __init__(self, path: Path):
        _, rows = read_csv(path)
        self.rows = {r["id"]: r for r in rows}
        self.cities = [r for r in rows if r["level"] == "municipality"]
        self.parts = {r["id"]: r["parts"].split() for r in self.cities if r.get("parts")}

    def own(self, city: str) -> list[str]:
        """The 61 bashki a city is made of: itself, or the parts of a merged one."""
        return self.parts.get(city, [city])

    def resolve(self, level: str, raw: str) -> str | None:
        if level == "region":
            pid = raw if raw.startswith("region:") else f"region:{slugify(raw)}"
            if pid not in self.rows and slugify(raw) in self.rows:  # the country's total row
                pid = slugify(raw)
        else:
            pid = raw
        return pid if pid in self.rows else None

    def city_of(self, pid: str) -> str | None:
        """The bashki a place id falls in (a unit's parent), or None for a qark or the country."""
        r = self.rows.get(pid)
        if not r:
            return None
        if r["level"] == "municipality":
            return pid
        if r["level"] == "unit":
            return r["parent"]
        return None


def coverage(level: str, values: list[str], places: Places) -> tuple[dict[str, list[str]], list[str]]:
    """{city: the raw values of its rows}, and the values that name no known place."""
    by_pid: dict[str, list[str]] = {}
    unknown = []
    for v in sorted(set(values) - {""}):  # an empty place is a row that names none on purpose
        pid = places.resolve(level, v)
        if pid is None:
            unknown.append(v)
        else:
            by_pid.setdefault(pid, []).append(v)
    out = {}
    for c in places.cities:
        slug = c["id"]
        mine: list[str] = []
        for part in places.own(slug) + ([slug] if slug in places.parts else []):
            if level == "region":
                mine += by_pid.get(places.rows[part]["parent"], []) if part in places.rows else []
            else:
                mine += by_pid.get(part, [])
                mine += [v for pid, vs in by_pid.items() if places.city_of(pid) == part and pid != part for v in vs]
        if mine:
            out[slug] = sorted(set(mine))
    return out, unknown


# ------------------------------------------------------------------------------------------------ export

def _labels(spec: Spec, root: Path, file: str) -> dict[str, str]:
    """Column labels from layers.toml: a column mapped to a variable is labelled with the variable's name and unit."""
    path = Path(spec.path) / "layers.toml"
    if not path.exists():
        return {}
    with path.open("rb") as fh:
        cfg = tomllib.load(fh)
    var_path = root / "data/generated/layers/variables.csv"
    names = {}
    if var_path.exists():
        names = {r["id"]: f"{r['label']} ({r['unit']})" if r.get("unit") else r["label"] for r in read_csv(var_path)[1]}
    out = {}
    for t in cfg.get("tables", []):
        if t.get("file") == file:
            for col, var in t.get("columns", {}).items():
                out[col] = names.get(var, var)
    return out


def _source(d: dict, sources: dict) -> dict:
    if "source" in d:
        s = sources.get(d["source"])
        if s is None:
            raise KeyError(f"datasets.toml: {d['id']}: source {d['source']!r} is not in layers.toml [sources]")
        return {k: v for k, v in {"label": s["label"], "url": s.get("url"), "date": s.get("date")}.items() if v}
    return {k: v for k, v in {"label": d.get("source_label", ""), "url": d.get("source_url")}.items() if v}


#: Where the files found under data/ without a datasets.toml entry are filed, by folder (first match).
FOLDER_THEMES = [("data/elections/", "zgjedhjet"), ("data/sources/zonat-e-mbrojtura/", "mjedisi"),
                 ("data/sources/paketa-e-maleve/", "mjedisi"), ("data/sources/instat/", "popullsia"),
                 ("data/sources/mbrojtja-sociale/", "popullsia"), ("data/sources/akpt/", "qeverisja"),
                 ("data/sources/buxheti/", "qeverisja"), ("data/sources/qeverisja/", "qeverisja"),
                 ("data/generated/layers/", "analiza")]
#: The column that names the place, by name, and the level it implies.
PLACE_COLUMNS = [("slug", "municipality"), ("bashkia", "municipality"), ("municipality", "municipality"),
                 ("place", "mixed"), ("prefecture", "region"), ("qark", "region")]


# ------------------------------------------------------------------------------------------------ source documents

PDF_URL = re.compile(r"https?://[^\s\"',;|<>()\[\]]+")
MD_LINK = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")


def is_pdf(url: str, column: str = "") -> bool:
    """A link to a PDF: its path ends in .pdf, or its column says so (AKPT serves its PDFs from a script)."""
    return urlparse(url).path.lower().endswith(".pdf") or column.endswith("_pdf")


def publisher(url: str) -> str:
    """Who serves the document: its host, or the archived host for a Wayback Machine copy."""
    u = urlparse(url)
    m = re.match(r"/web/\d+[a-z_]*/(https?://.+)", u.path) if u.netloc == "web.archive.org" else None
    if m:
        return f"{publisher(m.group(1))} (Wayback Machine)"
    return u.netloc.removeprefix("www.")


def _file_title(url: str) -> str:
    name = unquote(urlparse(url).path.rsplit("/", 1)[-1]).removesuffix(".pdf").removesuffix(".PDF")
    return re.sub(r"[-_]+", " ", name).strip() or url


class Documents:
    """The PDFs the data is taken from, by URL: their title, the datasets that cite them and the places they cover."""

    def __init__(self):
        self.docs: dict[str, dict] = {}

    def add(self, url: str, title: str | None, dataset: str, place: str | None = None) -> None:
        d = self.docs.setdefault(url, {"url": url, "title": None, "datasets": [], "raw": {}})
        if title and not d["title"]:
            d["title"] = title.strip()
        if dataset not in d["datasets"]:
            d["datasets"].append(dataset)
        if place:
            d["raw"].setdefault(dataset, set()).add(place)

    def from_rows(self, dataset: str, names: list[str], rows: list[dict], place: str | None) -> None:
        """Every PDF link in a table's cells, titled by its companion column (burimi_emri for burimi, ppv_decision
        for ppv_decision_pdf, label for url) or by a "label | url" pair in the same cell."""
        for col in names:
            label_col = next((c for c in (f"{col}_emri", col.removesuffix("_pdf"), "label", "title")
                              if c != col and c in names), None)
            for r in rows:
                v = str(r.get(col) or "")
                if "http" not in v:
                    continue
                for part in v.split(" ; "):
                    for url in PDF_URL.findall(part):
                        if not is_pdf(url, col):
                            continue
                        title = r.get(label_col) if label_col else None
                        if not title and "|" in part:
                            title = part.split("|")[0]
                        self.add(url, title, dataset, str(r.get(place) or "") or None if place else None)

    def from_readme(self, readme: Path, datasets: list[dict]) -> None:
        """PDF links in a data folder's README: for the datasets whose file the line names, else for all of them."""
        for line in readme.read_text(encoding="utf-8").splitlines():
            for label, url in MD_LINK.findall(line):
                if not is_pdf(url):
                    continue
                named = [d for d in datasets if Path(d["file"]).name in line] or datasets
                for d in named:
                    self.add(url, label, d["id"])

    def export(self, places: "Places", levels: dict[str, str]) -> list[dict]:
        out = []
        for d in self.docs.values():
            cities: set[str] = set()
            pids: set[str] = set()
            for ds, raw in d["raw"].items():
                by_level: dict[str, list[str]] = {}
                for v in raw:  # a qark named by its id (region:berat) is a qark whatever the dataset's level
                    by_level.setdefault("region" if v.startswith("region:") else levels.get(ds, "municipality"), []).append(v)
                for level, vs in by_level.items():
                    cities |= set(coverage(level, sorted(vs), places)[0])
                    pids |= {p for p in (places.resolve(level, v) for v in vs) if p}
            doc = {"url": d["url"], "title": d["title"] or _file_title(d["url"]), "publisher": publisher(d["url"]),
                   "datasets": d["datasets"]}
            if pids:
                doc["places"] = sorted(pids)
                doc["cities"] = sorted(cities)
            out.append(doc)
        return sorted(out, key=lambda x: (x["publisher"], x["title"].lower()))


def discover(root: Path, listed: set[str], taken: set[str]) -> list[dict]:
    """Every CSV and GeoJSON under data/ that datasets.toml does not describe, so that nothing is hidden: each gets a
    plain entry (its file name as title, its folder as source, its level guessed from its columns) until someone
    writes a proper one."""
    out = []
    for f in sorted((root / "data").rglob("*")):
        rel = f.relative_to(root).as_posix()
        if f.suffix not in FORMATS or rel in listed or any(p.startswith((".", "__")) for p in f.parts):
            continue
        id_ = slugify(f.stem)
        if id_ in taken:
            id_ = slugify(f"{f.parent.name}-{f.stem}")
        taken.add(id_)
        folder = f.parent.relative_to(root).as_posix()
        d = {"id": id_, "title": f.stem.replace("_", " ").replace("-", " ").capitalize(), "auto": True,
             "description": f"Skedari {rel}, ende pa përshkrim në katalog.",
             "theme": next((t for pre, t in FOLDER_THEMES if rel.startswith(pre)), "te-tjera"), "file": rel,
             "source_label": f"{folder}/" + (" (shih README.md atje)" if (f.parent / "README.md").exists() else ""),
             "licence": "unknown", "level": "country"}
        names = read_csv(f)[0] if f.suffix == ".csv" else \
            list(dict.fromkeys(k for x in json.loads(f.read_text(encoding="utf-8")).get("features", []) for k in (x.get("properties") or {})))
        for col, level in PLACE_COLUMNS:
            if col in names:
                d["place"], d["level"] = col, level
                break
        out.append(d)
    return out


def export(spec: Spec, root: str | Path, out: str | Path, warn=lambda m: None) -> dict[str, int]:
    root, out = Path(root), Path(out)
    cfg = config(spec)
    with (Path(spec.path) / "layers.toml").open("rb") as fh:
        sources = tomllib.load(fh).get("sources", {})
    places = Places(root / "data/generated/layers/places.csv")
    pub = root / "public/data/katalogu"
    # Updated in place, never deleted as a whole: a running dev server (Vite) stops serving a folder of public/ that is
    # removed and written again under it. Only changed files are written, and files no dataset has any more removed.
    pub.mkdir(parents=True, exist_ok=True)
    written: set[Path] = set()

    def put(path: Path, data: bytes) -> None:
        written.add(path)
        if not path.exists() or path.read_bytes() != data:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    lat0 = cfg.get("grid_lat0", 41.15)
    theme_names, licences = cfg["themes"], cfg["licences"]
    listed = {d["file"] for d in cfg["datasets"] if "file" in d}
    found = discover(root, listed, {d["id"] for d in cfg["datasets"]})
    for d in found:
        warn(f"{d['file']}: not in datasets.toml, listed with a plain entry")
    all_datasets = cfg["datasets"] + found

    # Lookup tables first: a dataset's code columns are shown with the label another dataset gives them.
    tables: dict[str, list[dict]] = {}
    headers: dict[str, list[str]] = {}
    maps: dict[str, dict] = {}
    for d in all_datasets:
        if "table" in d:  # a JSON file, offered as a table or a map
            got = jsontables.read(d["table"], root / d["file"], root)
            if isinstance(got, dict):
                maps[d["id"]] = got
            else:
                headers[d["id"]], tables[d["id"]] = published(d, *got, tables)
        elif d.get("file", "").endswith(".csv"):
            headers[d["id"]], tables[d["id"]] = published(d, *read_csv(root / d["file"]), tables)

    def lookup(dataset_id: str) -> dict[str, str]:
        rows = tables[dataset_id]
        key = next(iter(rows[0]))
        label = next((c for c in ("label", "title", "name") if c in rows[0]), None)
        return {r[key]: r[label] for r in rows if label}

    datasets = []
    docs = Documents()
    for d in all_datasets:
        if d["theme"] not in theme_names:
            raise KeyError(f"datasets.toml: {d['id']}: theme {d['theme']!r} is not in [themes]")
        entry = {
            "id": d["id"], "title": d["title"], "description": d["description"], "theme": d["theme"],
            "source": _source(d, sources), "licence": licences.get(d["licence"], d["licence"]), "level": d["level"],
            "usedIn": [{"label": a, "href": b} for a, b in d.get("used_in", [])],
        }
        if d.get("auto"):
            entry["described"] = False
        labels = {**_labels(spec, root, d.get("file", "")), **d.get("columns", {})}
        if "per_city" in d:
            kind = d["per_city"]
            entry["format"] = "geojson"
            entry["perCity"] = True
            files, rows_all, names = {}, [], {}
            for f in sorted((root / "public/data/cities").glob("*.json")):
                gj = city_geojson(kind, json.loads(f.read_text(encoding="utf-8")), spec, lat0)
                text = json.dumps(gj, ensure_ascii=False, separators=(",", ":"))
                put(pub / d["id"] / f"{f.stem}.geojson", (text + "\n").encode("utf-8"))
                props = [_flat(x["properties"]) for x in gj["features"]]
                rows_all += props
                for p in props:
                    names.update(dict.fromkeys(p))
                files[f.stem] = {"path": f"data/katalogu/{d['id']}/{f.stem}.geojson", "bytes": len(text.encode()) + 1,
                                 "rows": len(props)}
            entry["files"] = files
            entry["cities"] = {c["id"]: [p for p in places.own(c["id"]) if p in files] for c in places.cities
                               if any(p in files for p in places.own(c["id"]))}
            entry["rows"] = len(rows_all)
            entry["geometry"] = [_units_kind(kind)]
            entry["columns"] = columns(list(names), rows_all, labels)
            entry["updated"] = next((json.loads(f.read_text())["fetchedAt"] for f in (root / "public/data/cities").glob("*.json")), None)
        else:
            src = root / d["file"]
            fmt = ("geojson" if d["id"] in maps else "csv") if "table" in d else FORMATS.get(src.suffix)
            if not fmt:
                raise ValueError(f"datasets.toml: {d['id']}: {d['file']} is neither CSV nor GeoJSON, and has no `table`")
            name = f"{d['id']}.{fmt}"
            cut = "table" in d or any(k in d for k in ("leave_out", "within", "hide"))
            if "table" not in d and cut and fmt != "csv":
                raise ValueError(f"datasets.toml: {d['id']}: leave_out, within and hide are for CSV files")
            if d["id"] in maps:
                data = (json.dumps(maps[d["id"]], ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
            else:
                data = to_csv(headers[d["id"]], tables[d["id"]]) if cut else src.read_bytes()
            put(pub / name, data)
            entry["format"] = fmt
            entry["file"] = {"path": f"data/katalogu/{name}", "bytes": len(data), "source": d["file"]}
            if fmt == "csv":
                names_, rows = headers[d["id"]], tables[d["id"]]
            else:
                gj = json.loads(data)
                rows = [_flat(f.get("properties") or {}) for f in gj["features"]]
                names_ = list(dict.fromkeys(k for r in rows for k in r))
                entry["geometry"] = sorted({f["geometry"]["type"] for f in gj["features"] if f.get("geometry")})
                entry["bbox"] = _bbox(gj["features"])
            entry["rows"] = len(rows)
            entry["columns"] = columns(names_, rows, labels)
            entry["updated"] = entry["source"].get("date") or date.fromtimestamp(src.stat().st_mtime).isoformat()
            if d.get("place"):
                if d["place"] not in names_:
                    raise KeyError(f"datasets.toml: {d['id']}: no column {d['place']!r} in {d['file']}")
                entry["place"] = d["place"]
                cov, unknown = coverage(d["level"], [str(r.get(d["place"], "")) for r in rows], places)
                entry["cities"] = cov
                if d.get("auto") and not cov:  # the guessed column names no place: show it as one table
                    del entry["place"], entry["cities"]
                    entry["level"] = "country"
                elif unknown and not d.get("auto"):
                    warn(f"{d['id']}: {len(unknown)} place value(s) match no place: {', '.join(unknown[:5])}")
        if entry["source"].get("url") and is_pdf(entry["source"]["url"]):
            docs.add(entry["source"]["url"], entry["source"]["label"], d["id"])
        if entry["format"] == "csv" and "file" in d:
            docs.from_rows(d["id"], names_, rows, d.get("place"))
        if d.get("lookup"):
            entry["lookup"] = {col: lookup(ds) for col, ds in d["lookup"].items()}
        datasets.append(entry)

    # The PDFs: those the tables cite, those the data folders' READMEs link, and those datasets.toml lists because
    # only a script names them (the census's 12 qark publications).
    by_folder: dict[Path, list[dict]] = {}
    for d in all_datasets:
        if "file" in d:
            by_folder.setdefault((root / d["file"]).parent, []).append(d)
    for folder, ds in by_folder.items():
        if (folder / "README.md").exists():
            docs.from_readme(folder / "README.md", ds)
    ids = {d["id"] for d in datasets}
    for doc in cfg.get("documents", []):
        for ds in doc["datasets"]:
            if ds not in ids:
                raise KeyError(f"datasets.toml: document {doc['url']}: no dataset {ds!r}")
            docs.add(doc["url"], doc.get("title"), ds, doc.get("place"))
    documents = docs.export(places, {d["id"]: d["level"] for d in datasets})

    for f in sorted(pub.rglob("*"), reverse=True):  # files first, then the folders they leave empty
        if f.is_file() and f not in written:
            f.unlink()
        elif f.is_dir() and not any(f.iterdir()):
            f.rmdir()

    body = {
        "generatedAt": date.today().isoformat(),
        "themes": theme_names, "levels": LEVELS,
        "places": {r["id"]: r["name"] for r in places.rows.values() if r["level"] in ("municipality", "region", "unit", "country")},
        "cities": [{"slug": c["id"], "name": c["name"], "region": c["parent"], "parts": places.parts.get(c["id"])}
                   for c in sorted(places.cities, key=lambda c: c["name"])],
        "datasets": datasets,
        "documents": documents,
    }
    out.mkdir(parents=True, exist_ok=True)
    put_text(out / "datasets.json", json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "\n")
    return {"datasets.json": len(datasets), "documents": len(documents)}
