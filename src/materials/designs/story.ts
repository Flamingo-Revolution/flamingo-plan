/**
 * Story, 1080 × 1920 (Instagram, Facebook, WhatsApp status): the city, the slogan, its problems each with our policy, and where to read more.
 * The top and bottom 220 px stay free of text, where the app draws its own bar and reply box.
 */
import { big, brand, imprint, c, display, eyebrow, formats, h, lines, nameSize, page, pairKey, pairList, pairsOf, shortUrl, sourceLine, themes, type Design } from '../kit.ts';

export const story: Design = {
  format: formats.story,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'burimet', 'thirrja', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const pairs = pairsOf(t);
    return [page(formats.story, th.bg, 80, { paddingTop: 220, paddingBottom: 220, justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(28, th.text, t.zgjedhjet),
        h('div', { padding: '10px 14px', background: c.white }, brand(o, 52, { column: true }))),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [210, 150, 112]), th.name, t.emri),
        h('div', { flexDirection: 'column', marginTop: 20 }, ...lines(t.slogani).map((l) => big(88, th.slogan, l)))),
      pairs.length > 0 && h('div', { flexDirection: 'column', gap: 26, padding: '32px 36px', background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        pairKey(22, c.muted, th.accent),
        ...pairList(pairs, { figure: 82, text: 30, gap: 24, accent: th.accent }),
        sourceLine(t, 18)),
      h('div', { flexDirection: 'column', gap: 10, padding: '28px 32px', background: o.tema === 'boje' ? c.pink : c.ink, color: o.tema === 'boje' ? c.ink : c.white },
        h('div', { fontFamily: display, fontSize: 48, fontWeight: 700 }, t.thirrja),
        h('div', { fontSize: 30, fontWeight: 600, color: o.tema === 'boje' ? c.ink : c.pink }, shortUrl(x.url)),
        imprint(t, 21, o.tema === 'boje' ? c.ink : c.white)),
    )];
  },
};
