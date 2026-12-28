/**
 * The building blocks every material shares: formats, the palette, the page frame, type, the logo, QR codes, and the
 * texts. A design (src/materials/designs/) uses only these, so all materials look alike. This file runs both at build
 * time and in the browser (the editor on /fushata/materiale/), so it must not import the site's data: the city's
 * facts are computed by src/materials/facts.ts and passed in.
 *
 * Units: a print format is laid out in px at MM px per millimetre, and drawn BLEED mm larger on every side when it has
 * bleed (the background runs to the edge, text stays inside the safe margin). A screen format is laid out in its own
 * px. Images are paths under public/, `qr:<url>`, which the renderer turns into a QR code, or `map:<slug>:<w>x<h>`, the
 * bashki's map of missing services (map.ts), drawn as vector at that size.
 */
import { h, img, type El } from '../cards/h.ts';
import { contactEmail } from '../contact.ts';

export { h, img, clip, type El } from '../cards/h.ts';

export const MM = 4;
export const BLEED = 3;

/**
 * A size. `mm`: printed, delivered as PDF; `px`: for screens, delivered as PNG. `dpi`: print resolution when not 300
 * (large formats); `jpeg`: pages go into the PDF as JPEG, for pages too big to pass through as PNG.
 */
export interface Format { label: string; w: number; h: number; unit: 'mm' | 'px'; bleed: boolean; dpi?: number; jpeg?: boolean }
export const formats = {
  a3: { label: 'A3 · 297 × 420 mm', w: 297, h: 420, unit: 'mm', bleed: true },
  a4: { label: 'A4 · 210 × 297 mm', w: 210, h: 297, unit: 'mm', bleed: true },
  a5: { label: 'A5 · 148 × 210 mm', w: 148, h: 210, unit: 'mm', bleed: true },
  dl: { label: 'DL · 99 × 210 mm', w: 99, h: 210, unit: 'mm', bleed: true },
  /** A roll-up banner; seen from a few metres, so 150 dpi. */
  rollup: { label: 'Rollup · 850 × 2000 mm', w: 850, h: 2000, unit: 'mm', bleed: true, dpi: 150, jpeg: true },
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
export const logo = (src: string, height: number) => img(src, { width: height * 3.226, height, flexShrink: 0 });
/** Never squeezed by the text beside it: a QR code that is not square may not scan. */
export const qr = (url: string, size: number) => img(`qr:${url}`, { width: size, height: size, flexShrink: 0 });
/** The bashki's map of missing services, fitted to w × h layout px. */
export const map = (slug: string, w: number, h: number) => img(`map:${slug}:${Math.round(w)}x${Math.round(h)}`, { width: Math.round(w), height: Math.round(h) });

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

/** `with`: the titles of those that share its place in the programme (`grupi` in politikat.csv). */
export interface PrintedPolicy { title: string; body: string; with?: string[] }
/** What the materials say under the title: what it does, and the name of the one that shares its place. */
export const printedBody = (p: PrintedPolicy) => (p.with ? `${p.body} ${p.with.join('. ')}.` : p.body);
/** What the data says about a city: computed at build time (facts.ts), passed to the designs and to the browser. */
export interface CityFacts {
  slug: string; name: string;
  /** Up to three problems in figures: first what two sources confirm, last what rests on the map alone. */
  lacks: { value: string; text: string }[];
  /** The policy that answers each problem, in the same order. */
  proposals: string[];
  /** Up to ten policies of the city's programme, those of the problems first. */
  policies: PrintedPolicy[];
  /** Where the figures come from. */
  sources: string[];
  /** The city's page, and its Raporto form, for QR codes. */
  url: string;
  reportUrl: string;
}

// Texts ------------------------------------------------------------------------------------------------------------
/**
 * The words on the materials, each a field the editor on /fushata/materiale/ shows for the materials that use it
 * (`fields` of a design). `rows`: a multi-line field, one item per line. Defaults come from `defaultTexts`; a change
 * to one field shows on every material that uses it. `lines`: the most lines the materials show (a design can say
 * otherwise in its own `lines`); the editor warns when more are written.
 */
export interface TextField { label: string; rows?: number; lines?: number; hint?: string }
export const textFields = {
  emri: { label: 'Emri i bashkisë' },
  zgjedhjet: { label: 'Rreshti i sipërm' },
  slogani: { label: 'Slogani', rows: 2, lines: 2, hint: 'Një ose dy rreshta.' },
  mungesat: { label: 'Problemet', rows: 3, lines: 3, hint: 'Një për rresht: shifra, pastaj teksti; ose vetëm një fjali, kur nuk ka shifër.' },
  propozimet: { label: 'Politikat që u përgjigjen', rows: 3, lines: 3, hint: 'Një për rresht, në të njëjtën radhë: rreshti i parë i përgjigjet problemit të parë.' },
  programi: { label: 'Titulli i programit' },
  politikat: { label: 'Politikat e programit', rows: 10, lines: 10, hint: 'Një për rresht: titulli, pastaj | dhe një shpjegim i shkurtër.' },
  burimet: { label: 'Burimet e shifrave', rows: 2, hint: 'Ndryshoje bashkë me shifrat.' },
  bashkohu: { label: 'Bëhu pjesë', rows: 3, lines: 4, hint: 'Një për rresht: fjala e parë del e theksuar.' },
  skano: { label: 'Thirrja pranë QR' },
  raporto: { label: 'Rreshti nën thirrjen' },
  pyetja: { label: 'Pyetja' },
  anketa: { label: 'Titulli i pyetësorit' },
  njoftimi: { label: 'Teksti i njoftimit', rows: 3 },
  shqyej: { label: 'Thirrja te shiritat' },
  distinktivi: { label: 'Slogani i distinktivit', rows: 3, lines: 3, hint: 'Deri në tre rreshta të shkurtër.' },
  voto: { label: 'Votoj për lagjen', rows: 3, lines: 3, hint: 'Deri në tre rreshta të shkurtër.' },
  thirrja: { label: 'Thirrja në fund' },
  takimi: { label: 'Titulli i takimit' },
  data: { label: 'Data', hint: 'Ndryshoje para se ta printosh.' },
  ora: { label: 'Ora' },
  vendi: { label: 'Vendi', rows: 2, hint: 'Rreshti i parë: vendi; i dyti: adresa.' },
  pershkrimi: { label: 'Për çfarë flasim', rows: 3 },
  harta: { label: 'Titulli i hartës', rows: 2, lines: 2 },
  regjistrimi: { label: 'Titulli i fletës së regjistrimit' },
  pergjegjesia: { label: 'Përgjegjësia ligjore', rows: 2, hint: 'E detyrueshme për materialet e fushatës (Kodi Zgjedhor, neni 79). Zëvendëso kllapat me emrin e subjektit zgjedhor; hiqe vetëm kur materiali nuk është për fushatë.' },
  pelqimi: { label: 'Pëlqimi për të dhënat', rows: 3, hint: 'Del në fund të fletës së regjistrimit. Kontrolloje me ekipin para se ta printosh.' },
} satisfies Record<string, TextField>;
export type TextKey = keyof typeof textFields;
export type Texts = Record<TextKey, string>;

export const defaultTexts = (x: CityFacts): Texts => ({
  emri: x.name,
  zgjedhjet: 'Zgjedhjet vendore 2027',
  slogani: 'Pushtet publik.\nPërgjegjësi politike.',
  mungesat: x.lacks.map((l) => `${l.value} ${l.text}`).join('\n'),
  propozimet: x.proposals.join('\n'),
  programi: 'Politikat tona për bashkinë',
  politikat: x.policies.map((p) => `${p.title} | ${printedBody(p)}`).join('\n'),
  burimet: x.sources.join('; '),
  bashkohu: 'Raporto një problem të lagjes: kopsht, rrugë, ndriçim, ujë.\nLexo politikat për bashkinë tënde dhe na thuaj çfarë mungon.\nNdaj me fqinjët, prindërit e shkollës, grupin e lagjes.',
  skano: 'Skano. Lexo programin për bashkinë tënde.',
  raporto: 'Dhe raporto atë që shifrat nuk e tregojnë.',
  pyetja: 'Çfarë i mungon lagjes sate?',
  anketa: 'Çfarë duhet bërë e para?',
  njoftimi: 'Një kopsht që mungon, një rrugë pa ndriçim, një park i braktisur, një ide për lagjen. Na e trego: e lexon një njeri i ekipit të qytetit dhe hyn në planin e bashkisë.',
  shqyej: 'Shqyej një shirit dhe skano.',
  distinktivi: 'Pushtet publik.\nPërgjegjësi\npolitike.',
  voto: 'Votoj\npër\nlagjen',
  thirrja: 'Lexo programin e plotë',
  takimi: 'Takim i hapur për lagjen',
  data: 'E shtunë, 16 janar 2027',
  ora: '18:00',
  vendi: 'Vendi i takimit\nAdresa',
  pershkrimi: `Sill problemet e lagjes, idetë dhe fqinjët. Flasim për planin e bashkisë ${x.name} dhe për çfarë bëjmë bashkë deri në zgjedhje.`,
  harta: 'Ku nuk arrijnë\nshërbimet',
  regjistrimi: 'Bëhu pjesë e ekipit',
  pergjegjesia: 'Prodhuar nën përgjegjësinë ligjore të [emri i subjektit zgjedhor]',
  pelqimi: `Duke shënuar kutinë, pranon që ekipi vullnetar i Plani27 në ${x.name} të të kontaktojë për fushatën. Të dhënat nuk u jepen të tjerëve dhe fshihen pas zgjedhjeve vendore të 2027. Për t’i fshirë më herët: ${contactEmail}.`,
});

/** The non-empty lines of a multi-line field. */
export const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
/** Whether the legal imprint is on and still has its [placeholder], so it is not ready to print. */
export const imprintOpen = (t: Texts, o: Options) => o.pergjegjesia && /\[[^\]]*\]/.test(t.pergjegjesia);
/** The legal imprint "Prodhuar nën përgjegjësinë ligjore të …" (Electoral Code, art. 79), small; nothing when the field is empty. */
export const imprint = (t: Texts, size: number, color: string, style: Record<string, string | number> = {}) => {
  const text = lines(t.pergjegjesia).join(' ');
  return text ? h('div', { fontSize: size, fontWeight: 600, lineHeight: 1.2, color, ...style }, text) : null;
};
/** The same in the bottom margin of a page: `side` and `bottom` in layout px from the page's edges. */
export const imprintBelow = (t: Texts, size: number, color: string, side: number, bottom: number) =>
  imprint(t, size, color, { position: 'absolute', left: side, right: side, bottom, justifyContent: 'center', textAlign: 'center' });
