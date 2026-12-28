"""Architecture projects from the Art Crime edition of flamingo-dossier → arkitektura.csv, for /problemet/arkitektura/.

    python3 data/sources/dosja/arkitektura.py [path to flamingo-dossier]

Takes only the rows the dossier itself shows (`public_visibility=review`). The rows marked `hide_until_verified` must not be
copied here: every CSV under data/ is public in the catalogue. The phase is read from the original words, because the dossier's
own bucket counts "Unbuilt" as built. An unknown phase or place stops the script.
"""
import csv
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
SOURCE = Path(sys.argv[1] if len(sys.argv) > 1 else HERE.parents[3] / "flamingo-dossier") / "data/art"

TYPES = {"tower": "Kullë", "tourism": "Turizëm", "residential": "Banim", "planning": "Hapësirë publike ose plan",
         "culture": "Kulturë, sport ose institucion", "infrastructure": "Infrastrukturë", "commercial": "Tregti ose zyra", "other": ""}
PHASES = {
    "ndertuar": ["Executed", "Built"],
    "ne-ndertim": ["Under construction"],
    "projekt": ["Building permission phase (winning competition proposal)", "Competition proposal (dual first-prize recipient)",
                "Competition submission (concept design)", "Competition, winning entr", "Concept des", "Concept design",
                "Concept master plan", "Construction permit", "Construction permit – processing", "Definitive design",
                "Design development", "Detail design", "Development", "Permit phase", "Planning stage", "Preliminary design",
                "Preliminary project idea", "Procurement", "Schematic design", "Study"],
    "pa-ndertuar": ["Unbuilt", "Competition – unbuilt", "Lost competition", "Competition not assigned"],
    "": [""],
}
PHASE = {words: key for key, all_words in PHASES.items() for words in all_words}
# First match wins; "" is a place wider than one bashki.
PLACES = [("Vjosa River", "vlore tepelene permet"), ("Vlora County", ""), ("southern coast", ""), ("Durana", ""), ("Dhërmi", "himare"),
          ("Gjipe", "himare"), ("Ksamil", "sarande"), ("Butrint", "sarande"), ("Saranda", "sarande"), ("Shëngjin", "lezhe"),
          ("Petrela", "tirane"), ("Tirana", "tirane"), ("Vlora", "vlore"), ("Shkodra", "shkoder"), ("Durrës", "durres"),
          ("Korça", "korce"), ("Kavaja", "kavaje")]


def read(name):
    with open(SOURCE / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


links = {}
for x in read("lidhje.csv"):
    links.setdefault((x["dosje_id"], x["roli"]), []).append(x["emri"])

rows = []
for r in read("dosje.csv"):
    if not re.search(r"public_visibility=review(\s|$)", r["shenime_editoriale"]):
        continue
    of = lambda role: links.get((r["id"], role), [])
    place = "; ".join(of("workbook-location"))
    # A client that only repeats the place is a slip of the table.
    clients = [c for c in of("developer/client") if c != place]
    page = re.search(r"PDF page (\d+)", r["burimet"])
    # The size column also holds page numbers: only an area counts.
    size = r["kosto_tekst"].rstrip("*") if "m²" in r["kosto_tekst"] else ""
    rows.append({
        "id": re.sub(r"^full_v3_", "", r["id"]).replace("_", "-"), "projekti": r["titull"].rstrip("*").replace("“L\"", " “L”"),
        "bashkia": next(b for words, b in PLACES if words in place), "vendi": place, "viti": r["viti_fillimit"], "lloji": TYPES[r["kategori"]],
        "studio": "; ".join(of("architecture office")), "klienti": "; ".join(clients), "faza": PHASE[r["periudha"]],
        "faza_origjinale": r["periudha"], "siperfaqja": size, "faqja_pdf": page.group(1) if page else "",
    })

with open(HERE / "arkitektura.csv", "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, rows[0], lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
print(len(rows), "projects")
