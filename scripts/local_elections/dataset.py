"""The dataset on disk: one folder of JSON files, the same for every country.

    dataset/
      meta.json          country (spec id), generated_at, sources
      territory.json     municipalities and units, with their indicators and metrics
      politics.json      mandates, unit_results, councils, candidates, scandals, events
      programme.json     local_points, assessments (both optional)

Anything a team writes by hand (a spreadsheet, a CMS, a script) only has to produce these files.
"""
from __future__ import annotations

import dataclasses
import json
from pathlib import Path
from typing import Any

from .model import (Assessment, Candidate, Case, Council, Dataset, Indicators, LocalPoint, Mandate, Municipality,
                    Source, Unit, UnitResult)

STANDARD_VERSION = "0.1"


def _plain(x: Any) -> Any:
    if dataclasses.is_dataclass(x):
        return {f.name: _plain(getattr(x, f.name)) for f in dataclasses.fields(x)}
    if isinstance(x, dict):
        return {str(k): _plain(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [_plain(v) for v in x]
    return x


def _write(path: Path, data: Any) -> None:
    path.write_text(json.dumps(_plain(data), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def save(ds: Dataset, folder: str | Path) -> Path:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    _write(out / "meta.json", {"standard": STANDARD_VERSION, "country": ds.country, "generated_at": ds.generated_at, "sources": ds.sources})
    base = [m for m in ds.municipalities.values() if not m.parts]  # merged ones are rebuilt from the spec
    _write(out / "territory.json", {"municipalities": base, "units": ds.units})
    _write(out / "politics.json", {"mandates": ds.mandates, "unit_results": ds.unit_results, "councils": ds.councils,
                                   "candidates": ds.candidates, "scandals": ds.scandals, "events": ds.events})
    _write(out / "programme.json", {"local_points": ds.local_points, "assessments": ds.assessments})
    return out


def _src(d: dict | None) -> Source | None:
    return Source(**d) if d else None


def _srcs(xs: list | None) -> list[Source]:
    return [Source(**s) for s in xs or []]


def _ind(d: dict | None) -> Indicators:
    return Indicators(**(d or {}))


def load(folder: str | Path) -> Dataset:
    f = Path(folder)

    def read(name: str) -> dict:
        p = f / name
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}

    meta, terr, pol, prog = read("meta.json"), read("territory.json"), read("politics.json"), read("programme.json")
    if not meta or not terr:
        raise FileNotFoundError(f"{f}: not a dataset (needs meta.json and territory.json)")
    munis = {m["slug"]: Municipality(**{**m, "indicators": _ind(m.get("indicators"))}) for m in terr["municipalities"]}
    units = [Unit(**{**u, "indicators": _ind(u.get("indicators"))}) for u in terr.get("units", [])]
    case = lambda d: Case(**{**d, "sources": _srcs(d.get("sources"))})  # noqa: E731
    return Dataset(
        country=meta["country"], generated_at=meta.get("generated_at", ""), sources=_srcs(meta.get("sources")),
        municipalities=munis, units=units,
        mandates=[Mandate(**{**m, "sources": _srcs(m.get("sources"))}) for m in pol.get("mandates", [])],
        unit_results=[UnitResult(**r) for r in pol.get("unit_results", [])],
        councils=[Council(**{**c, "source": _src(c.get("source"))}) for c in pol.get("councils", [])],
        candidates=[Candidate(**c) for c in pol.get("candidates", [])],
        scandals=[case(s) for s in pol.get("scandals", [])],
        events=[case(e) for e in pol.get("events", [])],
        local_points=[LocalPoint(**{**p, "sources": _srcs(p.get("sources"))}) for p in prog.get("local_points", [])],
        assessments=[Assessment(**a) for a in prog.get("assessments", [])],
    )


def validate(ds: Dataset, spec) -> list[str]:
    """Problems that would make the analysis wrong, as readable lines (empty: fine)."""
    out: list[str] = []
    keys = set(spec.pillars)
    for m in ds.municipalities.values():
        if missing := keys - set(m.indicators.access):
            out.append(f"municipality {m.slug}: no access for {', '.join(sorted(missing))}")
    for u in ds.units:
        if u.municipality not in ds.municipalities:
            out.append(f"unit {u.slug}: unknown municipality {u.municipality}")
        if u.kind not in ("urban", "rural"):
            out.append(f"unit {u.municipality}/{u.slug}: kind must be urban or rural, not {u.kind}")
    sides = {s.id for s in spec.sides}
    for c in ds.councils:
        if bad := set(c.seats) - sides:
            out.append(f"council {c.municipality} {c.year}: unknown sides {', '.join(sorted(bad))}")
        if sum(c.seats.values()) > c.total:
            out.append(f"council {c.municipality} {c.year}: seats add up to more than {c.total}")
    for into, recv in spec.reform.get("merged_into", {}).items():
        for s in (into, recv):
            if s not in ds.municipalities:
                out.append(f"reform: {s} is not a municipality of the dataset")
    unsourced = sum(1 for c in ds.scandals + ds.events if not c.sourced)
    if unsourced:
        out.append(f"{unsourced} cases or events have no source URL: they are not counted")
    recs = {r.id for r in spec.recommendations}
    for a in ds.assessments:
        if a.recommendation not in recs:
            out.append(f"assessment {a.municipality}/{a.recommendation}: unknown recommendation")
    return out
