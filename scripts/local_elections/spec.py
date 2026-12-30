"""Load a country spec: a folder with country.toml, pillars.toml, programme.toml and campaign.toml.

Built-in countries live in `local_elections/countries/<id>/`; any other folder can be given by path. A spec is
checked when it is loaded, so a broken reference (a recommendation naming a pillar or a framework that does not
exist) stops early with the file and the id.
"""
from __future__ import annotations

import csv
import os
import tomllib
from pathlib import Path
from typing import Any

from .model import Clause, Competence, CostBand, Material, Need, Phase, Pillar, Recommendation, Side, Spec, Step

COUNTRIES = Path(__file__).parent / "countries"
FILES = ("country.toml", "pillars.toml", "programme.toml", "campaign.toml")


class SpecError(ValueError):
    pass


def available() -> list[str]:
    return sorted(p.name for p in COUNTRIES.iterdir() if p.is_dir() and not p.name.startswith("_"))


def resolve(name_or_path: str) -> Path:
    p = Path(name_or_path)
    if p.is_dir():
        return p
    if (COUNTRIES / name_or_path).is_dir():
        return COUNTRIES / name_or_path
    raise SpecError(f"no country spec '{name_or_path}': give a folder, or one of {', '.join(available())}")


def _read(folder: Path) -> dict[str, dict[str, Any]]:
    out = {}
    for f in FILES:
        path = folder / f
        if not path.exists():
            raise SpecError(f"{path}: missing (a spec needs {', '.join(FILES)})")
        with path.open("rb") as fh:
            try:
                out[f] = tomllib.load(fh)
            except tomllib.TOMLDecodeError as e:
                raise SpecError(f"{path}: {e}") from e
    return out


def put(path: Path, text: str) -> None:
    """Write the file whole or not at all: `astro dev` reads it as soon as it changes, and would keep half a table."""
    new = path.with_name(f".{path.name}.tmp")
    new.write_text(text, encoding="utf-8", newline="")
    os.replace(new, path)


def read_csv(path: Path) -> list[dict[str, str]]:
    """A CSV as saved by hand: Excel in most European locales separates with semicolons and adds a BOM."""
    with path.open(encoding="utf-8-sig", newline="") as fh:
        head = fh.readline()
        fh.seek(0)
        return list(csv.DictReader(fh, delimiter=";" if head.count(";") > head.count(",") else ","))


def _catalogue(path: Path) -> list[dict[str, Any]]:
    """The scored rows (pikezohet = po) of a policies spreadsheet, as the [[recommendations]] they stand for."""
    if not path.exists():
        raise SpecError(f"{path}: missing (programme.toml, catalogue)")
    many = lambda s: [x.strip() for x in s.split(";") if x.strip()]  # noqa: E731
    out = []
    for r in read_csv(path):
        if r["pikezohet"] != "po":
            continue
        method, *args = r["nevoja"].split(":")
        keys = {"metric_percentile": ["metric"], "share_units_without": ["pillar", "kind"]}.get(method, [])
        try:
            if len(args) != len(keys):
                raise ValueError(f"nevoja '{r['nevoja']}' is not coverage_gap, metric_percentile:<metric> or share_units_without:<pillar>:<kind>")
            rec = {
                "id": r["id"], "domain": r["fusha"], "group": r["baza"], "title": r["titulli"], "body": r["pershkrimi"],
                "scope": r["vlen_per"] or "all", "basis": r["arsyeja"], "competence": r["niveli"], "cost": int(r["kosto"]) if r["kosto"] else None,
                "months": int(r["muaj"]), "frameworks": many(r["kornizat"]), "principles": many(r["parimet"]),
                "need": {"method": method, **dict(zip(keys, args))} if method else {}, "expertise": many(r["ekspertiza"]),
                "good_governance": [int(x) for x in many(r["parimet_e_qeverisjes"])],
                "evidence": {"expert": r["prova_eksperti"], "survey": r["prova_banoret"]},
                "draft": r["gjendja"] == "draft", "focus": r["kryesore"] == "po",
            }
            if r["objektivi"]:
                rec["target"] = float(r["objektivi"]) if "." in r["objektivi"] else int(r["objektivi"])
        except ValueError as e:
            raise SpecError(f"{path.name}, {r['id']}: {e}") from e
        out.append(rec)
    return out


def _clauses(raw: list[dict[str, Any]] | None) -> list[Clause]:
    return [Clause({k: v if isinstance(v, list) else [v] for k, v in c.items()}) for c in raw or []]


