/**
 * Grants for the bashki: the schemes (who can apply, how much, until when), the EU projects that already had a bashki as partner and
 * the other grants found; the donor projects the bashki ran in 2021–2023; and the map of these. Files and sources: data/sources/grantet/README.md. `lidhjet.csv` ties them to our policies,
 * and through these to the indicators. For the pages under /grantet/ only.
 */
import schemesCsv from '../../../data/sources/grantet/skemat.csv?raw';
import projectsCsv from '../../../data/sources/grantet/projektet.csv?raw';
import othersCsv from '../../../data/sources/grantet/te-tjera.csv?raw';
import donorsCsv from '../../../data/sources/grantet/donatoret.csv?raw';
import censusCsv from '../../../data/sources/instat/census-2023-municipal.csv?raw';
import linksCsv from '../../../data/sources/grantet/lidhjet.csv?raw';
import { csvRows } from '../csv.ts';
import { policyRows } from './rregullat.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';
import { cities, newMapCities } from '../bashkite/cities.ts';
import type { MapMode } from '../../components/NationalMap.astro';

export const topics: Record<string, string> = {
  turizmi: 'Turizmi', trashegimia: 'Kultura dhe trashëgimia', klima: 'Klima, natyra dhe fatkeqësitë', energjia: 'Energjia', mbetjet: 'Mbetjet dhe ndotja',
  transporti: 'Transporti dhe rrugët', uji: 'Uji dhe lumenjtë', infrastruktura: 'Ndërtesat dhe hapësirat publike', sociale: 'Të rinjtë, sporti dhe shërbimet sociale',
  ekonomia: 'Bizneset, bujqësia dhe punësimi', qeverisja: 'Qeverisja dhe shërbimet digjitale',
};
/** keep.eu's own themes, grouped. */
const topicOf: Record<string, string> = {
  Tourism: 'turizmi', 'Cultural heritage and arts': 'trashegimia', 'Community integration and common identity': 'trashegimia',
  'Climate change and biodiversity': 'klima', 'Managing natural and man-made threats, risk management': 'klima', 'Cooperation between emergency services': 'klima', Safety: 'klima',
  'Sustainable management of natural resources': 'klima', 'Coastal management and maritime issues': 'klima',
  'Energy efficiency': 'energjia', 'Renewable energy': 'energjia', 'Green technologies': 'energjia', 'Waste and pollution': 'mbetjet', 'Soil and air quality': 'mbetjet',
  'Transport and mobility': 'transporti', 'Improving transport connections': 'transporti', 'Multimodal transport': 'transporti',
  'Water management': 'uji', 'Waterways, lakes and rivers': 'uji', Infrastructure: 'infrastruktura', 'Construction and renovation': 'infrastruktura', 'Urban development': 'infrastruktura',
  'Social inclusion and equal opportunities': 'sociale', 'Health and social services': 'sociale', 'Education and training': 'sociale', 'Demographic change and immigration': 'sociale',
  'SME and entrepreneurship': 'ekonomia', 'Clustering and economic cooperation': 'ekonomia', 'Labour market and employment': 'ekonomia', 'Agriculture and fisheries and forestry': 'ekonomia', 'Rural and peripheral development': 'ekonomia',
  'Governance, partnership': 'qeverisja', 'ICT and digital society': 'qeverisja', 'Institutional cooperation and cooperation networks': 'qeverisja', 'Regional planning and development': 'qeverisja',
};
const list = (s: string) => s.split(';').filter(Boolean);
const num = (s: string) => (s ? Number(s) : undefined);
const known = (id: string, where: string) => { if (!topics[id]) throw new Error(`${where}: unknown fusha "${id}"`); return id; };

/** Grant or scheme → our policies on the same subject (lidhjet.csv, by hand); a grant not listed there fits none of them. */
const policyOf = new Map(policyRows.map((p) => [p.id, p]));
const linkRows = csvRows(linksCsv, 'lidhjet.csv');
const links = new Map(linkRows.map((r) => {
  for (const id of list(r.politikat)) if (!policyOf.has(id)) throw new Error(`lidhjet.csv, rreshti ${r._line}: politika "${id}" nuk njihet`);
  return [`${r.lloji}|${r.celesi}`, list(r.politikat)] as const;
}));
const linksOf = (kind: 'skema' | 'keep' | 'donator' | 'tjeter', key: string) => links.get(`${kind}|${key}`) ?? [];

