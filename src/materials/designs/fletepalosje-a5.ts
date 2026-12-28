/** A5 leaflet, two sides: the city and its worst problem on the front; the problems with our policies and how to join on the back. */
import { big, brand, imprintBelow, BLEED, c, display, eyebrow, formats, h, leadWord, lines, mm, nameSize, page, pairKey, pairList, pairsOf, qr, qrUrlOf, shortUrl, sourceLine, supporter, type Design } from '../kit.ts';

const head = (t: string) => h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', borderBottom: `3px solid ${c.ink}`, paddingBottom: 6 }, t);

export const leafletA5: Design = {
  format: formats.a5,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'burimet', 'bashkohu', 'skano', 'pergjegjesia'],
  options: ['qr', 'shenim', 'logo'],
  build: (x, t, o) => {
    const url = qrUrlOf(x, o);
    const f = formats.a5;
    const pairs = pairsOf(t);
    const front = page(f, c.pink, 10, { justifyContent: 'space-between' },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(16, c.ink, t.zgjedhjet),
        h('div', { fontSize: 18, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [150, 104, 78]), c.ink, t.emri),
        h('div', { flexDirection: 'column', marginTop: 16 }, ...lines(t.slogani).map((l) => big(68, c.white, l)))),
      pairs[0]?.value && h('div', { flexDirection: 'column', gap: 10 },
        big(120, c.ink, pairs[0].value),
        h('div', { fontSize: 25, fontWeight: 700, lineHeight: 1.2 }, pairs[0].text)),
      !pairs[0]?.value && pairs[0]?.text && big(52, c.ink, pairs[0].text, { lineHeight: 1.1 }),
      h('div', { justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: c.white, border: `4px solid ${c.ink}` },
        brand(o, o.logo ? 44 : 56),
        h('div', { fontFamily: display, fontSize: 30, fontWeight: 700 }, 'Plani27')),
    );
    const join = lines(t.bashkohu).slice(0, 4);
    const back = page(f, c.paper, 10, { gap: o.shenim ? 11 : 18 },
      pairs.length > 0 && h('div', { flexDirection: 'column', gap: o.shenim ? 8 : 12 },
        head(`Çfarë do të ndryshojmë në ${t.emri}`),
        pairKey(12),
        ...pairList(pairs, { figure: 38, text: o.shenim ? 15 : 16, gap: 12 }),
        sourceLine(t, 10)),
      h('div', { flexDirection: 'column', gap: 8, flexGrow: 1 },
        join.length > 0 && head('Bëhu pjesë'),
        ...join.map((l) => { const [b, rest] = leadWord(l); return h('div', { fontSize: 16, lineHeight: 1.3, gap: 10 }, h('div', { fontWeight: 700, width: 76, flexShrink: 0 }, b), h('div', { flexShrink: 1 }, rest)); })),
      supporter(o, 14),
      h('div', { alignItems: 'center', gap: 20, padding: 14, background: c.white, border: `4px solid ${c.ink}`, flexShrink: 0 },
        qr(url, mm(o.shenim ? 21 : 24)),
        h('div', { flexDirection: 'column', gap: 6, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }, t.skano),
          h('div', { fontSize: 15, fontWeight: 700, color: c.strong }, shortUrl(url)))),
      imprintBelow(t, 11, c.ink, mm(BLEED + 10), mm(BLEED + 3)),
    );
    return [front, back];
  },
};
