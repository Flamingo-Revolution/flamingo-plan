"""Services and staff of each bashki, read from its own 2026 budget documents (buxheti.csv).

    python3 data/sources/buxheti/fetch.py    # once: downloads the documents into .cache/buxheti/
    python3 data/sources/buxheti/build.py

Every bashki reports its budget in the Ministry of Finance's standard tables, which use one list of local functions
(5-digit codes, e.g. 06260 Shërbimet publike vendore). Three of those tables are read here with `pdftotext -layout`:

    PBA4  Shpenzimet sipas Klasifikimit Funksional   planned 2026 spending per function (000 ALL)
    BV5   Numri i Punonjësve                         2026 staff per function and per spending unit
    BV6   Shpenzimet sipas Klasifikimeve Buxhetore   2026 spending per output, whose code holds the function

Scanned documents are read from the OCR text that ocr.py leaves in .cache/buxheti-ocr/; their table rows are cleaned
of the marks the ruling lines leave next to numbers, and every figure taken from them is flagged in the notes.
Writes next to this script:

    sherbimet.csv   one row per bashki and function: spending, staff, per resident, rating
    stafi.csv       one row per bashki and spending unit (the bashki itself, its enterprises, schools, centres)
    lexuar.csv      one row per document: what could be read from it
    permbledhje.csv one row per bashki, all 61: total budget, staff and number of services, with where each comes from

The budgets give headcounts, not names: they do not list who works where.
"""
from __future__ import annotations

import csv
import re
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
from fetch import local_path  # noqa: E402
from ocr import ocr_path  # noqa: E402

CENSUS = ROOT / 'data/sources/instat/census-2023-municipal.csv'
SMP = ROOT / 'data/sources/amvv/smp-2024.csv'

# Functions that are bookkeeping, not a service to residents: listed, never rated.
NOT_A_SERVICE = {'01710', '04910', '04940'}
# The PBA4 table has 38 rows; fewer clean rows means a bad OCR layer, whose numbers cannot be trusted.
MIN_PBA4 = 30
# BV6 is used only when its rows add up to its own total, within this share.
BV6_TOLERANCE = 0.005
# The Ministry of Finance's 38 local functions.
FUNCTIONS = ('01110 01120 01710 03140 03280 03600 04130 04160 04220 04240 04260 04520 04570 04760 04910 04940 05100 '
             '05200 05320 05470 05630 06140 06190 06260 06330 06370 06440 07220 08130 08220 08230 09120 09230 09240 '
             '10140 10430 10661 10910').split()

NUM = r'-?\d[\d,.]*'
FUNC_LINE = re.compile(rf'^\s*(\d{{5}})\s+((?:[^\d\s].*?)?)\s*((?:\s+{NUM}%?)+)\s*$')
UNIT_LINE = re.compile(rf'^\s*(\d{{7}})\s+((?:[^\d\s].*?)?)\s+({NUM})\s+({NUM})\s*$')


def number(s: str) -> int:
    return int(re.sub(r'[,.]', '', s))


def pages(pdf: Path) -> list[str]:
    out = subprocess.run(['pdftotext', '-layout', str(pdf), '-'], capture_output=True, text=True).stdout
    return out.split('\f')


def document_text(d: dict) -> tuple[list[str], bool]:
    """The document's pages, from its OCR text when ocr.py made one (scans and garbled text layers), else pdftotext."""
    ocr = ocr_path(d['slug'], d['url'])
    if ocr.exists():
        return ocr.read_text(encoding='utf-8').split('\f'), True
    return pages(local_path(d['slug'], d['url'])), False


# OCR of a table: the ruling line next to a number comes out as ) ] | ! or as a 1 glued to it; o and O stand for 0.
EDGE = '()[]|!:;\'"“”‘’`—_'


