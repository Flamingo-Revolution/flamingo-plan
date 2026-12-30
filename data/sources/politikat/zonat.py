#!/usr/bin/env python3
"""Fetch the boundary of every area with European proposals into zonat.geojson (OpenStreetMap, standard library only).

    python3 data/sources/politikat/zonat.py

The area is the one the race was for: usually the municipality, elsewhere a whole region or one municipality of a city
(`ZONA`). A new city in data/politikat.csv needs its OpenStreetMap relation id here; without it the map lists the city
but cannot draw it.
"""
import csv
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
OSM = {
    'Amsterdam': 47811, 'Antwerp': 59518, 'Athens': 1370736, 'Barcelona': 347950, 'Basel': 1699639, 'Belgrade': 13022323,
    'Berlin': 62422, 'Bilbao': 339549, 'Birmingham (West Midlands)': 6965187, 'Bologna': 43172, 'Bordeaux': 105270,
    'Bratislava': 1702499, 'Brussels': 20113191, 'Bucharest': 377733, 'Budapest': 37244, 'Cologne': 62578,
    'Copenhagen': 2192363, 'Dublin': 1109531, 'Durrës': 1249871, 'Florence': 42602, 'Frankfurt': 62400, 'Gdańsk': 2723259,
    'Geneva': 1685488, 'Ghent': 897671, 'Gothenburg': 935611, 'Hamburg': 62782, 'Helsinki': 34914,
    'Istanbul (transcontinental)': 223474, 'Kraków': 2768921, 'Lille': 58404, 'Limerick (City and County)': 334898,
    'Lisbon': 5400890, 'Liverpool (City Region)': 14210056, 'Ljubljana': 1675898, 'London': 175342, 'Luxembourg': 407489,
    'Lyon': 120965, 'Madrid': 5326784, 'Malmö': 935416, 'Manchester (Greater Manchester)': 88084, 'Marseille': 76469,
    'Milan': 44915, 'Munich': 62428, 'Málaga': 340746, 'Naples': 40767, 'Nicosia': 17716182, 'Oslo': 406091, 'Paris': 7444,
    'Podgorica': 2319360, 'Porto': 3372453, 'Prague': 435514, 'Pristina': 1332181, 'Riga': 13048688, 'Rome': 41485,
    'Rotterdam': 324431, 'Sarajevo (Centar municipality)': 2528180, 'Seville': 342563, 'Skopje': 2439740, 'Sofia': 1739543,
    'Stockholm': 398021, 'Tallinn': 2164745, 'The Hague': 192736, 'Thessaloniki': 1770680, 'Tirana': 1250113, 'Turin': 43992,
    'Utrecht': 419203, 'Valencia': 344953, 'Vienna': 109166, 'Vilnius': 1529146, 'Warsaw': 336075, 'Wrocław': 451516,
    'Zagreb': 226224, 'Zurich': 1682248,
    'Vila do Conde': 3892769, 'Lagoa (Azores)': 7540360, 'Ponta Delgada': 7540361, 'Lagos': 5404104,
    'Torres Vedras': 2897146, 'Funchal': 8421413, 'Rivas-Vaciamadrid': 343293, 'Galapagar': 345007,
    'Castilleja de la Cuesta': 346152, 'Gijón': 345576, 'Lecco': 46229, 'Volterra': 42425,
    'Genzano di Roma': 41478, 'Monterotondo': 41752, 'Mönchengladbach': 62410, 'Ingolstadt': 62381,
    'Enfield': 51841, 'Struga': 2603188, 'Želino': 2615107, 'Sisak': 8778895,
    'Koprivnica': 8448027,
    'Castiglione del Lago': 42285, 'Osimo': 42452, 'Hackney': 51806, 'Southwark': 8450265,
    'Birmingham': 162378, 'Aalborg': 2099194, 'Düsseldorf': 62539, 'Trondheim': 10143487, 'Bergen': 404159, 'Bern': 1682378,
    'Genoa': 44875, 'Uppsala': 305455, 'Camden': 51827, 'Westminster': 51781, 'Toulouse': 35738, 'Groningen': 409862,
    'Wiesbaden': 62496, 'Stuttgart': 62375, 'Odense': 2178124, 'Lambeth': 184710, 'Bristol': 57539, 'Graz': 34719,
    'Braga': 4115866, 'Coimbra': 5379538,
    'Southampton': 127864, 'Nottingham': 123292, 'Trieste': 179180, 'Alghero': 40581, 'Greifswald': 62363, 'La Rochelle': 117858,
    'Santurtzi': 348916, 'Barakaldo': 340585, 'Stavanger': 10150658, 'Het Hogeland': 9172188, 'Heerlen': 406105, 'Kerkrade': 406420,
    'Ventimiglia': 42680, 'Gorizia': 179075, 'Irun': 346782, 'Halden': 406075, 'Westerwolde': 7857979,
    'Chinchilla de Montearagón': 346063, 'Béjar': 341206, 'Albacete': 346317, 'Todi': 42137, 'Sondershausen': 2389105, 'Heidelberg': 62487,
    'Livorno': 42481, 'Martinsicuro': 42193, 'Fano': 42616, 'Rostock': 62405, 'Kristiansand': 10152440, 'Tromsø': 407754, 'Setúbal': 5401851,
    'Flensburg': 27020, 'Ceuta': 1154756, 'Jimena de la Frontera': 342096, 'Villena': 345862, 'Dronten': 408114, 'Menameradiel': 7857977,
    'Hoeksche Waard': 9172183, 'Haarlemmermeer': 443890, 'Vijfheerenlanden': 9172184, 'Hollands Kroon': 1946377,
    'Shkodër': 1248284, 'Lezhë': 1248922, 'Elbasan': 7688953, 'Korçë': 1252572, 'Dibër': 1249536, 'Kavajë': 7695868, 'Fier': 1251513,
    'Vlorë': 1255543, 'Has': 7691237, 'Himarë': 7699110, 'Sarandë': 1255520, 'Delvinë': 1255540, 'Kukës': 1248555,
    'Librazhd': 7688879, 'Pogradec': 1252573, 'Shijak': 7695818, 'Kuçovë': 7689966, 'Lushnjë': 1251494, 'Vau i Dejës': 7690962,
    'Prizren': 1332193, 'Istog': 1332163, 'Kamenica': 1332162, 'Lipjan': 1332188, 'Peja': 1332187, 'South Mitrovica': 1332167,
    'Obiliq': 1332178, 'Skenderaj': 1332183, 'Gračanica': 6901830, 'Bitola': 2598354, 'Vinica': 2583460, 'Petrovec': 2460743,
    'Demir Hisar': 2598353,
    'Gjakova': 1332169, 'Rahovec': 1332196, 'Klina': 1332179, 'Ferizaj': 1332192, 'Gjilan': 1332172, 'Fushë Kosovë': 1332190,
    'Vushtrri': 1332164, 'Suhareka': 1332166, 'Shtime': 1332175, 'Podujevë': 1332182, 'Malishevë': 1332165, 'Dragash': 1332198,
    'Hani i Elezit': 1332197, 'Kaçanik': 1332180, 'Deçan': 1332170, 'Tetovo': 2615182, 'Gostivar': 2615530, 'Čair (Skopje)': 2433521,
    'Karpoš (Skopje)': 2440380, 'Strumica': 2591087, 'Prilep': 2593112, 'Kavadarci': 2577610, 'Štip': 2580154, 'Negotino': 2577657,
    'Radoviš': 2588938, 'Pehčevo': 2583788, 'Krujë': 1249877, 'Kurbin': 1248920, 'Vorë': 7695870, 'Rrogozhinë': 7695869,
    'Comacchio': 43410, 'Terracina': 41209, 'Butjadingen': 548618, 'Borkum': 932092, 'Norden': 898195, 'Langeoog': 1187509,
    'Wilhelmshaven': 62444, 'Lochem': 416833, 'Vordingborg': 2171256, 'Norddjurs': 1926320, 'Olhão': 5404222,
    'Giżycko': 2979018, 'Leśna': 2993693, 'Timișoara': 6927733, 'Baia Mare': 10743062, 'Botoșani': 6661741,
    'Merate': 45722, 'Asti': 43724, 'Argostoli': 13234674, 'Massy': 29251,
}
# Where the race was not for one ordinary city municipality.
ZONA = {
    'Basel': 'Kantoni Basel-Stadt', 'Birmingham (West Midlands)': 'Rajoni West Midlands',
    'Istanbul (transcontinental)': 'Gjithë provinca e Stambollit', 'Limerick (City and County)': 'Qyteti dhe qarku i Limerick-ut',
    'Liverpool (City Region)': 'Rajoni Liverpool City Region', 'London': 'Londra e Madhe (Greater London)',
    'Manchester (Greater Manchester)': 'Rajoni Greater Manchester', 'Sarajevo (Centar municipality)': 'Vetëm bashkia Centar, jo gjithë Sarajeva',
    'Menameradiel': 'Sot pjesë e bashkisë Waadhoeke, që duket në hartë',
}


