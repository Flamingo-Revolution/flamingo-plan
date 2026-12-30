/**
 * Shared content of the Metodologjia section (/metodologjia/): the pages Kornizat (what the programme rests on),
 * Koncepti (the method in plain words), Programi, Fushata (the paths of a candidate and a campaigner) and Detaje teknike (pseudocode, code and protocols to reproduce it). The numbered reference list lives on Kornizat;
 * the other pages link to it with refHref().
 */
import { cities, fetchedLabel } from '../bashkite/cities.ts';
import { frameworkKeys, frameworks, type FrameworkKey } from '../politikat/catalogue.ts';
import { scandalsOf } from '../../editorial/index.ts';
import type { FlamingoKey } from '../politikat/catalogue.ts';

/** The project's repository, from the build environment (astro.config.mjs). */
export const repo: string = import.meta.env.PUBLIC_REPO_URL;
/** Its folder after git clone. */
export const repoName = repo.split('/').pop() || 'flamingo-plan';
const base = import.meta.env.BASE_URL;

/** The pages under /metodologjia/, beside the method itself. */
export type MethodPage = 'profilet' | 'kornizat' | 'programi' | 'shembulli' | 'qendrueshmeria';
export const methodHref = (slug: MethodPage | '' = '', hash = '') => `${base}metodologjia/${slug ? `${slug}/` : ''}${hash ? `#${hash}` : ''}`;

export const sourcedCases = cities.flatMap((c) => scandalsOf(c.slug));
export const caseCities = cities.filter((c) => scandalsOf(c.slug).length > 0).length;

/** References, numbered in this order on Kornizat. */
export const references: { id: string; by: string; title: string; url?: string; note?: string }[] = [
  { id: 'code', by: 'Plani27', title: 'Kodi i projektit: rregullat, llogaritjet dhe të dhënat e krijuara', url: repo, note: 'scripts/local_elections/ · data/generated/' },
  { id: 'osm', by: 'OpenStreetMap contributors · Geofabrik', title: 'Ekstrakti OpenStreetMap për Shqipërinë', url: 'https://download.geofabrik.de/europe/albania.html', note: `Ekstrakti i përdorur: ${fetchedLabel}. Licenca ODbL 1.0: https://www.openstreetmap.org/copyright` },
  { id: 'gdal', by: 'OSGeo', title: 'GDAL/OGR: drejtuesi OSM dhe ogr2ogr', url: 'https://gdal.org/en/stable/drivers/vector/osm.html' },
  { id: 'opendata', by: 'Bashkia Tiranë', title: 'Open Data Tirana: kufijtë e njësive administrative', url: 'https://opendata.tirana.al' },
  { id: 'instat', by: 'INSTAT', title: 'Censusi i Popullsisë dhe Banesave 2023; treguesit e arsimit dhe shëndetit', url: 'https://www.instat.gov.al', note: 'Ekstraktet e përdorura: data/sources/instat/ në kodin e projektit.' },
  { id: 'kqz', by: 'Komisioni Qendror i Zgjedhjeve', title: 'Rezultatet dhe pjesëmarrja në zgjedhjet vendore', url: 'https://kqz.gov.al' },
  { id: 'law139', by: 'Republika e Shqipërisë', title: 'Ligji nr. 139/2015 “Për vetëqeverisjen vendore”', note: 'Ndarja e kompetencave mes bashkisë dhe qeverisë qendrore.' },
  { id: 'flamingo', by: 'Revolucioni Flamingo', title: 'Kërkesat e protestës', url: 'https://www.flamingorevolution.eu', note: 'Përmbledhur te /flamingot/#kerkesat.' },
  ...frameworkKeys.map((k) => ({ id: k, by: frameworks[k].by, title: frameworks[k].name, url: frameworks[k].url })),
  { id: 'congress', by: 'Këshilli i Evropës · Kongresi i Pushteteve Vendore dhe Rajonale', title: 'Raporti i monitorimit për zbatimin e Kartës Evropiane të Vetëqeverisjes Vendore në Shqipëri (2026)', url: 'https://www.coe.int/en/web/congress/congress-reports' },
  { id: 'rol', by: 'Komisioni Evropian', title: 'Raporti për Shtetin e së Drejtës 2024: kapitulli për Shqipërinë', url: 'https://commission.europa.eu/publications/2024-rule-law-report-communication-and-country-chapters_en' },
];
export const refNo = Object.fromEntries(references.map((r, i) => [r.id, i + 1])) as Record<string, number>;
/** Link to a reference: a page anchor on Kornizat, a link to Kornizat elsewhere. */
export const refHref = (id: string, onKornizat = false) => `${onKornizat ? '' : methodHref('kornizat')}#ref-${refNo[id]}`;

