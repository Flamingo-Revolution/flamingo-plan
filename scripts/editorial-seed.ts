/**
 * The mayor in office in each of the 61 bashki, from public sources, as of December 2026. `node scripts/editorial.ts
 * --template` pre-fills the Kandidatët and Karriera tabs with it, so it reaches the Google Sheet when the template is
 * imported. After that the sheet is the source: correct it there, not here.
 *
 * Everything is `draft` until the team has checked it. Sources:
 * - 2023: mayors elected on 14 May 2023, from the "Mayoral results" table of the Wikipedia page on the 2023 Albanian
 *   local elections, cross-checked with the Albanian page. Its notes cover the Kukës by-election (24 Sep 2023), the
 *   Rrogozhinë re-run (23 Jul 2023) and Himarë (Beleri never sworn in; repeat election on 4 Aug 2024).
 * - 2025: the partial elections of 9 Nov 2025 in Berat, Cërrik, Mat, Tepelenë and Vlorë, after the mayors elected in
 *   2023 left office (Wikipedia, results as certified by KQZ; Mesazhi).
 * - Tiranë: Erion Veliaj, in pre-trial detention since February 2025, reinstated by the Constitutional Court on
 *   3 Nov 2025 (BalkanInsight).
 * Vote shares, turnout and the 2027 candidacies are not filled in: the 2023 table gives no shares.
 */
const W2023 = { label: 'Wikipedia: Zgjedhjet vendore 2023', url: 'https://en.wikipedia.org/w/index.php?title=2023_Albanian_local_elections&oldid=1384880636' };
const W2015 = { label: 'Wikipedia: Zgjedhjet vendore 2015', url: 'https://en.wikipedia.org/w/index.php?title=2015_Albanian_local_elections&oldid=1384879819' };
const W2019 = { label: 'Wikipedia: Zgjedhjet vendore 2019', url: 'https://en.wikipedia.org/w/index.php?title=2019_Albanian_local_elections&oldid=1374617976' };
const BIRN = { label: 'BIRN: Kryebashkiakët nën akuzë', url: 'https://www.balkanweb.com/en/The-high-number-of-mayors-under-indictment-exposes-the-degradation-of-local-government./', date: '2026-02-20' };
const W2025 = { label: 'Wikipedia: Zgjedhjet e pjesshme 2025', url: 'https://en.wikipedia.org/w/index.php?title=2025_Albanian_local_elections&oldid=1384698579' };
const KQZ2025 = { label: 'Mesazhi: KQZ shpall rezultatin përfundimtar', url: 'https://www.mesazhi.com/shqiperi-shpallet-rezultati-perfundimtar-per-zgjedhjet-e-pjesshme-lokale/' };

const PS = 'Partia Socialiste';
const PD = 'Partia Demokratike (Bashkë Fitojmë)';

export interface Mayor {
  city: string; id: string; name: string; party: string;
  /** When this mandate began, and how. */
  since: string; how: string;
  source: { label: string; url: string };
  bio?: string; links?: { label: string; url: string }[];
}

const y2023 = (city: string, id: string, name: string, party = PS): Mayor =>
  ({ city, id, name, party, since: '2023–', how: 'zgjedhjeve vendore të 14 majit 2023', source: W2023 });
const y2025 = (city: string, id: string, name: string, share: string): Mayor =>
  ({ city, id, name, party: PS, since: '2025–', how: `zgjedhjeve të pjesshme të 9 nëntorit 2025 (${share} e votave)`, source: W2025, links: [KQZ2025] });

