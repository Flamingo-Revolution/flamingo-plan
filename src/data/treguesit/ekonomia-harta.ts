/** The 46 bashki of the new map side by side, for the pages under /ekonomia/: rows of the tables and colours of the maps. */
import type { MapMode } from '../../components/NationalMap.astro';
import { cityHref, fmt, newMapCities } from '../bashkite/cities.ts';
import { areaKinds, economyOf, minPoints } from './ekonomia.ts';
import { financeOf } from './financat.ts';
import { changeOf } from './ndryshimi.ts';
import { workOf } from './puna.ts';

export const economies = newMapCities
  .map((c) => ({ slug: c.slug, name: c.name, href: `${cityHref(c.slug)}#ekonomia`, ...economyOf(c.slug), work: workOf(c.slug), finance: financeOf(c.slug), change: changeOf(c.slug) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'sq'));
type Economy = (typeof economies)[number];

export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n), 1)}%`;
/** New permits 2023–2025, thousand lekë per resident. */
export const permitsPerResident = (e: { permits: number; residents: number }) => (1000 * e.permits) / e.residents;

type Band = { from: number; color: string; label: string };
const blues = ['#cfe0f0', '#8fb8dc', '#4a86c0', '#1d4f8c'];
const ramp = (from: number[], labels: string[]): Band[] => from.map((f, i) => ({ from: f, color: blues[i], label: labels[i] }));
/** A map mode: each bashki in the colour of the band its value falls in (`from`: where the band starts). */
const banded = (id: string, label: string, bands: Band[], value: (e: Economy) => number, tip: (e: Economy) => string): MapMode => ({
  id, label, legend: bands.map((b) => ({ color: b.color, label: b.label })),
  cities: Object.fromEntries(economies.map((e) => [e.slug, { color: bands.findLast((b) => value(e) >= b.from)!.color, tip: tip(e), href: e.href }])),
});

export const enterpriseModes: MapMode[] = [
  banded('dendesia', 'Ndërmarrje për 1.000 banorë', ramp([0, 25, 35, 50], ['nën 25', '25–35', '35–50', '50 e më shumë']), (e) => e.per1000,
    (e) => `<b>${fmt(e.per1000)}</b> ndërmarrje për 1.000 banorë<br>${fmt(e.active)} gjithsej`),
  banded('ndryshimi', 'Ndryshimi 2021–2025', [
    { from: -Infinity, color: '#d9793b', label: 'ulje mbi 5%' }, { from: -5, color: '#e2e0d6', label: 'pak ndryshim (±5%)' },
    { from: 5, color: blues[1], label: '+5–15%' }, { from: 15, color: blues[2], label: '+15–30%' }, { from: 30, color: blues[3], label: '+30% e më shumë' },
  ], (e) => e.growth, (e) => `<b>${signed(e.growth)}</b> ndërmarrje që nga 2021`),
];

enterpriseModes.push(banded('grate', 'Drejtuar nga gra', ramp([0, 26, 29, 32], ['nën 26%', '26–29%', '29–32%', '32% e më shumë']), (e) => e.women!, (e) => `<b>${fmt(e.women!, 1)}%</b> e ndërmarrjeve i drejton një grua`));

export const permitMode = banded('lejet', 'Vlera e lejeve për banor, 2023–2025', ramp([0, 10, 30, 80], ['nën 10 mijë lekë', '10–30 mijë', '30–80 mijë', '80 mijë e më shumë']), permitsPerResident,
  (e) => `<b>${fmt(permitsPerResident(e))} mijë lekë</b> për banor<br>${fmt(e.permits)} milionë lekë, ${fmt(e.newBuildings)} ndërtesa të reja`);

/** The groups in three families, in the colours of the area map on the city pages. */
const families = {
  turizem: { label: 'Hotele, bare dhe restorante', color: areaKinds.turizem.color, groups: ['akomodim', 'ushqim-pije'] },
  tregti: { label: 'Tregti, zyra dhe automjete', color: areaKinds.tregti.color, groups: ['tregti', 'zyra-sherbime', 'automjete'] },
  industri: { label: 'Prodhim, magazina, miniera dhe puse', color: areaKinds.industri.color, groups: ['prodhim', 'magazinim', 'nxjerrje'] },
};
const familyOf = (group: string) => {
  const f = Object.values(families).find((x) => x.groups.includes(group));
  if (!f) throw new Error(`ekonomia: group "${group}" is in no family`);
  return f;
};
/** A group smaller than this share of a bashki's businesses does not colour it: a few warehouses do not make Tirana industrial. */
export const minShare = 5;
const leading = (e: Economy) => e.standOut.find((m) => m.share >= minShare);
const plain = { color: '#e2e0d6', label: 'si mesatarja e vendit' }, few = { color: '--surface-alt', label: `nën ${minPoints} pika në hartë` };
export const mixMode: MapMode = {
  id: 'dallimi', label: 'Në çfarë dallohet më shumë', legend: [...Object.values(families).map(({ color, label }) => ({ color, label })), plain, few],
  cities: Object.fromEntries(economies.map((e) => [e.slug, {
    color: (!e.mix.length ? few : leading(e) ? familyOf(leading(e)!.id) : plain).color, href: e.href,
    tip: !e.mix.length ? `Vetëm ${fmt(e.economic)} pika në hartë` : e.standOut.length ? e.standOut.map((m) => `${m.label}: <b>${fmt(m.ratio, 1)}×</b> mesatarja`).join('<br>') : 'Asnjë grup nuk del qartë mbi mesataren',
  }])),
};

export const workModes: MapMode[] = [
  banded('universitet', 'Me arsim universitar', ramp([0, 9, 12, 16], ['nën 9%', '9–12%', '12–16%', '16% e më shumë']), (e) => e.work.tertiary, (e) => `<b>${fmt(e.work.tertiary, 1)}%</b> e banorëve 15+ kanë arsim universitar`),
  banded('mosha', 'Në moshë pune', ramp([0, 60, 62, 64], ['nën 60%', '60–62%', '62–64%', '64% e më shumë']), (e) => e.work.workingAge, (e) => `<b>${fmt(e.work.workingAge, 1)}%</b> e banorëve janë 15–64 vjeç`),
  banded('papunesia', 'Papunësia (qarku)', ramp([0, 5, 10, 15], ['nën 5%', '5–10%', '10–15%', '15% e më shumë']), (e) => e.work.qark.unemployment, (e) => `<b>${fmt(e.work.qark.unemployment, 1)}%</b> papunësi, qarku i ${e.work.qark.name}<br>nuk ka shifër për vetë bashkinë`),
];

/** Below, about the same, above, for a change in %. */
const changeBands: Band[] = [
  { from: -Infinity, color: '#d9793b', label: 'ulje mbi 5%' }, { from: -5, color: '#e2e0d6', label: 'pak ndryshim (±5%)' },
  { from: 5, color: blues[1], label: '+5–20%' }, { from: 20, color: blues[2], label: '+20–40%' }, { from: 40, color: blues[3], label: '+40% e më shumë' },
];
export const changeModes: MapMode[] = [
  banded('shoqerite', 'Shoqëritë', changeBands, (e) => e.change.companies!, (e) => `<b>${signed(e.change.companies!)}</b> shoqëri (persona juridikë) që nga 2021`),
  banded('grate-ndryshimi', 'Drejtuar nga gra', changeBands, (e) => e.change.women!, (e) => `<b>${signed(e.change.women!)}</b> ndërmarrje të drejtuara nga gra që nga 2021`),
];
export const financeModes: MapMode[] = [
  banded('te-vetat', 'Të ardhura të veta për banor', ramp([0, 5000, 10000, 20000], ['nën 5 mijë lekë', '5–10 mijë', '10–20 mijë', '20 mijë e më shumë']), (e) => e.finance.own, (e) => `<b>${fmt(e.finance.own)} lekë</b> të ardhura të veta për banor, 2024`),
  banded('investimet', 'Investime për banor', ramp([0, 4000, 6000, 9000], ['nën 4 mijë lekë', '4–6 mijë', '6–9 mijë', '9 mijë e më shumë']), (e) => e.finance.invested, (e) => `<b>${fmt(e.finance.invested)} lekë</b> investime për banor, 2024`),
  banded('autonomia', 'Sa mbahet vetë', ramp([0, 15, 30, 50], ['nën 15%', '15–30%', '30–50%', '50% e më shumë']), (e) => e.finance.autonomy, (e) => `<b>${fmt(e.finance.autonomy)}%</b> e të ardhurave i mbledh vetë bashkia`),
];
