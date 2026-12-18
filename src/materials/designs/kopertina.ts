/**
 * Cover, 1640 × 624, for the bashki's Facebook page or group. Phones crop the sides, so everything stays in the
 * middle 1280 px.
 */
import { big, c, display, eyebrow, formats, h, lines, logo, logos, nameSize, page, shortUrl, type Design } from '../kit.ts';

export const cover: Design = {
  format: formats.cover,
  fields: ['emri', 'zgjedhjet', 'slogani'],
  build: (x, t) => [page(formats.cover, c.pink, 0, { paddingLeft: 180, paddingRight: 180, paddingTop: 70, paddingBottom: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 60 },
    h('div', { flexDirection: 'column', gap: 14, flexShrink: 1 },
      eyebrow(22, c.ink, t.zgjedhjet),
      big(nameSize(t.emri, [180, 132, 100]), c.ink, t.emri),
      big(76, c.white, lines(t.slogani).join(' '), { lineHeight: 1 })),
    h('div', { flexDirection: 'column', alignItems: 'center', gap: 18, padding: '30px 36px', background: c.white, border: `6px solid ${c.ink}`, boxShadow: `12px 12px 0 ${c.ink}`, flexShrink: 0 },
      logo(logos.light, 82),
      h('div', { fontFamily: display, fontSize: 40, fontWeight: 700 }, `Plani27 · ${t.emri}`),
      h('div', { fontSize: 22, fontWeight: 700, color: c.strong }, shortUrl(x.url))),
  )],
};
