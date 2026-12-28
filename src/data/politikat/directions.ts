/**
 * The draft programmes, one per municipality and political direction (data/generated/directions/, written by
 * `local-elections directions`), packed for the page that shows how one is built: /metodologjia/programi/.
 * Measures are referred to by their place in `measures`, so the page carries each title once. A bad row stops the build.
 */
import programmesCsv from '../../../data/generated/directions/programmes.csv?raw';
import needsCsv from '../../../data/generated/directions/needs.csv?raw';
import summaryCsv from '../../../data/generated/directions/summary.csv?raw';
import profilesCsv from '../../../data/generated/directions/profiles.csv?raw';
import placesCsv from '../../../data/generated/layers/places.csv?raw';
import policiesCsv from '../../../data/politikat.csv?raw';
import { csvRows } from '../csv.ts';
import { publicServices } from './kompetencat.ts';
import { directionKeys, isOwn, measures as tagged, profiles, profilesOf, sizeOf, type Direction, type Profile, type Size } from './politikat.ts';

/** The four directions and `flamingo`, the programme of a candidate who names none: need first (directions.toml, `default`). */
export type Choice = Direction | 'flamingo';
export const choices: Choice[] = ['flamingo', ...directionKeys];

/** How each indicator is said on the page, and its unit. */
const indicators: Record<string, [label: string, unit: string]> = {
  'services.transport.access': ['Stacion autobusi afër', '%'],
  'services.gjelberim.access': ['Park a lulishte afër', '%'],
  'services.shendeti.access': ['Ambulancë a farmaci afër', '%'],
  'services.loje.access': ['Lojë dhe sport afër', '%'],
  'services.kulture.access': ['Kulturë afër', '%'],
  'services.shkolla.access': ['Shkollë afër', '%'],
  'services.class_size': ['Nxënës për klasë', ''],
  'infrastructure.piped_water_share': ['Ujë brenda banesës', '%'],
  'smp:regjistrimi_kopshte_publike': ['Fëmijë në kopsht publik', '%'],
  'smp:regjistrimi_cerdhe_publike': ['Fëmijë në çerdhe publike', '%'],
  'smp:strehimi_social_miratimi': ['Kërkesa për banesë sociale të miratuara', '%'],
  'smp:pak_me_mbeshtetje_sociale': ['Mbështetje për aftësi të kufizuar', '%'],
  'smp:qendra_sociale_per_10000_banore': ['Streha dhe qendra me qëndrim, për 10.000 banorë', ''],
  'smp:mkr_raste_qe_perfitojne_sherbime': ['Raste dhune në familje që marrin shërbim', '%'],
  'smp:femije_per_mesues_kopshte_publike': ['Fëmijë për edukatore në kopshtet publike', ''],
  'smp:zjarrfikes_per_1500_banore': ['Zjarrfikës për 1.500 banorë', ''],
  'smp:mbetje_mbulimi_rural': ['Banorë të fshatit me grumbullim mbeturinash', '%'],
  'smp:kanale_ujitje_funksionale': ['Kanale ujitjeje që punojnë', '%'],
  'smp:pyje_me_plan_mbareshtimi': ['Pyje dhe kullota me plan', '%'],
  'smp:ekzekutimi_i_buxhetit': ['Buxheti i shpenzuar ndaj planit', '%'],
  'smp:pesha_e_detyrimeve_te_papaguara': ['Detyrime të papaguara ndaj të ardhurave', '%'],
};

const fail = (what: string): never => { throw new Error(`data/generated/directions: ${what}. Ekzekuto: npm run analysis`); };
const split = (s: string) => s.split(';').filter(Boolean);
const programmes = csvRows(programmesCsv, 'programmes.csv');
const needs = csvRows(needsCsv, 'needs.csv');
const summary = csvRows(summaryCsv, 'summary.csv');
const nameOf = new Map(csvRows(placesCsv, 'places.csv').map((r) => [r.id, r.name]));
const placeParts = new Map(csvRows(placesCsv, 'places.csv').map((r) => [r.id, r.parts.split(' ').filter(Boolean)]));
/** Size and kinds of each bashki as the optimiser saw them; if the site works them out differently, one of the two is wrong or old. */
export interface PlaceProfile { size: Size; kinds: Profile[]; asked: string[] }
const profileOf = new Map(csvRows(profilesCsv, 'profiles.csv').map((r): [string, PlaceProfile] => {
  const parts = placeParts.get(r.place), slugs = parts?.length ? parts : [r.place], kinds = split(r.kinds);
  if (sizeOf(slugs) !== r.size || [...profilesOf(slugs)].sort().join(';') !== kinds.join(';')) fail(`madhësia ose profili i "${r.place}" nuk përputhet me src/data/politikat/politikat.ts`);
  return [r.place, { size: r.size as Size, kinds: kinds as Profile[], asked: split(r.must_serve) }];
}));
/** For which kind of city a measure was chosen, in words. */
export const forKind = (k: string) => (k === 'rural' ? 'Për bashki rurale' : `Për qytete ${profiles[k as Profile]?.short ?? fail(`profili "${k}" nuk njihet`)}`);
const policyOf = new Map(csvRows(policiesCsv, 'politikat.csv').filter((r) => r.lloji === 'plani27').map((r) => [r.id, r]));

