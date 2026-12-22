"""Download the budget documents listed in buxheti.csv into .cache/buxheti/<slug>/, once.

    python3 data/sources/buxheti/fetch.py           # fetch what is missing
    python3 data/sources/buxheti/fetch.py --force   # fetch everything again

A file already in the cache is never downloaded again; a response that is not a PDF is not cached. The cache is
gitignored (.cache/*): the documents are large and public, so only their links are committed.
"""
import csv
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CSV = Path(__file__).with_name('buxheti.csv')
CACHE = ROOT / '.cache' / 'buxheti'


def local_path(slug: str, url: str) -> Path:
    """Where a document is kept: its slug folder and the file name from its URL."""
    name = urllib.parse.unquote(Path(urllib.parse.urlparse(url).path).name) or 'dokument.pdf'
    return CACHE / slug / name


def main(force: bool = False) -> None:
    got = skipped = failed = 0
    for row in csv.DictReader(CSV.open(encoding='utf-8')):
        target = local_path(row['slug'], row['url'])
        if target.exists() and target.stat().st_size > 0 and not force:
            skipped += 1
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(row['url'], headers={'User-Agent': 'Mozilla/5.0'})
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
        except Exception as e:  # noqa: BLE001 - report and go on with the other documents
            print(f'FAIL {row["slug"]}: {row["url"]} ({e})')
            failed += 1
            continue
        if not data.startswith(b'%PDF'):  # an error or firewall page: do not cache it, so the next run tries again
            print(f'FAIL {row["slug"]}: {row["url"]} (not a PDF, {len(data)} bytes)')
            failed += 1
            continue
        target.write_bytes(data)
        print(f'ok   {target.relative_to(ROOT)} ({len(data) // 1024} KB)')
        got += 1
    print(f'{got} downloaded, {skipped} already cached, {failed} failed')


if __name__ == '__main__':
    main(force='--force' in sys.argv)
