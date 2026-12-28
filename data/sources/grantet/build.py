#!/usr/bin/env python3
"""EU co-operation projects with an Albanian bashki as partner, from keep.eu (Interreg and IPA CBC) -> projektet.csv.

    python3 data/sources/grantet/build.py            use the copies in .cache/grantet/, download what is missing
    python3 data/sources/grantet/build.py --refresh  download everything again

One row per bashki and project. `shuma_bashkise` is the partner's own budget, own contribution included; empty when keep.eu
does not give it. Titles in Albanian are written by hand in titujt.csv.
"""
import csv, json, re, sys, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
CACHE = ROOT / '.cache' / 'grantet'
API = 'https://keep.eu/api/'
WORKERS = 6

# Old communes and districts, by the bashki they are part of since 2015; and names keep.eu spells its own way.
ALIASES = {'bushat': 'vau-dejes', 'aliko': 'finiq', 'liqenas': 'pustec', 'voskopoja': 'korce', 'xarre': 'konispol', 'orikum': 'vlore',
           'pogon': 'dropull', 'korca': 'korce', 'lezha': 'lezhe', 'shkodra': 'shkoder', 'tirana': 'tirane', 'vlora': 'vlore', 'kolonje': 'kolonje',
           'gjirokastra': 'gjirokaster', 'saranda': 'sarande', 'delvina': 'delvine', 'himara': 'himare', 'himares': 'himare', 'tepelena': 'tepelene',
           'mirdita': 'mirdite', 'puka': 'puke', 'tropoja': 'tropoje', 'divjaka': 'divjake', 'selenica': 'selenice', 'rrogozhina': 'rrogozhine',
           'libohoves': 'libohove', 'libohova': 'libohove'}
IS_TOWN_HALL = re.compile(r'municipal|bashkia|komuna|njesia bashkiake|city of durres')
NOT_TOWN_HALL = re.compile(r'association|associat|bashkimi|institut|union|assist|biznes')


def plain(s):
    return re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()).strip()


def call(path, body=None):
    req = urllib.request.Request(API + path, json.dumps(body).encode() if body else None,
                                 {'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (open data import)'})
    return json.load(urllib.request.urlopen(req, timeout=60))


def cached(name, get):
    f = CACHE / name
    if not f.exists() or '--refresh' in sys.argv:
        data = get()
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(data, ensure_ascii=False))
    return json.loads(f.read_text())


def partners():
    page = lambda n: call(f'search/partners/?page={n}', {'partners': {'type': [], 'status': [], 'countries': [], 'nuts': [{'id': 'AL'}]}})
    first = page(1)
    with ThreadPoolExecutor(WORKERS) as pool:
        rest = pool.map(page, range(2, first['total_pages'] + 1))
        return first['results'] + [p for r in rest for p in r['results']]


def names(p):
    return f"{p.get('name') or ''} {((p.get('translations') or {}).get('en') or {}).get('name_translated') or ''}"


def bashki_of(p, slugs):
    text = plain(names(p))
    if not text or NOT_TOWN_HALL.search(text) or not (IS_TOWN_HALL.search(text) or text == 'malesi e madhe'):
        return None
    padded = f' {text} '
    for alias, slug in ALIASES.items():
        if f' {alias} ' in padded:
            return slug
    hits = [s for s in slugs if f" {s.replace('-', ' ')} " in padded]
    return max(hits, key=len) if hits else None


def main():
    slugs = [c['slug'] for c in json.loads((ROOT / 'data/generated/national.json').read_text())['cities']]
    all_partners = cached('partners.json', partners)
    town_halls = {p['id']: b for p in all_partners if (b := bashki_of(p, slugs))}
    missed = [names(p).strip() for p in all_partners if p['id'] not in town_halls and IS_TOWN_HALL.search(plain(names(p)))]
    ids = sorted({q['id'] for p in all_partners if p['id'] in town_halls for q in p.get('projects') or []})
    with ThreadPoolExecutor(WORKERS) as pool:
        projects = list(pool.map(lambda i: cached(f'projects/{i}.json', lambda: call(f'project/{i}/')), ids))
    titles = {r['projekti']: r['titulli_sq'] for r in csv.DictReader((HERE / 'titujt.csv').open())} if (HERE / 'titujt.csv').exists() else {}

    rows = {}
    for p in projects:
        for s in p['partnerships']:
            slug = town_halls.get(s['partner']['id'])
            if not slug:
                continue
            key, amount = (slug, p['id']), round(float(s['total_budget'])) if s.get('total_budget') and float(s['total_budget']) > 0 else ''
            if key in rows:  # two offices of the same bashki in one project
                if amount != '':
                    rows[key]['shuma_bashkise'] = (rows[key]['shuma_bashkise'] or 0) + amount
                continue
            en = (p.get('translations') or {}).get('en') or {}
            rows[key] = {
                'bashkia': slug, 'projekti': p['id'], 'shkurtimi': (p['acronym'] or '').strip(), 'titulli': ' '.join((en.get('name') or '').split()),
                'titulli_sq': titles.get(str(p['id']), ''), 'programi': p['programme']['title'], 'fillimi': p['start_date'] or '', 'mbarimi': p['end_date'] or '',
                'gjendja': {'closed': 'mbyllur', 'ongoing': 'ne-zbatim'}[p['status']], 'roli': 'drejtues' if s['type'] == 'lead' else 'partner',
                'shuma_bashkise': amount, 'buxheti_projektit': round(float(p['total_budget'])) if p.get('total_budget') and float(p['total_budget']) > 0 else '',
                'temat': ';'.join(str(t['title']) for t in p['themes']), 'burimi': f"https://keep.eu/projects/{p['id']}/",
            }
    out = sorted(rows.values(), key=lambda r: (r['bashkia'], r['fillimi'], r['projekti']))
    with (HERE / 'projektet.csv').open('w', newline='') as f:
        w = csv.DictWriter(f, list(out[0]), lineterminator='\n')
        w.writeheader()
        w.writerows(out)
    got = {r['bashkia'] for r in out}
    print(f"{len(out)} rows, {len(ids)} projects, {len(got)} bashki, {sum(r['shuma_bashkise'] != '' for r in out)} with an amount")
    print('without a project:', ', '.join(s for s in slugs if s not in got))
    print('named like a town hall, not used:', ' | '.join(missed))
    print('without an Albanian title:', len({r['projekti'] for r in out if not r['titulli_sq']}))


if __name__ == '__main__':
    main()
