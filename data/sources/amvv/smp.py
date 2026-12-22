"""Read AMVV's "Sistemi i Matjes së Performancës të Bashkive 2024" (SMP 2024) into tables.

    python3 data/sources/amvv/smp.py

Needs PyMuPDF (`pip install pymupdf`). Downloads the report once into .cache/amvv/ (gitignored) and writes
smp-2024.csv (bashki × indicator) and klasifikimi-2024.csv (Annex B).

The report prints its 48 indicators (annexes C–E, p. 75–170) as bar charts with no numbers on the bars. The charts
are vector drawings, so each bar's height is read from the PDF and turned into a value with the chart's own axis:
the scale comes from the spacing of the tick labels, zero from the baseline the bars stand on. Every indicator is
drawn twice (bashki in alphabetical order, then grouped by size), so both copies are read and must agree; the
red average line, read the same way, must match the average printed next to it. The script stops if either check
fails.
"""
import csv
import re
import sys
import unicodedata
import urllib.request
from collections import Counter
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).parent
URL = 'https://qeverisjavendore.gov.al/wp-content/uploads/2025/11/SMP-2024.pdf'
PDF = ROOT / '.cache' / 'amvv' / 'SMP-2024.pdf'
CITIES = ROOT / 'public' / 'data' / 'cities'

# first page of each indicator's pair -> (id, area, unit, decimals, scale). scale turns 0..1 scores into %.
INDICATORS = {
    75: ('te_ardhurat_e_veta_per_fryme', 'financat', 'lekë', -1, 1),
    77: ('autonomia_vendore', 'financat', '%', 1, 1),
    79: ('te_ardhurat_e_veta_ndaj_buxhetit', 'financat', '%', 1, 1),
    81: ('perdorimi_i_te_ardhurave', 'financat', '%', 1, 1),
    83: ('taksa_e_pasurise_ndaj_te_ardhurave_vendore', 'financat', '%', 1, 1),
    85: ('buxheti_per_fryme', 'financat', 'lekë', -1, 1),
    87: ('ekzekutimi_i_buxhetit', 'financat', '%', 1, 1),
    89: ('investime_per_fryme', 'financat', 'lekë', -1, 1),
    91: ('pesha_e_investimeve', 'financat', '%', 1, 1),
    93: ('pesha_e_personelit', 'financat', '%', 1, 1),
    95: ('pesha_e_shpenzimeve_operative', 'financat', '%', 1, 1),
    97: ('pesha_e_detyrimeve_te_papaguara', 'financat', '%', 1, 1),
    100: ('regjistrimi_cerdhe_publike', 'arsimi', '%', 1, 1),
    102: ('regjistrimi_kopshte_publike', 'arsimi', '%', 1, 1),
    104: ('regjistrimi_kopshte_private', 'arsimi', '%', 1, 1),
    106: ('regjistrimi_kopshte_gjithsej', 'arsimi', '%', 1, 1),
    108: ('femije_per_mesues_kopshte_publike', 'arsimi', 'fëmijë', 1, 1),
    110: ('femije_per_mesues_kopshte_private', 'arsimi', 'fëmijë', 1, 1),
    112: ('kanale_ujitje_funksionale', 'bujqesia', '%', 1, 1),
    114: ('kanale_kullimi_funksionale', 'bujqesia', '%', 1, 1),
    116: ('toke_bujqesore_me_kanale', 'bujqesia', '%', 1, 1),
    118: ('pyje_me_plan_mbareshtimi', 'pyjet', '%', 1, 1),
    120: ('punonjes_pyjesh_per_1000_ha', 'pyjet', 'punonjës', 2, 1),
    122: ('zjarrfikes_per_1500_banore', 'zjarri', 'zjarrfikës', 2, 1),
    124: ('automjete_zjarrfikese_per_10000_banore', 'zjarri', 'automjete', 2, 1),
    126: ('mbetje_mbulimi_urban', 'mbetjet', '%', 1, 1),
    128: ('mbetje_mbulimi_rural', 'mbetjet', '%', 1, 1),
    130: ('mbetje_kg_per_banor', 'mbetjet', 'kg', 0, 1),
    132: ('mbetje_kosto_e_mbuluar_nga_tarifa', 'mbetjet', '%', 1, 1),
    134: ('mbetje_kosto_per_ton', 'mbetjet', 'lekë', -1, 1),
    136: ('ndihma_ekonomike_perfitues_ndaj_aplikuesve', 'sociale', '%', 1, 1),
    138: ('ndihma_ekonomike_perfitues_per_1000_njef', 'sociale', 'familje', 1, 1),
    140: ('strehimi_social_miratimi', 'sociale', '%', 1, 1),
    142: ('qendra_sociale_per_10000_banore', 'sociale', 'qendra', 2, 1),
    144: ('mkr_raste_qe_perfitojne_sherbime', 'sociale', '%', 1, 1),
    146: ('pak_me_mbeshtetje_sociale', 'sociale', '%', 1, 1),
    149: ('rotacioni_i_punonjesve', 'stafi', '%', 1, 1),
    151: ('stafi_i_trajnuar', 'stafi', '%', 1, 1),
    153: ('punonjes_per_1000_banore', 'stafi', 'punonjës', 1, 1),
    155: ('gra_ne_poste_te_zgjedhura', 'barazia', '%', 1, 1),
    157: ('gra_ne_poste_drejtuese', 'barazia', '%', 1, 1),
    159: ('marreveshje_nderbashkiake', 'integrimi', 'marrëveshje', 0, 1),
    161: ('projekte_be_fituar_ndaj_aplikuar', 'integrimi', '%', 1, 1),
    163: ('publikimi_vendimeve_kb', 'transparenca', '%', 0, 100),
    165: ('publikimi_pba', 'transparenca', '%', 0, 100),
    167: ('publikimi_paketes_fiskale', 'transparenca', '%', 0, 100),
    169: ('konsultimi_publik_i_akteve', 'transparenca', '%', 1, 1),
}


