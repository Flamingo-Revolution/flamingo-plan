/**
 * The materials, drawn in the browser: the editor on /fushata/materiale/ (MaterialEditor.astro) draws a material
 * for a bashki with its texts, from the designs in designs/, with satori. Previews are
 * SVG; downloads are rasterised on a canvas, PNG for screen formats and PDF (pdf.ts) for print. Loaded only when
 * the editor first draws, since satori and its fonts weigh about 1 MB.
 */
import satori from 'satori';
import QRCode from 'qrcode';
import { imagesOf, type El } from '../cards/h.ts';
import { colorMap, pagePx, recolor, recolorText, type CityFacts, type Format, type Options, type Scheme, type Texts } from './kit.ts';
import { assemblePdf } from './pdf.ts';
import { zip } from './zip.ts';
import { designs } from './designs/index.ts';
import { mapMissing, mapSvg } from './map.ts';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import grotesk500 from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff?url';
import grotesk600 from '@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff?url';
import grotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url';

/** Print resolution unless the format says otherwise; lowered for a page too big for the browser's canvas. */
const DPI = 300;
/** What every browser draws (Safari on a phone: about 16 million pixels); bigger is tried first, for the rollup. */
const SAFE_PIXELS = 16_000_000;
/** Whether the browser can make a canvas of w × h: a too-big one fails silently, with nothing drawn. */
function canvasFits(w: number, h: number) {
  try {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    if (!x) return false;
    x.fillRect(w - 1, h - 1, 1, 1);
    const ok = x.getImageData(w - 1, h - 1, 1, 1).data[3] !== 0;
    cv.width = cv.height = 0;
    return ok;
  } catch { return false; }
}

