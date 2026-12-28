#!/usr/bin/env python3
"""Add the new rows of a workbook of European local election policies to data/politikat.csv (standard library only).

    python3 data/sources/politikat/import.py data/European_Local_Election_Policies_Expanded.xlsx

Rows are only added, never changed or removed: a row whose id is already there keeps what was edited by hand. A party of
the workbook that partite.csv does not list stops the import.
"""
import csv
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

HERE = Path(__file__).parent
TARGET = HERE.parents[1] / 'politikat.csv'
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
COLUMNS = {
    'id': 'Original row ID', 'qyteti': 'City / area', 'shteti': 'Country', 'viti': 'Election year',
    'kandidati': 'Candidate', 'partia': 'Party / list', 'fusha_burimore': 'Policy area', 'titulli': 'Proposed policy',
    'burimi': 'Reference URL', 'kontrolli': 'Review status',
}


def sheet(path, name):
    with zipfile.ZipFile(path) as z:
        strings = [''.join(t.text or '' for t in s.iter(M + 't')) for s in ET.fromstring(z.read('xl/sharedStrings.xml'))] \
            if 'xl/sharedStrings.xml' in z.namelist() else []
        targets = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        target = next(targets[s.get(REL)] for s in ET.fromstring(z.read('xl/workbook.xml')).iter(M + 'sheet') if s.get('name') == name)
        target = target.lstrip('/')
        root = ET.fromstring(z.read(target if target.startswith('xl/') else 'xl/' + target))
    for row in root.iter(M + 'row'):
        cells = {}
        for c in row:
            v = c.find(M + 'v')
            text = ''.join(t.text or '' for t in c.iter(M + 't')) if c.get('t') == 'inlineStr' else '' if v is None else v.text
            cells[re.match('[A-Z]+', c.get('r'))[0]] = strings[int(text)] if c.get('t') == 's' else text
        yield cells


def main(path):
    rows = list(sheet(path, 'Policies'))
    at = next(i for i, r in enumerate(rows) if 'Proposed policy' in r.values())
    letter = {name: col for col, name in rows[at].items()}
    attribution = letter['Attribution']
    with open(HERE / 'partite.csv', newline='', encoding='utf-8') as f:
        parties = {(r['shteti'], r['partia']) for r in csv.DictReader(f)}
    with open(TARGET, newline='', encoding='utf-8-sig') as f:
        head = f.readline()
        f.seek(0)
        sep = ';' if head.count(';') > head.count(',') else ','  # as Excel may have saved it
        reader = csv.DictReader(f, delimiter=sep)
        fields, known = reader.fieldnames, {r['id'] for r in reader}
    out = []
    for r in rows[at + 1:]:
        if not r.get(letter['Proposed policy']):
            continue
        row = {k: ' '.join(r.get(letter[v], '').split()) for k, v in COLUMNS.items()}
        row['id'] = f"eu-{row['id']}"
        if row['id'] in known:
            continue
        known.add(row['id'])
        if (row['shteti'], row['partia']) not in parties:
            sys.exit(f"partite.csv: mungon {row['shteti']} · {row['partia']}")
        # not usable as evidence: the workbook found no supporting passage, or the pledge was satire
        row['perdoret'] = 'jo' if row['kontrolli'].startswith('Needs confirmation') or r.get(attribution) == 'Satirical pledge' else 'po'
        out.append(row | {'lloji': 'evrope'})
    if out:
        with open(TARGET, 'a', newline='', encoding='utf-8') as f:
            csv.DictWriter(f, fields, restval='', delimiter=sep, lineterminator='\n').writerows(out)
    print(f"{len(out)} propozime të reja te {TARGET.name}")


if __name__ == '__main__':
    main(sys.argv[1])
