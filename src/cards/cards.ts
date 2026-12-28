/**
 * The share cards of a city: its profile cut into 1080 × 1350 images that can be posted as they are (Instagram,
 * Facebook, WhatsApp…). Grouped in rows: the city at a glance, what is missing, who governs. Each card is shown on
 * the city's page (src/components/CardGallery.astro) and built as /<city>/kartat/<id>.png
 * (src/pages/[city]/kartat/[card].png.ts). A card appears only when there is data for it.
 */
import { pillarKeys, pillars, type PillarKey } from '../data/treguesit/pillars.ts';
import { byWeakness, cities, cityData, cityHref, countryIndex, grade, pct, unitHref, weakest, type Access, allCities, plusCities } from '../data/bashkite/cities.ts';
import { partyOf } from '../data/zgjedhjet/parties.ts';
import { candidatesOf, editorialOf, governanceOf, incumbentOf, mandatesOf, partyName, scandalsOf, stageLabels } from '../editorial/index.ts';
import { clip, h, img, type El } from './h.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface Card {
  id: string;
  /** Shown under the card and used as the file name. */
  title: string;
  /** What the image says, for screen readers and as the post's alt text. */
  alt: string;
  el: El;
  /** Where the facts on the card come from or lead to: shown under it on the page. */
  links?: { label: string; href: string }[];
  draft?: boolean;
}
export interface Row { id: string; title: string; intro: string; cards: Card[] }

export const CARD_W = 1080;
export const CARD_H = 1350;
/** Where a card's PNG is served: /<city>/kartat/<id>.png. */
export const cardHref = (city: string, id: string) => `${import.meta.env.BASE_URL}${city}/kartat/${id}.png`;
/** The name a card is downloaded as, on the city page and from the materials editor. */
export const cardFile = (city: string, id: string) => `plani27-${city}-karta-${id}.png`;

/** Whom a card is about: shown in its header. */
export interface Place { label: string }

export type Theme = { bg: string; fg: string; muted: string; accent: string; line: string; chip: string; logo: string };
const logoLight = '/images/flamingo-wordmark-light.svg';
const logoDark = '/images/flamingo-wordmark-dark.svg';
export const themes = {
  paper: { bg: '#fbf9ee', fg: '#141414', muted: '#56554f', accent: '#d93a6e', line: '#e6e5de', chip: '#ffffff', logo: logoLight },
  blush: { bg: '#ffe8f0', fg: '#141414', muted: '#5a514b', accent: '#d93a6e', line: '#f6c5d8', chip: '#ffffff', logo: logoLight },
  sky: { bg: '#f1f1ef', fg: '#141414', muted: '#56554f', accent: '#3a3a38', line: '#dcdcd6', chip: '#ffffff', logo: logoLight },
  pink: { bg: '#ff69b8', fg: '#141414', muted: '#3d1a2b', accent: '#141414', line: 'rgba(20,20,20,.25)', chip: '#ffffff', logo: logoLight },
  ink: { bg: '#1c1c1c', fg: '#f5f2e4', muted: '#c2bfb2', accent: '#ff69b8', line: '#3a3431', chip: '#26211f', logo: logoDark },
} satisfies Record<string, Theme>;
export const gradeColors = ['', '#ef537d', '#ff9fc9', '#e2e0d6', '#f8e9a0', '#f0cd3c'];

