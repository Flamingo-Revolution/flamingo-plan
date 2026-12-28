/**
 * The local economy of a bashki: active enterprises and building permits (INSTAT, data/sources/ekonomia) and what stands on
 * the map by type of use (OpenStreetMap, data/sources/pikat). A merged bashki (Berat+) is the sum of its parts.
 * The map is not equally complete everywhere, so levels come from INSTAT and only the mix from the map.
 */
import enterprisesCsv from '../../../data/sources/ekonomia/ndermarrjet.csv?raw';
import pointsCsv from '../../../data/sources/pikat/bashkite.csv?raw';
import categoriesCsv from '../../../data/sources/pikat/kategorite.csv?raw';
import areasJson from '../../../data/sources/pikat/zonat.geojson?raw';
import { csvRows } from '../csv.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';

type Row = Record<string, string>;
const bySlug = (rows: Row[]) => new Map(rows.map((r) => [r.bashkia, r]));
const enterprises = bySlug(csvRows(enterprisesCsv, 'ndermarrjet.csv'));
const points = bySlug(csvRows(pointsCsv, 'bashkite.csv'));

/** The groups that count as economy, in the order of the file. */
const groups = [...new Map(csvRows(categoriesCsv, 'kategorite.csv').filter((r) => r.ekonomi === 'po').map((r) => [r.grupi, r.emri]))].map(([id, label]) => ({ id, label }));

export const permitYears = [2023, 2024, 2025] as const;
/** Fewer points than this say nothing about the mix. */
export const minPoints = 30;
const sum = (rows: Row[], key: string) => rows.reduce((t, r) => {
  const v = r[key];
  if (v === undefined || v === '') throw new Error(`ekonomia: no ${key} for ${r.bashkia}`);
  return t + Number(v);
}, 0);

const share = (part: number | null, whole: number) => (part === null ? null : (100 * part) / whole);

function totals(slugs: string[]) {
  const e = slugs.map((s) => enterprises.get(s)!), p = slugs.map((s) => points.get(s)!);
  const active = sum(e, 'ndermarrje_2025'), economic = sum(p, 'ekonomi');
  const counts = Object.fromEntries(groups.map((g) => [g.id, sum(p, g.id)]));
  const residents = sum(p, 'popullsia_2023'), permitsByYear = permitYears.map((y) => sum(e, `vlera_lejeve_mln_leke_${y}`));
  /** INSTAT hides small groups: with one part hidden there is no total. The country is the sum of what is given: the hidden counts are a handful. */
  const known = (key: string) => (slugs.length === enterprises.size || e.every((r) => r[key] !== '') ? e.reduce((t, r) => t + Number(r[key]), 0) : null);
  return {
    residents, permitsByYear,
    /** New buildings with a permit, 2023–2025. */
    newBuildings: permitYears.reduce((t, y) => t + sum(e, `leje_ndertimi_${y}`), 0),
    /** Enterprises with 10 or more employees; null when INSTAT hides them. */
    ten: known('me_10_plus_te_punesuar'),
    /** Shares of the enterprises, %; null when INSTAT hides the count. */
    women: share(known('drejtuar_nga_gra'), active), goods: share(known('prodhues_mallrash'), active), foreign: share(known('te_huaja_ose_te_perbashketa'), active),
    /** Floor area of the new buildings with a permit 2023–2025, m². */
    area: permitYears.reduce((t, y) => t + sum(e, `siperfaqja_lejeve_m2_${y}`), 0),
    active, growth: 100 * (active / sum(e, 'ndermarrje_2021') - 1), per1000: (1000 * active) / residents,
    /** New permits 2023–2025, million lekë. */
    permits: permitsByYear.reduce((t, v) => t + v, 0),
    economic, counts, industrialKm2: sum(p, 'toke_industriale_km2'),
    /** Points on the map per 100 enterprises, without mines and wells: how complete the map is. */
    mapped: (100 * (economic - counts.nxjerrje)) / active,
  };
}
export const nation = totals([...enterprises.keys()]);
/** The country's business mix, largest group first. */
export const nationMix = groups.map((g) => ({ ...g, count: nation.counts[g.id], share: (100 * nation.counts[g.id]) / nation.economic })).sort((a, b) => b.share - a.share);

/** What an area of 500 × 500 m is, in three families and the mixed ones. Colours sit on the light map in both themes. */
export const areaKinds = {
  tregti: { label: 'Tregti dhe shërbime', color: '#257de0' },
  turizem: { label: 'Hotele, bare dhe restorante', color: '#f47230' },
  industri: { label: 'Industri, miniera dhe gurore', color: '#00b894' },
  perzier: { label: 'E përzier', color: '#75746c' },
} as const;
export type AreaKind = keyof typeof areaKinds;
const familyOf: Record<string, AreaKind> = {
  tregtare: 'tregti', 'zyra-sherbime': 'tregti', automjete: 'tregti', 'bare-restorante': 'turizem', turistike: 'turizem',
  industriale: 'industri', nxjerrje: 'industri', 'e-perzier': 'perzier',
};
/** West, south, east, north; kind; what it holds, for the tooltip. */
export type Area = [number, number, number, number, AreaKind, string];
const areas = (JSON.parse(areasJson).features as { properties: Record<string, string | number>; geometry: { coordinates: [number, number][][] } }[]).map(({ properties: p, geometry }) => {
  const ring = geometry.coordinates[0], xs = ring.map((c) => c[0]), ys = ring.map((c) => c[1]);
  const kind = familyOf[p.lloji];
  if (!kind) throw new Error(`zonat.geojson: unknown lloji "${p.lloji}"`);
  const holds = groups.filter((g) => p[g.id]).map((g) => `${g.label}: ${p[g.id]}`);
  if (p.toke_industriale_pct) holds.push(`Tokë industriale: ${p.toke_industriale_pct}%`);
  return { city: p.bashkia as string, area: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), kind, holds.join('<br>')] as Area };
});

export function economyOf(slug: string) {
  const slugs = isPlus(slug) ? partsOf(slug) : [slug];
  const t = totals(slugs);
  const mix = groups.map((g) => {
    const share = t.economic ? (100 * t.counts[g.id]) / t.economic : 0, national = (100 * nation.counts[g.id]) / nation.economic;
    return { ...g, count: t.counts[g.id], share, national, ratio: share / national };
  }).sort((a, b) => b.share - a.share);
  return {
    ...t, mix: t.economic >= minPoints ? mix : [],
    /** Clearly above the country's mix: 1.5 times its share, and 10 points or more, as in bashkite.csv. */
    standOut: t.economic >= minPoints ? mix.filter((m) => m.count >= 10 && m.ratio >= 1.5).sort((a, b) => b.ratio - a.ratio) : [],
    areas: areas.filter((a) => slugs.includes(a.city)).map((a) => a.area),
  };
}