/** "25% e sipërfaqes…" → { value: '25%', text: 'e sipërfaqes…' }: the first word is the figure; without a digit in it, the line is a statement: { value: '', text }. */
export const lacksOf = (t: Texts) => lines(t.mungesat).slice(0, 4).map((l) => {
  const i = l.indexOf(' ');
  if (!/\d/.test(i > 0 ? l.slice(0, i) : l)) return { value: '', text: l };
  return i > 0 ? { value: l.slice(0, i), text: l.slice(i + 1) } : { value: l, text: '' };
});
/** A problem as a sentence. */
export const lackLine = (p: { value: string; text: string }) => [p.value, p.text].filter(Boolean).join(' ');
/** Each problem with the policy that answers it: line by line, up to three. Either side may be missing. */
export const pairsOf = (t: Texts) => {
  const lacks = lacksOf(t), policies = lines(t.propozimet);
  return Array.from({ length: Math.min(3, Math.max(lacks.length, policies.length)) }, (_, i) => ({ value: '', text: '', ...lacks[i], policy: policies[i] ?? '' }));
};
/** "Titulli | shpjegimi" → { title, body }. */
export const policiesOf = (t: Texts) => lines(t.politikat).slice(0, 10).map((l) => {
  const i = l.indexOf('|');
  return i < 0 ? { title: l, body: '' } : { title: l.slice(0, i).trim(), body: l.slice(i + 1).trim() };
});
/** Stands where the figure goes when a problem has none: an exclamation mark in a square, `size` px, in the accent colour. */
export const noFigure = (size: number, color: string = c.strong) => h('div', { width: size, height: size, flexShrink: 0, alignItems: 'center', justifyContent: 'center', background: color, color: c.white, fontFamily: display, fontSize: Math.round(size * 0.72), fontWeight: 700, lineHeight: 1 }, '!');
/**
 * The problems with their policies, the block most materials share: the figure (or an icon in its place) and what it says, and our policy on a
 * tinted strip below. `figure` and `text`: font sizes in layout px; `stacked`: the figure above its text, for narrow pages.
 */
