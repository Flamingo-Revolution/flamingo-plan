#!/usr/bin/env python3
"""Donor-funded projects run by the bashki in 2021-2023, from the appendix of the AMVV report (November 2024) -> donatoret.csv.

    python3 data/sources/grantet/donatoret.py <report.pdf>   needs pdfplumber; the link is in ../studimet/studimet.csv (amvv-donatoret-2024)

The tables are read cell by cell and checked against the subtotal the report prints under each bashki.
`keep`: the same project in projektet.csv, so that /grantet/ lists it once; run this again after build.py.
"""
import collections, csv, datetime, re, sys, unicodedata
from multiprocessing import Pool
from pathlib import Path

import pdfplumber

OUT = Path(__file__).parent / 'donatoret.csv'
FIRST_PAGE = 44
DONORS = [('Multi', 'Disa donatorë'), ('European', 'BE'), ('ReLOaD', 'BE'), ('Council', 'Këshilli i Evropës'), ('Swiss', 'Zvicra'), ('Italy', 'Italia (IADSA)'), ('JICA', 'Japonia (JICA)'),
          ('Japan', 'Japonia (JICA)'), ('GIZ', 'Gjermania'), ('German', 'Gjermania'), ('UNDP', 'UNDP'), ('Austria', 'Austria (ADA)'), ('ADA', 'Austria (ADA)'), ('Swed', 'Suedia (SIDA)'),
          ('SIDA', 'Suedia (SIDA)'), ('Bulgaria', 'Bullgaria'), ('Bullg', 'Bullgaria'), ('Slov', 'Sllovenia'), ('Sllov', 'Sllovenia'), ('Brit', 'Britania e Madhe'), ('UK', 'Britania e Madhe')]
FIELDS = [('Infrastr', 'infrastruktura'), ('Environ', 'mjedisi'), ('Economic', 'ekonomia-turizmi'), ('Culture', 'kultura-sporti'), ('Social', 'sociale'), ('Digital', 'digjitalizimi'),
          ('Agricul', 'bujqesia-pyjet'), ('Public Saf', 'siguria'), ('Democr', 'demokracia')]
STATUS = [('Compl', 'perfunduar'), ('In impl', 'ne-zbatim'), ('Susp', 'pezulluar'), ('In stand', 'ne-pritje'), ('In', 'ne-zbatim')]


PROGRAMMES = [('Italy', 'IPA CBC Itali–Shqipëri–Mal i Zi'), ('Greece', 'IPA CBC Greqi–Shqipëri'), ('Kosovo', 'IPA CBC Shqipëri–Kosovë'), ('Macedonia', 'IPA CBC Maqedoni e Veriut–Shqipëri'),
              ('Montenegro', 'IPA CBC Mal i Zi–Shqipëri'), ('ADRION', 'Interreg ADRION'), ('EUSAIR', 'EUSAIR'), ('MED', 'Interreg MED'), ('URBACT', 'URBACT IV'), ('HORIZON', 'Horizon Europe'),
              ('Erasmus', 'Erasmus Plus'), ('Solidarity', 'European Solidarity Corps'), ('Goes Local', 'Europe Goes Local'), ('Citizens', 'Europe for Citizens'), ('ROMACTED', 'ROMACTED'),
              ('ReLOaD', 'ReLOaD II'), ('Local Social', 'Local Social Inclusion'), ('socio', 'EU for socio-economic development'), ('Municipalities', 'EU4Municipalities'), ('RDPA', 'RDPA'),
              ('HAP', 'HAP (shëndeti)'), ('SECO', 'SECO')]


def programme(text):
    return next((name for key, name in PROGRAMMES if key in text), re.sub(r"['\s-]+", ' ', text).strip())


def slug(s):
    return re.sub(r'[^a-z]+', '-', unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()).strip('-').replace('vau-i-dejes', 'vau-dejes')


def money(s):
    s = re.sub(r'[^\d.,-]', '', s)
    return round(float(s.replace(',', ''))) if re.search(r'\d', s) else 0


def date(s):
    if re.fullmatch(r'\d{5}', s):  # an Excel serial number the report left unformatted
        return (datetime.date(1899, 12, 30) + datetime.timedelta(int(s))).isoformat()
    d, m, y = map(int, s.split('/'))
    return datetime.date(y, m, d).isoformat()


def pick(table, text, where):
    for key, name in table:
        if key in text:
            return name
    raise SystemExit(f'{where}: unknown value "{text}"')


def page_rows(job):
    path, n = job
    with pdfplumber.open(path, pages=[n]) as pdf:
        return [(n, [(c or '').replace('\n', ' ').strip() for c in r]) for t in pdf.pages[0].extract_tables() for r in t]


def tables(path):
    with pdfplumber.open(path) as pdf:
        pages = len(pdf.pages)
    with Pool(4) as pool:
        for rows in pool.map(page_rows, [(path, n) for n in range(FIRST_PAGE, pages + 1)]):
            yield from rows


# The same project under another name in the two sources, checked by hand: (bashki, start of the report's title) -> keep.eu id.
SAME = {('malesi-e-madhe', 'Adria iance'): '26806', ('elbasan', 'Krusheva and Elbasan'): '30862', ('durres', 'Urban Transportation'): '23474',
        ('cerrik', 'Cross-border fire protection'): '30865', ('berat', 'Land Cultivation'): '19491',
        ('lezhe', 'RE-GEN'): '28524', ('lezhe', 'Smart Land'): '29011', ('permet', 'AR.C.H.ETHICS'): '28508'}
