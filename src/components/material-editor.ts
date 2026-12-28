/**
 * The materials editor on /fushata/materiale/ (MaterialEditor.astro): 1. pick a bashki, 2. pick a material, 3. change
 * its texts, 4. download. Reads every material and the facts of the 46 bashki from #kit-data; the city's default
 * texts come from its facts (defaultTexts). Edits are kept in localStorage per bashki, so a field changed for one
 * material shows on every material that uses it. The choice is kept in the address (?bashkia=…&material=…) so it can
 * be shared. The renderer (src/materials/client.ts: satori, fonts, pdf-lib) draws the preview and the download.
 *
 * The view "Të gjitha" (?pamja=te-gjitha) shows every material of the bashki at once, small, with every text field in
 * the panel: a change redraws only the materials that use the field, one at a time. Each material has a box for the
 * ZIP. Most are in it unless unticked; those of the extra groups (materials.ts) are out unless ticked. Both kinds of
 * choice are kept in localStorage (for every bashki), so a material added later follows its default.
 *
 * The share cards (group Kartat) are the PNGs built for each bashki page (src/cards/cards.ts): not drawn here and not
 * changed by the texts or colours. The grid has one tile per card of the bashki; the single view shows them all.
 *
 * Hand-off ("Paketa"): the texts of the bashki, the colours, the settings and the ZIP's choice go in one JSON file
 * (paketa.json, also inside every ZIP) that someone else opens here to carry on. A short version code, from those same
 * contents, goes in the file names and LEXOME.txt; the ZIP also has POROSIA.csv, the order sheet for the print shop.
 */
import { textDesigns } from '../materials/designs/index.ts';
import { contactEmail } from '../contact.ts';
import { settings as visitor } from '../settings.ts';
import { colorMap, imprintOpen, isLogo, lines, defaultOptions, pickScheme, defaultScheme, defaultTexts, recolorText, schemeOf, schemes, webUrl, type CityFacts, type Options, type QrKey, type Scheme, type SchemeChoice, type SchemeKey, type TextKey, type Texts, type ThemeKey } from '../materials/kit.ts';
import type { EditorData } from '../materials/materials.ts';
import { unzipFile } from '../materials/zip.ts';

interface Saved { texts: Partial<Texts>; own: Record<string, string> }
type Material = EditorData['materials'][number];
type View = 'nje' | 'te-gjitha';
type ShareCard = EditorData['cards'][string][number];

/** The editor's memory in this browser: JSON under plani27:materiale:<key>. Private mode keeps it for the visit only. */
const PREFIX = 'plani27:materiale:';
function stored<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(PREFIX + key); return v === null ? fallback : (JSON.parse(v) as T) ?? fallback; } catch { return fallback; }
}
function keep(key: string, value: unknown) {
  try { if (value === undefined) localStorage.removeItem(PREFIX + key); else localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode */ }
}
/** SVG pages as <img>s; the object URLs are given back to be revoked when the images are replaced. */
function svgImages(svgs: string[], alt: (i: number) => string, lazy = false) {
  const urls = svgs.map((s) => URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })));
  const imgs = urls.map((src, i) => Object.assign(document.createElement('img'), { src, alt: alt(i), ...(lazy ? { loading: 'lazy' } : {}) }));
  return { urls, imgs };
}
/** "Faqja 2" when a material has more than one page. */
const pageAlt = (name: string, n: number, i: number) => `${name}${n > 1 ? `, faqja ${i + 1}` : ''}`;
/** What can go in the ZIP: a material, or one share card of the bashki. */
interface Item { id: string; group: string; name: string; zip: boolean; m?: Material; card?: ShareCard }