/** The core European frameworks, each shown on its own on Kornizat; the rest are grouped. `about`: what it is, in one line. */
export const coreFrameworks: { key: FrameworkKey; about: string }[] = [
  { key: 'coe12', about: 'Dymbëdhjetë parimet që Këshilli i Evropës përdor për të gjykuar një qeverisje vendore: nga zgjedhjet e drejta te llogaridhënia.' },
  { key: 'charter', about: 'Traktati që Shqipëria ka ratifikuar: çfarë u takon bashkive, me çfarë burimesh, dhe çfarë nuk mund t’u marrë shteti.' },
  { key: 'aarhus', about: 'E drejta e banorëve për të ditur, për të marrë pjesë para vendimit dhe për t’u ankuar, kur bëhet fjalë për mjedisin.' },
  { key: 'nature', about: 'Si mbron Evropa natyrën: zonat Natura 2000, habitatet dhe shpendët. Standardi për raste si laguna e Nartës.' },
];

/** Which of our fields each EU framework informs, and what we take from it. */
export const frameworkUse: { key: FrameworkKey; fields: string; take: string; not: string }[] = [
  { key: 'coe12', fields: 'Të gjitha', take: 'Kornizën e përgjithshme: çdo tregues dhe çdo rekomandim lidhet me një ose më shumë nga 12 parimet. Metodën e benchmark-ut ELoGE (vetëvlerësim, prova, zëri i banorëve dhe i këshilltarëve).', not: 'Nuk pretendojmë se bashkitë kanë marrë etiketën ELoGE.' },
  { key: 'charter', fields: 'Shërbimet · Qeverisja', take: 'Ndarjen e kompetencave dhe parimin e subsidiaritetit: për çdo politikë themi kush e ka kompetencën.', not: 'Nuk vlerëson bashki të veçanta.' },
  { key: 'eqi', fields: 'Cilësia · Integriteti', take: 'Dimensionet (cilësia, paanshmëria, korrupsioni) dhe tipin e pyetjeve për përvojën e qytetarëve me shërbimet publike.', not: 'Është anketë rajonale e BE-së; nuk transferojmë pikë.' },
  { key: 'qol', fields: 'Aksesi · Cilësia', take: 'Pyetjet për kënaqësinë me shërbimet, transportin, gjelbërimin dhe administratën; rregullat e kampionimit.', not: 'Rezultatet e qyteteve të anketuara nuk vlejnë për bashkitë e tjera.' },
  { key: 'eurostat', fields: 'Shërbimet · Aksesi', take: 'Përkufizimet e përbashkëta të qytetit dhe zonës urbane/rurale; fjalorin e treguesve.', not: 'Nuk mbulon bashkitë rurale shqiptare.' },
  { key: 'sigma', fields: 'Qeverisja', take: 'Parimet e administratës publike që BE përdor për vendet kandidate: llogaridhënia, ofrimi i shërbimeve, financat publike.', not: 'Matet kryesisht në nivel vendi.' },
  { key: 'procurement', fields: 'Integriteti', take: 'Sinjalet e matshme të prokurimit: ofertues i vetëm, procedura pa thirrje.', not: 'Pamje e pjesshme; nuk provon korrupsion.' },
  { key: 'oecd', fields: 'Integriteti', take: 'Kriteret për sistemet e integritetit: konflikti i interesit, auditimi, qasja në informacion.', not: 'Kryesisht në nivel vendi.' },
  { key: 'ecReport', fields: 'Qeverisja', take: 'Kontekstin kombëtar për reformën e administratës, decentralizimin dhe antikorrupsionin.', not: 'Nuk vlerëson secilën bashki.' },
  { key: 'floods', fields: 'Mjedisi', take: 'Hartat e rrezikut dhe planet e menaxhimit të përmbytjeve si detyrim publik.', not: 'Zbatimi në Shqipëri është i pjesshëm; nuk e masim.' },
  { key: 'eia', fields: 'Integriteti', take: 'Kur një projekt i madh kërkon vlerësim ndikimi në mjedis dhe çfarë duhet publikuar para vendimit.', not: 'Nuk gjykojmë cilësinë e një VNM-je të veçantë.' },
  { key: 'nature', fields: 'Mjedisi', take: 'Si mbrohen zonat natyrore dhe shpendët (si laguna e Nartës): asnjë projekt që i dëmton pa vlerësim të posaçëm.', not: 'Shqipëria nuk është në BE; e marrim si standard, jo si detyrim.' },
  { key: 'bern', fields: 'Mjedisi', take: 'Detyrimin e Shqipërisë, si palë, për të ruajtur habitatet dhe speciet e mbrojtura.', not: 'Detyrim i shtetit; bashkia e zbaton në planet dhe lejet e veta.' },
  { key: 'aarhus', fields: 'Qeverisja · Pjesëmarrja', take: 'Të drejtën e banorëve për informacion, pjesëmarrje para vendimit dhe ankim në çështjet mjedisore.', not: 'Detyrim i shtetit; bashkia e zbaton aty ku vendos.' },
];

