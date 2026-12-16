/**
 * Qytetarët: the groups of residents compared on /qytetaret/. Each profile weights the mapped services by how much that
 * group relies on them; its score is the weighted mean of a bashki's access (share of homes within walking distance).
 * Needs the map does not measure (rent, jobs, universities) are listed under `missing`, not guessed.
 */
import type { Access } from './cities.ts';
import type { PillarKey } from './pillars.ts';

export type ProfileKey = 'studente' | 'cift' | 'femije' | 'nxenes' | 'moshuar' | 'punetor';

export interface Profile {
  label: string;
  /** Short column heading. */
  short: string;
  who: string;
  /** Weight of each service for this group; services left out count 0. */
  weights: Partial<Record<PillarKey, number>>;
  missing: string;
}

export const profiles: Record<ProfileKey, Profile> = {
  studente: {
    label: 'Studentët', short: 'Studentë', who: '18–25 vjeç, shpesh me qira, pa makinë.',
    weights: { transport: 3, kulture: 2, loje: 1, shendeti: 1 },
    missing: 'Qiraja, konviktet dhe afërsia me universitetin.',
  },
  cift: {
    label: 'Çifti i ri', short: 'Çift i ri', who: 'Dy të rinj që punojnë dhe mendojnë të rrinë apo të ikin.',
    weights: { transport: 2, gjelberim: 2, loje: 1, kulture: 1, shendeti: 1, kopshte: 1 },
    missing: 'Çmimi i banesës dhe vendet e punës.',
  },
  femije: {
    label: 'Familja me fëmijë të vegjël', short: 'Fëmijë 0–6', who: 'Prindër me fëmijë në çerdhe ose kopsht.',
    weights: { kopshte: 3, gjelberim: 2, loje: 2, shendeti: 2 },
    missing: 'Vendet e lira dhe orari i kopshteve.',
  },
  nxenes: {
    label: 'Familja me nxënës', short: 'Nxënës', who: 'Fëmijë 6–18 vjeç që shkojnë vetë në shkollë.',
    weights: { shkolla: 3, loje: 2, transport: 1, kulture: 1 },
    missing: 'Klasat me dy turne dhe cilësia e mësimit.',
  },
  moshuar: {
    label: 'Të moshuarit', short: 'Të moshuar', who: 'Pensionistë, shpesh vetëm, që lëvizin në këmbë.',
    weights: { shendeti: 3, gjelberim: 2, transport: 2, kulture: 1 },
    missing: 'Trotuaret, shkallët dhe kujdesi në shtëpi.',
  },
  punetor: {
    label: 'Punëtori që udhëton', short: 'Punëtorë', who: 'Punon larg shtëpisë, me turne, pa makinë.',
    weights: { transport: 3, shendeti: 1, kopshte: 1 },
    missing: 'Linjat, orari dhe çmimi i autobusit; vendet e punës.',
  },
};

export const profileKeys = Object.keys(profiles) as ProfileKey[];

/** A group's coverage in a bashki: the weighted mean of its services' access, 0–100. */
export const profileScore = (access: Access, key: ProfileKey) => {
  const w = Object.entries(profiles[key].weights) as [PillarKey, number][];
  return w.reduce((s, [k, x]) => s + access[k] * x, 0) / w.reduce((s, [, x]) => s + x, 0);
};

export const profileScores = (access: Access) =>
  Object.fromEntries(profileKeys.map((k) => [k, profileScore(access, k)])) as Record<ProfileKey, number>;
