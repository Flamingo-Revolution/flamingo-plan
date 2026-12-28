/**
 * Editorial content for Durrës that is not in the Google Sheet: its local points (Pikat vendore), the parts of the
 * programme only Durrës has. `node scripts/editorial.ts --template` copies them into the Pikat vendore tab; once that
 * tab has rows for durres, they replace these.
 *
 * Rules for this file (as for every city file):
 * - The situation says only what the sources say, and who says it; figures from different sources are kept apart.
 * - Every point needs a source URL, at least one EU framework and at least one Flamingo principle (src/data/politikat/catalogue.ts).
 * - Keep `status: 'draft'` until the team and the expert panel have reviewed it.
 */
import type { CityEditorial } from '../types.ts';

const durres: CityEditorial = {
  local: [
    {
      id: 'permbytjet', group: 'F3',
      status: 'draft',
      title: 'Durrësi pa përmbytje: kanalizime të pastra, hartë e rrezikut publike, ndihmë e shpejtë',
      body: 'Çdo kolektor dhe pusetë e ujërave të shiut inventarizohet dhe pastrohet para çdo sezoni shirash, me kalendar dhe raport të publikuar. '
        + 'Ujërat e shiut ndahen nga kanalizimet në lagjet që përmbyten çdo vit (ish-Këneta, Shkozeti, Plazhi, Spitalla), me projekt të publikuar para se të nisë puna. '
        + 'Bashkia harton dhe publikon hartën e rrezikut nga përmbytjet lagje për lagje, sipas Direktivës së BE-së, dhe nuk jep leje ndërtimi në zonat e rrezikut pa studim hidrologjik. '
        + 'Njoftim paraprak me SMS dhe plan evakuimi për çdo lagje; një fond dëmshpërblimi me kritere publike, që paguan brenda 60 ditësh.',
      situation: 'Më 29 janar 2025, rreth dy orë shi përmbytën afro 300 banesa sipas bashkisë, shumica në ish-Kënetë, Shkozet dhe Plazh; banorët fajësuan kanalizimet e bllokuara (Top Channel, Reporter.al). '
        + 'Në janar 2026 qyteti u përmbyt përsëri: banorët e Spitallës protestuan për dy kolektorët kryesorë që nuk funksionojnë dhe kërkuan shpalljen e emergjencës (Citizens.al). '
        + 'Sipas ACQJ, zona që përmbyten në praktikë dalin me rrezik të ulët në dokumentet zyrtare, dhe ish-kënetat u ndërtuan pa studime hidrologjike.',
      target: 'Asnjë banesë e përmbytur nga një shi i zakonshëm deri në 2031; harta e rrezikut publike dhe e përditësuar çdo vit.',
      // Rainwater drainage and civil protection are the bashkia's; the drainage canals and pumping stations are the state's.
      competence: 'e-ndarë',
      cost: 3,
      months: 36,
      frameworks: ['floods', 'coe12'],
      flamingo: ['sherbimet', 'mjedisi', 'transparenca', 'llogaridhenia'],
      expertise: ['hidraulike', 'urbanistike', 'mjedis'],
      sources: [
        { label: 'Top Channel', url: 'https://top-channel.tv/2025/01/30/durresi-300-banesa-te-permbytura-mjaftuan-dy-ore-shi-per-te-futur-ne-kaos-qytetin-ankohen-banoret-rast-i-perseritur/', date: '2025-01-30' },
        { label: 'Reporter.al', url: 'https://www.reporter.al/2025/01/30/uji-mori-perpara-gjithcka-kanalizimet-problematike-permbytin-qindra-banesa-ne-durres/', date: '2025-01-30' },
        { label: 'Citizens.al', url: 'https://citizens.al/2026/01/09/permbytjet-ne-durres-nxisin-protesta-kerkohet-shpallja-e-emergjences/', date: '2026-01-09' },
        { label: 'ACQJ', url: 'https://acqj.al/en/permbytjet-klima-ka-ndryshuar-qeveria-ende-me-projekte-te-viteve-80/' },
      ],
    },
    {
      id: 'porti', group: 'F2',
      status: 'draft',
      title: 'Porti i Durrësit për qytetin, jo për pak njerëz: dritë mbi Porto Romanon dhe marinën',
      body: 'Porti është kompetencë e qeverisë, por qyteti jeton me pasojat. Bashkia kërkon zyrtarisht dhe publikon kontratën e Durrës Yachts & Marina, studimet e fizibilitetit dhe vlerësimet e ndikimit në mjedis të të dy projekteve, '
        + 'dhe mban dëgjesa publike në këshillin bashkiak para çdo vendimi që i kalon. '
        + 'Në planin e qytetit, bregu dhe kalata e portit të vjetër mbeten hapësirë publike e hapur, pa gardhe. '
        + 'Para çdo zhvendosjeje: një plan publik për punonjësit e portit dhe bizneset që jetojnë prej tij, dhe një rrugë për kamionët që nuk kalon nëpër qytet.',
      situation: 'Qeveria planifikon të zhvendosë portin tregtar në Porto Romano dhe ta kthejë portin e sotëm në marinë luksi, nga Durrës Yachts & Marina, ku shteti ka 33% dhe Eagle Hills 67%. '
        + 'Tenderi i parë për portin e ri, me një fond prej rreth 390 milionë eurosh nga buxheti i shtetit, u anulua në 2024 pa oferta të përshtatshme (OBCT, Citizens.al). '
        + 'Sipas ACQJ, nuk është publikuar as projekt i detajuar as studim fizibiliteti për asnjërin projekt, as plan se si do të zhvendoset porti dhe sa do të kushtojë.',
      target: 'Kontratat, studimet dhe VNM-të e të dy projekteve publike; bregu dhe kalata e portit të vjetër hapësirë publike në planin e qytetit.',
      // The port belongs to the state (Autoriteti Portual Durrës); the bashkia holds the city plan, the council and the voice.
      competence: 'qendrore',
      cost: 1,
      months: 12,
      frameworks: ['eia', 'aarhus', 'coe12'],
      flamingo: ['barazia', 'transparenca', 'pjesemarrja', 'mjedisi'],
      expertise: ['juridik', 'urbanistike', 'mjedis', 'ekonomi'],
      sources: [
        { label: 'OBCT', url: 'https://www.balcanicaucaso.org/en/cp_article/port-of-durres-plans-proceed-amid-opacity-and-benefits-for-the-few/' },
        { label: 'Citizens.al', url: 'https://citizens.al/en/2025/08/21/Port-of-Durres-plans-continue-amid-uncertainty-and-benefits-for-a-few-people/', date: '2025-08-21' },
        { label: 'ACQJ', url: 'https://www.acqj.al/en/beogradi-si-pasqyre-per-projektin-durres-yachts-marina/' },
      ],
    },
  ],
};

export default durres;