export interface Scheme {
  /** Our policies it can pay for. */ policies: string[];
  id: string; name: string; funder: string; /** ISO date; none: no call yet. */ deadline?: string; /** Another call is planned or usual, without a date. */ expected: boolean; next: string; areas: string[]; maxPopulation?: number;
  amount: string; share: string; partners: string; funds: string; excludes: string; duration: string; topics: string[]; url: string; source: string;
}
export const eur = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.')} €`;
const range = (min?: number, max?: number) => (min && max ? `${eur(min).slice(0, -2)}–${eur(max)}` : max ? `deri në ${eur(max)}` : min ? `nga ${eur(min)}` : '');
export const schemes: Scheme[] = csvRows(schemesCsv, 'skemat.csv').map((r) => ({
  policies: linksOf('skema', r.id),
  id: r.id, name: r.emri, funder: r.financuesi, deadline: r.afati || undefined, expected: r.pritet === 'po', next: r.me_pas, areas: list(r.qarqet), maxPopulation: num(r.popullsia_max),
  amount: range(num(r.shuma_min), num(r.shuma_max)), share: r.mbulimi, partners: r.partneret, funds: r.financon, excludes: r.nuk_financon, duration: r.kohezgjatja,
  topics: list(r.fushat).map((t) => known(t, 'skemat.csv')), url: r.burimi, source: r.burimi_emri,
}));