/** The 12 CoE principles and how this project gathers evidence for each today. */
export const principleMap: { n: number; data: string; expert: string; survey: string; state: 'pjesërisht' | 'mungon' }[] = [
  { n: 1, data: 'Pjesëmarrja në zgjedhjet vendore (KQZ)', expert: 'Dëgjesat publike dhe çfarë ndryshoi pas tyre', survey: 'A ndihen banorët të dëgjuar', state: 'pjesërisht' },
  { n: 2, data: 'Aksesi në shërbime; raportimet e banorëve dhe përgjigjet', expert: 'Koha e përgjigjes ndaj kërkesave', survey: 'Përvoja e fundit me bashkinë', state: 'pjesërisht' },
  { n: 3, data: 'Mbulimi i shërbimeve sipas njësive', expert: 'Kontrolli i cilësisë në terren', survey: 'Kënaqësia me shërbimet', state: 'pjesërisht' },
  { n: 4, data: '—', expert: 'Çfarë publikon bashkia: buxhet, vendime, kontrata', survey: 'A gjejnë banorët informacionin', state: 'mungon' },
  { n: 5, data: 'Rastet e dokumentuara sipas fazës', expert: 'Gjetjet e KLSH dhe vendimet gjyqësore', survey: '—', state: 'pjesërisht' },
  { n: 6, data: 'Rastet e dokumentuara sipas fazës', expert: 'Rregullat për konfliktin e interesit', survey: 'Përvoja me favorizimin (pyetjet e EQI)', state: 'pjesërisht' },
  { n: 7, data: '—', expert: 'Stafi, kualifikimi dhe trajnimi', survey: '—', state: 'mungon' },
  { n: 8, data: '—', expert: 'Shërbimet dixhitale dhe të dhënat e hapura', survey: 'Përdorimi i shërbimeve online', state: 'mungon' },
  { n: 9, data: 'Aksesi në gjelbërim', expert: 'Planet afatgjata: urbanistikë, klimë, mirëmbajtje', survey: '—', state: 'pjesërisht' },
  { n: 10, data: '—', expert: 'Buxheti, borxhi, detyrimet e prapambetura', survey: 'A dinë banorët ku shkojnë taksat', state: 'mungon' },
  { n: 11, data: 'Hendeku i aksesit mes qytetit dhe fshatit', expert: 'Aksesueshmëria e godinave publike', survey: 'Pengesat për grupet që shpesh mungojnë', state: 'pjesërisht' },
  { n: 12, data: 'Premtimet e mandateve dhe zbatimi i tyre', expert: 'Rekomandimet e auditimit të zbatuara', survey: 'Besimi te bashkia', state: 'pjesërisht' },
];

/**
 * The protest's demands (as on /flamingot/#kerkesat) and the Flamingo principles drawn from them. `local: false`: the
 * demand itself is not a bashkia's to deliver; the principle is what a bashkia can still do in its spirit.
 */
export const demandMap: { demand: string; local: boolean; to: FlamingoKey[] }[] = [
  { demand: 'Dorëheqja e qeverisë dhe një qeveri teknike', local: false, to: ['llogaridhenia'] },
  { demand: 'Ndryshime kushtetuese: të gjithë të barabartë para ligjit, Kodi Zgjedhor, financimi i partive, kufiri i mandateve', local: false, to: ['barazia'] },
  { demand: 'Anulimi i ndryshimeve në ligjin për Zonat e Mbrojtura', local: false, to: ['mjedisi'] },
  { demand: 'Anulimi i ndryshimeve në ligjin për Trashëgiminë Kulturore', local: false, to: ['mjedisi'] },
  { demand: 'Shfuqizimi i “Paketës së Maleve”', local: false, to: ['mjedisi'] },
  { demand: 'Shfuqizimi i statusit të “Investimeve Strategjike”', local: false, to: ['barazia', 'transparenca'] },
  { demand: 'Kontratë e re sociale, pas konsultimit me qytetarët', local: true, to: ['pjesemarrja'] },
];
/**
 * The policies that carry a demand itself down to the bashki, not only its principle: marked with a flamingo on /politikat/.
 * Policy id → the words of the demand (/flamingot/#kerkesat). Keep it short: a shared principle is not a request.
 */
