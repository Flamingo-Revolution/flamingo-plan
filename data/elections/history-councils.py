#!/usr/bin/env python3
"""
Imports into data/elections/keshillat.csv the municipal council of each of the 61 bashki after the 2015, 2019 and
2023 elections, as seats per side. The CSV is then fixed by hand: this script is for the first import only, and
replaces the file only with --overwrite. Seats per side come from the English Wikipedia articles (raw wikitext, saved as en<year>.txt in the folder
given as the first argument):
  2015  2015 Albanian local elections, oldid 1384879819, "Council seat election results"
  2019  2019 Albanian local elections, oldid 1374617976, "Results" (2019 was boycotted by PD and LSI)
  2023  2023 Albanian local elections, oldid 1384880636, "Municipal council results"
Coalitions count for the party that led them, as for 2003–2011: ASHE for PS, APPD for PD, except that LSI's seats in
ASHE (2015) count apart, under the others, as LSI's mayors do on the site. In 2023 PD ran split, as
Bashkë Fitojmë and as PD: both count for PD. It also prints the mayors these articles give, to check them against the
Mandatet tab. Run: python3 data/elections/history-councils.py <folder> [--overwrite]
"""
import json, re, sys, unicodedata
from pathlib import Path

src = Path(sys.argv[1])
root = Path(__file__).resolve().parents[2]

def write_csv(path, header, rows):
    """The CSV is edited by hand after the first import: never replace it without --overwrite."""
    if path.exists() and '--overwrite' not in sys.argv:
        sys.exit(f'{path} exists and may hold fixes made by hand. Rerun with --overwrite to replace it, then review the diff.')
    import csv
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(header); w.writerows(rows)

def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))

cities = [json.loads(p.read_text())['city'] for p in (root / 'data/generated/cities').glob('*.json')]
by_name = {norm(c['name']): c['slug'] for c in cities}
alias = {'urav ajgurore': 'dimal', 'uravajgurore': 'dimal', 'kucova': 'kucove', 'vauidejes': 'vau-dejes', 'fushearrez': 'fushe-arrez',
         'malesiamadhe': 'malesi-e-madhe', 'malesiemadhe': 'malesi-e-madhe', 'gjirokastra': 'gjirokaster', 'korca': 'korce',
         'vlora': 'vlore', 'shkodra': 'shkoder', 'durresi': 'durres', 'elbasani': 'elbasan', 'fieri': 'fier', 'saranda': 'sarande',
         'perrenjas': 'prrenjas', 'tepelena': 'tepelene', 'tirana': 'tirane', 'kavaja': 'kavaje', 'lushnja': 'lushnje', 'lezha': 'lezhe', 'kukesi': 'kukes', 'permeti': 'permet'}

def slug_of(cell: str):
    for target, text in re.findall(r'\[\[([^|\]]*)(?:\|([^\]]*))?\]\]', cell):
        for name in (text, target):
            k = norm(re.sub(r'\(.*?\)|County|municipality', '', name or ''))
            if k in by_name: return by_name[k]
            if k in alias: return alias[k]
    k = norm(re.sub(r'<.*?>|\[|\]', '', cell))
    return by_name.get(k) or alias.get(k)

def clean(cell: str) -> str:
    cell = re.sub(r'^\s*(?:class|style|bgcolor|rowspan|colspan)=[^|]*\|', '', cell)
    cell = re.sub(r'^\s*\{\{Party shading/[^}]*\}\}\s*\|', '', cell)
    return re.sub(r"\{\{0\}\}|'''", '', cell).strip()

def rows(text: str, start: str, end: str = r'^\|\}'):
    """The rows of the first wikitable after the line matching `start`, as lists of cells."""
    lines = text.splitlines()
    i = next(n for n, l in enumerate(lines) if re.search(start, l))
    while not lines[i].startswith('{|'): i += 1
    row, out = [], []
    for l in lines[i + 1:]:
        if re.match(end, l): break
        if l.startswith('|-'):
            if row: out.append(row)
            row = []
        elif l.startswith(('|', '!')) and not l.startswith('|+'):
            row += [clean(c) for c in re.split(r'\|\||!!', l[1:])]
    if row: out.append(row)
    return out