def ocr_number(token: str) -> tuple[int, bool] | None:
    """A table cell read by OCR: (value, unsure), or None when it is not a number. unsure: a trailing 1 was taken as
    the ruling line, or the digits had no thousands separators to check them by."""
    t = token.strip(EDGE).rstrip('.,')
    if re.fullmatch(r'[oO0][jil1]?', t):  # a lone 0 next to its ruling line
        return 0, False
    if not re.search(r'\d', t):
        return None
    t = re.sub(r'(?<=[\d,.])[oO]|[oO](?=[\d,.])', '0', t)
    if re.fullmatch(r'\d{1,3}(?:[,.]\d{3})+', t):
        return number(t), False
    if re.fullmatch(r'\d{1,3}(?:[,.]\d{3})+[1il]', t):
        return number(t[:-1]), True
    if re.fullmatch(r'\d{1,3}', t):
        return int(t), False
    if re.fullmatch(r'\d+', t):
        return int(t), True
    return None


def ocr_row(line: str, code_digits: int) -> tuple[str, str, list[tuple[int, bool]]] | None:
    """(code, name, numbers) of an OCR'd table row that starts with a code, after any stray marks."""
    m = re.match(rf'^[^\w]*(?:\w[^\w\s]*\s+)?(\d{{{code_digits}}})\b(.*)$', line)
    if not m:
        return None
    tokens = m.group(2).split()
    nums, name = [], []
    for t in tokens:
        v = ocr_number(t)
        if v is None:
            if not nums:
                name.append(t)
        else:
            nums.append(v)
    return m.group(1), ' '.join(name).strip(EDGE + ' .,'), nums


def settle(values: list[tuple[int, bool]], i: int) -> tuple[int, bool]:
    """Value i of a row of yearly figures, checked against the others: an unsure figure about 10 times its
    neighbours has a ruling line read as a last digit, and loses it."""
    v, unsure = values[i]
    others = [x for j, (x, _) in enumerate(values) if j != i and x > 0]
    if unsure and others and v > 7 * max(others) and v // 10 <= 1.5 * max(others):
        return v // 10, True
    return v, unsure


def read_pba4_ocr(text: list[str]) -> tuple[dict[str, tuple[str, int]], int]:
    """PBA4 from OCR text: function code -> (name, 2026 plan); and how many values needed a guess."""
    found: dict[str, tuple[str, int]] = {}
    guessed = 0
    for page in text:
        if not re.search(r'PBA\s*4|Klasifikimit Funksional', page):
            continue
        for line in page.splitlines():
            row = ocr_row(line, 5)
            if not row or row[0] in found or len(row[2]) < 7:
                continue
            nums = row[2][-7:]  # FAKTI 2023, FAKTI 2024, FILLESTAR 2025, RISHIKUAR 2025, PLANI 2026, 2027, 2028
            v, unsure = settle(nums, 4)
            guessed += unsure
            found[row[0]] = (row[1], v)
    return found, guessed


def read_bv5_ocr(text: list[str]) -> tuple[dict[str, tuple[str, int]], list[dict]]:
    """BV5 from OCR text: staff per function (count, then its share in %) and per spending unit."""
    funcs: dict[str, tuple[str, int]] = {}
    units: list[dict] = []
    table = None
    for page in text:
        if not re.search(r'BV\s*5', page) or not re.search(r'Punonj', page):
            table = None
            continue
        for line in page.splitlines():
            if re.search(r'sipas Funksioneve', line):
                table = 'func'
            elif re.search(r'sipas Nj.sive', line):
                table = 'unit'
            elif re.search(r'sipas Programeve', line):
                table = 'prog'
            if table == 'func' and (row := ocr_row(line.replace('%', ' %'), 5)) and row[2] and row[0] not in funcs:
                funcs[row[0]] = (row[1], row[2][0][0])
            elif table == 'unit' and (row := ocr_row(line, 7)) and len(row[2]) >= 2:
                perm, cont = row[2][-2][0], row[2][-1][0]
                units.append({'kodi_njesise': row[0], 'njesia': row[1], 'te_perhershem': perm, 'me_kontrate': cont,
                              'gjithsej': perm + cont})
    return funcs, units


def wrapped_name(lines: list[str], i: int) -> str:
    """A name that pdftotext put on the lines around its row (the row itself holds only code and numbers)."""
    parts = []
    for j in (i - 1, i + 1):
        if 0 <= j < len(lines):
            t = lines[j].strip()
            if t and not re.match(r'^\d', t) and not re.search(r'\d{3}', t):
                parts.append(t)
    return ' '.join(parts)


