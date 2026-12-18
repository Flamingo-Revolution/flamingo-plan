/** A3 poster: the city in big type, the slogan, what it lacks, a QR code to its page. */
import { big, c, display, eyebrow, formats, h, lacksOf, lines, logo, logos, mm, nameSize, page, qr, shortUrl, type Design } from '../kit.ts';

export const posterA3: Design = {
  format: formats.a3,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'skano', 'raporto'],
  build: (x, t) => {
    const lacks = lacksOf(t);
    return [page(formats.a3, c.pink, 16, { justifyContent: 'space-between' },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(26, c.ink, t.zgjedhjet),
        h('div', { fontSize: 30, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column', gap: 10 },
        big(nameSize(t.emri, [290, 200, 150]), c.ink, t.emri),
        h('div', { flexDirection: 'column', marginTop: 24 }, ...lines(t.slogani).map((l) => big(120, c.white, l)))),
      lacks.length > 0 && h('div', { flexDirection: 'column', gap: 26, padding: 44, background: c.white, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${c.ink}` },
        ...lacks.map((l) => h('div', { alignItems: 'center', gap: 32 },
          big(96, c.strong, l.value, { width: 260, flexShrink: 0 }),
          h('div', { fontSize: 34, fontWeight: 600, lineHeight: 1.25 }, l.text)))),
      h('div', { alignItems: 'center', gap: 40, padding: 36, background: c.white, border: `6px solid ${c.ink}` },
        qr(x.url, mm(48)),
        h('div', { flexDirection: 'column', gap: 14, flexGrow: 1, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 52, fontWeight: 700, lineHeight: 1.05 }, t.skano),
          t.raporto && h('div', { fontSize: 30, fontWeight: 600, color: c.muted }, t.raporto),
          h('div', { fontSize: 26, fontWeight: 700, color: c.strong }, shortUrl(x.url))),
        logo(logos.light, 110)),
    )];
  },
};