export const mayors: Mayor[] = [
  // Qarku Berat
  y2025('berat', 'ceca', 'Ervin Ceca', '83,4%'),
  y2023('kucove', 'hajdari', 'Kreshnik Hajdari'),
  y2023('polican', 'zotkaj', 'Adriatik Zotkaj'),
  y2023('skrapar', 'mema', 'Adriatik Mema'),
  y2023('dimal', 'memaj', 'Juliana Memaj'),
  // Qarku Dibër
  y2023('bulqize', 'mjeshtri', 'Festime Mjeshtri'),
  y2023('diber', 'spahiu', 'Rrahim Spahiu'),
  y2023('klos', 'kola', 'Valbona Kola'),
  y2025('mat', 'bojni', 'Altin Bojni', '66,5%'),
  // Qarku Durrës
  y2023('durres', 'sako', 'Emiriana Sako'),
  y2023('kruje', 'bushi', 'Artur Bushi'),
  y2023('shijak', 'arbana', 'Elton Arbana'),
  // Qarku Elbasan
  y2023('belsh', 'tafani', 'Arif Tafani'),
  y2025('cerrik', 'doka', 'Florenc Doka', '66,2%'),
  y2023('elbasan', 'llatja', 'Gledian Llatja'),
  y2023('gramsh', 'ajazi', 'Besion Ajazi'),
  y2023('librazhd', 'disha', 'Mariglen Disha'),
  y2023('peqin', 'maci', 'Bukurosh Maçi'),
  y2023('prrenjas', 'belba', 'Nuri Belba'),
  // Qarku Fier
  y2023('divjake', 'gorrea', 'Josif Gorrea'),
  y2023('fier', 'subashi', 'Armando Subashi'),
  y2023('lushnje', 'sefa', 'Eriselda Sefa'),
  y2023('mallakaster', 'ismailaj', 'Qerim Ismailaj'),
  y2023('patos', 'duro', 'Fatjon Duro'),
  y2023('roskovec', 'bufi', 'Majlinda Bufi'),
  // Qarku Gjirokastër
  y2023('dropull', 'toli', 'Dhimitraq Toli'),
  y2023('gjirokaster', 'golemi', 'Flamur Golemi'),
  y2023('kelcyre', 'ndoni', 'Kelmet Ndoni'),
  y2023('libohove', 'hide', 'Leonard Hide'),
  y2023('memaliaj', 'malaj', 'Albert Malaj', 'Partia e Lirisë (Bashkë Fitojmë)'),
  y2023('permet', 'hoxha', 'Alma Hoxha'),
  y2025('tepelene', 'sako', 'Gramos Sako', '77,9%'),
  // Qarku Korçë
  y2023('devoll', 'duro', 'Eduard Duro'),
  y2023('kolonje', 'isaj', 'Erion Isaj'),
  y2023('korce', 'filo', 'Sotiraq Filo'),
  y2023('maliq', 'topciu', 'Gezim Topçiu'),
  y2023('pogradec', 'xhakolli', 'Ilir Xhakolli'),
  y2023('pustec', 'kolefeski', 'Pali Kolefeski'),
  // Qarku Kukës
  y2023('has', 'dauti', 'Miftar Dauti', PD),
  { city: 'kukes', id: 'halilaj', name: 'Albert Halilaj', party: PS, since: '2023–', how: 'zgjedhjeve të pjesshme të 24 shtatorit 2023 (63,7% e votave), të mbajtura pas dorëheqjes së Safet Gjicit', source: W2023 },
  y2023('tropoje', 'byberi', 'Rexhe Byberi'),
  // Qarku Lezhë
  y2023('kurbin', 'cara', 'Majlinda Cara'),
  y2023('lezhe', 'ndreu', 'Pjerin Ndreu'),
  y2023('mirdite', 'melyshi', 'Albert Mëlyshi', PD),
  // Qarku Shkodër
  y2023('fushe-arrez', 'curri', 'Hil Curri', PD),
  y2023('malesi-e-madhe', 'marinaj', 'Tonin Marinaj'),
  y2023('puke', 'dodaj', 'Rrok Dodaj', PD),
  y2023('shkoder', 'beci', 'Benet Beci'),
  y2023('vau-dejes', 'shkreli', 'Kristian Shkreli'),
  // Qarku Tiranë
  y2023('kamez', 'suli', 'Rakip Suli'),
  y2023('kavaje', 'qosja', 'Fisnik Qosja', PD),
  { city: 'rrogozhine', id: 'memolla', name: 'Edison Memolla', party: PS, since: '2023–', how: 'zgjedhjeve të përsëritura të 23 korrikut 2023 (57,6% e votave)', source: W2023 },
  {
    ...y2023('tirane', 'veliaj', 'Erion Veliaj'),
    bio: 'Në paraburgim që nga shkurti 2025, me akuza për korrupsion dhe pastrim parash. Këshilli Bashkiak dhe qeveria e shkarkuan në shtator 2025; Gjykata Kushtetuese e riktheu në detyrë më 3 nëntor 2025 dhe zgjedhjet e pjesshme në Tiranë u anuluan. Në shtator 2026 Gjykata e Lartë vendosi që të mbetet në paraburgim.',
    links: [
      { label: 'BalkanInsight: Kushtetuesja rrëzon shkarkimin', url: 'https://balkaninsight.com/2025/11/03/albania-constitutional-court-overturns-decision-sacking-tirana-mayor/' },
      { label: 'BalkanInsight: Gjykata e Lartë, paraburgimi', url: 'https://balkaninsight.com/2026/09/15/albanias-high-court-rules-against-tirana-mayors-release/bi/' },
    ],
  },
  y2023('vore', 'shera', 'Blerim Shera'),
  // Qarku Vlorë
  y2023('delvine', 'veli', 'Besmir Veli'),
  y2023('finiq', 'cakuli', 'Romeo Çakuli', 'MEGA'),
  { city: 'himare', id: 'tavo', name: 'Vangjel Tavo', party: PS, since: '2024–', how: 'zgjedhjeve të përsëritura të 4 gushtit 2024 (58,6% e votave)', source: W2023 },
  y2023('konispol', 'duli', 'Ergest Duli'),
  y2023('sarande', 'caci', 'Oltian Çaçi'),
  y2023('selenice', 'bellaj', 'Nertil Bellaj'),
  y2025('vlore', 'mersini', 'Brunilda Mersini', '78,4%'),
];

