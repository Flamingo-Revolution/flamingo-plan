/**
 * Texts to copy, built from the same texts as the drawn materials, each changeable directly in the editor: a WhatsApp
 * message to forward, the door-to-door script for volunteers, and a press release with [brackets] to fill in.
 */
import { lines, siteUrl, type TextDesign } from '../kit.ts';
import { contactEmail } from '../../contact.ts';

const first = (s: string) => lines(s)[0] ?? '';
const lower = (s: string) => s.replace(/^./, (a) => a.toLowerCase());
const place = (s: string) => lines(s).join(', ');

export const whatsapp: TextDesign = {
  fields: ['emri', 'pyetja', 'mungesat', 'slogani'],
  text: (x, t) => [
    'Përshëndetje 👋',
    '',
    t.pyetja,
    ...(first(t.mungesat) ? [`Në ${t.emri}, ${first(t.mungesat)}.`] : []),
    '',
    `Plani27 ka bërë hartën e shërbimeve për çdo lagje të ${t.emri}: ${x.url}`,
    `Shiko lagjen tënde dhe raporto çfarë mungon: ${x.reportUrl}`,
    '',
    lines(t.slogani).join(' '),
    'Ndaje me fqinjët dhe me grupin e lagjes 🙏',
  ].join('\n'),
};

export const doorScript: TextDesign = {
  fields: ['emri', 'pyetja', 'mungesat', 'propozimet', 'takimi', 'data', 'ora', 'vendi'],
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
    ...(first(t.mungesat) ? ['', '3. Trego një fakt', `„Sipas hartës sonë, në ${t.emri} ${lower(first(t.mungesat))}.”`] : []),
    ...(first(t.propozimet) ? ['', '4. Çfarë propozojmë', `„${first(t.propozimet)}.”`] : []),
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
  fields: ['emri', 'mungesat', 'propozimet'],
  text: (x, t) => [
    'NJOFTIM PËR SHTYP',
    `${t.emri}, [data]`,
    '',
    first(t.mungesat) ? `${t.emri}: ${first(t.mungesat)}` : `${t.emri}: çfarë i mungon bashkisë`,
    '',
    `Plani27, një fushatë komunitare për zgjedhjet vendore 2027, publikon hartën e shërbimeve të bashkisë ${t.emri}: ku banorët nuk kanë kopsht, shkollë, qendër shëndetësore, gjelbërim, kënd lojërash, transport ose kulturë brenda distancës në këmbë.`,
    ...(lines(t.mungesat).length ? ['', 'Sipas hartës:', ...lines(t.mungesat).map((l) => `• ${l}`)] : []),
    '',
    `Bashkia ${t.emri} renditet e ${x.rank}-ta nga ${x.rankOf} për mbulimin me shërbime (${x.index}/100).`,
    ...(lines(t.propozimet).length ? ['', 'Çfarë propozojmë:', ...lines(t.propozimet).map((p, i) => `${i + 1}. ${p}`)] : []),
    '',
    '„[Citim nga koordinatori/ja vendor/e.]”',
    '',
    `Harta dhe të dhënat për çdo lagje: ${x.url}`,
    `Banorët mund të raportojnë problemet e lagjes: ${x.reportUrl}`,
    '',
    `Kontakt: [emri, telefoni] · ${contactEmail}`,
    '',
    'Rreth Plani27: fushatë komunitare që mat sa larg janë shërbimet bazë nga banesat në çdo bashki dhe mbledh nga banorët çfarë mungon. Të dhënat e hartës: © OpenStreetMap contributors (ODbL).',
  ].join('\n'),
};
