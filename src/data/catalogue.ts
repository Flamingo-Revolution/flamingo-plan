/**
 * The catalogue of possible interventions (rekomandimet) and the European frameworks they rest on. Plain data with no
 * build-time imports, so scripts/editorial.ts can read it under Node (the ids feed the Vlerësimet tab of the sheet).
 * How each recommendation is scored for a city is in ./recommendations.ts.
 */
import { pillars, type PillarKey } from './pillars.ts';
import type { City, Unit } from './cities.ts';

// ---------------------------------------------------------------------------------------------- EU frameworks

export type FrameworkKey = 'coe12' | 'charter' | 'eqi' | 'qol' | 'eurostat' | 'sigma' | 'procurement' | 'oecd' | 'ecReport' | 'floods' | 'eia' | 'aarhus' | 'nature' | 'bern';

export interface Framework { short: string; name: string; url: string; by: string }

export const frameworks: Record<FrameworkKey, Framework> = {
  coe12: { short: 'KiE 12 parimet', name: '12 Parimet e Qeverisjes së Mirë Demokratike dhe ELoGE', by: 'Këshilli i Evropës', url: 'https://www.coe.int/en/web/congress/12-principles-of-good-governance' },
  charter: { short: 'Karta Evropiane', name: 'Karta Evropiane e Vetëqeverisjes Vendore', by: 'Këshilli i Evropës · Kongresi', url: 'https://www.coe.int/en/web/congress/congress-reports' },
  eqi: { short: 'EQI', name: 'European Quality of Government Index', by: 'Komisioni Evropian (DG REGIO) · Univ. Göteborg', url: 'https://ec.europa.eu/regional_policy/information-sources/publications/studies/2025/measuring-the-quality-of-government-index-eqi-round-5_en' },
  qol: { short: 'QoL Cities', name: 'Quality of Life in European Cities', by: 'Komisioni Evropian', url: 'https://joint-research.ec.europa.eu/scientific-activities/survey-methods-and-analysis-centre/quality-life_en' },
  eurostat: { short: 'Eurostat', name: 'Eurostat City Statistics (ish Urban Audit)', by: 'Eurostat', url: 'https://ec.europa.eu/eurostat/web/cities/methodology' },
  sigma: { short: 'SIGMA', name: 'Parimet e Administratës Publike (bot. 2023)', by: 'OECD/SIGMA · BE', url: 'https://sigmaweb.org/publications/principles-public-administration.htm' },
  procurement: { short: 'Prokurimi BE', name: 'Public Procurement Scoreboard', by: 'Komisioni Evropian', url: 'https://single-market-scoreboard.ec.europa.eu/business-framework-conditions/public-procurement_en' },
  oecd: { short: 'OECD PII', name: 'OECD Public Integrity Indicators', by: 'OECD', url: 'https://www.oecd.org/en/topics/public-integrity.html' },
  ecReport: { short: 'Raporti i BE', name: 'Raporti vjetor i Komisionit për Shqipërinë', by: 'Komisioni Evropian', url: 'https://enlargement.ec.europa.eu/enlargement-policy/strategy-and-reports_en' },
  floods: { short: 'Direktiva e Përmbytjeve', name: 'Direktiva 2007/60/KE për vlerësimin dhe menaxhimin e rreziqeve nga përmbytjet', by: 'Bashkimi Evropian', url: 'https://eur-lex.europa.eu/eli/dir/2007/60/oj' },
  eia: { short: 'Direktiva VNM', name: 'Direktiva 2011/92/BE për vlerësimin e ndikimit në mjedis (e ndryshuar me 2014/52/BE)', by: 'Bashkimi Evropian', url: 'https://eur-lex.europa.eu/eli/dir/2011/92/oj' },
  nature: { short: 'Natura 2000', name: 'Direktivat e Habitateve (92/43/KEE) dhe të Shpendëve (2009/147/KE): rrjeti Natura 2000', by: 'Bashkimi Evropian', url: 'https://eur-lex.europa.eu/eli/dir/1992/43/oj' },
  bern: { short: 'Konventa e Bernës', name: 'Konventa për ruajtjen e jetës së egër dhe mjediseve natyrore të Evropës', by: 'Këshilli i Evropës · Shqipëria palë', url: 'https://www.coe.int/en/web/bern-convention' },
  aarhus: { short: 'Konventa e Aarhusit', name: 'Konventa për aksesin në informacion, pjesëmarrjen e publikut dhe drejtësinë në çështjet mjedisore', by: 'UNECE · Shqipëria palë që nga 2001', url: 'https://unece.org/environment-policy/public-participation/aarhus-convention/introduction' },
};

/** The Council of Europe's 12 Principles of Good Democratic Governance, numbered as in the source. */
export const principles: Record<number, string> = {
  1: 'Zgjedhje të drejta, përfaqësim dhe pjesëmarrje',
  2: 'Reagim ndaj nevojave të qytetarëve',
  3: 'Efikasitet dhe efektivitet',
  4: 'Hapje dhe transparencë',
  5: 'Shteti i së drejtës',
  6: 'Sjellje etike',
  7: 'Kompetencë dhe kapacitet',
  8: 'Inovacion dhe hapje ndaj ndryshimit',
  9: 'Qëndrueshmëri dhe orientim afatgjatë',
  10: 'Menaxhim i shëndoshë financiar',
  11: 'Të drejtat e njeriut, diversiteti kulturor dhe kohezioni social',
  12: 'Llogaridhënie',
};