const months = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
export const dateLabel = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${months[m - 1]} ${y}`; };

const partsOrSelf = (slug: string) => (isPlus(slug) ? partsOf(slug) : [slug]);

export interface Grant {
  policies: string[]; city: string; title: string; /** English, when no Albanian title was written. */ foreign: boolean; acronym: string; programme: string; from: string; to: string;
  ongoing: boolean; lead: boolean; /** The bashki's own part of the budget. */ amount?: number; total?: number; topics: string[]; url: string;
}
/** "2014 - 2020 Interreg IPA CBC Greece - Albania" → "Interreg IPA CBC Greece - Albania". */
const programmeName = (s: string) => s.replace(/^\d{4} ?- ?\d{4} /, '').replace(/ \(under UNSCR[^)]*\)/, '');
export const grants: Grant[] = csvRows(projectsCsv, 'projektet.csv').map((r) => ({
  policies: linksOf('keep', r.projekti), city: r.bashkia, title: r.titulli_sq || r.titulli || r.shkurtimi, foreign: !r.titulli_sq, acronym: r.shkurtimi, programme: programmeName(r.programi), from: r.fillimi.slice(0, 4), to: r.mbarimi.slice(0, 4),
  ongoing: r.gjendja === 'ne-zbatim', lead: r.roli === 'drejtues', amount: num(r.shuma_bashkise), total: num(r.buxheti_projektit),
  topics: [...new Set(list(r.temat).flatMap((t) => topicOf[t] ?? []))], url: r.burimi,
}));
const otherSchemes: Record<string, string> = { 'eu4m-1': 'EU4Municipalities, faza e parë', reload3: 'ReLOaD3 (BE dhe UNDP), grante për shoqatat' };
export const otherGrants = csvRows(othersCsv, 'te-tjera.csv').map((r) => ({ city: r.bashkia, scheme: otherSchemes[r.skema], title: r.titulli_sq, years: r.vitet, topic: known(r.fusha, 'te-tjera.csv'), url: r.burimi }));

/** Newest first, the ones under way on top. A project shared by two parts of a merged bashki stays twice: each had its own share. */
export const grantsOf = (slug: string) => grants.filter((g) => partsOrSelf(slug).includes(g.city)).sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || b.from.localeCompare(a.from));

/** Donor projects the bashki ran in 2021–2023, as they reported them to AMVV. Overlaps with `grants`: never add the two. */
export const donorProjects = csvRows(donorsCsv, 'donatoret.csv').map((r) => ({ city: r.bashkia, title: r.titulli, donor: r.donatori, programme: r.programi, from: r.fillimi.slice(0, 4), to: r.mbarimi.slice(0, 4), amount: Number(r.shuma), field: r.fusha, /** The same project in `grants`. */ keep: r.keep }));
export const donorsOf = (slug: string) => donorProjects.filter((d) => partsOrSelf(slug).includes(d.city)).sort((a, b) => b.amount - a.amount);

/** Wider fields for the table of everything funded: the only ones that fit both keep.eu's themes and the AMVV report's. */
export const fundedFields: Record<string, string> = {
  ekonomia: 'Ekonomia, turizmi dhe bujqësia', mjedisi: 'Mjedisi, uji dhe energjia', infrastruktura: 'Infrastruktura dhe transporti', kultura: 'Kultura dhe sporti', sociale: 'Arsimi, shërbimet sociale dhe të rinjtë', siguria: 'Siguria dhe emergjencat', qeverisja: 'Qeverisja dhe shërbimet digjitale',
};
const widerField: Record<string, string> = {
  turizmi: 'ekonomia', ekonomia: 'ekonomia', 'ekonomia-turizmi': 'ekonomia', 'bujqesia-pyjet': 'ekonomia', klima: 'mjedisi', energjia: 'mjedisi', mbetjet: 'mjedisi', uji: 'mjedisi', mjedisi: 'mjedisi',
  transporti: 'infrastruktura', infrastruktura: 'infrastruktura', trashegimia: 'kultura', 'kultura-sporti': 'kultura', sociale: 'sociale', siguria: 'siguria', qeverisja: 'qeverisja', demokracia: 'qeverisja', digjitalizimi: 'qeverisja',
};
const widerFields = (ids: string[], where: string) => { const own = [...new Set(ids.map((t) => widerField[t]))]; if (!own.length || own.includes(undefined!)) throw new Error(`${where}: no field for "${ids}"`); return own; };
export interface Funded { /** The bashki of the new map. */ row: string; /** The old bashki, in a merged one. */ part?: string; title: string; foreign: boolean; source: string; fields: string[]; from: string; to: string; amount?: number; url?: string; /** Our policies on the same subject. */ policies: string[] }
const rowOf = new Map(newMapCities.flatMap((c) => partsOrSelf(c.slug).map((s) => [s, c.slug] as const)));
const oldName = new Map(cities.map((c) => [c.slug, c.name]));
const place = (city: string) => ({ row: rowOf.get(city)!, part: isPlus(rowOf.get(city)!) ? oldName.get(city) : undefined });
/** Every project found, once: a donor project that is also on keep.eu, or an EU4Municipalities one the bashki reported itself, is not repeated. */
export const fundedProjects: Funded[] = [
  ...grants.map((g) => { const same = donorProjects.find((d) => d.city === g.city && d.keep === g.url); return {
    ...place(g.city), title: g.title, foreign: g.foreign, source: `BE · ${g.programme}`, fields: widerFields(g.topics.length || !same ? g.topics : [same.field], g.title), from: g.from, to: g.to, amount: g.amount ?? (same?.amount || undefined), url: g.url, policies: g.policies }; }),
  ...donorProjects.filter((d) => !d.keep).map((d) => ({
    ...place(d.city), title: d.title.replace(/``|''/g, '"'), foreign: true, source: [d.donor, d.programme].filter(Boolean).join(' · '), fields: widerFields([d.field], d.title), from: d.from, to: d.to, amount: d.amount || undefined, policies: linksOf('donator', d.title) })),
  ...otherGrants.filter((o) => !(o.scheme === otherSchemes['eu4m-1'] && donorProjects.some((d) => d.city === o.city && d.programme === 'EU4Municipalities'))).map((o) => ({
    ...place(o.city), title: o.title, foreign: false, source: o.scheme, fields: widerFields([o.topic], o.title), from: o.years.split('–')[0], to: o.years.split('–')[1] ?? '', url: o.url, policies: linksOf('tjeter', o.title) })),
];
{
  const known = new Set([...schemes.map((s) => `skema|${s.id}`), ...csvRows(projectsCsv, 'projektet.csv').map((r) => `keep|${r.projekti}`), ...donorProjects.map((d) => `donator|${d.title}`), ...otherGrants.map((o) => `tjeter|${o.title}`)]);
  for (const r of linkRows) if (!known.has(`${r.lloji}|${r.celesi}`)) throw new Error(`lidhjet.csv, rreshti ${r._line}: "${r.celesi}" nuk gjendet`);
}

/** The indicators that show the need a policy answers (rules.csv): the way from a grant to a figure. */
export const needsOf = (policy: string) => [...policyOf.get(policy)!.cells].filter(([, l]) => l.role === 'nevoje').map(([indicator]) => indicator);
export const policyTitle = (id: string) => policyOf.get(id)!.title;
/** Our policies that a project or a scheme touches, the ones with most projects first. */
export const fundedPolicies = policyRows.map((p) => ({ id: p.id, title: p.title, theme: p.theme, needs: needsOf(p.id), projects: fundedProjects.filter((f) => f.policies.includes(p.id)), schemes: schemes.filter((s) => s.policies.includes(p.id)) }))
  .filter((p) => p.projects.length || p.schemes.length).sort((a, b) => b.projects.length - a.projects.length || a.title.localeCompare(b.title, 'sq'));
/** The indicators those policies answer. */
export const fundedNeeds = new Set(fundedPolicies.flatMap((p) => p.needs));

/** One hue, light to dark; a bashki with nothing keeps the neutral colour. */
const ramp = ['#cfe0f0', '#8fb8dc', '#4a86c0', '#1d4f8c'], nothing = '--surface-alt';
/** A map mode: `value` per bashki, coloured by the band it falls in (`from`: where each band starts). Old bashki of a merged one keep their own colour. */
const mapMode = (id: string, label: string, bands: { from: number; label: string }[], none: string, value: (slug: string) => number, tip: (slug: string) => string): MapMode => {
  const entry = (slug: string, row: string) => { const v = value(slug); return { color: v > 0 ? ramp[bands.findLastIndex((b) => v >= b.from)] : nothing, tip: v > 0 ? tip(slug) : none, href: `#${row}` }; };
  return {
    id, label, legend: [{ color: nothing, label: none }, ...bands.map((b, i) => ({ color: ramp[i], label: b.label }))],
    cities: Object.fromEntries(newMapCities.flatMap((c) => partsOrSelf(c.slug).concat(isPlus(c.slug) ? c.slug : []).map((s) => [s, entry(s, c.slug)]))),
  };
};
const census = new Map(csvRows(censusCsv, 'census-2023-municipal.csv').map((r) => [r.slug, Number(r.population)]));
/** Census 2023; a merged bashki is the sum of its parts. */
const residents = (slug: string) => partsOrSelf(slug).reduce((n, s) => n + census.get(s)!, 0);
const total = (slug: string) => donorsOf(slug).reduce((n, d) => n + d.amount, 0);
const topDonors = (slug: string) => { const by = new Map<string, number>(); for (const d of donorsOf(slug)) by.set(d.donor, (by.get(d.donor) ?? 0) + d.amount); return [...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name).join(', '); };
const projectsLabel = (n: number) => `${n} ${n === 1 ? 'projekt' : 'projekte'}`;
export const mapModes: MapMode[] = [
  mapMode('donatoret', 'Para donatorësh për banor', [{ from: 0, label: 'nën 10 €' }, { from: 10, label: '10–25 €' }, { from: 25, label: '25–60 €' }, { from: 60, label: 'mbi 60 €' }], 'nuk ka raportuar projekte',
    (s) => total(s) / residents(s), (s) => `<b>${eur(total(s) / residents(s))}</b> për banor, 2021–2023<br>${projectsLabel(donorsOf(s).length)}, ${eur(total(s))}<br>${topDonors(s)}`),
  mapMode('evropiane', 'Projekte evropiane', [{ from: 1, label: '1' }, { from: 2, label: '2–4' }, { from: 5, label: '5–9' }, { from: 10, label: '10 e më shumë' }], 'asnjë i gjetur',
    (s) => grantsOf(s).length, (s) => projectsLabel(grantsOf(s).length)),
];
