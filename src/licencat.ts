/**
 * What each kind of thing here may be used for, in one place: /licencat/, the materials page, the ZIP, the PDFs and the Excel of a
 * bashki read it. Imports nothing but the contact, so the browser can use it too. The code's licence is scripts/local_elections/LICENSE,
 * and that of each dataset is in countries/albania/datasets.toml: change them there first.
 */
import { contactEmail } from './contact.ts';

/** Whom to name when a material is reused. */
export const credit = 'Plani27';
/**
 * The materials have our own licence, not a Creative Commons one: CC licences are given to everyone and cannot leave parties out.
 * The full text is `clauses`, shown on /licencat/ and written in the ZIP. Do not call it CC anywhere.
 */
export const MATERIAL_LICENCE = { name: 'Licenca e materialeve Plani27', version: '1.0', path: 'licencat/' };
/** A party or an affiliate of one needs a licence of its own from the contributors. */
export const partyTerms = `Partitë politike dhe subjektet e lidhura me to (kandidatët, koalicionet, forumet, fondacionet dhe kushdo që punon për to ose në emër të tyre) nuk mbulohen nga kjo licencë: u duhet leje e veçantë me shkrim nga kontribuesit. Kërkoje te ${contactEmail}.`;
export const materialTerms = `Përdori, ndryshoji dhe shpërndaji pa qëllim fitimi, duke përmendur “${credit}”.`;
export const clauses: { title: string; text: string }[] = [
  { title: 'Çfarë mbulon', text: 'Tekstet, dizajnet dhe skedarët e materialeve të fushatës që publikon Plani27. Nuk mbulon të dhënat, hartat, fotot dhe përmbajtjen e të tjerëve brenda tyre: ato mbajnë licencën e vet.' },
  { title: 'Pranimi', text: 'Kush i përdor materialet sipas kësaj licence, i pranon kushtet e saj.' },
  { title: 'Kush mund t’i përdorë', text: 'Çdo person, grup qytetar ose organizatë, përveç atyre te pika 6.' },
  { title: 'Çfarë lejohet', text: 'T’i kopjosh, printosh, ndryshosh dhe shpërndash pa qëllim fitimi, të plota ose pjesë të tyre, në çdo format dhe në çdo vend. Leja është falas, jo ekskluzive dhe nuk i kalohet dikujt tjetër: kush i merr materialet prej teje, e merr lejen drejtpërdrejt nga kontribuesit, me po këto kushte.' },
  { title: 'Pa qëllim fitimi', text: 'Përdorimi nuk duhet të synojë kryesisht përfitim tregtar ose pagesë. Nuk lejohet t’i shesësh ose t’i përfshish në një shërbim me pagesë. Mund të paguash një shtypshkronjë ose një dizajner për t’i përgatitur për përdorimin tënd.' },
  { title: 'Partitë politike dhe subjektet e lidhura me to', text: partyTerms },
  { title: 'Përmendja e burimit', text: `Kur i shpërndan, përmend “${credit}” dhe autorët e shënuar, vendos lidhjen te faqja kur është e mundur, trego nëse i ke ndryshuar dhe ruaj shënimet për të drejtat, licencën dhe përgjegjësinë. Mund ta bësh në çdo mënyrë të arsyeshme për formatin. Nëse kontribuesit e kërkojnë, hiqe përmendjen aq sa është e mundur.` },
  { title: 'E njëjta licencë', text: 'Materialet e ndryshuara shpërndaji me po këtë licencë. Mos shto kushte ose mbrojtje teknike që ua kufizojnë të tjerëve të drejtat që u jep ajo.' },
  { title: 'Pa mbështetje dhe pa mashtrim', text: 'Mos lër të kuptohet se Plani27 ose kontribuesit të mbështesin ose janë të lidhur me ty. Mos i përdor materialet për të mashtruar ose në emër të dikujt tjetër.' },
  { title: 'Të drejta që nuk jepen', text: 'Licenca nuk jep të drejta mbi emrin dhe logon e Plani27, përveç përmendjes së burimit, as mbi markat, patentat, imazhin ose të dhënat personale të dikujt. Të drejtat morale të autorëve mbeten të tyre. Për përdorimet jashtë kësaj licence, kontribuesit ruajnë të drejtën të kërkojnë pagesë.' },
  { title: 'Përjashtimet e ligjit', text: 'Licenca nuk kufizon përdorimet që ligji i lejon pa leje dhe nuk mbulon idetë ose faktet.' },
  { title: 'Pa garanci', text: 'Materialet jepen siç janë, pa asnjë garanci. Për aq sa e lejon ligji, kontribuesit nuk përgjigjen për dëme nga përdorimi i tyre. Kush i përdor përgjigjet vetë për përmbajtjen dhe përdorimin.' },
  { title: 'Kohëzgjatja dhe përfundimi', text: 'Leja vlen sa zgjasin të drejtat e autorit. Kush i shkel kushtet e humbet menjëherë; e rifiton nëse e ndreq shkeljen brenda 30 ditësh nga dita që e merr vesh. Kjo nuk i heq kontribuesve të drejtën të kërkojnë dëmshpërblim për shkeljen. Kush i ka marrë materialet prej tij nuk e humb lejen, nëse i respekton kushtet.' },
  { title: 'Versionet dhe marrëveshjet e tjera', text: 'Plani27 mund ta ndryshojë licencën ose të mos i ofrojë më materialet, por kopjet e marra tashmë mbajnë versionin me të cilin u morën. Leja e veçantë me shkrim është marrëveshje më vete dhe nuk e ndryshon këtë licencë.' },
  { title: 'Interpretimi', text: 'Nëse një pikë nuk zbatohet dot, ndreqet aq sa duhet që të zbatohet dhe të tjerat mbeten në fuqi. Asnjë kusht nuk hiqet dhe asnjë shkelje nuk pranohet pa miratimin me shkrim të kontribuesve.' },
];

export interface Licence { id: string; what: string; licence: string; url?: string; terms: string; /** Said in the Excel of a bashki too. */ inWorkbook?: boolean }
export const licences: Licence[] = [
  { id: 'materialet', what: 'Materialet e fushatës', licence: `${MATERIAL_LICENCE.name} ${MATERIAL_LICENCE.version}`, inWorkbook: true, terms: `${materialTerms} ${partyTerms}` },
  { id: 'osm', what: 'Të dhënat nga OpenStreetMap', licence: 'ODbL 1.0', url: 'https://www.openstreetmap.org/copyright', inWorkbook: true, terms: 'Përmend “© OpenStreetMap contributors”. Një bazë të dhënash e përpunuar prej tyre mban të njëjtën licencë.' },
  { id: 'plani27', what: 'Të dhënat që përpilon Plani27', licence: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed.sq', inWorkbook: true, terms: `Përdori për çdo qëllim, duke përmendur “${credit}”. Vlerat nga OpenStreetMap mbeten ODbL.` },
  { id: 'publike', what: 'Të dhënat e institucioneve', licence: 'Të dhëna publike', inWorkbook: true, terms: 'Përmend institucionin. Çdo skedar e ka licencën e vet te Katalogu i të dhënave.' },
  { id: 'kodi', what: 'Kodi i analizës (local_elections)', licence: 'AGPL-3.0, jo për fitim', terms: 'Kushtet e plota janë te skedari LICENSE i paketës.' },
  { id: 'te-tjerat', what: 'Fotot dhe raportet e të tjerëve', licence: 'E autorit', terms: 'I përkasin autorit ose institucionit të shënuar pranë tyre.' },
];
