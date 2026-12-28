/**
 * The legal deadlines of the 9 May 2027 local elections, counted back from election day as the Electoral Code sets them
 * (KQZ text consolidated to February 2025). Parliament amended the Code on 21 December 2026: check every entry against
 * the new text once published.
 */
export const electionDay = '2027-05-09';
export const codeUrl = 'https://kqz.gov.al/pdf/kodi-zgjedhor.pdf';

/** `days` before election day; `key`: a deadline a candidate loses the race by missing. */
const rules: { days: number; title: string; text: string; article: string; key?: boolean }[] = [
  { days: 100, title: 'Formulari i nënshkrimeve', text: 'Deri këtë ditë KQZ-ja miraton dhe jep formularin për mbledhjen e nënshkrimeve.', article: '71' },
  { days: 75, title: 'Regjistrohen partitë', text: 'Dita e fundit që një parti të kërkojë regjistrimin në KQZ.', article: '64', key: true },
  { days: 70, title: 'Regjistrohet komiteti nismëtar', text: 'Për kandidatët e pavarur: të paktën 9 zgjedhës të zonës, që mbledhin nënshkrimet.', article: '70', key: true },
  { days: 50, title: 'Propozohet kandidati i pavarur', text: 'Për kryetar bashkie duhen nënshkrimet e 1% të zgjedhësve, dhe jo më pak se 50.', article: '70', key: true },
  { days: 35, title: 'Vendet për afishim', text: 'Deri këtë ditë kryetari i bashkisë cakton vendet publike për materialet e fushatës.', article: '79' },
  { days: 30, title: 'Nis fushata zyrtare', text: 'Mbyllet 24 orë para ditës së zgjedhjeve; 8 dhe 9 maji janë heshtje zgjedhore.', article: '77' },
  { days: 0, title: 'Dita e zgjedhjeve', text: 'Votohet për kryetarët dhe këshillat e 46 bashkive.', article: '' },
];
const months = ['janar', 'shkurt', 'mars', 'prill', 'maj'];
/** The date so many days before election day: `iso` for the machine, `label` as people write it ("28 shkurt"). */
export const dayBefore = (days: number) => {
  const d = new Date(Date.parse(electionDay) - days * 86_400_000);
  return { iso: d.toISOString().slice(0, 10), label: `${d.getUTCDate()} ${months[d.getUTCMonth()]}` };
};
export const deadlines = rules.map((r) => ({ ...r, ...dayBefore(r.days) }));