def fetch() -> None:
    if PDF.exists() and PDF.stat().st_size > 0:
        return
    PDF.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=180) as r:
        data = r.read()
    if not data.startswith(b'%PDF'):
        sys.exit(f'not a PDF: {URL}')
    PDF.write_bytes(data)


SLUGS = {p.stem for p in CITIES.glob('*.json')}
FIX = {'fushe-arres': 'fushe-arrez', 'kamze': 'kamez', 'perrenjas': 'prrenjas', 'vau-i-dejes': 'vau-dejes'}


def slug(name: str) -> str:
    s = name.lower().replace('ë', 'e').replace('ç', 'c')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    s = re.sub(r'[^a-z]+', '-', s).strip('-')
    s = FIX.get(s, s)
    if s not in SLUGS:
        sys.exit(f'unknown bashki label: {name!r} -> {s}')
    return s


def num(text: str):
    s = re.sub(r'\s*(kg|lek[eë]?|%)$', '', text.strip(), flags=re.I).replace('\u2212', '-').replace(' ', '')
    if not re.fullmatch(r'-?[\d.,]+', s):
        return None
    if ',' in s and '.' in s:
        s = s.replace(',', '')
    elif ',' in s:
        s = s.replace(',', '') if re.fullmatch(r'-?\d{1,3}(,\d{3})+', s) else s.replace(',', '.')
    try:
        return float(s)
    except ValueError:
        return None


def chart(page):
    """Return (title, printed average, average-line value, {slug: value or None}, half-point precision)."""
    lines = []
    for block in page.get_text('dict')['blocks']:
        for ln in block.get('lines', []):
            t = ''.join(s['text'] for s in ln['spans']).strip()
            if t:
                lines.append((t, pymupdf.Rect(ln['bbox']), ln['dir']))
    title = next(t for t, r, d in lines if '|' in t)
    labels = [(t, r) for t, r, d in lines if d == (0.0, -1.0) and r.y0 > 300
              and not re.match(r'^(në|ne|%|lek|nr)', t, re.I)]
    avg = next((t for t, r, d in lines if t.startswith('Mesatar')), '')
    left, right = min(r.x0 for t, r in labels), max(r.x1 for t, r in labels)
    lab_y = min(r.y0 for t, r in labels)
    ticks = [(num(t), (r.y0 + r.y1) / 2) for t, r, d in lines
             if d == (1.0, 0.0) and num(t) is not None and (r.x1 < left + 2 or r.x0 > right - 2) and r.y1 < lab_y + 15]
    vals = [v for v, y in ticks]
    if len(set(vals)) < len(vals):  # tick labels rounded (0,0,...,1,1): evenly spaced from min to max
        ticks.sort(key=lambda t: -t[1])
        lo, hi, k = min(vals), max(vals), len(ticks) - 1
        ticks = [(lo + (hi - lo) * i / k, y) for i, (v, y) in enumerate(ticks)]
    n = len(ticks)
    mx, mv = sum(y for v, y in ticks) / n, sum(v for v, y in ticks) / n
    b = sum((y - mx) * (v - mv) for v, y in ticks) / sum((y - mx) ** 2 for v, y in ticks)
    a = mv - b * mx
    rects = []
    for d in page.get_drawings():
        f = d.get('fill')
        if f and tuple(round(c, 3) for c in f) != (1.0, 1.0, 1.0):
            rects += [pymupdf.Rect(it[1]) for it in d['items'] if it[0] == 're']
    y0 = -a / b
    bottoms = Counter(round(r.y1, 1) for r in rects if abs(r.y1 - y0) < 3 and r.height > 0.3)
    if bottoms and min(vals) <= 0 <= max(vals):  # zero = the baseline the bars stand on
        y0 = bottoms.most_common(1)[0][0]
        a = -b * y0
    xs = sorted(r.x0 for t, r in labels)
    gap = min(q - p for p, q in zip(xs, xs[1:]))
    top = min(y for v, y in ticks) - 15
    bars = []
    for r in rects:
        if r.width > gap * 1.2 or r.y1 < top or r.y0 > lab_y:
            continue
        if abs(r.y1 - y0) < 1.5:
            bars.append(((r.x0 + r.x1) / 2, a + b * r.y0))
        elif abs(r.y0 - y0) < 1.5:
            bars.append(((r.x0 + r.x1) / 2, a + b * r.y1))
    data = {}
    for t, r in labels:
        cx = (r.x0 + r.x1) / 2
        near = sorted((abs(x - cx), v) for x, v in bars if abs(x - cx) < gap * 0.6)
        if len(near) > 1:
            sys.exit(f'p{page.number + 1}: two bars under {t}')
        data[slug(t)] = near[0][1] if near else None
    avg_line = None
    for d in page.get_drawings():
        c = d.get('color')
        if c and tuple(round(x, 2) for x in c) == (0.75, 0.0, 0.0) and len(d['items']) > 20:
            avg_line = a + b * d['rect'].y0
    return title, avg, avg_line, data, abs(b) * 0.5