type Src = { label: string; url: string; date?: string };
const BI_COURT = { label: 'BalkanInsight: Kushtetuesja rrëzon shkarkimin', url: 'https://balkaninsight.com/2025/11/03/albania-constitutional-court-overturns-decision-sacking-tirana-mayor/', date: '2025-11-03' };
const BI_HIGH = { label: 'BalkanInsight: Gjykata e Lartë, paraburgimi', url: 'https://balkaninsight.com/2026/09/15/albanias-high-court-rules-against-tirana-mayors-release/bi/', date: '2026-09-15' };
const REPORTER = { label: 'Reporter.al: Zgjedhjet e pjesshme', url: 'https://www.reporter.al/2025/11/09/zgjedhjet-e-pjesshme-vendore-mbyllen-me-pjesemarrje-ne-minimum-historik', date: '2025-11-09' };

/** Documented cases about mayors in office since 2023. Say what the sources say, and the stage they give. */
export const scandals: { city: string; date: string; stage: string; title: string; summary: string; amount?: string; people?: string[]; party?: string; sources: Src[] }[] = [
  {
    city: 'tirane', date: '2025-02-10', stage: 'gjykim', people: ['veliaj'],
    title: 'Dosja Veliaj: akuza për korrupsion dhe pastrim parash',
    summary: 'SPAK arrestoi kryetarin e Bashkisë së Tiranës më 10 shkurt 2025. Në shtator 2025 SPAK e dërgoi dosjen për gjykim në Gjykatën e Posaçme, me 13 akuza për Veliajn dhe 12 për bashkëshorten e tij. Në shtator 2026 Gjykata e Lartë vendosi që ai të mbetet në paraburgim. Veliaj i mohon akuzat dhe thotë se ato janë politike.',
    sources: [
      { label: 'Mesazhi: Arrestohet kryetari i Bashkisë së Tiranës', url: 'https://www.mesazhi.com/arrestohet-kryetari-i-bashkise-se-tiranes-erion-veliaj/', date: '2025-02-10' },
      { label: 'BalkanWeb: SPAK dërgon për gjykim dosjen Veliaj', url: 'https://www.balkanweb.com/en/spak-dergon-per-gjykim-dosjen-veliaj-13-akuza-per-kryebashkiakun-dhe-12-per-bashkeshorten-ajola-xoxa-perfundojne-hetimet-edhe-per-7-biznesmenet-deputeten-e-ps-e-disa-ish-zyrtare/' },
      BI_HIGH,
    ],
  },
  {
    city: 'himare', date: '2023-05-12', stage: 'vendim', people: ['beleri'],
    title: 'Blerja e votave në Himarë',
    summary: 'Fredi Beleri, kandidat i Bashkë Fitojmë, u arrestua më 12 maj 2023, dy ditë para zgjedhjeve, për blerje votash. Fitoi zgjedhjet, por nuk bëri betimin. Në mars 2024 u dënua me 2 vjet burg; vendimin e lanë në fuqi Apeli dhe Gjykata e Lartë, dhe zgjedhjet në Himarë u përsëritën. Beleri i mohon akuzat.',
    sources: [
      { label: 'Greek Reporter: Beleri dënohet me 2 vjet', url: 'https://greekreporter.com/2024/03/05/greek-mayor-fredi-beleris-albania-prison/', date: '2024-03-05' },
      { label: 'AP / ABC News: Gjykata e Lartë e lë në burg', url: 'https://abcnews.go.com/International/wireStory/albanias-supreme-court-leaves-ethnic-greek-mayor-prison-111887139' },
      W2023,
    ],
  },
  {
    city: 'himare', date: '2024-03-23', stage: 'vendim', people: ['goro'],
    title: 'Tjetërsimi i pronave në bregdetin e Himarës',
    summary: 'SPAK arrestoi Jorgo Goron, kryetarin në detyrë të Himarës, në mars 2024, për tjetërsim pronash në dëm të shtetit. GJKKO e dënoi me 2 vjet burg për tjetërsimin e një prone në plazhin e Livadhit (1 vit e 4 muaj, me gjykim të shkurtuar), dhe Apeli e la në fuqi vendimin. SPAK e dërgoi për gjykim edhe për keqpërdorim detyre dhe fshehje pasurie.',
    sources: [
      { label: 'BalkanWeb: GJKKO dënon Jorgo Goron', url: 'https://www.balkanweb.com/tjetersimi-i-prones-ne-livadh-gjkko-denon-me-1-vit-e-4-muaj-burg-ish-kryebashkiakun-e-himares-jorgo-goro/' },
      { label: 'BalkanWeb: Apeli lë në fuqi vendimin', url: 'https://www.balkanweb.com/u-denua-2-vite-burg-per-tjetersim-pronash-ne-livadh-apeli-le-ne-fuqi-vendimin-e-gjkko-per-ish-kryebashkiakun-goro/' },
      { label: 'ABC News Albania: SPAK dërgon Goron për gjykim', url: 'https://abcnews.al/alienation-of-properties-spak-sends-jorgo-goro-to-trial-accused-of-abuse-of-duty-and-concealment-of-assets/' },
    ],
  },
];

