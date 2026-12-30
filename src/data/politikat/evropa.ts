/** The European proposals as the two sections of /politikat/ show them (PolicyParties.astro, PolicyMap.astro). Both read
 * the same rows, fetched from one file (`europeJson`, /data/evropa.json), which the browser keeps between the two. */
import { fields, publicServices } from './kompetencat.ts';
import { directionKeys, directions, policies } from './politikat.ts';

export const usedServices = publicServices.filter((s) => policies.some((p) => p.services.includes(s)));
export const countries = [...new Set(policies.map((p) => p.country))].sort((a, b) => a.localeCompare(b));
export const citiesOf = (country: string) => [...new Set(policies.filter((p) => p.country === country).map((p) => p.city))].sort((a, b) => a.localeCompare(b));
export const europeCities = countries.flatMap(citiesOf);
export const years = [...new Set(policies.map((p) => p.year))].sort().reverse();
/** The centre says that it holds the liberal parties too (partite.csv, `familja`). */
export const camps = directionKeys.map((k) => ({ key: k, label: k === 'qender' ? 'qendër dhe liberalë' : directions[k].label.replace('Flamingo ', ''), color: directions[k].color }));

/** Compact: services and camps by position. */
export type EuropeRow = [city: string, year: string, candidate: string, party: string, camps: number[], services: number[], text: string, url: string, /** 1: elected with it. */ won: 0 | 1];
export type EuropeData = { camps: { key: string; label: string; color: string }[]; services: [id: string, name: string, field: string][]; rows: EuropeRow[] };
export const rowOf = (p: (typeof policies)[number]): EuropeRow => [p.city, p.year, p.candidate, p.party, p.camps.map((c) => directionKeys.indexOf(c)), p.services.map((s) => usedServices.indexOf(s)), p.text, p.url, p.won ? 1 : 0];
export const europeJson = JSON.stringify({
  camps,
  services: usedServices.map((s) => [s.id, s.name, fields[s.field]]),
  rows: policies.map(rowOf),
});
