/**
 * The program layer: one commitment per pillar, written by the team. The findings next to them are computed from
 * the data (src/data/units.json), so they update when the data is refreshed; the commitments do not.
 *
 * Status `draft` shows a "Draft" label on the site. Change it to `final` once the team has agreed the text.
 */
import type { PillarKey } from './pillars.ts';

export interface Commitment {
  status: 'draft' | 'final';
  title: string;
  body: string;
  /** A measurable target, checked against the same metric in 2031. */
  target: string;
}

export const program: Record<PillarKey, Commitment> = {
  kopshte: {
    status: 'draft',
    title: 'Një kopsht publik në çdo lagje',
    body: 'Çerdhet dhe kopshtet janë kompetencë e drejtpërdrejtë e bashkisë. Prioritet kanë njësitë ku shumica e familjeve nuk kanë asnjë kopsht brenda 8 minutash në këmbë.',
    target: '90% e banesave brenda 600 m nga një çerdhe ose kopsht.',
  },
  shkolla: {
    status: 'draft',
    title: 'Shkolla afër, rrugë e sigurt deri atje',
    body: 'Mbulimi me shkolla në qytet është i lartë; mungesa është në fshatrat e ish-komunave. Aty ku ndërtimi nuk justifikohet, transporti shkollor falas dhe i sigurt.',
    target: 'Çdo nxënës brenda 1 km nga shkolla ose me transport shkollor të garantuar.',
  },
  shendeti: {
    status: 'draft',
    title: 'Ambulanca dhe farmaci në çdo njësi',
    body: 'Qendrat shëndetësore të kujdesit parësor janë pika e parë e kontaktit. Në njësitë rurale pa ambulancë: pika shëndetësore me orar fiks dhe mjek familjeje që vjen sipas grafikut.',
    target: '85% e banesave brenda 800 m nga një qendër shëndetësore ose farmaci.',
  },
  gjelberim: {
    status: 'draft',
    title: 'Lulishte brenda 6 minutash',
    body: 'Parqet e mëdha nuk mjaftojnë: lagjet e dendura kanë nevojë për lulishte të vogla. Hapësirat publike të zëna, oborret e pallateve dhe truallet bosh të bashkisë kthehen në gjelbërim.',
    target: '85% e banesave brenda 500 m nga një park ose lulishte publike.',
  },
  loje: {
    status: 'draft',
    title: 'Kënd lojërash për çdo pallat e fshat',
    body: 'Kënde lojërash dhe fusha sportive të hapura, të mirëmbajtura dhe pa pagesë, të ndërtuara bashkë me banorët e lagjes.',
    target: '90% e banesave brenda 500 m nga një kënd lojërash ose fushë sportive.',
  },
  transport: {
    status: 'draft',
    title: 'Autobus deri në çdo fshat',
    body: 'Linjat e urbanit mbulojnë qytetin, por shumë fshatra të Tiranës nuk kanë asnjë stacion. Linja periferike me orar të publikuar, të lidhura me biletën e urbanit.',
    target: '90% e banesave brenda 400 m nga një stacion autobusi.',
  },
  kulture: {
    status: 'draft',
    title: 'Biblioteka dhe qendra komunitare jashtë qendrës',
    body: 'Kultura është përqendruar në qendër. Shkollat dhe godinat e ish-komunave mund të hapen pasdite si biblioteka dhe qendra komunitare.',
    target: 'Një bibliotekë ose qendër komunitare në secilën nga 24 njësitë.',
  },
};