const partial = (city: string, id: string, name: string, share: string, turnout: string) => ({
  city, date: '2025-11-09', kind: 'zgjedhje', people: [id], title: `${name} fiton zgjedhjet e pjesshme`,
  summary: `${share} e votave, me pjesëmarrje ${turnout}.`,
  sources: [W2025, KQZ2025],
});

/** Elections, resignations, dismissals and court rulings about who governs, since the 2023 local elections. */
export const events: { city: string; date: string; kind: string; title: string; summary?: string; people?: string[]; sources: Src[] }[] = [
  { city: 'kukes', date: '2023-06-16', kind: 'dorëheqje', title: 'Safet Gjici jep dorëheqjen', summary: 'Kryetari i zgjedhur në maj 2023 dha dorëheqjen pas publikimit të një videoje.', sources: [W2023] },
  { city: 'rrogozhine', date: '2023-07-23', kind: 'zgjedhje', people: ['memolla'], title: 'Edison Memolla rizgjidhet në zgjedhjet e përsëritura', summary: '57,6% e votave, me pjesëmarrje 36,2%.', sources: [W2023] },
  { city: 'kukes', date: '2023-09-24', kind: 'zgjedhje', people: ['halilaj'], title: 'Albert Halilaj fiton zgjedhjet e pjesshme', summary: '63,7% e votave, me pjesëmarrje 45,3%.', sources: [W2023] },
  { city: 'himare', date: '2024-08-04', kind: 'zgjedhje', people: ['tavo'], title: 'Vangjel Tavo fiton zgjedhjet e përsëritura', summary: '58,6% e votave, me pjesëmarrje 37,6%. Zgjedhjet u përsëritën pasi Fredi Beleri nuk bëri betimin dhe Jorgo Goro u arrestua.', sources: [W2023] },
  { city: 'vlore', date: '2025-09-10', kind: 'dorëheqje', title: 'Ermal Dredha jep dorëheqjen', summary: 'Kryetari i zgjedhur në 2023 dha dorëheqjen pa arsye të bëra publike.', sources: [REPORTER, W2025] },
  { city: 'tirane', date: '2025-09-26', kind: 'shkarkim', people: ['veliaj'], title: 'Qeveria shkarkon Erion Veliajn', summary: 'Me propozim të Këshillit Bashkiak, për mungesë në detyrë gjatë paraburgimit. Vendimi u botua në Fletoren Zyrtare dhe u caktuan zgjedhje të pjesshme.', sources: [{ label: 'Citizens.al: Veliaj zyrtarisht i shkarkuar', url: 'https://citizens.al/en/2025/09/26/erion-veliaj-zyrtarisht-i-shkarkuar-vendimi-ne-fletoren-zyrtare/', date: '2025-09-26' }] },
  { city: 'tirane', date: '2025-11-03', kind: 'gjykatë', people: ['veliaj'], title: 'Kushtetuesja rikthen Veliajn në detyrë', summary: 'Gjykata Kushtetuese rrëzoi me 5 vota kundër 3 shkarkimin dhe dekretin e zgjedhjeve; zgjedhjet e pjesshme në Tiranë u anuluan.', sources: [BI_COURT] },
  partial('berat', 'ceca', 'Ervin Ceca', '83,4%', '19,8%'),
  partial('cerrik', 'doka', 'Florenc Doka', '66,2%', '24,6%'),
  partial('mat', 'bojni', 'Altin Bojni', '66,5%', '39,3%'),
  partial('tepelene', 'sako', 'Gramos Sako', '77,9%', '33,8%'),
  partial('vlore', 'mersini', 'Brunilda Mersini', '78,4%', '12,3%'),
  { city: 'tirane', date: '2026-09-15', kind: 'gjykatë', people: ['veliaj'], title: 'Gjykata e Lartë: Veliaj mbetet në paraburgim', summary: 'Gjykata e Lartë rrëzoi kërkesën për lirim; Veliaj mbetet zyrtarisht kryetar i Tiranës.', sources: [BI_HIGH] },
];

// ---------------------------------------------------------------------------------------------------- history

const PARTY: Record<string, string> = {
  PS: 'Partia Socialiste', LSI: 'Lëvizja Socialiste për Integrim', PD: 'Partia Demokratike',
  PDIU: 'Partia Drejtësi, Integrim dhe Unitet', MAEI: 'Aleanca Maqedonase për Integrim Evropian', MEGA: 'MEGA',
};

/**
 * Mayors elected on 21 June 2015 (Wikipedia, "Mayor" table), with the candidate id where the same person is in the
 * Kandidatët tab today. Ura Vajgurore is today's Dimal.
 */