export const demandedPolicies: Record<string, string> = {
  referendum: 'Ndryshime Kushtetuese […] si dhe miratimin e saj me referendum popullor',
  'konsultim-para-vendimit': 'Kontrata e re sociale mes qytetarëve dhe shtetit do të përpilohet pas konsultimit me intelektualë, ekspertë teknikë dhe qytetarë apartiakë',
  'stop-ndertim-gjelber': 'Anulimin e ndryshimeve të bëra në ligjin për ‘Zonat e Mbrojtura’',
  'mbrojtje-zone-e-mbrojtur': 'Anulimin e ndryshimeve të bëra në ligjin për ‘Zonat e Mbrojtura’',
  'park-natyror-bashkiak': 'Anulimin e ndryshimeve të bëra në ligjin për ‘Zonat e Mbrojtura’',
  'pa-resorte-breg': 'Shfuqizimin e statusit dhe të kuadrit ligjor për ‘Investimet Strategjike’',
  'mbrojtje-trashegimise': 'Anulimin e ndryshimeve të bëra në ligjin për “Trashëgiminë kulturore”',
  'paketa-e-maleve-me-degjese': 'Shfuqizimin e paketës ligjore të njohur si “Paketa e Maleve”',
};
/** Principles no demand asks for: added by Plani27, and said so. */
export const addedPrinciples: FlamingoKey[] = ['sherbimet'];

/** The laws the protest contests: a bashkia cannot repeal them, but it decides how it acts under them. */
export const contestedLaws: { law: string; can: string }[] = [
  { law: 'Ligji nr. 81/2017 “Për zonat e mbrojtura” dhe ndryshimet e tij', can: 'Nuk propozon dhe nuk mbështet ndërtim në zona të mbrojtura; publikon çdo kërkesë për leje atje.' },
  { law: 'Ligji nr. 27/2018 “Për trashëgiminë kulturore dhe muzetë” dhe ndryshimet e tij', can: 'Ruan monumentet dhe qendrat historike në planin e vet; kundërshton publikisht prishjet.' },
  { law: 'Ligji nr. 55/2015 “Për investimet strategjike”', can: 'Publikon çdo projekt “strategjik” në territorin e vet dhe mban dëgjesë para çdo mendimi që jep.' },
  { law: '“Paketa e Maleve”', can: 'Nuk kërkon zona të reja pa dëgjesë publike dhe publikon kush kërkon tokë shtetërore; lejet i jep Këshilli Kombëtar i Territorit dhe Ujit.' },
];

/** The other Albanian laws the points rest on, beyond 139/2015. */
export const nationalLaws: { law: string; use: string }[] = [
  { law: 'Ligji nr. 119/2014 “Për të drejtën e informimit”', use: 'Transparenca: çfarë duhet të publikojë bashkia dhe sa shpejt përgjigjet.' },
  { law: 'Ligji nr. 146/2014 “Për njoftimin dhe konsultimin publik”', use: 'Pjesëmarrja: konsultimi para vendimit, me afate.' },
  { law: 'Ligji nr. 107/2014 “Për planifikimin dhe zhvillimin e territorit”', use: 'Plani i përgjithshëm vendor dhe lejet e ndërtimit.' },
  { law: 'Ligji nr. 68/2017 “Për financat e vetëqeverisjes vendore”', use: 'Buxheti, të ardhurat dhe borxhi i bashkisë.' },
  { law: 'Ligji nr. 162/2020 “Për prokurimin publik”', use: 'Integriteti: si jepen kontratat.' },
];

/** The bashkia's own documents, against which a local programme is read. */
export const cityDocs: { doc: string; use: string }[] = [
  { doc: 'Plani i Përgjithshëm Vendor (PPV)', use: 'Ku lejohet të ndërtohet dhe çfarë mbrohet.' },
  { doc: 'Programi Buxhetor Afatmesëm (PBA) dhe buxheti vjetor', use: 'Sa para ka bashkia dhe ku i ka premtuar.' },
  { doc: 'Premtimet e fushatave të kaluara', use: 'Çfarë u premtua dhe çfarë u bë; te faqja e çdo bashkie.' },
];
