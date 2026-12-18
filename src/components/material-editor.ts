/**
 * The materials editor on /fushata/materiale/ (MaterialEditor.astro): 1. pick a bashki, 2. pick a material, 3. change
 * its texts, 4. download. Reads every material and the facts of the 46 bashki from #kit-data; the city's default
 * texts come from its facts (defaultTexts). Edits are kept in localStorage per bashki, so a field changed for one
 * material shows on every material that uses it. The choice is kept in the address (?bashkia=…&material=…) so it can
 * be shared. The renderer (src/materials/client.ts: satori, fonts, pdf-lib) draws the preview and the download.
 */
import { textDesigns } from '../materials/designs/index.ts';
import { defaultTexts, type CityFacts, type TextKey, type Texts } from '../materials/kit.ts';
import type { EditorData } from '../materials/materials.ts';

interface Saved { texts: Partial<Texts>; own: Record<string, string> }
type Material = EditorData['materials'][number];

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
  const linkOut = $<HTMLAnchorElement>('[data-link]');
  const planned = $<HTMLElement>('[data-planned]');
  const resetBtn = $<HTMLButtonElement>('[data-reset]');
  const noFields = $<HTMLElement>('[data-nofields]');
  const status = $<HTMLElement>('[data-status]');

  // State -----------------------------------------------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  let slug = data.facts[params.get('bashkia') ?? ''] ? params.get('bashkia')! : citySel.value;
  let material: Material = data.materials.find((m) => m.id === params.get('material'))
    ?? data.materials.find((m) => m.kind === 'design')!;
  const facts = (): CityFacts => data.facts[slug];
  const key = () => `plani27:materiale:${slug}`;
  const load = (): Saved => { try { return { texts: {}, own: {}, ...JSON.parse(localStorage.getItem(key()) ?? '{}') }; } catch { return { texts: {}, own: {} }; } };
  let saved = load();
  const save = () => { try { localStorage.setItem(key(), JSON.stringify(saved)); } catch { /* private mode: edits last for the visit */ } };
  const defaults = () => defaultTexts(facts());
  const texts = (): Texts => ({ ...defaults(), ...saved.texts });
  const edited = () => material.fields.some((k) => saved.texts[k] !== undefined) || saved.own[material.id] !== undefined;

  const client = () => import('../materials/client.ts');

  // Preview ---------------------------------------------------------------------------------------------------------
  let urls: string[] = [];
  let run = 0;
  async function redraw() {
    if (material.kind !== 'design') return;
    const mine = ++run;
    previews.classList.add('is-busy');
    status.textContent = 'Po vizatohet…';
    try {
      const svgs = await (await client()).previewSvgs(material.id, facts(), texts());
      if (mine !== run) return;
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = svgs.map((s) => URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })));
      previews.replaceChildren(...urls.map((u, i) => Object.assign(document.createElement('img'), {
        src: u, alt: `${material.name}${urls.length > 1 ? `, faqja ${i + 1}` : ''}, ${facts().name}`,
      })));
      status.textContent = urls.length > 1 ? `${urls.length} faqe` : '';
    } catch (e) {
      console.error(e);
      if (mine === run) status.textContent = 'Parapamja nuk u vizatua dot në këtë shfletues.';
    } finally {
      if (mine === run) previews.classList.remove('is-busy');
    }
  }
  let timer: number | undefined;
  const schedule = () => { clearTimeout(timer); timer = window.setTimeout(redraw, 300); };

  // Showing the choice ------------------------------------------------------------------------------------------------
  const fillFields = () => { const t = texts(); for (const f of fieldEls) if (document.activeElement !== f) f.value = t[f.dataset.field as TextKey]; };
  const fillText = () => { if (material.kind === 'text') textArea.value = saved.own[material.id] ?? textDesigns[material.id]?.text(facts(), texts()) ?? ''; };
  const markEdited = () => { resetBtn.hidden = !edited(); };

  function show() {
    for (const c of choices) c.checked = c.value === material.id;
    for (const f of fieldEls) f.closest('label')!.hidden = !material.fields.includes(f.dataset.field as TextKey);
    noFields.hidden = material.fields.length > 0;
    for (const el of root!.querySelectorAll<HTMLElement>('[data-info]')) el.textContent = String(material[el.dataset.info as keyof Material] ?? '');
    for (const el of root!.querySelectorAll<HTMLElement>('[data-cityname]')) el.textContent = facts().name;
    previews.hidden = material.kind !== 'design';
    textBox.hidden = material.kind !== 'text';
    planned.hidden = material.kind !== 'planned';
    linkOut.hidden = material.kind !== 'link';
    download.hidden = material.kind !== 'design';
    if (material.link) { linkOut.href = material.link.href.replace('__SLUG__', slug); linkOut.textContent = `${material.link.label} për ${facts().name} →`; }
    download.textContent = `Shkarko ${material.ext.toUpperCase()}`;
    if (material.kind !== 'design') status.textContent = '';
    fillFields();
    fillText();
    markEdited();
    const q = new URLSearchParams({ bashkia: slug, material: material.id });
    history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
    if (material.kind === 'design') { previews.replaceChildren(); redraw(); }
  }

  // Events ----------------------------------------------------------------------------------------------------------
  citySel.addEventListener('change', () => { slug = citySel.value; saved = load(); show(); });
  for (const c of choices) c.addEventListener('change', () => { material = data.materials.find((m) => m.id === c.value)!; show(); });
  for (const f of fieldEls) {
    f.addEventListener('input', () => {
      const k = f.dataset.field as TextKey;
      if (f.value === defaults()[k]) delete saved.texts[k]; else saved.texts[k] = f.value;
      save(); markEdited(); fillText(); schedule();
    });
  }
  textArea.addEventListener('input', () => { saved.own[material.id] = textArea.value; save(); markEdited(); });
  resetBtn.addEventListener('click', () => {
    for (const k of material.fields) delete saved.texts[k];
    delete saved.own[material.id];
    save(); show();
  });
  $<HTMLButtonElement>('[data-copy]').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(textArea.value); } catch { textArea.select(); document.execCommand('copy'); }
    const label = b.textContent;
    b.textContent = 'U kopjua ✓';
    setTimeout(() => (b.textContent = label), 2000);
  });
  download.addEventListener('click', async () => {
    const label = download.textContent;
    download.textContent = 'Po përgatitet…';
    download.disabled = true;
    try {
      const blob = await (await client()).fileOf(material.id, material.name, facts(), texts());
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: `plani27-${slug}-${material.id}.${material.ext}` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      console.error(err);
      alert('Materiali nuk u përgatit dot në këtë shfletues. Provo një shfletues tjetër (Chrome ose Firefox në kompjuter).');
    } finally {
      download.textContent = label;
      download.disabled = false;
    }
  });

  citySel.value = slug;
  show();
}
