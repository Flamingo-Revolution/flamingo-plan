#!/usr/bin/env python3
"""Points of interest of every bashki by type of use (occupancy), to read the local economy, from OpenStreetMap.

    python3 data/sources/pikat/build.py            from the root of the repository

Reads .cache/pikat/albania-latest.osm.pbf (downloaded if missing; kept apart from the extract of `npm run data`, so the
measured services do not change), the bashki outlines in .cache/al-admin.geojsonl and the units in public/data/cities/.
Writes kategorite.csv, bashkite.csv, njesite.csv and zonat.geojson next to this file. Needs GDAL (ogr2ogr) and shapely.
Reads the business register in ../ekonomia/ndermarrjet.csv (run that build first) to show how complete the map is.
The method and its limits are in README.md.
"""
import csv, json, math, re, subprocess, sys, unicodedata, urllib.request
from collections import Counter, defaultdict
from pathlib import Path

from shapely import STRtree, make_valid
from shapely.geometry import Point, box, shape
from shapely.ops import unary_union

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from local_elections.osm import slugify  # noqa: E402

CACHE = ROOT / ".cache" / "pikat"
PBF = CACHE / "albania-latest.osm.pbf"
URL = "https://download.geofabrik.de/europe/albania-latest.osm.pbf"

# ------------------------------------------------------------------------------------------------ categories

# group: (label, occupancy class of the International Building Code, part of the economy?)
GROUPS = {
    "tregti": ("Tregti", "M (Mercantile)", True),
    "ushqim-pije": ("Bare dhe restorante", "A-2 (Assembly: food and drink)", True),
    "zyra-sherbime": ("Zyra dhe shërbime", "B (Business)", True),
    "automjete": ("Shërbime për automjete", "S-1 / B (Repair garage)", True),
    "akomodim": ("Hotele dhe akomodim", "R-1 (Residential: transient)", True),
    "prodhim": ("Prodhim, zejtari dhe energji", "F (Factory and Industrial)", True),
    "magazinim": ("Magazina dhe logjistikë", "S (Storage)", True),
    "nxjerrje": ("Miniera, gurore dhe puse nafte", "jashtë klasifikimit (terren)", True),
    "arsim": ("Arsim", "E (Educational)", False),
    "shendet": ("Shëndet dhe kujdes", "I / B (Institutional)", False),
    "institucione": ("Institucione publike", "B / I-3 (publike)", False),
    "kulture-sport": ("Kulturë, sport, besim dhe shoqëri civile", "A-1, A-3, A-4, A-5 (Assembly)", False),
}
ECON = [g for g, v in GROUPS.items() if v[2]]


def values(s):
    return set(s.split())


