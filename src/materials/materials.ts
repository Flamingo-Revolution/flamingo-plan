/**
 * The campaign kit (Fushata → Materiale): every material in one list, `catalogue`. The editor on /fushata/materiale/
 * reads only this list: pick a bashki, pick a material, change its texts, download. Nothing is built per city: the
 * browser draws the chosen material from the city's facts (facts.ts, sent as JSON) with the same designs (client.ts).
 *
 * To add a material:
 *   1. draw it in src/materials/designs/<id>.ts: a Design (kit.ts) with its format, the text fields it uses and a
 *      function from the city's facts and the texts to its pages, using only the blocks of src/materials/kit.ts;
 *   2. list it in designs/index.ts, and add an entry below with its group and `design`. Set `checked: true` once it
 *      has been checked on paper; until then it shows as "Prova".
 * An entry without `design`, `text` or `cards` is listed as "Në përgatitje" (planned).
 */
import { newCounties } from '../data/bashkite/cities.ts';
import { formats, textFields, type Design, type Format, type TextDesign, type TextKey } from './kit.ts';
import { factsOf } from './facts.ts';
import { designs, textDesigns } from './designs/index.ts';
import { cardFile, cardHref, cardsOf } from '../cards/cards.ts';

export type GroupKey = 'printo' | 'vari' | 'anketa' | 'ndaj' | 'kartat' | 'tekste';
/**
 * The groups of the catalogue. `extra`: kept aside in the editor, i.e. folded in the "Të gjitha" view and left out of
 * the ZIP until ticked (the survey, social posts, share cards, texts: the ZIP is mainly what goes to print).
 */
export const groups: Record<GroupKey, { title: string; intro: string; extra?: boolean }> = {
  printo: { title: 'Printo', intro: 'PDF gati për shtypshkronjë: 300 dpi, 3 mm dalje (bleed) nga çdo anë dhe kuti prerjeje.' },
  vari: { title: 'Vari & ngjit', intro: 'Fletë A4 me vija prerjeje, që i printon kushdo dhe i pret me dorë ose me makinë.' },
  anketa: { title: 'Anketa', intro: 'Pyet banorët për politikat e bashkisë, në letër. Përgjigjet i mban dhe i lexon grupi yt: faqja nuk i mbledh.', extra: true },
  ndaj: { title: 'Ndaj', intro: 'Imazhe për rrjetet sociale, me të dhënat e çdo bashkie.', extra: true },
  kartat: { title: 'Kartat', intro: 'Kartat e faqes së bashkisë, 1080 × 1350 PNG: mbulimi, çfarë mungon, kush qeveris. Janë gati me ngjyrat e Flamingo: tekstet dhe ngjyrat e këtushme nuk i ndryshojnë.', extra: true },
  tekste: { title: 'Tekste', intro: 'Tekste gati për t’u kopjuar: postime, mesazhe, skripte, njoftime. Ndryshoji direkt.', extra: true },
};
export const groupKeys = Object.keys(groups) as GroupKey[];

export interface MaterialDef {
  /** The material's id, also in the editor's address (?material=<id>) and the download's name. */
  id: string;
  group: GroupKey;
  name: string;
  format?: Format;
  /** The size as shown, when the format's label is not enough. */
  size?: string;
  /** How to print or post it: paper, scaling, cutting. */
  how: string;
  /** Where it is used. */
  use: string;
  /** The paper, for the print order sheet in the ZIP (POROSIA.csv); only for what is printed. */
  paper?: string;
  /** How it is drawn (designs/index.ts). Without it (or `text`) the material is planned. */
  design?: Design;
  /** A text material: shown as editable text with a copy button instead of a file. */
  text?: TextDesign;
  /** Checked on paper: shown as Gati rather than Prova. */
  checked?: boolean;
  /**
   * The share cards of the bashki (src/cards/cards.ts) in one of the rows of its page, by the row's id: built as PNGs
   * at /<city>/kartat/<id>.png, one ZIP item each.
   */
  cards?: 'pamje' | 'mungesat' | 'qeverisja' | 'hartat';
}