def classification(doc):
    text = ''.join(doc[i].get_text() for i in range(70, 73))
    text = re.sub(r'SISTEMI I MATJES.*?\n\s*\d+\s*\n', ' ', text)
    text = re.sub(r'Vetë-\s*administrim', 'Vetë-administrim', ' '.join(text.split()))
    text = re.sub(r'Bashkia Madhësia.*?2023', ' ', text)
    rx = re.compile(r"([A-ZËÇ][\wëçË\- ]*?)\s+(deri në 10'000|10'000-50'000|50'000-150'000|Tirana)\s+"
                    r"(E ulët|E mesme|E lartë)\s+(Bujqësore|E përzierë|Pyje)\s+(Nënkontraktim|Vetë-administrim)\s+"
                    r"(Në detyrë|Kryetar i ri)")
    out = {slug(m[0].strip()): m[1:] for m in rx.findall(text)}
    if set(out) != SLUGS:
        sys.exit(f'Annex B: missing {sorted(SLUGS - set(out))}')
    return out


def main() -> None:
    fetch()
    doc = pymupdf.open(PDF)
    rows, report = [], []
    for first, (ind, area, unit, dec, scale) in INDICATORS.items():
        t1, avg, line, d1, p1 = chart(doc[first - 1])
        t2, _, _, d2, p2 = chart(doc[first])
        if set(d1) != SLUGS or set(d2) != SLUGS:
            sys.exit(f'p{first}: not 61 bashki')
        tol = 2 * max(p1, p2)
        for s in SLUGS:
            if (d1[s] is None) != (d2[s] is None) or abs((d1[s] or 0) - (d2[s] or 0)) > tol:
                sys.exit(f'p{first}/{first + 1} disagree on {s}: {d1[s]} vs {d2[s]}')
        m = re.search(r'([\d][\d.,]*)', avg)
        printed = num(m.group(1)) if m else None
        if printed is not None and line is not None:
            got = line * scale
            # printed averages are rounded to their own digits
            digits = len(m.group(1).split('.')[1]) if '.' in m.group(1) else 0
            if abs(got - printed) > max(tol * scale, 0.6 * 10 ** -digits):
                sys.exit(f'p{first}: average line {got:.4g} vs printed {avg}')
        report.append(f'{first}/{first + 1} {ind}: pages agree within {max(abs((d1[s] or 0) - (d2[s] or 0)) for s in SLUGS) * scale:.3g}, average line {line * scale if line is not None else float("nan"):.4g} vs printed "{avg}"')
        emri = t1.split('|', 1)[1].strip()
        for s in sorted(SLUGS):
            v = None if d1[s] is None else (d1[s] + d2[s]) / 2 * scale
            val = '' if v is None else round(v, dec)
            if dec <= 0 and val != '':
                val = int(val)
            rows.append({'slug': s, 'fusha': area, 'tregues': ind, 'emri': emri, 'njesia': unit,
                         'vlera': val, 'pa_shirit': '' if v is not None else 'po', 'faqe': f'{first}-{first + 1}'})
    with (HERE / 'smp-2024.csv').open('w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    klas = classification(doc)
    with (HERE / 'klasifikimi-2024.csv').open('w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['slug', 'madhesia', 'densiteti_i_bizneseve', 'lloji_i_tokes', 'menaxhimi_i_mbetjeve',
                    'kryetari_2023'])
        for s in sorted(klas):
            w.writerow([s, *klas[s]])
    print('\n'.join(report))
    print(f'{len(rows)} rows, {len(INDICATORS)} indicators; Annex B {len(klas)} bashki')


if __name__ == '__main__':
    main()