export function startEditor() {
  const root = document.querySelector<HTMLElement>('[data-editor]');
  const dataEl = document.getElementById('kit-data');
  if (!root || !dataEl) return;
  const data = JSON.parse(dataEl.textContent!) as EditorData;
  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!;

  const citySel = $<HTMLSelectElement>('[data-city]');
  const choices = [...root.querySelectorAll<HTMLInputElement>('input[name="material"]')];
  const fieldEls = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-field]')];
  const previews = $<HTMLElement>('[data-previews]');
  const textBox = $<HTMLElement>('[data-textbox]');
  const textArea = $<HTMLTextAreaElement>('[data-text]');
  const download = $<HTMLButtonElement>('[data-download]');
  const editable = $<HTMLButtonElement>('[data-editable]');
  const planned = $<HTMLElement>('[data-planned]');
  const resetBtn = $<HTMLButtonElement>('[data-reset]');
  const noFields = $<HTMLElement>('[data-nofields]');
  const status = $<HTMLElement>('[data-status]');
  const share = $<HTMLButtonElement>('[data-share]');
  const allBtn = $<HTMLButtonElement>('[data-all]');
  const allStatus = $<HTMLElement>('[data-allstatus]');
  const optEls = [...root.querySelectorAll<HTMLElement>('[data-opt]')];
  const themeEls = [...root.querySelectorAll<HTMLInputElement>('input[name="tema"]')];
  const qrSel = $<HTMLSelectElement>('[data-qr]');
  const qrUrlBox = $<HTMLElement>('[data-qrurl]');
  const qrUrlIn = $<HTMLInputElement>('[data-qrurl-input]');
  const qrUrlHint = $<HTMLElement>('[data-qrurl-hint]');
  const prerje = $<HTMLInputElement>('[data-prerje]');
  const shenim = $<HTMLInputElement>('[data-shenim]');
  const shenimBox = $<HTMLElement>('[data-shenim-box]');
  const logoBox = $<HTMLElement>('[data-logo-box]');
  const logoIn = $<HTMLInputElement>('[data-logo-in]');
  const logoImg = $<HTMLImageElement>('[data-logo-img]');
  const logoRemove = $<HTMLButtonElement>('[data-logo-remove]');
  const logoStatus = $<HTMLElement>('[data-logo-status]');
  const schemeSel = $<HTMLSelectElement>('[data-scheme]');
  const roleEls = [...root.querySelectorAll<HTMLInputElement>('[data-role]')];
  const themeSwatches = [...root.querySelectorAll<HTMLElement>('.theme span[data-bg]')];
  const viewEls = [...root.querySelectorAll<HTMLInputElement>('input[name="pamja"]')];
  const grid = $<HTMLElement>('[data-grid]');
  const cardEls = new Map([...root.querySelectorAll<HTMLElement>('[data-card]')].map((el) => [el.dataset.card!, el]));
  const pickEls = () => [...root.querySelectorAll<HTMLInputElement>('[data-pick]')];
  const cityCardsEl = root.querySelector<HTMLElement>('[data-citycards]');
  const shareCardsEl = $<HTMLElement>('[data-sharecards]');
  const cardTpl = $<HTMLTemplateElement>('[data-cardtpl]');
  const figTpl = $<HTMLTemplateElement>('[data-figtpl]');
  const subTpl = $<HTMLTemplateElement>('[data-subtpl]');
  const pickCount = $<HTMLElement>('[data-pickcount]');
  const groupEls = [...root.querySelectorAll<HTMLInputElement>('[data-pickgroup]')];
  const canShareFiles = typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });

  // State -----------------------------------------------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  let slug = [params.get('bashkia'), visitor().bashkia].find((s) => s && data.facts[s]) ?? citySel.value;
  let material: Material = data.materials.find((m) => m.id === params.get('material'))
    ?? data.materials.find((m) => m.kind === 'design')!;
  let view: View = params.get('pamja') === 'te-gjitha' ? 'te-gjitha' : 'nje';
  const all = () => view === 'te-gjitha';
  /** The materials of the "Të gjitha" view and the ZIP, in the catalogue's order. */
  const gridMaterials = data.materials.filter((m) => cardEls.has(m.id));
  /** The materials the panel and the warnings are about: the one shown, or all of them. */
  const inView = () => (all() ? gridMaterials : [material]);
  // The ZIP's choice: `unpicked`, those in it by default that were unticked; `chosen`, those out by default (the
  // extra groups) that were ticked.
  const unpicked = new Set(stored<string[]>('zip-pa', []));
  const chosen = new Set(stored<string[]>('zip-me', []));
  const facts = (): CityFacts => data.facts[slug];
  const shareCards = (): ShareCard[] => data.cards[slug] ?? [];
  const cardKey = (c: ShareCard) => `karta-${c.id}`;
  /** The materials of the cards: one per row of the bashki's page (materials.ts). */
  const rowMaterials = data.materials.filter((m) => m.kind === 'cards');
  const rowOf = (c: ShareCard) => rowMaterials.find((m) => m.cards === c.row);
  /** Everything that can go in the ZIP, in the grid's order: the materials, then the cards in their group's place. */
  const items = (): Item[] => {
    const ms: Item[] = gridMaterials.map((m) => ({ id: m.id, group: m.group, name: m.name, zip: m.zip, m }));
    const cs: Item[] = shareCards().map((c) => ({ id: cardKey(c), group: rowOf(c)?.group ?? '', name: `Karta: ${c.title}`, zip: false, card: c }))
      .filter((it) => rowOf(it.card!));
    const order = data.materials.map((m) => m.group).filter((g, i, a) => a.indexOf(g) === i);
    return [...ms, ...cs].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  };
  const isIn = (it: Item) => (it.zip ? !unpicked.has(it.id) : chosen.has(it.id));
  const setIn = (it: Item, on: boolean) => {
    if (it.zip) { if (on) unpicked.delete(it.id); else unpicked.add(it.id); }
    else if (on) chosen.add(it.id); else chosen.delete(it.id);
  };
  const picked = () => items().filter(isIn);
  // The edits of a bashki are kept under its slug.
  const load = (): Saved => ({ texts: {}, own: {}, ...stored<Partial<Saved>>(slug, {}) });
  let saved = load();
  const save = () => keep(slug, saved);
  const defaults = () => defaultTexts(facts());
  const texts = (): Texts => ({ ...defaults(), ...saved.texts });
  // The settings (layout, QR target, crop marks) are one for the whole editor, like the colours: every material, every
  // bashki and the ZIP use them.
  let settings = stored<Partial<Options>>('cilesimet', {});
  const saveSettings = () => keep('cilesimet', settings);
  const opts = (): Options => ({ ...defaultOptions, ...settings });
  const edited = () => inView().some((m) => m.fields.some((k) => saved.texts[k] !== undefined) || saved.own[m.id] !== undefined);
  // File names carry the day and the version code, so a file that travels alone still says what it was made from.
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const stamp = () => `${today()}-${code()}`;
  const fileName = (m: Material) => `plani27-${slug}-${m.id}-${stamp()}.${m.ext}`;

  // The colour scheme: one for the whole editor (a party's colours do not change from one bashki to the next), kept
  // in localStorage and in the address as ?ngjyrat=<palette> or ?ngjyrat=<four hex colours, joined by ->.
  const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);
  const fromParam = (v: string | null): SchemeChoice | undefined => {
    if (!v) return undefined;
    if (v in schemes) return { key: v as SchemeKey, own: pickScheme(schemes[v as keyof typeof schemes]) };
    const [kryesore, theksi, boja, letra] = v.split('-').map((x) => `#${x}`);
    return [kryesore, theksi, boja, letra].every((x) => x && isHex(x)) ? { key: 'imja', own: { kryesore, theksi, boja, letra } } : undefined;
  };
  /** A colour choice kept or received (localStorage, a package), if it is one. */
  function schemeFrom(v: unknown): SchemeChoice | undefined {
    const x = v as Partial<SchemeChoice> | null;
    if (!x || typeof x.key !== 'string' || !(x.key === 'imja' || x.key in schemes)) return undefined;
    const own = pickScheme({ ...defaultScheme.own, ...(x.own ?? {}) });
    if (!Object.values(own).every((h) => typeof h === 'string' && isHex(h))) return undefined;
    return { key: x.key as SchemeKey, own };
  }
  const toParam = (s: SchemeChoice) => (s.key === 'imja' ? Object.values(pickScheme(s.own)).map((x) => x.slice(1)).join('-') : s.key);
  let scheme: SchemeChoice = fromParam(params.get('ngjyrat')) ?? schemeFrom(stored('ngjyrat', null)) ?? defaultScheme;
  const colors = (): Scheme => schemeOf(scheme);
  const saveScheme = () => keep('ngjyrat', scheme);
  const fillScheme = () => {
    schemeSel.value = scheme.key;
    $<HTMLElement>('[data-schemename]').textContent = schemeSel.selectedOptions[0]?.textContent ?? '';
    const s = colors();
    for (const r of roleEls) r.value = s[r.dataset.role as keyof Scheme];
    const m = colorMap(s);
    for (const sw of themeSwatches) { sw.style.background = recolorText(sw.dataset.bg!, m); sw.style.color = recolorText(sw.dataset.fg!, m); }
  };

  const client = () => import('../materials/client.ts');

  // Package ---------------------------------------------------------------------------------------------------------
  const PKG = 'plani27-materiale';
  /** The version code: 6 hex digits from the texts, colours and settings (FNV-1a). */
  const code = () => {
    let h = 0x811c9dc5;
    for (const ch of JSON.stringify([slug, saved.texts, saved.own, toParam(scheme), settings])) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
  };
  const pkg = () => ({
    lloji: PKG, versioni: 1, kodi: code(), krijuar: new Date().toISOString(),
    bashkia: slug, emri: facts().name, tekstet: saved.texts, tekstetEPlota: saved.own,
    ngjyrat: scheme, cilesimet: settings, zipPa: [...unpicked], zipMe: [...chosen],
  });
  const pkgJson = () => JSON.stringify(pkg(), null, 2);
  const pkgStatus = $<HTMLElement>('[data-pkg-status]');
  const fillCode = () => { for (const el of root.querySelectorAll<HTMLElement>('[data-pkg-code]')) el.textContent = code(); };
  /** Opens a package (.json, or the paketa.json inside a ZIP of this editor), for its bashki, after asking. */
  async function openPackage(file: File) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const raw = isZip ? unzipFile(bytes, 'paketa.json') : bytes;
    if (!raw) throw new Error(isZip ? 'Ky ZIP nuk ka paketë brenda (paketa.json).' : 'Skedari është bosh.');
    let p: Record<string, unknown>;
    try { p = JSON.parse(new TextDecoder().decode(raw)); } catch { throw new Error('Skedari nuk është paketë materialesh.'); }
    if (p?.lloji !== PKG) throw new Error('Skedari nuk është paketë materialesh.');
    const target = typeof p.bashkia === 'string' && data.facts[p.bashkia] ? p.bashkia : slug;
    const name = data.facts[target].name;
    // Only what the editor knows: the kit's text fields, the text materials, the settings it has.
    const fieldKeys = new Set(fieldEls.map((f) => f.dataset.field!));
    const strings = (o: unknown, ok: (k: string) => boolean) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => ok(k) && typeof v === 'string')) as Record<string, string>;
    const texts_ = strings(p.tekstet, (k) => fieldKeys.has(k)) as Partial<Texts>;
    const own = strings(p.tekstetEPlota, (k) => gridMaterials.some((m) => m.id === k && m.kind === 'text'));
    const c = (p.cilesimet ?? {}) as Partial<Options>;
    const next: Partial<Options> = {};
    if (themeEls.some((t) => t.value === c.tema)) next.tema = c.tema;
    if ([...qrSel.options].some((o) => o.value === c.qr)) next.qr = c.qr;
    if (typeof c.qrUrl === 'string') next.qrUrl = c.qrUrl;
    if (typeof c.prerje === 'boolean') next.prerje = c.prerje;
    if (typeof c.shenim === 'boolean') next.shenim = c.shenim;
    if (isLogo(c.logo) && typeof c.logoRatio === 'number' && c.logoRatio > 0 && Number.isFinite(c.logoRatio)) { next.logo = c.logo; next.logoRatio = c.logoRatio; }
    const before = stored<Partial<Saved>>(target, {});
    const had = Object.keys(before.texts ?? {}).length + Object.keys(before.own ?? {}).length > 0;
    const when = typeof p.krijuar === 'string' ? new Date(p.krijuar).toLocaleString('sq') : '';
    if (!confirm(`Paketa ${typeof p.kodi === 'string' ? p.kodi : ''} për ${name}${when ? `, e ${when}` : ''}.\n\nZëvendëson ngjyrat, QR-në, logon dhe cilësimet${had ? `, dhe tekstet që ke ndryshuar për ${name}` : ''}. Vazhdo?`)) return;
    slug = target;
    saved = { texts: texts_, own };
    save();
    for (const k of Object.keys(next)) if (next[k as keyof Options] === defaultOptions[k as keyof Options]) delete next[k as keyof Options];
    settings = next;
    saveSettings();
    scheme = schemeFrom(p.ngjyrat) ?? defaultScheme;
    saveScheme();
    if (Array.isArray(p.zipPa)) { unpicked.clear(); for (const id of p.zipPa) if (typeof id === 'string') unpicked.add(id); }
    chosen.clear();
    if (Array.isArray(p.zipMe)) for (const id of p.zipMe) if (typeof id === 'string') chosen.add(id);
    savePicks();
    citySel.value = slug;
    fillShareCards();
    allDirty();
    show();
    pkgStatus.textContent = `U hap paketa ${code()} për ${name}.`;
  }

  // Preview ---------------------------------------------------------------------------------------------------------
  let urls: string[] = [];
  let run = 0;
  async function redraw() {
    if (material.kind !== 'design') return;
    const mine = ++run;
    previews.classList.add('is-busy');
    status.textContent = 'Po vizatohet…';
    try {
      const svgs = await (await client()).previewSvgs(material.id, facts(), texts(), opts(), colors());
      if (mine !== run) return;
      urls.forEach((u) => URL.revokeObjectURL(u));
      const shown = svgImages(svgs, (i) => `${pageAlt(material.name, svgs.length, i)}, ${facts().name}`);
      urls = shown.urls;
      previews.replaceChildren(...shown.imgs);
      status.textContent = svgs.length > 1 ? `${svgs.length} faqe` : '';
    } catch (e) {
      console.error(e);
      if (mine === run) status.textContent = 'Parapamja nuk u vizatua dot në këtë shfletues.';
    } finally {
      if (mine === run) previews.classList.remove('is-busy');
    }
  }
  // "Të gjitha": the materials to redraw, drawn one at a time by one loop, so that a change while drawing is not lost
  // (it marks the material again and the loop comes back to it).
  const dirty = new Set<string>(gridMaterials.map((m) => m.id));
  const thumbUrls = new Map<string, string[]>();
  let drawing = false;
  const textOf = (m: Material) => saved.own[m.id] ?? textDesigns[m.id]?.text(facts(), texts()) ?? '';
  async function drawCard(m: Material) {
    const card = cardEls.get(m.id)!;
    if (m.kind === 'text') { card.querySelector('[data-thumbtext]')!.textContent = textOf(m); return; }
    const svgs = await (await client()).previewSvgs(m.id, facts(), texts(), opts(), colors());
    thumbUrls.get(m.id)?.forEach((u) => URL.revokeObjectURL(u));
    const shown = svgImages(svgs, (i) => pageAlt(m.name, svgs.length, i), true);
    thumbUrls.set(m.id, shown.urls);
    card.querySelector('[data-thumb]')!.replaceChildren(...shown.imgs);
  }
  async function drawGrid() {
    if (drawing) return;
    drawing = true;
    for (const id of dirty) cardEls.get(id)?.classList.add('is-busy');
    try {
      for (;;) {
        const m = all() && gridMaterials.find((x) => dirty.has(x.id));
        if (!m) break;
        dirty.delete(m.id);
        try { await drawCard(m); } catch (e) { console.error(e); }
        if (!dirty.has(m.id)) cardEls.get(m.id)!.classList.remove('is-busy');
      }
    } finally { drawing = false; }
  }
  /** Something changed: the texts in `keys`, or (none given) the bashki, the settings or the colours. */
  let timer: number | undefined;
  const schedule = (keys?: TextKey[]) => {
    for (const m of gridMaterials) if (!keys || keys.some((k) => m.fields.includes(k))) { dirty.add(m.id); cardEls.get(m.id)!.classList.add('is-busy'); }
    clearTimeout(timer);
    timer = window.setTimeout(() => (all() ? drawGrid() : redraw()), 300);
  };

  // Too many lines: a field written longer than a material shows, said on the field and (all) on the material.
  const warnings = () => {
    const t = texts();
    for (const f of fieldEls) {
      const k = f.dataset.field as TextKey;
      const n = lines(t[k]).length;
      const over = inView().filter((m) => (m.lines as Partial<Record<TextKey, number>>)[k] !== undefined && n > (m.lines as Record<TextKey, number>)[k]);
      const w = f.closest('label')!.querySelector<HTMLElement>('[data-warn]')!;
      w.hidden = !over.length;
      w.textContent = over.length ? `${n} rreshta: ${over.map((m) => `${m.name} mban ${(m.lines as Record<TextKey, number>)[k]}`).join(', ')}. Shiko parapamjen: rreshtat e tepërt ose dalin jashtë, ose nuk dalin fare.` : '';
      if (k === 'pergjegjesia' && imprintOpen(t)) { w.hidden = false; w.textContent = 'Kllapat dalin edhe në material: shkruaj emrin e subjektit para se ta printosh.'; }
    }
    for (const m of gridMaterials) {
      const keys = (Object.entries(m.lines) as [TextKey, number][]).filter(([k, max]) => lines(t[k]).length > max).map(([k]) => labelOf(k));
      const w = cardEls.get(m.id)!.querySelector<HTMLElement>('[data-cardwarn]')!;
      const notes = [
        ...(keys.length ? [`Tepër rreshta: ${keys.join(', ')}`] : []),
        ...(m.fields.includes('pergjegjesia') && imprintOpen(t) ? ['Pa emrin e subjektit'] : []),
      ];
      w.hidden = !notes.length;
      w.textContent = notes.join(' · ');
    }
  };
  const labelOf = (k: TextKey) => fieldEls.find((f) => f.dataset.field === k)!.closest('label')!.querySelector('span')!.textContent!;
  const fillPicks = () => {
    const its = items();
    const byId = new Map(its.map((it) => [it.id, it]));
    for (const p of pickEls()) { const it = byId.get(p.dataset.pick!); if (it) p.checked = isIn(it); }
    const n = its.filter(isIn).length;
    pickCount.textContent = `${n} nga ${its.length} në ZIP`;
    allBtn.textContent = n === its.length ? 'Të gjitha (ZIP)' : `ZIP · ${n} ${n === 1 ? 'skedar' : 'skedarë'}`;
    allBtn.disabled = n === 0;
    // A group's box: ticked when all of it is in, a dash when some.
    for (const g of groupEls) {
      const ms = its.filter((m) => m.group === g.dataset.pickgroup);
      const k = ms.filter(isIn).length;
      g.disabled = !ms.length;
      g.checked = k === ms.length;
      g.indeterminate = k > 0 && k < ms.length;
      root!.querySelector<HTMLElement>(`[data-groupcount="${g.dataset.pickgroup}"]`)!.textContent = `${k} nga ${ms.length} në ZIP`;
    }
  };

  // The share cards of the bashki: tiles in the grid under a heading per row, and the row's gallery in the single view.
  const clone = <T extends HTMLElement>(t: HTMLTemplateElement) => (t.content.firstElementChild as T).cloneNode(true) as T;
  const fill = (el: Element, c: ShareCard) => {
    el.querySelector('[data-t="title"]')!.textContent = c.title;
    el.querySelector<HTMLElement>('[data-t="draft"]')!.hidden = !c.draft;
    for (const a of el.querySelectorAll<HTMLAnchorElement>('[data-cardlink]')) { a.href = c.href; a.download = c.file; }
    const img = el.querySelector('img')!;
    img.src = c.href;
    img.alt = c.alt;
  };
  /** The tiles of the grid, for a new bashki. */
  function fillShareCards() {
    if (!cityCardsEl) return;
    const tile = (c: ShareCard) => {
      const el = clone(cardTpl);
      el.dataset.sharecard = c.id;
      el.querySelector<HTMLInputElement>('[data-pick]')!.dataset.pick = cardKey(c);
      for (const b of el.querySelectorAll<HTMLElement>('[data-opencard]')) b.dataset.opencard = c.id;
      el.querySelector('.mcard__thumb')!.setAttribute('aria-label', `Hap ${c.title}`);
      fill(el, c);
      return el;
    };
    const rows = rowMaterials.map((m) => ({ m, cs: shareCards().filter((c) => c.row === m.cards) })).filter((r) => r.cs.length);
    cityCardsEl.replaceChildren(...rows.flatMap(({ m, cs }) => [Object.assign(clone(subTpl), { textContent: `${m.name} · ${cs.length}` }), ...cs.map(tile)]));
    if (!rows.length) cityCardsEl.replaceChildren(Object.assign(document.createElement('p'), { className: 'muted small', textContent: 'Kjo bashki nuk ka ende karta.' }));
  }
  /** The cards of the row shown in the single view. */
  function fillGallery() {
    const cs = shareCards().filter((c) => c.row === material.cards);
    shareCardsEl.replaceChildren(...cs.map((c) => {
      const el = clone(figTpl);
      el.id = `karta-${c.id}`;
      el.querySelector<HTMLElement>('[data-cardshare]')!.dataset.cardshare = c.id;
      el.querySelector<HTMLElement>('[data-cardshare]')!.hidden = !canShareFiles;
      fill(el, c);
      return el;
    }));
    if (!cs.length) shareCardsEl.replaceChildren(Object.assign(document.createElement('p'), { className: 'muted', textContent: `${facts().name} nuk ka ende karta te “${material.name}”.` }));
  }

  // Showing the choice ------------------------------------------------------------------------------------------------
  const fillFields = () => { const t = texts(); for (const f of fieldEls) if (document.activeElement !== f) f.value = t[f.dataset.field as TextKey]; };
  const fillText = () => {
    if (material.kind === 'text' && document.activeElement !== textArea) textArea.value = textOf(material);
    if (all()) for (const m of gridMaterials) if (m.kind === 'text') drawCard(m);
  };
  const markEdited = () => {
    resetBtn.hidden = !edited();
    resetBtn.textContent = all() ? 'Rikthe të gjitha tekstet e bashkisë' : 'Rikthe tekstet origjinale';
  };
  const fillOptions = () => {
    const o = opts();
    // Every setting stays in view; those this material does not use are greyed, since they still apply to the others.
    const design = material.kind === 'design';
    for (const el of optEls) el.classList.toggle('is-unused', !all() && (!design || (el.dataset.opt === 'prerje' ? !material.bleed : !material.options.includes(el.dataset.opt as never))));
    for (const r of themeEls) r.checked = r.value === o.tema;
    qrSel.value = o.qr;
    $<HTMLElement>('[data-qrname]').textContent = qrSel.selectedOptions[0]?.textContent ?? '';
    qrUrlBox.hidden = o.qr !== 'tjeter';
    if (document.activeElement !== qrUrlIn) qrUrlIn.value = o.qrUrl;
    const bad = o.qr === 'tjeter' && o.qrUrl.trim() !== '' && !webUrl(o.qrUrl);
    qrUrlHint.textContent = bad ? 'Kjo nuk duket si lidhje: QR të çon te faqja e bashkisë.' : 'QR të çon te kjo lidhje; pa të, te faqja e bashkisë.';
    prerje.checked = o.prerje;
    shenim.checked = o.shenim;
    logoImg.hidden = logoRemove.hidden = !o.logo;
    if (o.logo) logoImg.src = o.logo; else logoImg.removeAttribute('src');
    $<HTMLElement>('[data-logo-label]').textContent = o.logo ? 'Ndryshoje…' : 'Shto logon…';
  };
  const setOpt = <K extends keyof Options>(k: K, v: Options[K]) => {
    if (v === defaultOptions[k]) delete settings[k]; else settings[k] = v;
    saveSettings();
    fillOptions();
    fillCode();
  };

  function show() {
    for (const c of choices) c.checked = !all() && c.value === material.id;
    for (const v of viewEls) v.checked = v.value === view;
    for (const el of root!.querySelectorAll<HTMLElement>('[data-single]')) el.hidden = all();
    for (const el of root!.querySelectorAll<HTMLElement>('[data-grid-only]')) el.hidden = !all();
    for (const f of fieldEls) {
      const k = f.dataset.field as TextKey;
      const users = inView().filter((m) => m.fields.includes(k));
      const box = f.closest('label')!;
      box.hidden = !users.length;
      const u = box.querySelector<HTMLElement>('[data-usedin]')!;
      u.hidden = !all();
      u.textContent = users.length === gridMaterials.length ? 'Në të gjitha materialet.' : `Në: ${users.map((m) => m.name).join(', ')}`;
    }
    shenimBox.hidden = !inView().some((m) => m.options.includes('shenim'));
    logoBox.hidden = !inView().some((m) => m.options.includes('logo'));
    noFields.hidden = inView().some((m) => m.fields.length > 0);
    for (const el of root!.querySelectorAll<HTMLElement>('[data-info]')) el.textContent = String(material[el.dataset.info as keyof Material] ?? '');
    for (const el of root!.querySelectorAll<HTMLElement>('[data-cityname]')) el.textContent = facts().name;
    const one = (kind: string) => !all() && material.kind === kind;
    grid.hidden = !all();
    previews.hidden = !one('design');
    textBox.hidden = !one('text');
    planned.hidden = !one('planned');
    shareCardsEl.hidden = !one('cards');
    if (one('cards')) fillGallery();
    download.hidden = !one('design');
    editable.hidden = !one('design');
    $<HTMLElement>('[data-editable-note]').hidden = material.kind !== 'design';
    share.hidden = !(canShareFiles && one('design') && material.ext === 'png');
    download.textContent = `${material.name} · ${material.ext.toUpperCase()}`;
    if (all() || material.kind !== 'design') status.textContent = '';
    fillFields();
    fillOptions();
    fillText();
    markEdited();
    fillScheme();
    fillPicks();
    warnings();
    fillCode();
    const q = new URLSearchParams({ bashkia: slug, material: material.id });
    if (all()) q.set('pamja', 'te-gjitha');
    if (scheme.key !== 'flamingo') q.set('ngjyrat', toParam(scheme));
    history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
    if (all()) drawGrid();
    else if (material.kind === 'design') { previews.replaceChildren(); redraw(); }
  }

  // Events ----------------------------------------------------------------------------------------------------------
  /** Everything of the grid to redraw: a new bashki, settings or colours. */
  const allDirty = () => { for (const m of gridMaterials) { dirty.add(m.id); cardEls.get(m.id)!.classList.add('is-busy'); } };
  citySel.addEventListener('change', () => { slug = citySel.value; saved = load(); allStatus.textContent = ''; allDirty(); fillShareCards(); show(); });
  for (const c of choices) c.addEventListener('change', () => { material = data.materials.find((m) => m.id === c.value)!; view = 'nje'; show(); });
  for (const v of viewEls) v.addEventListener('change', () => { if (v.checked) { view = v.value as View; show(); } });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-open]')) {
    b.addEventListener('click', () => { material = data.materials.find((m) => m.id === b.dataset.open)!; view = 'nje'; show(); root!.scrollIntoView({ block: 'start' }); });
  }
  const savePicks = () => {
    keep('zip-pa', [...unpicked]);
    keep('zip-me', [...chosen]);
    fillPicks();
  };
  // The boxes of the share cards change with the bashki, so the clicks are read on the editor.
  root.addEventListener('change', (e) => {
    const p = (e.target as Element).closest<HTMLInputElement>('input[data-pick]');
    const it = p && items().find((x) => x.id === p.dataset.pick);
    if (it) { setIn(it, p.checked); savePicks(); }
  });
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-opencard], [data-cardshare]');
    const c = b && shareCards().find((x) => x.id === (b.dataset.opencard ?? b.dataset.cardshare));
    if (!b || !c) return;
    if (b.dataset.cardshare) { shareCard(b as HTMLButtonElement, c); return; }
    const row = rowOf(c);
    if (!row) return;
    material = row; view = 'nje'; show();
    const fig = document.getElementById(`karta-${c.id}`);
    for (const f of shareCardsEl.querySelectorAll('figure.is-target')) f.classList.remove('is-target');
    fig?.classList.add('is-target');
    fig?.scrollIntoView({ block: 'center' });
  });
  $<HTMLButtonElement>('[data-pkg-save]').addEventListener('click', () => {
    save_(new Blob([pkgJson()], { type: 'application/json' }), `plani27-${slug}-paketa-${stamp()}.json`);
    pkgStatus.textContent = `U ruajt paketa ${code()}. Dërgoja kujt do ta vazhdojë.`;
  });
  const pkgIn = $<HTMLInputElement>('[data-pkg-open]');
  pkgIn.addEventListener('change', async () => {
    const f = pkgIn.files?.[0];
    pkgIn.value = '';
    if (!f) return;
    try { await openPackage(f); } catch (e) { console.error(e); pkgStatus.textContent = e instanceof Error ? e.message : 'Paketa nuk u hap.'; }
  });
  for (const g of groupEls) g.addEventListener('change', () => {
    for (const it of items()) if (it.group === g.dataset.pickgroup) setIn(it, g.checked);
    savePicks();
  });
  $<HTMLButtonElement>('[data-pickall]').addEventListener('click', () => { for (const it of items()) setIn(it, true); savePicks(); });
  $<HTMLButtonElement>('[data-picknone]').addEventListener('click', () => { for (const it of items()) setIn(it, false); savePicks(); });
  // Writing in a field shows which materials it changes.
  const hilite = (k?: TextKey) => { for (const m of gridMaterials) { const el = cardEls.get(m.id)!; const hit = !!k && m.fields.includes(k); el.classList.toggle('is-hit', all() && hit); el.classList.toggle('is-dim', all() && !!k && !hit); }
    // The share cards use no text.
    for (const el of cityCardsEl?.querySelectorAll('.mcard') ?? []) el.classList.toggle('is-dim', all() && !!k);
  };
  for (const f of fieldEls) { f.addEventListener('focus', () => hilite(f.dataset.field as TextKey)); f.addEventListener('blur', () => hilite()); }
  for (const f of fieldEls) {
    f.addEventListener('input', () => {
      const k = f.dataset.field as TextKey;
      if (f.value === defaults()[k]) delete saved.texts[k]; else saved.texts[k] = f.value;
      save(); markEdited(); fillText(); warnings(); fillCode(); schedule([k]);
    });
  }
  for (const r of themeEls) r.addEventListener('change', () => { setOpt('tema', r.value as ThemeKey); schedule(); });
  // (schedule() with no keys: every material is redrawn.)
  qrSel.addEventListener('change', () => { setOpt('qr', qrSel.value as QrKey); schedule(); if (qrSel.value === 'tjeter') qrUrlIn.focus(); });
  qrUrlIn.addEventListener('input', () => { setOpt('qrUrl', qrUrlIn.value); schedule(); });
  prerje.addEventListener('change', () => setOpt('prerje', prerje.checked));
  shenim.addEventListener('change', () => {
    setOpt('shenim', shenim.checked);
    schedule();
  });
  // The own logo, optional: any picture the browser reads, kept as a PNG of at most 900 × 450 px.
  const logoSays = (s: string) => { logoStatus.textContent = s; logoStatus.hidden = !s; };
  async function readLogo(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const i = new Image();
      i.src = url;
      await i.decode();
      const w = i.naturalWidth, ht = i.naturalHeight;
      if (!w || !ht) throw new Error('no size');
      // A vector drawing is enlarged to fill the frame; a photo is only made smaller.
      const k = Math.min(900 / w, 450 / ht, file.type === 'image/svg+xml' ? Infinity : 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(ht * k));
      canvas.getContext('2d')!.drawImage(i, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      if (!isLogo(png)) throw new Error('too big');
      return { png, ratio: canvas.width / canvas.height };
    } finally { URL.revokeObjectURL(url); }
  }
  logoIn.addEventListener('change', async () => {
    const f = logoIn.files?.[0];
    logoIn.value = '';
    if (!f) return;
    logoSays('');
    try {
      const { png, ratio } = await readLogo(f);
      setOpt('logo', png); setOpt('logoRatio', ratio); schedule();
    } catch (e) { console.error(e); logoSays('Logoja nuk u lexua dot. Provo një skedar PNG.'); }
  });
  logoRemove.addEventListener('click', () => { logoSays(''); setOpt('logo', ''); setOpt('logoRatio', defaultOptions.logoRatio); schedule(); });
  // Colours: show() redraws, so the grid is marked first.
  schemeSel.addEventListener('change', allDirty);
  schemeSel.addEventListener('change', () => {
    const k = schemeSel.value as SchemeKey;
    // "Ngjyrat e mia" starts from the palette shown, so the four colours are changed from there.
    scheme = k === 'imja' ? { key: k, own: { ...colors() } } : { key: k, own: pickScheme(schemes[k]) };
    saveScheme(); show();
  });
  for (const r of roleEls) {
    r.addEventListener('input', () => {
      scheme = { key: 'imja', own: { ...colors(), [r.dataset.role!]: r.value } };
      saveScheme(); fillScheme(); fillCode(); schedule();
    });
    r.addEventListener('change', () => { allDirty(); show(); });
  }
  textArea.addEventListener('input', () => { saved.own[material.id] = textArea.value; save(); markEdited(); fillCode(); });
  resetBtn.addEventListener('click', () => {
    if (all() && !confirm(`Të rikthehen të gjitha tekstet e ${facts().name} si në fillim?`)) return;
    for (const m of inView()) { for (const k of m.fields) delete saved.texts[k]; delete saved.own[m.id]; }
    save(); allDirty(); show();
  });
  $<HTMLButtonElement>('[data-copy]').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(textArea.value); } catch { textArea.select(); document.execCommand('copy'); }
    copied(b);
  });
  const save_ = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const failed = (err: unknown) => {
    console.error(err);
    alert('Materiali nuk u përgatit dot në këtë shfletues. Provo një shfletues tjetër (Chrome ose Firefox në kompjuter).');
  };
  /** Runs `work` with the button showing that it is busy. */
  const busy = async (b: HTMLButtonElement, work: () => Promise<void>) => {
    const label = b.textContent;
    b.textContent = 'Po përgatitet…';
    b.disabled = true;
    let ok = false;
    try { await work(); ok = true; } catch (err) { failed(err); } finally { b.textContent = label; b.disabled = false; }
    // From the Shkarko menu: close it once the file is on its way.
    if (ok) b.closest<HTMLDetailsElement>('details[data-menu]')?.removeAttribute('open');
  };
  const copied = (b: HTMLButtonElement) => { const label = b.textContent; b.textContent = 'U kopjua ✓'; setTimeout(() => (b.textContent = label), 2000); };
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-dl]')) {
    const m = data.materials.find((x) => x.id === b.dataset.dl)!;
    b.addEventListener('click', () => (m.kind === 'text'
      ? navigator.clipboard.writeText(textOf(m)).then(() => copied(b), failed)
      : busy(b, async () => save_(await fileFor(m), fileName(m)))));
  }
  const fileFor = async (m: Material) => (await client()).fileOf(m.id, m.name, facts(), texts(), opts(), colors());
  download.addEventListener('click', () => busy(download, async () => save_(await fileFor(material), fileName(material))));
  editable.addEventListener('click', () => busy(editable, async () => {
    const { blob, name } = await (await client()).editableOf(material.id, fileName(material).replace(/\.\w+$/, ''), facts(), texts(), opts(), colors());
    save_(blob, name);
  }));
  const shareFile = async (file: File, title: string, text: string) => {
    try { await navigator.share({ files: [file], title, text }); }
    catch (e) {
      const n = (e as DOMException).name;
      // The phone may refuse once drawing took too long after the tap: download it instead.
      if (n === 'NotAllowedError') save_(file, file.name); else if (n !== 'AbortError') throw e;
    }
  };
  share.addEventListener('click', () => busy(share, async () => {
    const file = new File([await fileFor(material)], fileName(material), { type: 'image/png' });
    await shareFile(file, `${material.name} · ${facts().name}`, facts().url);
  }));
  const cardBytes = async (c: ShareCard) => {
    const r = await fetch(c.href);
    if (!r.ok) throw new Error(`${r.status} ${c.href}`);
    return new Uint8Array(await r.arrayBuffer());
  };
  const shareCard = (b: HTMLButtonElement, c: ShareCard) => busy(b, async () => {
    const file = new File([await cardBytes(c)], c.file, { type: 'image/png' });
    await shareFile(file, `${c.title} · ${facts().name}`, `${c.alt} ${facts().url}`);
  });

  /** Every material of the bashki in one ZIP: the files, the texts, and how to print each. */
  allBtn.addEventListener('click', () => busy(allBtn, async () => {
    const c = await client();
    const enc = new TextEncoder();
    const todo = picked();
    const files: { name: string; data: Uint8Array }[] = [];
    const readme = [
      `Plani27 · materialet e ${facts().name}`,
      `Bërë më ${today()} · versioni ${code()} · ngjyrat: ${schemeSel.selectedOptions[0]?.textContent ?? ''} · QR: ${qrSel.selectedOptions[0]?.textContent ?? ''}`,
      'Për t’i ndryshuar ose për t’ia kaluar dikujt: hap këtë ZIP (ose paketa.json) te Paketa → Hap një paketë, në faqen e materialeve.',
      '',
    ];
    // The print shop's order sheet: what is printed, on what, how many (to fill in), by whom.
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const order = [['Materiali', 'Skedari', 'Formati', 'Letra', 'Sasia', 'Printon', 'Shënime'].map(cell).join(',')];
    for (const [i, it] of todo.entries()) {
      allStatus.textContent = `Po përgatitet ${i + 1} nga ${todo.length}: ${it.name}…`;
      if (it.card) {
        files.push({ name: it.card.file, data: await cardBytes(it.card) });
        readme.push(`${it.name} (PNG 1080 × 1350) — ${it.card.file}`, `  ${it.card.alt}`, ...(it.card.draft ? ['  Prova: të dhëna ende pa u verifikuar.'] : []), '');
        continue;
      }
      const m = it.m!;
      const name = fileName(m);
      const body = m.kind === 'text'
        ? enc.encode(textOf(m))
        : new Uint8Array(await (await c.fileOf(m.id, m.name, facts(), texts(), opts(), colors())).arrayBuffer());
      files.push({ name, data: body });
      if (m.ext === 'pdf') order.push([m.name, name, m.size, m.paper, '', '', m.status === 'prove' ? 'Prova: kontrollo një kopje para tirazhit' : ''].map(cell).join(','));
      readme.push(`${m.name} (${m.size}) — ${name}`, `  Si printohet: ${m.how}`, `  Ku përdoret: ${m.use}`, ...(m.status === 'prove' ? ['  Prova: kontrolloje në letër para se ta printosh shumë.'] : []), '');
    }
    if (imprintOpen(texts()) && todo.some((it) => it.m?.fields.includes('pergjegjesia'))) readme.push('KUJDES: te “Përgjegjësia ligjore” mungon emri i subjektit zgjedhor. Plotësoje para printimit (Kodi Zgjedhor, neni 79).', '');
    readme.push(`Faqja e bashkisë: ${facts().url}`, `Raporto: ${facts().reportUrl}`, `Kontakt: ${contactEmail}`, '',
      `Përgjegjësia: kush i ndryshon, i printon ose i shpërndan këto materiale përgjigjet vetë për përmbajtjen dhe përdorimin e tyre. Kontribuesit e Plani27 nuk mbajnë përgjegjësi për materiale të ndryshuara, të keqpërdorura ose të përdorura për qëllime të tjera. Gabim? Shkruaj te ${contactEmail} dhe e rregullojmë.`);
    files.unshift(
      { name: 'LEXOME.txt', data: enc.encode(readme.join('\r\n')) },
      // With a BOM, so that Excel reads the ë and ç.
      ...(order.length > 1 ? [{ name: 'POROSIA.csv', data: enc.encode(`\ufeff${order.join('\r\n')}\r\n`) }] : []),
      { name: 'paketa.json', data: enc.encode(pkgJson()) },
    );
    save_(c.zip(files), `plani27-${slug}-materialet-${stamp()}.zip`);
    allStatus.textContent = `Gati: ${todo.length} ${todo.length === 1 ? 'skedar' : 'skedarë'} të ${facts().name}.`;
  }));

  // The toolbar's menus: one open at a time; closed by a click outside, by Escape, and (materials) by a choice.
  const menus = [...root.querySelectorAll<HTMLDetailsElement>('details[data-menu]')];
  for (const m of menus) m.addEventListener('toggle', () => { if (m.open) for (const o of menus) if (o !== m) o.open = false; });
  document.addEventListener('click', (e) => { for (const m of menus) if (m.open && !m.contains(e.target as Node)) m.open = false; });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const m = menus.find((x) => x.open);
    if (m) { m.open = false; m.querySelector('summary')!.focus(); }
  });
  for (const c of choices) c.addEventListener('change', () => { const m = c.closest('details'); if (m) m.open = false; });

  // Phones: the filters fold behind the hamburger. Choosing a material, a bashki or a view folds them again, so the
  // material comes into sight; the menus of settings stay open for more than one change.
  const burger = root.querySelector<HTMLButtonElement>('[data-burger]')!;
  const filters = root.querySelector<HTMLElement>('[data-filters]')!;
  const fold = (open: boolean) => { filters.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', String(open)); };
  burger.addEventListener('click', () => fold(!filters.classList.contains('is-open')));
  for (const el of filters.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-city], input[name="pamja"], input[name="material"]')) {
    el.addEventListener('change', () => fold(false));
  }

  // Panels and groups of "Të gjitha" keep on the next visit whether they were folded, where that differs from how
  // the page starts them (some groups start folded). The text panel starts open on a phone, where it sits under the
  // material instead of over it.
  for (const d of root.querySelectorAll<HTMLDetailsElement>('details[data-panel]')) {
    const k = `paneli:${d.dataset.panel}`;
    const startsOpen = d.open;
    const folded = stored<boolean>(k, !startsOpen);
    if (d.dataset.panel !== 'teksti' || matchMedia('(min-width: 861px)').matches) d.open = !folded;
    d.addEventListener('toggle', () => keep(k, d.open === startsOpen ? undefined : !d.open));
  }

  citySel.value = slug;
  fillShareCards();
  show();
}
