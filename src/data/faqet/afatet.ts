/**
 * Dates of the 9 May 2027 local elections, counted back from election day as the Electoral Code sets them
 * (KQZ text consolidated to February 2025). Parliament amended the Code on 21 December 2026: check the day
 * counts used on the landing page (#pyetje) against the new text once published.
 */
const electionDay = '2027-05-09';
const months = ['janar', 'shkurt', 'mars', 'prill', 'maj'];
/** The date so many days before election day: `iso` for the machine, `label` as people write it ("28 shkurt"). */
export const dayBefore = (days: number) => {
  const d = new Date(Date.parse(electionDay) - days * 86_400_000);
  return { iso: d.toISOString().slice(0, 10), label: `${d.getUTCDate()} ${months[d.getUTCMonth()]}` };
};
