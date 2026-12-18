/**
 * The materials editor on /fushata/materiale/ (MaterialEditor.astro): 1. pick a bashki, 2. pick a material, 3. change
 * its texts, 4. download. Reads every material and the facts of the 46 bashki from #kit-data; the city's default
 * texts come from its facts (defaultTexts). Edits are kept in localStorage per bashki, so a field changed for one
 * material shows on every material that uses it. The choice is kept in the address (?bashkia=…&material=…) so it can
 * be shared. The renderer (src/materials/client.ts: satori, fonts, pdf-lib) draws the preview and the download.
 */
import { textDesigns } from '../materials/designs/index.ts';
import { defaultOptions, defaultTexts, webUrl, type CityFacts, type Options, type QrKey, type TextKey, type Texts, type ThemeKey } from '../materials/kit.ts';
import type { EditorData } from '../materials/materials.ts';

interface Saved { texts: Partial<Texts>; own: Record<string, string>; opts: Partial<Options> }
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
  const canShareFiles = typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] });

  // State -----------------------------------------------------------------------------------------------------------
  const params = new URLSearchParams(location.search);
  let slug = data.facts[params.get('bashkia') ?? ''] ? params.get('bashkia')! : citySel.value;
  let material: Material = data.materials.find((m) => m.id === params.get('material'))
    ?? data.materials.find((m) => m.kind === 'design')!;
  const facts = (): CityFacts => data.facts[slug];
  const key = () => `plani27:materiale:${slug}`;
  const load = (): Saved => { try { return { texts: {}, own: {}, opts: {}, ...JSON.parse(localStorage.getItem(key()) ?? '{}') }; } catch { return { texts: {}, own: {}, opts: {} }; } };
  let saved = load();
  const save = () => { try { localStorage.setItem(key(), JSON.stringify(saved)); } catch { /* private mode: edits last for the visit */ } };
  const defaults = () => defaultTexts(facts());
  const texts = (): Texts => ({ ...defaults(), ...saved.texts });
  const opts = (): Options => ({ ...defaultOptions, ...saved.opts });
  const edited = () => material.fields.some((k) => saved.texts[k] !== undefined) || saved.own[material.id] !== undefined
    || material.options.some((k) => saved.opts[k] !== undefined);
  const fileName = (m: Material) => `plani27-${slug}-${m.id}.${m.ext}`;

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
      const svgs = await (await client()).previewSvgs(material.id, facts(), texts(), opts());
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
  const fillOptions = () => {
    const o = opts();
    for (const el of optEls) el.hidden = el.dataset.opt === 'prerje' ? !material.bleed : !material.options.includes(el.dataset.opt as never);
    for (const r of themeEls) r.checked = r.value === o.tema;
    qrSel.value = o.qr;
    qrUrlBox.hidden = !material.options.includes('qr') || o.qr !== 'tjeter';
    if (document.activeElement !== qrUrlIn) qrUrlIn.value = o.qrUrl;
    const bad = o.qr === 'tjeter' && o.qrUrl.trim() !== '' && !webUrl(o.qrUrl);
    qrUrlHint.textContent = bad ? 'Kjo nuk duket si lidhje: QR të çon te faqja e bashkisë.' : 'QR të çon te kjo lidhje; pa të, te faqja e bashkisë.';
    prerje.checked = o.prerje;
  };
  const setOpt = <K extends keyof Options>(k: K, v: Options[K]) => {
    if (v === defaultOptions[k]) delete saved.opts[k]; else saved.opts[k] = v;
    save(); fillOptions(); markEdited();
  };

  function show() {
    for (const c of choices) c.checked = c.value === material.id;
    for (const f of fieldEls) f.closest('label')!.hidden = !material.fields.includes(f.dataset.field as TextKey);
    noFields.hidden = material.fields.length > 0 || material.options.length > 0;
    for (const el of root!.querySelectorAll<HTMLElement>('[data-info]')) el.textContent = String(material[el.dataset.info as keyof Material] ?? '');
    for (const el of root!.querySelectorAll<HTMLElement>('[data-cityname]')) el.textContent = facts().name;
    previews.hidden = material.kind !== 'design';
    textBox.hidden = material.kind !== 'text';
    planned.hidden = material.kind !== 'planned';
    linkOut.hidden = material.kind !== 'link';
    download.hidden = material.kind !== 'design';
    share.hidden = !(canShareFiles && material.kind === 'design' && material.ext === 'png');
    if (material.link) { linkOut.href = material.link.href.replace('__SLUG__', slug); linkOut.textContent = `${material.link.label} për ${facts().name} →`; }
    download.textContent = `Shkarko ${material.ext.toUpperCase()}`;
    if (material.kind !== 'design') status.textContent = '';
    fillFields();
    fillOptions();
    fillText();
    markEdited();
    const q = new URLSearchParams({ bashkia: slug, material: material.id });
    history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
    if (material.kind === 'design') { previews.replaceChildren(); redraw(); }
  }

  // Events ----------------------------------------------------------------------------------------------------------
  citySel.addEventListener('change', () => { slug = citySel.value; saved = load(); allStatus.textContent = ''; show(); });
  for (const c of choices) c.addEventListener('change', () => { material = data.materials.find((m) => m.id === c.value)!; show(); });
  for (const f of fieldEls) {
    f.addEventListener('input', () => {
      const k = f.dataset.field as TextKey;
      if (f.value === defaults()[k]) delete saved.texts[k]; else saved.texts[k] = f.value;
      save(); markEdited(); fillText(); schedule();
    });
  }
  for (const r of themeEls) r.addEventListener('change', () => { setOpt('tema', r.value as ThemeKey); schedule(); });
  qrSel.addEventListener('change', () => { setOpt('qr', qrSel.value as QrKey); schedule(); if (qrSel.value === 'tjeter') qrUrlIn.focus(); });
  qrUrlIn.addEventListener('input', () => { setOpt('qrUrl', qrUrlIn.value); schedule(); });
  prerje.addEventListener('change', () => setOpt('prerje', prerje.checked));
  textArea.addEventListener('input', () => { saved.own[material.id] = textArea.value; save(); markEdited(); });
  resetBtn.addEventListener('click', () => {
    for (const k of material.fields) delete saved.texts[k];
    for (const k of material.options) delete saved.opts[k];
    if (material.options.includes('qr')) delete saved.opts.qrUrl;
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
    try { await work(); } catch (err) { failed(err); } finally { b.textContent = label; b.disabled = false; }
  };
  const fileFor = async (m: Material) => (await client()).fileOf(m.id, m.name, facts(), texts(), opts());
  download.addEventListener('click', () => busy(download, async () => save_(await fileFor(material), fileName(material))));
  share.addEventListener('click', () => busy(share, async () => {
    const file = new File([await fileFor(material)], fileName(material), { type: 'image/png' });
    try { await navigator.share({ files: [file], title: `${material.name} · ${facts().name}`, text: facts().url }); }
    catch (e) {
      const n = (e as DOMException).name;
      // The phone may refuse once drawing took too long after the tap: download it instead.
      if (n === 'NotAllowedError') save_(file, file.name); else if (n !== 'AbortError') throw e;
    }
  }));

  /** Every material of the bashki in one ZIP: the files, the texts, and how to print each. */
  allBtn.addEventListener('click', () => busy(allBtn, async () => {
    const c = await client();
    const enc = new TextEncoder();
    const todo = data.materials.filter((m) => m.kind === 'design' || m.kind === 'text');
    const files: { name: string; data: Uint8Array }[] = [];
    const readme = [`Plani27 · materialet e ${facts().name}`, ''];
    for (const [i, m] of todo.entries()) {
      allStatus.textContent = `Po përgatitet ${i + 1} nga ${todo.length}: ${m.name}…`;
      const name = fileName(m);
      const body = m.kind === 'text'
        ? enc.encode(saved.own[m.id] ?? textDesigns[m.id]?.text(facts(), texts()) ?? '')
        : new Uint8Array(await (await c.fileOf(m.id, m.name, facts(), texts(), opts())).arrayBuffer());
      files.push({ name, data: body });
      readme.push(`${m.name} (${m.size}) — ${name}`, `  Si printohet: ${m.how}`, `  Ku përdoret: ${m.use}`, ...(m.status === 'prove' ? ['  Prova: kontrolloje në letër para se ta printosh shumë.'] : []), '');
    }
    readme.push(`Faqja e bashkisë: ${facts().url}`, `Raporto: ${facts().reportUrl}`);
    files.unshift({ name: 'LEXOME.txt', data: enc.encode(readme.join('\r\n')) });
    save_(c.zip(files), `plani27-${slug}-materialet.zip`);
    allStatus.textContent = `Gati: ${todo.length} materiale të ${facts().name}.`;
  }));

  citySel.value = slug;
  show();
}
