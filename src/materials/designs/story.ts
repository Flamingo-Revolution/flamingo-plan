/**
 * Story, 1080 × 1920 (Instagram, Facebook, WhatsApp status): the city, the slogan, what it lacks, and where to look.
 * The top and bottom 220 px stay free of text, where the app draws its own bar and reply box.
 */
import { big, c, display, eyebrow, formats, h, lacksOf, lines, logo, logos, nameSize, page, shortUrl, type Design } from '../kit.ts';

export const story: Design = {
  format: formats.story,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'thirrja'],
  build: (x, t) => {
    const lacks = lacksOf(t);
    return [page(formats.story, c.pink, 80, { paddingTop: 220, paddingBottom: 220, justifyContent: 'space-between' },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(28, c.ink, t.zgjedhjet),
        h('div', { padding: '10px 14px', background: c.white }, logo(logos.light, 52))),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [230, 160, 120]), c.ink, t.emri),
        h('div', { flexDirection: 'column', marginTop: 24 }, ...lines(t.slogani).map((l) => big(110, c.white, l)))),
      lacks.length > 0 && h('div', { flexDirection: 'column', gap: 26, padding: 40, background: c.white, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${c.ink}` },
        ...lacks.map((l) => h('div', { alignItems: 'center', gap: 28 },
          big(88, c.strong, l.value, { width: 220, flexShrink: 0 }),
          h('div', { fontSize: 32, fontWeight: 600, lineHeight: 1.25 }, l.text)))),
      h('div', { flexDirection: 'column', gap: 10, padding: '28px 32px', background: c.ink, color: c.white },
        h('div', { fontFamily: display, fontSize: 48, fontWeight: 700 }, t.thirrja),
        h('div', { fontSize: 30, fontWeight: 600, color: c.pink }, shortUrl(x.url))),
    )];
  },
};
