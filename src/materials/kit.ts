/**
 * The building blocks every material shares: formats, the palette, the page frame, type, the logo, QR codes, and the
 * texts. A design (src/materials/designs/) uses only these, so all materials look alike. This file runs both at build
 * time and in the browser (the editor on /fushata/materiale/), so it must not import the site's data: the city's
 * facts are computed by src/materials/facts.ts and passed in.
 *
 * Units: a print format is laid out in px at MM px per millimetre, and drawn BLEED mm larger on every side when it has
 * bleed (the background runs to the edge, text stays inside the safe margin). A screen format is laid out in its own
 * px. Images are paths under public/ or `qr:<url>`, which the renderer turns into a QR code.
 */
import { h, img, type El } from '../cards/h.ts';

export { h, img, clip, type El } from '../cards/h.ts';

export const MM = 4;
export const BLEED = 3;

/** A size. `mm`: printed, delivered as PDF; `px`: for screens, delivered as PNG. */
export interface Format { label: string; w: number; h: number; unit: 'mm' | 'px'; bleed: boolean }
export const formats = {
  a3: { label: 'A3 · 297 × 420 mm', w: 297, h: 420, unit: 'mm', bleed: true },
  a4: { label: 'A4 · 210 × 297 mm', w: 210, h: 297, unit: 'mm', bleed: true },
  a5: { label: 'A5 · 148 × 210 mm', w: 148, h: 210, unit: 'mm', bleed: true },
  dl: { label: 'DL · 99 × 210 mm', w: 99, h: 210, unit: 'mm', bleed: true },
  /** A sheet to print at home and cut by hand: no bleed. */
  a4sheet: { label: 'Fletë A4 · 210 × 297 mm', w: 210, h: 297, unit: 'mm', bleed: false },
  post: { label: '1080 × 1350 px', w: 1080, h: 1350, unit: 'px', bleed: false },
  square: { label: '1080 × 1080 px', w: 1080, h: 1080, unit: 'px', bleed: false },
  story: { label: '1080 × 1920 px', w: 1080, h: 1920, unit: 'px', bleed: false },
  cover: { label: '1640 × 624 px', w: 1640, h: 624, unit: 'px', bleed: false },
} satisfies Record<string, Format>;

/** Page size in layout px, bleed included. */
export const pagePx = (f: Format) => f.unit === 'px'
  ? { w: f.w, h: f.h }
  : { w: (f.w + (f.bleed ? 2 * BLEED : 0)) * MM, h: (f.h + (f.bleed ? 2 * BLEED : 0)) * MM };
export const mm = (n: number) => n * MM;

export const c = { pink: '#ff69b8', strong: '#ef537d', ink: '#141414', paper: '#fbf9ee', white: '#ffffff', soft: '#ffe8f0', muted: '#56554f', plum: '#3d1a2b' };
export const display = 'Space Grotesk';

/** Logos for light grounds (the dark one is for ink grounds); the wordmark's aspect ratio is 604.62 × 187.41. */
export const logos = { light: '/images/plan-flamingo-wordmark-light.svg', dark: '/images/plan-flamingo-wordmark-dark.svg' };
export const logo = (src: string, height: number) => img(src, { width: height * 3.226, height });
export const qr = (url: string, size: number) => img(`qr:${url}`, { width: size, height: size });

/** Full URL of a page of the site, and the same without https:// for print. */
export const siteUrl = (path: string) => new URL(`${import.meta.env.BASE_URL}${path}`, import.meta.env.SITE ?? 'http://localhost:4321').href;
export const shortUrl = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** A page of the format: the background to the edge, content inside `safe` mm of the trim (px for screen formats). */
export function page(f: Format, bg: string, safe: number, style: Record<string, string | number>, ...kids: (El | false | null | undefined)[]): El {
  const { w, h: ht } = pagePx(f);
  const pad = f.unit === 'px' ? safe : mm((f.bleed ? BLEED : 0) + safe);
  return h('div', { width: w, height: ht, padding: pad, boxSizing: 'border-box', flexDirection: 'column', background: bg, color: c.ink, fontFamily: 'Inter', ...style }, ...kids);
}
export const big = (size: number, color: string, text: string, extra = {}) =>
  h('div', { fontFamily: display, fontWeight: 700, fontSize: size, lineHeight: 0.92, letterSpacing: '-0.04em', color, ...extra }, text);
