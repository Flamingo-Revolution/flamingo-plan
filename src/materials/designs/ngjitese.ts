/**
 * Stickers: an A4 sheet of six 90 × 90 mm squares, three designs twice, cut by hand along the grey line. The colour
 * runs to the line and the content stays 7 mm inside it, so an uneven cut does not touch it. Two carry a QR code.
 */
import { big, brand, imprintBelow, c, display, formats, h, lines, mm, nameSize, page, qr, shortUrl, type Design, type El } from '../kit.ts';

const S = mm(90);
const square = (bg: string, ...kids: (El | string | false | null)[]) =>
  h('div', { width: S + 4, height: S + 4, border: '2px solid #9a9a94', flexShrink: 0 },
    h('div', { width: S, height: S, background: bg, padding: mm(7), boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', position: 'relative' }, ...kids));

export const stickersA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'slogani', 'pyetja', 'voto', 'pergjegjesia'],
  options: ['logo'],
  build: (x, t, o) => {
    const legal = (color: string) => imprintBelow(t, 8, color, mm(4), mm(2.5));
    const designs = [
      square(c.pink,
        h('div', { flexDirection: 'column' },
          big(nameSize(t.emri, [66, 50, 38]), c.ink, t.emri),
          h('div', { flexDirection: 'column', marginTop: 10 }, ...lines(t.slogani).map((l) => big(34, c.white, l)))),
        h('div', { alignItems: 'flex-end', justifyContent: 'space-between' },
          h('div', { padding: '6px 8px', background: c.white }, brand(o, 26)),
          h('div', { padding: 6, background: c.white }, qr(x.url, mm(20)))),
        legal(c.ink)),
      square(c.ink,
        big(34, c.pink, t.pyetja, { lineHeight: 1 }),
        h('div', { alignItems: 'center', gap: 16 },
          h('div', { padding: 6, background: c.white, flexShrink: 0 }, qr(x.reportUrl, mm(30))),
          h('div', { flexDirection: 'column', gap: 6 },
            h('div', { fontFamily: display, fontSize: 30, fontWeight: 700, color: c.white }, 'Raporto'),
            h('div', { fontSize: 12, fontWeight: 600, color: '#c2bfb2' }, shortUrl(x.reportUrl.split('?')[0])))),
        legal(c.white)),
      square(c.strong,
        h('div', { flexDirection: 'column' }, ...lines(t.voto).slice(0, 3).map((l, i) => big(62, i === 2 ? c.ink : c.white, l, { lineHeight: 1 }))),
        h('div', { justifyContent: 'space-between', alignItems: 'center' },
          h('div', { fontFamily: display, fontSize: 22, fontWeight: 700, color: c.white }, `${t.emri} 2027`),
          h('div', { padding: '6px 8px', background: c.white }, brand(o, 24, { column: true }))),
        legal(c.white)),
    ];
    const row = (d: El) => h('div', { justifyContent: 'space-evenly', width: '100%' }, d, d);
    return [page(formats.a4sheet, c.white, 0, { justifyContent: 'center', alignItems: 'center', gap: mm(4) }, ...designs.map(row))];
  },
};
