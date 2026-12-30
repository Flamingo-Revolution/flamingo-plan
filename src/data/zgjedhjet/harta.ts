/**
 * The ways to colour the national map (NationalMap.astro, on the 46 bashki of the new map) that several pages share: who
 * governs, documented scandals, the promises kept by elected mayors, those nobody checked, and citizen reports. /zgjedhjet/ (Situata27) shows them.
 */
import type { MapMode } from '../../components/NationalMap.astro';
import { cities, cityHref, newMapCities } from '../bashkite/cities.ts';
import { keptIn, unknownOf } from '../politikat/premtimet.ts';
import { partyOf } from './parties.ts';
import { governanceOf, hasReports, reportsOf, scandalsOf } from '../../editorial/index.ts';

const promisesOf = (slugs: string[]) => {
  const k = keptIn(slugs), share = k.po / k.checked;
  const rest = [k.pjeserisht && `${k.pjeserisht} pjesërisht`, k.jo && `${k.jo} jo`].filter(Boolean).join(', ');
  const open = k.unchecked ? `Pa kontroll: ${unknownOf(k)}` : '';
  return {
    color: !k.checked ? '#d9dde3' : k.po === 0 ? '#c0392b' : share < 1 / 3 ? '#e08a3c' : share < 2 / 3 ? '#e3c65b' : '#2e8b57',
    tip: k.checked
      ? `U mbajtën <b>${k.po} nga ${k.checked}</b> premtime të kontrolluara${rest ? `<br>${rest}` : ''}${open ? `<br>${open}` : ''}<br>${k.by.join(', ')}`
      : k.unchecked ? `Asnjë premtim i kontrolluar<br>${open}` : 'Asnjë premtim i gjetur nga kryetarë të zgjedhur',
  };
};

/** How much of what elected mayors promised nobody checked: unknown, not broken. */
const unknownIn = (slugs: string[]) => {
  const k = keptIn(slugs), share = k.unchecked / k.all;
  return {
    color: !k.all ? '#d9dde3' : k.unchecked === 0 ? '#a9dcb8' : share < 1 / 2 ? '#8fb8cc' : share < 1 ? '#4f7f9e' : '#23425c',
    tip: k.all ? `Nuk dihet a u zbatuan: <b>${unknownOf(k)}</b> premtime` : 'Asnjë premtim i gjetur nga kryetarë të zgjedhur',
  };
};

/** Under today's mayor, so it must say that the promises are of every elected mayor, not of this one. */
const unknownLine = (slugs: string[]) => { const k = keptIn(slugs); return k.all ? `<br>Premtimet e kryetarëve të zgjedhur që nga 2011: për ${unknownOf(k)} nuk dihet a u zbatuan` : ''; };