AGENT = {'User-Agent': 'boundary-lookup/1.0'}
STEP = 0.001  # degrees: how far a simplified border may move


def simple(line):
    """Douglas-Peucker."""
    (x1, y1), (x2, y2) = line[0], line[-1]
    n = math.hypot(x2 - x1, y2 - y1)
    far = [abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / n if n else math.hypot(x - x1, y - y1) for x, y in line]
    i = max(range(len(line)), key=far.__getitem__)
    return simple(line[:i + 1])[:-1] + simple(line[i:]) if far[i] > STEP else [line[0], line[-1]]


def overpass(relation):
    """The outer border of a relation that Nominatim does not have (Greater Manchester): its lines joined into rings."""
    q = urllib.parse.urlencode({'data': f'[out:json][timeout:40];relation({relation});out geom;'}).encode()
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', data=q, headers=AGENT)
    e = json.load(urllib.request.urlopen(req, timeout=60))['elements'][0]
    lines = [[(p['lon'], p['lat']) for p in m['geometry']] for m in e['members'] if m['role'] == 'outer' and m.get('geometry')]
    rings = []
    while lines:
        ring = lines.pop()
        while math.dist(ring[0], ring[-1]) > STEP:  # the OSM outline has a gap of some metres
            i = min(range(len(lines)), key=lambda i: min(math.dist(ring[-1], lines[i][0]), math.dist(ring[-1], lines[i][-1])))
            x = lines.pop(i)
            x = x if math.dist(ring[-1], x[0]) <= math.dist(ring[-1], x[-1]) else x[::-1]
            if math.dist(ring[-1], x[0]) > STEP:
                raise SystemExit(f'relation {relation}: the border is broken')
            ring += x
        ring[-1] = ring[0]
        rings.append([simple(ring)])
    big = max(rings, key=lambda r: len(r[0]))[0]
    return {'display_name': e['tags']['name'], 'lon': (min(p[0] for p in big) + max(p[0] for p in big)) / 2,
            'lat': (min(p[1] for p in big) + max(p[1] for p in big)) / 2, 'geojson': {'type': 'MultiPolygon', 'coordinates': rings}}