def read_pba4(text: list[str]) -> dict[str, tuple[str, int]]:
    """function code -> (name, planned 2026 spending in 000 ALL)."""
    found: dict[str, tuple[str, int]] = {}
    for page in text:
        if not re.search(r'PBA4\s*-\s*Shpenzimet', page):
            continue
        lines = page.splitlines()
        for i, line in enumerate(lines):
            m = FUNC_LINE.match(line)
            if not m:
                continue
            nums = [number(x) for x in m.group(3).split()]
            # FAKTI 2023, FAKTI 2024, FILLESTAR 2025, RISHIKUAR 2025, PLANI 2026, 2027, 2028
            if len(nums) != 7 or m.group(1) in found:
                continue
            found[m.group(1)] = (m.group(2).strip() or wrapped_name(lines, i), nums[4])
    return found


def read_bv6(text: list[str]) -> tuple[dict[str, tuple[str, int]], int | None]:
    """BV6: function code -> ('', 2026 plan in 000 ALL), and the table's own total in ALL.

    Every output (V111AAB) and project (P452-MR-001) carries the middle digits of its function: V111 is 01110, V452
    is 04520. The 10xxx functions lose their first digit (V014 is 10140), and none of those clashes with a 0xxx one."""
    social = {'014': '10140', '043': '10430', '066': '10661', '091': '10910'}
    spent: Counter = Counter()
    direct: dict[str, tuple[str, int]] = {}   # some bashki use the function codes as programmes: a row per function
    total = pending = None
    for page in text:
        if not re.search(r'BV6', page):
            continue
        for line in page.splitlines():
            nums = re.findall(r'(?<=\s)-?\d[\d,]*(?=\s|$)', line)
            full = len(nums) >= 14
            if full and (m := re.match(r'^\s*(\d{5})\s', line)) and m.group(1) in FUNCTIONS:
                direct[m.group(1)] = ('', round(number(nums[-1]) / 1000))
            if m := re.match(r'^\s*[VP](\d{3})\S*', line):
                # A long project code wraps, and its figures come on the next line.
                pending = None if full else m.group(1)
                if full:
                    spent[m.group(1)] += number(nums[-1])
            elif full and pending and not re.match(r'^\s*(\d{2,3}|\d{7}|[A-Z]{2}\d{3})\s', line):
                spent[pending] += number(nums[-1])
                pending = None
            elif full and total is None and re.match(r'^\s*\d{3}\s', line) and nums[-1] != '255' \
                    and not re.match(r'^\s*600\s+601\s', line):
                total = number(nums[-1])
    if direct:
        return direct, total
    return {social.get(c, f'0{c}0'): ('', round(v / 1000)) for c, v in spent.items()}, total


def read_bv5(text: list[str]) -> tuple[dict[str, tuple[str, int]], list[dict], int | None]:
    """function code -> (name, staff 2026); spending units (code, name, permanent, contract); the 2026 total.

    Some bashki use the function codes as programme codes: their programme table, which has a column per year, is
    used then, since their function table can hold another year's figures (Kamëz: 2025).
    """
    funcs: dict[str, tuple[str, int]] = {}
    by_programme: dict[str, tuple[str, int]] = {}
    units: list[dict] = []
    total = None
    table = None
    for page in text:
        if not re.search(r'BV5', page) or not re.search(r'Punonj', page):
            table = None
            continue
        lines = page.splitlines()
        for i, line in enumerate(lines):
            # A table that runs onto the next page keeps going there without repeating its title.
            if re.search(r'sipas Funksioneve', line):
                table = 'func'
            elif re.search(r'sipas Nj.sive Shpenzuese', line):
                table = 'unit'
            elif re.search(r'sipas Programeve', line):
                table = 'prog'
            if table == 'prog' and (m := FUNC_LINE.match(line)):
                nums = m.group(3).split()  # 2025, 2026, 2027, 2028
                if len(nums) == 4 and m.group(1) not in by_programme:
                    by_programme[m.group(1)] = (m.group(2).strip() or wrapped_name(lines, i), number(nums[1]))
            elif table == 'prog' and (m := re.match(rf'^\s*Totali((?:\s+{NUM}){{4}})\s*$', line)):
                total = number(m.group(1).split()[1])
            elif table == 'func' and (m := FUNC_LINE.match(line)):
                counts = [x for x in m.group(3).split() if not x.endswith('%')]
                if counts and m.group(1) not in funcs:
                    funcs[m.group(1)] = (m.group(2).strip() or wrapped_name(lines, i), number(counts[0]))
            elif table == 'unit' and (m := UNIT_LINE.match(line)):
                if m.group(1) not in {u['kodi_njesise'] for u in units}:
                    perm, cont = number(m.group(3)), number(m.group(4))
                    units.append({'kodi_njesise': m.group(1), 'njesia': m.group(2).strip() or wrapped_name(lines, i),
                                  'te_perhershem': perm, 'me_kontrate': cont, 'gjithsej': perm + cont})
    return (by_programme or funcs), units, total