export const pairList = (pairs: ReturnType<typeof pairsOf>, { figure, text, gap, accent = c.strong, stacked = false }: { figure: number; text: number; gap: number; accent?: string; stacked?: boolean }) =>
  pairs.map((p) => h('div', { flexDirection: 'column', gap: Math.round(text * 0.4) },
    (p.value || p.text) && h('div', { flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'flex-start' : 'center', gap: stacked ? Math.round(text * 0.2) : gap },
      p.value ? big(figure, accent, p.value, { flexShrink: 0, ...(stacked ? {} : { width: Math.round(figure * 2.45) }) })
        : h('div', { flexShrink: 0, ...(stacked ? {} : { width: Math.round(figure * 2.45) }) }, noFigure(Math.round(figure * 0.8), accent)),
      p.text && h('div', { fontSize: text, fontWeight: 600, lineHeight: 1.25, flexShrink: 1 }, p.text)),
    p.policy && h('div', { background: c.soft, borderLeft: `${Math.max(3, Math.round(text / 5))}px solid ${accent}`, padding: `${Math.round(text * 0.35)}px ${Math.round(text * 0.6)}px`, fontFamily: display, fontSize: Math.round(text * 1.05), fontWeight: 700, lineHeight: 1.2 }, p.policy)));
/** "Problemi / Politika jonë": what the two parts of a pair are, once above the list. */
export const pairKey = (size: number, color: string = c.muted, accent: string = c.strong) => h('div', { gap: Math.round(size * 1.6) },
  h('div', { fontSize: size, fontWeight: 700, color }, 'Problemi sot'),
  h('div', { alignItems: 'center', gap: Math.round(size * 0.5), fontSize: size, fontWeight: 700, color },
    h('div', { width: size, height: size, background: c.soft, borderLeft: `${Math.max(3, Math.round(size / 4))}px solid ${accent}` }), 'Politika jonë'));