// ---------------------------------------------------------------------------------------------- Flamingo

/**
 * What the Flamingo Revolution asks for, as it applies to a local programme. Drawn from its demands (/flamingot/#kerkesat):
 * the national ones (the government's resignation, a new constitution) are not a bashkia's to deliver, so a point is
 * Flamingo-friendly when it serves at least one of these. Every point, standard or local, names at least one, and at
 * least one EU framework: a point that fails either does not enter the programme.
 */
export type FlamingoKey = 'mjedisi' | 'transparenca' | 'llogaridhenia' | 'barazia' | 'pjesemarrja' | 'sherbimet';
export const flamingoPrinciples: Record<FlamingoKey, { label: string; hint: string }> = {
  mjedisi: { label: 'Natyra dhe hapësira publike', hint: 'Asnjë ndërtim në zona të mbrojtura, bregdet dhe hapësirë publike që u kthehet qytetarëve.' },
  transparenca: { label: 'Transparencë', hint: 'Çdo vendim, kontratë dhe pagesë publike, e lexueshme nga kushdo.' },
  llogaridhenia: { label: 'Llogaridhënie', hint: 'Kush vendos jep llogari, me afate dhe pasoja.' },
  barazia: { label: 'Të barabartë para ligjit', hint: 'Pa privilegje për investitorë "strategjikë" dhe të afërm të pushtetit.' },
  pjesemarrja: { label: 'Qytetarët vendosin', hint: 'Konsultim i vërtetë para vendimit, jo pas tij.' },
  sherbimet: { label: 'Shërbimet që mungojnë', hint: 'Kopshte, shkolla, shëndet, transport dhe siguri para projekteve të mëdha.' },
};
export const flamingoKeys = Object.keys(flamingoPrinciples) as FlamingoKey[];
export const frameworkKeys = Object.keys(frameworks) as FrameworkKey[];

// ---------------------------------------------------------------------------------------------- expertise

/**
 * The kind of expertise a point needs before it makes sense: who can judge its need, cost and design. Shown as tags on
 * every point, so an expert finds the points they can assess (the Vlerësimet tab, /ekspertet/).
 */
export type ExpertiseKey =
  | 'arsim' | 'shendetesi' | 'urbanistike' | 'arkitekture' | 'inxhinieri' | 'hidraulike' | 'transport' | 'mjedis'
  | 'kulture' | 'sociale' | 'financa' | 'prokurim' | 'auditim' | 'juridik' | 'administrate' | 'te-dhena' | 'pjesemarrje' | 'ekonomi';
export const expertiseAreas: Record<ExpertiseKey, string> = {
  arsim: 'Arsim',
  shendetesi: 'Shëndetësi publike',
  urbanistike: 'Planifikim urban',
  arkitekture: 'Arkitekturë',
  inxhinieri: 'Inxhinieri civile',
  hidraulike: 'Hidraulikë dhe ujëra',
  transport: 'Transport',
  mjedis: 'Mjedis',
  kulture: 'Kulturë',
  sociale: 'Shërbime sociale',
  financa: 'Financa publike',
  prokurim: 'Prokurim publik',
  auditim: 'Auditim dhe integritet',
  juridik: 'E drejtë administrative',
  administrate: 'Administratë publike',
  'te-dhena': 'Të dhëna të hapura',
  pjesemarrje: 'Pjesëmarrje qytetare',
  ekonomi: 'Ekonomi vendore',
};
export const expertiseKeys = Object.keys(expertiseAreas) as ExpertiseKey[];

// ---------------------------------------------------------------------------------------------- catalogue

/** Who can deliver it, under Law 139/2015 on local self-government. */
export type Competence = 'vendore' | 'e-ndarë' | 'qendrore';
export const competences: Record<Competence, { label: string; score: number }> = {
  vendore: { label: 'Kompetencë e bashkisë', score: 1 },
  'e-ndarë': { label: 'Kompetencë e ndarë me qeverinë', score: 0.6 },
  qendrore: { label: 'Kryesisht kompetencë qendrore', score: 0.3 },
};

/** Order of magnitude of the investment: 1 under €200k, 2 €200k–2M, 3 over €2M. Rough bands, to be costed by experts. */
export type CostBand = 1 | 2 | 3;
export const costLabels: Record<CostBand, string> = { 1: '< 200 mijë €', 2: '200 mijë – 2 mln €', 3: '> 2 mln €' };

export type Domain = PillarKey | 'qeverisja';

/** What a need is computed from: the city, its units, its population, and INSTAT figures. */
export interface Ctx {
  city: City; units: Unit[]; population: number;
  /** Mean 9-year class size in this city, and in all cities (INSTAT), for a rank among them. */
  classSize?: number; classSizes: number[];
}