export const eyebrow = (size: number, color: string, text: string) =>
  h('div', { fontSize: size, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color }, text);
/** A cut or tear line: a row (or column) of short dashes, since satori draws no dashed borders. */
export const dashes = (length: number, vertical = false, color = '#9a9a94', dash = 10, gap = 7) =>
  h('div', { flexDirection: vertical ? 'column' : 'row', gap, flexShrink: 0, overflow: 'hidden', ...(vertical ? { height: length, width: 2 } : { width: length, height: 2 }) },
    ...Array.from({ length: Math.ceil(length / (dash + gap)) }, () => h('div', { flexShrink: 0, background: color, ...(vertical ? { width: 2, height: dash } : { width: dash, height: 2 }) })));
/** The city's name at a size that fits: `sizes` for names up to 7, up to 10, and longer. */
export const nameSize = (name: string, sizes: [number, number, number]) => (name.length <= 7 ? sizes[0] : name.length <= 10 ? sizes[1] : sizes[2]);

/** What the data says about a city: computed at build time (facts.ts), passed to the designs and to the browser. */
export interface CityFacts {
  slug: string; name: string; index: number; rank: number; rankOf: number;
  /** The share of residential floor area beyond walking distance of a service, worst first, up to three. */
  lacks: { value: string; text: string }[];
  /** The city's own local points first, then the catalogue's top tier, up to three. */
  proposals: string[];
  /** The city's page, and its Raporto form, for QR codes. */
  url: string;
  reportUrl: string;
}

// Texts ------------------------------------------------------------------------------------------------------------
/**
 * The words on the materials, each a field the editor on /fushata/materiale/ shows for the materials that use it
 * (`fields` of a design). `rows`: a multi-line field, one item per line. Defaults come from `defaultTexts`; a change
 * to one field shows on every material that uses it.
 */
export const textFields = {
  emri: { label: 'Emri i bashkisë' },
  zgjedhjet: { label: 'Rreshti i sipërm' },
  slogani: { label: 'Slogani', rows: 2, hint: 'Një ose dy rreshta.' },
  mungesat: { label: 'Çfarë mungon', rows: 3, hint: 'Një për rresht: shifra, pastaj teksti.' },
  propozimet: { label: 'Çfarë propozojmë', rows: 3, hint: 'Një propozim për rresht.' },
  bashkohu: { label: 'Bëhu pjesë', rows: 3, hint: 'Një për rresht: fjala e parë del e theksuar.' },
  skano: { label: 'Thirrja pranë QR' },
  raporto: { label: 'Rreshti nën thirrjen' },
  pyetja: { label: 'Pyetja' },
  njoftimi: { label: 'Teksti i njoftimit', rows: 3 },
  shqyej: { label: 'Thirrja te shiritat' },
  distinktivi: { label: 'Slogani i distinktivit', rows: 3, hint: 'Deri në tre rreshta të shkurtër.' },
  voto: { label: 'Votoj për lagjen', rows: 3, hint: 'Deri në tre rreshta të shkurtër.' },
  thirrja: { label: 'Thirrja në fund' },
  takimi: { label: 'Titulli i takimit' },
  data: { label: 'Data', hint: 'Ndryshoje para se ta printosh.' },
  ora: { label: 'Ora' },
  vendi: { label: 'Vendi', rows: 2, hint: 'Rreshti i parë: vendi; i dyti: adresa.' },
  pershkrimi: { label: 'Për çfarë flasim', rows: 3 },
} satisfies Record<string, { label: string; rows?: number; hint?: string }>;
export type TextKey = keyof typeof textFields;
export type Texts = Record<TextKey, string>;

