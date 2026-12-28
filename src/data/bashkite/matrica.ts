/**
 * The matrix on /metodologjia/profilet/: a row per bashki of the new map, a column per profile, and the same on a map. A bashki has as many as fit it:
 * Fier is a town with villages, on the coast, on a river, with oil. Nothing is scored.
 * Where people live comes from the Degree of Urbanisation, the rest from profilet-bashkive.csv, policies from `madhesia` and
 * `profili` in politikat.csv. Only the texts are written by hand.
 */
import type { MapMode } from '../../components/NationalMap.astro';
import { newMapCities } from './cities.ts';
import { ideas, measures, otherPolicies, profilesById, profilesOf, ruralFirst, sharesOf, sizeKeys, sizeOf, sizesById, type Profile, type Shares, type Size } from '../politikat/politikat.ts';
import { censusPopulation2023 } from './population.ts';

/** A bashki has a kind of settlement when this part of its people live in it, or this many people do. */
export const PART = 0.2, PEOPLE = 20000;

interface Column { key: string; label: string; color: string; letter?: string; about: string; needs: string; size?: Size; kind?: Profile }
/** What sets each profile apart and what it asks of a bashki: Plani27's judgement, not checked by an expert. */
export const columns: Column[] = [
  { key: 'metropol', size: 'metropol', label: 'Metropol', color: '#8a1f2d', about: 'Mbi 500 mijë banorë.', needs: 'Transport publik që zë vendin e makinës, banesa që njerëzit i paguajnë dot dhe gjelbërim në çdo lagje.' },
  { key: 'qytet', size: 'qytet', label: 'Qytet', color: '#d9603f', about: 'Ka lagje të dendura qyteti.', needs: 'Trotuare, autobusë dhe parkim me rregull, shkolla pa mbipopullim dhe hapësira publike.' },
  { key: 'qyteze', size: 'ndermjetem', label: 'Qytezë', color: '#f0a884', about: 'Ka qytet të vogël ose periferi.', needs: 'Shërbimet kryesore afër, një qendër e gjallë dhe lidhje e mirë me fshatrat përreth.' },
  { key: 'rurale', size: 'rural', label: 'Zona rurale', color: '#e6d9a8', about: 'Ka shumë banorë në fshatra.', needs: 'Rrugë, ujë dhe transport deri në fshat, shërbime që shkojnë te banori dhe mbështetje për fermerët.' },
  { key: 'port', kind: 'port', label: 'Det dhe port', color: '#1d4ed8', letter: 'D', about: 'Ka vijë bregdetare, me port ose plazh.', needs: 'Ta mbajë detin të pastër dhe bregun të hapur, të lidhë portin me qytetin dhe të përballojë verën, kur banorët shtohen.' },
  { key: 'lumor', kind: 'lumor', label: 'Lumë', color: '#0e7c86', letter: 'L', about: 'Një lumë i madh kalon pranë qendrës.', needs: 'Të mbrohet nga përmbytjet, të mos derdhë ujëra të zeza në lumë dhe t’i kthejë brigjet në vend shëtitjeje.' },
  { key: 'lumor-vogel', kind: 'lumor-vogel', label: 'Lumë i vogël', color: '#4fb3bf', letter: 'V', about: 'Një lumë i vogël, me pellg nën 100 km², kalon pranë qendrës.', needs: 'Të mos derdhë ujëra të zeza në lumë, të mbajë kanalet të pastra që shiu i fortë të mos përmbytë rrugët dhe t’i kthejë brigjet në vend shëtitjeje.' },
  { key: 'industrial', kind: 'industrial', label: 'Industri', color: '#333333', letter: 'I', about: 'Ka miniera, naftë, fabrika ose ish-kombinate.', needs: 'Ajër dhe tokë të pastër, përdorim të ri për zonat e lëna dhe punë për ata që lë pas industria e vjetër.' },
  { key: 'kufitar', kind: 'kufitar', label: 'Kufi', color: '#8b2fc9', letter: 'K', about: 'Ka pikë kufitare ndërkombëtare.', needs: 'Të përfitojë nga kalimi e jo vetëm ta durojë, të bashkëpunojë me fqinjin dhe t’u japë të rinjve arsye të mos ikin.' },
  { key: 'malor', kind: 'malor', label: 'Mal', color: '#2f6b2f', letter: 'M', about: 'Shumë nga territori është mbi 600 m.', needs: 'Rrugë të hapura në dimër, mjek dhe internet në fshatrat e largëta, pyje e kullota të ruajtura.' },
  { key: 'turistik', kind: 'turistik', label: 'Turizëm', color: '#c2185b', letter: 'T', about: 'Vizitorët e ndryshojnë jetën e qytetit: plazh, trashëgimi ose natyrë.', needs: 'Banesa që nuk kthehen të gjitha në qira ditore, pastërti e ujë edhe në sezon, dhe trashëgimi të mbrojtur.' },
  { key: 'universitar', kind: 'universitar', label: 'Universitet', color: '#8a5a00', letter: 'U', about: 'Ka seli të një universiteti publik.', needs: 'Banesa me qira të ulët për studentët, autobus deri te fakultetet dhe arsye që të diplomuarit të qëndrojnë.' },
];

