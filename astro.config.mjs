import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

// The site began as Tirana27 (one city): keep its old addresses working.
const tirane = JSON.parse(readFileSync(new URL('./data/generated/cities/tirane.json', import.meta.url), 'utf8'));
const legacy = Object.fromEntries(tirane.units.map((u) => [`/njesite/${u.slug}/`, `/tirane/programi/${u.slug}/`]));

// The plan lived at /<city>/plani/, then /<city>/plani27/, then /<city>/programi/; now it is /<city>/ itself. The pages of the units stay under programi/.
const citiesDir = new URL('./data/generated/cities/', import.meta.url);
const oldPlan = Object.fromEntries(readdirSync(citiesDir).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const { city, units } = JSON.parse(readFileSync(new URL(f, citiesDir), 'utf8'));
  return ['plani', 'plani27'].flatMap((old) => [
    [`/${city.slug}/${old}/`, `/${city.slug}/`],
    ...units.map((u) => [`/${city.slug}/${old}/${u.slug}/`, `/${city.slug}/programi/${u.slug}/`]),
  ]);
}));

// Where the code lives and where the site is served, from the build environment rather than written in, so a fork
// publishes under its own name. REPO_URL, SITE_URL and BASE_PATH override; otherwise the repository is the one GitHub
// Actions builds (GITHUB_REPOSITORY) or the local git remote, and the site is its owner's GitHub Pages address.
const gitRemote = () => {
  try { return execSync('git remote get-url origin', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
};
const repoUrl = (process.env.REPO_URL || (process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}` : gitRemote()))
  .replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '');
const owner = repoUrl.match(/github\.com\/([^/]+)\//)?.[1];
const site = process.env.SITE_URL || (owner ? `https://${owner.toLowerCase()}.github.io` : 'http://localhost:4321');
// The site is served from /flamingo-plan/ whatever the repository is called. Astro does not add base to redirect
// targets, so add it here.
const base = (process.env.BASE_PATH || '/flamingo-plan').replace(/\/$/, '') || '/';
// Read by the pages as import.meta.env.PUBLIC_REPO_URL (src/data/faqet/methodology.ts).
process.env.PUBLIC_REPO_URL = repoUrl;
const withBase = (routes) => Object.fromEntries(Object.entries(routes).map(([from, to]) => [from, `${base === '/' ? '' : base}${to}`]));

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'always',
  redirects: withBase({ '/programet/': '/#fillimi', '/rekomandimet/': '/politikat/', '/si-funksionon/': '/metodologjia/', '/kontribuo/': '/te-dhenat/openstreetmap/', '/raportime/': '/problemet/', '/raportimet/': '/problemet/', '/problematikat/': '/problemet/', '/problemet/harta/': '/problemet/', '/protestat/': '/flamingot/#protestat', '/skandalet/': '/flamingot/#skandalet', '/njesite/': '/tirane/#renditja', '/programi/': '/tirane/', '/board/': '/planifikojme/', '/fushata/': '/fushata/materiale/', '/praktike/': '/fushata/materiale/', '/fushata/plani/': '/fushata/materiale/', '/fushata/plani/kandidati/': '/fushata/materiale/', '/fushata/plani/afatet/': '/fushata/materiale/', '/fushata/plani/fushatuesi/': '/fushata/materiale/', '/fushata/plani/rregullat/': '/fushata/materiale/', '/fushata/plani/pyetjet/': '/fushata/materiale/', '/fushata/plani/gatishmeria/': '/fushata/materiale/', '/fushata/vullnetaret/': '/raporto/#bashkohu', '/metodologjia/guida/': '/metodologjia/#riprodhimi', ...legacy, ...oldPlan }),
});