def read_pasqyra31(text: list[str]) -> tuple[dict[str, tuple[str, int]], dict[str, int], int | None]:
    """Tiranë's own summary (Pasqyra 3.1): 2026 spending per function in 000 ALL, wages (art. 600) per function in
    ALL, and the document's TOTAL in ALL. Summed from its item rows (unit code, function code, article, amounts),
    since some programmes have a header total and others only unit subtotals."""
    page = '\n'.join(text)
    if not re.search(r'PASQYRA NR\.?\s*3\.1', page):
        return {}, {}, None
    amt = r'(\d[\d,]*|-)'
    # The function code is sometimes written without its leading zero (5100 for 05100).
    item = re.compile(rf'\s(2101\d{{3}})\s+(\d{{4,5}})\s+(?:.*?\s)?(\d{{3}})\s+.*?{amt}(?:\s+{amt}){{0,2}}\s*$')
    spent: Counter = Counter()
    wages: Counter = Counter()
    for line in page.splitlines():
        if (m := item.search(line)) and m.group(4) != '-':
            code, v = m.group(2).zfill(5), number(m.group(4))
            spent[code] += v
            if m.group(3) == '600':
                wages[code] += v
    total = re.search(rf'(?m)^\s*TOTAL\s+{amt}', page)
    return ({code: ('', round(v / 1000)) for code, v in spent.items()}, dict(wages),
            number(total.group(1)) if total else None)


def read_pasqyra2(text: list[str]) -> list[dict]:
    """Tiranë's staff table (Pasqyra 2): staff per unit, then the staff paid from sector funds, where a sub-row
    (2.1, 2.2) splits a unit by role; the most detailed rows are kept, so nothing is counted twice."""
    page = '\n'.join(text)
    if not re.search(r'PASQYRA NR\.?\s*2\b', page):
        return []
    rows = []
    sector = False
    for line in page.splitlines():
        if re.search(r'FUNKSIONET E PAKUSHT', line):
            sector = True
        if m := re.match(r'^\s*(\d+(?:\.\d+)?)\s+(\D.*?)\s{2,}(\d[\d,]*)\s*$', line):
            rows.append((m.group(1), m.group(2).strip(), number(m.group(3)), sector))
    subs = {nr.split('.')[0] for nr, _, _, sec in rows if sec and '.' in nr}
    parents = {nr: name for nr, name, _, sec in rows if sec and '.' not in nr}
    units = []
    for nr, name, n, sec in rows:
        if sec and nr in subs:
            continue
        if sec:
            name = f'{parents[nr.split(".")[0]]}: {name}' if '.' in nr else name
            name += ' (funksion i financuar nga transferta sektoriale)'
        units.append({'kodi_njesise': '', 'njesia': name, 'te_perhershem': '', 'me_kontrate': '', 'gjithsej': n})
    return units


def read_listed(text: list[str]) -> set[str]:
    """Function codes that a narrative report (relacion) lists as its programmes, without figures."""
    return {m.group(1) for page in text for m in re.finditer(r'(?m)^\s*(\d{5})\s+[A-ZÇË]', page)}


def population() -> dict[str, int]:
    with CENSUS.open(encoding='utf-8') as fh:
        return {r['slug']: int(r['population']) for r in csv.DictReader(fh)}


