/** Square post, 1080 × 1080 (Facebook, groups): the city, its score and what it lacks most. */
import { big, c, display, eyebrow, formats, h, lacksOf, lines, logo, logos, nameSize, page, shortUrl, themes, type Design } from '../kit.ts';

export const square: Design = {
  format: formats.square,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat'],
  // Only the first lack, on purpose; the slogan goes on one line.
  lines: { mungesat: false, slogani: false },
  options: ['tema'],
  build: (x, t, o) => {
    // Paper by default here: the square post is the calm one among the pink cards.
    const th = themes[o.tema];
    const ground = o.tema === 'roze' ? c.paper : th.bg;
    const dark = o.tema === 'boje';
    const top = lacksOf(t)[0];
    return [page(formats.square, ground, 72, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(24, dark ? c.pink : c.strong, t.zgjedhjet),
        h('div', { fontSize: 26, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [190, 140, 104]), dark ? c.white : c.ink, t.emri),
        big(84, o.tema === 'leter' ? c.strong : c.pink, lines(t.slogani).join(' '), { marginTop: 18, lineHeight: 1 })),
      h('div', { alignItems: 'center', gap: 32 },
        h('div', { width: 190, height: 190, borderRadius: 999, background: c.pink, color: c.ink, border: `6px solid ${dark ? c.pink : c.ink}`, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          big(88, c.ink, String(x.index)),
          h('div', { fontSize: 20, fontWeight: 700 }, 'nga 100')),
        h('div', { flexDirection: 'column', gap: 10, flexShrink: 1 },
          h('div', { fontSize: 28, fontWeight: 700, lineHeight: 1.25 }, 'Sa banesa arrijnë në këmbë 6 shërbimet bazë'),
          top && h('div', { fontSize: 24, fontWeight: 500, lineHeight: 1.3, color: dark ? '#c2bfb2' : c.muted }, `${top.value} ${top.text}`))),
      h('div', { justifyContent: 'space-between', alignItems: 'center', paddingTop: 24, borderTop: `4px solid ${dark ? c.pink : c.ink}` },
        logo(dark ? logos.dark : logos.light, 64),
        h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, color: dark ? c.pink : c.strong }, shortUrl(x.url))),
    )];
  },
};
