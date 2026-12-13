import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

// The site began as Tirana27 (one city): keep its old addresses working.
const tirane = JSON.parse(readFileSync(new URL('./src/data/cities/tirane.json', import.meta.url), 'utf8'));
const legacy = Object.fromEntries(tirane.units.map((u) => [`/njesite/${u.slug}/`, `/tirane/plani27/${u.slug}/`]));

// The plan lived at /<city>/plani/ before it became Plani27.
const citiesDir = new URL('./src/data/cities/', import.meta.url);
const oldPlan = Object.fromEntries(readdirSync(citiesDir).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const { city, units } = JSON.parse(readFileSync(new URL(f, citiesDir), 'utf8'));
  return [[`/${city.slug}/plani/`, `/${city.slug}/plani27/`], ...units.map((u) => [`/${city.slug}/plani/${u.slug}/`, `/${city.slug}/plani27/${u.slug}/`])];
}));

export default defineConfig({
  site: 'https://planiflamingo.al',
  output: 'static',
  trailingSlash: 'always',
  redirects: { '/metodologjia/': '/si-funksionon/', '/kontribuo/': '/raporto/#kontribuo', '/njesite/': '/tirane/plani27/', '/programi/': '/tirane/plani27/', ...legacy, ...oldPlan },
});
