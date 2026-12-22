/**
 * Comparison of the 61 old bashki for the landing page (#krahasimi): AMVV's performance indicators for 2024
 * (data/sources/amvv/smp-2024.csv, read from the SMP 2024 report by data/sources/amvv/smp.py), its size classes
 * (klasifikimi-2024.csv) and the 2026 state transfer (data/sources/buxheti/transfertat.csv). Values are shown as
 * read; nothing is computed here.
 */
import smpCsv from '../../data/sources/amvv/smp-2024.csv?raw';
import klasCsv from '../../data/sources/amvv/klasifikimi-2024.csv?raw';
import transfCsv from '../../data/sources/buxheti/transfertat.csv?raw';
import { parseCsv } from './history.ts';
import { cities } from './cities.ts';

export interface Indicator {
  id: string;
  area: string;
  name: string;
  /** Column header in the matrix. */
  short: string;
  unit: string;
  /** Digits to show. */
  digits: number;
  /** null: the chart has no bar for this bashki (0 or not reported). */
  values: Record<string, number | null>;
  source: string;
}

const SMP_URL = 'https://qeverisjavendore.gov.al/wp-content/uploads/2025/11/SMP-2024.pdf';
const LAW_URL = 'https://spak.gov.al/wp-content/uploads/2026/06/1-Ligji-nr.-87-viti-2025-Per-buxhetin-e-vitit-2026.pdf';

export const areaLabels: Record<string, string> = {
  transfertat: 'Transferta nga shteti 2026',
  financat: 'Financat',
  stafi: 'Stafi',
  arsimi: 'Kopshte dhe çerdhe',
  mbetjet: 'Mbetjet',
  sociale: 'Shërbimet sociale',
  zjarri: 'Mbrojtja nga zjarri',
  bujqesia: 'Ujitja dhe kullimi',
  pyjet: 'Pyjet dhe kullotat',
  barazia: 'Barazia gjinore',
  integrimi: 'Integrimi evropian',
  transparenca: 'Transparenca',
};

/** Short column headers for the matrix (the full name is in the header's tooltip). */
const SHORT: Record<string, string> = {
  te_ardhurat_e_veta_per_fryme: 'Të ardhura të veta / banor', autonomia_vendore: 'Autonomia vendore',
  te_ardhurat_e_veta_ndaj_buxhetit: 'Të ardhura të veta / buxhet', perdorimi_i_te_ardhurave: 'Përdorimi i të ardhurave',
  taksa_e_pasurise_ndaj_te_ardhurave_vendore: 'Taksa e pasurisë', buxheti_per_fryme: 'Buxheti / banor',
  ekzekutimi_i_buxhetit: 'Ekzekutimi i buxhetit', investime_per_fryme: 'Investime / banor', pesha_e_investimeve: 'Investime / buxhet',
  pesha_e_personelit: 'Personeli / buxhet', pesha_e_shpenzimeve_operative: 'Shpenzime operative', pesha_e_detyrimeve_te_papaguara: 'Detyrime të papaguara',
  regjistrimi_cerdhe_publike: 'Çerdhe publike 0–3', regjistrimi_kopshte_publike: 'Kopshte publike 3–6',
  regjistrimi_kopshte_private: 'Kopshte private 3–6', regjistrimi_kopshte_gjithsej: 'Kopshte gjithsej 3–6',
  femije_per_mesues_kopshte_publike: 'Fëmijë / mësues, publike', femije_per_mesues_kopshte_private: 'Fëmijë / mësues, private',
  kanale_ujitje_funksionale: 'Kanale ujitjeje funksionale', kanale_kullimi_funksionale: 'Kanale kullimi funksionale',
  toke_bujqesore_me_kanale: 'Tokë me kanale', pyje_me_plan_mbareshtimi: 'Fond me plan mbarështimi',
  punonjes_pyjesh_per_1000_ha: 'Punonjës / 1.000 ha', zjarrfikes_per_1500_banore: 'Zjarrfikës / 1.500 banorë',
  automjete_zjarrfikese_per_10000_banore: 'Automjete / 10.000 banorë', mbetje_mbulimi_urban: 'Mbulimi urban',
  mbetje_mbulimi_rural: 'Mbulimi rural', mbetje_kg_per_banor: 'Kg / banor në vit', mbetje_kosto_e_mbuluar_nga_tarifa: 'Kosto e mbuluar nga tarifa',
  mbetje_kosto_per_ton: 'Kosto / ton', ndihma_ekonomike_perfitues_ndaj_aplikuesve: 'Ndihmë ekonomike: përfitues / aplikues',
  ndihma_ekonomike_perfitues_per_1000_njef: 'Ndihmë ekonomike / 1.000 familje', strehimi_social_miratimi: 'Strehimi social: miratime',
  qendra_sociale_per_10000_banore: 'Qendra sociale / 10.000 banorë', mkr_raste_qe_perfitojne_sherbime: 'Raste MKR me shërbim',
  pak_me_mbeshtetje_sociale: 'PAK me mbështetje', rotacioni_i_punonjesve: 'Rotacioni', stafi_i_trajnuar: 'Staf i trajnuar',
  punonjes_per_1000_banore: 'Punonjës / 1.000 banorë', gra_ne_poste_te_zgjedhura: 'Gra në poste të zgjedhura',
  gra_ne_poste_drejtuese: 'Gra drejtuese', marreveshje_nderbashkiake: 'Marrëveshje ndërbashkiake',
  projekte_be_fituar_ndaj_aplikuar: 'Projekte BE: fituar / aplikuar', publikimi_vendimeve_kb: 'Vendimet e KB',
  publikimi_pba: 'PBA', publikimi_paketes_fiskale: 'Paketa fiskale', konsultimi_publik_i_akteve: 'Konsultimi publik',
};

