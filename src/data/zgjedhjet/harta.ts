/**
 * The ways to colour the national map (NationalMap.astro, on the 46 bashki of the new map) that several pages share: who
 * governs, documented scandals and citizen reports. /zgjedhjet/ (Situata27) shows them.
 */
import type { MapMode } from '../../components/NationalMap.astro';
import { cities, newMapCities } from '../bashkite/cities.ts';
import { partyOf } from './parties.ts';
import { governanceOf, hasReports, reportsOf, scandalsOf } from '../../editorial/index.ts';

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
        return [s, { color: pp?.color ?? '#aeb4bd', tip: m ? `${m.name}${m.party ? ` · ${m.party}` : ''}` : 'Pa të dhëna për kryetarin' }];
      });
      return [[c.slug, { color: party?.color ?? '#aeb4bd', tip: mayor ? `${mayor.name}${mayor.party ? ` · ${mayor.party}` : ''}${of}` : 'Pa të dhëna për kryetarin' }], ...parts];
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
