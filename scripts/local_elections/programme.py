"""How each recommendation of the catalogue is scored for a municipality, and how its programme is picked.

Two scores, 0–100, never merged into one:

* **priority**: how much the municipality needs it. Open data (`need`), the expert panel (assessments) and, later,
  a resident survey, each weighted by `weights.priority` over the components that exist. The open-data part mixes the
  absolute gap with the municipality's position among all (`weights.need`).
* **feasibility**: how realistic it is in one mandate: who holds the competence, the cost against the size of the
  municipality, the time it takes; blended with the experts' judgement where there is one.

Then the programme: the top `tier.size` are the musts, the next as many the second priority, picked one by one by
need first and feasibility second, minus `tier.domain_penalty` per pick already in the same domain. A gap that may be
a hole in the map (no service of the kind mapped in any unit in scope) is never a must unless nothing else qualifies.
All weights live in the spec (programme.toml).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from statistics import median

from .model import Assessment, Dataset, Municipality, Recommendation, Spec, Unit
from .territory import hround, jsum

QUADRANTS = {
    "start": "Start in year one: high need, doable within the mandate.",
    "prepare": "Prepare and find partners: high need, but needs funds, the government or time.",
    "verify": "Verify first: high need on the map, but no such service is mapped; it may be the map's gap.",
    "quick": "Easy, not urgent: doable quickly, lower need.",
    "later": "Not now: lower need and hard to deliver.",
}


def percentile(v: float, values: list[float]) -> float:
    return jsum(1 for x in values if x < v) / len(values) if values else 0.0


def _clamp(x: float) -> float:
    return max(0.0, min(1.0, x))


def in_scope(r: Recommendation, units: list[Unit], min_homes: int) -> list[Unit]:
    return [u for u in units if u.indicators.homes >= min_homes and (r.scope == "all" or u.kind == r.scope)]


def mapless(spec: Spec, r: Recommendation) -> bool:
    return r.domain not in spec.pillars


@dataclass
class ExpertView:
    final: list[Assessment]
    pending: int
    raters: dict[str, int]
    need: int | None
    feasibility: int | None
    spread: int
    disagree: bool
    field: str | None


@dataclass
class Scored:
    rec: Recommendation
    priority: int | None
    components: dict[str, int | None]
    feasibility: int
    feasibility_parts: dict[str, float]
    #: Feasibility computed from the parts alone, before the experts' judgement is blended in.
    feasibility_model: int
    quadrant: str | None
    low_confidence: bool
    experts: ExpertView
    units: list[Unit]
    basis: str
    tier: str | None = None
    filler: bool = False
    rank_score: float = field(default=0.0, repr=False)


class Scorer:
    """Scores the catalogue for any municipality of a dataset. The relative component compares each municipality
    with the base map (before mergers), computed once."""

    def __init__(self, spec: Spec, ds: Dataset):
        self.spec, self.ds, self.w = spec, ds, spec.weights
        self.min_homes = self.w.get("min_homes", 50)
        base = [m for m in ds.municipalities.values() if not m.parts]
        self.metric_values: dict[str, list[float]] = {}
        for r in spec.recommendations:
            if r.need.metric:
                self.metric_values[r.need.metric] = [m.metrics[r.need.metric] for m in base if r.need.metric in m.metrics]
        self.national = {
            r.id: [x for m in base if (x := self.absolute_need(r, m, ds.units_of(m.slug))) is not None]
            for r in spec.recommendations
        }

    # ------------------------------------------------------------------------------------------- need

    def absolute_need(self, r: Recommendation, m: Municipality, units: list[Unit]) -> float | None:
        n = r.need
        if n.method == "metric_percentile":
            v = m.metrics.get(n.metric or "")
            return percentile(v, self.metric_values.get(n.metric or "", [])) if v is not None else None
        if n.method == "share_units_without":
            pool = [u for u in units if u.indicators.homes >= self.min_homes and (not n.kind or u.kind == n.kind)]
            return jsum(1 for u in pool if u.indicators.counts.get(n.pillar or "", 0) == 0) / len(pool) if pool else None
        if mapless(self.spec, r) or r.target is None:
            return None
        scoped = in_scope(r, units, self.min_homes)
        homes = jsum(u.indicators.homes for u in scoped)
        if not homes:
            return None
        return jsum(u.indicators.homes * _clamp((r.target - u.indicators.access[r.domain]) / r.target) for u in scoped) / homes

    # ------------------------------------------------------------------------------------------- parts

    def affordability(self, cost: int, population: int) -> float:
        for threshold, score in self.spec.costs[cost].affordability:
            if population >= threshold:
                return score
        return self.spec.costs[cost].affordability[-1][1]

    def time_fit(self, months: int) -> float:
        for limit, score in self.spec.time_fit:
            if months <= limit:
                return score
        return self.spec.time_fit[-1][1]

    def experts(self, items: list[Assessment]) -> ExpertView:
        ew = self.w["expert"]
        final = [a for a in items if a.status == "final"]
        needs = [a.need for a in final if a.need is not None]
        feas = [a.feasibility for a in final if a.feasibility is not None]
        spread = max(needs) - min(needs) if len(needs) > 1 else 0
        yes = jsum(1 for a in final if a.field == "confirmed")
        no = jsum(1 for a in final if a.field == "refuted")
        from_five = lambda xs: hround((median(xs) - 1) * 25) if len(xs) >= ew["min_raters"] else None  # noqa: E731
        return ExpertView(final, len(items) - len(final), {"need": len(needs), "feasibility": len(feas)}, from_five(needs), from_five(feas), spread,
                          spread >= ew["disagree"], "confirmed" if yes > no else "refuted" if no > yes else None)

    def _combine(self, parts: dict[str, int | None]) -> int | None:
        w = self.w["priority"]
        have = [k for k, v in parts.items() if v is not None]
        if not have:
            return None
        return hround(jsum(w[k] * parts[k] for k in have) / jsum(w[k] for k in have))

    # ------------------------------------------------------------------------------------------- score

    def score(self, m: Municipality) -> list[Scored]:
        spec, w = self.spec, self.w
        units = self.ds.units_of(m.slug)
        population = int(m.metrics.get("population") or m.population or 0)
        assessed: dict[str, list[Assessment]] = {}
        for a in self.ds.assessments:
            if a.municipality == m.slug:
                assessed.setdefault(a.recommendation, []).append(a)
        out: list[Scored] = []
        for r in spec.recommendations:
            scoped = in_scope(r, units, self.min_homes)
            if r.scope != "all" and not scoped:
                continue
            ex = self.experts(assessed.get(r.id, []))
            ab = self.absolute_need(r, m, units)
            rel = None if ab is None or r.ranked else percentile(ab, self.national.get(r.id, []))
            computed = None if ab is None else hround(100 * ab) if r.ranked else hround(
                100 * (w["need"]["absolute"] * ab + w["need"]["relative"] * (rel or 0)))
            refuted = ex.field == "refuted"  # the field check found the service: the gap was the map's
            data = None if refuted else computed
            priority = self._combine({"data": data, "expert": ex.need, "survey": None})
            if priority is None and refuted:
                priority = 0
            parts = {"competence": spec.competences[r.competence].score, "affordability": self.affordability(r.cost, population),
                     "time": self.time_fit(r.months)}
            fw = w["feasibility"]
            model = hround(100 * jsum(fw[k] * parts[k] for k in parts))
            share = w["expert"]["feasibility_share"]
            feas = model if ex.feasibility is None else hround((1 - share) * model + share * ex.feasibility)
            pillar = None if mapless(spec, r) else r.domain
            coverage = r.need.method == "coverage_gap"
            map_gap = bool(pillar and coverage and scoped and all(u.indicators.counts.get(pillar, 0) == 0 for u in scoped))
            low = map_gap and not ex.field
            s = w["split"]
            quadrant = None if priority is None else (
                ("verify" if low else "start" if feas >= s["feasibility"] else "prepare") if priority >= s["priority"]
                else "quick" if feas >= s["feasibility"] else "later")
            if pillar and coverage and r.target is not None:
                where = sorted((u for u in scoped if u.indicators.access[pillar] < r.target), key=lambda u: u.indicators.access[pillar])[:3]
            elif r.need.method == "share_units_without":
                pool = [u for u in units if u.indicators.homes >= self.min_homes and (not r.need.kind or u.kind == r.need.kind)]
                where = sorted((u for u in pool if u.indicators.counts.get(r.need.pillar, 0) == 0), key=lambda u: -u.indicators.homes)[:3]
            else:
                where = []
            label = spec.country.get("scope_labels", {}).get(r.scope, "")
            out.append(Scored(
                rec=r, priority=priority,
                components={"data": data, "absolute": None if ab is None else hround(100 * ab),
                            "relative": None if rel is None else hround(100 * rel), "expert": ex.need, "survey": None},
                feasibility=feas, feasibility_parts=parts, feasibility_model=model, quadrant=quadrant, low_confidence=low, experts=ex,
                units=where, basis=re.sub(r"\s+", " ", r.basis.replace("{scope}", label)),
            ))
        out.sort(key=lambda x: (-(x.priority if x.priority is not None else -1), -x.feasibility))
        return out

    # ------------------------------------------------------------------------------------------- tiers

    def tiers(self, scored: list[Scored]) -> dict[str, list[Scored]]:
        t = self.w["tier"]
        size, floor, penalty = t["size"], t["min_priority"], t["domain_penalty"]
        rank = lambda s: 0 if s.priority is None else t["priority"] * s.priority + t["feasibility"] * s.feasibility  # noqa: E731
        strong = lambda s: s.priority is not None and s.priority >= floor  # noqa: E731
        pools = [([s for s in scored if strong(s) and not s.low_confidence], False),
                 ([s for s in scored if strong(s) and s.low_confidence], True),
                 ([s for s in scored if s.priority is None], True)]
        picked: list[Scored] = []

        def value(s: Scored) -> float:
            base = s.feasibility if s.priority is None else rank(s)
            return base - penalty * jsum(1 for p in picked if p.rec.domain == s.rec.domain)

        for pool, filler in pools:
            left = list(pool)
            while left and len(picked) < 2 * size:
                left.sort(key=lambda s: (-value(s), -s.feasibility))
                s = left.pop(0)
                s.filler = filler
                picked.append(s)
        for i, s in enumerate(picked):
            s.tier = "must" if i < size else "second"
            s.rank_score = rank(s)
        ids = {s.rec.id for s in picked}
        return {"must": picked[:size], "second": picked[size:], "others": [s for s in scored if s.rec.id not in ids]}