# (group, subtype, key, values; None = any value). The first rule that matches an object decides.
RULES = [
    ("akomodim", "akomodim", "tourism", values("hotel guest_house hostel motel apartment chalet camp_site caravan_site alpine_hut")),
    ("akomodim", "akomodim", "leisure", values("resort")),
    ("ushqim-pije", "restorante", "amenity", values("restaurant fast_food food_court biergarten")),
    ("ushqim-pije", "bare-kafene", "amenity", values("cafe bar pub ice_cream nightclub")),
    ("tregti", "karburant", "amenity", values("fuel")),
    ("tregti", "farmaci", "amenity", values("pharmacy")),
    ("tregti", "treg", "amenity", values("marketplace")),
    ("automjete", "automjete", "amenity", values("car_wash vehicle_inspection car_rental")),
    ("zyra-sherbime", "financa", "amenity", values("bank bureau_de_change money_transfer")),
    ("zyra-sherbime", "sherbime", "amenity", values("driving_school internet_cafe veterinary studio coworking_space events_venue")),
    ("kulture-sport", "argetim", "amenity", values("casino gambling")),
    ("arsim", "arsim", "amenity", values("school kindergarten university college childcare language_school music_school")),
    ("shendet", "shendet", "amenity", values("hospital clinic doctors dentist social_facility nursing_home")),
    ("institucione", "institucione", "amenity", values("townhall police courthouse fire_station post_office prison")),
    ("kulture-sport", "kulture", "amenity", values("theatre cinema library arts_centre community_centre")),
    ("kulture-sport", "besim", "amenity", values("place_of_worship monastery")),
    ("tregti", "farmaci", "healthcare", values("pharmacy")),
    ("shendet", "shendet", "healthcare", None),
    ("automjete", "automjete", "shop", values("car_repair tyres motorcycle_repair")),
    ("zyra-sherbime", "agjenci-udhetimi", "shop", values("travel_agency ticket")),
    ("zyra-sherbime", "sherbime", "shop", values("hairdresser beauty massage tattoo laundry dry_cleaning tailor copyshop funeral_directors photo photo_studio lottery bookmaker money_lender pawnbroker pet_grooming estate_agent repair")),
    ("magazinim", "magazinim", "shop", values("storage_rental")),
    (None, None, "shop", values("no vacant")),
    ("tregti", "ushqimore", "shop", values("convenience supermarket bakery butcher kiosk greengrocer pastry coffee seafood confectionery dairy beverages deli farm alcohol wine cheese frozen_food food tea nuts spices health_food water")),
    ("tregti", "veshje", "shop", values("clothes shoes boutique jewelry fashion fashion_accessories bag watches fabric perfumery cosmetics second_hand baby_goods leather wedding")),
    ("tregti", "shtepi-ndertim", "shop", values("furniture hardware doityourself paint houseware interior_decoration curtain bathroom_furnishing lighting appliance trade glaziery tiles flooring kitchen bed carpet electrical garden_centre agrarian window_blind doors building_materials")),
    ("tregti", "qender-tregtare", "shop", values("mall department_store")),
    ("tregti", "te-tjera", "shop", None),
    ("magazinim", "magazinim", "industrial", values("warehouse depot distributor logistics port")),
    ("nxjerrje", "miniera", "industrial", values("mine oil")),
    (None, None, "industrial", values("solar_panels advertising")),
    ("prodhim", "fabrika", "industrial", None),
    ("prodhim", "fabrika", "man_made", values("works olive_oil_mill")),
    ("nxjerrje", "puse-nafte", "man_made", values("petroleum_well derrick")),
    ("nxjerrje", "miniera", "man_made", values("mineshaft adit")),
    ("nxjerrje", "gurore", "landuse", values("quarry")),
    ("prodhim", "energji", "power", values("plant")),
    ("zyra-sherbime", "sherbime", "craft", values("tailor dressmaker electronics_repair photographer shoemaker key_cutter locksmith watchmaker clockmaker hvac electrician plumber painter cleaning gardener photographic_laboratory photo_studio")),
    ("prodhim", "zejtari", "craft", None),
    ("institucione", "institucione", "office", values("government administrative diplomatic water_utility")),
    ("kulture-sport", "shoqeri-civile", "office", values("ngo association political_party religion foundation charity gongo")),
    ("arsim", "arsim", "office", values("educational_institution")),
    ("magazinim", "magazinim", "office", values("logistics courier")),
    ("zyra-sherbime", "agjenci-udhetimi", "office", values("travel_agent travel_agency guide")),
    ("zyra-sherbime", "financa", "office", values("insurance financial accountant tax_advisor")),
    ("zyra-sherbime", "zyra", "office", None),
    ("kulture-sport", "kulture", "tourism", values("museum gallery zoo theme_park")),
    ("kulture-sport", "argetim", "leisure", values("beach_resort water_park amusement_arcade adult_gaming_centre marina")),
    ("kulture-sport", "sport", "leisure", values("fitness_centre sports_centre sports_hall stadium")),
]
KEYS = sorted({r[2] for r in RULES})
# Land as OpenStreetMap maps it: column → landuse values
LAND = {
    "toke_industriale_km2": values("industrial"),
    "toke_tregtare_km2": values("commercial retail"),
    "serra_km2": values("greenhouse_horticulture"),
    "gurore_km2": values("quarry"),
}
BUILDINGS = {"ndertesa_industriale": values("industrial"), "ndertesa_magazina": values("warehouse"),
             "ndertesa_tregtare": values("commercial retail office")}


