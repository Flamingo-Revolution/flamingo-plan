/**
 * Door hanger, DL 99 × 210 mm, two sides, for door-to-door when nobody opens: the question on the front, two
 * problems with our policies and a QR code to Raporto on the back. The print shop die-cuts the hole (Ø 34 mm, drawn as a grey line) and
 * the slit to it; the content stays below it.
 */
import { big, brand, imprintBelow, c, display, eyebrow, formats, h, lines, mm, nameSize, page, pairList, pairsOf, qr, shortUrl, sourceLine, supporter, BLEED, type Design, type El } from '../kit.ts';

const f = formats.dl;
const HOLE = mm(34);
const HOLE_TOP = mm(BLEED + 12);
/** The hole and the slit from its side to the edge, as cut lines; the white inside shows if it is not cut. */
const hole = (): El => h('div', { position: 'absolute', top: HOLE_TOP, left: 0, width: mm(f.w + 2 * BLEED), height: HOLE, justifyContent: 'center' },
  h('div', { width: HOLE, height: HOLE, borderRadius: 999, background: c.white, border: '2px solid #9a9a94' }),
  h('div', { position: 'absolute', top: HOLE / 2 - 1, left: 0, width: mm(BLEED + (f.w - 34) / 2), height: 2, background: '#9a9a94' }));
/** Where the content starts, below the hole. */
const below = mm(12 + 34 + 6);

export const doorHanger: Design = {
  format: f,
  fields: ['emri', 'zgjedhjet', 'pyetja', 'slogani', 'mungesat', 'propozimet', 'burimet', 'raporto', 'pergjegjesia'],
  options: ['shenim', 'logo'],
  // Only the first two, on purpose: the hole takes a quarter of the page.
  lines: { mungesat: false, propozimet: false },
  build: (x, t, o) => {
    const pairs = pairsOf(t).slice(0, 2);
    const front = page(f, c.pink, 8, { paddingTop: mm(BLEED) + below, justifyContent: 'space-between', position: 'relative' },
      hole(),
      h('div', { flexDirection: 'column', gap: 14 },
        eyebrow(13, c.ink, t.zgjedhjet),
        big(nameSize(t.emri, [76, 56, 42]), c.ink, t.emri),
        h('div', { flexDirection: 'column' }, ...lines(t.slogani).map((l) => big(40, c.white, l)))),
      big(46, c.ink, t.pyetja, { lineHeight: 1 }),
      h('div', { flexDirection: 'column', gap: 6 },
        o.shenim && h('div', { marginBottom: 8 }, supporter(o, 13)),
        h('div', { fontSize: 15, fontWeight: 600, lineHeight: 1.3 }, 'Erdhëm, por nuk ishit në shtëpi. Kthejeni faqen.'),
        h('div', { padding: '8px 10px', background: c.white, border: `3px solid ${c.ink}`, alignSelf: 'flex-start' }, brand(o, 30))),
    );
    const back = page(f, c.paper, 8, { paddingTop: mm(BLEED) + below, paddingBottom: mm(BLEED + 10), justifyContent: 'space-between', position: 'relative', gap: 14 },
      hole(),
      pairs.length > 0 && h('div', { flexDirection: 'column', gap: 10 },
        h('div', { fontFamily: display, fontSize: 22, fontWeight: 700, borderBottom: `3px solid ${c.ink}`, paddingBottom: 4 }, `Në ${t.emri} sot`),
        ...pairList(pairs, { figure: 34, text: 13, gap: 8, stacked: true }),
        sourceLine(t, 8)),
      h('div', { flexDirection: 'column', alignItems: 'center', gap: 10, padding: 14, background: c.white, border: `4px solid ${c.ink}` },
        qr(x.reportUrl, mm(26)),
        h('div', { fontFamily: display, fontSize: 24, fontWeight: 700 }, 'Raporto'),
        t.raporto && h('div', { fontSize: 13, fontWeight: 600, color: c.muted, textAlign: 'center' }, t.raporto),
        h('div', { fontSize: 12, fontWeight: 700, color: c.strong, textAlign: 'center' }, shortUrl(x.reportUrl.split('?')[0]))),
      imprintBelow(t, 9, c.ink, mm(BLEED + 6), mm(BLEED + 2.5)),
    );
    return [front, back];
  },
};
