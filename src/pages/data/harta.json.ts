/**
 * /data/harta.json: what the map on /harta/ shows about each of the 61 bashki, written at build time. Who governs, the
 * access index and its pillars, documented scandals and events, the team's corrections to the services on the map,
 * and the published citizen reports. Outlines come from /data/albania.json, services and units from
 * /data/cities/<slug>.json.
 */
import { cities, cityData, country, countryIndex } from '../../data/bashkite/cities.ts';
import { pillarKeys } from '../../data/treguesit/pillars.ts';
import { partyOf } from '../../data/zgjedhjet/parties.ts';
import { eventLabels, eventsOf, incumbentOf, reportsOf, scandalsOf, serviceEditsOf, stageLabels } from '../../editorial/index.ts';
import type { Source } from '../../editorial/types.ts';

const linkOf = (sources: Source[]) => sources.find((s) => /^https?:\/\//.test(s.url));
const r1 = (n: number) => Math.round(n * 10) / 10;

export function GET() {
  const body = {
    generatedAt: new Date().toISOString(),
    country: { index: r1(countryIndex), access: Object.fromEntries(pillarKeys.map((k) => [k, r1(country.access[k])])) },
    cities: cities.map((c) => {
      const mayor = incumbentOf(c.slug), party = partyOf(mayor?.party);
      return {
        slug: c.slug, name: c.name, county: c.county, center: c.center,
        index: r1(c.index), rank: c.rank, homes: c.homes, units: c.units,
        access: Object.fromEntries(pillarKeys.map((k) => [k, r1(c.access[k])])),
        ...(mayor && { mayor: { name: mayor.name, party: mayor.party, color: party?.color, group: party?.label } }),
        scandals: scandalsOf(c.slug).map((s) => {
          const l = linkOf(s.sources);
          return { title: s.title, date: s.date, stage: stageLabels[s.stage], ...(s.amount && { amount: s.amount }), ...(l && { url: l.url, source: l.label }) };
        }),
        events: eventsOf(c.slug).map((e) => {
          const l = linkOf(e.sources);
          return { title: e.title, date: e.date, kind: eventLabels[e.kind], ...(l && { url: l.url, source: l.label }) };
        }),
        edits: serviceEditsOf(c.slug),
      };
    }),
    reports: cities.flatMap((c) => {
      const units = new Map(cityData(c.slug).units.map((u) => [u.slug, u.name]));
      return reportsOf(c.slug).map((r) => ({ ...r, city: c.slug, ...(r.unit && { unitName: units.get(r.unit) ?? r.unit }) }));
    }).sort((a, b) => b.date.localeCompare(a.date)),
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
