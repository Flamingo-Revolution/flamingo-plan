/**
 * The architecture projects of the Art Crime edition of Flamingo Dossier (data/sources/dosja/arkitektura.csv, written by
 * arkitektura.py), for /problemet/arkitektura/. A working inventory: being listed is no evidence of a breach, so these are never
 * counted among the cases of dosja.ts.
 */
import csv from '../../../data/sources/dosja/arkitektura.csv?raw';
import type { MapMode } from '../../components/NationalMap.astro';
import { newMapCities, type City } from '../bashkite/cities.ts';
import { onNewMap, tipTitles } from './dosja.ts';
import { csvRows } from '../csv.ts';

export const phases: Record<string, { label: string; color: string }> = {
  ndertuar: { label: 'Ndërtuar', color: '#0f766e' },
  'ne-ndertim': { label: 'Në ndërtim', color: '#b7791f' },
  projekt: { label: 'Projekt', color: '#2b5f8a' },
  'pa-ndertuar': { label: 'Nuk u ndërtua', color: 'var(--line-strong)' },
  '': { label: 'Pa të dhënë', color: 'var(--line-strong)' },
};
export interface Project {
  id: string; name: string; cities: City[]; place: string; year: string; type: string; studio: string; client: string; phase: string; size: string; page: string;
}
/** The places of the book are in English. */
const places: [RegExp, string][] = [
  [/^Vjosa River.*/, 'Lumi Vjosa'], [/^Vlora County$/, 'Qarku Vlorë'], [/^Albania's southern coast$/, 'Bregdeti i jugut'], [/^Tirana Kastrati$/, 'Tiranë'],
  [/Tirana/, 'Tiranë'], [/Vlora/, 'Vlorë'], [/Shkodra/, 'Shkodër'], [/Korça/, 'Korçë'], [/Kavaja/, 'Kavajë'], [/Petrela/, 'Petrelë'], [/Saranda/, 'Sarandë'],
  [/Gjipe Beach/, 'Plazhi i Gjipesë'], [/Midway, New Boulevard/, 'Bulevardi i Ri'], [/ area,/, ','], [/,”/, '”,'],
];
export const projects: Project[] = csvRows(csv, 'arkitektura.csv').map((r) => {
  if (!r.id || !r.projekti || !r.studio || !phases[r.faza]) throw new Error(`arkitektura.csv, rreshti ${r._line}: fushë e gabuar`);
  return {
    id: r.id, name: r.projekti, cities: [...new Set(r.bashkia.split(' ').filter(Boolean).map(onNewMap))], place: places.reduce((s, [a, b]) => s.replace(a, b), r.vendi),
    year: r.viti, type: r.lloji, studio: r.studio, client: r.klienti, phase: r.faza, size: r.siperfaqja, page: r.faqja_pdf,
  };
}).sort((a, b) => b.year.localeCompare(a.year) || a.name.localeCompare(b.name, 'sq'));

const steps: [string, string, number][] = [['#d9dde3', 'Asnjë', 0], ['#cfe3f1', '1', 1], ['#7fb2d6', '2–5', 2], ['#2b5f8a', '6+', 6]];
/** The bashki by how many of the projects are there, with their names in the pop-up. */
export const projectMap: MapMode = {
  id: 'arkitektura', label: 'Projektet e arkitekturës', legend: steps.map(([color, label]) => ({ color, label })),
  cities: Object.fromEntries(newMapCities.map((c) => {
    const own = projects.filter((p) => p.cities.includes(c)), n = own.length;
    return [c.slug, {
      color: steps.findLast(([, , from]) => n >= from)![0], tip: n ? `${n} ${n === 1 ? 'projekt' : 'projekte'}:${tipTitles(own.map((p) => p.name))}` : 'Asnjë projekt në listë',
      ...(n && { tapLabel: 'Shiko projektet', href: `${import.meta.env.BASE_URL}problemet/arkitektura/?bashkia=${c.slug}#lista` }),
    }];
  })),
};
