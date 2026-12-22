"""The map the election is held on, and the summary figures of access.

A territorial reform (Albania, 9 Oct 2026: 61 → 46 bashki) merges whole municipalities into a receiving one. Units
move whole, so a merged municipality is added up from its parts: counts, homes and areas are sums, access is weighted
by residential floor area, quality by the floor area that reaches a rated service. The election map is the
municipalities the reform leaves alone plus the merged ones, and ranks are taken on it.
"""
from __future__ import annotations

import math

from .model import Dataset, Indicators, Municipality, Spec, Unit


def jsum(xs) -> float:
    """Add left to right, as JavaScript does. Python's sum() compensates float errors (3.12+), which changes the last
    bits, and on a .5 boundary the rounding: figures would no longer match the site's."""
    total = 0
    for x in xs:
        total = total + x
    return total


def hround(x: float, d: int = 0) -> float:
    """Round half up, as JavaScript's Math.round does (Python's round() goes to even): figures match the site."""
    f = 10 ** d
    v = math.floor(x * f + 0.5) / f
    return int(v) if d == 0 else v


def index_of(spec: Spec, access: dict[str, float]) -> float:
    """Equal-weight mean coverage of the pillars in the index."""
    keys = spec.index_pillars
    return hround(jsum(access.get(k, 0) for k in keys) / len(keys), 1) if keys else 0.0


def grade(v: float) -> int:
    """Five steps for an access share: 1 missing, 2 weak, 3 partial, 4 good, 5 full."""
    return 5 if v >= 95 else 4 if v >= 85 else 3 if v >= 70 else 2 if v >= 40 else 1


GRADES = ["", "missing", "weak", "partial", "good", "full"]


def by_weakness(access: dict[str, float], keys: list[str] | None = None) -> list[str]:
    """Pillars from weakest to strongest; only `keys` (the spec's priority pillars) when given."""
    return sorted([k for k in access if keys is None or k in keys], key=lambda k: access[k])


def weakest(units: list[Unit], pillar: str, n: int = 3, min_homes: int = 50) -> list[Unit]:
    return sorted((u for u in units if u.indicators.homes >= min_homes), key=lambda u: u.indicators.access[pillar])[:n]


def priorities_of(unit: Unit, city: Municipality, keys: list[str] | None = None) -> list[str]:
    """Pillars a unit should act on first: below 85 % or clearly below its municipality."""
    a, c = unit.indicators.access, city.indicators.access
    return [k for k in by_weakness(a, keys) if a[k] < 85 or a[k] < c.get(k, 0) - 5]


# ------------------------------------------------------------------------------------------------------ reform


def merged_into(spec: Spec) -> dict[str, str]:
    return dict(spec.reform.get("merged_into", {}))


def receivers(spec: Spec) -> list[str]:
    return list(dict.fromkeys(merged_into(spec).values()))


def merged_slug(spec: Spec, receiver: str) -> str:
    return receiver + spec.reform.get("slug_suffix", "-plus")


def parts_of(spec: Spec, slug: str) -> list[str]:
    suffix = spec.reform.get("slug_suffix", "-plus")
    if not slug.endswith(suffix):
        return []
    r = slug[: -len(suffix)]
    return [r, *[s for s, into in merged_into(spec).items() if into == r]]


def combine(spec: Spec, parts: list[Municipality], slug: str) -> Municipality:
    keys = list(spec.pillars)
    ind = [p.indicators for p in parts]
    floor = jsum(i.floor_km2 for i in ind)
    rated_w = lambda i, k: i.rated.get(k, 0) / 100 * i.floor_km2  # noqa: E731

    def quality(k: str) -> float | None:
        w = jsum(rated_w(i, k) for i in ind if i.quality.get(k) is not None)
        return hround(jsum(i.quality[k] * rated_w(i, k) for i in ind if i.quality.get(k) is not None) / w) if w else None

    head = parts[0]
    pops = [p.population for p in parts]
    metrics = {}
    for name in spec.weights.get("additive_metrics", ["population"]):
        vals = [p.metrics.get(name) for p in parts]
        if all(v is not None for v in vals):
            metrics[name] = jsum(vals)
    access = {k: hround(jsum(i.access.get(k, 0) * i.floor_km2 for i in ind) / floor, 1) if floor else 0 for k in keys}
    return Municipality(
        slug=slug, name=head.name + spec.reform.get("name_suffix", "+"), region=head.region,
        population=jsum(pops) if all(pops) else None, population_source=head.population_source if all(pops) else None,
        center=head.center, metrics=metrics, parts=[p.slug for p in parts],
        osm_id=1000 + head.osm_id if head.osm_id is not None else None,
        indicators=Indicators(
            homes=jsum(i.homes for i in ind), floor_km2=hround(floor, 2), area_km2=hround(jsum(i.area_km2 for i in ind), 1),
            counts={k: jsum(i.counts.get(k, 0) for i in ind) for k in keys}, access=access, index=index_of(spec, access),
            quality={k: quality(k) for k in keys},
            rated={k: hround(100 * jsum(rated_w(i, k) for i in ind) / floor, 1) if floor else 0 for k in keys},
            floor_without={k: hround(jsum(i.floor_without.get(k, 0) for i in ind), 2) for k in keys},
            cycle_km=hround(jsum(i.cycle_km for i in ind), 1),
        ),
    )


def election_map(spec: Spec, ds: Dataset) -> list[Municipality]:
    """The municipalities the election is held in: those the reform leaves alone, then the merged ones. Merged ones
    are added to the dataset (so `ds.municipalities[slug]` and `ds.units_of(slug)` work for them)."""
    into, recv = merged_into(spec), receivers(spec)
    for r in recv:
        slug = merged_slug(spec, r)
        if slug not in ds.municipalities:
            ds.municipalities[slug] = combine(spec, [ds.municipalities[s] for s in parts_of(spec, slug)], slug)
    base = [m for s, m in ds.municipalities.items() if not m.parts]
    return [m for m in base if m.slug not in into and m.slug not in recv] + [ds.municipalities[merged_slug(spec, r)] for r in recv]


def ranking(spec: Spec, munis: list[Municipality]) -> list[tuple[Municipality, float, int]]:
    """(municipality, access index, rank), best first."""
    scored = sorted(((m, index_of(spec, m.indicators.access)) for m in munis), key=lambda x: -x[1])
    return [(m, i, n + 1) for n, (m, i) in enumerate(scored)]