def classify(t):
    if t.get("disused") == "yes" or t.get("abandoned") == "yes":
        return None
    for group, sub, key, vals in RULES:
        v = (t.get(key) or "").split(";")[0].strip()
        if v and (vals is None or v in vals):
            return (group, sub) if group else None
    return None


# ------------------------------------------------------------------------------------------------ reading

def extract(layer):
    out = CACHE / f"{layer}.geojsonl"
    if out.exists() and out.stat().st_mtime >= PBF.stat().st_mtime:
        return out
    conf = CACHE / "osmconf.ini"
    attrs = ",".join(["name", "building", *KEYS])
    conf.write_text(
        "closed_ways_are_polygons=aeroway,amenity,boundary,building,craft,healthcare,historic,industrial,landuse,leisure,"
        "man_made,natural,office,place,power,shop,sport,tourism\ntags_format=json\n"
        + "".join(f"[{la}]\nosm_id=yes\n{'osm_way_id=yes' if la == 'multipolygons' else ''}\nattributes={attrs}\nall_tags=yes\n"
                  for la in ("points", "multipolygons")))
    where = " OR ".join([f"{k} IS NOT NULL" for k in KEYS] + [f"building IN ({','.join(repr(v) for vs in BUILDINGS.values() for v in sorted(vs))})"])
    out.unlink(missing_ok=True)
    subprocess.run(["ogr2ogr", "-f", "GeoJSONSeq", "-lco", "RS=NO", "-oo", f"CONFIG_FILE={conf}", "--config",
                    "OSM_MAX_TMPFILE_SIZE", "2000", "-where", where, str(out), str(PBF), layer], check=True)
    return out


def tags(p):
    t = {k: v for k, v in p.items() if isinstance(v, str)}
    a = p.get("all_tags")
    t.update(json.loads(a) if isinstance(a, str) else a or {})
    return t


def norm(s):
    s = unicodedata.normalize("NFD", (s or "").lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if not unicodedata.combining(c)))


def valid(g):
    g = shape(g)
    return g if g.is_valid else make_valid(g)


def metres(lat):
    return 111320 * math.cos(math.radians(lat)), 110574