num = lambda s: int(re.match(r'\s*(\d+)', s).group(1)) if re.match(r'\s*\d+', s) else None
out, mayors = {}, {}

t = (src / 'en2015.txt').read_text()
for r in rows(t, r'== Council seat election results'):
    if len(r) < 6 or not (slug := slug_of(r[1])): continue
    total, pd, ps, other = num(r[2]), num(r[3]), num(r[4]), num(r[5])
    if None in (total, pd, ps, other): continue
    # ASHE's seats come as "21 (11/7)": PS / LSI. LSI counts apart, as its mayors do on the site
    if m := re.search(r'\(\s*\d+\s*/\s*(\d+)\s*\)', r[4]): ps, other = ps - int(m.group(1)), other + int(m.group(1))
    out.setdefault(slug, {})['2015'] = {'ps': ps, 'pd': pd, 'tjeter': other, 'total': total}
for r in rows(t, r'== Results =='):
    if len(r) >= 4 and (slug := slug_of(r[1])): mayors.setdefault(slug, {})['2015'] = (r[2], re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', r[3]))

t = (src / 'en2019.txt').read_text()
for r in rows(t, r'== Results =='):
    if len(r) < 6 or not (slug := slug_of(r[1])): continue
    total, share, ps, other = num(r[2]), re.search(r'([\d.]+)\s*%', r[3]), num(r[4]), num(r[5])
    if None in (total, ps, other): continue
    out.setdefault(slug, {})['2019'] = {'ps': ps, 'pd': 0, 'tjeter': other, 'total': total, **({'sharePs': float(share.group(1))} if share else {})}

t = (src / 'en2023.txt').read_text()
for r in rows(t, r'== Municipal council results'):
    # A county cell (with rowspan) starts some rows: find the municipality cell
    i = next((n for n, c in enumerate(r[:2]) if slug_of(c) and 'County' not in c), None)
    if i is None or len(r) < i + 8: continue
    slug = slug_of(r[i])
    ps, bf, pd, psd, paa, other = (num(c) for c in r[i + 1:i + 7])
    total = num(r[i + 8]) if len(r) > i + 8 else None
    if None in (ps, bf, pd, psd, paa, other): continue
    out.setdefault(slug, {})['2023'] = {'ps': ps, 'pd': bf + pd, 'tjeter': psd + paa + other, 'total': total or ps + bf + pd + psd + paa + other}
for r in rows(t, r'== Mayoral results'):
    i = next((n for n, c in enumerate(r[:2]) if slug_of(c) and 'County' not in c), None)
    if i is not None and len(r) > i + 2:
        m = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', r[i + 2])
        name, _, party = m.partition('(')
        mayors.setdefault(slug_of(r[i]), {})['2023'] = (name.strip(), party.strip(' )'))

SOURCES = {y: (f'Wikipedia: {y} Albanian local elections', f'https://en.wikipedia.org/w/index.php?title={y}_Albanian_local_elections&oldid={o}')
           for y, o in (('2015', 1384879819), ('2019', 1374617976), ('2023', 1384880636))}
rows = [[y, slug, c['ps'], c['pd'], c['tjeter'], c['total'], c.get('sharePs', ''), *SOURCES[y], '', '']
        for slug, ys in sorted(out.items()) for y, c in sorted(ys.items())]
for y in ('2015', '2019', '2023'):
    have = [s for s in out if y in out[s]]
    bad = [s for s in have if out[s][y]['ps'] + out[s][y]['pd'] + out[s][y]['tjeter'] != out[s][y]['total']]
    print(y, 'councils', len(have), 'missing', sorted({c['slug'] for c in cities} - set(have)), 'sum≠total', bad)
json.dump(mayors, open(src / 'mayors-wiki.json', 'w'), ensure_ascii=False, indent=1)
write_csv(root / 'data/elections/keshillat.csv', ['viti', 'bashkia', 'ps', 'pd', 'te_tjera', 'gjithsej', 'ps_perqindja', 'burimi_emri', 'burimi', 'kontrolluar_me_kqz', 'shenim'], rows)