/** A compact, static SVG of the same administrative units and access scores used by the interactive city map. */
function accessMap(slug: string): string | undefined {
  try {
    const data = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/cities', `${slug}.json`), 'utf8'));
    const units = data.units as { name: string; index: number; geometry: any }[];
    const points: number[][] = [];
    const walk = (v: any): void => {
      if (Array.isArray(v) && typeof v[0] === 'number') points.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
    };
    units.forEach((u) => walk(u.geometry.coordinates));
    if (!points.length) return undefined;
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.min(800 / (maxX - minX), 800 / (maxY - minY));
    const x = (n: number) => 60 + (n - minX) * scale;
    const y = (n: number) => 860 - (n - minY) * scale;
    const rings = (geom: any): number[][][] => geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat();
    const paths = units.map((u) => {
      const d = rings(u.geometry).map((ring) => ring.map(([lon, lat], i) => `${i ? 'L' : 'M'}${x(lon).toFixed(1)},${y(lat).toFixed(1)}`).join(' ') + ' Z').join(' ');
      const grade = u.index >= 95 ? 5 : u.index >= 85 ? 4 : u.index >= 70 ? 3 : u.index >= 40 ? 2 : 1;
      return `<path d="${d}" fill="${gradeColors[grade]}" stroke="#141414" stroke-width="2"/>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 920"><rect width="920" height="920" rx="36" fill="#fbf9ee"/>${paths}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  } catch { return undefined; }
}

export const display = 'Space Grotesk';
export const big = (size: number, color: string, text: string, extra = {}) =>
  h('div', { fontFamily: display, fontWeight: 700, fontSize: `${size}em`, lineHeight: 0.92, letterSpacing: '-0.04em', color, ...extra }, text);
export const eyebrow = (t: Theme, text: string) =>
  h('div', { fontSize: '1.1em', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: t.accent }, text);
export const dot = (color: string, size = 1) => h('div', { width: `${size}em`, height: `${size}em`, borderRadius: '999px', background: color, flexShrink: 0 });
export const chip = (bg: string, fg: string, text: string, size = 1.2) =>
  h('div', { padding: '.35em .8em', borderRadius: '999px', background: bg, color: fg, fontSize: `${size}em`, fontWeight: 700 }, text);
export const indexPill = (v: number, size = 1.6) =>
  h('div', { minWidth: '2.6em', justifyContent: 'center', padding: '.2em .5em', borderRadius: '999px', background: gradeColors[grade(v)], color: '#141414', fontSize: `${size}em`, fontWeight: 700 }, String(Math.round(v)));

/** The frame every card shares: a header, the body, and a footer with the logo and the wordmark. */
export function frame(t: Theme, place: Place, top: string, body: El[], opts: { draft?: boolean; justify?: string } = {}): El {
  return h('div', { width: '54em', height: '67.5em', padding: '4em', boxSizing: 'border-box', flexDirection: 'column', background: t.bg, color: t.fg, fontFamily: 'Inter', overflow: 'hidden' },
    h('div', { justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 },
      eyebrow(t, top),
      h('div', { alignItems: 'center', gap: '.8em' },
        opts.draft && chip('#f6e7cf', '#7a5520', 'Draft', 1),
        h('div', { fontSize: '1.3em', fontWeight: 600, color: t.muted }, place.label))),
    h('div', { flexGrow: 1, flexShrink: 1, minHeight: 0, overflow: 'hidden', flexDirection: 'column', justifyContent: opts.justify ?? 'center', gap: '2em', padding: '2em 0' }, body),
    h('div', { justifyContent: 'space-between', alignItems: 'center', paddingTop: '1.8em', flexShrink: 0, borderTop: `2px solid ${t.line}` },
      h('div', { padding: t === themes.pink ? '.5em .8em' : '0', borderRadius: '.8em', background: t === themes.pink ? '#ffffff' : 'transparent' },
        img(t.logo, { width: '10em', height: '4.4em' })),
      h('div', { fontFamily: display, fontSize: '1.7em', fontWeight: 700 }, 'Plani27')));
}

/** The seven services as bars: the share of homes that reach each on foot. */
export const servicesBody = (t: Theme, access: Access): El[] => [
  h('div', { fontFamily: display, fontSize: '3.2em', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em' }, 'Sa nga banesat arrijnë shërbimet në këmbë'),
  h('div', { fontSize: '1.35em', lineHeight: 1.35, color: t.muted }, 'Përqindja tregon pjesën e sipërfaqes së kateve të banimit brenda distancës përkatëse. Distanca matet në vijë ajrore si përafrim i ecjes.'),
  h('div', { flexDirection: 'column', gap: '.9em' },
    pillarKeys.map((k) => h('div', { flexDirection: 'column', gap: '.4em' },
      h('div', { justifyContent: 'space-between', alignItems: 'flex-end' },
        h('div', { alignItems: 'center', gap: '.6em' },
          dot(pillars[k].color, 1),
          h('div', { fontSize: '1.6em', fontWeight: 600 }, pillars[k].label),
          h('div', { fontSize: '1.3em', color: t.muted }, `${pillars[k].minutes} min`)),
        h('div', { fontFamily: display, fontSize: '2em', fontWeight: 700 }, pct(access[k]))),
      h('div', { height: '.8em', borderRadius: '999px', background: t.line },
        h('div', { width: `${Math.max(2, Math.round(access[k]))}%`, height: '.8em', borderRadius: '999px', background: pillars[k].color }))))),
];

export const when = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  if (!m) return String(y);
  return new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString('sq-AL', { ...(day ? { day: 'numeric' } : {}), month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export function cardsOf(slug: string): Row[] {
  const { city, units } = cityData(slug);
  const ed = editorialOf(slug);
  const share = (k: PillarKey) => (city.floorKm2 ? Math.round((100 * city.floorWithout[k]) / city.floorKm2) : 0);
  const weak = byWeakness(city.access).filter((k) => city.access[k] < 85 && share(k) > 0).slice(0, 3);
  const forgotten = [...units].filter((u) => u.homes >= 50).sort((a, b) => a.index - b.index).slice(0, 3);
  const urban = units.filter((u) => u.kind === 'urban');
  // A merged ("Plus") bashki is compared with its county on the new map: the Plus bashki, and those the reform leaves alone.
  const merged = new Set(plusCities.flatMap((c) => c.plus!));
  const county = (city.plus ? [...cities.filter((c) => !merged.has(c.slug)), ...plusCities] : cities)
    .filter((c) => c.county === city.county).sort((a, b) => b.index - a.index);
  const countyAvg = county.reduce((s, c) => s + c.index, 0) / county.length;
  const mayor = incumbentOf(slug);
  const mandates = mandatesOf(slug);
  const current = mandates.at(-1);
  const race = candidatesOf(slug).filter((c) => c.running !== 'nuk-kandidon');
  const scandals = scandalsOf(slug);
  const place: Place = { label: `Bashkia ${city.name}` };

  const glance: Card[] = [];
  const maps: Card[] = [];
  const missing: Card[] = [];
  const gov: Card[] = [];

  // At a glance ----------------------------------------------------------------------------------------------------
  {
    const map = accessMap(slug);
    if (map) {
      const t = themes.paper;
      maps.push({
        id: 'harta-aksesit', title: `Harta e aksesit · ${city.name}`,
        alt: `Harta e njësive administrative të ${city.name}, të ngjyrosura sipas mbulimit mesatar të gjashtë shërbimeve, pa transportin. Mesatarja e bashkisë: ${Math.round(city.index)} nga 100.`,
        links: [{ label: 'Harta interaktive', href: `${cityHref(slug, '')}#harta` }, { label: 'Metodologjia', href: `${import.meta.env.BASE_URL}metodologjia/` }],
        el: frame(t, place, 'Harta e aksesit', [
          h('div', { flexDirection: 'column', gap: '.5em' },
            h('div', { fontFamily: display, fontSize: '4.3em', fontWeight: 700, lineHeight: 1.05 }, `Aksesi në ${city.name}`),
            h('div', { fontSize: '1.8em', color: t.muted }, 'Mbulimi mesatar i 6 shërbimeve sipas njësive administrative · pa transportin')),
          img(map, { width: '39em', height: '39em', alignSelf: 'center', objectFit: 'contain' }),
          h('div', { flexDirection: 'column', gap: '.7em' },
            h('div', { alignItems: 'center', gap: '.7em' }, indexPill(city.index, 1.8), h('div', { fontSize: '1.7em', fontWeight: 600 }, `Bashkia · vendi ${city.rank} nga ${city.rankOf ?? 61}`)),
            h('div', { flexWrap: 'wrap', gap: '.5em 1em' }, [1, 2, 3, 4, 5].map((g) => h('div', { alignItems: 'center', gap: '.4em' }, dot(gradeColors[g], .8), h('div', { fontSize: '1.25em', color: t.muted }, ['<40', '40–69', '70–84', '85–94', '95+'][g - 1])))),
            h('div', { fontSize: '1.2em', color: t.muted }, `${units.length} njësi · 0–100`)),
        ], { justify: 'flex-start' }),
      });
    }
  }
  {
    const t = themes.pink;
    const n = city.name.length;
    glance.push({
      id: 'kopertina', title: `${city.name} sot`,
      alt: `${city.name} sot: treguesi i mbulimit të gjashtë shërbimeve ${Math.round(city.index)} nga 100, vendi ${city.rank} nga ${city.rankOf ?? 61} bashki; transporti nuk përfshihet.`,
      links: [{ label: 'Si llogaritet', href: `${import.meta.env.BASE_URL}metodologjia/` }],
      el: frame(t, place, city.county, [
        h('div', { flexDirection: 'column', gap: '.2em' },
          big(n <= 6 ? 10 : n <= 9 ? 7.6 : 5.8, t.fg, city.name),
          big(n <= 6 ? 10 : n <= 9 ? 7.6 : 5.8, '#ffffff', 'sot')),
        h('div', { alignItems: 'center', gap: '2em', marginTop: '1em' },
          h('div', { width: '12em', height: '12em', borderRadius: '999px', background: '#ffffff', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
            big(6, '#141414', String(Math.round(city.index)))),
          h('div', { flexDirection: 'column', gap: '.6em' },
            h('div', { fontSize: '2.4em', fontWeight: 700, lineHeight: 1.2 }, 'Mbulimi mesatar i 6 shërbimeve'),
            h('div', { fontSize: '1.8em', fontWeight: 500, color: t.muted }, `Nga 100 · vendi ${city.rank} nga ${city.rankOf ?? 61} bashki`))),
      ], { justify: 'space-between' }),
    });
  }
  {
    const t = themes.paper;
    glance.push({
      id: 'sherbimet', title: 'Shtatë shërbimet',
      alt: `${city.name}: pjesa e banimit që arrin në këmbë ${pillarKeys.map((k) => `${pillars[k].label.toLowerCase()} ${pct(city.access[k])}`).join(', ')}.`,
      links: [{ label: 'Harta', href: `${cityHref(slug)}#harta` }],
      el: frame(t, place, 'Shërbimet në këmbë', [
        ...servicesBody(t, city.access),
      ]),
    });
  }
  if (county.length > 1) {
    const t = themes.sky;
    const shown = county.length > 8 ? county.filter((c, i) => i < 7 || c.slug === slug).slice(0, 8) : county;
    glance.push({
      id: 'krahasimi', title: `${city.name} në qark`,
      alt: `${city.name} ka treguesin e mbulimit të gjashtë shërbimeve ${Math.round(city.index)}, kundrejt ${Math.round(countryIndex)} në gjithë vendin dhe ${Math.round(countyAvg)} mesatarisht në ${city.county}.`,
      links: [{ label: 'Të 61 bashkitë', href: `${import.meta.env.BASE_URL}aksesi/` }],
      el: frame(t, place, 'Krahasimi', [
        h('div', { gap: '1.5em' },
          [['Bashkia', city.index], ['Mesatarja e qarkut', countyAvg], ['Shqipëria', countryIndex]].map(([label, v], i) =>
            h('div', { flex: 1, flexDirection: 'column', gap: '.5em', padding: '1.4em', borderRadius: '1.2em', background: i === 0 ? '#141414' : t.chip, color: i === 0 ? '#ffffff' : t.fg },
              big(5, i === 0 ? '#ff69b8' : t.fg, String(Math.round(v as number))),
              h('div', { fontSize: '1.4em', fontWeight: 600 }, label as string)))),
        h('div', { flexDirection: 'column', gap: '1em' },
          h('div', { fontSize: '1.4em', fontWeight: 700, color: t.muted, textTransform: 'uppercase', letterSpacing: '.08em' }, city.county),
          shown.map((c) => h('div', { alignItems: 'center', gap: '1em' },
            h('div', { width: '9em', fontSize: '1.6em', fontWeight: c.slug === slug ? 700 : 500, color: c.slug === slug ? t.accent : t.fg }, c.name),
            h('div', { flex: 1, height: '1.6em', borderRadius: '.4em', background: t.line },
              h('div', { width: `${Math.max(2, Math.round(c.index))}%`, height: '1.6em', borderRadius: '.4em', background: c.slug === slug ? '#ff69b8' : '#b4b4ae' })),
            h('div', { width: '2.4em', justifyContent: 'flex-end', fontFamily: display, fontSize: '1.7em', fontWeight: 700 }, String(Math.round(c.index)))))),
      ]),
    });
  }

  // What is missing ------------------------------------------------------------------------------------------------
  weak.forEach((k, i) => {
    const t = i === 0 ? themes.blush : themes.paper;
    const p = pillars[k];
    const worst = weakest(units, k);
    missing.push({
      id: `mungon-${k}`, title: p.label,
      alt: `${share(k)}% e sipërfaqes së banimit në ${city.name} është jashtë distancës së ${p.minutes} minutash në këmbë nga ${p.label.toLowerCase()}. Përqindja llogaritet sipas sipërfaqes së kateve të banimit; distanca matet në vijë ajrore si përafrim i ecjes.${worst.length > 1 ? ` Në njësitë më të dobëta, kjo pjesë arrin shërbimin: ${worst.map((u) => `${u.name} ${pct(u.access[k])}`).join(', ')}.` : ''}`,
      links: [{ label: 'Programi', href: `${cityHref(slug)}#politikat` }, ...(units.length > 1 ? worst.map((u) => ({ label: u.name, href: unitHref(slug, u.slug) })) : [])],
      el: frame(t, place, 'Çfarë mungon', [
        h('div', { alignItems: 'center', gap: '.7em' }, dot(p.color, 1.6), h('div', { fontSize: '2em', fontWeight: 700 }, p.label)),
        big(16, t.accent, `${share(k)}%`),
        h('div', { fontSize: '2.8em', fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em' },
          `e sipërfaqes së banimit është jashtë ${p.minutes} minutash nga ${p.label.toLowerCase()}`),
        h('div', { fontSize: '1.5em', lineHeight: 1.4, color: t.muted }, 'Përqindja llogaritet sipas sipërfaqes së kateve të banimit. Distanca matet në vijë ajrore si përafrim i ecjes.'),
        units.length > 1 && worst.length > 1 && h('div', { flexDirection: 'column', gap: '.8em', marginTop: '1em' },
          h('div', { fontSize: '1.4em', fontWeight: 700, color: t.muted, textTransform: 'uppercase', letterSpacing: '.08em' }, 'Pjesa e sipërfaqes së banimit që arrin shërbimin në këto njësi'),
          h('div', { gap: '1em', flexWrap: 'wrap' }, worst.map((u) => h('div', { alignItems: 'center', gap: '.6em', padding: '.6em 1em', borderRadius: '999px', background: t.chip },
            h('div', { fontSize: '1.6em', fontWeight: 600 }, u.name), h('div', { fontSize: '1.6em', fontWeight: 700, color: t.accent }, pct(u.access[k])))))),
      ], { justify: 'flex-start' }),
    });
  });
  if (forgotten.length > 1) {
    const t = themes.paper;
    const center = urban.length ? Math.max(...urban.map((u) => u.index)) : undefined;
    missing.push({
      id: 'te-harruarat', title: 'Njësitë e harruara',
      alt: `Njësitë më larg shërbimeve në ${city.name}: ${forgotten.map((u) => `${u.name} ${Math.round(u.index)}`).join(', ')}${center != null ? `, kundrejt ${Math.round(center)} në qendër` : ''}.`,
      links: forgotten.map((u) => ({ label: u.name, href: unitHref(slug, u.slug) })),
      el: frame(t, place, 'Çfarë mungon', [
        h('div', { fontFamily: display, fontSize: '5.4em', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.03em' }, 'Njësitë e harruara'),
        h('div', { fontSize: '2em', lineHeight: 1.4, color: t.muted }, 'Mbulimi mesatar i 6 shërbimeve, 0–100'),
        h('div', { flexDirection: 'column' }, forgotten.map((u, i) =>
          h('div', { justifyContent: 'space-between', alignItems: 'center', padding: '1.2em 0', borderBottom: `2px solid ${t.line}` },
            h('div', { alignItems: 'center', gap: '.8em' },
              h('div', { fontFamily: display, fontSize: '2.2em', fontWeight: 700, color: t.muted }, `${i + 1}.`),
              h('div', { fontSize: '2.6em', fontWeight: 700 }, u.name)),
            indexPill(u.index, 2.2)))),
        center != null && h('div', { alignItems: 'center', gap: '1em' },
          h('div', { fontSize: '1.8em', fontWeight: 500, color: t.muted }, 'Në qendër:'), indexPill(center, 1.8)),
      ]),
    });
  }
  for (const [i, p] of (ed.problems ?? []).slice(0, 4).entries()) {
    const t = themes.paper;
    missing.push({
      id: `problem-${i + 1}`, title: p.title, draft: p.status === 'draft',
      alt: `${p.title}. ${p.body}`,
      links: p.sources?.map((s) => ({ label: `${s.label} ↗`, href: s.url })),
      el: frame(t, place, 'Nga terreni', [
        h('div', { alignItems: 'center', gap: '.7em' }, dot(p.pillar ? pillars[p.pillar].color : t.accent, 1.4),
          h('div', { fontSize: '1.6em', fontWeight: 700, color: t.muted }, p.pillar ? pillars[p.pillar].label : 'Problem i dokumentuar')),
        h('div', { fontFamily: display, fontSize: p.title.length > 60 ? '4em' : '5em', fontWeight: 700, lineHeight: 1.02, letterSpacing: '-0.03em' }, clip(p.title, 90)),
        h('div', { fontSize: '2em', lineHeight: 1.5, color: t.muted }, clip(p.body, 420)),
        p.sources?.[0] && h('div', { fontSize: '1.4em', fontWeight: 600 }, `Burimi: ${clip(p.sources[0].label, 70)}`),
      ], { draft: p.status === 'draft', justify: 'flex-start' }),
    });
  }

  // Who governs ----------------------------------------------------------------------------------------------------
  // A merged bashki (Berat+) inherits the mayor, party and mandates of its core (Berat); the card says so, and names
  // the parties of its old bashki when they differ.
  const { core, mixed } = governanceOf(slug);
  const coreName = core && cities.find((c) => c.slug === core)?.name;
  const inherited = coreName && `Kryetar në ${coreName}, bashkia qendrore${mixed ? ` · bashki të përziera: ${mixed.map(partyName).join(', ')}` : ''}`;
  const who = mayor?.name ?? current?.name;
  const party = mayor?.party ?? current?.party;
  if (who || party) {
    const t = themes.paper;
    const color = partyOf(party)?.color ?? '#5a514b';
    gov.push({
      id: 'qeverisja', title: 'Kush e drejton', draft: mayor?.status === 'draft' && !current,
      // A merged bashki has no mayor of its own: name the core's mayor as such, never "Berat+ drejtohet nga".
      alt: coreName
        ? `${city.name}: ${who ?? 'një kryetar i panjohur'}${party ? `, ${partyName(party)}` : ''}, kryetar në ${coreName}${current ? ` që nga ${when(current.from)}` : ''}, bashkia qendrore e bashkimit.${mixed ? ` Bashkitë e bashkuara drejtohen nga parti të ndryshme: ${mixed.map(partyName).join(', ')}.` : ''}`
        : `${city.name} drejtohet nga ${who ?? 'një kryetar i panjohur'}${party ? `, ${partyName(party)}` : ''}${current ? `, që nga ${when(current.from)}` : ''}.`,
      links: [{ label: 'Kandidatët', href: `${cityHref(slug)}#zgjedhjet` }, ...(current?.sources.slice(0, 1).map((s) => ({ label: `${s.label} ↗`, href: s.url })) ?? [])],
      el: frame(t, place, 'Qeverisja', [
        h('div', { fontSize: '2em', fontWeight: 600, color: t.muted }, 'Në krye të bashkisë'),
        big(who && who.length > 16 ? 6.4 : 7.6, t.fg, who ?? 'Pa emër në burim', { lineHeight: 1 }),
        party && h('div', { alignItems: 'center', gap: '.7em' }, dot(color, 1.6), h('div', { fontSize: '2.2em', fontWeight: 700 }, partyName(party))),
        current && h('div', { fontSize: '1.8em', color: t.muted }, `Që nga ${when(current.from)}`),
        inherited && h('div', { fontSize: '1.6em', fontWeight: 600, color: '#ef537d' }, inherited),
        mandates.length > 1 && h('div', { flexDirection: 'column', marginTop: '1em' },
          h('div', { fontSize: '1.4em', fontWeight: 700, color: t.muted, textTransform: 'uppercase', letterSpacing: '.08em', paddingBottom: '.6em' }, 'Mandatet që nga 2015'),
          mandates.slice(-4).map((m) => h('div', { alignItems: 'center', gap: '1em', padding: '.8em 0', borderTop: `2px solid ${t.line}` },
            h('div', { width: '3.2em', height: '.5em', borderRadius: '999px', background: partyOf(m.party)?.color ?? t.muted, flexShrink: 0 }),
            h('div', { width: '8em', fontSize: '1.5em', fontWeight: 700 }, `${m.from.slice(0, 4)}–${m.to?.slice(0, 4) ?? ''}`),
            h('div', { fontSize: '1.5em', color: t.muted }, [m.name, partyName(m.party)].filter(Boolean).join(' · '))))),
      ], { draft: mayor?.status === 'draft' && !current, justify: 'flex-start' }),
    });
  }
  if (race.length > 1) {
    const t = themes.blush;
    const sides = { ours: 'Kandidati i pavarur', incumbent: 'Në detyrë', other: 'Kandidat', former: '' };
    gov.push({
      id: 'gara', title: 'Gara 2027', draft: race.some((c) => c.status === 'draft'),
      alt: `Gara për Bashkinë ${city.name} në 2027: ${race.map((c) => `${c.name} (${c.party ?? 'i pavarur'})`).join(', ')}.`,
      links: [{ label: 'Krahasimi i plotë', href: `${cityHref(slug)}#zgjedhjet` }],
      el: frame(t, place, 'Zgjedhjet vendore 2027', [
        big(6, t.fg, 'Kush kandidon'),
        h('div', { flexDirection: 'column', gap: '1em' }, race.slice(0, 6).map((c) => h('div', { alignItems: 'center', justifyContent: 'space-between', padding: '1.1em 1.4em', borderRadius: '1em', background: c.side === 'ours' ? '#ff69b8' : t.chip },
          h('div', { flexDirection: 'column', gap: '.2em' },
            h('div', { fontSize: '2.2em', fontWeight: 700 }, c.name),
            h('div', { fontSize: '1.4em', color: c.side === 'ours' ? '#141414' : t.muted }, partyName(c.party) || 'I pavarur')),
          h('div', { fontSize: '1.3em', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }, sides[c.side])))),
      ], { draft: race.some((c) => c.status === 'draft'), justify: 'flex-start' }),
    });
  }
  if (scandals.length) {
    const t = themes.ink;
    gov.push({
      id: 'skandalet', title: 'Skandalet', draft: scandals.some((s) => s.status === 'draft'),
      alt: `${scandals.length} ${scandals.length === 1 ? 'skandal i dokumentuar' : 'skandale të dokumentuara'} në ${city.name}: ${scandals.map((s) => s.title).join('; ')}.`,
      links: [{ label: 'Të gjitha, me burimet', href: `${cityHref(slug)}#skandalet` }],
      el: frame(t, place, 'Llogaridhënia', [
        h('div', { alignItems: 'flex-end', gap: '.4em' },
          big(16, t.accent, String(scandals.length)),
          h('div', { fontSize: '2.8em', fontWeight: 700, lineHeight: 1.15, paddingBottom: '.4em' }, scandals.length === 1 ? 'skandal i dokumentuar me burime' : 'skandale të dokumentuara me burime')),
        h('div', { flexDirection: 'column' }, scandals.slice(0, 4).map((s) => h('div', { flexDirection: 'column', gap: '.4em', padding: '1em 0', borderTop: `2px solid ${t.line}` },
          h('div', { fontSize: '1.3em', fontWeight: 700, color: t.accent, textTransform: 'uppercase', letterSpacing: '.06em' }, `${stageLabels[s.stage]} · ${s.date.slice(0, 4)}`),
          h('div', { fontSize: '1.9em', fontWeight: 600, lineHeight: 1.3 }, clip(s.title, 80))))),
      ], { draft: scandals.some((s) => s.status === 'draft'), justify: 'flex-start' }),
    });
    for (const [i, s] of scandals.slice(0, 3).entries()) {
      gov.push({
        id: `skandal-${i + 1}`, title: s.title, draft: s.status === 'draft',
        alt: `${s.title} (${stageLabels[s.stage]}, ${when(s.date)}). ${s.summary}`,
        links: s.sources.map((x) => ({ label: `${x.label} ↗`, href: x.url })),
        el: frame(t, place, 'Llogaridhënia', [
          h('div', { alignItems: 'center', gap: '1em' }, chip(t.accent, '#141414', stageLabels[s.stage], 1.5), h('div', { fontSize: '1.6em', color: t.muted }, when(s.date))),
          h('div', { fontFamily: display, fontSize: s.title.length > 60 ? '4em' : '4.8em', fontWeight: 700, lineHeight: 1.04, letterSpacing: '-0.03em' }, clip(s.title, 100)),
          s.amount && h('div', { fontSize: '2.4em', fontWeight: 700, color: t.accent }, s.amount),
          h('div', { fontSize: '1.9em', lineHeight: 1.5, color: t.muted }, clip(s.summary, 440)),
          h('div', { flexDirection: 'column', gap: '.4em' },
            h('div', { fontSize: '1.4em', fontWeight: 600 }, `Burimi: ${clip(s.sources[0].label, 70)}`),
            s.stage !== 'vendim' && h('div', { fontSize: '1.3em', color: t.muted }, 'Hetimi ose akuza nuk janë dënim.')),
        ], { draft: s.status === 'draft', justify: 'flex-start' }),
      });
    }
  }

  return [
    { id: 'pamje', title: 'Në një vështrim', intro: `${city.name} në tre karta: mbulimi i gjashtë shërbimeve, shtatë treguesit veç e veç dhe krahasimi me qarkun.`, cards: glance },
    { id: 'mungesat', title: 'Çfarë mungon', intro: 'Shërbimet që banorët nuk i arrijnë në këmbë, njësitë më larg tyre dhe problemet e dokumentuara në terren.', cards: missing },
    { id: 'qeverisja', title: 'Kush qeveris', intro: 'Kush e drejton bashkinë, kush kandidon dhe çfarë është dokumentuar, me burime.', cards: gov },
    { id: 'hartat', title: 'Hartat', intro: 'Mbulimi mesatar i gjashtë shërbimeve sipas njësive administrative, gati për t’u ruajtur dhe ndarë.', cards: maps },
  ].filter((r) => r.cards.length);
}

/** Every card of every city, for the PNG routes. */
export const allCards = () => allCities.flatMap((c) => cardsOf(c.slug).flatMap((r) => r.cards.map((card) => ({ city: c.slug, card }))));

