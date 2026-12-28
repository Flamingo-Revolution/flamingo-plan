/**
 * The policies of the bashki, two ways: an A4 sheet to print at home (no bleed), front and back, with up to ten of them, each
 * with a line on what it does (one page when there are five or fewer), and a 4:5 post with three problems and the policy that answers each.
 */
import { big, brand, c, display, eyebrow, formats, h, imprint, imprintBelow, mm, nameSize, page, pairKey, pairList, pairsOf, policiesOf, qr, qrUrlOf, shortUrl, sourceLine, themes, type Design } from '../kit.ts';

/** Policies on each side of the sheet. */
const PER_PAGE = 5;

export const programmeA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'zgjedhjet', 'programi', 'politikat', 'skano', 'pergjegjesia'],
  options: ['tema', 'qr', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const url = qrUrlOf(x, o);
    const all = policiesOf(t);
    const item = (p: (typeof all)[number], i: number) => h('div', { gap: 20, alignItems: 'flex-start' },
      h('div', { width: 46, height: 46, borderRadius: 999, background: c.pink, border: `3px solid ${c.ink}`, alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, flexShrink: 0 }, String(i + 1)),
      h('div', { flexDirection: 'column', gap: 7, flexShrink: 1 },
        h('div', { fontFamily: display, fontSize: 27, fontWeight: 700, lineHeight: 1.15 }, p.title),
        p.body && h('div', { fontSize: 18, fontWeight: 500, lineHeight: 1.35, color: c.muted }, p.body)));
    const scan = h('div', { alignItems: 'center', gap: 22, padding: 16, border: `4px solid ${c.ink}` },
      qr(url, mm(25)),
      h('div', { flexDirection: 'column', gap: 6, flexShrink: 1 },
        h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }, t.skano),
        h('div', { fontSize: 15, fontWeight: 700, color: c.strong }, shortUrl(url)),
        imprint(t, 11, c.ink)));
    const front = page(formats.a4sheet, c.white, 10, { justifyContent: 'space-between' },
      h('div', { flexDirection: 'column', gap: 10, padding: '24px 28px', background: th.bg, color: th.text, border: `4px solid ${c.ink}` },
        h('div', { justifyContent: 'space-between', alignItems: 'center' },
          eyebrow(14, th.text, t.zgjedhjet),
          h('div', { padding: '6px 10px', background: c.white }, brand(o, 32))),
        big(nameSize(t.emri, [104, 84, 66]), th.name, t.emri),
        big(36, th.slogan, t.programi, { lineHeight: 1.05 })),
      ...all.slice(0, PER_PAGE).map(item),
      all.length > PER_PAGE
        ? h('div', { justifyContent: 'space-between', alignItems: 'center', gap: 20, paddingTop: 12, borderTop: `3px solid ${c.ink}` },
          imprint(t, 11, c.ink) ?? h('div', {}), h('div', { fontFamily: display, fontSize: 18, fontWeight: 700, flexShrink: 0 }, 'Vazhdon në faqen tjetër'))
        : scan);
    if (all.length <= PER_PAGE) return [front];
    const back = page(formats.a4sheet, c.white, 10, { justifyContent: 'space-between' },
      h('div', { justifyContent: 'space-between', alignItems: 'center', gap: 20, padding: '14px 28px', background: th.bg, border: `4px solid ${c.ink}` },
        big(34, th.name, t.emri, { lineHeight: 1.1 }),
        big(24, th.slogan, t.programi, { lineHeight: 1.1 })),
      ...all.slice(PER_PAGE).map((p, i) => item(p, i + PER_PAGE)),
      scan);
    return [front, back];
  },
};

export const policiesPost: Design = {
  format: formats.post,
  fields: ['emri', 'zgjedhjet', 'mungesat', 'propozimet', 'burimet', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    return [page(formats.post, th.bg, 64, { justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(24, th.text, t.zgjedhjet),
        h('div', { padding: '8px 12px', background: c.white }, brand(o, 46))),
      big(nameSize(t.emri, [170, 128, 98]), th.name, t.emri),
      h('div', { flexDirection: 'column', gap: 26, padding: '30px 34px', background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `12px 12px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        pairKey(22, c.muted, th.accent),
        ...pairList(pairsOf(t), { figure: 88, text: 31, gap: 26, accent: th.accent }),
        sourceLine(t, 18)),
      h('div', { fontFamily: display, fontSize: 30, fontWeight: 700 }, shortUrl(x.url)),
      imprintBelow(t, 17, th.text, 64, 22),
    )];
  },
};
