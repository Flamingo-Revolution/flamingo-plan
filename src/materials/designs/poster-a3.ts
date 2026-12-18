/** A3 poster: the city in big type, the slogan, what it lacks, a QR code (to the city's page unless chosen otherwise). */
import { big, c, display, eyebrow, formats, h, lacksOf, lines, logo, logos, mm, nameSize, page, qr, qrUrlOf, shortUrl, themes, type Design } from '../kit.ts';

export const posterA3: Design = {
  format: formats.a3,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'skano', 'raporto'],
  options: ['tema', 'qr'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const lacks = lacksOf(t);
    const url = qrUrlOf(x, o);
    return [page(formats.a3, th.bg, 16, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(26, th.text, t.zgjedhjet),
        h('div', { fontSize: 30, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column', gap: 10 },
        big(nameSize(t.emri, [290, 200, 150]), th.name, t.emri),
        h('div', { flexDirection: 'column', marginTop: 24 }, ...lines(t.slogani).map((l) => big(120, th.slogan, l)))),
      lacks.length > 0 && h('div', { flexDirection: 'column', gap: 26, padding: 44, background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        ...lacks.map((l) => h('div', { alignItems: 'center', gap: 32 },
          big(96, th.accent, l.value, { width: 260, flexShrink: 0 }),
          h('div', { fontSize: 34, fontWeight: 600, lineHeight: 1.25 }, l.text)))),
      h('div', { alignItems: 'center', gap: 40, padding: 36, background: c.white, color: c.ink, border: `6px solid ${c.ink}` },
        qr(url, mm(48)),
        h('div', { flexDirection: 'column', gap: 14, flexGrow: 1, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 52, fontWeight: 700, lineHeight: 1.05 }, t.skano),
          t.raporto && h('div', { fontSize: 30, fontWeight: 600, color: c.muted }, t.raporto),
          h('div', { fontSize: 26, fontWeight: 700, color: c.strong }, shortUrl(url))),
        logo(logos.light, 110)),
    )];
  },
};