WEAK = {'with', 'from', 'through', 'their', 'municipality', 'project', 'cross', 'border', 'development', 'albania'}


def words(s):
    return set(re.findall(r'[a-z0-9]{4,}', s.lower())) - WEAK


def flat(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def in_keep(row, projects):
    """The keep.eu link of the same project in the same bashki, or ''. Each keep.eu row is used once."""
    if not re.match('IPA CBC|Interreg', row['programi']) and not any(c == row['bashkia'] and row['titulli'].startswith(t) for c, t in SAME):
        return ''
    best = (0, None)
    for k in projects:
        if k['bashkia'] != row['bashkia'] or k.get('used') or k['mbarimi'] and k['mbarimi'][:4] < '2020':
            continue
        a, b, short, title = words(k['titulli']), words(row['titulli']), flat(k['shkurtimi']), flat(row['titulli'])
        score = 10 * (next((v for (c, t), v in SAME.items() if c == row['bashkia'] and row['titulli'].startswith(t)), None) == k['projekti'])
        score += 3 * (len(short) > 3 and (short in title or (len(title) > 5 and title in short)))
        score += 3 * (bool(k['shuma_bashkise']) and row['shuma'] > 0 and abs(float(k['shuma_bashkise']) - row['shuma']) <= 2)
        overlap = len(a & b) / max(1, min(len(a), len(b)))
        score += 2 * overlap * (overlap >= .6)
        if score > best[0]:
            best = (score, k)
    if not best[1]:
        return ''
    best[1]['used'] = True
    return best[1]['burimi']


def main(path):
    rows, cur, subtotals = [], None, []
    for page, r in tables(path):
        cells = [x for x in r if x]
        if len(r) < 20 or not cells or cells[0] == 'Municipality' or 'Commence Date' in cells:
            continue
        dates = [i for i, x in enumerate(cells) if re.fullmatch(r'\d{1,2}/\d{1,2}/\d{4}|4\d{4}', x)]
        # The extractor repeats some rows without the leading cell: the same dates and sums as the row above.
        mark = [cells[i] for i in dates] + cells[-3:]
        if len(dates) == 2 and (r[0] or (cells[0].isupper() and mark != rows[-1]['mark'])):
            cur = {'page': page, 'cells': cells, 'dates': dates, 'mark': mark, 'title': [cells[1]], 'donor': cells[2], 'col': next(i for i, x in enumerate(r) if i and x == cells[1])}
            cur['donor_col'] = next(i for i, x in enumerate(r) if i > cur['col'] and x == cells[2])
            cur['date_col'] = r.index(cells[dates[0]])
            cur['programme'] = ' '.join(cells[3:dates[0]])
            rows.append(cur)
        elif re.fullmatch(r'\d+', cells[0]) and sum('€' in x for x in cells) >= 1:
            subtotals.append((slug(rows[-1]['cells'][0]), int(cells[0]), money(cells[1]) if '€' in cells[1] else None))
            cur = None
        elif cur:
            cur['donor'] += ' ' + ' '.join(r[cur['donor_col'] - 1:cur['donor_col'] + 2])
            cur['programme'] += ' ' + ' '.join(x for x in r[cur['donor_col'] + 2:cur['date_col'] - 1] if x)
            piece = ' '.join(x for x in r[1:cur['donor_col'] - 1] if x and x != cur['cells'][0])
            if piece and piece not in ' '.join(cur['title']):
                cur['title'].append(piece)
    out = []
    for r in rows:
        c, (a, b) = r['cells'], r['dates']
        after = c[b + 1:]
        amounts = [money(x) for x in after[-3:]]
        where = f"p. {r['page']} {c[0]} {c[1]}"
        title = re.sub(r'\s+', ' ', ' '.join(r['title'])).strip(' "“”')
        out.append({'bashkia': slug(c[0]), 'titulli': title, 'donatori': pick(DONORS, r['donor'] + ' ' + ' '.join(c[3:a]), where),
                    'programi': programme(r['programme']), 'fillimi': date(c[a]), 'mbarimi': date(c[b]), 'gjendja': pick(STATUS, after[0], where),
                    'fusha': pick(FIELDS, ' '.join(after[:-3]), where), 'shuma': amounts[0], 'nga_donatori': amounts[1], 'bashkefinancimi': amounts[2], 'faqja': r['page']})
    count, total = collections.Counter(x['bashkia'] for x in out), collections.Counter()
    for x in out:
        total[x['bashkia']] += x['shuma']
    for s, n, t in subtotals:
        if count[s] != n or (t is not None and abs(total[s] - t) > 5):
            print(f'check {s}: read {count[s]} projects, {total[s]} €; the report prints {n}, {t} €')
    with (OUT.parent / 'projektet.csv').open() as f:
        projects = list(csv.DictReader(f))
    for x in out:
        x['keep'] = in_keep(x, projects)
    with OUT.open('w', newline='') as f:
        w = csv.DictWriter(f, out[0]); w.writeheader(); w.writerows(out)
    print(f"{len(out)} projects, {len(count)} bashki, {sum(total.values())} €")


if __name__ == '__main__':
    main(sys.argv[1])