/** Every bashki with the profiles it has, in alphabetical order. */
export const rows = newMapCities.map((city) => {
  const old = city.plus ?? [city.slug], shares = sharesOf(old), kinds = profilesOf(old);
  const people = old.reduce((sum, s) => sum + censusPopulation2023[s], 0);
  const lives = (k: keyof Shares) => shares[k] >= PART || shares[k] * people >= PEOPLE;
  const metropolis = sizeOf(old) === 'metropol';
  const settled: Record<Size, boolean> = { metropol: metropolis, qytet: !metropolis && lives('qytet'), ndermjetem: lives('ndermjetem'), rural: lives('rural') };
  return { city, shares, has: new Set(columns.filter((c) => (c.size ? settled[c.size] : kinds.includes(c.kind!))).map((c) => c.key)) };
}).sort((a, b) => a.city.name.localeCompare(b.city.name, 'sq'));

export interface Fit { id: string; title: string; ours: boolean; proposals: number }
const fits: Fit[] = [
  ...[...measures, ...ideas].map((m) => ({ id: m.id, title: m.title, ours: true, proposals: 'policies' in m ? m.policies.length : 0 })),
  ...otherPolicies.map((o) => ({ id: o.id, title: o.title, ours: false, proposals: o.policies.length })),
].sort((a, b) => Number(b.ours) - Number(a.ours) || b.proposals - a.proposals || a.title.localeCompare(b.title, 'sq'));

/** For a kind of city, the policies tagged with it; for a settlement, those limited to some sizes, this one among them. */
const policiesOf = (c: Column) => {
  if (c.kind) return fits.filter((f) => profilesById.get(f.id)?.includes(c.kind!));
  const sized = fits.filter((f) => {
    const sizes = sizesById.get(f.id) ?? [];
    return sizes.includes(c.size!) && sizes.length < sizeKeys.length && !profilesById.get(f.id)?.length && !ruralFirst.has(f.id);
  });
  return c.size === 'rural' ? [...fits.filter((f) => ruralFirst.has(f.id)), ...sized] : sized;
};
/** Every profile with how many bashki have it and the policies that fit it. */
export const profileList = columns.map((c) => ({ ...c, count: rows.filter((r) => r.has.has(c.key)).length, policies: policiesOf(c) }));

const tipOf = (r: (typeof rows)[number]) => columns.filter((c) => r.has.has(c.key)).map((c) => c.label).join(' · ');
const settlements = columns.filter((c) => c.size), kinds = columns.filter((c) => c.kind);
/** The map: all profiles at once (coloured by the most urban settlement a bashki has, a badge per kind), then one at a time. */
export const mapModes: MapMode[] = [
  {
    id: 'te-gjitha', label: 'Të gjitha',
    legend: [...settlements.map((c) => ({ color: c.color, label: c.key === 'rurale' ? 'Vetëm zona rurale' : c.label })), ...kinds.map((c) => ({ color: c.color, label: c.label, letter: c.letter }))],
    cities: Object.fromEntries(rows.map((r) => [r.city.slug, {
      color: settlements.find((c) => r.has.has(c.key))!.color, tip: tipOf(r),
      badges: kinds.filter((c) => r.has.has(c.key)).map((c) => ({ color: c.color, letter: c.letter! })),
    }])),
  },
  ...columns.map((c) => ({
    id: c.key, label: c.label, legend: [{ color: c.color, label: c.about.replace(/\.$/, '') }, { color: '--surface-alt', label: 'Jo' }],
    cities: Object.fromEntries(rows.map((r) => [r.city.slug, { color: r.has.has(c.key) ? c.color : '--surface-alt', tip: tipOf(r) }])),
  })),
];