const base = import.meta.env.BASE_URL;
const cardsHow = 'PNG, Instagram 4:5. Shkarko ose ndaj direkt nga telefoni. Janë të njëjtat karta si te faqja e bashkisë.';
export const catalogue: MaterialDef[] = [
  // Printo ---------------------------------------------------------------------------------------------------------
  { id: 'poster-a3', group: 'printo', name: 'Poster', design: designs['poster-a3'], paper: 'Mat 150 g',
    how: 'Letër mat 150 g. Shtypshkronja e pret në 297 × 420 mm.', use: 'Mure, vitrina, hyrje pallatesh' },
  { id: 'fletepalosje-a5', group: 'printo', name: 'Fletëpalosje', design: designs['fletepalosje-a5'], paper: '130 g, dy anë',
    how: 'Dy faqe: faqja 1 para, faqja 2 prapa. Letër 130 g.', use: 'Derë më derë, stenda' },
  { id: 'programi-a4', group: 'printo', name: 'Programi', size: 'Fletë A4, dy faqe · 210 × 297 mm', design: designs['programi-a4'], paper: '80–120 g, dy anë',
    how: 'Dy faqe: printoji në dy anët e një flete, në 100%, letër 80–120 g. Politikat vijnë nga faqja e bashkisë, deri në dhjetë: ndryshoji te teksti.', use: 'Takime, stenda, derë më derë kur pyesin “çfarë propozoni?”' },
  { id: 'njoftim-a4', group: 'printo', name: 'Njoftim me shirita', size: 'A4 · 210 × 297 mm, 7 shirita', design: designs['njoftim-a4'], paper: '80 g',
    how: 'Letër 80 g, printohet edhe në shtëpi, në 100%. Prit vijat midis shiritave deri te vija e sipërme, që të shqyhen një nga një.', use: 'Tabela pallatesh, universitete, bare; çdo shirit ka QR për Raporto' },
  { id: 'vare-dere', group: 'printo', name: 'Varëse dere', design: designs['vare-dere'], paper: 'Karton 300 g, dy anë, prerje vrime',
    how: 'Dy faqe, karton 300 g. Kërkoji shtypshkronjës prerjen e vrimës (Ø 34 mm) dhe të çarën, sipas vijës gri.', use: 'Derë më derë, kur nuk hap njeri' },
  { id: 'takim-a4', group: 'printo', name: 'Ftesë për takim', size: 'Fletë A4 · 210 × 297 mm', design: designs['takim-a4'], paper: '80–120 g',
    how: 'Printohet në shtëpi, në 100%, letër 80–120 g. Ndrysho datën, orën dhe vendin para se ta printosh.', use: 'Takime lagjeje: tabela, dyqane, hyrje pallatesh' },
  { id: 'rollup', group: 'printo', name: 'Rollup', design: designs.rollup, paper: 'Banner PVC ose poliestër, për stendë rollup 85 × 200 cm',
    how: 'PDF 150 dpi me 3 mm dalje. Poshtë 18 cm mbeten bosh, se hyjnë në kasetë. Përgatite në kompjuter: në telefon PDF-ja del me rezolucion më të ulët.', use: 'Stenda, takime, evente' },
  // The map of missing services (designs/harta.ts, map.ts: A3 poster and post) is parked until it is reworked;
  // it will come back as a group of its own.
  // Vari & ngjit ---------------------------------------------------------------------------------------------------
  { id: 'distinktive', group: 'vari', name: 'Distinktivë', size: '8 në fletë A4 · Ø 58 mm (rreth prerjeje 70 mm)', design: designs.distinktive, paper: '90–120 g, për makinë 58 mm',
    how: 'Printo në 100% (“Actual size”), letër 90–120 g. Prit sipas rrethit gri për makinë distinktivësh 58 mm.', use: 'Vullnetarë, evente, stenda' },
  { id: 'ngjitese', group: 'vari', name: 'Ngjitëse', size: '6 në fletë A4 · 90 × 90 mm', design: designs.ngjitese, paper: 'Letër ngjitëse A4, vinil ose mat',
    how: 'Letër ngjitëse A4 (vinil ose mat), në 100%. Prit sipas vijës gri.', use: 'Laptopë, çanta, dritare; dy prej tyre me QR për faqen e bashkisë dhe për Raporto' },
  { id: 'regjistrimi-a4', group: 'vari', name: 'Fletë regjistrimi', size: 'Fletë A4 · 14 vullnetarë', design: designs['regjistrimi-a4'], paper: '80 g',
    how: 'Printohet në shtëpi, në 100%. Mbaje në stendë me një stilolaps; fotografoje në fund të ditës dhe hidhi emrat te ekipi, pastaj grije.', use: 'Stenda, takime, derë më derë' },
  // Anketa ---------------------------------------------------------------------------------------------------------
  { id: 'pyetesori-a4', group: 'anketa', name: 'Pyetësori', size: 'Fletë A4 · një për person', design: designs['pyetesori-a4'], paper: '80 g',
    how: 'Printohet në shtëpi, në 100%, bardhë e zi mjafton. Politikat vijnë nga faqja e bashkisë: hiq ose shto te teksti para se ta printosh.', use: 'Derë më derë, stenda, takime' },
  { id: 'permbledhja-a4', group: 'anketa', name: 'Përmbledhja e përgjigjeve', size: 'Fletë A4 · 20 veta', design: designs['permbledhja-a4'], paper: '80 g',
    how: 'Printohet në shtëpi, në 100%. Një fletë për çdo 20 pyetësorë, me të njëjtat politika si pyetësori.', use: 'Pas anketës, për të numëruar përgjigjet' },
  { id: 'si-pyetet', group: 'anketa', name: 'Si bëhet anketa', size: 'Tekst', text: textDesigns['si-pyetet'],
    how: 'Dërgoja kujt do të pyesë, para daljes.', use: 'Vullnetarët që bëjnë anketën' },
  // Ndaj -----------------------------------------------------------------------------------------------------------
  { id: 'story', group: 'ndaj', name: 'Story', design: designs.story, how: 'PNG, 9:16. Shto linkun e bashkisë me ngjitësen “Link” të Instagramit.', use: 'Instagram, Facebook, WhatsApp status' },
  { id: 'takim-story', group: 'ndaj', name: 'Story për takimin', design: designs['takim-story'],
    how: 'PNG, 9:16. Ka të njëjtat tekste si Ftesa për takim: ndrysho njërën, ndryshon edhe tjetra.', use: 'Instagram, WhatsApp status, grupi i lagjes' },
  { id: 'politikat-post', group: 'ndaj', name: 'Problemi dhe politika', design: designs['politikat-post'], how: 'PNG, Instagram 4:5. Tri shifra, secila me politikën që i përgjigjet.', use: 'Instagram, Facebook, grupet e lagjes' },
  { id: 'katror', group: 'ndaj', name: 'Postim katror', design: designs.katror, how: 'PNG, 1:1. Vendos linkun e bashkisë në tekstin e postimit.', use: 'Facebook, grupe' },
  { id: 'kopertina', group: 'ndaj', name: 'Kopertina', design: designs.kopertina, how: 'PNG. Në telefon Facebook pret anët; teksti qëndron në mes.', use: 'Faqja ose grupi Facebook i bashkisë' },
  // Kartat ---------------------------------------------------------------------------------------------------------
  // One entry per row of cards on the bashki's page; how many cards each has depends on the bashki.
  { id: 'kartat-pamje', group: 'kartat', name: 'Në një vështrim', format: formats.post, cards: 'pamje', how: cardsHow,
    use: 'Postimi i parë: mbulimi i shërbimeve, treguesit, krahasimi me qarkun' },
  { id: 'kartat-mungesat', group: 'kartat', name: 'Çfarë mungon', format: formats.post, cards: 'mungesat', how: cardsHow,
    use: 'Një postim për çdo shërbim që mungon, njësitë e harruara, problemet' },
  { id: 'kartat-qeverisja', group: 'kartat', name: 'Kush qeveris', format: formats.post, cards: 'qeverisja', how: cardsHow,
    use: 'Kryetari, gara 2027, skandalet, me burime' },
  { id: 'kartat-hartat', group: 'kartat', name: 'Hartat', format: formats.post, cards: 'hartat', how: cardsHow,
    use: 'Harta e aksesit sipas njësive administrative' },
  // Tekste ---------------------------------------------------------------------------------------------------------
  { id: 'postimi-fiksuar', group: 'tekste', name: 'Teksti i postimit të fiksuar', size: 'Tekst', text: textDesigns['postimi-fiksuar'],
    how: 'Kopjoje, ngjite si postim në grup dhe fiksoje (Pin) në krye.', use: 'Postimi i fiksuar (pinned) në grupin e bashkisë' },
  { id: 'mesazhi-whatsapp', group: 'tekste', name: 'Mesazh për WhatsApp', size: 'Tekst', text: textDesigns['mesazhi-whatsapp'],
    how: 'Kopjoje dhe dërgoje te kontaktet ose te një listë transmetimi (broadcast).', use: 'WhatsApp, Viber, Messenger' },
  { id: 'skripti-dere', group: 'tekste', name: 'Skripti derë më derë', size: 'Tekst', text: textDesigns['skripti-dere'],
    how: 'Printoje ose dërgoja vullnetarëve para daljes. Plotëso takimin te tekstet e Ftesës.', use: 'Vullnetarët, derë më derë' },
  { id: 'njoftim-shtypi', group: 'tekste', name: 'Njoftim për shtyp', size: 'Tekst', text: textDesigns['njoftim-shtypi'],
    how: 'Plotëso [kllapat]: data, citimi, kontakti. Dërgoje me hartën (PNG) bashkëngjitur.', use: 'Media lokale, portale' },
];