def read_csv(path: Path) -> list[dict]:
    with path.open(encoding='utf-8') as fh:
        return list(csv.DictReader(fh))


def summary(rows: list[dict], units: list[dict], pop: dict[str, int]) -> list[dict]:
    """One row for each of the 61 bashki: its own 2026 figures where a document gives them, and next to them the 2024
    level worked out from the per-resident indicators of the SMP report, which covers every bashki."""
    smp: dict[tuple[str, str], str] = {(r['slug'], r['tregues']): r['vlera'] for r in read_csv(SMP)}
    names = {r['slug']: r['municipality'] for r in read_csv(CENSUS)}
    transfer = {r['slug']: int(r['totali_mije_lek']) for r in read_csv(HERE / 'transfertat.csv')}
    typed = {r['slug']: r for r in read_csv(HERE / 'totalet.csv')}
    departments: dict[str, list[dict]] = defaultdict(list)
    for r in read_csv(HERE / 'drejtorite.csv'):
        departments[r['slug']].append(r)
    out = []
    for slug in sorted(pop):
        mine = [r for r in rows if r['slug'] == slug]
        t = typed.get(slug, {})
        spend = [r for r in mine if r.get('shpenzime_2026_mije_lek', '') != '']
        people = [r for r in mine if r.get('punonjes_2026', '') != '']
        budget = (t.get('buxheti_2026_mije_lek') or (sum(r['shpenzime_2026_mije_lek'] for r in spend) if spend else ''))
        by_unit = sum(u['gjithsej'] for u in units if u['slug'] == slug)
        by_department = sum(int(r['punonjes']) for r in departments[slug])
        staff = (t.get('punonjes_2026') or by_department or by_unit
                 or (sum(r['punonjes_2026'] for r in people) if people else ''))
        b24, s24 = smp.get((slug, 'buxheti_per_fryme')), smp.get((slug, 'punonjes_per_1000_banore'))
        out.append({
            'slug': slug, 'bashkia': names[slug], 'banore_2023': pop[slug],
            'buxheti_2026_mije_lek': budget,
            'burimi_buxhetit': t.get('burimi_buxhetit') or (spend[0]['burimi_shpenzimeve'] if spend else ''),
            'buxheti_2024_mije_lek_perafrim': round(float(b24) * pop[slug] / 1000) if b24 else '',
            'transferta_2026_mije_lek': transfer.get(slug, ''),
            'punonjes_2026': staff,
            'burimi_punonjesve': t.get('burimi_punonjesve') or (departments[slug][0]['burimi'] if departments[slug] else
                                 next((u['burimi'] for u in units if u['slug'] == slug), '')
                                 or (people[0]['burimi_stafit'] if people else '')),
            'punonjes_2024_perafrim': round(float(s24) * pop[slug] / 1000) if s24 else '',
            'sherbime_te_ofruara': sum(r['ofrohet'] for r in mine if r['kodi'] not in NOT_A_SERVICE) if mine else '',
            'shpenzime_sipas_sherbimit': 'po' if spend else 'jo',
            'staf_sipas_sherbimit': 'po' if people else 'jo',
            'staf_sipas_drejtorise': 'po' if departments[slug] else 'jo',
        })
    return out


def rate(value: float, median: float) -> str:
    """Plain comparison with the median of the bashki that report the function."""
    if value == 0:
        return 'mungon'
    if value < median / 2:
        return 'shumë e ulët'
    if value < median * 0.8:
        return 'e ulët'
    if value <= median * 1.25:
        return 'mesatare'
    return 'e lartë'


def write(name: str, rows: list[dict], fields: list[str]) -> None:
    with (HERE / name).open('w', encoding='utf-8', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=fields, restval='')
        w.writeheader()
        w.writerows(rows)


