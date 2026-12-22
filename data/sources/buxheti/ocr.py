"""OCR the scanned budget documents (no text layer, or a text layer too garbled to read) into .cache/buxheti-ocr/, once.

    python3 data/sources/buxheti/ocr.py

Reads the 2026–2028 documents of buxheti.csv that fetch.py downloaded. A document is OCR'd when pdftotext finds
almost no text in it, or when it is listed in GARBLED. Each page is rendered at 300 dpi (pdftoppm) and read by
tesseract in Albanian, keeping the spacing between words so table columns stay apart. The text goes to
.cache/buxheti-ocr/<slug>/<file>.txt, pages separated by form feeds as pdftotext does; a document already there is
not read again. build.py uses these files for the documents without a text layer.

tesseract: the system one if installed, else the copy unpacked without root in .cache/tools/ (see the README).
"""
from __future__ import annotations

import csv
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
from fetch import local_path  # noqa: E402

OCR = ROOT / '.cache' / 'buxheti-ocr'
# Documents with a text layer that an earlier OCR got wrong (numbers split or mangled): read again.
GARBLED = {'bulqize/PBA-2026-2028-Dhjetor.pdf', 'divjake/Buxheti-2026.pdf'}


def tesseract() -> str:
    found = shutil.which('tesseract') or ROOT / '.cache/tools/tesseract'
    if not Path(found).exists():
        sys.exit('tesseract not found: install tesseract-ocr and tesseract-ocr-sqi, or see the README')
    return str(found)


def ocr_path(slug: str, url: str) -> Path:
    pdf = local_path(slug, url)
    return OCR / slug / (pdf.stem + '.txt')


def has_text(pdf: Path) -> bool:
    out = subprocess.run(['pdftotext', str(pdf), '-'], capture_output=True, text=True).stdout
    return len(out.split()) >= 200


def page_count(pdf: Path) -> int:
    info = subprocess.run(['pdfinfo', str(pdf)], capture_output=True, text=True).stdout
    return int(next(line.split()[1] for line in info.splitlines() if line.startswith('Pages')))


def read_page(tess: str, pdf: Path, n: int, tmp: Path) -> str:
    base = tmp / f'p{n}'
    subprocess.run(['pdftoppm', '-r', '300', '-gray', '-f', str(n), '-l', str(n), '-singlefile', '-png', str(pdf),
                    str(base)], check=True, capture_output=True)
    png = base.with_suffix('.png')
    out = subprocess.run([tess, str(png), '-', '-l', 'sqi', '--psm', '6', '-c', 'preserve_interword_spaces=1'],
                         capture_output=True, text=True).stdout
    png.unlink()
    return out


def main() -> None:
    tess = tesseract()
    with (HERE / 'buxheti.csv').open(encoding='utf-8') as fh:
        docs = [r for r in csv.DictReader(fh) if r['cycle'] == '2026-2028']
    for d in docs:
        pdf, out = local_path(d['slug'], d['url']), ocr_path(d['slug'], d['url'])
        if not pdf.exists() or out.exists() or (has_text(pdf) and f'{d["slug"]}/{pdf.name}' not in GARBLED):
            continue
        n = page_count(pdf)
        print(f'{d["slug"]}: {pdf.name} ({n} faqe)', flush=True)
        with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(6) as pool:
            text = list(pool.map(lambda i: read_page(tess, pdf, i, Path(tmp)), range(1, n + 1)))
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text('\f'.join(text), encoding='utf-8')


if __name__ == '__main__':
    main()
