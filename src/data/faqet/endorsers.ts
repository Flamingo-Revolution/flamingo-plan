/**
 * Mbështetësit (endorsers): the parties and movements invited to take the Flamingo plan into their programme for 2027,
 * shown on the landing page. `accepted` is the date (YYYY-MM-DD) they accepted it publicly and `source` the public
 * statement; until then a party is only invited. Add a party here to list it; the page sorts the list alphabetically.
 */
export interface Endorser { name: string; kind: 'parti' | 'lëvizje'; accepted?: string; source?: string }

const list: Endorser[] = [
  { name: 'Flamingo Revolution', kind: 'lëvizje' },
  { name: 'Flamingo Revolution Diaspora', kind: 'lëvizje' },
  { name: 'Lëvizja Bashkë', kind: 'parti' },
  { name: 'Partia Mundësia', kind: 'parti' },
  { name: 'Shqipëria Bëhet', kind: 'parti' },
  { name: 'Lëvizja për Zhvillim Kombëtar', kind: 'parti' },
];

/** Shown in alphabetical order (Albanian collation), whatever the order above. */
export const endorsers = [...list].sort((a, b) => a.name.localeCompare(b.name, 'sq'));
