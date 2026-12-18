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
 * An entry without `design` (or `text`) is listed as "Në përgatitje" (planned); one with `link` lives elsewhere.
 */
import { newCounties } from '../data/cities.ts';
import { formats, type Design, type Format, type TextDesign, type TextKey } from './kit.ts';
import { factsOf } from './facts.ts';
import { designs, textDesigns } from './designs/index.ts';

export type GroupKey = 'printo' | 'vari' | 'ndaj';
export const groups: Record<GroupKey, { title: string; intro: string }> = {
  printo: { title: 'Printo', intro: 'PDF gati për shtypshkronjë: 300 dpi, 3 mm dalje (bleed) nga çdo anë dhe kuti prerjeje.' },
  vari: { title: 'Vari & ngjit', intro: 'Fletë A4 me vija prerjeje, që i printon kushdo dhe i pret me dorë ose me makinë.' },
  ndaj: { title: 'Ndaj', intro: 'Imazhe për rrjetet sociale, me të dhënat e çdo bashkie.' },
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
  /** How it is drawn (designs/index.ts). Without it (or `text`) the material is planned. */
  design?: Design;
  /** A text material: shown as editable text with a copy button instead of a file. */
  text?: TextDesign;
  /** Checked on paper: shown as Gati rather than Prova. */
  checked?: boolean;
  /** A material that already lives elsewhere on the site, for every bashki. */
  link?: { label: string; href: (slug: string) => string };
}

const base = import.meta.env.BASE_URL;
export const catalogue: MaterialDef[] = [
  // Printo ---------------------------------------------------------------------------------------------------------
  { id: 'poster-a3', group: 'printo', name: 'Poster', design: designs['poster-a3'],
    how: 'Letër mat 150 g. Shtypshkronja e pret në 297 × 420 mm.', use: 'Mure, vitrina, hyrje pallatesh' },
  { id: 'fletepalosje-a5', group: 'printo', name: 'Fletëpalosje', design: designs['fletepalosje-a5'],
    how: 'Dy faqe: faqja 1 para, faqja 2 prapa. Letër 130 g.', use: 'Derë më derë, stenda' },
  { id: 'njoftim-a4', group: 'printo', name: 'Njoftim me shirita', size: 'A4 · 210 × 297 mm, 7 shirita', design: designs['njoftim-a4'],
    how: 'Letër 80 g, printohet edhe në shtëpi, në 100%. Prit vijat midis shiritave deri te vija e sipërme, që të shqyhen një nga një.', use: 'Tabela pallatesh, universitete, bare; çdo shirit ka QR për Raporto' },
  { id: 'vare-dere', group: 'printo', name: 'Varëse dere', design: designs['vare-dere'],
    how: 'Dy faqe, karton 300 g. Kërkoji shtypshkronjës prerjen e vrimës (Ø 34 mm) dhe të çarën, sipas vijës gri.', use: 'Derë më derë, kur nuk hap njeri' },
  { id: 'takim-a4', group: 'printo', name: 'Ftesë për takim', size: 'Fletë A4 · 210 × 297 mm', design: designs['takim-a4'],
    how: 'Printohet në shtëpi, në 100%, letër 80–120 g. Ndrysho datën, orën dhe vendin para se ta printosh.', use: 'Takime lagjeje: tabela, dyqane, hyrje pallatesh' },
  // Vari & ngjit ---------------------------------------------------------------------------------------------------
  { id: 'distinktive', group: 'vari', name: 'Distinktivë', size: '8 në fletë A4 · Ø 58 mm (rreth prerjeje 70 mm)', design: designs.distinktive,
    how: 'Printo në 100% (“Actual size”), letër 90–120 g. Prit sipas rrethit gri për makinë distinktivësh 58 mm.', use: 'Vullnetarë, evente, stenda' },
  { id: 'ngjitese', group: 'vari', name: 'Ngjitëse', size: '6 në fletë A4 · 90 × 90 mm', design: designs.ngjitese,
    how: 'Letër ngjitëse A4 (vinil ose mat), në 100%. Prit sipas vijës gri.', use: 'Laptopë, çanta, dritare; dy prej tyre me QR për faqen e bashkisë dhe për Raporto' },
  // Ndaj -----------------------------------------------------------------------------------------------------------
  { id: 'kartat', group: 'ndaj', name: 'Kartat e bashkisë', format: formats.post,
    how: 'PNG, Instagram 4:5. Shkarko ose ndaj direkt nga telefoni.', use: 'Postime: mbulimi, çfarë mungon, kush qeveris',
    link: { label: 'Hap kartat', href: (slug) => `${base}${slug}/#kartat` } },
  { id: 'story', group: 'ndaj', name: 'Story', design: designs.story, how: 'PNG, 9:16. Shto linkun e bashkisë me ngjitësen “Link” të Instagramit.', use: 'Instagram, Facebook, WhatsApp status' },
  { id: 'takim-story', group: 'ndaj', name: 'Story për takimin', design: designs['takim-story'],
    how: 'PNG, 9:16. Ka të njëjtat tekste si Ftesa për takim: ndrysho njërën, ndryshon edhe tjetra.', use: 'Instagram, WhatsApp status, grupi i lagjes' },
  { id: 'katror', group: 'ndaj', name: 'Postim katror', design: designs.katror, how: 'PNG, 1:1. Vendos linkun e bashkisë në tekstin e postimit.', use: 'Facebook, grupe' },
  { id: 'kopertina', group: 'ndaj', name: 'Kopertina', design: designs.kopertina, how: 'PNG. Në telefon Facebook pret anët; teksti qëndron në mes.', use: 'Faqja ose grupi Facebook i bashkisë' },
  { id: 'postimi-fiksuar', group: 'ndaj', name: 'Teksti i postimit të fiksuar', size: 'Tekst', text: textDesigns['postimi-fiksuar'],
    how: 'Kopjoje, ngjite si postim në grup dhe fiksoje (Pin) në krye.', use: 'Postimi i fiksuar (pinned) në grupin e bashkisë' },
];