export interface Recommendation {
  id: string;
  domain: Domain;
  title: string;
  body: string;
  /** Which units it is for: rural, urban, or every unit. */
  scope: 'rural' | 'urban' | 'all';
  /** Target coverage (%) the program sets for the pillar; the gap below it is the open-data need. */
  target?: number;
  /** A need computed differently from the coverage gap, 0–1, or null when it cannot be computed. */
  need?: (ctx: Ctx) => number | null;
  /** `need` is already a rank among the 61 cities: used as the priority as is, without the relative component. */
  ranked?: boolean;
  /** What the open-data need is based on, in words. */
  basis: string;
  competence: Competence;
  cost: CostBand;
  /** Months from decision to a working service. */
  months: number;
  frameworks: FrameworkKey[];
  /** The Flamingo principles it serves (see flamingoPrinciples). */
  flamingo: FlamingoKey[];
  /** The expertise needed to judge it (see expertiseAreas), most needed first. */
  expertise: ExpertiseKey[];
  /** CoE principle numbers. */
  principles: number[];
  /** What the expert panel and the survey must establish before it becomes a commitment. */
  evidence: { expert: string; survey: string };
  /** Not yet reviewed by the team and the expert panel: shown with a "Draft" tag. */
  draft?: boolean;
}

const cover = (p: PillarKey, target: number) => `Pjesa e banimit ${'{scope}'} pa ${pillars[p].label.toLowerCase()} brenda ${pillars[p].minutes} min, kundrejt objektivit ${target}%.`;