/** Where the figures come from, small; nothing when the field is empty. */
export const sourceLine = (t: Texts, size: number, color: string = c.muted) => {
  const text = lines(t.burimet).join(' ');
  return text ? h('div', { fontSize: size, fontWeight: 500, lineHeight: 1.25, color }, `Burimet: ${text}`) : null;
};
/** "Raporto një problem…" → ['Raporto', 'një problem…']. */
export const leadWord = (l: string): [string, string] => { const i = l.indexOf(' '); return i > 0 ? [l.slice(0, i), l.slice(i + 1)] : [l, '']; };

// Options ----------------------------------------------------------------------------------------------------------
/**
 * Settings, one for the whole editor (every material, every bashki, the ZIP): the layout and where the QR code leads, for the designs
 * that list them in `options`; crop marks for every print format with bleed (added to the PDF by pdf.ts, not drawn).
 */
export type ThemeKey = 'roze' | 'boje' | 'leter';
export interface Theme { label: string; bg: string; name: string; slogan: string; text: string; accent: string }
export const themes: Record<ThemeKey, Theme> = {
  roze: { label: 'Rozë', bg: c.pink, name: c.ink, slogan: c.white, text: c.ink, accent: c.strong },
  boje: { label: 'Bojë', bg: c.ink, name: c.pink, slogan: c.white, text: c.paper, accent: c.strong },
  leter: { label: 'Letër', bg: c.paper, name: c.ink, slogan: c.strong, text: c.ink, accent: c.strong },
};
/**
 * The colour scheme: the four brand colours the designs are drawn in, swapped after drawing (recolor), so a group or
 * a party reusing the kit gets every material in its own colours without a design knowing. `kryesore` replaces the
 * pink, `theksi` the strong pink, `boja` the ink, `letra` the paper; the soft pink and the plum follow the main colour.
 * Neutral greys, white and the QR code stay as they are. The scheme is one for the whole editor, not per bashki.
 * The party presets are approximations of their public colours: check them against the party's own identity.
 */