const y2015: [city: string, name: string, party: keyof typeof PARTY, id?: string][] = [
  ['berat', 'Petrit Sinaj', 'LSI'], ['kucove', 'Selfo Kapllani', 'LSI'], ['polican', 'Adriatik Zotkaj', 'PS', 'zotkaj'],
  ['skrapar', 'Nesim Spahiu', 'LSI'], ['dimal', 'Juliana Memaj', 'PS', 'memaj'], ['bulqize', 'Melaim Damzi', 'LSI'],
  ['diber', 'Shukri Xhelili', 'PS'], ['klos', 'Basir Çupa', 'PD'], ['mat', 'Nezir Rizvani', 'PD'], ['durres', 'Vangjush Dako', 'PS', 'dako'],
  ['kruje', 'Artur Bushi', 'PS', 'bushi'], ['shijak', 'Ardian Kokomani', 'PS'], ['belsh', 'Arif Tafani', 'PS', 'tafani'],
  ['cerrik', 'Altin Toska', 'LSI'], ['elbasan', 'Qazim Sejdini', 'LSI'], ['gramsh', 'Luljeta Dollani', 'PS'], ['librazhd', 'Kastriot Gurra', 'PS'],
  ['peqin', 'Saimir Hasalla', 'PDIU'], ['prrenjas', 'Miranda Rira', 'LSI'], ['divjake', 'Fredi Kokoneshi', 'LSI'], ['fier', 'Armando Subashi', 'PS', 'subashi'],
  ['lushnje', 'Fatos Tushe', 'PS', 'tushe'], ['mallakaster', 'Agron Kapllanaj', 'PD'], ['patos', 'Rajmonda Balilaj', 'PS', 'balilaj'],
  ['roskovec', 'Majlinda Bufi', 'PS', 'bufi'], ['dropull', 'Ahilea Deçka', 'PD'], ['gjirokaster', 'Zamira Rami', 'LSI'], ['kelcyre', 'Klement Ndoni', 'PS'],
  ['libohove', 'Luiza Mandi', 'PS', 'mandi'], ['memaliaj', 'Durim Roshi', 'PS'], ['permet', 'Niko Shupuli', 'PD'], ['tepelene', 'Tërmet Peçi', 'PS', 'peci'],
  ['devoll', 'Bledjon Nallbati', 'PS'], ['kolonje', 'Arben Malo', 'PD'], ['korce', 'Sotiraq Filo', 'PS', 'filo'], ['maliq', 'Gëzim Topçiu', 'PS', 'topciu'],
  ['pogradec', 'Eduart Kapri', 'PD', 'kapri'], ['pustec', 'Edmond Themelko', 'MAEI'], ['has', 'Adem Lala', 'PS', 'lala'], ['kukes', 'Bashkim Shehu', 'PD'],
  ['tropoje', 'Besnik Dushaj', 'PD'], ['kurbin', 'Artur Bardhi', 'PS'], ['lezhe', 'Fran Frrokaj', 'PD', 'frrokaj'], ['mirdite', 'Ndrec Dedaj', 'PS'],
  ['fushe-arrez', 'Fran Tuci', 'PS', 'tuci'], ['malesi-e-madhe', 'Tonin Marinaj', 'PS', 'marinaj'], ['puke', 'Gjon Gjonaj', 'PS'], ['shkoder', 'Voltana Ademi', 'PD'],
  ['vau-dejes', 'Zef Hila', 'PD'], ['kamez', 'Xhelal Mziu', 'PD'], ['kavaje', 'Elvis Roshi', 'PS', 'rroshi'], ['rrogozhine', 'Beqir Nuredini', 'PDIU'],
  ['tirane', 'Erion Veliaj', 'PS', 'veliaj'], ['vore', 'Fiqiri Ismaili', 'PD'], ['delvine', 'Rigels Balili', 'LSI'], ['finiq', 'Leonidha Hristo', 'MEGA', 'hristo'],
  ['himare', 'Jorgo Goro', 'PS', 'goro'], ['konispol', 'Shuaip Beqiri', 'PS'], ['sarande', 'Florjana Koka', 'PS'], ['selenice', 'Përparim Shametaj', 'PD'],
  ['vlore', 'Dritan Leli', 'PS'],
];

/** The March 2022 partial elections, held where the mayor elected in 2019 had not taken or kept office. */
const y2022: [city: string, name: string, party: string, id: string, share: string][] = [
  ['vore', 'Blerim Shera', PARTY.PS, 'shera', '69,4%'], ['diber', 'Rrahim Spahiu', PARTY.PS, 'spahiu', '60,8%'],
  ['lushnje', 'Eriselda Sefa', PARTY.PS, 'sefa', '58,8%'], ['shkoder', 'Bardh Spahia', 'Partia Demokratike (Shtëpia e Lirisë)', 'spahia', '43,7%'],
  ['durres', 'Emiriana Sako', PARTY.PS, 'sako', '58,5%'], ['rrogozhine', 'Edison Memolla', PARTY.PS, 'memolla', '60,7%'],
];

/** Mayors in office from 2023 who have since left, and whose successor is in `mayors`. */
const left2025: [city: string, name: string, id: string, to: string][] = [
  ['berat', 'Ervin Demo', 'demo', '2025'], ['mat', 'Agron Malaj', 'malaj', '2025'], ['cerrik', 'Andis Salla', 'salla', '2025'],
  ['tepelene', 'Tërmet Peçi', 'peci', '2025'], ['vlore', 'Ermal Dredha', 'dredha', '2025-09-10'],
];

