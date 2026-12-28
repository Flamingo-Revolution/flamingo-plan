/**
 * Roll-up banner, 850 × 2000 mm, for stands and meetings: the city, the slogan, its problems each with our policy and a QR code.
 * The bottom 180 mm stays empty (it goes into the stand's cassette) and the sides keep 40 mm. Layout: 3424 × 8024 px
 * with bleed, 3080 px wide inside the margins.
 */
import { big, brand, imprintBelow, c, display, eyebrow, formats, h, lines, mm, nameSize, page, pairKey, pairList, pairsOf, qr, qrUrlOf, shortUrl, sourceLine, themes, BLEED, type Design } from '../kit.ts';

const f = formats.rollup;

export const rollup: Design = {
  format: f,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'burimet', 'skano', 'pergjegjesia'],
  options: ['tema', 'qr', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const url = qrUrlOf(x, o);
    const pairs = pairsOf(t);
    return [page(f, th.bg, 40, { paddingBottom: mm(BLEED + (t.pergjegjesia.trim() ? 210 : 180)), justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(72, th.text, t.zgjedhjet),
        h('div', { padding: '24px 32px', background: c.white }, brand(o, 150))),
      h('div', { flexDirection: 'column', gap: 30 },
        big(nameSize(t.emri, [720, 540, 400]), th.name, t.emri),
        h('div', { flexDirection: 'column', marginTop: 40 }, ...lines(t.slogani).map((l) => big(310, th.slogan, l)))),
      pairs.length > 0 && h('div', { flexDirection: 'column', gap: 100, padding: 130, background: c.white, color: c.ink, border: `16px solid ${c.ink}`, boxShadow: `36px 36px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        pairKey(70, c.muted, th.accent),
        ...pairList(pairs, { figure: 310, text: 106, gap: 80, accent: th.accent }),
        sourceLine(t, 48)),
      h('div', { alignItems: 'center', gap: 100, padding: 90, background: c.white, color: c.ink, border: `16px solid ${c.ink}` },
        qr(url, mm(220)),
        h('div', { flexDirection: 'column', gap: 36, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 170, fontWeight: 700, lineHeight: 1.05 }, t.skano),
          h('div', { fontSize: 90, fontWeight: 700, color: c.strong }, shortUrl(url)))),
      imprintBelow(t, 46, th.text, mm(BLEED + 40), mm(BLEED + 183)),
    )];
  },
};
