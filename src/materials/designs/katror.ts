/** Square post, 1080 × 1080 (Facebook, groups): the city, its worst problem and our policy for it. */
import { big, brand, imprintBelow, c, display, eyebrow, formats, h, lines, logos, nameSize, page, pairKey, pairList, pairsOf, shortUrl, sourceLine, themes, type Design } from '../kit.ts';

export const square: Design = {
  format: formats.square,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'burimet', 'pergjegjesia'],
  // Only the first problem, on purpose; the slogan goes on one line.
  lines: { mungesat: false, propozimet: false, slogani: false },
  options: ['tema', 'logo'],
  build: (x, t, o) => {
    // Paper by default here: the square post is the calm one among the pink cards.
    const th = themes[o.tema];
    const ground = o.tema === 'roze' ? c.paper : th.bg;
    const dark = o.tema === 'boje';
    const top = pairsOf(t).slice(0, 1);
    return [page(formats.square, ground, 72, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(24, dark ? c.pink : c.strong, t.zgjedhjet),
        h('div', { fontSize: 26, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [180, 132, 100]), dark ? c.white : c.ink, t.emri),
        big(66, o.tema === 'leter' ? c.strong : c.pink, lines(t.slogani).join(' '), { marginTop: 18, lineHeight: 1 })),
      top.length > 0 && h('div', { flexDirection: 'column', gap: 16, padding: '24px 34px', background: c.white, color: c.ink, border: `6px solid ${dark ? c.pink : c.ink}` },
        pairKey(20),
        ...pairList(top, { figure: 118, text: 36, gap: 30 }),
        sourceLine(t, 18)),
      h('div', { justifyContent: 'space-between', alignItems: 'center', gap: 28, paddingTop: 24, borderTop: `4px solid ${dark ? c.pink : c.ink}` },
        brand(o, o.logo ? 48 : 64, { src: dark ? logos.dark : logos.light, boxed: dark }),
        h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, color: dark ? c.pink : c.strong }, shortUrl(x.url))),
      imprintBelow(t, 18, th.text, 72, 26),
    )];
  },
};
