/**
 * The survey on the policies, on paper, for whoever wants to run one: a questionnaire (one sheet per resident), a tally sheet where the
 * answers of 20 people are added up, and how to ask. All three use the policies of the field `politikat`, in the same order, so the
 * numbers match. Nothing is collected by the site: each group keeps and reads its own answers.
 */
import { big, brand, c, display, eyebrow, formats, h, imprint, lines, page, policiesOf, themes, type Design, type El, type Options, type TextDesign, type Texts } from '../kit.ts';

/** The most policies a resident may tick, and the residents on one tally sheet. */
const MAX = 3, PEOPLE = 20;

const head = (t: Texts, o: Options, title: string, intro: string) => {
  const th = themes[o.tema];
  return h('div', { flexDirection: 'column', gap: 8, padding: '16px 22px', background: th.bg, color: th.text, border: `4px solid ${c.ink}` },
    h('div', { justifyContent: 'space-between', alignItems: 'center' },
      eyebrow(14, th.text, `Anketë · ${t.emri}`),
      h('div', { padding: '5px 9px', background: c.white }, brand(o, 26))),
    big(38, th.name, title, { lineHeight: 1.05 }),
    h('div', { fontSize: 14, fontWeight: 600, lineHeight: 1.35 }, intro));
};
const question = (n: number, text: string, hint = '') => h('div', { alignItems: 'center', gap: 10 },
  h('div', { width: 28, height: 28, borderRadius: 999, background: c.ink, color: c.white, alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, flexShrink: 0 }, String(n)),
  h('div', { fontFamily: display, fontSize: 20, fontWeight: 700, lineHeight: 1.15, flexShrink: 1 }, text),
  hint && h('div', { fontSize: 14, fontWeight: 700, color: c.strong, flexShrink: 0 }, hint));
const box = () => h('div', { width: 20, height: 20, border: `2px solid ${c.ink}`, background: c.white, flexShrink: 0 });
/** Empty lines to write on. */
const ruled = (n: number) => h('div', { flexDirection: 'column' }, ...Array.from({ length: n }, () => h('div', { height: 31, borderBottom: '2px solid #9a9a94' })));
const choice = (label: string, options: string[]) => h('div', { alignItems: 'center', gap: 12, fontSize: 14, fontWeight: 600 },
  h('div', { fontWeight: 700 }, label), ...options.map((x) => h('div', { alignItems: 'center', gap: 6 }, box(), x)));

export const questionnaireA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'anketa', 'pyetja', 'politikat', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (_x, t, o) => {
    const policy = (p: { title: string; body: string }, i: number) => h('div', { gap: 12, alignItems: 'flex-start' },
      box(),
      h('div', { flexDirection: 'column', gap: 2, flexShrink: 1 },
        h('div', { fontSize: 16, fontWeight: 700, lineHeight: 1.2 }, `${i + 1}. ${p.title}`),
        p.body && h('div', { fontSize: 12.5, fontWeight: 500, lineHeight: 1.25, color: c.muted }, p.body)));
    return [page(formats.a4sheet, c.white, 10, { justifyContent: 'space-between' },
      head(t, o, t.anketa, 'Tri pyetje, pa emër. Nuk ka përgjigje të gabuar.'),
      h('div', { flexDirection: 'column', gap: 2 }, question(1, t.pyetja), ruled(2)),
      h('div', { flexDirection: 'column', gap: 9 },
        question(2, 'Cilat nga këto do t’i bëje të parat?', `Deri në ${MAX}`),
        ...policiesOf(t).map(policy),
        h('div', { gap: 12, alignItems: 'flex-end' }, box(), h('div', { fontSize: 16, fontWeight: 700, flexShrink: 0 }, 'Tjetër:'), h('div', { flexGrow: 1, height: 22, borderBottom: '2px solid #9a9a94' }))),
      h('div', { flexDirection: 'column', gap: 2 }, question(3, 'Çfarë nuk do të funksiononte këtu? Ku duhet filluar?'), ruled(2)),
      h('div', { flexDirection: 'column', gap: 9, paddingTop: 10, borderTop: `3px solid ${c.ink}` },
        h('div', { justifyContent: 'space-between' }, choice('Mosha', ['Nën 25', '25–39', '40–64', '65+']), choice('Gjinia', ['Grua', 'Burrë', 'Tjetër'])),
        h('div', { alignItems: 'flex-end', gap: 10, fontSize: 14, fontWeight: 700 }, 'Lagjja ose fshati', h('div', { width: 270, height: 22, borderBottom: '2px solid #9a9a94' }), h('div', { fontSize: 12, fontWeight: 500, color: c.muted }, 'Mos shkruaj emër, telefon ose adresë.')),
        imprint(t, 11, c.ink)),
    )];
  },
};