/** What a material is: drawn here, text to copy, the share cards of the bashki, or not made yet. */
export type Kind = 'design' | 'text' | 'cards' | 'planned';
export const kindOf = (m: MaterialDef): Kind => (m.design ? 'design' : m.text ? 'text' : m.cards ? 'cards' : 'planned');

export type Status = 'gati' | 'prove' | 'pergatitje';
export const statusLabels: Record<Status, string> = { gati: 'Gati', prove: 'Prova', pergatitje: 'Në përgatitje' };
/** The cards are checked on their own page; a drawn or text material once checked on paper. */
export const statusOf = (m: MaterialDef): Status => ({ cards: 'gati', planned: 'pergatitje', design: m.checked ? 'gati' : 'prove', text: m.checked ? 'gati' : 'prove' } as const)[kindOf(m)];
export const formatOf = (m: MaterialDef) => m.design?.format ?? m.format;
export const sizeOf = (m: MaterialDef) => m.size ?? formatOf(m)?.label ?? '';
/** The text fields a material can be edited by. */
export const fieldsOf = (m: MaterialDef): TextKey[] => m.design?.fields ?? m.text?.fields ?? [];
/** The most lines a material shows of each of its fields, where there is a limit (the editor warns past it). */
export const linesOf = (m: MaterialDef): Partial<Record<TextKey, number>> => (m.design
  ? Object.fromEntries(m.design.fields.map((k) => [k, m.design!.lines?.[k] ?? (textFields[k] as { lines?: number }).lines]).filter(([, n]) => typeof n === 'number'))
  : {});