type Mandate = { city: string; from: string; to?: string; name?: string; candidate?: string; party?: string; how?: string; note?: string; source: { label: string; url: string } };
const partial2022 = new Set(y2022.map(([c]) => c));
/** When the current mandate began, where it was not the regular elections of May 2023 or the partial ones of November 2025. */
const started: Record<string, string> = { kukes: '2023-09', rrogozhine: '2023-07', himare: '2024-08' };

export const mandates: Mandate[] = [
  ...y2015.map(([city, name, party, id]): Mandate => ({
    city, from: '2015', to: city === 'kavaje' ? '2016' : '2019', name, candidate: id, party: PARTY[party], how: 'zgjedhjeve vendore të 2015', source: W2015,
    ...(city === 'kavaje' ? { note: 'Humbi mandatin në 2016 për shkelje të ligjit të dekriminalizimit (BIRN).' } : {}),
  })),
  // 2019: the source gives the winning party, not the mayor. PD and LSI boycotted the vote.
  ...y2015.map(([city]) => city).filter((c) => c !== 'shkoder').map((city): Mandate => ({
    city, from: '2019', to: partial2022.has(city) ? '2022' : city === 'himare' ? undefined : '2023', party: city === 'finiq' ? PARTY.MEGA : PARTY.PS,
    how: 'zgjedhjeve vendore të 2019, të bojkotuara nga PD dhe LSI', source: W2019,
    ...(city === 'tirane' ? { name: 'Erion Veliaj', candidate: 'veliaj', how: 'zgjedhjeve vendore të 2019 (94,2% e votave), të bojkotuara nga PD dhe LSI', source: { label: 'Wikipedia (sq): Zgjedhjet vendore 2019', url: 'https://sq.wikipedia.org/w/index.php?title=Zgjedhjet_vendore_n%C3%AB_Shqip%C3%ABri,_2019&oldid=2961880' } } : {}),
    ...(partial2022.has(city) ? { note: 'Fituesi i 2019 nuk e mori ose nuk e mbajti detyrën; u mbajtën zgjedhje të pjesshme në mars 2022.' } : {}),
  })).filter((m) => m.city !== 'himare'),
  { city: 'shkoder', from: '2019', to: '2022', name: 'Voltana Ademi', party: PARTY.PD, how: 'gjyqit kundër fituesit zyrtar të zgjedhjeve të 2019', source: W2019 },
  ...y2022.map(([city, name, party, id, share]): Mandate => ({ city, from: '2022-03', to: '2023', name, candidate: id, party, how: `zgjedhjeve të pjesshme të marsit 2022 (${share} e votave)`, source: W2019 })),
  // Himarë: Goro stayed in office after 2019 until his arrest, as Beleri, elected in 2023, never took the oath.
  { city: 'himare', from: '2019', to: '2024-03', name: 'Jorgo Goro', candidate: 'goro', party: PARTY.PS, how: 'zgjedhjeve vendore të 2019; mbeti në detyrë pasi Fredi Beleri nuk bëri betimin në 2023', source: W2023 },
  { city: 'himare', from: '2024-03', to: '2024-08', name: 'Arqile Bollano', candidate: 'bollano', party: PARTY.PS, how: 'emërimit si kryetar në detyrë pas arrestimit të Goros', source: BIRN },
  { city: 'kukes', from: '2023-05', to: '2023-06', name: 'Safet Gjici', candidate: 'gjici', party: PARTY.PS, how: 'zgjedhjeve vendore të 14 majit 2023', source: W2023 },
  ...left2025.map(([city, name, id, to]): Mandate => ({ city, from: '2023-05', to, name, candidate: id, party: PARTY.PS, how: 'zgjedhjeve vendore të 14 majit 2023', source: W2023 })),
  ...mayors.map((m): Mandate => ({
    city: m.city, from: started[m.city] ?? (m.since === '2025–' ? '2025-11' : '2023-05'), name: m.name, candidate: m.id, party: m.party, how: m.how, source: m.source,
    ...(m.city === 'rrogozhine' ? { note: 'BIRN (shkurt 2026) e quan ish-kryetar dhe shkruan se u dënua për korrupsion aktiv në zgjedhje: duhet verifikuar nëse është ende në detyrë.' } : {}),
  })),
];

