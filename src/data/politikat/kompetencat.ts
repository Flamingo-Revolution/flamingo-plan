/** Who is responsible for each public service, from data/sources/kompetencat/ (see its README). A bad row stops the build. */
import servicesCsv from '../../../data/sources/kompetencat/kompetencat.csv?raw';
import referencesCsv from '../../../data/sources/kompetencat/referencat.csv?raw';
import institutionsCsv from '../../../data/sources/kompetencat/institucionet.csv?raw';
import changesCsv from '../../../data/sources/kompetencat/historiku.csv?raw';
import offeredCsv from '../../../data/sources/kompetencat/sherbimet.csv?raw';
import scaleCsv from '../../../data/sources/kompetencat/shkalla.csv?raw';
import { csvRows } from '../csv.ts';
import type { Competence } from './catalogue.ts';

export const levels: Record<Competence, { label: string; short: string; hint: string }> = {
  vendore: { label: 'E bashkisë', short: 'Bashkia', hint: 'Bashkia vendos dhe e kryen. Këtu kandidati premton punë, afat dhe kosto.' },
  'e-ndarë': { label: 'E ndarë', short: 'E ndarë', hint: 'Bashkia ka një pjesë. Kandidati premton pjesën e vet dhe thotë çfarë i duhet nga qeveria.' },
  qendrore: { label: 'E qeverisë', short: 'Qeveria', hint: 'Vendos qeveria ose një institucion kombëtar. Kandidati kërkon dhe mbikëqyr; nuk e premton.' },
};
export const levelKeys = Object.keys(levels) as Competence[];

export const fields: Record<string, string> = {
  infrastruktura: 'Rrugët dhe hapësira publike', 'uji-mbetjet': 'Uji dhe mbetjet', 'energjia-klima': 'Energjia dhe klima', strehimi: 'Strehimi', arsimi: 'Arsimi',
  'shendeti-sociale': 'Shëndeti dhe mbështetja sociale', siguria: 'Siguria', 'territori-mjedisi': 'Territori dhe mjedisi',
  ekonomia: 'Ekonomia dhe bujqësia', kultura: 'Kultura, sporti dhe rinia', administrata: 'Administrata',
};

export interface Reference { id: string; title: string; article: string; says: string; url: string; date: string; read: boolean }
export const references: Reference[] = csvRows(referencesCsv, 'referencat.csv').map((r) => ({
  id: r.id, title: r.titulli, article: r.neni, says: r.cfare_thote, url: r.url, date: r.data_e_marrjes, read: r.i_lexuar === 'po',
}));
const byId = new Map(references.map((r) => [r.id, r]));

/** National bodies that work in the same field as the bashki. */
export interface Institution { id: string; short: string; name: string; does: string }
export const institutions: Institution[] = csvRows(institutionsCsv, 'institucionet.csv').map((r) => ({ id: r.id, short: r.shkurtimi, name: r.emri, does: r.cfare_ben }));
const institutionById = new Map(institutions.map((i) => [i.id, i]));

export interface PublicService {
  id: string; field: string; name: string; level: Competence;
  municipality: string; state: string; candidate: string; funding: string; basis: string;
  references: Reference[];
  /** National bodies in the same field, the main one first. */
  institutions: Institution[];
  /** The split was checked in the text of a law or official report. */
  checked: boolean;
}
export const publicServices: PublicService[] = csvRows(servicesCsv, 'kompetencat.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`kompetencat.csv, rreshti ${r._line}: ${what}`); };
  if (!(r.kompetenca in levels)) fail(`kompetenca "${r.kompetenca}" duhet ${levelKeys.join(', ')}`);
  if (!(r.fusha in fields)) fail(`fusha "${r.fusha}" nuk njihet`);
  return {
    id: r.id, field: r.fusha, name: r.sherbimi, level: r.kompetenca as Competence,
    municipality: r.bashkia, state: r.qeveria, candidate: r.kandidati, funding: r.financimi, basis: r.baza,
    references: r.referencat.split(';').filter(Boolean).map((id) => byId.get(id) ?? fail(`referenca "${id}" mungon te referencat.csv`)),
    institutions: r.institucionet.split(';').filter(Boolean).map((id) => institutionById.get(id) ?? fail(`institucioni "${id}" mungon te institucionet.csv`)),
    checked: r.ligji_i_lexuar === 'po',
  };
});