const indicators = new Map<string, Indicator>();
for (const r of parseCsv(smpCsv, 'smp-2024.csv')) {
  let ind = indicators.get(r.tregues);
  if (!ind) {
    const name = r.emri.replace(/\s+/g, ' ').trim();
    ind = { id: r.tregues, area: r.fusha, name, short: SHORT[r.tregues] ?? name, unit: r.njesia, digits: 0, values: {},
      source: `AMVV, SMP 2024, f. ${r.faqe}` };
    indicators.set(r.tregues, ind);
  }
  const v = r.vlera === '' ? null : Number(r.vlera);
  if (v !== null) ind.digits = Math.max(ind.digits, (r.vlera.split('.')[1] ?? '').length);
  ind.values[r.slug] = v;
}

const transfers = parseCsv(transfCsv, 'transfertat.csv');
const transfer = (id: string, short: string, name: string, col: string): Indicator => ({
  id, area: 'transfertat', name, short, unit: 'mln lekë', digits: 0,
  // thousand lek in the law; shown in million (a change of unit, not a calculation)
  values: Object.fromEntries(transfers.map((r) => [r.slug, Number(r[col]) / 1000])),
  source: 'Ligji 87/2025 për buxhetin 2026, Tab. 3',
});

export const comparison: Indicator[] = [
  ...([
    ['totali', 'Gjithsej', 'Transferta e pakushtëzuar gjithsej'],
    ['pergjithshme', 'E përgjithshme', 'Pjesa e përgjithshme (sipas formulës)'],
    ['parashkollor_mesimor', 'Arsimi parashkollor: mësues', 'Arsimi parashkollor: stafi mësimor'],
    ['parashkollor_mbeshtetes', 'Arsimi parashkollor: mbështetës', 'Arsimi parashkollor: stafi mbështetës'],
    ['parauniversitar_mbeshtetes', 'Shkollat: mbështetës', 'Arsimi parauniversitar: stafi mbështetës'],
    ['konviktet', 'Konviktet', 'Konviktet'],
    ['zjarri', 'Zjarrfikësit', 'Shërbimi i mbrojtjes nga zjarri'],
    ['sociale', 'Kujdesi social', 'Shërbimet e kujdesit social'],
    ['pyjet', 'Pyjet', 'Administrimi i pyjeve'],
    ['rruget', 'Rrugët rurale', 'Rrugët rurale'],
    ['ujitja', 'Ujitja', 'Ujitja dhe kullimi'],
    ['pagat', 'Pagat', 'Rritja e pagave'],
    ['mbetjet', 'Mbetjet', 'Menaxhimi i mbetjeve'],
  ] as const).map(([col, short, name]) => transfer(`transferta_${col}`, short, `Transferta 2026: ${name}`, `${col}_mije_lek`)),
  ...[...indicators.values()].sort((a, b) =>
    Object.keys(areaLabels).indexOf(a.area) - Object.keys(areaLabels).indexOf(b.area)),
];

export const sizeLabels: Record<string, string> = {
  "deri në 10'000": 'nën 10 mijë banorë',
  "10'000-50'000": '10–50 mijë banorë',
  "50'000-150'000": '50–150 mijë banorë',
  Tirana: 'Tirana',
};

/** Bashki of the old map with their qark and AMVV size class. */
export const bashki = (() => {
  const size = new Map(parseCsv(klasCsv, 'klasifikimi-2024.csv').map((r) => [r.slug, r.madhesia]));
  return cities.map((c) => ({ slug: c.slug, name: c.name, county: c.county, size: size.get(c.slug) ?? '' }));
})();

export const sources = { smp: SMP_URL, law: LAW_URL };