type Fonts = Parameters<typeof satori>[1]['fonts'];
let fonts: Promise<Fonts> | undefined;
const loadFonts = () => (fonts ??= Promise.all([
  ...([[400, inter400], [600, inter600], [700, inter700]] as const).map(async ([weight, url]) => ({ name: 'Inter', weight, style: 'normal' as const, data: await (await fetch(url)).arrayBuffer() })),
  ...([[500, grotesk500], [600, grotesk600], [700, grotesk700]] as const).map(async ([weight, url]) => ({ name: 'Space Grotesk', weight, style: 'normal' as const, data: await (await fetch(url)).arrayBuffer() })),
]));

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = fail;
  i.src = src;
});
/** An SVG from public/ as a PNG data URL, drawn at print resolution, in the colours of the scheme. */
async function rasterSvg(path: string, colors: Map<string, string>, height = 800): Promise<string> {
  const svg = recolorText(await (await fetch(`${import.meta.env.BASE_URL}${path.slice(1)}`)).text(), colors);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const i = await loadImage(url).finally(() => URL.revokeObjectURL(url));
  const canvas = document.createElement('canvas');
  canvas.height = height;
  canvas.width = Math.round((height * (i.naturalWidth || 3.226)) / (i.naturalHeight || 1));
  canvas.getContext('2d')!.drawImage(i, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
/** `map:<slug>:<w>x<h>` → the map as an SVG data URL, in the scheme's colours (vector inside the page). */
async function mapUrl(src: string, colors: Map<string, string>, failed: () => void) {
  const [, slug, size] = src.split(':');
  const [w, h] = size.split('x').map(Number);
  // Offline: a note in its place, and it is tried again next time.
  const svg = await mapSvg(slug, w, h).catch((e) => { console.error(e); failed(); return mapMissing(w, h); });
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(recolorText(svg, colors))))}`;
}
const images = new Map<string, Promise<string>>();
const dataUrl = (src: string, colors: Map<string, string>) => {
  const key = src.startsWith('qr:') ? src : `${src}|${[...colors.values()].join()}`;
  if (!images.has(key)) {
    const p = src.startsWith('qr:')
      ? QRCode.toDataURL(src.slice(3), { margin: 0, width: 1200, errorCorrectionLevel: 'M', color: { dark: '#141414ff', light: '#ffffffff' } })
      : src.startsWith('map:') ? mapUrl(src, colors, () => images.delete(key)) : rasterSvg(src, colors);
    images.set(key, p);
  }
  return images.get(key)!;
};
const prepare = (n: El | string, urls: Map<string, string>): El | string =>
  typeof n === 'string' ? n : { ...n, props: { ...n.props, ...(n.props.src ? { src: urls.get(n.props.src) ?? n.props.src } : {}), children: n.props.children.map((c) => prepare(c, urls)) } };

async function svgOf(format: Format, el: El, colors: Map<string, string>, editable = false): Promise<string> {
  const { w, h } = pagePx(format);
  const srcs = [...new Set(imagesOf(el).filter((s) => s.startsWith('/') || s.startsWith('qr:') || s.startsWith('map:')))];
  const urls = new Map(await Promise.all(srcs.map(async (s) => [s, await dataUrl(s, colors)] as const)));
  // Editable: words stay <text> in Inter and Space Grotesk instead of outlines, so a design program can change them.
  return satori(prepare(recolor(el, colors), urls) as never, { width: w, height: h, fonts: await loadFonts(), embedFont: !editable });
}

/** The pages of a material for these texts and options, and the colours to swap for the scheme. */
const pagesOf = (id: string, facts: CityFacts, texts: Texts, opts: Options, scheme: Scheme) => {
  const d = designs[id];
  if (!d) throw new Error(`No design ${id}`);
  return { format: d.format, pages: d.build(facts, opts.pergjegjesia ? texts : { ...texts, pergjegjesia: '' }, opts), colors: colorMap(scheme) };
};

/** One SVG per page, for the preview. */
export async function previewSvgs(id: string, facts: CityFacts, texts: Texts, opts: Options, scheme: Scheme): Promise<string[]> {
  const { format, pages, colors } = pagesOf(id, facts, texts, opts, scheme);
  return Promise.all(pages.map((el) => svgOf(format, el, colors)));
}

async function rasterise(format: Format, svg: string): Promise<Uint8Array> {
  const { w, h } = pagePx(format);
  let width = format.unit === 'px' ? w : Math.round(((format.w + (format.bleed ? 6 : 0)) / 25.4) * (format.dpi ?? DPI));
  let height = Math.round((width * h) / w);
  if (width * height > SAFE_PIXELS && !canvasFits(width, height)) { const k = Math.sqrt(SAFE_PIXELS / (width * height)); width = Math.floor(width * k); height = Math.floor(height * k); }
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const i = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(i, 0, 0, width, height);
    const type = format.jpeg ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('canvas'))), type, 0.92));
    canvas.width = canvas.height = 0;
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The file of a material for these texts: a PDF for print formats (with crop marks if chosen), a PNG for screen ones. */
export async function fileOf(id: string, name: string, facts: CityFacts, texts: Texts, opts: Options, scheme: Scheme): Promise<Blob> {
  const { format, pages, colors } = pagesOf(id, facts, texts, opts, scheme);
  const pngs: Uint8Array[] = [];
  for (const el of pages) pngs.push(await rasterise(format, await svgOf(format, el, colors)));
  if (format.unit === 'px') return new Blob([pngs[0] as BlobPart], { type: 'image/png' });
  return new Blob([(await assemblePdf(name, format, pngs, opts.prerje)) as BlobPart], { type: 'application/pdf' });
}

/**
 * The material as SVG to change in a design program (Figma, Inkscape, Illustrator, Canva): the texts are text, in the
 * fonts Inter and Space Grotesk (installed on the computer that opens it), the logo and QR code are images. Bleed
 * included, as in the PDF. One page → one .svg; several → a ZIP of pages.
 */
export async function editableOf(id: string, base: string, facts: CityFacts, texts: Texts, opts: Options, scheme: Scheme): Promise<{ blob: Blob; name: string }> {
  const { format, pages, colors } = pagesOf(id, facts, texts, opts, scheme);
  const svgs: string[] = [];
  for (const el of pages) svgs.push(await svgOf(format, el, colors, true));
  if (svgs.length === 1) return { blob: new Blob([svgs[0]], { type: 'image/svg+xml' }), name: `${base}.svg` };
  const enc = new TextEncoder();
  return { blob: zip(svgs.map((s, i) => ({ name: `${base}-faqja-${i + 1}.svg`, data: enc.encode(s) }))), name: `${base}-svg.zip` };
}

export { zip };
