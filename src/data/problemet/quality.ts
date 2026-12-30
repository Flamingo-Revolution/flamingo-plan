/**
 * What the team checks on the ground about a service from OpenStreetMap: whether it works, and how good it is. Entered
 * as `services` of a city in data/editorial/sheets.json, applied to the access figures by
 * scripts/local_elections/osm.py and to the map by src/components/AccessMap.astro.
 */
export type ServiceState = 'funksionon' | 'nuk-funksionon' | 'nuk-ekziston';
export type Quality = 'e-mire' | 'mesatare' | 'e-dobet';

/**
 * `funksionon`: it is there and open. `nuk-funksionon`: it is there but closed, abandoned or unusable, so it does not
 * count as access; it stays on the map. `nuk-ekziston`: OpenStreetMap is wrong, so it is left out everywhere.
 */
export const states: Record<ServiceState, { label: string }> = {
  funksionon: { label: 'Funksionon' },
  'nuk-funksionon': { label: 'Nuk funksionon' },
  'nuk-ekziston': { label: 'Nuk ekziston' },
};

/** Score: the weight of a home's best rated service within walking distance in the quality figure (0–100). */
export const qualities: Record<Quality, { label: string; score: number }> = {
  'e-mire': { label: 'E mirë', score: 1 },
  mesatare: { label: 'Mesatare', score: 0.6 },
  'e-dobet': { label: 'E dobët', score: 0.3 },
};
