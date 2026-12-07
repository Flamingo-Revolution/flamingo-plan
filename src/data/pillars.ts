/**
 * The seven pillars Tirana27 measures: services a household should reach on foot. Each has an OpenStreetMap rule,
 * a walking distance (straight line) and a weight in the unit index. Used by scripts/build-data.ts and the site.
 */
export type Tags = Record<string, string | undefined>;
export type PillarKey = 'kopshte' | 'shkolla' | 'shendeti' | 'gjelberim' | 'loje' | 'transport' | 'kulture';

export interface Pillar {
  label: string;
  short: string;
  /** What is counted, in plain words. */
  hint: string;
  /** Straight-line distance in metres counted as "within walking distance". */
  walkM: number;
  /** Minutes on foot, as shown on the site. */
  minutes: number;
  weight: number;
  color: string;
  match: (t: Tags) => boolean;
}

const any = (v: string | undefined, list: string[]) => !!v && list.includes(v);

export const pillars: Record<PillarKey, Pillar> = {
  kopshte: {
    label: 'Çerdhe & kopshte', short: 'Kopshte', hint: 'Çerdhe, kopshte dhe qendra për fëmijë 0–6 vjeç.',
    walkM: 600, minutes: 8, weight: 1.2, color: '#ff69b8',
    match: (t) => any(t.amenity, ['kindergarten', 'childcare']),
  },
  shkolla: {
    label: 'Shkolla', short: 'Shkolla', hint: 'Shkolla 9-vjeçare dhe të mesme, publike e private.',
    walkM: 1000, minutes: 13, weight: 1, color: '#ef537d',
    match: (t) => t.amenity === 'school',
  },
  shendeti: {
    label: 'Shëndeti', short: 'Shëndet', hint: 'Qendra shëndetësore, klinika, mjekë, spitale dhe farmaci.',
    walkM: 800, minutes: 10, weight: 1.2, color: '#71b7da',
    match: (t) => any(t.amenity, ['clinic', 'doctors', 'hospital', 'pharmacy']) || any(t.healthcare, ['centre', 'clinic', 'doctor', 'hospital', 'pharmacy']),
  },
  gjelberim: {
    label: 'Parqe & lulishte', short: 'Gjelbërim', hint: 'Parqe dhe lulishte publike, të arritshme nga skaji.',
    walkM: 500, minutes: 6, weight: 1.2, color: '#3f9b6b',
    match: (t) => any(t.leisure, ['park', 'garden']) && t.access !== 'private',
  },
  loje: {
    label: 'Lojë & sport', short: 'Lojë', hint: 'Kënde lojërash, fusha sportive, palestra në natyrë dhe qendra sportive.',
    walkM: 500, minutes: 6, weight: 1, color: '#f2a93b',
    match: (t) => any(t.leisure, ['playground', 'pitch', 'sports_centre', 'fitness_station', 'track']) && t.access !== 'private',
  },
  transport: {
    label: 'Transport publik', short: 'Autobus', hint: 'Stacione autobusi të urbanit dhe të linjave periferike.',
    walkM: 400, minutes: 5, weight: 1.2, color: '#5a6bd6',
    match: (t) => t.highway === 'bus_stop' || (t.public_transport === 'platform' && t.bus !== 'no') || t.amenity === 'bus_station',
  },
  kulture: {
    label: 'Kulturë & komunitet', short: 'Kulturë', hint: 'Biblioteka, qendra komunitare, teatro, kinema, galeri dhe muze.',
    walkM: 1200, minutes: 15, weight: 0.8, color: '#9b6bd6',
    match: (t) => any(t.amenity, ['library', 'community_centre', 'social_centre', 'theatre', 'arts_centre', 'cinema']) || t.tourism === 'museum',
  },
};

export const pillarKeys = Object.keys(pillars) as PillarKey[];