/** Something a person or business can ask for, as its provider lists it. Many of them can fall under one competence. */
export interface OfferedService {
  id: string; name: string; municipal: boolean; provider: string; competence: PublicService;
  audiences: string[]; group: string; source?: Reference;
  /** Found in the provider's own list; otherwise general knowledge. */
  checked: boolean;
}
export const audiences: Record<string, string> = { qytetarë: 'Qytetarët', biznese: 'Bizneset', grupe: 'Grupet' };
export const offered: OfferedService[] = csvRows(offeredCsv, 'sherbimet.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`sherbimet.csv, rreshti ${r._line}: ${what}`); };
  const municipal = r.niveli === 'bashkia';
  if (!municipal && r.niveli !== 'qeveria') fail(`niveli "${r.niveli}" duhet bashkia ose qeveria`);
  const people = r.per_ke.split(';').filter(Boolean);
  if (!people.length || people.some((a) => !(a in audiences))) fail(`per_ke "${r.per_ke}" duhet ${Object.keys(audiences).join(', ')}`);
  if (people.includes('grupe') !== !!r.grupi) fail('grupi plotësohet vetëm kur per_ke ka "grupe"');
  if (r.kontrolluar === 'po' && !r.burimi) fail('një shërbim i kontrolluar duhet të ketë burim');
  return {
    id: r.id, name: r.sherbimi, municipal, checked: r.kontrolluar === 'po', audiences: people, group: r.grupi,
    provider: r.ofruesi === 'bashkia-tirane' ? 'Bashkia Tiranë' : institutionById.get(r.ofruesi)?.short ?? fail(`ofruesi "${r.ofruesi}" mungon te institucionet.csv`),
    competence: publicServices.find((s) => s.id === r.kompetenca) ?? fail(`kompetenca "${r.kompetenca}" mungon te kompetencat.csv`),
    source: r.burimi ? byId.get(r.burimi) ?? fail(`referenca "${r.burimi}" mungon te referencat.csv`) : undefined,
  };
});
export const offeredUnder = (s: PublicService) => offered.filter((o) => o.competence === s);

/** Services on e-Albania per institution in 2023; `gjithsej` is the total, so the institutions not named are the rest. */
const scaleRows = csvRows(scaleCsv, 'shkalla.csv').map((r) => ({ id: r.institucioni, name: r.emri, count: Number(r.sherbime) }));
export const scaleTotal = scaleRows.find((r) => r.id === 'gjithsej')!.count;
export const scale = scaleRows.filter((r) => r.id !== 'gjithsej');

/** `mungon`: the function was not in the law yet. */
export type PastLevel = Competence | 'mungon';
export interface Change {
  year: number; service: PublicService; before: PastLevel; after: PastLevel;
  /** Which side gained power; also set when the level itself stayed the same. */
  toCentre: boolean;
  title: string; what: string; reason: string; references: Reference[];
}
export const changes: Change[] = csvRows(changesCsv, 'historiku.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`historiku.csv, rreshti ${r._line}: ${what}`); };
  for (const l of [r.para, r.pas]) if (!(l in levels) && l !== 'mungon') fail(`niveli "${l}" nuk njihet`);
  if (!['qendra', 'bashkia'].includes(r.drejtimi)) fail(`drejtimi "${r.drejtimi}" duhet qendra ose bashkia`);
  return {
    year: Number(r.viti), service: publicServices.find((s) => s.id === r.sherbimi) ?? fail(`shërbimi "${r.sherbimi}" mungon`),
    before: r.para as PastLevel, after: r.pas as PastLevel, toCentre: r.drejtimi === 'qendra',
    title: r.titulli, what: r.cfare_ndryshoi, reason: r.arsyeja_e_qeverise,
    references: r.referencat.split(';').filter(Boolean).map((id) => byId.get(id) ?? fail(`referenca "${id}" mungon`)),
  };
}).sort((a, b) => a.year - b.year);
export const years = [...new Set(changes.map((c) => c.year))];
export const changesOf = (s: PublicService) => changes.filter((c) => c.service === s);

/** Who held a service at the end of a year. Without a recorded change, today's level is used. */
export function levelIn(s: PublicService, year: number): PastLevel {
  const own = changesOf(s);
  return own.filter((c) => c.year <= year).at(-1)?.after ?? own[0]?.before ?? s.level;
}
for (const s of publicServices) {
  const own = changesOf(s);
  own.forEach((c, i) => {
    const next = own[i + 1]?.before ?? s.level;
    if (c.after !== next) throw new Error(`historiku.csv: ${s.id} më ${c.year} bëhet "${c.after}", por më pas është "${next}"`);
  });
}

/** From this year on a change counts as recent. */
export const RECENT = 2020;
export const changeCount = (centre: boolean, recent: boolean) => changes.filter((c) => c.toCentre === centre && (c.year >= RECENT) === recent).length;
/** One entry per distinct change; services that moved with the same text share it. */
const merged = (list: Change[]) => [...new Set(list.map((c) => c.what))].map((what) => {
  const same = list.filter((c) => c.what === what);
  return { what, names: same.map((c) => c.service.name).join(', '), reason: same[0].reason, references: same[0].references };
});
/** The changes year by year: what went to the bashki and what to the centre. */
export const timeline = years.map((year) => {
  const own = changes.filter((c) => c.year === year);
  const given = own.filter((c) => !c.toCentre), taken = own.filter((c) => c.toCentre);
  return { year, given: merged(given), taken: merged(taken), plus: given.length, minus: taken.length };
});
