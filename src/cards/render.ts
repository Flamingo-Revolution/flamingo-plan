/**
 * Renders a card (src/cards/cards.ts) to a PNG at build time: satori lays it out and turns its text into paths, sharp
 * rasterises the SVG. Fonts come from @fontsource (satori reads woff, not woff2); images under public/ are inlined as PNG.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { CARD_H, CARD_W } from './cards.ts';
import { h, imagesOf, type El } from './h.ts';

const root = process.cwd();
const font = (pkg: string, file: string) => readFile(join(root, 'node_modules/@fontsource', pkg, 'files', file));

let fonts: Promise<Parameters<typeof satori>[1]['fonts']> | undefined;
const loadFonts = () => (fonts ??= Promise.all([
  ...([400, 600, 700] as const).map(async (weight) => ({ name: 'Inter', weight, style: 'normal' as const, data: await font('inter', `inter-latin-${weight}-normal.woff`) })),
  ...([500, 600, 700] as const).map(async (weight) => ({ name: 'Space Grotesk', weight, style: 'normal' as const, data: await font('space-grotesk', `space-grotesk-latin-${weight}-normal.woff`) })),
]));

const inlined = new Map<string, Promise<string>>();
const dataUrl = (src: string) => {
  // Rasterised once: the wordmark SVG is large, and drawing it inside every card is what made the build slow.
  if (!inlined.has(src)) inlined.set(src, sharp(join(root, 'public', src), { density: 300 }).resize({ height: 240 }).png().toBuffer().then((b) => `data:image/png;base64,${b.toString('base64')}`));
  return inlined.get(src)!;
};
/**
 * Inlines the images and drops `overflow`: satori draws it as a full-size mask, which made each card take seconds to
 * rasterise. The canvas is a fixed 1080 × 1350, so nothing spills anyway; the HTML version keeps the clipping.
 */
const prepare = (n: El | string, urls: Map<string, string>): El | string => {
  if (typeof n === 'string') return n;
  const { overflow: _, ...style } = n.props.style;
  return { ...n, props: { ...n.props, style, ...(n.props.src ? { src: urls.get(n.props.src) ?? n.props.src } : {}), children: n.props.children.map((c) => prepare(c, urls)) } };
};

export async function renderPng(el: El): Promise<Buffer> {
  const srcs = [...new Set(imagesOf(el).filter((s) => s.startsWith('/')))];
  const urls = new Map(await Promise.all(srcs.map(async (s) => [s, await dataUrl(s)] as const)));
  const tree = h('div', { width: CARD_W, height: CARD_H, fontSize: 20 }, prepare(el, urls));
  const svg = await satori(tree as never, { width: CARD_W, height: CARD_H, fonts: await loadFonts() });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
