#!/usr/bin/env python3
"""
Imports into data/elections/kryetaret.csv who won each of the old (pre-2015) units in 2003, 2007 and 2011, matched
to the njësi administrative of today's 61 bashki, which are those old units. The CSV is then fixed by hand: this script
is for the first import only, and replaces the file (rows of 2000 included) only with --overwrite.
The 2003 and 2007 names are kept as KQZ writes them, without diacritics.

Sources, downloaded beforehand into the folder given as the first argument:
  2003  KQZ, results per county (Zgjedhjet vendore 2003, "qarku <name>.pdf"), via the Wayback Machine: q2003_<n>.pdf
        in the order of q2003.txt, which lists their URLs
  2007  KQZ, "Rezultati përfundimtar i zgjedhjeve të datës 18.02.2007 për kryetar" (kryetar.pdf): kryetar2007.pdf
  2011  English Wikipedia, 2011 Albanian local elections (oldid 1390768383), raw wikitext: en2011.txt
pdftotext -layout must be on the PATH. Run: python3 data/elections/history-units.py <folder> [--overwrite]
"""
import json, re, subprocess, sys, unicodedata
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
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = re.sub(r'^(bashkia|komuna|njesia bashkiake|njesia)\s+', '', s)
    s = re.sub(r'\bnr\.?\s*', '', s)
    return re.sub(r'[^a-z0-9]', '', s)

COUNTY = {  # our county names and the words the sources use
    'Qarku i Beratit': 'berat', 'Qarku i Dibrës': 'diber', 'Qarku i Durrësit': 'durres', 'Qarku i Elbasanit': 'elbasan',
    'Qarku i Fierit': 'fier', 'Qarku i Gjirokastrës': 'gjirokaster', 'Qarku i Korçës': 'korce', 'Qarku i Kukësit': 'kukes',
    'Qarku i Lezhës': 'lezhe', 'Qarku i Shkodrës': 'shkoder', 'Qarku i Tiranës': 'tirane', 'Qarku i Vlorës': 'vlore',
}
def county_key(s: str) -> str:
    k = norm(s.replace('County', '').replace('QARKU', ''))
    return {'tirana': 'tirane', 'tiranes': 'tirane'}.get(k, k)

def title(name: str) -> str:
    """KQZ writes NAME FATHER SURNAME in capitals: keep the first name and the surname."""
    parts = name.split()
    if len(parts) >= 3: parts = [parts[0], parts[-1]]
    return ' '.join(p.capitalize() if not '-' in p else '-'.join(x.capitalize() for x in p.split('-')) for p in parts)

def side_of(party: str, year: int) -> str:
    if year == 2011:
        return 'pd' if 'Citizen' in party else 'ps' if 'Future' in party else 'tjeter'
    tokens = {t.strip() for t in re.split(r'[,+]', party.upper())}
    if 'PS' in tokens or 'PSSH' in tokens: return 'ps'
    if 'PD' in tokens: return 'pd'
    return 'tjeter'

def pdftext(path: Path) -> str:
    return subprocess.run(['pdftotext', '-layout', str(path), '-'], capture_output=True, text=True).stdout

records = []  # (year, county, unit name, mayor, party)

# 2007: one line per unit, under QARKU headers
county = None
for line in pdftext(src / 'kryetar2007.pdf').splitlines():
    if m := re.match(r'\s*QARKU\s+(.+)', line): county = county_key(m.group(1)); continue
    if m := re.match(r'\s*\d+\s+((?:BASHKIA|KOMUNA|NJESIA BASHKIAKE)\s+.+?)\s{2,}(.+?)\s{2,}(.+?)\s*$', line):
        records.append((2007, county, m.group(1), title(m.group(2)), m.group(3), not m.group(1).startswith('KOMUNA')))