export type Status = 'gati' | 'prove' | 'pergatitje';
export const statusLabels: Record<Status, string> = { gati: 'Gati', prove: 'Prova', pergatitje: 'Në përgatitje' };
export const statusOf = (m: MaterialDef): Status => (m.link || ((m.design || m.text) && m.checked) ? 'gati' : m.design || m.text ? 'prove' : 'pergatitje');
export const formatOf = (m: MaterialDef) => m.design?.format ?? m.format;
export const sizeOf = (m: MaterialDef) => m.size ?? formatOf(m)?.label ?? '';
/** The text fields a material can be edited by. */
export const fieldsOf = (m: MaterialDef): TextKey[] => m.design?.fields ?? m.text?.fields ?? [];
/** What a material is delivered as. */
export const extOf = (m: MaterialDef) => (m.text ? 'txt' : formatOf(m)?.unit === 'px' ? 'png' : 'pdf');

/** The editor's address, for a bashki and optionally a material. */
export const editorHref = (slug?: string, id?: string) => {
  const q = new URLSearchParams({ ...(slug ? { bashkia: slug } : {}), ...(id ? { material: id } : {}) }).toString();
  return `${base}fushata/materiale/${q ? `?${q}` : ''}`;
};

/** What the editor's browser script needs: every material as plain data, and the facts of the 46 bashki. */
export const editorData = () => ({
  materials: catalogue.map((m) => ({
    id: m.id, name: m.name, group: m.group, size: sizeOf(m), how: m.how, use: m.use, status: statusOf(m),
    kind: m.design ? 'design' : m.text ? 'text' : m.link ? 'link' : 'planned',
    ext: extOf(m), fields: fieldsOf(m), options: m.design?.options ?? [],
    /** A print format with bleed: crop marks can be added. */
    bleed: !!(m.design && m.design.format.unit === 'mm' && m.design.format.bleed),
    link: m.link && { label: m.link.label, href: m.link.href('__SLUG__') },
  })),
  facts: Object.fromEntries(newCounties.flatMap((c) => c.cities).map((city) => [city.slug, factsOf(city.slug)])),
});
export type EditorData = ReturnType<typeof editorData>;
