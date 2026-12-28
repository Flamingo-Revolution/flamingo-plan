/**
 * Texts to copy, built from the same texts as the drawn materials, each changeable directly in the editor: a WhatsApp
 * message to forward, the door-to-door script for volunteers, and a press release with [brackets] to fill in.
 */
import { lines, pairsOf, policiesOf, siteUrl, type TextDesign } from '../kit.ts';
import { contactEmail } from '../../contact.ts';

const first = (s: string) => lines(s)[0] ?? '';
const lower = (s: string) => s.replace(/^./, (a) => a.toLowerCase());
const place = (s: string) => lines(s).join(', ');

export const whatsapp: TextDesign = {
  fields: ['emri', 'pyetja', 'mungesat', 'propozimet', 'slogani'],
  text: (x, t) => [
    'Përshëndetje 👋',
    '',
    t.pyetja,
    ...(first(t.mungesat) ? [`Në ${t.emri}: ${first(t.mungesat)}.`] : []),
    ...(first(t.propozimet) ? [`Ne propozojmë: ${lower(first(t.propozimet))}.`] : []),
    '',
    `Politikat për bashkinë, me arsyet dhe burimet: ${x.url}`,
    `Çfarë mungon në lagjen tënde? Na e trego: ${x.reportUrl}`,
    '',
    lines(t.slogani).join(' '),
    'Ndaje me fqinjët dhe me grupin e lagjes 🙏',
  ].join('\n'),
};

export const doorScript: TextDesign = {
  fields: ['emri', 'pyetja', 'mungesat', 'propozimet', 'burimet', 'takimi', 'data', 'ora', 'vendi'],
  text: (x, t) => [
    `Skripti derë më derë · Plani27 · ${t.emri}`,
    'Rreth dy minuta për derë. Fol pak, dëgjo shumë.',
    '',
    '1. Prezantohu',
    `„Mirëdita! Jam [emri yt], vullnetar/e i Plani27 këtu në ${t.emri}. Po flasim me fqinjët për lagjen, jo për parti.”`,
    '',
    '2. Pyet',
    `„${t.pyetja}”`,
    'Dëgjo deri në fund. Mos debato. Shëno çfarë thotë.',
    ...(first(t.mungesat) ? ['', '3. Trego një fakt', `„Në ${t.emri}: ${first(t.mungesat)}.”`, ...(first(t.burimet) ? [`Nëse të pyesin nga e di: ${lines(t.burimet).join(' ')}.`] : [])] : []),
    ...(first(t.propozimet) ? ['', '4. Çfarë propozojmë', `„${first(t.propozimet)}.”`,
      ...(pairsOf(t).length > 1 ? ['Nëse e shqetëson diçka tjetër:', ...pairsOf(t).slice(1).map((p) => `• ${[p.value && `${p.value} ${p.text}`, p.policy].filter(Boolean).join(' → ')}`)] : []),
      'Mos premto data ose shuma që nuk janë në program.'] : []),
    '',
    '5. Kërko një hap',
    `• Ta raportojë problemin: ${x.reportUrl} (ose QR-ja në fletëpalosje)`,
    `• Të vijë në takim: ${t.takimi}, ${t.data}, ora ${t.ora}, ${place(t.vendi)}`,
    `• Të bëhet vullnetar/e: ${siteUrl('fushata/vullnetaret/')}`,
    '',
    '6. Lër fletëpalosjen. Nëse nuk hap njeri, vari varësen e derës.',
    '',
    'Pas çdo dere shëno: adresa · hapi apo jo · çfarë tha · a do që ta kontaktojmë (vetëm me pëlqimin e vet, në fletën e regjistrimit).',
    'Mos: hyr në shtëpi, debato për parti, premto gjëra që nuk varen nga ne, bëj foto pa leje.',
  ].join('\n'),
};

export const pressRelease: TextDesign = {
  fields: ['emri', 'mungesat', 'politikat', 'burimet'],
  text: (x, t) => [
    'NJOFTIM PËR SHTYP',
    `${t.emri}, [data]`,
    '',
    first(t.mungesat) ? `${t.emri}: ${first(t.mungesat)}` : `${t.emri}: çfarë i mungon bashkisë`,
    '',
    `Plani27, një fushatë komunitare për zgjedhjet vendore 2027, publikon politikat që propozon për bashkinë ${t.emri}. Çdo politikë niset nga një problem që tregojnë të dhënat publike, me burimin pranë.`,
    ...(lines(t.mungesat).length ? ['', 'Çfarë tregojnë të dhënat:', ...lines(t.mungesat).map((l) => `• ${l}`), ...(t.burimet.trim() ? [`Burimi: ${lines(t.burimet).join(' ')}`] : [])] : []),
    ...(policiesOf(t).length ? ['', 'Çfarë propozojmë:', ...policiesOf(t).slice(0, 6).map((p, i) => `${i + 1}. ${p.title}${p.body && `. ${p.body}`}`)] : []),
    '',
    '„[Citim nga koordinatori/ja vendor/e.]”',
    '',
    `Programi i plotë, me arsyet, burimet dhe të dhënat: ${x.url}`,
    `Banorët mund të raportojnë problemet e lagjes: ${x.reportUrl}`,
    '',
    `Kontakt: [emri, telefoni] · ${contactEmail}`,
    '',
    'Rreth Plani27: fushatë komunitare që nis nga të dhënat publike dhe nga problemet që raportojnë banorët, dhe propozon politika për çdo bashki.',
  ].join('\n'),
};
