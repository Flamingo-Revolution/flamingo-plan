/**
 * A meeting in the neighbourhood, announced two ways that share their texts: an A4 poster to print at home (no
 * bleed, 10 mm inside the sheet) and a story to share. When, where, what about, and a QR code.
 */
import { big, brand, imprint, c, display, eyebrow, formats, h, lines, mm, page, qr, qrUrlOf, shortUrl, supporter, themes, type Design } from '../kit.ts';

const fields: Design['fields'] = ['emri', 'takimi', 'data', 'ora', 'vendi', 'pershkrimi', 'skano', 'pergjegjesia'];
/** The place's first line, and the rest (the address). */
const placeOf = (s: string) => { const [first = '', ...rest] = lines(s); return { place: first, address: rest.join(', ') }; };

export const meetingA4: Design = {
  format: formats.a4sheet,
  fields,
  options: ['tema', 'qr', 'shenim', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const url = qrUrlOf(x, o);
    const { place, address } = placeOf(t.vendi);
    const row = (label: string, value: string, sub?: string) => h('div', { alignItems: 'baseline', gap: 20, paddingTop: 14, borderTop: `3px solid ${c.ink}` },
      h('div', { width: 110, flexShrink: 0, fontSize: 16, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: c.muted }, label),
      h('div', { flexDirection: 'column', gap: 4, flexShrink: 1 },
        h('div', { fontFamily: display, fontSize: 44, fontWeight: 700, lineHeight: 1.05 }, value),
        sub && h('div', { fontSize: 20, fontWeight: 600, color: c.muted }, sub)));
    return [page(formats.a4sheet, c.white, 10, {},
      h('div', { flexDirection: 'column', flexGrow: 1, padding: o.shenim ? '26px 44px' : '34px 44px', background: th.bg, color: th.text, border: `5px solid ${c.ink}`, gap: o.shenim ? 16 : 22 },
        h('div', { justifyContent: 'space-between', alignItems: 'center' },
          eyebrow(16, th.text, `Plani27 · ${t.emri}`),
          h('div', { padding: '8px 12px', background: c.white }, brand(o, 40))),
        h('div', { flexDirection: 'column', gap: 10 },
          eyebrow(22, o.tema === 'leter' ? th.accent : th.slogan, 'Ftesë'),
          big(o.shenim ? 74 : 92, th.name, t.takimi, { lineHeight: 0.96 })),
        h('div', { flexDirection: 'column', gap: 16, padding: '22px 28px 26px', background: c.white, color: c.ink, border: `4px solid ${c.ink}`, boxShadow: `10px 10px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
          row('Kur', t.data, t.ora && `Ora ${t.ora}`),
          row('Ku', place, address)),
        t.pershkrimi && h('div', { fontSize: 24, fontWeight: 600, lineHeight: 1.35 }, t.pershkrimi),
        supporter(o, 18, th.text),
        h('div', { marginTop: 'auto', alignItems: 'center', gap: 28, padding: 20, background: c.white, color: c.ink, border: `4px solid ${c.ink}` },
          qr(url, mm(30)),
          h('div', { flexDirection: 'column', gap: 8, flexShrink: 1 },
            h('div', { fontFamily: display, fontSize: 32, fontWeight: 700, lineHeight: 1.1 }, t.skano),
            h('div', { fontSize: 18, fontWeight: 700, color: c.strong }, shortUrl(url)),
            h('div', { fontSize: 16, fontWeight: 600, color: c.muted }, 'Hyrja e lirë. Eja me fqinjët.'),
            imprint(t, 12, c.ink)))),
    )];
  },
};

export const meetingStory: Design = {
  format: formats.story,
  fields: ['emri', 'takimi', 'data', 'ora', 'vendi', 'pershkrimi', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const { place, address } = placeOf(t.vendi);
    const item = (label: string, value: string, sub?: string) => h('div', { flexDirection: 'column', gap: 6 },
      h('div', { fontSize: 26, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: c.muted }, label),
      h('div', { fontFamily: display, fontSize: 64, fontWeight: 700, lineHeight: 1.02 }, value),
      sub && h('div', { fontSize: 32, fontWeight: 600, color: c.muted }, sub));
    return [page(formats.story, th.bg, 80, { paddingTop: 220, paddingBottom: 220, justifyContent: 'space-between', color: th.text },
      h('div', { justifyContent: 'space-between', alignItems: 'center' },
        eyebrow(28, th.text, `Plani27 · ${t.emri}`),
        h('div', { padding: '10px 14px', background: c.white }, brand(o, 52))),
      h('div', { flexDirection: 'column', gap: 18 },
        eyebrow(34, o.tema === 'leter' ? th.accent : th.slogan, 'Ftesë'),
        big(148, th.name, t.takimi, { lineHeight: 0.95 })),
      h('div', { flexDirection: 'column', gap: 34, padding: 44, background: c.white, color: c.ink, border: `6px solid ${c.ink}`, boxShadow: `14px 14px 0 ${o.tema === 'boje' ? c.pink : c.ink}` },
        item('Kur', t.data, t.ora && `Ora ${t.ora}`),
        item('Ku', place, address)),
      h('div', { flexDirection: 'column', gap: 14 },
        t.pershkrimi && h('div', { fontSize: 36, fontWeight: 600, lineHeight: 1.3 }, t.pershkrimi),
        h('div', { fontSize: 30, fontWeight: 700, color: o.tema === 'roze' ? c.white : c.pink }, shortUrl(x.url)),
        imprint(t, 22, th.text)),
    )];
  },
};