export const defaultTexts = (x: CityFacts): Texts => ({
  emri: x.name,
  zgjedhjet: 'Zgjedhjet vendore 2027',
  slogani: 'Të korruptuar,\njipni dorëheqjen.',
  mungesat: x.lacks.map((l) => `${l.value} ${l.text}`).join('\n'),
  propozimet: x.proposals.join('\n'),
  bashkohu: 'Raporto një problem të lagjes: kopsht, rrugë, ndriçim, park.\nVoto pikat e programit që i duhen më shumë bashkisë sate.\nNdaj me fqinjët, prindërit e shkollës, grupin e lagjes.',
  skano: 'Skano. Shiko çfarë i mungon lagjes tënde.',
  raporto: 'Dhe raporto atë që harta nuk e sheh.',
  pyetja: 'Çfarë i mungon lagjes sate?',
  njoftimi: 'Një kopsht që mungon, një rrugë pa ndriçim, një park i braktisur, një ide për lagjen. Na e trego: e lexon një njeri i ekipit të qytetit dhe hyn në planin e bashkisë.',
  shqyej: 'Shqyej një shirit dhe skano.',
  distinktivi: 'Të korruptuar,\njipni\ndorëheqjen',
  voto: 'Votoj\npër\nlagjen',
  thirrja: 'Shiko lagjen tënde',
  takimi: 'Takim i hapur për lagjen',
  data: 'E shtunë, 16 janar 2027',
  ora: '18:00',
  vendi: 'Vendi i takimit\nAdresa',
  pershkrimi: `Sill problemet e lagjes, idetë dhe fqinjët. Flasim për planin e bashkisë ${x.name} dhe për çfarë bëjmë bashkë deri në zgjedhje.`,
});

/** The non-empty lines of a multi-line field. */
export const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
/** "25% e sipërfaqes…" → { value: '25%', text: 'e sipërfaqes…' }: the first word is the figure. */
export const lacksOf = (t: Texts) => lines(t.mungesat).slice(0, 4).map((l) => {
  const i = l.indexOf(' ');
  return i > 0 ? { value: l.slice(0, i), text: l.slice(i + 1) } : { value: l, text: '' };
});
/** "Raporto një problem…" → ['Raporto', 'një problem…']. */
export const leadWord = (l: string): [string, string] => { const i = l.indexOf(' '); return i > 0 ? [l.slice(0, i), l.slice(i + 1)] : [l, '']; };

// Options ----------------------------------------------------------------------------------------------------------
/**
 * Choices beside the texts, kept per bashki like them: the colour theme and where the QR code leads, for the designs
 * that list them in `options`; crop marks for every print format with bleed (added to the PDF by pdf.ts, not drawn).
 */
export type ThemeKey = 'roze' | 'boje' | 'leter';
export interface Theme { label: string; bg: string; name: string; slogan: string; text: string; accent: string }
export const themes: Record<ThemeKey, Theme> = {
  roze: { label: 'Rozë', bg: c.pink, name: c.ink, slogan: c.white, text: c.ink, accent: c.strong },
  boje: { label: 'Bojë', bg: c.ink, name: c.pink, slogan: c.white, text: c.paper, accent: c.strong },
  leter: { label: 'Letër', bg: c.paper, name: c.ink, slogan: c.strong, text: c.ink, accent: c.strong },
};
export type QrKey = 'faqja' | 'raporto' | 'vullnetaret' | 'tjeter';
export const qrTargets: Record<QrKey, string> = {
  faqja: 'Faqja e bashkisë', raporto: 'Raporto një problem', vullnetaret: 'Bëhu vullnetar', tjeter: 'Lidhje tjetër (p.sh. grupi në Facebook)',
};
export interface Options { tema: ThemeKey; qr: QrKey; qrUrl: string; prerje: boolean }
export type OptionKey = 'tema' | 'qr';
export const defaultOptions: Options = { tema: 'roze', qr: 'faqja', qrUrl: '', prerje: false };
/** "facebook.com/groups/x" → "https://facebook.com/groups/x"; anything that is not a web address → undefined. */
export const webUrl = (s: string) => {
  const v = s.trim();
  if (!v) return undefined;
  try { const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); return u.hostname.includes('.') ? u.href : undefined; } catch { return undefined; }
};
/** Where the QR code of a design leads, for these options; the city's page when a custom link is missing or wrong. */
export const qrUrlOf = (x: CityFacts, o: Options) =>
  o.qr === 'raporto' ? x.reportUrl : o.qr === 'vullnetaret' ? siteUrl('fushata/vullnetaret/') : o.qr === 'tjeter' ? webUrl(o.qrUrl) ?? x.url : x.url;

/**
 * A material drawn from the city's facts, the texts and the options: its format, the text fields and options it uses,
 * and its pages.
 */
export interface Design { format: Format; fields: TextKey[]; options?: OptionKey[]; build: (x: CityFacts, t: Texts, o: Options) => El[] }
/** A text material: the fields it reads, and the text itself (which the editor lets people change directly). */
export interface TextDesign { fields: TextKey[]; text: (x: CityFacts, t: Texts) => string }
