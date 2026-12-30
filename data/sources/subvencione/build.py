"""How much each kind of subsidy (llojet.csv) is needed in each bashki -> nevoja.csv. Run: python3 data/sources/subvencione/build.py

Reuses the needs, figures and limits of scripts/local_elections/rules.py. Research only: no programme or page reads the result.
"""
import csv
import statistics
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from local_elections import rules  # noqa: E402

HIGH, MEDIUM = 0.6, 0.3  # the levels: a choice, not a standard
FEW_STOPS = 20  # % of homes near a stop; under it a free ticket helps few (the map misses stops)
NO_PLACES = 0.7  # degree of the need for kindergarten places above which places come first
BERAT_FAMILIES = 63


def rows(name: str) -> list[dict]:
    with open(HERE / name, newline="") as f:
        return list(csv.DictReader(f))


def degree(w, part: str, place: str) -> float | None:
    """`nevoja:<id>` is a need of needs.csv; `<indicator>:<from>:<full>` is a figure with its own limits."""
    if part.startswith("nevoja:"):
        return w.measured[part.split(":", 1)[1], place]["degree"]
    indicator, lo, hi = part.rsplit(":", 2)
    known = w.values[indicator]
    return rules.degree(known[place], dict(nga=lo, plote=hi), known) if place in known else None


def main() -> None:
    w = rules.work(ROOT)
    v = w.values
    fact = {(r["place"], r["variable"]): float(r["value"]) for r in w.facts if r["value"]}
    berat = BERAT_FAMILIES / fact["berat", "population.households"]
    out = []
    for p in w.data.places:
        people, homes = v["population.total"][p], v["population.households"][p]
        aid = v["smp:ndihma_ekonomike_perfitues_per_1000_njef"][p] / 1000
        children = [fact.get((o, "services.kindergarten_children")) for o in w.munis[p]]
        how_many = {
            "qira": homes * berat,
            "cerdhe": sum(children) * aid if all(c is not None for c in children) else None,
            "uji": homes * aid, "ngrohje": homes * aid, "tarifa": homes * aid,
            "autobus": people * v["population.age_65_plus_share"][p] / 100,
            "fermere": people * (100 - v["population.urban_share"][p]) / 100,
            "biznes": people / 1000,
            "pallate": homes * v["infrastructure.apartment_share"][p] / 100,
            "mjeke": v["services.hospital_open_posts"].get(p),
        }
        own = v["smp:te_ardhurat_e_veta_per_fryme"][p] * people
        for t in rows("llojet.csv"):
            parts = t["treguesit"].split(";")
            known = [d for part in parts if (d := degree(w, part, p)) is not None]
            need = statistics.mean(known) if known else None
            n, unit = how_many[t["lloji"]], t["kosto_njesi_leke"]
            cost = n * float(unit) if n is not None and unit else None
            first = ""
            if t["lloji"] == "autobus" and v["services.transport.access"][p] < FEW_STOPS:
                first = "linja e para: pak banesa kanë stacion afër"
            if t["lloji"] == "cerdhe" and (w.measured["kopsht-pa-vend", p]["degree"] or 0) >= NO_PLACES:
                first = "vendet e para: shumë fëmijë janë jashtë kopshtit"
            out.append(dict(
                bashkia=p, emri=w.names[p], lloji=t["lloji"],
                nevoja="" if need is None else f"{need:.2f}",
                niveli="" if need is None else "e lartë" if need >= HIGH else "mesatare" if need >= MEDIUM else "e ulët",
                tregues=f"{len(known)}/{len(parts)}", sa="" if n is None else round(n),
                kosto_mije_leke="" if cost is None else round(cost / 1000),
                ndaj_te_ardhurave_te_veta="" if cost is None else f"{100 * cost / own:.1f}", me_pare=first))
    with open(HERE / "nevoja.csv", "w", newline="") as f:
        c = csv.DictWriter(f, out[0].keys(), lineterminator="\n")
        c.writeheader()
        c.writerows(out)


if __name__ == "__main__":
    main()
