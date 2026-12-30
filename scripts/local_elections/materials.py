"""What the campaign materials say of each city, from its programme (adapt.py): data/generated/adapt/materials.json, read by src/materials/facts.ts."""
from __future__ import annotations

import math
import statistics
from collections import defaultdict
from pathlib import Path

from . import spec as specs

FELT = 10  # %: a smaller share is no headline
LEGAL = 2000  # residents for one firefighter: the most the law allows (152/2015: one for 1.500–2.000)
HEADLINES, SHEET = 3, 10  # problems with their policy on a material; policies on the programme sheet


def materials(w, site: dict, points: dict) -> dict:
    """What the campaign materials say of each city: up to HEADLINES problems, each with the policy that answers it, and SHEET policies.

    A problem gets in only if phrases.csv has a sentence for one of its figures. The table leaves out what is no problem in itself
    (how many are old or have a car), figures of the whole region, and those a passer-by would not understand. First what two sources
    confirm; then what one shows; last what rests on the map alone, where a missing service may be missing only from the map. Within
    each, what is worse here than in most other cities. Sources that disagree say nothing on a poster, nor does a share under FELT, or a
    figure compared with the other cities (`{mesi}`) that is no worse than in half of them.

    `problems` has the same kind of sentence for every policy that has one there, chosen or not, for the menu Politikat of the editor.

    `si` says how the figure is read: `sa` as it is, `mungon` what is missing to 100%, `renie` a fall, `per-1500` how many residents one
    of them serves, when the source counts them for 1.500.
    """
    phrases = {r["treguesi"]: r for r in specs.read_csv(Path(w.spec.path) / "phrases.csv")}
    if odd := {i for i, r in phrases.items() if i not in w.values or r["si"] not in ("sa", "mungon", "renie", "per-1500")}:
        raise ValueError(f"phrases.csv: unknown indicator or `si`: {', '.join(sorted(odd))}")

    def said(indicator: str, value: float) -> dict | None:
        """The figure as the first word of its sentence, or none when it is no problem to print."""
        r = phrases[indicator]
        text, middle = r["teksti"], statistics.median(w.values[indicator].values())
        if "{mesi}" in text:  # "over 30", "under 14": rounded so that it still holds for half of them
            over = "mbi {mesi}" in text
            if value >= middle if over else value <= middle:
                return None
            text = text.replace("{mesi}", str(math.floor(middle) if over else math.ceil(middle)))
        if r["si"] == "per-1500":
            residents = round(1500 / value / 100) * 100
            shown = f"{residents:,}".replace(",", ".") if residents > LEGAL else ""
        elif r["si"] == "sa" and not text.startswith("e "):
            shown = (f"{value:.1f}" if value < 30 else f"{value:.0f}").removesuffix(".0").replace(".", ",")
        else:
            x = {"sa": value, "mungon": 100 - value, "renie": -value}[r["si"]]
            shown = f"{int(x + 0.5)}%" if x >= FELT else ""
        return {"value": shown, "text": text, "source": r["burimi"]} if shown else None

    def short(body: str) -> str:
        """The first statement of a policy's description."""
        line = body.removeprefix("Kudo: ").split(". ")[0].split("; ")[0].rstrip(".")
        return f"{line[0].upper()}{line[1:]}."

    def sentences(needs: list[dict]) -> list[tuple]:
        return [(n, f, line) for n in needs if n["proof"] != "kunder" for f in n["figures"]
                if f["indicator"] in phrases and (line := said(f["indicator"], f["value"]))]

    out = {}
    for place, c in site.items():
        problems = {s["id"]: lines[0][2] for s in points[place] if (lines := sentences([n for n in s["needs"] if n["strength"] > 0]))}
        found = []
        for p in c["policies"]:
            lines = sentences(p["needs"])
            if lines:
                n, f, line = lines[0]
                problems[p["id"]] = line
                on_map = line["source"] == "OpenStreetMap"
                found.append(((on_map, n["proof"] != "konfirmuar", -n["worse"] / max(n["of"], 1)), p["id"], {**line, "indicator": f["indicator"]}))
        # two that share a place in the programme share a line of the sheet too: the first to come has it and names the other
        home = {p["id"]: p.get("with", p["id"]) for p in c["policies"]}
        best = {}  # one headline for each place
        for x in sorted(found, key=lambda x: x[0]):
            best.setdefault(home[x[1]], x)
        found = list(best.values())[:HEADLINES]
        paired = [i for _, i, _ in found]
        ids, beside = list(paired), defaultdict(list)
        for i in (p["id"] for p in c["policies"] if p["id"] not in paired):
            if first := next((x for x in ids if home[x] == home[i]), None):
                beside[first].append(i)
            else:
                ids.append(i)
        ids = ids[:SHEET]
        out[place] = {
            "lacks": [{**x, "policy": i} for _, i, x in found],  # the ids and the source of each are for src/pages/[city]/profili.xlsx.ts
            "proposals": [w.policies[i]["titulli"] for i in paired],
            "policies": [{"id": i, "title": w.policies[i]["titulli"], "body": short(w.policies[i]["pershkrimi"]),
                          **({"with": [w.policies[x]["titulli"] for x in beside[i]]} if beside[i] else {})} for i in ids],
            "sources": list(dict.fromkeys(x["source"] for *_, x in found)),
            "problems": problems,
        }
    return out
