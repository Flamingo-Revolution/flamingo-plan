/** The built form of the administrative units, for /metodologjia/profilet/njesite/: computed by scripts/local_elections/morphology.py. Only Tirana so far. */
import data from '../../../data/generated/morphology/tirane.json';
import { cityData, fmt, unitHref } from './cities.ts';

export interface AreaType { id: string; label: string; color: string; rule: string }
type Row = (typeof data.units)[number];
const share = (u: Row, id: string) => (u as unknown as Record<string, number>)[id];

export const cell = data.cell;
export const cells = data.cells;
export const areaTypes: AreaType[] = data.types;
/** Nearly empty cells inside the city: drawn, but not a type and not in the mix. */
export const openSpace = { label: 'Hapësirë e hapur në qytet', color: '#c9c8c2' };

const known = cityData(data.city).units;
export const units = data.units.map((u) => {
  const unit = known.find((k) => k.name === u.njesia);
  if (!unit) throw new Error(`morfologjia: no unit "${u.njesia}" in ${data.city}`);
  return { ...u, slug: unit.slug, name: unit.name, urban: u.lloji === 'urban', href: unitHref(data.city, unit.slug),
    mix: areaTypes.map((t) => ({ ...t, share: share(u, t.id) })).filter((t) => t.share > 0) };
}).sort((a, b) => Number(b.urban) - Number(a.urban) || a.name.localeCompare(b.name, 'sq', { numeric: true }));
export type UnitProfile = (typeof units)[number];

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const measures: { key: 'ndertesa_per_ha' | 'mbulimi' | 'ndertesa_mesatare_m2' | 'rruge_pa_krye' | 'e_banuar'; label: string; show: (n: number) => string }[] = [
  { key: 'ndertesa_per_ha', label: 'Ndërtesa për hektar të banuar', show: (n) => fmt(n, 1) },
  { key: 'mbulimi', label: 'Toka e banuar nën ndërtesa', show: (n) => `${fmt(n, 1)}%` },
  { key: 'ndertesa_mesatare_m2', label: 'Ndërtesa tipike', show: (n) => `${fmt(n)} m²` },
  { key: 'rruge_pa_krye', label: 'Skaje rrugësh pa dalje', show: (n) => `${fmt(n)}%` },
  { key: 'e_banuar', label: 'Pjesa e banuar e njësisë', show: (n) => `${fmt(n)}%` },
];
/** The five figures of a unit beside the median of its kind (urban or rural). */
export const figuresOf = (u: UnitProfile) => measures.map((m) => ({
  label: m.label, here: m.show(u[m.key]), like: m.show(median(units.filter((x) => x.urban === u.urban).map((x) => x[m.key]))),
}));