/** Former mayors and past candidates the history or the documented cases refer to. */
export const formers: { city: string; id: string; name: string; party: string; role: string; bio?: string }[] = [
  ...y2015.filter(([city, , , id]) => id && !mayors.some((m) => m.city === city && m.id === id)).map(([city, name, party, id]) =>
    ({ city, id: id!, name, party: PARTY[party], role: 'Ka qenë në krye të bashkisë' })),
  ...left2025.filter(([, , id]) => id !== 'peci').map(([city, name, id]) => ({ city, id, name, party: PARTY.PS, role: 'Ka qenë në krye të bashkisë, 2023–2025' })),
  { city: 'shkoder', id: 'spahia', name: 'Bardh Spahia', party: 'Partia Demokratike (Shtëpia e Lirisë)', role: 'Ka qenë në krye të bashkisë, 2022–2023' },
  { city: 'kukes', id: 'gjici', name: 'Safet Gjici', party: PARTY.PS, role: 'Ka qenë në krye të bashkisë, 2023' },
  { city: 'himare', id: 'bollano', name: 'Arqile Bollano', party: PARTY.PS, role: 'Ka qenë kryetar në detyrë i bashkisë, 2024' },
  { city: 'himare', id: 'beleri', name: 'Fredi Beleri', party: 'Partia Demokratike (Bashkë Fitojmë)', role: 'Fitoi zgjedhjet e 2023, por nuk bëri betimin' },
  { city: 'bulqize', id: 'alla', name: 'Lefter Alla', party: PARTY.PS, role: 'Ka qenë në krye të bashkisë' },
  { city: 'memaliaj', id: 'guci', name: 'Gjolek Guci', party: PARTY.PS, role: 'Ka qenë në krye të bashkisë' },
].map((f) => f.id === 'hristo' ? { ...f, party: '', bio: 'U zgjodh në 2015 me MEGA; BIRN e rendit ndër kryetarët e Partisë Socialiste.' } : f);

const birn = (city: string, id: string, stage: string, date: string, title: string, summary: string) =>
  ({ city, date, stage, people: [id], title, summary: `Sipas BIRN, ${summary}`, sources: [BIRN] });

/** Cases from the BIRN analysis of February 2026 of mayors investigated, indicted or convicted (Veliaj, Beleri, Goro above). */
scandals.push(
  birn('shkoder', 'beci', 'hetim', '2026-02', 'Çështja KESH: favorizim i një kompanie private', 'akuzohet se, si drejtues i KESH-it, favorizoi një kompani private në shkelje të ligjit. Çështja është ende e hapur.'),
  birn('roskovec', 'bufi', 'akuzë', '2025-11', 'Presion ndaj një votuesi të opozitës', 'SPAK e akuzoi në nëntor 2025 për presion ndaj një votuesi të opozitës në zgjedhjet vendore të 2023. SPAK kërkon 2 vjet provë.'),
  birn('kolonje', 'isaj', 'akuzë', '2026-02', 'Shkelje e barazisë në tendera', 'SPAK e akuzoi për shkelje të barazisë në tendera.'),
  birn('lushnje', 'sefa', 'hetim', '2026-02', 'Dhënia me qira e pronës publike', 'SPAK e heton pas një kallëzimi për shkelje të procedurës ligjore në dhënien me qira të pronës publike.'),
  birn('vau-dejes', 'shkreli', 'akuzë', '2025-10', 'Korrupsion zgjedhor', 'SPAK e dërgoi për gjykim në tetor 2025, i akuzuar për korrupsion zgjedhor.'),
  birn('kamez', 'suli', 'hetim', '2026-02', 'Pyetur nga SPAK për shpërdorim detyre', 'është pyetur më shumë se një herë nga SPAK për pretendime për shpërdorim detyre.'),
  birn('tropoje', 'byberi', 'gjykim', '2026-02', 'Hapja e rrugëve: gjykim për shpërdorim detyre', 'gjykohet për shpërdorim detyre në procedurat e hapjes së rrugëve.'),
  birn('kucove', 'hajdari', 'gjykim', '2026-02', 'Formulari i dekriminalizimit', 'SPAK e hetoi për falsifikim të formularit të dekriminalizimit dhe çështja është në gjykim.'),
  birn('mallakaster', 'ismailaj', 'vendim', '2023', 'Formulari i dekriminalizimit', 'në 2023 u shpall fajtor për falsifikim të formularit të dekriminalizimit dhe u dënua me 40 orë punë në interes të komunitetit.'),
  birn('durres', 'dako', 'vendim', '2026-02', 'Shpërdorim detyre në dy çështje', 'Gjykata e Posaçme e shpalli fajtor për shpërdorim detyre në dy çështje dhe e dënoi me 2 vjet e 8 muaj burg.'),
  birn('lushnje', 'tushe', 'vendim', '2024', 'Shpërdorim detyre dhe fshehje pasurie', 'Gjykata e Posaçme e dënoi dy herë gjatë 2022–2024 për shpërdorim detyre dhe fshehje pasurie.'),
  birn('kukes', 'gjici', 'vendim', '2023-06', 'Shpërdorim detyre pas skandalit të 2023', 'u arrestua pas një skandali seksual menjëherë pas zgjedhjeve të 2023 dhe u dënua me 2 vjet burg për shpërdorim detyre.'),
  birn('fushe-arrez', 'tuci', 'vendim', '2023-10', 'Dëm në fondin pyjor', 'në tetor 2023 u dënua me 1 vit burg për shpërdorim detyre që i shkaktoi dëm fondit pyjor.'),
  birn('bulqize', 'alla', 'vendim', '2023-12', 'Shkelje e barazisë në tendera', 'në dhjetor 2023 u dënua me 2 vjet burg për shkelje të barazisë në tendera.'),
  birn('libohove', 'mandi', 'vendim', '2024-06', 'Shpërdorim detyre', 'u dënua në qershor 2024 për shpërdorim detyre.'),
  birn('rrogozhine', 'memolla', 'vendim', '2026-02', 'Korrupsion aktiv në zgjedhje', 'u dënua me 1 vit burg për korrupsion aktiv në zgjedhje. BIRN e quan ish-kryetar të Rrogozhinës.'),
  birn('memaliaj', 'guci', 'akuzë', '2026-02', 'Tendera dhe ankande publike', 'bashkë me zëvendësin e tij dhe dy të tjerë pritet të gjykohet për shkelje të barazisë në tendera dhe ankande publike.'),
  birn('kavaje', 'rroshi', 'akuzë', '2026', 'Abuzime me tenderat', 'humbi mandatin në 2016 për shkelje të ligjit të dekriminalizimit, dhe në 2026 SPAK e dërgoi për gjykim për abuzime me tenderat.'),
  birn('himare', 'bollano', 'hetim', '2026-02', 'Përfitime nga tokat bujqësore', 'SPAK e heton për përfitime abuzive nga sipërfaqe tokash bujqësore.'),
  birn('finiq', 'hristo', 'akuzë', '2026-02', 'Shpërdorim detyre në tendera', 'SPAK e dërgoi për gjykim për shpërdorim detyre në procedurat e tenderave.'),
  birn('has', 'lala', 'vendim', '2021', 'Privatizimi i një godine publike', 'ishte ndër zyrtarët e parë vendorë të dënuar nga Gjykata e Posaçme, në 2021, për shpërdorim detyre gjatë privatizimit të një godine publike.'),
  birn('patos', 'balilaj', 'vendim', '2025-01', 'Shkelje e barazisë në tendera', 'u dënua në janar 2025 për shkelje të barazisë në tendera; dënimi u kthye në provë.'),
  birn('shkoder', 'spahia', 'hetim', '2026-02', 'Moszbatim i vendimeve gjyqësore për Ujësjellësin', 'akuzohet për pengim të zbatimit të vendimeve gjyqësore për shkarkimin dhe emërimin e administratorit të Ujësjellës-Kanalizimeve. Çështja është ende e hapur.'),
  birn('pogradec', 'kapri', 'vendim', '2026-02', 'Punime në kundërshtim me ligjin', 'u dënua, bashkë me dy vartës, për shpërdorim detyre, pasi lejuan punime në kundërshtim me ligjin në një ndërtesë të një kompanie që kishte themeluar vetë.'),
  birn('lezhe', 'frrokaj', 'vendim', '2026-02', 'Tjetërsim pronash', 'Gjykata e Posaçme e Apelit e dënoi me 2 vjet e 8 muaj burg për tjetërsim pronash, në bashkëpunim me zyrtarë të tjerë vendorë.'),
);

