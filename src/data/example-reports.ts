/**
 * Example citizen reports, so /harta/ shows what a filled map looks like before the first real report is published.
 * They are invented, marked `example`, labelled "Shembull" on the site, and used only while the Raportimet tab of the
 * reports workbook has no published report (see reportsOf in src/editorial/index.ts). Delete this file's entries once real
 * reports come in, or leave it: real reports replace it on their own.
 */
import type { CitizenReport } from '../editorial/types.ts';

type Example = Omit<CitizenReport, 'id' | 'example'> & { city: string };

const list: Example[] = [
  // Tirana: enough close together to show the bubbles splitting as the map zooms in.
  { city: 'tirane', status: 'hapur', date: '2026-12-08', categories: ['ndricimi', 'rruget'], place: 'Rruga e Kavajës, pranë Kombinatit', at: [19.7806, 41.3196], text: 'Prej dy javësh nuk ndizen dritat në gjithë segmentin. Në mbrëmje kalimtarët ecin në errësirë dhe makinat nuk i shohin.' },
  { city: 'tirane', status: 'hapur', date: '2026-12-05', categories: ['mbetjet'], place: 'Kombinat, rruga Hamdi Sina', at: [19.7832, 41.3181], text: 'Kontejnerët janë plot prej ditësh, mbeturinat kanë dalë në trotuar dhe në rrugë.' },
  { city: 'tirane', status: 'ne-proces', date: '2026-11-28', categories: ['kopshte'], place: 'Kombinat', at: [19.7815, 41.3172], text: 'Kopshti i lagjes ka listë pritjeje me mbi 60 fëmijë. Prindërit u thanë të provojnë vitin tjetër.', response: 'E dërguam te Drejtoria e Arsimit. Na thanë se po shqyrtojnë një grup të ri në janar.', updated: '2026-12-06' },
  { city: 'tirane', status: 'zgjidhur', date: '2026-10-14', categories: ['rruget'], place: 'Blloku, rruga Pjetër Bogdani', at: [19.8147, 41.3221], text: 'Një pus pa kapak në mes të trotuarit, shumë i rrezikshëm për fëmijët.', response: 'Bashkia vendosi kapakun më 21 tetor. Faleminderit që e raportuat!', updated: '2026-10-21' },
  { city: 'tirane', status: 'hapur', date: '2026-12-01', categories: ['gjelberim', 'urbanistika'], place: 'Komuna e Parisit', at: [19.8002, 41.3178], text: 'Lulishtja e vetme e lagjes është rrethuar për ndërtim. Nuk ka asnjë tabelë me leje ndërtimi.' },
  { city: 'tirane', status: 'hapur', date: '2026-11-20', categories: ['transport'], place: 'Laprakë, stacioni i autobusit', at: [19.7928, 41.3452], text: 'Autobusi i linjës vjen çdo 40 minuta në mëngjes, jo çdo 15 si në orar. Stacioni nuk ka strehë.' },
  { city: 'tirane', status: 'ne-proces', date: '2026-11-11', categories: ['uji'], place: 'Selitë', at: [19.8184, 41.3048], text: 'Uji vjen vetëm 4 orë në ditë prej një muaji, edhe pse kemi paguar faturat.', response: 'UKT pranoi problemin me pompën. Premtojnë riparim deri në fund të dhjetorit.', updated: '2026-11-30' },
  { city: 'tirane', status: 'hapur', date: '2026-10-30', categories: ['loje'], place: 'Ali Demi', at: [19.8352, 41.3251], text: 'Këndi i lojërave ka lëkundëse të thyera dhe hekura të dala. Fëmijët luajnë në rrugë.' },
  { city: 'tirane', status: 'zgjidhur', date: '2026-09-18', categories: ['ndricimi'], place: 'Don Bosko', at: [19.8004, 41.3346], text: 'Ndriçimi i rrugës nuk punonte prej muajsh.', response: 'U riparua nga bashkia pas dy raportimeve.', updated: '2026-10-02' },
  { city: 'tirane', status: 'hapur', date: '2026-11-25', categories: ['qeverisja'], text: 'Kërkova tre herë me shkrim informacion për tenderin e pastrimit të lagjes dhe nuk mora asnjë përgjigje.' },
  { city: 'tirane', status: 'hapur', date: '2026-12-10', categories: ['ide'], place: 'Liqeni Artificial', at: [19.8185, 41.3155], text: 'Propozoj korsi biçikletash të ndara nga rruga rreth liqenit, se tani biçikletat dhe këmbësorët përplasen.' },

  { city: 'durres', status: 'hapur', date: '2026-12-03', categories: ['mbetjet'], place: 'Plazh, Rruga Taulantia', at: [19.4705, 41.3132], text: 'Mbeturinat e sezonit janë ende në plazh dhe në kanalet anës rrugës.' },
  { city: 'durres', status: 'ne-proces', date: '2026-11-15', categories: ['uji', 'rruget'], place: 'Spitallë', at: [19.4806, 41.3372], text: 'Pas çdo shiu rruga përmbytet dhe uji hyn nëpër shtëpi.', response: 'Bashkia ka nisur pastrimin e kanalit kryesor.', updated: '2026-12-01' },
  { city: 'durres', status: 'zgjidhur', date: '2026-10-05', categories: ['shkolla'], place: 'Lagjja 13', at: [19.4502, 41.3201], text: 'Shkolla nuk kishte ngrohje në klasat e katit të dytë.', response: 'Ngrohja u rregullua para të ftohtit.', updated: '2026-11-02' },

  { city: 'shkoder', status: 'hapur', date: '2026-11-29', categories: ['rruget', 'transport'], place: 'Rruga e Bahçallëkut', at: [19.5098, 42.0598], text: 'Gropat në rrugë janë aq të thella sa biçikletat nuk kalojnë dot. Shumë njerëz këtu lëvizin me biçikletë.' },
  { city: 'shkoder', status: 'hapur', date: '2026-11-08', categories: ['shendeti'], place: 'Dajç', text: 'Qendra shëndetësore e fshatit hapet vetëm dy ditë në javë.' },

  { city: 'vlore', status: 'hapur', date: '2026-12-02', categories: ['urbanistika'], place: 'Lungomare, Uji i Ftohtë', at: [19.4791, 40.4371], text: 'Ndërtim i ri shumë pranë bregut, pa tabelë leje. Rruga e këmbësorëve është bllokuar.' },
  { city: 'vlore', status: 'ne-proces', date: '2026-11-19', categories: ['ndricimi'], place: 'Skela', at: [19.4851, 40.4502], text: 'Gjysma e dritave në shëtitore nuk punojnë.', response: 'Bashkia tha se po zëvendëson llambat këtë muaj.', updated: '2026-12-04' },

  { city: 'elbasan', status: 'hapur', date: '2026-11-22', categories: ['gjelberim'], place: 'Parku Rinia', at: [20.0857, 41.1105], text: 'Pemët e parkut u prenë dhe nuk u mbollën të reja.' },
  { city: 'korce', status: 'zgjidhur', date: '2026-10-25', categories: ['kulture'], place: 'Pazari i Vjetër', at: [20.7838, 40.6162], text: 'Biblioteka e lagjes ishte mbyllur pa njoftim.', response: 'U rihap me orar të ri nga 1 nëntori.', updated: '2026-11-01' },
  { city: 'korce', status: 'hapur', date: '2026-12-07', categories: ['uji'], text: 'Ujë i turbullt nga rubineti prej një jave në disa pallate.' },
  { city: 'fier', status: 'hapur', date: '2026-11-30', categories: ['mbetjet', 'shendeti'], place: 'Afër lumit Gjanica', at: [19.5651, 40.7218], text: 'Erë e rëndë nga lumi, ku derdhen ujërat e zeza. Fëmijët e lagjes kollen gjithë kohën.' },
  { city: 'berat', status: 'ne-proces', date: '2026-11-12', categories: ['rruget'], place: 'Gorica', at: [19.9465, 40.7041], text: 'Kalldrëmi i rrugicës është prishur dhe të moshuarit rrëzohen.', response: 'Kërkesa është në listën e punimeve të dimrit.', updated: '2026-11-26' },
  { city: 'sarande', status: 'hapur', date: '2026-12-04', categories: ['transport'], text: 'Nuk ka asnjë autobus urban në dimër për lagjet e sipërme.' },
  { city: 'kamez', status: 'hapur', date: '2026-11-27', categories: ['shkolla', 'kopshte'], place: 'Bathore', at: [19.7869, 41.3797], text: 'Shkolla punon me dy turne dhe klasat kanë mbi 40 nxënës.' },
  // F2 · Qytetarët, jo partia: transparency, hiring and permits.
  { city: 'durres', status: 'hapur', date: '2026-12-09', categories: ['qeverisja'], text: 'Bashkia punësoi 14 punonjës të rinj në ndërmarrjen e pastrimit pa asnjë njoftim për konkurs. Askush në lagje nuk e dinte se kishte vende pune.' },
  { city: 'shkoder', status: 'ne-proces', date: '2026-11-24', categories: ['qeverisja'], text: 'Buxheti i vitit 2027 u miratua në këshill pa u publikuar më parë në faqen e bashkisë dhe pa asnjë dëgjesë me banorët.', response: 'Kërkuam me shkrim dokumentin e plotë. Bashkia u përgjigj se do ta publikojë deri më 20 dhjetor.', updated: '2026-12-05' },
  { city: 'elbasan', status: 'hapur', date: '2026-12-06', categories: ['urbanistika', 'qeverisja'], place: 'Rruga Qemal Stafa', text: 'Po ndërtohet një pallat 9-katësh në vend të një shtëpie dykatëshe. Leja nuk gjendet në regjistrin publik dhe në kantier nuk ka tabelë.' },
  { city: 'fier', status: 'zgjidhur', date: '2026-10-20', categories: ['qeverisja'], text: 'Kontrata për ndriçimin e rrugëve nuk ishte publikuar, edhe pse punimet kishin nisur.', response: 'Pas kërkesës sonë, bashkia publikoi kontratën dhe preventivin në faqen e saj.', updated: '2026-11-09' },
  { city: 'kamez', status: 'hapur', date: '2026-11-18', categories: ['urbanistika'], place: 'Valias', text: 'Një lëndinë e caktuar për shkollë në planin e përgjithshëm iu dha një firme ndërtimi. Banorët nuk u pyetën kurrë.' },
  { city: 'tirane', status: 'ne-proces', date: '2026-12-11', categories: ['qeverisja'], place: 'Njësia Administrative 6', text: 'Për një vërtetim banimi duhet të vish tri herë në zyrë dhe sportelisti të thotë të “flasësh me dikë”. Nuk ka orar të shkruar.', response: 'E dërguam te njësia dhe te Avokati i Popullit. Njësia premtoi orar të afishuar dhe aplikim online nga janari.', updated: '2026-12-14' },
  { city: 'lezhe', status: 'zgjidhur', date: '2026-09-30', categories: ['loje'], place: 'Shëngjin', at: [19.5923, 41.8136], text: 'Këndi i lojërave pranë plazhit ishte i mbyllur gjithë verën.', response: 'U hap pas riparimit.', updated: '2026-10-15' },
];

/** The examples by bashki, with ids that cannot clash with those of real reports. */
export const exampleReports: Record<string, CitizenReport[]> = {};
list.forEach(({ city, ...r }, i) => (exampleReports[city] ??= []).push({ ...r, id: `shembull${i + 1}`, example: true }));
