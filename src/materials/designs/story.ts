/**
 * Story, 1080 × 1920 (Instagram, Facebook, WhatsApp status): the city, the slogan, what it lacks, and where to look.
 * The top and bottom 220 px stay free of text, where the app draws its own bar and reply box.
 */
import { big, c, display, eyebrow, formats, h, lacksOf, lines, logo, logos, nameSize, page, shortUrl, themes, type Design } from '../kit.ts';

export const story: Design = {
  format: formats.story,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'thirrja'],
  options: ['tema'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const lacks = lacksOf(t);
    return [page(formats.story, th.bg, 80, { paddingTop: 220, paddingBottom: 220, justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(28, th.text, t.zgjedhjet),
        h('div', { padding: '10px 14px', background: c.white }, logo(logos.light, 52))),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [230, 160, 120]), th.name, t.emri),
        h('div', { flexDirection: 'column', marginTop: 24 }, ...lines(t.slogani).map((l) => big(110, th.slogan, l)))),
      lacks.length > 0 && h('div', { flexDirection: 'column', gap: 26, padding: 40, background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        ...lacks.map((l) => h('div', { alignItems: 'center', gap: 28 },
          big(88, th.accent, l.value, { width: 220, flexShrink: 0 }),
          h('div', { fontSize: 32, fontWeight: 600, lineHeight: 1.25 }, l.text)))),
      h('div', { flexDirection: 'column', gap: 10, padding: '28px 32px', background: o.tema === 'boje' ? c.pink : c.ink, color: o.tema === 'boje' ? c.ink : c.white },
        h('div', { fontFamily: display, fontSize: 48, fontWeight: 700 }, t.thirrja),
        h('div', { fontSize: 30, fontWeight: 600, color: o.tema === 'boje' ? c.ink : c.pink }, shortUrl(x.url))),
    )];
  },
};
