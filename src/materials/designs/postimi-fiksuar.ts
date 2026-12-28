/**
 * The text of the post pinned at the top of the bashki's Facebook, WhatsApp or Telegram group: what the group is,
 * the city's problems each with our policy, how to help (with links), the group's rules and the hashtags. Built from the
 * same texts as the other materials; the editor also lets people change the whole text directly.
 */
import { lines, pairsOf, siteUrl, type TextDesign } from '../kit.ts';

/** berat-plus → BeratPlus, malesi-e-madhe → MalesiEMadhe. */
const tag = (slug: string) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const sentence = (s: string) => s.replace(/^./, (a) => a.toUpperCase());

export const pinnedPost: TextDesign = {
  fields: ['emri', 'slogani', 'mungesat', 'propozimet', 'burimet'],
  text: (x, t) => [
    `📌 Plani27 · ${t.emri}`,
    '',
    `Ky është grupi i Plani27 për bashkinë ${t.emri}: një fushatë komunitare, pa parti, për zgjedhjet vendore 2027. ${sentence(lines(t.slogani).join(' '))}`,
    ...pairsOf(t).flatMap((p) => ['', ...(p.value ? [`🔴 ${p.value} ${p.text}`] : []), ...(p.policy ? [`✅ Propozojmë: ${p.policy}`] : [])]),
    ...(t.burimet.trim() ? ['', `Burimi: ${lines(t.burimet).join(' ')}`] : []),
    '',
    'Si të ndihmosh:',
    `→ Raporto një problem të lagjes: ${x.reportUrl}`,
    `→ Lexo të gjitha politikat, me arsyet: ${siteUrl(`${x.slug}/`)}`,
    `→ Bëhu vullnetar: ${siteUrl('fushata/vullnetaret/')}`,
    `→ Merr materialet (programi, poster, fletëpalosje): ${siteUrl(`fushata/materiale/?bashkia=${x.slug}`)}`,
    '',
    'Rregullat e grupit: fakte me burim, pa sharje, pa fushatë për parti ose kandidatë.',
    '',
    `#Plani27 #${tag(x.slug)}2027 #JipniDoreheqjen`,
  ].join('\n'),
};