def km2(g):
    if g.is_empty:
        return 0.0
    kx, ky = metres(g.centroid.y)
    return g.area * kx * ky / 1e6


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    if not PBF.exists():
        print("downloading", URL)
        urllib.request.urlretrieve(URL, PBF)

    # Bashki and units
    munis = {}
    for line in (ROOT / ".cache/al-admin.geojsonl").open():
        f = json.loads(line)
        t = tags(f["properties"])
        if t.get("admin_level") == "7" and t.get("name", "").startswith("Bashkia "):
            name = t.get("name:sq", t["name"]).removeprefix("Bashkia ")
            munis[slugify(name)] = (name, valid(f["geometry"]))
    slugs = sorted(munis)
    known = {c["slug"] for c in json.loads((ROOT / "data/generated/national.json").read_text())["cities"]}
    assert set(slugs) == known, set(slugs) ^ known
    mtree = STRtree([munis[s][1] for s in slugs])
    units = {s: [(u["slug"], u["name"], u["kind"], valid(u["geometry"])) for u in json.loads((ROOT / f"public/data/cities/{s}.json").read_text())["units"]]
             for s in slugs}
    population = {r["place"]: int(float(r["value"])) for r in csv.DictReader((ROOT / "data/generated/layers/facts.csv").open())
                  if r["variable"] == "population.total" and r["source"] == "census-2023"}

    def bashki(pt):
        i = mtree.query(pt, predicate="within")
        return slugs[i[0]] if len(i) else None

    # Objects
    pois, land, buildings = [], defaultdict(list), defaultdict(Counter)
    for layer in ("multipolygons", "points"):
        for line in extract(layer).open():
            f = json.loads(line)
            t = tags(f["properties"])
            if not f["geometry"]:
                continue
            c = classify(t)
            cols = [k for k, v in LAND.items() if t.get("landuse") in v] if layer == "multipolygons" else []
            bcol = next((k for k, v in BUILDINGS.items() if t.get("building") in v), None) if layer == "multipolygons" else None
            if not (c or cols or bcol):
                continue
            g = valid(f["geometry"])
            for k in cols:
                land[k].append(g)
            pt = g if g.geom_type == "Point" else g.representative_point()
            m = bashki(pt)
            if not m:
                continue  # Kosovo, Greece … at the edge of the extract
            if bcol:
                buildings[m][bcol] += 1
            if c:
                pois.append({"group": c[0], "sub": c[1], "name": norm(t.get("name")), "pt": pt, "geom": g, "muni": m})
    raw = len(pois)

    # One business mapped twice, as an area and as a point: same group and name within 100 m, or an area holding a point of
    # the same subtype where one of the two has no name. Different businesses inside a mall stay.
    tree = STRtree([p["geom"] for p in pois])
    dropped = set()
    for i, p in enumerate(pois):
        if i in dropped:
            continue
        kx, ky = metres(p["pt"].y)
        near = tree.query(box(p["pt"].x - 100 / kx, p["pt"].y - 100 / ky, p["pt"].x + 100 / kx, p["pt"].y + 100 / ky))
        for j in near:
            q = pois[j]
            if j == i or j in dropped or q["group"] != p["group"]:
                continue
            dist = math.hypot((p["pt"].x - q["pt"].x) * kx, (p["pt"].y - q["pt"].y) * ky)
            if p["name"] and p["name"] == q["name"] and dist <= 100:
                dropped.add(int(j))
            elif q["geom"].geom_type == "Point" != p["geom"].geom_type and p["sub"] == q["sub"] and not (p["name"] and q["name"]) and p["geom"].contains(q["pt"]):
                dropped.add(int(j))
    pois = [p for i, p in enumerate(pois) if i not in dropped]

    for p in pois:
        us = units[p["muni"]]
        p["unit"] = min(us, key=lambda u: u[3].distance(p["pt"]))[0] if us else ""

    # Tables
    nat = Counter(p["group"] for p in pois)
    nat_econ = sum(nat[g] for g in ECON)
    by_m, by_u = defaultdict(Counter), defaultdict(Counter)
    for p in pois:
        by_m[p["muni"]][p["group"]] += 1
        by_u[p["muni"], p["unit"]][p["group"]] += 1

    subs = Counter((p["group"], p["sub"]) for p in pois)
    with (HERE / "kategorite.csv").open("w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["grupi", "emri", "nenlloji", "klasa_ibc", "ekonomi", "etiketat_osm", "numri"])
        for g, (label, ibc, econ) in GROUPS.items():
            for (gg, sub), n in sorted(subs.items(), key=lambda x: -x[1]):
                if gg == g:
                    rules = "; ".join(f"{k}={'|'.join(sorted(v)) if v else '* (të tjerat)'}" for a, b, k, v in RULES if (a, b) == (g, sub))
                    w.writerow([g, label, sub, ibc, "po" if econ else "jo", rules, n])

    def specialisation(c):
        """Groups whose share of the economy is at least 1.5 times the national share, with 10 points or more."""
        total = sum(c[g] for g in ECON)
        lq = {g: (c[g] / total) / (nat[g] / nat_econ) for g in ECON if total and c[g] >= 10}
        return ";".join(f"{g} ({v:.1f}×)" for g, v in sorted(lq.items(), key=lambda x: -x[1]) if v >= 1.5)

    register = {x["bashkia"]: int(x["ndermarrje_2025"]) for x in csv.DictReader((ROOT / "data/sources/ekonomia/ndermarrjet.csv").open())}
    land_tree = {k: (gs, STRtree(gs)) for k, gs in land.items()}
    with (HERE / "bashkite.csv").open("w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["bashkia", "emri", "popullsia_2023", "ekonomi", "ekonomi_per_1000", "ndermarrje_2025", "pika_per_100_ndermarrje", *GROUPS, *[f"{g}_pct" for g in ECON], "specializimi", *LAND, *BUILDINGS])
        for s in slugs:
            c, outline = by_m[s], munis[s][1]
            econ, pop = sum(c[g] for g in ECON), population.get(s)
            areas = []
            for k in LAND:
                gs, tr = land_tree[k]
                areas.append(round(km2(unary_union([gs[i].intersection(outline) for i in tr.query(outline, predicate="intersects")])), 2))
            w.writerow([s, munis[s][0], pop or "", econ, round(econ / pop * 1000, 1) if pop else "", register[s], round(100 * (econ - c["nxjerrje"]) / register[s]), *[c[g] for g in GROUPS],
                        *[round(100 * c[g] / econ, 1) if econ else "" for g in ECON], specialisation(c), *areas, *[buildings[s][b] for b in BUILDINGS]])
    with (HERE / "njesite.csv").open("w", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["njesia", "emri", "bashkia", "lloji", "ekonomi", *GROUPS])
        for s in slugs:
            for slug, name, kind, _ in units[s]:
                c = by_u[s, slug]
                w.writerow([f"{s}/{slug}", name, munis[s][0], kind, sum(c[g] for g in ECON), *[c[g] for g in GROUPS]])

    # Areas: 500 m cells, by what is in them
    kx, ky = metres(41.15)
    dx, dy = 500 / kx, 500 / ky
    cells = defaultdict(list)
    for p in pois:
        if p["group"] in ECON:
            cells[math.floor(p["pt"].x / dx), math.floor(p["pt"].y / dy)].append(p)
    ind, ind_tree = land_tree["toke_industriale_km2"]
    cand = set(k for k, v in cells.items() if len(v) >= 5)
    for g in ind:
        x0, y0, x1, y1 = g.bounds
        cand |= {(i, j) for i in range(math.floor(x0 / dx), math.floor(x1 / dx) + 1) for j in range(math.floor(y0 / dy), math.floor(y1 / dy) + 1)}
    KIND = {"tregti": "tregtare", "ushqim-pije": "bare-restorante", "akomodim": "turistike", "zyra-sherbime": "zyra-sherbime",
            "automjete": "automjete", "prodhim": "industriale", "magazinim": "industriale", "nxjerrje": "nxjerrje"}
    feats = []
    for i, j in sorted(cand):
        b = box(i * dx, j * dy, (i + 1) * dx, (j + 1) * dy)
        share = unary_union([ind[k].intersection(b) for k in ind_tree.query(b, predicate="intersects")]).area / b.area
        ps = cells.get((i, j), [])
        n = Counter(KIND[p["group"]] for p in ps)
        top = n.most_common(1)[0] if n else ("", 0)
        if share >= 0.25:
            kind = "industriale"
        elif len(ps) < 5:
            continue
        else:
            kind = top[0] if top[1] >= len(ps) / 2 else "e-perzier"
        m = Counter(p["muni"] for p in ps).most_common(1)[0][0] if ps else bashki(b.centroid)
        if not m:
            continue
        feats.append({"type": "Feature", "properties": {"bashkia": m, "lloji": kind, "pika": len(ps), **{g: sum(p["group"] == g for p in ps) for g in ECON},
                      "toke_industriale_pct": round(100 * share)},
                      "geometry": {"type": "Polygon", "coordinates": [[[round(x, 5), round(y, 5)] for x, y in b.exterior.coords]]}})
    (HERE / "zonat.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False, separators=(",", ":")))

    print(f"{raw} objects, {len(dropped)} duplicates dropped, {len(pois)} points; {nat_econ} economic")
    print(dict(nat))
    print(len(feats), "cells", Counter(f["properties"]["lloji"] for f in feats))


if __name__ == "__main__":
    main()