def load(name_or_path: str) -> Spec:
    folder = resolve(name_or_path)
    t = _read(folder)
    c, p, g, k = t["country.toml"], t["pillars.toml"], t["programme.toml"], t["campaign.toml"]

    pillars = {
        key: Pillar(
            key=key, label=v["label"], short=v.get("short", v["label"]), walk_m=float(v["walk_m"]),
            minutes=int(v["minutes"]), color=v.get("color", "#888888"), hint=v.get("hint", ""),
            match=_clauses(v.get("match")), exclude=_clauses(v.get("exclude")), in_index=v.get("in_index", True),
            extract=v.get("extract", []), in_priorities=v.get("in_priorities", True),
            on_map=v.get("on_map", True),
        )
        for key, v in p["pillars"].items()
    }
    sides = [Side(id=s["id"], label=s["label"], color=s.get("color", "#888"), prefixes=s.get("prefixes", [])) for s in c["sides"]]
    competences = {key: Competence(key, v["label"], float(v["score"])) for key, v in g["competences"].items()}
    costs = {
        int(key): CostBand(int(key), v["label"])
        for key, v in g["costs"].items()
    }
    recs = [
        Recommendation(
            id=r["id"], domain=r["domain"], group=r["group"], title=r["title"], body=r.get("body", ""),
            scope=r.get("scope", "all"), basis=r.get("basis", ""), competence=r["competence"], cost=None if r.get("cost") is None else int(r["cost"]),
            months=int(r["months"]), frameworks=r.get("frameworks", []), principles=r.get("principles", []),
            target=r.get("target"), need=Need(**r.get("need", {})), expertise=r.get("expertise", []),
            good_governance=r.get("good_governance", []), evidence=r.get("evidence", {}),
            draft=r.get("draft", False), focus=r.get("focus", False),
        )
        for r in [*(_catalogue(folder / g["catalogue"]) if "catalogue" in g else []), *g.get("recommendations", [])]
    ]
    phases = [
        Phase(ph["id"], ph["title"], ph.get("when", ""), ph.get("goal", ""),
              [Step(s["title"], s.get("body", ""), s.get("state", "missing"), s.get("link")) for s in ph.get("steps", [])])
        for ph in k.get("phases", [])
    ]
    materials = [
        Material(id=m["id"], group=m["group"], name=m["name"], how=m.get("how", ""), use=m.get("use", ""),
                 format=m.get("format"), paper=m.get("paper"), fields=m.get("fields", []),
                 checked=m.get("checked", False), kind=m.get("kind", "design"))
        for m in k.get("materials", [])
    ]
    spec = Spec(
        country=c["country"], pillars=pillars, sides=sides, homes=p.get("homes", {}), swing=c.get("swing", {}),
        reform=c.get("reform", {}), weights=g["weights"], competences=competences, costs=costs,
        time_fit=[(int(a), float(b)) for a, b in g["time_fit"]], frameworks=g.get("frameworks", {}),
        principles=g.get("principles", {}), groups=g.get("groups", {}), expertise=g.get("expertise", {}),
        recommendations=recs, phases=phases, material_groups=k.get("material_groups", {}), materials=materials,
        text_fields=k.get("text_fields", {}), good_governance=g.get("good_governance", {}), osm=c.get("osm", {}),
        path=str(folder),
    )
    check(spec)
    return spec


def check(spec: Spec) -> None:
    """References between the parts of a spec, and the gates every point must pass."""
    errors: list[str] = []
    domains = set(spec.pillars) | set(spec.weights.get("mapless_domains", []))
    ids: set[str] = set()
    for r in spec.recommendations:
        where = f"catalogue, recommendation {r.id}"
        if r.id in ids:
            errors.append(f"{where}: duplicate id")
        ids.add(r.id)
        if r.domain not in domains:
            errors.append(f"{where}: domain '{r.domain}' is neither a pillar nor in weights.mapless_domains")
        if r.group not in spec.groups:
            errors.append(f"{where}: group '{r.group}' not in [groups]")
        if r.competence not in spec.competences:
            errors.append(f"{where}: competence '{r.competence}' not in [competences]")
        if r.cost is not None and r.cost not in spec.costs:
            errors.append(f"{where}: cost band {r.cost} not in [costs]")
        errors += [f"{where}: framework '{f}' not in [frameworks]" for f in r.frameworks if f not in spec.frameworks]
        errors += [f"{where}: principle '{f}' not in [principles]" for f in r.principles if f not in spec.principles]
        # The gates: a point enters the programme only with at least one framework and one principle.
        if not r.frameworks:
            errors.append(f"{where}: needs at least one framework")
        if not r.principles:
            errors.append(f"{where}: needs at least one principle")
        n = r.need
        if n.method == "metric_percentile" and not n.metric:
            errors.append(f"{where}: metric_percentile needs a metric")
        if n.method == "share_units_without" and n.pillar not in spec.pillars:
            errors.append(f"{where}: share_units_without needs a pillar")
        if n.method not in ("coverage_gap", "metric_percentile", "share_units_without"):
            errors.append(f"{where}: unknown need method '{n.method}'")
    for m in spec.materials:
        if m.group not in spec.material_groups:
            errors.append(f"campaign.toml, material {m.id}: group '{m.group}' not in [material_groups]")
        errors += [f"campaign.toml, material {m.id}: field '{f}' not in [text_fields]" for f in m.fields if f not in spec.text_fields]
    for ph in spec.phases:
        errors += [f"campaign.toml, phase {ph.id}: state '{s.state}' must be ready, partial or missing"
                   for s in ph.steps if s.state not in ("ready", "partial", "missing")]
    if not any(not s.prefixes for s in spec.sides):
        errors.append("country.toml: one side needs no prefixes, to catch every other party")
    if errors:
        raise SpecError(f"{spec.path}:\n  " + "\n  ".join(errors))