# 2003: one block per unit: its name, the candidates, then FITUES <name> <party>
for path in sorted(src.glob('q2003_*.pdf'), key=lambda p: int(re.search(r'(\d+)', p.stem).group(1))):
    text = pdftext(path)
    county = county_key(re.search(r'QARKU\s+(\S+)', text).group(1))
    unit, cands = None, {}
    for line in text.splitlines():
        if m := re.match(r'\s{10,}((?:BASHKIA|KOMUNA|NJESIA)\b.*?)\s*$', line): unit, cands = m.group(1).strip(), {}; continue
        if m := re.match(r'\s*\d+\s+([A-ZËÇ][A-ZËÇ .\'-]+?)\s{2,}(\S.*?)\s{2,}[\d,]+\s+[\d.]+\s*%', line):
            cands[m.group(1).strip()] = m.group(2).strip()
            continue
        if line.lstrip().startswith('FITUES') and unit:
            rest = line.lstrip()[len('FITUES'):].strip()
            name = next((n for n in cands if rest.startswith(n)), None)
            party = cands[name] if name else rest.split()[-1]
            records.append((2003, county, unit, title(name or ' '.join(rest.split()[:-1])), party, not unit.startswith('KOMUNA')))
            unit = None

# 2011: wikitable rows under === <County> County ===, columns: unit, Citizen candidate, Future candidate, winner, turnout
county = None
for line in (src / 'en2011.txt').read_text().splitlines():
    if m := re.match(r'===\s*(.+?)\s+County\s*===', line): county = county_key(m.group(1)); continue
    if county and re.match(r'^[!|]\s*\[\[', line):
        cells = [c.strip() for c in re.split(r'\|\||!!', line.lstrip('!|'))]
        if len(cells) < 4: continue
        # The link target names the unit fully ("Qendër, Skrapar"); the text shown may not ("Qënder")
        unit = re.sub(r'\[\[([^|\]]*)(?:\|[^\]]*)?\]\]', r'\1', cells[0])
        unit = re.sub(r'<ref.*|\s*\(?[Mm]unicipality\)?', '', unit).strip()
        if not unit or unit.startswith('Municipalit'): continue
        winner = next((c for c in cells[1:] if re.search(r'Coalition|Party|Independent|Partia|Aleanca', c) and '(' not in c), '')
        # The winner is the candidate with the highest share
        shares = [(float(m.group(1)), c) for c in cells[1:] if (m := re.search(r'\(([\d.]+)\s*%\)', c))]
        cand = max(shares)[1] if shares else ''
        cand = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', cand)
        records.append((2011, county, unit, re.sub(r'\s*\(.*', '', cand).strip(), winner, line.startswith('!')))

# Match to our units, by county and name
cities = [json.loads(p.read_text()) for p in sorted((root / 'data/generated/cities').glob('*.json'))]
index = {}
for c in cities:
    for u in c['units']:
        key = norm(u['name'])
        key = {str(i): f'tirane{i}' for i in range(1, 12)}.get(key, key) if c['city']['slug'] == 'tirane' else key
        index[(COUNTY[c['city']['county']], key)] = (c['city']['slug'], u['slug'])
# Old units whose name differs from today's njësi, or the city-wide mayor of a bashki split into njësi
alias = {
    ('tirane', 'tirane'): ('tirane', None), ('tirane', 'kamez'): ('kamez', None),
    ('durres', 'koderthumane'): ('kruje', 'thumane'),
    ('elbasan', 'labmal'): ('elbasan', 'labinot-mal'),
    ('elbasan', 'qenderlibrazhd'): ('librazhd', 'librazhd-qender'),
    ('fier', 'qenerclirim'): ('fier', 'qender'), ('fier', 'clirim'): ('fier', 'qender'),
    ('fier', 'qendermallakaster'): ('mallakaster', 'qender-dukas'),
    ('fier', 'frakullemadhe'): ('fier', 'frakull'),
    ('korce', 'liqenas'): ('pustec', 'pustec'),
    ('korce', 'novoselekolonje'): ('kolonje', 'novosele'),
    ('shkoder', 'qendermalesiemadhe'): ('malesi-e-madhe', 'qender'),
    ('fier', 'clirimfier'): ('fier', 'qender'),
    ('gjirokaster', 'fshatmemaliaj'): ('memaliaj', 'memaliaj-fshat'), ('gjirokaster', 'memaliajfshat'): ('memaliaj', 'memaliaj-fshat'),
    ('diber', 'qendertomin'): ('diber', 'tomin'),
}