export const tallyA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'politikat', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (_x, t, o) => {
    // 760 px inside the margins, less the table's border: the policy, a column per person, the total.
    const CELL = 22, TOTAL = 64, NAME = 754 - PEOPLE * CELL - TOTAL;
    const row = (name: string, cells: string[], total: string, height: number, isHead = false): El => h('div', { height, borderBottom: `2px solid ${c.ink}`, background: isHead ? c.soft : c.white },
      h('div', { width: NAME, boxSizing: 'border-box', padding: '0 8px', alignItems: 'center', flexShrink: 0, fontSize: 12.5, fontWeight: 700, lineHeight: 1.15 }, name),
      ...cells.map((x, i) => h('div', { width: CELL, boxSizing: 'border-box', flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderLeft: `${i % 5 ? 1 : 2}px solid ${i % 5 ? '#9a9a94' : c.ink}`, fontSize: 10, fontWeight: 700 }, x)),
      h('div', { width: TOTAL, boxSizing: 'border-box', flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderLeft: `2px solid ${c.ink}`, fontSize: 12, fontWeight: 700 }, total));
    const empty = Array.from({ length: PEOPLE }, () => '');
    const blank = (label: string, width: number) => h('div', { alignItems: 'flex-end', gap: 8, fontSize: 14, fontWeight: 700 }, label, h('div', { width, height: 24, borderBottom: '2px solid #9a9a94' }));
    return [page(formats.a4sheet, c.white, 10, { justifyContent: 'space-between' },
      head(t, o, 'Përmbledhja e përgjigjeve', `Një kolonë për çdo pyetësor: shëno X te politikat që zgjodhi. Në fund numëro X-et e çdo rreshti. Një fletë mban ${PEOPLE} veta.`),
      h('div', { justifyContent: 'space-between' }, blank('Lagjja', 230), blank('Data', 120), blank('Fleta nr.', 70)),
      h('div', { flexDirection: 'column', border: `3px solid ${c.ink}`, borderBottom: `1px solid ${c.ink}` },
        row('Politika', empty.map((_, i) => String(i + 1)), 'Gjithsej', 30, true),
        ...policiesOf(t).map((p, i) => row(`${i + 1}. ${p.title}`, empty, '', 44)),
        row('Tjetër', empty, '', 44)),
      h('div', { flexDirection: 'column', gap: 2 }, h('div', { fontFamily: display, fontSize: 20, fontWeight: 700 }, 'Çfarë u përsërit te përgjigjet me shkrim'), ruled(6)),
      h('div', { flexDirection: 'column', gap: 6, paddingTop: 10, borderTop: `3px solid ${c.ink}` },
        h('div', { fontSize: 12.5, fontWeight: 600, lineHeight: 1.35, color: c.muted }, 'Kjo tregon çfarë thanë njerëzit që u pyetën, jo gjithë bashkia. Kur e tregon rezultatin, thuaj sa veta u pyetën, ku dhe kur.'),
        imprint(t, 11, c.ink)),
    )];
  },
};

export const surveyGuide: TextDesign = {
  fields: ['emri', 'pyetja', 'politikat'],
  text: (_x, t) => {
    const n = policiesOf(t).length;
    return [
      `Si bëhet anketa · ${t.emri}`,
      '',
      'Për çfarë shërben: politikat dalin nga të dhënat. Anketa tregon a u duken banorëve të duhurat dhe çfarë mungon.',
      '',
      'Para se të dalësh',
      '• Printo një Pyetësor për person dhe një Përmbledhje për çdo 20 veta.',
      '• Printoji të gjitha me të njëjtat politika, në të njëjtën radhë. Po i ndryshove, nis një përmbledhje të re.',
      '• Zgjidh disa vende dhe orë të ndryshme: treg, shkollë, stacion, pallate, fshatra. Një vend i vetëm jep një lloj përgjigjeje.',
      '',
      'Si pyet',
      '„Mirëdita! Po pyesim banorët çfarë duhet bërë e para këtu. Janë tri pyetje, pa emër. Keni pak minuta?”',
      `1. „${lines(t.pyetja).join(' ')}” Pyete para se t’i tregosh politikat dhe shkruaje me fjalët e tij ose të saj.`,
      `2. Trego listën. Zgjidhen deri në ${MAX}.${n > 1 ? ` Po ia lexove me zë, nis çdo herë nga një numër tjetër (1 deri në ${n}): e para në listë zgjidhet më shpesh.` : ''}`,
      '3. Pyet çfarë nuk do të funksiononte dhe ku duhet filluar.',
      '',
      'Mos',
      '• Mos sugjero përgjigje dhe mos mbro asnjë politikë.',
      '• Mos shkruaj emra, telefona ose adresa në pyetësor. Kush do të kontaktohet, shkruhet te Fleta e regjistrimit, veç.',
      '• Mos pyet fëmijë pa prindin.',
      '',
      'Pas anketës',
      '• Hidh çdo pyetësor në një kolonë të Përmbledhjes dhe numëro rreshtat.',
      '• Shiko moshën, gjininë dhe lagjen: kush mungon? Shko e pyet edhe ata.',
      '• Lexo përgjigjet me shkrim: aty del çfarë nuk është në listë.',
      '• Thuaj gjithmonë sa veta u pyetën, ku dhe kur. Nuk është sondazh përfaqësues.',
    ].join('\n');
  },
};