def main() -> None:
    with (HERE / 'buxheti.csv').open(encoding='utf-8') as fh:
        docs = [r for r in csv.DictReader(fh) if r['cycle'] == '2026-2028']
    docs.sort(key=lambda r: r['status'] != 'perfundimtar')

    # Every reading is a candidate; the best one per bashki is kept: a final document before a draft, a text layer
    # before OCR, then the one that covers more functions.
    spend_c: dict[str, list] = defaultdict(list)   # slug -> [(rank, functions, document, notes)]
    staff_c: dict[str, list] = defaultdict(list)   # slug -> [(rank, functions, units, document, notes)]
    log = []
    notes: dict[str, list[str]] = defaultdict(list)
    listed: dict[str, set[str]] = defaultdict(set)
    wages: dict[str, dict[str, int]] = {}
    with ThreadPoolExecutor(6) as pool:   # pdftotext is the slow part
        texts = list(pool.map(lambda d: document_text(d) if local_path(d['slug'], d['url']).exists() else None, docs))
    for d, read in zip(docs, texts):
        slug = d['slug']
        if not local_path(slug, d['url']).exists():
            log.append({**pick(d), 'lexuar': 'nuk u shkarkua'})
            continue
        text, ocr = read
        if sum(len(p.split()) for p in text) < 200:
            log.append({**pick(d), 'lexuar': 'skanim pa tekst'})
            continue
        final = d['status'] == 'perfundimtar'
        draft = [] if final else [f'shpenzimet nga projekti ({d["label"]}), jo nga buxheti përfundimtar']
        got = []

        t31, t31_wages, t31_total = read_pasqyra31(text)
        if t31:
            n = []
            wages[slug] = t31_wages
            got.append(f'Pasqyra 3.1: {len(t31)} funksione')
            s31 = sum(v for _, v in t31.values()) * 1000
            if t31_total and abs(s31 - t31_total) > t31_total * 0.001:
                n.append(f'shpenzimet sipas funksioneve ({s31 / 1e6:,.0f} mln lekë) ndryshojnë nga '
                         f'totali i dokumentit ({t31_total / 1e6:,.0f} mln); përdoren shifrat e rreshtave')
            spend_c[slug].append(((final, not ocr, 0, len(t31)), t31, d, n))
        if t2 := read_pasqyra2(text):
            got.append(f'Pasqyra 2: {len(t2)} njësi, {sum(u["gjithsej"] for u in t2)} punonjës')
            staff_c[slug].append(((final, not ocr, len(t2)), {}, t2, d, []))

        f4, guessed = read_pba4_ocr(text) if ocr else (read_pba4(text), 0)
        if f4:
            got.append(f'PBA4: {len(f4)} funksione' + (f' (OCR, {guessed} shifra të pasigurta)' if ocr else ''))
            if len(f4) < MIN_PBA4:
                got[-1] += ' (të paplota, nuk përdoren)'
            else:
                n = draft + ([f'shpenzimet lexuar me OCR nga skanimi ({guessed} shifra të pasigurta)'] if ocr else [])
                spend_c[slug].append(((final, not ocr, 1, len(f4)), f4, d, n))
        f6, t6 = read_bv6(text)
        if f6:
            s6 = sum(v for _, v in f6.values()) * 1000
            got.append(f'BV6: {len(f6)} funksione')
            if t6 and abs(s6 - t6) <= t6 * BV6_TOLERANCE:
                f6 = {**{c: ('', 0) for c in FUNCTIONS}, **f6}   # the table is complete: what it leaves out is zero
                spend_c[slug].append(((final, not ocr, 0, len(f6)), f6, d, draft + ['shpenzimet nga tabela BV6']))
            else:
                got[-1] += ' (nuk mblidhen me totalin e tabelës, nuk përdoren)'

        if ocr:
            f5, units = read_bv5_ocr(text)
            total = None
        else:
            f5, units, total = read_bv5(text)
        if f5 or units:
            got.append(f'BV5: {len(f5)} funksione, {len(units)} njësi' + (' (OCR)' if ocr else ''))
            sf, su, n = sum(v for _, v in f5.values()), sum(u['gjithsej'] for u in units), []
            if f5 and total is not None and sf != total:
                # The figures are kept as they are: close enough for a comparison; the gap goes into the notes.
                got[-1] += f' (funksionet japin {sf}, totali i dokumentit {total})'
                n.append(f'stafi sipas funksioneve ({sf}) ndryshon nga totali i dokumentit ({total}); '
                         'përdoren shifrat sipas funksioneve')
            if ocr and f5 and units and abs(sf - su) > 0.1 * su:
                got[-1] += f' (funksionet {sf}, njësitë {su}: nuk përputhen, nuk përdoren)'
            elif sf or su:
                if ocr:
                    n.append('stafi lexuar me OCR nga skanimi')
                if not final:
                    n.append(f'stafi nga projekti ({d["label"]})')
                staff_c[slug].append(((final, not ocr, len(f5) + len(units)), f5, units, d, n))
        if not got and (codes := read_listed(text)):
            listed[slug] |= codes
            got.append(f'relacion: {len(codes)} programe pa shifra')
        log.append({**pick(d), 'lexuar': '; '.join(got) or 'pa tabelat PBA4/BV5/BV6'})

    spend: dict[str, tuple[dict, dict]] = {}   # slug -> (functions, document)
    staff: dict[str, tuple[dict, list, dict]] = {}   # slug -> (functions, units, document)
    for slug, c in spend_c.items():
        _, funcs, d, n = max(c, key=lambda x: x[0])
        spend[slug] = (funcs, d)
        notes[slug] += n
    # Spending by function typed from a scan that OCR cannot read (shpenzimet.csv), checked against its printed total.
    typed: dict[str, dict] = defaultdict(dict)
    by_url = {r['url']: r for r in read_csv(HERE / 'buxheti.csv')}
    for r in read_csv(HERE / 'shpenzimet.csv'):
        typed[r['slug']][r['kodi']] = r
    for slug, t in typed.items():
        if slug not in spend:
            spend[slug] = ({**{c: ('', 0) for c in FUNCTIONS}, **{c: ('', int(r['shpenzime_2026_mije_lek'])) for c, r in t.items()}},
                           {'url': next(iter(t.values()))['burimi']})
            notes[slug].append('shpenzimet të kopjuara nga skanimi, të kontrolluara me totalin e tij')
            d = by_url.get(spend[slug][1]['url'])
            if d and d['cycle'] == '2027-2029':
                notes[slug].append(f'buxheti fillestar 2026, siç e jep {d["label"]}')
            elif d and d['status'] != 'perfundimtar':
                notes[slug].append(f'shpenzimet nga projekti ({d["label"]}), jo nga buxheti përfundimtar')
    for slug, c in staff_c.items():
        _, funcs, units, d, n = max(c, key=lambda x: x[0])
        staff[slug] = (funcs, units, d)
        notes[slug] += n

    # A unit list read only in part (Korçë: OCR misses the rows after the page break): drejtorite.csv has all of it.
    by_department: Counter = Counter()
    for r in read_csv(HERE / 'drejtorite.csv'):
        by_department[r['slug']] += int(r['punonjes'])
    for slug, (funcs, units, _) in list(staff.items()):
        if not funcs and slug in by_department and sum(u['gjithsej'] for u in units) < by_department[slug]:
            del staff[slug]
    for slug, t in typed.items():
        if slug not in staff and any(r['punonjes_2026'] for r in t.values()):
            staff[slug] = ({c: ('', int(r['punonjes_2026'] or 0)) for c, r in t.items()}, [],
                           {'url': next(iter(t.values()))['burimi']})

    # Council decisions that give the staff by budget programme (typed in drejtorite.csv with its function code).
    for r in read_csv(HERE / 'drejtorite.csv'):
        if r['kodi'] and r['slug'] not in staff_c:
            funcs = staff.setdefault(r['slug'], ({}, [], {'url': r['burimi']}))[0]
            funcs[r['kodi']] = ('', funcs.get(r['kodi'], ('', 0))[1] + int(r['punonjes']))

    # Staff by unit only (Tiranë): spread the staff over the functions in proportion to their wages (art. 600).
    for slug, w in wages.items():
        if slug in staff and not staff[slug][0] and sum(w.values()):
            _, units, d = staff[slug]
            people, paid = sum(u['gjithsej'] for u in units), sum(w.values())
            staff[slug] = ({code: ('', round(v / paid * people)) for code, v in w.items()}, units, d)
            notes[slug].append(f'stafi sipas funksioneve është përafrim: {people} punonjësit e Pasqyrës 2 ndarë sipas '
                               'pagave (art. 600) të çdo funksioni')
            if any('Parashikimi 2025' in p for p in pages(local_path(slug, d['url']))):
                notes[slug].append('tabela e stafit të financuar nga transfertat sektoriale shkruan "Parashikimi 2025"; '
                                   'merret si 2026')

    # One name per function code: the most common spelling across documents.
    spellings: dict[str, Counter] = defaultdict(Counter)
    for funcs, *_ in list(spend.values()) + list(staff.values()):
        for code, (name, _) in funcs.items():
            if name:
                spellings[code][name] += 1
    names = {code: c.most_common(1)[0][0] for code, c in spellings.items()}

    pop = population()
    rows = []
    # A bashki known only from its narrative report: the programmes it lists, as offered, with no figures.
    for slug in sorted(set(listed) - set(spend) - set(staff)):
        for code in sorted(listed[slug] & set(names)):
            rows.append({'slug': slug, 'kodi': code, 'funksioni': names[code], 'ofrohet': 1,
                         'shenime': 'nga relacioni i buxhetit: programi përmendet, pa shifra'})
    for slug in sorted(set(spend) | set(staff)):
        f4, d4 = spend.get(slug, ({}, None))
        f5, _, d5 = staff.get(slug, ({}, [], None))
        for code in sorted(set(f4) | set(f5)):
            s = f4[code][1] if code in f4 else None
            n = f5[code][1] if code in f5 else None
            rows.append({'slug': slug, 'kodi': code, 'funksioni': names.get(code, ''),
                         'ofrohet': int(bool(s) or bool(n)),
                         'shpenzime_2026_mije_lek': '' if s is None else s,
                         'punonjes_2026': '' if n is None else n,
                         'lek_per_banor': '' if s is None else round(s * 1000 / pop[slug]),
                         'punonjes_per_1000_banore': '' if n is None else round(n * 1000 / pop[slug], 2),
                         'burimi_shpenzimeve': d4['url'] if d4 and code in f4 else '',
                         'burimi_stafit': d5['url'] if d5 and code in f5 else '',
                         'shenime': '; '.join(dict.fromkeys(notes[slug]))})
    missing = {r['kodi'] for r in rows if not r['funksioni']}
    assert not missing, f'function codes without a name: {missing}'

    # Rating, per function, only for services and only where at least 5 bashki report it with a value above zero.
    for key, out in (('lek_per_banor', 'vleresimi_shpenzimeve'), ('punonjes_per_1000_banore', 'vleresimi_stafit')):
        by_code = defaultdict(list)
        for r in rows:
            if r.get(key, '') != '' and r[key] > 0:
                by_code[r['kodi']].append(r[key])
        for r in rows:
            vals = by_code[r['kodi']]
            ok = r['kodi'] not in NOT_A_SERVICE and r.get(key, '') != '' and len(vals) >= 5
            r[out] = rate(r[key], statistics.median(vals)) if ok else ''

    fields = ['slug', 'kodi', 'funksioni', 'ofrohet', 'shpenzime_2026_mije_lek', 'lek_per_banor',
              'vleresimi_shpenzimeve', 'punonjes_2026', 'punonjes_per_1000_banore', 'vleresimi_stafit',
              'burimi_shpenzimeve', 'burimi_stafit', 'shenime']
    write('sherbimet.csv', rows, fields)

    unit_rows = [{'slug': slug, **u, 'burimi': d['url']} for slug, (_, units, d) in sorted(staff.items()) for u in units]
    write('stafi.csv', unit_rows,
          ['slug', 'kodi_njesise', 'njesia', 'te_perhershem', 'me_kontrate', 'gjithsej', 'burimi'])
    total = summary(rows, unit_rows, pop)
    write('permbledhje.csv', total, list(total[0]))
    write('lexuar.csv', log, ['slug', 'status', 'label', 'url', 'lexuar'])
    print(f'{len(spend)} bashki me shpenzime sipas funksionit, {len(staff)} me staf; '
          f'{len(rows)} rreshta shërbimesh, {len(unit_rows)} njësi')


def pick(d: dict) -> dict:
    return {k: d[k] for k in ('slug', 'status', 'label', 'url')}


if __name__ == '__main__':
    main()
