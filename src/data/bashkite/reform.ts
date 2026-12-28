/**
 * The territorial reform voted by the Assembly on 9 October 2026: 61 bashki become 46. Fifteen bashki join a
 * neighbour in the same qark; the change is expected to apply from the 2027 local elections.
 * Constants only, with no imports, so cities.ts can build the merged ("Plus") bashki from it. Helpers: merger.ts.
 */
export const reform = {
  voted: '9 tetor 2026',
  before: 61,
  after: 46,
  /** The 2027 local elections are held on the new map: the 46 bashki elect their mayors and councils. */
  applies: 'me zgjedhjet vendore të 2027',
  sources: [
    { label: 'BoldNews, 9 tetor 2026', url: 'https://boldnews.al/2026/10/09/miratohet-reforma-territoriale-shkrihen-15-bashki/' },
    { label: 'Vizion Plus, 9 tetor 2026', url: 'https://www.vizionplus.tv/harta-e-re-territoriale-cilat-bashki-zhduken-dhe-si-ndryshon-ndarja-e-shqiperise/' },
  ],
};

/** Absorbed bashki → the bashki that receives it (BoldNews gives the direction of each). */
export const mergedInto: Record<string, string> = {
  rrogozhine: 'kavaje',
  'fushe-arrez': 'puke',
  klos: 'mat',
  dimal: 'berat',
  polican: 'berat',
  cerrik: 'elbasan',
  belsh: 'elbasan',
  prrenjas: 'librazhd',
  patos: 'fier',
  divjake: 'lushnje',
  memaliaj: 'tepelene',
  kelcyre: 'permet',
  libohove: 'gjirokaster',
  selenice: 'vlore',
  maliq: 'korce',
};

/** Slug and name of the merged bashki a receiving one becomes: Kavajë → kavaje-plus, "Kavajë+". */
export const plusSlug = (receiver: string) => `${receiver}-plus`;
/** Shown with a + after the receiver's name, so lists stay compact: "Berat+". */
export const plusName = (receiver: string) => `${receiver}+`;
export const isPlus = (slug: string) => slug.endsWith('-plus');
/** The old bashki that make up a Plus one, receiver first; [] for any other slug. */
export const partsOf = (slug: string): string[] => {
  if (!isPlus(slug)) return [];
  const r = slug.slice(0, -'-plus'.length);
  return [r, ...Object.keys(mergedInto).filter((s) => mergedInto[s] === r)];
};
export const receiverSlugs = [...new Set(Object.values(mergedInto))];