/** What a material is delivered as. */
export const extOf = (m: MaterialDef) => (m.text ? 'txt' : formatOf(m)?.unit === 'px' ? 'png' : 'pdf');

/** The editor's address, for a bashki and optionally a material. */
export const editorHref = (slug?: string, id?: string) => {
  const q = new URLSearchParams({ ...(slug ? { bashkia: slug } : {}), ...(id ? { material: id } : {}) }).toString();
  return `${base}fushata/materiale/${q ? `?${q}` : ''}#editori`;
};

/** What the editor's browser script needs: every material as plain data, and the facts of the 46 bashki. */
export const editorData = () => ({
  materials: catalogue.map((m) => ({
    id: m.id, name: m.name, group: m.group, paper: m.paper ?? '', size: sizeOf(m), how: m.how, use: m.use, status: statusOf(m),
    kind: kindOf(m), cards: m.cards ?? '',
    /** In the ZIP unless unticked; the materials of the `extra` groups are left out unless ticked. */
    zip: !groups[m.group].extra,
    ext: extOf(m), fields: fieldsOf(m), options: m.design?.options ?? [], lines: linesOf(m),
    /** A print format with bleed: crop marks can be added. */
    bleed: !!(m.design && m.design.format.unit === 'mm' && m.design.format.bleed),
  })),
  facts: Object.fromEntries(newCounties.flatMap((c) => c.cities).map((city) => [city.slug, factsOf(city.slug)])),
  /** The share cards of each bashki, without their drawing: where the PNG is and what to call it. */
  cards: Object.fromEntries(newCounties.flatMap((c) => c.cities).map((city) => [city.slug, cardsOf(city.slug).flatMap((r) =>
    r.cards.map((k) => ({ id: k.id, title: k.title, alt: k.alt, row: r.id, rowTitle: r.title, draft: !!k.draft, href: cardHref(city.slug, k.id), file: cardFile(city.slug, k.id) })))])),
});
export type EditorData = ReturnType<typeof editorData>;
