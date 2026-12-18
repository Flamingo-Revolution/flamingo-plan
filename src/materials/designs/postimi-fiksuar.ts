/**
 * The text of the post pinned at the top of the bashki's Facebook, WhatsApp or Telegram group: what the group is,
 * what the city lacks, what we propose, how to help (with links), the group's rules and the hashtags. Built from the
 * same texts as the other materials; the editor also lets people change the whole text directly.
 */
import { lines, siteUrl, type TextDesign } from '../kit.ts';

/** berat-plus → BeratPlus, malesi-e-madhe → MalesiEMadhe. */
const tag = (slug: string) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const sentence = (s: string) => s.replace(/^./, (a) => a.toUpperCase());

export const pinnedPost: TextDesign = {
  fields: ['emri', 'slogani', 'mungesat', 'propozimet'],
  text: (x, t) => [
    `📌 Plani27 · ${t.emri}`,
    '',
    `Ky është grupi i Plani27 për bashkinë ${t.emri}: një fushatë komunitare, pa parti, për zgjedhjet vendore 2027. ${sentence(lines(t.slogani).join(' '))}`,
    ...(lines(t.mungesat).length ? ['', `Çfarë mungon sot në ${t.emri}:`, ...lines(t.mungesat).map((l) => `• ${l}`)] : []),
    ...(lines(t.propozimet).length ? ['', 'Çfarë propozojmë:', ...lines(t.propozimet).map((p, i) => `${i + 1}. ${p}`)] : []),
    '',
    'Si të ndihmosh:',
    `→ Raporto një problem të lagjes: ${x.reportUrl}`,
    `→ Voto pikat e programit: ${siteUrl(`${x.slug}/programi/`)}`,
    `→ Bëhu vullnetar: ${siteUrl('fushata/vullnetaret/')}`,
    `→ Merr materialet (poster, fletëpalosje, distinktivë): ${siteUrl(`fushata/materiale/?bashkia=${x.slug}`)}`,
    '',
    'Rregullat e grupit: fakte me burim, pa sharje, pa fushatë për parti ose kandidatë.',
    '',
    `#Plani27 #${tag(x.slug)}2027 #LagjjaParaSloganit`,
  ].join('\n'),
};
