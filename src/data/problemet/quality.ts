/**
 * What the team checks on the ground about a service from OpenStreetMap: whether it works, and how good it is. Entered
 * in the Shërbimet tab of the data workbook or accepted from an expert in the reports workbook (scripts/editorial.ts), applied to the access figures by
 * scripts/local_elections/osm.py and to the map by src/components/AccessMap.astro.
 */
export type ServiceState = 'funksionon' | 'nuk-funksionon' | 'nuk-ekziston';
export type Quality = 'e-mire' | 'mesatare' | 'e-dobet';

/**
 * `funksionon`: it is there and open. `nuk-funksionon`: it is there but closed, abandoned or unusable, so it does not
 * count as access; it stays on the map. `nuk-ekziston`: OpenStreetMap is wrong, so it is left out everywhere.
 */
export const states: Record<ServiceState, { label: string; sheet: string }> = {
  funksionon: { label: 'Funksionon', sheet: 'funksionon' },
  'nuk-funksionon': { label: 'Nuk funksionon', sheet: 'nuk funksionon' },
  'nuk-ekziston': { label: 'Nuk ekziston', sheet: 'nuk ekziston' },
};

/** Score: the weight of a home's best rated service within walking distance in the quality figure (0–100). */
export const qualities: Record<Quality, { label: string; sheet: string; score: number }> = {
  'e-mire': { label: 'E mirë', sheet: 'e mirë', score: 1 },
  mesatare: { label: 'Mesatare', sheet: 'mesatare', score: 0.6 },
  'e-dobet': { label: 'E dobët', sheet: 'e dobët', score: 0.3 },
};
