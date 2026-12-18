/**
 * The bashki's map of missing services (map.ts), two ways: an A3 poster to print and a 1080 × 1350 post to share. The
 * cells are where homes are beyond walking distance of two or more services; a legend says how to read them.
 */
import { big, c, display, eyebrow, formats, h, lines, logo, logos, map, mm, nameSize, page, qr, qrUrlOf, shortUrl, themes, type Design, type El } from '../kit.ts';
import { mapColors } from '../map.ts';

const swatch = (color: string, size: number) => h('div', { width: size, height: size, flexShrink: 0, background: color, border: `2px solid ${c.ink}` });
/** The legend: the two shades of the cells, and what a cell is. */
const legend = (size: number, color: string): El => h('div', { flexDirection: 'column', gap: size * 0.4 },
  h('div', { flexWrap: 'wrap', alignItems: 'center', gap: `${size * 0.4}px ${size * 1.2}px`, fontSize: size, fontWeight: 700 },
    h('div', { alignItems: 'center', gap: size * 0.4 }, swatch(mapColors.many, size), 'Mungojnë 4 ose më shumë shërbime'),
    h('div', { alignItems: 'center', gap: size * 0.4 }, swatch(mapColors.few, size), 'Mungojnë 2 ose 3')),
  h('div', { fontSize: size * 0.72, fontWeight: 600, lineHeight: 1.3, color },
    'Çdo katror: 250 × 250 m me banesa, larg shërbimeve në këmbë (kopsht, shkollë, shëndet, gjelbërim, lojë, transport, kulturë). Të dhënat: © OpenStreetMap contributors (ODbL).'));

/** A3: page 1212 × 1704 layout px, 1060 px wide inside the margins. */
export const mapA3: Design = {
  format: formats.a3,
  fields: ['emri', 'zgjedhjet', 'harta', 'skano', 'raporto'],
  options: ['tema', 'qr'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const url = qrUrlOf(x, o);
    return [page(formats.a3, th.bg, 16, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(26, th.text, t.zgjedhjet),
        h('div', { fontSize: 30, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column', gap: 12 },
        big(nameSize(t.emri, [170, 130, 100]), th.name, t.emri),
        h('div', { flexDirection: 'column' }, ...lines(t.harta).map((l) => big(64, th.slogan, l)))),
      h('div', { border: `6px solid ${c.ink}`, background: c.white, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` }, map(x.slug, 1048, 800)),
      legend(24, th.text),
      h('div', { alignItems: 'center', gap: 36, padding: 26, background: c.white, color: c.ink, border: `6px solid ${c.ink}` },
        qr(url, mm(36)),
        h('div', { flexDirection: 'column', gap: 10, flexGrow: 1, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 44, fontWeight: 700, lineHeight: 1.05 }, t.skano),
          t.raporto && h('div', { fontSize: 26, fontWeight: 600, color: c.muted }, t.raporto),
          h('div', { fontSize: 24, fontWeight: 700, color: c.strong }, shortUrl(url))),
        logo(logos.light, 90)),
    )];
  },
};

/** The post: 1080 × 1350, 960 px wide inside the margins. */
export const mapPost: Design = {
  format: formats.post,
  fields: ['emri', 'harta'],
  options: ['tema'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    return [page(formats.post, th.bg, 60, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(24, th.text, `Plani27 · ${t.emri}`),
        h('div', { padding: '8px 12px', background: c.white }, logo(logos.light, 40))),
      h('div', { flexDirection: 'column', gap: 8 },
        big(nameSize(t.emri, [120, 96, 76]), th.name, t.emri),
        h('div', { flexDirection: 'column' }, ...lines(t.harta).map((l) => big(50, th.slogan, l)))),
      h('div', { border: `5px solid ${c.ink}`, background: c.white }, map(x.slug, 950, 690)),
      legend(22, th.text),
      h('div', { fontSize: 28, fontWeight: 700, color: o.tema === 'roze' ? c.white : c.pink }, `Lagjja jote: ${shortUrl(x.url)}`),
    )];
  },
};
