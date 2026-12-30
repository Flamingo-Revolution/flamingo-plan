/**
 * The pages of the menu, one main concept per page. A family is a section of a dropdown (src/layouts/Base.astro) and a strip
 * under the title of its pages (src/components/LayerNav.astro). `menu` says which dropdown: Shtresat for pages with data or a
 * map, Info for pages that explain.
 * To add a page: one line here, and `<LayerNav family="…" />` after its hero (not for a family of one page).
 */
import { hasReports } from '../../editorial/index.ts';

/** `under`: the pages below this address count as this page too. `core`: stays in the menu in the simple view (src/settings.ts); the others are one click away. */
export interface LayerPage { href: string; label: string; under?: boolean; core?: boolean }
interface FamilyOf { menu: 'shtresat' | 'info'; label: string; pages: LayerPage[] }
export const families = {
  profilet: { menu: 'shtresat', label: 'Profilet', pages: [
    { href: '/metodologjia/profilet/', label: 'Profili i çdo bashkie' },
    { href: '/metodologjia/profilet/njesite/', label: 'Profili i çdo njësie' },
  ] },
  sherbimet: { menu: 'shtresat', label: 'Shërbimet', pages: [
    { href: '/performanca/', label: 'Performanca' },
    { href: '/aksesi/', label: 'Aksesi', core: true },
  ] },
  grantet: { menu: 'shtresat', label: 'Grantet', pages: [
    { href: '/grantet/', label: 'Ku shkuan paratë' },
    { href: '/grantet/politikat/', label: 'Sipas politikës' },
    { href: '/grantet/treguesit/', label: 'Sipas nevojës' },
    { href: '/grantet/skemat/', label: 'Ku mund të aplikohet' },
  ] },
  ekonomia: { menu: 'shtresat', label: 'Ekonomia', pages: [
    { href: '/ekonomia/', label: 'Ndërmarrjet', core: true },
    { href: '/ekonomia/ndryshimi/', label: 'Çfarë po ndryshon' },
    { href: '/ekonomia/bizneset/', label: 'Llojet e bizneseve' },
    { href: '/ekonomia/ndertimi/', label: 'Lejet e ndërtimit' },
    { href: '/ekonomia/puna/', label: 'Puna dhe banorët', core: true },
    { href: '/ekonomia/financat/', label: 'Financat e bashkisë', core: true },
  ] },
  studimet: { menu: 'shtresat', label: 'Studimet', pages: [
    { href: '/studimet/', label: 'Studime dhe raporte' },
  ] },
  problemet: { menu: 'shtresat', label: 'Problematikat', pages: [
    { href: '/problemet/', label: 'Çështjet', core: true },
    { href: '/problemet/arkitektura/', label: 'Arkitektura' },
    ...(hasReports ? [{ href: '/harta/', label: 'Harta e raportimeve' }] : []),
  ] },
  treguesit: { menu: 'shtresat', label: 'Treguesit', pages: [
    { href: '/metodologjia/matrica/bashkite/', label: 'Bashkitë dhe treguesit' },
    { href: '/metodologjia/matrica/politikat/', label: 'Politikat dhe treguesit' },
    { href: '/metodologjia/matrica/rregullat/', label: 'Rregullat' },
  ] },
  politikat: { menu: 'shtresat', label: 'Politikat', pages: [
    { href: '/politikat/', label: 'Të gjitha politikat', core: true },
    { href: '/politikat/harta/', label: 'Në hartën e Evropës' },
    { href: '/politikat/partite/', label: 'Sipas krahut politik' },
    { href: '/politikat/premtuar/', label: 'Premtuar më parë' },
    { href: '/politikat/grupet/', label: 'Grupet' },
    { href: '/politikat/test/', label: 'Testo politikën' },
  ] },
  zgjedhjet: { menu: 'shtresat', label: 'Zgjedhjet', pages: [
    { href: '/zgjedhjet/', label: 'Kush qeveris', core: true },
    { href: '/zgjedhjet/perditesimet/', label: 'Përditësimet' },
    { href: '/zgjedhjet/bashkite/', label: 'Bashki për bashki' },
    { href: '/zgjedhjet/lekundja/', label: 'Garat e hapura' },
    { href: '/zgjedhjet/historiku/', label: 'Ciklet që nga 2000' },
    { href: '/zgjedhjet/historiku/bashkite/', label: 'Bashkitë ndër vite' },
  ] },
  metodologjia: { menu: 'info', label: 'Metodologjia', pages: [
    { href: '/metodologjia/', label: 'Si llogaritet', core: true },
    { href: '/metodologjia/kornizat/', label: 'Kornizat' },
    { href: '/metodologjia/programi/', label: 'Si ndërtohet programi' },
    { href: '/metodologjia/shembulli/', label: 'Një shembull', core: true },
    { href: '/metodologjia/qendrueshmeria/', label: 'Sa i qëndrueshëm është' },
  ] },
  kompetencat: { menu: 'info', label: 'Kompetencat', pages: [
    { href: '/qendrore-lokale/', label: 'Kush vendos', core: true },
    { href: '/qendrore-lokale/historiku/', label: 'Çfarë ndryshoi' },
  ] },
  'te-dhenat': { menu: 'info', label: 'Të dhënat e hapura', pages: [
    { href: '/te-dhenat/', label: 'Nga vijnë shifrat', core: true },
    { href: '/te-dhenat/openstreetmap/', label: 'Përmirëso hartën' },
    { href: '/te-dhenat/katalogu/', label: 'Katalogu', under: true, core: true },
    { href: '/te-dhenat-qe-duhen/', label: 'Të dhënat që mungojnë' },
  ] },
} satisfies Record<string, FamilyOf>;
export const familiesIn = (menu: FamilyOf['menu']) => (Object.values(families) as FamilyOf[]).filter((f) => f.menu === menu);
export type Family = keyof typeof families;