export interface Scheme { kryesore: string; theksi: string; boja: string; letra: string }
export type SchemeKey = 'flamingo' | 'bashke' | 'mundesia' | 'behet' | 'lzhk' | 'imja';
export const schemeRoles: Record<keyof Scheme, string> = { kryesore: 'Kryesore', theksi: 'Theksi', boja: 'E errët', letra: 'E çelët' };
export const schemes: Record<Exclude<SchemeKey, 'imja'>, Scheme & { label: string }> = {
  flamingo: { label: 'Flamingo', kryesore: c.pink, theksi: c.strong, boja: c.ink, letra: c.paper },
  bashke: { label: 'Lëvizja Bashkë', kryesore: '#e30613', theksi: '#a3000f', boja: '#141414', letra: '#faf6f2' },
  mundesia: { label: 'Partia Mundësia', kryesore: '#f58220', theksi: '#1d4f91', boja: '#13213c', letra: '#f6f8fb' },
  behet: { label: 'Shqipëria Bëhet', kryesore: '#f7931e', theksi: '#d9531e', boja: '#111111', letra: '#fbf7ef' },
  lzhk: { label: 'Lëvizja për Zhvillim Kombëtar', kryesore: '#3a86d4', theksi: '#0b3d91', boja: '#0d1b2a', letra: '#f4f7fb' },
};
/** The palettes in alphabetical order, for the editor ("Ngjyrat e mia" comes after them). */
export const schemeList = Object.entries(schemes).sort(([, a], [, b]) => a.label.localeCompare(b.label, 'sq')) as [Exclude<SchemeKey, 'imja'>, Scheme & { label: string }][];
export interface SchemeChoice { key: SchemeKey; own: Scheme }
export const defaultScheme: SchemeChoice = { key: 'flamingo', own: { kryesore: c.pink, theksi: c.strong, boja: c.ink, letra: c.paper } };
/** The four colours alone, in their order (a preset carries its label too). */
export const pickScheme = ({ kryesore, theksi, boja, letra }: Scheme): Scheme => ({ kryesore, theksi, boja, letra });
export const schemeOf = (s: SchemeChoice): Scheme => pickScheme(s.key === 'imja' ? s.own : schemes[s.key]);
const hex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/** The Flamingo colours (and the wordmark's pink) → those of the scheme, lower case; empty for the Flamingo scheme. */
export function colorMap(s: Scheme): Map<string, string> {
  const ok = (v: string, d: string) => (hex(v) ? v.toLowerCase() : d);
  const k = ok(s.kryesore, c.pink), t = ok(s.theksi, c.strong), b = ok(s.boja, c.ink), l = ok(s.letra, c.paper);
  const m = new Map([[c.pink, k], ['#ff72bd', k], [c.strong, t], [c.ink, b], [c.paper, l], [c.soft, mix(k, '#ffffff', 0.85)], [c.plum, mix(k, b, 0.75)], ['#ff9fc9', mix(k, '#ffffff', 0.4)]]);
  for (const [from, to] of m) if (from === to) m.delete(from);
  return m;
}
const HEX = /#[0-9a-f]{6}\b/gi;
export const recolorText = (s: string, m: Map<string, string>) => (m.size ? s.replace(HEX, (x) => m.get(x.toLowerCase()) ?? x) : s);
/** The tree with every colour of the map replaced, in styles (backgrounds, text, borders, shadows). */
export function recolor(n: El, m: Map<string, string>): El {
  if (!m.size) return n;
  const style = Object.fromEntries(Object.entries(n.props.style).map(([k, v]) => [k, typeof v === 'string' ? recolorText(v, m) : v]));
  return { ...n, props: { ...n.props, style, children: n.props.children.map((ch) => (typeof ch === 'string' ? ch : recolor(ch, m))) } };
}

