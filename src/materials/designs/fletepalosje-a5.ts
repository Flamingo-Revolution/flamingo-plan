/** A5 leaflet, two sides: the city on the front; what it lacks, what we propose and how to join on the back. */
import { big, c, clip, display, eyebrow, formats, h, lacksOf, leadWord, lines, logo, logos, mm, nameSize, page, qr, qrUrlOf, shortUrl, supporter, type Design } from '../kit.ts';

const head = (t: string) => h('div', { fontFamily: display, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em', borderBottom: `3px solid ${c.ink}`, paddingBottom: 6 }, t);
const num = (i: number) => h('div', { width: 34, height: 34, borderRadius: 999, background: c.pink, border: `3px solid ${c.ink}`, alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 700, flexShrink: 0 }, String(i));

export const leafletA5: Design = {
  format: formats.a5,
  fields: ['emri', 'zgjedhjet', 'slogani', 'mungesat', 'propozimet', 'bashkohu', 'skano'],
  options: ['qr', 'shenim'],
  build: (x, t, o) => {
    const url = qrUrlOf(x, o);
    const f = formats.a5;
    const front = page(f, c.pink, 10, { justifyContent: 'space-between' },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(16, c.ink, t.zgjedhjet),
        h('div', { fontSize: 18, fontWeight: 700 }, `Bashkia ${t.emri}`)),
      h('div', { flexDirection: 'column' },
        big(nameSize(t.emri, [150, 104, 78]), c.ink, t.emri),
        h('div', { flexDirection: 'column', marginTop: 16 }, ...lines(t.slogani).map((l) => big(68, c.white, l)))),
      h('div', { alignItems: 'center', gap: 24 },
        h('div', { width: 150, height: 150, borderRadius: 999, background: c.white, border: `4px solid ${c.ink}`, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
          big(76, c.ink, String(x.index))),
        h('div', { flexDirection: 'column', gap: 6 },
          h('div', { fontSize: 24, fontWeight: 700, lineHeight: 1.2 }, 'nga 100: sa banesa arrijnë në këmbë 6 shërbimet bazë'),
          h('div', { fontSize: 18, fontWeight: 600, color: c.plum }, `Vendi ${x.rank} nga ${x.rankOf} bashki`))),
      h('div', { justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px', background: c.white, border: `4px solid ${c.ink}` },
        logo(logos.light, 56),
        h('div', { fontFamily: display, fontSize: 30, fontWeight: 700 }, 'Plani27')),
    );
    const lacks = lacksOf(t);
    const props = lines(t.propozimet).slice(0, 4);
    const join = lines(t.bashkohu).slice(0, 4);
    const back = page(f, c.paper, 10, { gap: 18 },
      lacks.length > 0 && h('div', { flexDirection: 'column', gap: 9 },
        head(`Çfarë mungon në ${t.emri}`),
        ...lacks.map((l) => h('div', { alignItems: 'center', gap: 14 },
          big(36, c.strong, l.value, { width: 96, flexShrink: 0 }),
          h('div', { fontSize: 16, fontWeight: 500, lineHeight: 1.3 }, l.text)))),
      props.length > 0 && h('div', { flexDirection: 'column', gap: 9 },
        head('Çfarë propozojmë'),
        ...props.map((p, i) => h('div', { alignItems: 'center', gap: 12 }, num(i + 1), h('div', { fontSize: 17, fontWeight: 600, lineHeight: 1.25 }, clip(p, 90))))),
      h('div', { flexDirection: 'column', gap: 8, flexGrow: 1 },
        join.length > 0 && head('Bëhu pjesë'),
        ...join.map((l) => { const [b, rest] = leadWord(l); return h('div', { fontSize: 16, lineHeight: 1.3, gap: 10 }, h('div', { fontWeight: 700, width: 76, flexShrink: 0 }, b), h('div', { flexShrink: 1 }, rest)); })),
      supporter(o, 14),
      h('div', { alignItems: 'center', gap: 20, padding: 14, background: c.white, border: `4px solid ${c.ink}`, flexShrink: 0 },
        qr(url, mm(24)),
        h('div', { flexDirection: 'column', gap: 6, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }, t.skano),
          h('div', { fontSize: 15, fontWeight: 700, color: c.strong }, shortUrl(url)))),
    );
    return [front, back];
  },
};