export const recommendations: Recommendation[] = [
  {
    id: 'kopsht-modular', domain: 'kopshte', scope: 'urban', target: 90,
    title: 'Kopshte modulare në lagjet pa kopsht',
    body: 'Godina të parafabrikuara për 2–4 grupe, mbi truall publik, ku lagja nuk ka kopsht brenda 8 minutash.',
    basis: cover('kopshte', 90), competence: 'vendore', cost: 2, months: 18,
    frameworks: ['coe12', 'qol', 'eurostat'], flamingo: ['sherbimet'], expertise: ['arsim', 'arkitekture', 'urbanistike'], principles: [2, 3, 11],
    evidence: { expert: 'Lista e pritjes, kapaciteti i kopshteve ekzistuese, truallet publike të lira.', survey: 'Sa familje me fëmijë 0–6 vjeç nuk gjejnë vend ose udhëtojnë larg.' },
  },
  {
    id: 'grupe-parashkollore', domain: 'kopshte', scope: 'rural', target: 90,
    title: 'Grupe parashkollore në godinat e shkollave të fshatit',
    body: 'Një klasë e lirë e shkollës ekzistuese kthehet në grup kopshti me edukator, pa ndërtim të ri.',
    basis: cover('kopshte', 90), competence: 'vendore', cost: 1, months: 9,
    frameworks: ['coe12', 'charter'], flamingo: ['sherbimet'], expertise: ['arsim'], principles: [3, 7, 11],
    evidence: { expert: 'Klasat bosh, numri i fëmijëve 3–6 vjeç sipas fshatit, edukatorët e disponueshëm.', survey: 'A do ta përdornin familjet një grup kopshti në shkollën e fshatit.' },
  },
  {
    id: 'transport-shkollor', domain: 'shkolla', scope: 'rural', target: 90,
    title: 'Transport shkollor i garantuar nga fshatrat larg shkollës',
    body: 'Linja shkollore me orar të publikuar dhe shoqërues, aty ku ndërtimi i shkollës nuk justifikohet.',
    basis: cover('shkolla', 90), competence: 'e-ndarë', cost: 1, months: 6,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet'], expertise: ['transport', 'arsim'], principles: [2, 11],
    evidence: { expert: 'Nxënësit që udhëtojnë mbi 2 km, rrugët dhe kontratat ekzistuese të transportit.', survey: 'Kohëzgjatja dhe siguria e udhëtimit të fëmijëve për në shkollë.' },
  },
  {
    id: 'kapacitet-shkollor', domain: 'shkolla', scope: 'all',
    title: 'Kapacitet shtesë ku klasat janë më të mbingarkuara',
    body: 'Zgjerim ose godinë e re shkolle aty ku madhësia e klasës është ndër më të lartat në vend.',
    need: ({ classSize, classSizes }) => (classSize != null && Number.isFinite(classSize) ? percentile(classSize, classSizes) : null),
    ranked: true,
    basis: 'Madhësia mesatare e klasës 9-vjeçare (INSTAT 2023–24), krahasuar me 61 bashkitë.',
    competence: 'e-ndarë', cost: 3, months: 36,
    frameworks: ['coe12', 'eurostat', 'sigma'], flamingo: ['sherbimet'], expertise: ['arsim', 'arkitekture', 'financa'], principles: [3, 9],
    evidence: { expert: 'Klasat me dy turne, gjendja e godinave, parashikimi demografik.', survey: 'Kënaqësia e prindërve me kushtet në shkollë.' },
  },
  {
    id: 'pike-shendetesore', domain: 'shendeti', scope: 'rural', target: 85,
    title: 'Pikë shëndetësore me orar fiks dhe mjek sipas grafikut',
    body: 'Në fshatrat pa ambulancë: një ambient i pajisur ku mjeku i familjes dhe infermieri vijnë në ditë të caktuara.',
    basis: cover('shendeti', 85), competence: 'e-ndarë', cost: 1, months: 6,
    frameworks: ['coe12', 'eqi', 'qol'], flamingo: ['sherbimet'], expertise: ['shendetesi'], principles: [2, 11],
    evidence: { expert: 'Mbulimi nga qendrat shëndetësore të Operatorit, stafi dhe grafiku aktual.', survey: 'Sa larg dhe sa shpesh shkojnë banorët te mjeku; nevojat e të moshuarve.' },
  },
  {
    id: 'lulishte-xhepi', domain: 'gjelberim', scope: 'urban', target: 85,
    title: 'Lulishte xhepi në truallin bosh publik',
    body: 'Parcela të vogla publike, oborre pallatesh dhe hapësira të zëna kthehen në gjelbërim me stola dhe hije.',
    basis: cover('gjelberim', 85), competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'qol', 'eurostat'], flamingo: ['sherbimet', 'mjedisi'], expertise: ['urbanistike', 'mjedis'], principles: [2, 9],
    evidence: { expert: 'Inventari i trojeve publike dhe statusi i tyre ligjor; rreziku nga nxehtësia.', survey: 'Sa shpesh përdoren hapësirat e gjelbra dhe çfarë mungon në to.' },
  },
  {
    id: 'oborre-te-hapura', domain: 'loje', scope: 'all', target: 90,
    title: 'Oborret e shkollave të hapura pas mësimit',
    body: 'Oborret dhe palestrat e shkollave hapen pasdite dhe në fundjavë si hapësira loje e sporti, me roje dhe mirëmbajtje.',
    basis: cover('loje', 90), competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet', 'mjedisi'], expertise: ['arsim', 'juridik'], principles: [3, 8],
    evidence: { expert: 'Gjendja e oborreve, siguria, kostoja e rojes dhe pastrimit.', survey: 'Ku luajnë fëmijët sot dhe sa larg është hapësira më e afërt.' },
  },
  {
    id: 'kende-me-banoret', domain: 'loje', scope: 'urban', target: 90,
    title: 'Kënde lojërash të projektuara me banorët e lagjes',
    body: 'Çdo kënd i ri zgjidhet dhe projektohet në takim me banorët; mirëmbajtja ka buxhet të caktuar.',
    basis: cover('loje', 90), competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet', 'pjesemarrja'], expertise: ['arkitekture', 'pjesemarrje'], principles: [1, 2],
    evidence: { expert: 'Këndet ekzistuese dhe gjendja e tyre; standardet e sigurisë.', survey: 'Prioritetet e familjeve të lagjes për lojë dhe sport.' },
  },
  {
    id: 'linja-periferike', domain: 'transport', scope: 'rural', target: 90,
    title: 'Linja autobusi periferike me orar të publikuar',
    body: 'Linja drejt fshatrave pa stacion, me orar fiks, të lidhura me biletën dhe abonimin e qytetit.',
    basis: cover('transport', 90), competence: 'vendore', cost: 2, months: 12,
    frameworks: ['coe12', 'qol', 'eurostat'], flamingo: ['sherbimet'], expertise: ['transport', 'financa'], principles: [2, 11],
    evidence: { expert: 'Linjat dhe licencat ekzistuese, kërkesa e udhëtimit, gjendja e rrugëve.', survey: 'Si udhëtojnë banorët e fshatit për punë, shkollë e shëndet; kostoja e udhëtimit.' },
  },
  {
    id: 'orare-te-hapura', domain: 'transport', scope: 'urban', target: 90,
    title: 'Stacione të shënuara dhe orare të hapura (GTFS)',
    body: 'Çdo stacion me tabelë dhe orar; linjat, oraret dhe shpeshtësia publikohen në format të hapur për hartat.',
    basis: cover('transport', 90), competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'qol', 'sigma'], flamingo: ['sherbimet', 'transparenca'], expertise: ['transport', 'te-dhena'], principles: [4, 8],
    evidence: { expert: 'Regjistri i linjave dhe stacioneve; detyrimet e operatorëve.', survey: 'Besueshmëria e orarit dhe koha e pritjes.' },
  },
  {
    id: 'qendra-komunitare', domain: 'kulture', scope: 'rural',
    title: 'Ish-godinat e komunave si qendra komunitare dhe biblioteka',
    body: 'Godinat publike të pashfrytëzuara në njësitë administrative hapen si bibliotekë, sallë takimesh dhe hapësirë për të rinjtë.',
    need: ({ units }) => share(units.filter((u) => u.kind === 'rural' && u.homes >= 50), (u) => u.counts.kulture === 0),
    basis: 'Pjesa e njësive rurale pa asnjë bibliotekë ose qendër komunitare në hartë.',
    competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'charter'], flamingo: ['sherbimet', 'pjesemarrja'], expertise: ['kulture', 'sociale'], principles: [1, 11],
    evidence: { expert: 'Godinat publike bosh dhe gjendja e tyre; organizatat vendore që mund t’i drejtojnë.', survey: 'Ku mblidhen banorët dhe të rinjtë sot; çfarë aktivitetesh duan.' },
  },
  {
    id: 'biblioteka-shkollore', domain: 'kulture', scope: 'urban', target: 70,
    title: 'Bibliotekat e shkollave të hapura për lagjen',
    body: 'Bibliotekat shkollore qëndrojnë hapur pasdite për banorët, me një bibliotekar të përbashkët për disa shkolla.',
    basis: cover('kulture', 70), competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet'], expertise: ['kulture', 'arsim'], principles: [3, 8],
    evidence: { expert: 'Fondi i librave, stafi dhe orari i bibliotekave shkollore.', survey: 'Sa banorë përdorin bibliotekë dhe çfarë i pengon.' },
  },
  {
    id: 'rruge-te-sigurta-shkolle', domain: 'shkolla', scope: 'all',
    title: 'Rrugë të sigurta për në shkollë',
    body: 'Kalime të ngritura, trotuare të lira dhe kufizim shpejtësie pranë shkollave, të përcaktuara bashkë me nxënësit dhe prindërit.',
    basis: 'Pa tregues të krahasueshëm ende: siguria e rrugës për në shkollë nuk matet në katalogun e hartës.',
    competence: 'e-ndarë', cost: 2, months: 12,
    frameworks: ['coe12', 'qol', 'eurostat'], flamingo: ['sherbimet', 'pjesemarrja'], expertise: ['transport', 'urbanistike'], principles: [2, 9, 11],
    evidence: { expert: 'Harta e aksidenteve, kalimet dhe trotuaret rreth shkollave; konsultimi me shkollat.', survey: 'Si shkojnë fëmijët në shkollë dhe ku ndihen të pasigurt.' },
  },
  {
    id: 'hije-ne-rruge', domain: 'gjelberim', scope: 'urban', target: 85,
    title: 'Pemë dhe hije përgjatë rrugëve të ecjes',
    body: 'Mbjellje pemësh dhe strehëza hijeje në rrugët drejt shkollave, stacioneve dhe shërbimeve, me plan ujitjeje e mirëmbajtjeje.',
    basis: cover('gjelberim', 85), competence: 'vendore', cost: 2, months: 18,
    frameworks: ['coe12', 'qol', 'eurostat'], flamingo: ['mjedisi', 'sherbimet'], expertise: ['mjedis', 'urbanistike'], principles: [2, 9, 11],
    evidence: { expert: 'Rrugët me ekspozimin më të lartë ndaj nxehtësisë, trojet dhe rrjeti i ujitjes.', survey: 'Rrugët që banorët shmangin në vapë dhe ku kërkojnë më shumë hije.' },
  },
  {
    id: 'ndarja-mbetjeve', domain: 'qeverisja', scope: 'all',
    title: 'Ndarje e mbetjeve me raportim publik të rezultateve',
    body: 'Pika të qarta për ndarjen e mbetjeve dhe publikim mujor të sasive të mbledhura, ricikluara e dërguara në landfill.',
    basis: 'Pa tregues të krahasueshëm ende: sasia e mbetjeve të ndara sipas bashkisë nuk është pjesë e katalogut.',
    competence: 'e-ndarë', cost: 2, months: 12,
    frameworks: ['coe12', 'sigma', 'ecReport'], flamingo: ['mjedisi', 'transparenca', 'llogaridhenia'], expertise: ['mjedis', 'te-dhena'], principles: [3, 4, 9, 12],
    evidence: { expert: 'Kontratat dhe të dhënat e operatorit për mbledhjen, ndarjen dhe destinacionin e mbetjeve.', survey: 'A kanë banorët pika të përdorshme ndarjeje dhe besim se mbetjet riciklohen.' },
  },
  {
    id: 'leje-ndertimi-hapur', domain: 'qeverisja', scope: 'all',
    title: 'Hartë publike e lejeve të ndërtimit dhe konsultimeve',
    body: 'Çdo leje paraqitet në hartë me vendndodhjen, subjektin, vendimin dhe dokumentet; konsultimet dhe kundërshtimet publikohen para miratimit.',
    basis: 'Pa tregues të krahasueshëm ende: lejet dhe konsultimet nuk janë krahasuar në katalogun e bashkive.',
    competence: 'vendore', cost: 1, months: 9,
    frameworks: ['coe12', 'aarhus', 'eia', 'sigma'], flamingo: ['transparenca', 'pjesemarrja', 'barazia'], expertise: ['urbanistike', 'te-dhena', 'juridik'], principles: [1, 4, 5, 12],
    evidence: { expert: 'Regjistri i lejeve, dokumentet e publikuara, afatet e konsultimit dhe ankesat.', survey: 'A mund t’i gjejnë banorët planet për lagjen dhe të japin mendim para vendimit.' },
  },
  {
    id: 'trotuare-pa-pengesa', domain: 'qeverisja', scope: 'all',
    title: 'Trotuare të kalueshme për karroca dhe karrige me rrota',
    body: 'Bashkia heq pengesat nga trotuaret, ul bordurat te kalimet dhe publikon një plan vjetor me rrugët që do të bëhen të aksesueshme.',
    basis: 'Pa tregues të krahasueshëm ende: vazhdimësia dhe aksesueshmëria e trotuareve nuk maten në hartën e shërbimeve.',
    competence: 'vendore', cost: 2, months: 18,
    frameworks: ['coe12', 'charter', 'qol'], flamingo: ['sherbimet', 'barazia'], expertise: ['urbanistike', 'inxhinieri', 'sociale'], principles: [2, 3, 11],
    evidence: { expert: 'Auditim në terren i trotuareve, kalimeve, bordurave dhe pengesave; planifikimi i punimeve.', survey: 'Rrugët ku personat me aftësi të kufizuara, prindërit me karroca dhe të moshuarit hasin pengesa.' },
  },
  {
    id: 'kujdes-shtepiak', domain: 'qeverisja', scope: 'all',
    title: 'Shërbim kujdesi në shtëpi për të moshuarit që jetojnë vetëm',
    body: 'Ekipet sociale bëjnë vizita të planifikuara për ndihmë bazë, orientim te shërbimet dhe kontroll të nevojave, me referim te institucionet përkatëse.',
    basis: 'Pa tregues të krahasueshëm ende: nevojat për kujdes në shtëpi nuk janë matur në katalogun e bashkive.',
    competence: 'e-ndarë', cost: 2, months: 12,
    frameworks: ['coe12', 'charter', 'eqi'], flamingo: ['sherbimet', 'barazia'], expertise: ['sociale', 'shendetesi', 'financa'], principles: [2, 3, 11],
    evidence: { expert: 'Shërbimet sociale ekzistuese, numri i përfituesve dhe kriteret e referimit.', survey: 'Të moshuarit që jetojnë vetëm dhe ndihma që u mungon në përditshmëri.' },
  },
  {
    id: 'plane-permbytjesh', domain: 'qeverisja', scope: 'all',
    title: 'Plan lagje më lagje për parandalimin e përmbytjeve',
    body: 'Pastrohen kanalet dhe pusetat sipas një kalendari publik; hartëzohen pikat që përmbyten dhe njoftohen banorët për masat e rrezikut.',
    basis: 'Pa tregues të krahasueshëm ende: pikat e përmbytjes dhe gatishmëria e mirëmbajtjes nuk janë mbledhur për katalogun.',
    competence: 'e-ndarë', cost: 2, months: 12,
    frameworks: ['coe12', 'floods', 'aarhus'], flamingo: ['mjedisi', 'transparenca', 'sherbimet'], expertise: ['hidraulike', 'inxhinieri', 'mjedis'], principles: [2, 3, 9],
    evidence: { expert: 'Pikat e përmbytura, kapaciteti i kanaleve, kalendari i pastrimit dhe planet e emergjencës.', survey: 'Lagjet dhe banesat e prekura nga përmbytjet; njoftimet dhe ndihma që morën banorët.' },
  },
  {
    id: 'tualete-publike', domain: 'qeverisja', scope: 'all',
    title: 'Tualete publike të pastra dhe të aksesueshme',
    body: 'Hapen tualete publike pranë tregjeve, parqeve dhe stacioneve kryesore, me orar, mirëmbajtje dhe akses për persona me aftësi të kufizuara.',
    basis: 'Pa tregues të krahasueshëm ende: vendndodhja dhe funksionimi i tualeteve publike nuk janë pjesë e hartës.',
    competence: 'vendore', cost: 2, months: 12,
    frameworks: ['coe12', 'qol', 'charter'], flamingo: ['sherbimet', 'barazia'], expertise: ['urbanistike', 'inxhinieri', 'financa'], principles: [2, 3, 11],
    evidence: { expert: 'Inventari i tualeteve publike, orari, gjendja, kontratat e pastrimit dhe aksesueshmëria.', survey: 'Ku mungojnë tualetet publike dhe çfarë pengesash kanë përdoruesit.' },
  },
  // Governance: no comparable open data yet. Priority comes from the expert panel and the survey.
  {
    id: 'buxhet-i-hapur', domain: 'qeverisja', scope: 'all',
    title: 'Buxheti dhe shpenzimet në format të hapur, çdo muaj',
    body: 'Buxheti i miratuar, ndryshimet dhe pagesat publikohen si tabela të lexueshme nga makina, sipas njësisë dhe funksionit.',
    basis: 'Pa tregues të krahasueshëm ende: transparenca buxhetore e bashkive nuk është matur.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'sigma', 'ecReport'], flamingo: ['transparenca', 'llogaridhenia'], expertise: ['financa', 'te-dhena'], principles: [4, 10, 12],
    evidence: { expert: 'Çfarë publikohet sot, me çfarë vonese dhe në çfarë formati.', survey: 'A dinë banorët ku shkojnë taksat vendore.' },
  },
  {
    id: 'buxhetim-pjesemarres', domain: 'qeverisja', scope: 'all',
    title: 'Buxhetim me pjesëmarrje në çdo njësi administrative',
    body: 'Një pjesë e investimeve vendoset çdo vit nga banorët e njësisë, me votim të hapur dhe raport zbatimi.',
    basis: 'Pa tregues të krahasueshëm ende: pjesëmarrja publike nuk është matur.',
    competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'charter', 'eqi'], flamingo: ['pjesemarrja', 'transparenca'], expertise: ['financa', 'pjesemarrje'], principles: [1, 2, 12],
    evidence: { expert: 'Dëgjesat publike të mbajtura, pjesëmarrja dhe çfarë ndryshoi pas tyre.', survey: 'A ndihen banorët të dëgjuar nga bashkia.' },
  },
  {
    id: 'regjistri-kontratave', domain: 'qeverisja', scope: 'all',
    title: 'Regjistër publik i kontratave dhe ndryshimeve të tyre',
    body: 'Çdo kontratë e bashkisë dhe e ndërmarrjeve të saj, me ofertuesit, vlerën, shtesat dhe zbatimin.',
    basis: 'Pa tregues të krahasueshëm ende: të dhënat e prokurimit nuk janë lidhur me bashkitë.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'procurement', 'oecd', 'sigma'], flamingo: ['transparenca', 'barazia'], expertise: ['prokurim', 'te-dhena'], principles: [4, 6, 10],
    evidence: { expert: 'Tenderët me një ofertues, procedurat pa thirrje, ndryshimet e kontratave.', survey: 'Përvoja e bizneseve vendore me tenderët e bashkisë.' },
  },
  {
    id: 'ndjekja-auditimit', domain: 'qeverisja', scope: 'all',
    title: 'Ndjekje publike e rekomandimeve të KLSH-së',
    body: 'Çdo rekomandim i auditimit publikohet me afat, përgjegjës dhe gjendje zbatimi.',
    basis: 'Pa tregues të krahasueshëm ende: gjetjet e auditimit nuk janë mbledhur për bashkitë.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'sigma', 'oecd'], flamingo: ['llogaridhenia'], expertise: ['auditim'], principles: [5, 10, 12],
    evidence: { expert: 'Raportet e KLSH-së për bashkinë dhe sa rekomandime janë zbatuar.', survey: '—' },
  },
  {
    id: 'afatet-pergjigjes', domain: 'qeverisja', scope: 'all',
    title: 'Afate të publikuara për përgjigjen ndaj kërkesave dhe ankesave',
    body: 'Çdo kërkesë merr numër ndjekjeje; afatet dhe përqindja e përgjigjeve në kohë publikohen çdo tremujor.',
    basis: 'Pa tregues të krahasueshëm ende: koha e përgjigjes nuk është matur.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'eqi', 'sigma'], flamingo: ['llogaridhenia'], expertise: ['administrate', 'juridik'], principles: [2, 3, 12],
    evidence: { expert: 'Regjistri i kërkesave për informim dhe ankesave; koha mesatare e përgjigjes.', survey: 'Përvoja e fundit e banorit me zyrat e bashkisë.' },
  },
  {
    id: 'etika-interesi', domain: 'qeverisja', scope: 'all',
    title: 'Kod etike dhe deklarim publik i konfliktit të interesit',
    body: 'Zyrtarët që vendosin për leje, tenderë dhe punësim deklarojnë interesat; deklaratat dhe vetëpërjashtimet publikohen.',
    basis: 'Pa tregues të krahasueshëm ende.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'oecd', 'eqi'], flamingo: ['barazia', 'llogaridhenia'], expertise: ['auditim', 'juridik'], principles: [5, 6],
    evidence: { expert: 'Rregullat ekzistuese dhe zbatimi i tyre; rastet e dokumentuara.', survey: 'Përvoja dhe perceptimi i favorizimit (pyetjet e EQI).' },
  },
  {
    id: 'vetevleresim-12', domain: 'qeverisja', scope: 'all',
    title: 'Vetëvlerësim i bashkisë sipas 12 parimeve',
    body: 'Bashkia vlerëson veten me metodën e benchmark-ut ELoGE: vetëvlerësim, prova dhe pyetësor për banorët e këshilltarët.',
    basis: 'Pa tregues të krahasueshëm ende.',
    competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'charter'], flamingo: ['llogaridhenia', 'pjesemarrja'], expertise: ['administrate', 'auditim'], principles: [7, 8, 12],
    evidence: { expert: 'Provat për secilin parim; krahasimi me bashki të ngjashme.', survey: 'Pyetësori i banorëve i benchmark-ut ELoGE.' },
  },
  {
    id: 'aksesueshmeria', domain: 'qeverisja', scope: 'all',
    title: 'Auditim i aksesueshmërisë së godinave dhe shërbimeve publike',
    body: 'Çdo godinë publike kontrollohet për hyrje pa shkallë, tualet të aksesueshëm dhe informacion të lexueshëm; rezultatet publikohen.',
    basis: 'Pa tregues të krahasueshëm ende.',
    competence: 'vendore', cost: 1, months: 12,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet', 'barazia'], expertise: ['sociale', 'arkitekture'], principles: [2, 11],
    evidence: { expert: 'Kontroll në terren i godinave publike.', survey: 'Pengesat që hasin personat me aftësi të kufizuar dhe të moshuarit.' },
  },
  // Drafts from the Flamingo demands and the documented cases (2026-12-14), to be reviewed by the team and the experts.
  {
    id: 'prona-publike', domain: 'qeverisja', scope: 'all', draft: true,
    title: 'Regjistër publik i pronave të bashkisë; asnjë tjetërsim pa ankand dhe votim në këshill',
    body: 'Çdo tokë, godinë dhe lokal i bashkisë publikohet në hartë me statusin, përdoruesin dhe qiranë. Asnjë pronë nuk shitet, jepet me qira ose kalon te të tjerë pa ankand publik dhe vendim të këshillit bashkiak.',
    basis: 'Pa tregues të krahasueshëm ende: pronat e bashkive nuk janë në katalog. Rastet e dokumentuara në Himarë, Lezhë, Lushnjë dhe Has kanë të bëjnë me prona publike.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['coe12', 'sigma', 'oecd'], flamingo: ['barazia', 'transparenca', 'llogaridhenia'], expertise: ['juridik', 'financa'], principles: [4, 5, 10],
    evidence: { expert: 'Inventari i pronave të paluajtshme, kontratat e qirasë dhe tjetërsimet e viteve të fundit.', survey: 'A dinë banorët cilat prona publike ka lagjja dhe si përdoren.' },
  },
  {
    id: 'punesim-me-konkurs', domain: 'qeverisja', scope: 'all', draft: true,
    title: 'Punësim me konkurs publik në bashki dhe në ndërmarrjet e saj',
    body: 'Çdo vend pune shpallet publikisht me kriteret; renditja e kandidatëve dhe vendimi publikohen. Numri i punonjësve publikohet çdo tremujor, edhe në muajt para zgjedhjeve.',
    basis: 'Pa tregues të krahasueshëm ende: punësimi në bashki nuk është matur.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['sigma', 'oecd', 'eqi'], flamingo: ['barazia', 'transparenca'], expertise: ['administrate', 'juridik'], principles: [5, 6, 7],
    evidence: { expert: 'Shpalljet, konkurset dhe emërimet e përkohshme të viteve të fundit; numri i punonjësve sipas muajve.', survey: 'Perceptimi i banorëve për punësimin me lidhje në bashki (pyetjet e EQI).' },
  },
  {
    id: 'konsultim-para-vendimit', domain: 'qeverisja', scope: 'all', draft: true,
    title: 'Konsultim publik para çdo plani dhe projekti të madh',
    body: 'Para miratimit të planeve të territorit, rregulloreve dhe projekteve të mëdha mbahet dëgjesë e hapur me njoftim paraprak; procesverbali dhe një përgjigje me shkrim për çdo propozim publikohen.',
    basis: 'Pa tregues të krahasueshëm ende: konsultimet publike nuk janë matur.',
    competence: 'vendore', cost: 1, months: 6,
    frameworks: ['aarhus', 'coe12', 'charter'], flamingo: ['pjesemarrja', 'transparenca'], expertise: ['pjesemarrje', 'juridik', 'urbanistike'], principles: [1, 2, 4],
    evidence: { expert: 'Dëgjesat e mbajtura, njoftimi paraprak, sa propozime morën përgjigje dhe çfarë ndryshoi pas tyre.', survey: 'A kanë marrë pjesë banorët në një konsultim dhe a u morën parasysh.' },
  },
  {
    id: 'ndricimi-rrugeve', domain: 'qeverisja', scope: 'all', draft: true,
    title: 'Ndriçim publik në rrugët dhe stacionet pa dritë',
    body: 'Rrugët e këmbësorëve, stacionet dhe hyrjet e shkollave pa ndriçim pajisen me drita LED; defektet raportohen dhe riparohen brenda një afati të publikuar.',
    basis: 'Pa tregues të krahasueshëm ende: ndriçimi publik nuk është në katalogun e hartës.',
    competence: 'vendore', cost: 2, months: 18,
    frameworks: ['coe12', 'qol'], flamingo: ['sherbimet'], expertise: ['inxhinieri', 'financa'], principles: [2, 3, 11],
    evidence: { expert: 'Harta e ndriçimit ekzistues, defektet e raportuara dhe kostoja e energjisë.', survey: 'Ku ndihen banorët të pasigurt në mbrëmje.' },
  },
  {
    id: 'uji-24-ore', domain: 'qeverisja', scope: 'all', draft: true,
    title: 'Ujë 24 orë: orari dhe cilësia e ujit publike për çdo zonë',
    body: 'Ujësjellësi publikon çdo javë orarin e furnizimit dhe analizat e cilësisë së ujit për çdo zonë, bashkë me një plan me afate për ujë 24 orë dhe për uljen e humbjeve në rrjet.',
    basis: 'Pa tregues të krahasueshëm ende: furnizimi me ujë sipas zonave nuk është në katalog.',
    competence: 'e-ndarë', cost: 3, months: 48,
    frameworks: ['qol', 'eurostat', 'coe12'], flamingo: ['sherbimet', 'transparenca'], expertise: ['hidraulike', 'te-dhena'], principles: [2, 4, 9],
    evidence: { expert: 'Të dhënat e ujësjellësit për orarin, humbjet dhe analizat; raportet e Entit Rregullator të Ujit.', survey: 'Sa orë në ditë kanë ujë banorët dhe a e pinë ujin e rubinetit.' },
  },
];


/** Every recommendation id, for the sheet's dropdown and to check rows against. */
export const recommendationIds = recommendations.map((r) => r.id);

const share = <T>(list: T[], test: (x: T) => boolean) => (list.length ? list.filter(test).length / list.length : null);
/** Fraction of values strictly below v, 0–1. */
export const percentile = (v: number, all: number[]) => (all.length ? all.filter((x) => x < v).length / all.length : 0);