export interface MeasureRow { id: string; title: string; level: string; cost: string; principles: string[]; frameworks: string[] }
const index = new Map<string, number>();
const measures: MeasureRow[] = [];
for (const r of programmes) {
  if (index.has(r.measure)) continue;
  const policy = policyOf.get(r.measure) ?? fail(`masa "${r.measure}" mungon te politikat.csv`);
  index.set(r.measure, measures.length);
  measures.push({
    id: r.measure, title: r.title, cost: r.cost, principles: split(r.principles), frameworks: split(r.frameworks),
    level: publicServices.find((s) => s.id === policy.kompetenca)?.level ?? policy.niveli,
  });
}
/** The drafts and the site count the same lists by the same rule; if not, the drafts are older than the policies. */
for (const r of programmes) {
  const m = r.kind !== 'core' && r.direction !== 'flamingo' && tagged.find((x) => x.id === r.measure);
  if (m && (isOwn(m, r.direction as Direction) !== r.kind.includes('own') || m.lists[r.direction as Direction] !== Number(r.lists))) fail(`"${r.measure}" (${r.direction}) nuk përputhet me politikat.csv`);
}
const at = (id: string) => index.get(id) ?? fail(`masa "${id}" nuk është në asnjë program`);

/** `target` is empty when no chosen measure moves the figure; `need` runs from 0 to 1. */
export interface Need { indicator: string; value: string; target: string; need: number; answers: number[] }
export interface CityDraft {
  name: string; needs: Need[];
  /** Indicators with no figure for this municipality. */
  unknown: string[];
  core: number[];
  /** `kind`: need, own (typical of the direction), need+own, or empty. */
  picks: Record<Choice, { measure: number; kind: string; profile: string[] }[]>;
  profile: PlaceProfile;
  /** Share (%) of the reachable need the programme answers. */
  met: Record<Choice, number>;
}
const group = <T extends { place: string }>(rows: T[]) => {
  const out = new Map<string, T[]>();
  for (const r of rows) out.set(r.place, [...(out.get(r.place) ?? []), r]);
  return out;
};
const [needsBy, summaryBy] = [group(needs as never[]), group(summary as never[])] as Map<string, Record<string, string>[]>[];
const each = <T>(f: (d: Choice) => T) => Object.fromEntries(choices.map((d) => [d, f(d)])) as Record<Choice, T>;

const cities = [...group(programmes as never[]) as Map<string, Record<string, string>[]>].map(([id, rows]) => {
  const targets = new Map(rows.flatMap((r) => { const t = r.target.split(';'); return split(r.indicator).map((x, i) => [x, t[i] ?? ''] as const); }));
  const own = needsBy.get(id) ?? fail(`mungojnë nevojat për "${id}"`);
  for (const r of own) if (!(r.indicator in indicators)) fail(`treguesi "${r.indicator}" nuk ka emër te src/data/politikat/directions.ts`);
  const draft: CityDraft = {
    name: nameOf.get(id) ?? fail(`bashkia "${id}" mungon te places.csv`),
    needs: own.filter((r) => Number(r.need) > 0).sort((a, b) => Number(b.need) - Number(a.need))
      .map((r) => ({ indicator: r.indicator, value: r.value, target: targets.get(r.indicator) ?? '', need: Number(r.need), answers: split(r.answered_by).map(at) })),
    unknown: own.filter((r) => !r.need).map((r) => r.indicator),
    core: rows.filter((r) => r.kind === 'core' && r.direction === directionKeys[0]).map((r) => at(r.measure)),
    picks: each((d) => rows.filter((r) => r.direction === d && r.kind !== 'core').map((r) => ({ measure: at(r.measure), kind: r.kind, profile: split(r.profile) }))),
    profile: profileOf.get(id) ?? fail(`mungon profili për "${id}"`),
    met: each((d) => Math.round(100 * Number(summaryBy.get(id)?.find((r) => r.direction === d)?.need_met ?? fail(`mungon përmbledhja për "${id}", ${d}`)))),
  };
  return [id, draft] as const;
}).sort((a, b) => a[1].name.localeCompare(b[1].name, 'sq'));

export const drafts = { indicators, measures, kinds: Object.fromEntries(['rural', ...Object.keys(profiles)].map((k) => [k, forKind(k)])), cities: Object.fromEntries(cities) as Record<string, CityDraft> };
export type Drafts = typeof drafts;

/** What a policy says, in a sentence. */
export const bodyOf = (id: string) => policyOf.get(id)?.pershkrimi ?? fail(`politika "${id}" mungon`);

/** The figures the core answers for, e.g. acts put to public consultation: only those below their aim. */
const coreIndicators: Record<string, string> = {
  'smp:publikimi_paketes_fiskale': 'publikimi i taksave dhe tarifave', 'smp:publikimi_pba': 'publikimi i buxhetit afatmesëm',
  'smp:rotacioni_i_punonjesve': 'punonjës që ndërrohen në vit', 'smp:konsultimi_publik_i_akteve': 'akte në konsultim publik',
};
export const coreFigures = (slug: string, id: string) => {
  const r = programmes.find((x) => x.place === slug && x.measure === id && x.kind === 'core');
  if (!r) return [];
  const [values, targets] = [r.value.split(';'), r.target.split(';')];
  return split(r.indicator).map((x, i) => ({ label: coreIndicators[x] ?? fail(`treguesi "${x}" nuk ka emër`), value: values[i], target: targets[i] }))
    .filter((x) => x.value && x.value !== x.target);
};