def rounded(c):
    return [round(c[0], 4), round(c[1], 4)] if isinstance(c[0], (int, float)) else [rounded(x) for x in c]


def main():
    with (HERE.parents[1] / 'politikat.csv').open(encoding='utf-8', newline='') as f:
        states = {r['qyteti']: r['shteti'] for r in csv.DictReader(f) if r['lloji'] == 'evrope'}
    for c in sorted(set(states) - set(OSM)):
        print(f'! {c}: no OpenStreetMap id, not on the map')
    found, ids = {}, sorted(set(OSM.values()))
    for i in range(0, len(ids), 40):
        q = urllib.parse.urlencode({'osm_ids': ','.join(f'R{x}' for x in ids[i:i + 40]), 'format': 'jsonv2',
                                    'polygon_geojson': 1, 'polygon_threshold': STEP, 'accept-language': 'en'})
        req = urllib.request.Request('https://nominatim.openstreetmap.org/lookup?' + q, headers=AGENT)
        found |= {h['osm_id']: h for h in json.load(urllib.request.urlopen(req, timeout=60))}
        time.sleep(1.5)
    features = []
    for city in sorted(set(states) & set(OSM)):
        h = found.get(OSM[city]) or overpass(OSM[city])
        if 'Polygon' not in h['geojson']['type']:
            raise SystemExit(f'{city}: relation {OSM[city]} has no boundary')
        features.append({'type': 'Feature', 'properties': {
            'qyteti': city, 'shteti': states[city], 'zona': ZONA.get(city, ''), 'osm': f'relation/{OSM[city]}', 'emri_osm': h['display_name'],
            'qendra': rounded([float(h['lon']), float(h['lat'])]),
        }, 'geometry': {'type': h['geojson']['type'], 'coordinates': rounded(h['geojson']['coordinates'])}})
    body = ',\n'.join(json.dumps(f, ensure_ascii=False, separators=(',', ':')) for f in features)
    (HERE / 'zonat.geojson').write_text('{"type":"FeatureCollection","features":[\n' + body + '\n]}\n', encoding='utf-8')
    print(f'zonat.geojson: {len(features)} areas')


if __name__ == '__main__':
    main()
