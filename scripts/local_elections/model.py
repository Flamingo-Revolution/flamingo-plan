"""The data structure of the standard: what every country's dataset is made of.

Two kinds of things live here:

* the **country spec** (`Spec`), the rules of a country: its levels of government, the services that are measured
  (pillars), the political sides, the programme catalogue, the campaign plan and materials. Written by hand in TOML,
  one folder per country (see `countries/`).
* the **dataset** (`Dataset`), the facts of one election: municipalities, their units, the measured access to
  services, and the political record (mandates, councils, candidates, documented cases, events). Written as JSON by
  an importer or by `local-elections access`, read by the analysis.

Everything is plain data: ids are strings (slugs), shares are percentages 0–100, money is a cost band.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# --------------------------------------------------------------------------------------------------------- spec


@dataclass
class Clause:
    """One way a feature's tags can match: every key must have one of its values. A value `!x` means "not x"
    (and a missing tag passes it); a value `*` means "any value"."""

    tags: dict[str, list[str]]

    def matches(self, t: dict[str, str]) -> bool:
        for key, values in self.tags.items():
            v = t.get(key)
            neg = [x[1:] for x in values if x.startswith("!")]
            pos = [x for x in values if not x.startswith("!")]
            if neg and v in neg:
                return False
            if pos and not ("*" in pos and v) and v not in pos:
                return False
        return True


@dataclass
class Pillar:
    """A service measured on the map: what counts (OSM tag rules) and how far is "within walking distance"."""

    key: str
    label: str
    short: str
    walk_m: float
    minutes: int
    color: str = "#888888"
    hint: str = ""
    match: list[Clause] = field(default_factory=list)
    exclude: list[Clause] = field(default_factory=list)
    #: Counted in the summary access index (bus-stop proximity, for one, is shown but left out).
    in_index: bool = True
    #: Extra OSM layers the data build reads for this pillar only, each {layer: points|lines|multipolygons, where: OGR
    #: SQL}, for what the shared service layers leave out (street lamps, lit roads). A line is reached along its length.
    extract: list[dict[str, str]] = field(default_factory=list)
    #: Among the gaps a municipality or unit is told to act on first (what it lacks most, unit priorities). A pillar
    #: whose map is known to be incomplete (street lighting, public toilets) is measured and shown, but not ranked.
    in_priorities: bool = True
    #: Drawn on the maps (its services and a map button). Street lighting is measured but kept off: thousands of lit
    #: road segments would bury the other services.
    on_map: bool = True

    def matches(self, t: dict[str, str]) -> bool:
        return any(c.matches(t) for c in self.match) and not any(c.matches(t) for c in self.exclude)


@dataclass
class Side:
    """A political side as the maps colour it: a large party (and the coalition it leads) or "everyone else"."""

    id: str
    label: str
    color: str
    #: Party names starting with one of these belong to the side; an empty list catches every other party.
    prefixes: list[str] = field(default_factory=list)


@dataclass
class Competence:
    key: str
    label: str
    score: float


@dataclass
class CostBand:
    band: int
    label: str
    #: Affordability 0–1 by population: [(minimum population, score), ...], highest threshold first; last is the floor.
    affordability: list[tuple[int, float]]


@dataclass
class Need:
    """How the open-data need of a recommendation is computed.

    * `coverage_gap` (default): homes-weighted gap below `target` in the units in scope, for the pillar `domain`.
    * `metric_percentile`: the municipality's rank among all on `metric` (a value in the dataset's metrics); already a
      rank, so it is used as the priority as is.
    * `share_units_without`: share of units of `kind` (with at least `min_homes` homes) with no service of `pillar`.
    """

    method: str = "coverage_gap"
    metric: str | None = None
    pillar: str | None = None
    kind: str | None = None


@dataclass
class Recommendation:
    id: str
    domain: str
    group: str
    title: str
    body: str
    scope: str  # 'rural' | 'urban' | 'all'
    basis: str
    competence: str
    cost: int
    months: int
    frameworks: list[str]
    principles: list[str]
    target: float | None = None
    need: Need = field(default_factory=Need)
    expertise: list[str] = field(default_factory=list)
    good_governance: list[int] = field(default_factory=list)
    evidence: dict[str, str] = field(default_factory=dict)
    draft: bool = False
    focus: bool = False

    @property
    def ranked(self) -> bool:
        return self.need.method == "metric_percentile"


@dataclass
class Step:
    title: str
    body: str
    state: str  # 'ready' | 'partial' | 'missing'
    link: str | None = None


@dataclass
class Phase:
    id: str
    title: str
    when: str
    goal: str
    steps: list[Step]


@dataclass
class Material:
    id: str
    group: str
    name: str
    how: str
    use: str
    format: str | None = None
    paper: str | None = None
    fields: list[str] = field(default_factory=list)
    checked: bool = False
    kind: str = "design"  # 'design' | 'text' | 'cards' | 'planned'


@dataclass
class Spec:
    """The rules of one country. Loaded from a folder of TOML files by `local_elections.spec.load`."""

    country: dict[str, Any]
    pillars: dict[str, Pillar]
    sides: list[Side]
    homes: dict[str, Any]
    swing: dict[str, Any]
    reform: dict[str, Any]
    weights: dict[str, Any]
    competences: dict[str, Competence]
    costs: dict[int, CostBand]
    time_fit: list[tuple[int, float]]
    frameworks: dict[str, dict[str, str]]
    principles: dict[str, dict[str, str]]
    groups: dict[str, dict[str, str]]
    expertise: dict[str, str]
    recommendations: list[Recommendation]
    phases: list[Phase]
    material_groups: dict[str, dict[str, Any]]
    materials: list[Material]
    text_fields: dict[str, dict[str, Any]]
    #: Numbered principles a recommendation may cite (Albania: the Council of Europe's 12), for reference only.
    good_governance: dict[str, str] = field(default_factory=dict)
    #: How to read the country's OpenStreetMap extract for the data build (country.toml [osm]; see osm.py).
    osm: dict[str, Any] = field(default_factory=dict)
    path: str = ""

    @property
    def index_pillars(self) -> list[str]:
        return [k for k, p in self.pillars.items() if p.in_index]

    @property
    def priority_pillars(self) -> list[str]:
        return [k for k, p in self.pillars.items() if p.in_priorities]

    @property
    def map_pillars(self) -> list[str]:
        return [k for k, p in self.pillars.items() if p.on_map]

    def side_of(self, party: str | None) -> str | None:
        """The side a party belongs to: the first side whose prefix it starts with, else the catch-all side."""
        if not party:
            return None
        for s in self.sides:
            if s.prefixes and any(party.startswith(p) for p in s.prefixes):
                return s.id
        catch = [s for s in self.sides if not s.prefixes]
        return catch[0].id if catch else None


# --------------------------------------------------------------------------------------------------------- dataset


@dataclass
class Indicators:
    """What was measured for a municipality or a unit. Per pillar: `counts` services, `access` % of residential floor
    area within walking distance, `quality` 0–100 of the best rated service within reach (None: none rated), `rated`
    % reaching a rated one, `floor_without` km² beyond reach."""

    homes: int = 0
    #: The access index: the equal mean of the index pillars (set by the data build, or by `territory.index_of`).
    index: float = 0.0
    floor_km2: float = 0.0
    area_km2: float = 0.0
    counts: dict[str, int] = field(default_factory=dict)
    access: dict[str, float] = field(default_factory=dict)
    quality: dict[str, float | None] = field(default_factory=dict)
    rated: dict[str, float] = field(default_factory=dict)
    floor_without: dict[str, float] = field(default_factory=dict)
    #: Kilometres of dedicated cycleways.
    cycle_km: float = 0.0
    #: Homes per km² of the unit's whole area (from the unrounded area).
    homes_per_km2: int | None = None


@dataclass
class Unit:
    slug: str
    municipality: str
    name: str
    kind: str  # 'urban' | 'rural'
    indicators: Indicators = field(default_factory=Indicators)
    population: int | None = None
    population_source: str | None = None
    places: list[str] = field(default_factory=list)
    osm_id: int | None = None
    wikidata: str | None = None


@dataclass
class Municipality:
    slug: str
    name: str
    region: str
    indicators: Indicators = field(default_factory=Indicators)
    #: As the map source gives it (`population_source`); the census figure, where there is one, is `metrics.population`.
    population: int | None = None
    population_source: str | None = None
    center: list[float] | None = None
    osm_id: int | None = None
    wikidata: str | None = None
    #: Extra figures by name (e.g. `class_size` from the statistics office), for needs computed from a metric.
    metrics: dict[str, float] = field(default_factory=dict)
    #: A municipality of the new map made by a merger: the old ones it is made of, receiver first.
    parts: list[str] = field(default_factory=list)


@dataclass
class Source:
    label: str
    url: str
    date: str | None = None


@dataclass
class Mandate:
    municipality: str
    start: str  # 'YYYY' or 'YYYY-MM'
    end: str | None
    name: str
    party: str | None
    how: str = ""
    candidate: str | None = None
    sources: list[Source] = field(default_factory=list)


@dataclass
class UnitResult:
    """Who won an old unit in an election before the municipalities took their present shape (Albania: before 2015)."""

    municipality: str
    year: int
    unit: str | None  # None: the mayor of the whole municipality
    town: bool
    mayor: str
    party: str
    side: str | None


@dataclass
class Council:
    municipality: str
    year: int
    seats: dict[str, int]  # side id → seats
    total: int
    source: Source | None = None
    checked: str | None = None


@dataclass
class Candidate:
    id: str
    municipality: str
    name: str
    role: str  # 'incumbent' | 'running' | 'former' | ...
    party: str | None = None
    bio: str = ""
    status: str = "draft"


@dataclass
class Case:
    """A documented case (scandal) or event. Published only with at least one source URL."""

    municipality: str
    date: str
    title: str
    kind: str  # scandal: its stage; event: 'election' / 'resignation' / 'dismissal' / 'court' / 'other'
    summary: str = ""
    people: list[str] = field(default_factory=list)
    sources: list[Source] = field(default_factory=list)
    status: str = "draft"

    @property
    def sourced(self) -> bool:
        return any(s.url.startswith(("http://", "https://")) for s in self.sources)


@dataclass
class LocalPoint:
    """A point of the programme only one municipality has, outside the standard catalogue (never ranked)."""

    id: str
    municipality: str
    title: str
    group: str
    body: str = ""
    frameworks: list[str] = field(default_factory=list)
    principles: list[str] = field(default_factory=list)
    sources: list[Source] = field(default_factory=list)
    status: str = "draft"


@dataclass
class Assessment:
    """One expert's scores of one recommendation for one municipality (1–5)."""

    municipality: str
    recommendation: str
    rater: str
    need: int | None = None
    feasibility: int | None = None
    field: str | None = None  # 'confirmed' | 'refuted' (a map gap checked on the ground)
    note: str = ""
    status: str = "final"


@dataclass
class Dataset:
    country: str
    generated_at: str
    sources: list[Source]
    municipalities: dict[str, Municipality]
    units: list[Unit]
    mandates: list[Mandate] = field(default_factory=list)
    unit_results: list[UnitResult] = field(default_factory=list)
    councils: list[Council] = field(default_factory=list)
    candidates: list[Candidate] = field(default_factory=list)
    scandals: list[Case] = field(default_factory=list)
    events: list[Case] = field(default_factory=list)
    local_points: list[LocalPoint] = field(default_factory=list)
    assessments: list[Assessment] = field(default_factory=list)

    def units_of(self, slug: str) -> list[Unit]:
        """The units of a municipality; for a merged one, those of its parts (in the order of `parts`), best served
        first, as the site lists them."""
        m = self.municipalities.get(slug)
        if not (m and m.parts):
            return [u for u in self.units if u.municipality == slug]
        units = [u for p in m.parts for u in self.units if u.municipality == p]
        return sorted(units, key=lambda u: -u.indicators.index)
