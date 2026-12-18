/**
 * The materials, drawn in the browser: the editor on /fushata/materiale/ (MaterialEditor.astro) draws a material
 * for a bashki with its texts, from the designs in designs/, with satori. Previews are
 * SVG; downloads are rasterised on a canvas, PNG for screen formats and PDF (pdf.ts) for print. Loaded only when
 * the editor first draws, since satori and its fonts weigh about 1 MB.
 */
import satori from 'satori';
import QRCode from 'qrcode';
import { imagesOf, type El } from '../cards/h.ts';
import { pagePx, type CityFacts, type Format, type Options, type Texts } from './kit.ts';
import { assemblePdf } from './pdf.ts';
import { designs } from './designs/index.ts';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import grotesk500 from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff?url';
import grotesk600 from '@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff?url';
import grotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff?url';

/** Print resolution, lowered for a page too big for a phone's canvas (Safari: about 16 million pixels). */
const DPI = 300;
const MAX_PIXELS = 16_000_000;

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
/** An SVG from public/ as a PNG data URL, drawn at print resolution. */
async function rasterSvg(path: string, height = 800): Promise<string> {
  const i = await loadImage(`${import.meta.env.BASE_URL}${path.slice(1)}`);
  const canvas = document.createElement('canvas');
  canvas.height = height;
  canvas.width = Math.round((height * (i.naturalWidth || 3.226)) / (i.naturalHeight || 1));
  canvas.getContext('2d')!.drawImage(i, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
const images = new Map<string, Promise<string>>();
const dataUrl = (src: string) => {
  if (!images.has(src)) {
    images.set(src, src.startsWith('qr:')
      ? QRCode.toDataURL(src.slice(3), { margin: 0, width: 1200, errorCorrectionLevel: 'M', color: { dark: '#141414ff', light: '#ffffffff' } })
      : rasterSvg(src));
  }
  return images.get(src)!;
};
const prepare = (n: El | string, urls: Map<string, string>): El | string =>
  typeof n === 'string' ? n : { ...n, props: { ...n.props, ...(n.props.src ? { src: urls.get(n.props.src) ?? n.props.src } : {}), children: n.props.children.map((c) => prepare(c, urls)) } };

async function svgOf(format: Format, el: El): Promise<string> {
  const { w, h } = pagePx(format);
  const srcs = [...new Set(imagesOf(el).filter((s) => s.startsWith('/') || s.startsWith('qr:')))];
  const urls = new Map(await Promise.all(srcs.map(async (s) => [s, await dataUrl(s)] as const)));
  return satori(prepare(el, urls) as never, { width: w, height: h, fonts: await loadFonts() });
}

/** The pages of a material for these texts and options. */
const pagesOf = (id: string, facts: CityFacts, texts: Texts, opts: Options) => {
  const d = designs[id];
  if (!d) throw new Error(`No design ${id}`);
  return { format: d.format, pages: d.build(facts, texts, opts) };
};

/** One SVG per page, for the preview. */
export async function previewSvgs(id: string, facts: CityFacts, texts: Texts, opts: Options): Promise<string[]> {
  const { format, pages } = pagesOf(id, facts, texts, opts);
  return Promise.all(pages.map((el) => svgOf(format, el)));
}

async function rasterise(format: Format, svg: string): Promise<Uint8Array> {
  const { w, h } = pagePx(format);
  let width = format.unit === 'px' ? w : Math.round(((format.w + (format.bleed ? 6 : 0)) / 25.4) * DPI);
  let height = Math.round((width * h) / w);
  if (width * height > MAX_PIXELS) { const k = Math.sqrt(MAX_PIXELS / (width * height)); width = Math.floor(width * k); height = Math.floor(height * k); }
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const i = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(i, 0, 0, width, height);
    const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('canvas'))), 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The file of a material for these texts: a PDF for print formats (with crop marks if chosen), a PNG for screen ones. */
export async function fileOf(id: string, name: string, facts: CityFacts, texts: Texts, opts: Options): Promise<Blob> {
  const { format, pages } = pagesOf(id, facts, texts, opts);
  const pngs: Uint8Array[] = [];
  for (const el of pages) pngs.push(await rasterise(format, await svgOf(format, el)));
  if (format.unit === 'px') return new Blob([pngs[0] as BlobPart], { type: 'image/png' });
  return new Blob([(await assemblePdf(name, format, pngs, opts.prerje)) as BlobPart], { type: 'application/pdf' });
}

export { zip } from './zip.ts';
