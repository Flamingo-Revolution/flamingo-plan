/** The European proposals as the two sections of /politikat/ show them (PolicyParties.astro, PolicyMap.astro). Both read
 * the same rows, written once in the page as JSON (`europeJson`, in <script id="evropa-data">). */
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
export type EuropeRow = [city: string, year: string, candidate: string, party: string, camps: number[], services: number[], text: string, url: string];
export type EuropeData = { camps: { key: string; label: string; color: string }[]; services: [id: string, name: string, field: string][]; rows: EuropeRow[] };
export const europeJson = JSON.stringify({
  camps,
  services: usedServices.map((s) => [s.id, s.name, fields[s.field]]),
  rows: policies.map((p) => [p.city, p.year, p.candidate, p.party, p.camps.map((c) => directionKeys.indexOf(c)), p.services.map((s) => usedServices.indexOf(s)), p.text, p.url]),
}).replace(/</g, '\\u003c');