export const mapModes: MapMode[] = [
  {
    id: 'qeverisja', label: 'Qeverisja',
    legend: [
      { color: '#e0566b', label: 'Partia Socialiste' },
      { color: '#3f7ac4', label: 'Partia Demokratike' },
      { color: '#3a9d6e', label: 'Të tjera' },
      { color: '#aeb4bd', label: 'Pa të dhëna' },
    ],
    cities: Object.fromEntries(newMapCities.flatMap((c) => {
      // A merged bashki (Berat+) takes the mayor and party of its core bashki (Berat), and says so when its parts are mixed.
      const { mayor, core, mixed } = governanceOf(c.slug), party = partyOf(mayor?.party);
      const of = core ? `<br>kryetar në ${cities.find((x) => x.slug === core)?.name}${mixed ? `<br>Përzier: ${mixed.join(', ')}` : ''}` : '';
      // On the map each of its old bashki keeps the colour of who governs it today (NationalMap prefers these entries).
      const parts = (c.plus ?? []).map((s) => {
        const m = governanceOf(s).mayor, pp = partyOf(m?.party);
        return [s, { color: pp?.color ?? '#aeb4bd', tip: `${m ? `${m.name}${m.party ? ` · ${m.party}` : ''}` : 'Pa të dhëna për kryetarin'}${unknownLine([s])}` }];
      });
      return [[c.slug, { color: party?.color ?? '#aeb4bd', tip: `${mayor ? `${mayor.name}${mayor.party ? ` · ${mayor.party}` : ''}${of}` : 'Pa të dhëna për kryetarin'}${unknownLine(c.plus ?? [c.slug])}` }], ...parts];
    })),
  },
  {
    id: 'skandalet', label: 'Skandale',
    legend: [
      { color: '#d9dde3', label: 'Asnjë i dokumentuar' },
      { color: '#f4b942', label: '1–2' },
      { color: '#e67e45', label: '3–5' },
      { color: '#c83e58', label: '6+' },
    ],
    cities: Object.fromEntries(newMapCities.map((c) => {
      const n = scandalsOf(c.slug).length;
      const color = n === 0 ? '#d9dde3' : n < 3 ? '#f4b942' : n < 6 ? '#e67e45' : '#c83e58';
      return [c.slug, { color, tip: `${n} ${n === 1 ? 'skandal i dokumentuar' : 'skandale të dokumentuara'}` }];
    })),
  },
  {
    id: 'premtimet', label: 'Premtimet e mbajtura',
    legend: [
      { color: '#c0392b', label: 'Asnjë' },
      { color: '#e08a3c', label: 'Nën një të tretën' },
      { color: '#e3c65b', label: 'Një e treta deri dy të tretat' },
      { color: '#2e8b57', label: 'Dy të tretat e lart' },
      { color: '#d9dde3', label: 'Pa premtime të kontrolluara' },
    ],
    // The mayors of the old bashki made them, so each part of a merged one keeps its own ratio.
    cities: Object.fromEntries(newMapCities.flatMap((c) => {
      const own = c.plus ?? [c.slug], any = keptIn(own);
      const link = any.checked || any.unchecked ? { href: `${cityHref(c.slug)}#premtuar`, tapLabel: 'Shiko premtimet' } : {};
      return [[c.slug, { ...promisesOf(own), ...link }], ...(c.plus ?? []).map((s) => [s, promisesOf([s])])];
    })),
  },
  {
    id: 'pa-kontroll', label: 'Premtime pa kontroll',
    legend: [
      { color: '#a9dcb8', label: 'Të gjitha u kontrolluan' },
      { color: '#8fb8cc', label: 'Nën gjysmën pa kontroll' },
      { color: '#4f7f9e', label: 'Gjysma e lart' },
      { color: '#23425c', label: 'Asnjë nuk u kontrollua' },
      { color: '#d9dde3', label: 'Asnjë premtim i gjetur' },
    ],
    cities: Object.fromEntries(newMapCities.flatMap((c) => {
      const own = c.plus ?? [c.slug], link = keptIn(own).all ? { href: `${cityHref(c.slug)}#premtuar`, tapLabel: 'Shiko premtimet' } : {};
      return [[c.slug, { ...unknownIn(own), ...link }], ...(c.plus ?? []).map((s) => [s, unknownIn([s])])];
    })),
  },
  // Only once a report is published.
  ...(hasReports ? [{
    id: 'raportimet', label: 'Raportime',
    legend: [
      { color: '#d9dde3', label: 'Asnjë' },
      { color: '#f4b942', label: '1–2' },
      { color: '#e67e45', label: '3–5' },
      { color: '#c83e58', label: '6+' },
    ],
    cities: Object.fromEntries(newMapCities.map((c) => {
      const reports = reportsOf(c.slug), n = reports.length;
      const color = n === 0 ? '#d9dde3' : n < 3 ? '#f4b942' : n < 6 ? '#e67e45' : '#c83e58';
      const statuses = ['hapur', 'ne-proces', 'zgjidhur'].map((status) => reports.filter((r) => r.status === status).length);
      return [c.slug, { color, tip: `${n} raportime<br>${statuses[0]} të hapura · ${statuses[1]} në proces · ${statuses[2]} të zgjidhura` }];
    })),
  }] : []),
];
