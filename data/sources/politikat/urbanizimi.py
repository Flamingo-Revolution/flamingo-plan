#!/usr/bin/env python3
"""INSTAT's Degree of Urbanisation of the 373 old local units, matched to today's administrative units → njesite-urbanizimi.csv.

    python3 data/sources/politikat/urbanizimi.py <local-administrative-units-by-degree-of-urbanisation.xlsx>

The workbook: https://www.instat.gov.al/media/2816/ (census 2011, 1 km² grid). Run from the root of the repository.
Population of a unit is the one on OpenStreetMap (mostly census 2011), used only as a weight inside its bashki; where there is none
it is estimated from what is left of the bashki's 2023 census total (`vleresim`)."""
import collections, csv, html, re, sys, unicodedata, zipfile

CLASS = {'D': 'qytet', 'E': 'ndermjetem', 'F': 'rural'}
# Units whose name is spelled otherwise in the workbook; `district:name` where the name alone is not enough.
SPELLED = dict(x.split('=') for x in '''diber/tomin=qendertomin diber/muhurr=fushemuhur divjake/remas=rremas durres/katundi-i-ri=katundiri
durres/rashbull=rrashbull elbasan/zavaline=zavalin elbasan/funar=funare fier/mbrostar-ura=mbrostar has/fajze=fajza himare/hore-vranisht=vranisht
kavaje/helmas=helmes kolonje/qender-erseke=kolonje:qender kolonje/qender-leskovik=kolonje:qender korce/qender-bulgarec=korce:qender
kruje/thumane=koderthumane kukes/ujmisht=ujemisht lezhe/balldren=balldreniri libohove/zagorie=zagori librazhd/librazhd-qender=librazhd:qender
mallakaster/qender-dukas=mallakaster:qender memaliaj/memaliaj-fshat=fshatmemaliaj mirdite/kthelle=kthjelle patos/zharrez=zharres
permet/qender-piskove=permet:qender pogradec/udenisht=hudenisht pustec/pustec=liqenas skrapar/qender-skrapar=skrapar:qender
tepelene/qender-tepelene=tepelene:qender tirane/krrabe=kerrabe vau-dejes/vau-dejes=vauidejes vlore/qender-vlore=vlore:qender'''.split())
DISTRICT = {'belsh': 'elbasan', 'cerrik': 'elbasan', 'fushe-arrez': 'puke', 'klos': 'mat', 'malesi-e-madhe': 'malesiemadhe'}
# How much smaller the 2023 census is than the population of the units, on average; used only for the estimates.
SHRUNK = 0.8


def key(s):
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())


def workbook(path):
    z = zipfile.ZipFile(path)
    text = [html.unescape(''.join(re.findall(r'<t[^>]*>([^<]*)', x))) for x in re.findall(r'<si>(.*?)</si>', z.read('xl/sharedStrings.xml').decode(), re.S)]
    out, district = collections.defaultdict(list), ''
    for row in re.findall(r'<row.*?</row>', z.read('xl/worksheets/sheet1.xml').decode(), re.S)[1:]:
        c = {}
        for attrs, v in re.findall(r'<c ([^>]*?)(?:/>|>(?:<f[^>]*>.*?</f>|<f[^>]*/>)?<v>([^<]*)</v></c>)', row):
            if v:
                c[re.search(r'r="([A-Z]+)', attrs)[1]] = text[int(v)] if 't="s"' in attrs else v
        district = c.get('B', district)
        marked = [k for k in CLASS if c.get(k, '').strip().lower() == 'x']
        if c.get('C') and marked:
            out[key(c['C'])].append((key(district), CLASS[marked[0]]))
    return out


def main(path):
    lau = workbook(path)
    units = collections.defaultdict(list)
    for r in csv.DictReader(open('data/generated/layers/places.csv')):
        if r['level'] == 'unit':
            units[r['parent']].append(r)
    pop = {r['place']: float(r['value']) for r in csv.DictReader(open('data/generated/layers/facts.csv')) if r['variable'] == 'population.total' and r['value']}
    rows = []
    for bashki, own in sorted(units.items()):
        whole = bashki in ('tirane', 'kamez')  # their neighbourhoods were one unit each, both a city
        left = [u['id'] for u in own if u['id'] not in pop]
        rest = max(0, pop[bashki] / (1 if whole else SHRUNK) - sum(pop[u['id']] for u in own if u['id'] in pop)) / max(1, len(left))
        for u in own:
            if whole and ('/njesia' in u['id'] or u['id'] == 'kamez/bathore'):
                found = {'qytet'}
            else:
                name, district = SPELLED.get(u['id'], key(u['name'])), DISTRICT.get(bashki, bashki)
                if ':' in name:
                    district, name = name.split(':')
                same = lau.get(name, [])
                found = {c for d, c in same if d == district} or {c for _, c in same}
            if len(found) != 1:
                sys.exit(f"{u['id']}: {len(found)} classes in the workbook")
            rows.append([u['id'], found.pop(), round(pop.get(u['id'], rest)), 'vleresim' if u['id'] in left else 'osm'])
    with open('data/sources/politikat/njesite-urbanizimi.csv', 'w', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows([['njesia', 'klasa', 'popullsia', 'burimi_i_popullsise'], *rows])
    print(len(rows), 'units', collections.Counter(r[1] for r in rows))


main(sys.argv[1])
