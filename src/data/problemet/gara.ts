/**
 * What the 2027 race is about, for the map of /problemet/harta/ and the programmes: where each bashki hurts.
 * The problems come from data/generated/layers/ (a fact past the line set in layers.toml), tied here to the services that
 * can fix them.
 */
import problemsCsv from '../../../data/generated/layers/problems.csv?raw';
import factsCsv from '../../../data/generated/layers/facts.csv?raw';
import type { MapMode } from '../../components/NationalMap.astro';
import { newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { publicServices, type PublicService } from '../politikat/kompetencat.ts';
import { pillars, type PillarKey } from '../treguesit/pillars.ts';
import { program } from '../politikat/program.ts';

const service = (id: string, where: string): PublicService =>
  publicServices.find((s) => s.id === id) ?? (() => { throw new Error(`${where}: kompetenca "${id}" mungon te kompetencat.csv`); })();

/** One measured thing: `values` and `problems` by bashki of the new map; `yesNo` facts are 1 or 0 and have no rank. */
export interface Measure {
  id: string; label: string; what: string; aim: string; services: PublicService[];
  unit: string; lowerIsBetter?: boolean; yesNo?: [string, string];
  values: Record<string, number>; problems: string[]; median: number;
}
type Base = Pick<Measure, 'label' | 'what' | 'aim' | 'unit' | 'lowerIsBetter' | 'yesNo'> & { on: string[] };
const near = (k: PillarKey, label: string, ...on: string[]): [string, Base] =>
  [`services.${k}.access`, { label, what: `e banimit e ka brenda ${pillars[k].minutes} minutash në këmbë`, aim: program[k].target, unit: '%', on }];
const measured: Record<string, Base> = Object.fromEntries([
  near('kopshte', 'Kopshte dhe çerdhe afër', 'kopshtet', 'cerdhet'),
  near('shkolla', 'Shkolla afër', 'godinat-e-shkollave'),
  near('shendeti', 'Ambulanca dhe farmaci afër', 'godinat-shendetesore'),
  near('transport', 'Stacion autobusi afër', 'transporti-publik'),
  near('gjelberim', 'Parqe dhe lulishte afër', 'gjelberimi'),
  near('loje', 'Kënde lojërash dhe sport afër', 'sporti'),
  near('kulture', 'Kulturë dhe komunitet afër', 'kultura-vendore', 'bibliotekat'),
  ['infrastructure.piped_water_share', { label: 'Ujë brenda banesës', what: 'e banesave të banuara kanë ujësjellës brenda', unit: '%', on: ['uji', 'uji-ne-fshatra'],
    aim: 'Listë e zonave pa ujë dhe afat i publikuar nga shoqëria e ujësjellësit.' }],
  ['services.class_size', { label: 'Klasa të mbushura', what: 'nxënës për klasë në shkollat 9-vjeçare', unit: '', lowerIsBetter: true, on: ['godinat-e-shkollave'],
    aim: 'Klasa të reja aty ku numri i nxënësve i kalon 22.' }],
  ['governance.ppv_approved', { label: 'Plani i përgjithshëm vendor', what: '', unit: '', yesNo: ['I miratuar', 'Nuk ka plan të miratuar'], on: ['plani-vendor'],
    aim: 'Plan i konsultuar dhe i miratuar.' }],
  ['governance.budget_final_published', { label: 'Buxheti i publikuar', what: '', unit: '', yesNo: ['Buxheti 2026 u gjet', 'Buxheti 2026 u gjet vetëm si projekt'], on: ['buxheti-vendor', 'transparenca'],
    aim: 'Buxheti përfundimtar në faqen e bashkisë, çdo vit.' }],
] as [string, Base][]);

const slugs = new Set(newMapCities.map((c) => c.slug));
const facts = csvRows(factsCsv, 'facts.csv').filter((r) => r.variable in measured && slugs.has(r.place) && !r.proxy && r.value !== '');
const found = csvRows(problemsCsv, 'problems.csv').filter((r) => slugs.has(r.place));
for (const r of found) if (!(r.variable in measured)) throw new Error(`gara.ts: problemi "${r.variable}" nuk lidhet me asnjë shërbim`);

export const measures: Measure[] = Object.entries(measured).map(([id, { on, ...m }]) => {
  const values = Object.fromEntries(facts.filter((r) => r.variable === id).map((r) => [r.place, Number(r.value)]));
  const sorted = Object.values(values).sort((a, b) => a - b), mid = sorted.length >> 1;
  return {
    id, ...m, services: on.map((s) => service(s, 'gara.ts')), values,
    problems: found.filter((r) => r.variable === id).map((r) => r.place),
    median: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
  };
}).sort((a, b) => b.problems.length - a.problems.length);

/** The bashki by how many of the things measured there are a problem; a click opens its page. */
export const painMap: MapMode = {
  id: 'problemet', label: 'Sa probleme',
  legend: [['#d9dde3', '0–4'], ['#f4b942', '5–6'], ['#e67e45', '7'], ['#c83e58', '8+']].map(([color, label]) => ({ color, label })),
  cities: Object.fromEntries(newMapCities.map((c) => {
    const own = measures.filter((m) => m.problems.includes(c.slug)), n = own.length;
    const color = n < 5 ? '#d9dde3' : n < 7 ? '#f4b942' : n < 8 ? '#e67e45' : '#c83e58';
    return [c.slug, { color, tip: [`${n} nga ${measures.filter((m) => m.values[c.slug] !== undefined).length} matje dalin problem`, ...own.map((m) => `· ${m.label}`)].join('<br>'), tapLabel: 'Hap faqen e bashkisë', href: `${import.meta.env.BASE_URL}${c.slug}/` }];
  })),
};
