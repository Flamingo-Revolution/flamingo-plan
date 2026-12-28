/** A3 poster: the city in big type, the slogan, its problems each with our policy, a QR code (to the city's page unless chosen otherwise). */
import { big, brand, imprintBelow, BLEED, c, display, eyebrow, formats, h, lines, mm, nameSize, page, pairKey, pairList, pairsOf, qr, qrUrlOf, shortUrl, sourceLine, themes, type Design } from '../kit.ts';

export const posterA3: Design = {
  format: formats.a3,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'burimet', 'skano', 'raporto', 'pergjegjesia'],
  options: ['tema', 'qr', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const pairs = pairsOf(t);
    const url = qrUrlOf(x, o);
    return [page(formats.a3, th.bg, 16, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(26, th.text, t.zgjedhjet),
        h('div', { fontSize: 30, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column', gap: 10 },
        big(nameSize(t.emri, [220, 165, 125]), th.name, t.emri),
        h('div', { flexDirection: 'column', marginTop: 14 }, ...lines(t.slogani).map((l) => big(84, th.slogan, l)))),
      pairs.length > 0 && h('div', { flexDirection: 'column', gap: 18, padding: '26px 36px', background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        pairKey(20, c.muted, th.accent),
        ...pairList(pairs, { figure: 80, text: 29, gap: 28, accent: th.accent }),
        sourceLine(t, 16)),
      h('div', { alignItems: 'center', gap: 32, padding: 24, background: c.white, color: c.ink, border: `6px solid ${c.ink}` },
        qr(url, mm(42)),
        h('div', { flexDirection: 'column', gap: 10, flexGrow: 1, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 42, fontWeight: 700, lineHeight: 1.05 }, t.skano),
          t.raporto && h('div', { fontSize: 25, fontWeight: 600, color: c.muted }, t.raporto),
          h('div', { fontSize: 23, fontWeight: 700, color: c.strong }, shortUrl(url))),
        brand(o, 62, { column: true })),
      imprintBelow(t, 18, th.text, mm(BLEED + 16), mm(BLEED + 5)),
    )];
  },
};