export type QrKey ='faqja' | 'raporto' | 'vullnetaret' | 'tjeter';
export const qrTargets: Record<QrKey, string> = {
  faqja: 'Faqja e bashkisë', raporto: 'Raporto një problem', vullnetaret: 'Bëhu vullnetar', tjeter: 'Lidhje tjetër (p.sh. grupi në Facebook)',
};
/**
 * `shenim`: the personal note "Mbështetur nga …" of whoever hands the material out, on the designs that list it; off by default.
 * `pergjegjesia`: the legal imprint (`imprint`), off by default; when off, the designs get its text empty (client.ts).
 * `logo`: the group's own logo, optional, as a PNG data URL (empty: none), and `logoRatio` its width over its height; drawn by `brand`.
 */
export interface Options { tema: ThemeKey; qr: QrKey; qrUrl: string; prerje: boolean; shenim: boolean; pergjegjesia: boolean; logo: string; logoRatio: number }
export type OptionKey = 'tema' | 'qr' | 'shenim' | 'logo';
export const defaultOptions: Options = { tema: 'roze', qr: 'faqja', qrUrl: '', prerje: false, shenim: false, pergjegjesia: false, logo: '', logoRatio: 1 };
/** What the editor makes of an uploaded logo, and all it accepts from a package. */
export const isLogo = (s: unknown): s is string => typeof s === 'string' && s.length < 1_500_000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(s);
/**
 * The Flamingo logo and, when the group added one, its own beside it (`column`: under it). `boxed`: the own logo on a
 * white ground, for places that are not white already.
 */
export const brand = (o: Options, height: number, { src = logos.light, column = false, boxed = false } = {}): El => {
  const main = logo(src, height);
  if (!o.logo) return main;
  // About as tall as the wordmark (a square one a little taller), and never wider than it.
  const high = Math.min(height * 1.3, (height * 3) / o.logoRatio);
  const own = img(o.logo, { width: Math.round(high * o.logoRatio), height: Math.round(high), flexShrink: 0 });
  return h('div', { flexDirection: column ? 'column' : 'row', alignItems: 'center', gap: Math.round(height * 0.35), flexShrink: 0 },
    main, boxed ? h('div', { padding: Math.round(height * 0.12), background: c.white }, own) : own);
};
/**
 * The personal note, two lines: "Mbështetur nga" and an empty underline that whoever hands the material out signs by
 * pen or pencil (nothing printed on it). Nothing when the note is off. `size`: the label's font size.
 */
export const supporter = (o: Options, size: number, color: string = c.ink) => {
  if (!o.shenim) return null;
  return h('div', { flexDirection: 'column', gap: Math.round(size * 0.3), flexShrink: 0 },
    h('div', { fontSize: size, fontWeight: 600, color }, 'Mbështetur nga'),
    h('div', { width: Math.round(size * 18), height: Math.round(size * 2.4), borderBottom: `2px solid ${color}` }));
};
/** "facebook.com/groups/x" → "https://facebook.com/groups/x"; anything that is not a web address → undefined. */
export const webUrl = (s: string) => {
  const v = s.trim();
  if (!v) return undefined;
  try { const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); return u.hostname.includes('.') ? u.href : undefined; } catch { return undefined; }
};
/** Where the QR code of a design leads, for these options; the city's page when a custom link is missing or wrong. */
export const qrUrlOf = (x: CityFacts, o: Options) =>
  o.qr === 'raporto' ? x.reportUrl : o.qr === 'vullnetaret' ? siteUrl('raporto/#bashkohu') : o.qr === 'tjeter' ? webUrl(o.qrUrl) ?? x.url : x.url;

/**
 * A material drawn from the city's facts, the texts and the options: its format, the text fields and options it uses,
 * and its pages.
 */
export interface Design {
  format: Format; fields: TextKey[]; options?: OptionKey[];
  /** The most lines this design shows of a field, where it differs from the field's `lines`; false: not checked (it shows a part on purpose). */
  lines?: Partial<Record<TextKey, number | false>>;
  build: (x: CityFacts, t: Texts, o: Options) => El[];
}
/** A text material: the fields it reads, and the text itself (which the editor lets people change directly). */
export interface TextDesign { fields: TextKey[]; text: (x: CityFacts, t: Texts) => string }
