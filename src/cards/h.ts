/**
 * A tiny element tree for the share cards. The same tree is rendered two ways: to HTML for the gallery on the page
 * (toHtml) and to a PNG at build time by satori (src/cards/render.ts). So it only uses what satori understands:
 * flexbox, inline styles, text and <img>. Every div is a flex container, as satori requires.
 *
 * Sizes are in em: the card is 54 × 67.5 em, i.e. 1080 × 1350 px (Instagram's 4:5 portrait) at 20 px, and scales
 * with the font size of whatever holds it.
 */
export type Style = Record<string, string | number>;
export interface El { type: string; props: { style: Style; src?: string; children: (El | string)[] } }
type Kid = El | string | number | null | undefined | false | Kid[];

export function h(type: string, style: Style = {}, ...kids: Kid[]): El {
  const children = (kids.flat(Infinity as 1) as Kid[])
    .filter((k): k is El | string | number => k !== null && k !== undefined && k !== false && k !== '')
    .map((k) => (typeof k === 'number' ? String(k) : k));
  return { type, props: { style: type === 'div' ? { display: 'flex', ...style } : style, children } };
}

/** An image; `src` is a path under public/ (the renderer inlines it) or a data: URL. */
export const img = (src: string, style: Style): El => ({ type: 'img', props: { src, style, children: [] } });

const unitless = new Set(['lineHeight', 'fontWeight', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'flex']);
const css = (s: Style) =>
  Object.entries(s).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${typeof v === 'number' && !unitless.has(k) ? `${v}px` : v}`).join(';');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function toHtml(n: El | string): string {
  if (typeof n === 'string') return esc(n);
  const style = Object.keys(n.props.style).length ? ` style="${esc(css(n.props.style))}"` : '';
  if (n.type === 'img') {
    const src = n.props.src ?? '';
    const url = src.startsWith('/') ? `${import.meta.env.BASE_URL}${src.slice(1)}` : src;
    return `<img src="${esc(url)}" alt=""${style}>`;
  }
  return `<${n.type}${style}>${n.props.children.map(toHtml).join('')}</${n.type}>`;
}

/** Every <img> src in the tree, for the renderer to inline. */
export const imagesOf = (n: El | string): string[] =>
  typeof n === 'string' ? [] : [...(n.props.src ? [n.props.src] : []), ...n.props.children.flatMap(imagesOf)];

/** Cut text to about `n` characters at a word boundary. */
export const clip = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, t.lastIndexOf(' ', n)).replace(/[,;:.]$/, '')}…`);
