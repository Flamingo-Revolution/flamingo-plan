/**
 * /data/raportime.json: every published citizen report, with the 61 bashki to place them, as on the map on /harta/,
 * and for anyone who wants to reuse them. Written at build time from the Raportimet tab (data/editorial/sheets.json).
 */
import { cities, cityData } from '../../data/cities.ts';
import { reportsOf } from '../../editorial/index.ts';

export function GET() {
  const body = {
    generatedAt: new Date().toISOString(),
    cities: cities.map((c) => ({ slug: c.slug, name: c.name, county: c.county.replace(/^Qarku i /, ''), center: c.center })),
    reports: cities.flatMap((c) => {
      const units = new Map(cityData(c.slug).units.map((u) => [u.slug, u.name]));
      // Only real reports: the examples shown on /harta/ before the first one are not data.
      return reportsOf(c.slug).filter((r) => !r.example).map((r) => ({ ...r, city: c.slug, ...(r.unit && { unitName: units.get(r.unit) ?? r.unit }) }));
    }).sort((a, b) => b.date.localeCompare(a.date)),
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
