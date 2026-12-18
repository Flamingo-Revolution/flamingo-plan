/** Badges: an A4 sheet of eight 70 mm cut circles for a 58 mm badge machine, four designs twice. */
import { big, c, formats, h, lines, logo, logos, mm, nameSize, page, type Design, type El } from '../kit.ts';

const D = mm(70);
const ring = (bg: string, ...kids: (El | string)[]) =>
  h('div', { width: D + 4, height: D + 4, borderRadius: 999, border: '2px solid #9a9a94', alignItems: 'center', justifyContent: 'center' },
    h('div', { width: D, height: D, borderRadius: 999, background: bg, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }, ...kids));
/** Up to three lines; smaller when one is long, so it stays on the 58 mm face that shows in front. */
const stack = (text: string, colors: string[], size: number) => {
  const ls = lines(text).slice(0, 3);
  const longest = Math.max(0, ...ls.map((l) => l.length));
  const fit = longest > 11 ? Math.min(size, Math.floor((size * 11) / longest)) : size;
  return ls.map((l, i) => big(fit, colors[i % colors.length], l, { lineHeight: 1 }));
};

export const badgesA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'distinktivi', 'voto'],
  build: (_x, t) => {
    const designs = [
      ring(c.pink, big(nameSize(t.emri, [62, 46, 36]), c.ink, t.emri), big(48, c.white, '2027')),
      ring(c.ink, ...stack(t.distinktivi, [c.pink, c.white], 36)),
      ring(c.paper, logo(logos.light, 46), big(30, c.ink, 'Plani27', { marginTop: 8 })),
      ring(c.strong, ...stack(t.voto, [c.white, c.white, c.ink], 34)),
    ];
    const rows = designs.map((d) => h('div', { justifyContent: 'space-evenly', width: '100%' }, d, d));
    return [page(formats.a4sheet, c.white, 0, { justifyContent: 'center', alignItems: 'center', gap: mm(1.5) }, ...rows)];
  },
};