import difflib
districts = {'elbasan', 'kolonje', 'kukes', 'tropoje', 'lezhe', 'mirdite', 'puke', 'shkoder', 'kavaje', 'vlore', 'lushnje',
             'mallakaster', 'librazhd', 'malesiemadhe', 'mat', 'thumane', 'diber'}
fuzzy = []
def find(county: str, unit: str):
    raw = norm(unit.replace('_', ' ')).replace('tirana', 'tirane')
    if hit := alias.get((county, raw)) or index.get((county, raw)): return hit
    if ',' in unit and (hit := index.get((county, norm(unit.split(',')[0])))): fuzzy.append((unit, hit[1])); return hit
    # "FIERZE-ELBASAN": a commune named after its district; "Q.ERSEKE": Qendër Ersekë; "QENDER-TOMIN": Tomin
    base = re.sub(r'\s+', ' ', unit.lower()).strip()
    base = re.sub(r'^(bashkia|komuna|njesia bashkiake)\s+', '', base)
    tries = [re.sub(r'[- ](%s)$' % '|'.join(districts), '', base.replace('-', ' ')).replace(' ', '-')]
    tries += [re.sub(r'^q\.\s*', 'qender ', base), re.sub(r'\(.*?\)', '', base), base.replace(' fshat', '').replace('fshat ', '')]
    for t in tries:
        if hit := index.get((county, norm(t))): fuzzy.append((unit, hit[1])); return hit
    names = [k[1] for k in index if k[0] == county]
    close = difflib.get_close_matches(raw, names, n=2, cutoff=0.8)
    if len(close) == 1 or (len(close) == 2 and difflib.SequenceMatcher(None, raw, close[0]).ratio() - difflib.SequenceMatcher(None, raw, close[1]).ratio() > .08):
        hit = index[(county, close[0])]; fuzzy.append((unit, hit[1])); return hit
    return None

out, missed = {}, []
for year, county, unit, mayor, party, town in records:
    hit = find(county, unit)
    if not hit: missed.append((year, county, unit)); continue
    slug, unit_slug = hit
    out.setdefault(slug, {}).setdefault(str(year), []).append(
        {'unit': unit_slug, 'town': town, 'mayor': mayor, 'party': party, 'side': side_of(party, year)})

# The 2011 tables mark only each district's first town in bold: take which units were towns from KQZ 2007 (the units
# were the same from 2000 to 2015)
towns = {(slug, r['unit']) for slug, ys in out.items() for r in ys.get('2007', []) if r['town']}
for slug, ys in out.items():
    for r in ys.get('2011', []): r['town'] = (slug, r['unit']) in towns

SOURCES = {
    '2003': ('KQZ: Zgjedhjet vendore 2003, rezultatet sipas qarqeve (Wayback Machine)', 'https://web.archive.org/web/20200109212300/http://cec.org.al/zgjedhjet-vendore-2003'),
    '2007': ('KQZ: Rezultati përfundimtar për kryetar, 18.02.2007 (Wayback Machine)', 'https://web.archive.org/web/20190115102224/http://cec.org.al/Portals/0/Documents/CEC%202013/zgjedhje-vendore/2007/rezultate_2007/rezultate%20perfundimtare_pdf/kryetar.pdf'),
    '2011': ('Wikipedia: 2011 Albanian local elections', 'https://en.wikipedia.org/w/index.php?title=2011_Albanian_local_elections&oldid=1390768383'),
}
write_csv(root / 'data/elections/kryetaret.csv', ['viti', 'bashkia', 'njesia', 'qytet', 'kryetari', 'partia', 'krahu', 'burimi_emri', 'burimi', 'shenim'],
          [[y, slug, r['unit'] or '', 'po' if r['town'] else 'jo', r['mayor'], r['party'], r['side'], *SOURCES[y], '']
           for slug, ys in sorted(out.items()) for y, lst in sorted(ys.items()) for r in lst])
by_year = {y: sum(1 for r in records if r[0] == y) for y in (2003, 2007, 2011)}
print('records', by_year, 'matched', len(records) - len(missed), 'missed', len(missed))
for m in missed: print('  missed', *m)
for f in sorted(set(fuzzy)): print('  fuzzy', *f)