import generated from '../data/examples/service-examples.json' with { type: 'json' };

/**
 * Example rows for the Shërbimet tab, in Durrës only, to show how the sheet overrides OpenStreetMap: ratings, OSM tags that put a
 * service in the wrong pillar, and a service missing from OSM. Not field checks: every note says "Shembull" and none
 * has a `kontrolluar` date. Replace them with what the team finds on the ground. `osm` empty: a service to add.
 */
type ServiceExample = { city: string; osm?: string; pillar?: string; name?: string; at?: string; state?: string; quality?: string; note: string };
export const serviceExamples: ServiceExample[] = [
  // Durrës
  { city: 'durres', osm: 'node/6841518667', quality: 'e mirë', note: 'Shembull: kopshti funksionon.' },
  { city: 'durres', osm: 'node/6857509788', quality: 'mesatare', note: 'Shembull: kopshti funksionon; shënoni nëse është publik apo privat.' },
  { city: 'durres', osm: 'node/5146771029', quality: 'mesatare', note: 'Shembull: poliklinika; shënoni pritjen për një vizitë.' },
  { city: 'durres', osm: 'node/6844791151', state: 'nuk ekziston', note: 'Shembull: farmaci bujqësore, jo shërbim shëndetësor për banorët.' },
  { city: 'durres', osm: 'node/6861224002', state: 'nuk ekziston', note: 'Shembull: farmaci bujqësore, jo shërbim shëndetësor për banorët.' },
  { city: 'durres', osm: 'node/6838230354', state: 'nuk ekziston', note: 'Shembull: farmaci veterinare, jo shërbim shëndetësor për banorët.' },
  { city: 'durres', pillar: 'kopshte', name: 'Kopsht (shembull, mungon në OSM)', at: '41.32600, 19.46200', quality: 'mesatare', note: 'Shembull: një kopsht që ekziston por mungon në OpenStreetMap. Vendosni emrin dhe koordinatat e sakta, dhe shtojeni edhe në OSM.' },
];

/**
 * Generated example services, invented, written once to data/examples/service-examples.json: one per pillar in the 250 m
 * cells with the most homes beyond walking distance of it, up to 20 per pillar, in Durrës only. They raise the access
 * figures to show the map with data. Every name and note says "shembull". Empty the file ([]) to take them all out.
 */
serviceExamples.push(...(generated as ServiceExample[]));
