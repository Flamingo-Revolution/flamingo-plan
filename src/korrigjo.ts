/**
 * What a correction is about. Every link to /raporto/ marked `data-korrigjo-lidhja` (the navbar button, or one beside a policy or a block) carries the page and
 * the part in its address (?faqja=&pjesa=); the name of that part travels in sessionStorage, so the form can start its text with it.
 *
 * On a page: `data-korrigjo="<title>"` marks a policy, `data-korrigjo-blloku="<title>"` a list of policies,
 * `data-korrigjo-rasti="<title>"` a documented case, each on an element with an id;
 * `data-korrigjo-sherbimi="<name>"` a public service, on the button that opens it (`data-open`, its address).
 * Every other h2 and h3, and the parts of a data tab, are blocks of information, without any mark.
 */
export const CONTEXT = 'plani27-korrigjo';
export interface Part { id: string; label: string; kind: 'politike' | 'bllok' | 'rast' | 'sherbim' | 'info' }
export interface Context { page: string; title: string; part?: Part }

const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);

function partsOf(main: HTMLElement): Part[] {
  const parts: Part[] = [], seen = new Set<string>();
  const add = (p: Part) => { const key = `${p.kind}:${p.label}`; if (p.label && !seen.has(key)) { seen.add(key); parts.push(p); } };
  for (const el of main.querySelectorAll<HTMLElement>('[data-korrigjo], [data-korrigjo-blloku], [data-korrigjo-rasti], [data-korrigjo-sherbimi], h2, h3, .panel > .sub[id] > h4')) {
    if (el.dataset.korrigjo) add({ id: el.id, label: el.dataset.korrigjo, kind: 'politike' });
    else if (el.dataset.korrigjoRasti) add({ id: el.id, label: el.dataset.korrigjoRasti, kind: 'rast' });
    else if (el.dataset.korrigjoSherbimi) add({ id: el.dataset.open!, label: el.dataset.korrigjoSherbimi, kind: 'sherbim' });
    else if (el.dataset.korrigjoBlloku) { if (!el.hidden) add({ id: el.id, label: el.dataset.korrigjoBlloku, kind: 'bllok' }); }
    else if (!el.closest('[data-korrigjo], [data-korrigjo-rasti], dialog')) {
      const at = el.closest<HTMLElement>('[id]');
      add({ id: at && at !== main && main.contains(at) ? at.id : '', label: text(el), kind: 'info' });
    }
  }
  return parts;
}

/** Fills in the marked links to /raporto/ of a page as they are used. `page`: its path without the base of the site. */
export function watch(page: string) {
  const prepare = (e: Event) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-korrigjo-lidhja]');
    if (!a) return;
    // Already on the form: a click would only empty it.
    if (page === '/raporto/') { e.preventDefault(); return; }
    const parts = partsOf(document.querySelector<HTMLElement>('main')!);
    // The navbar button starts from what the address points to: an open tab or policy.
    let part = a.dataset.korrigjoLidhja;
    if (!part) try { part = decodeURIComponent(location.hash.slice(1)); } catch { part = ''; }
    // The link keeps its own ?bashkia= and #.
    const to = new URL(a.href);
    to.searchParams.set('faqja', page);
    // A policy or a block of policies before a heading with the same id.
    const named = part ? parts.find((p) => p.id === part && p.kind !== 'info') ?? parts.find((p) => p.id === part) : undefined;
    if (named) to.searchParams.set('pjesa', part); else to.searchParams.delete('pjesa');
    a.href = to.href;
    const context: Context = { page, title: document.title.replace(/ · Plani27$/, ''), part: named };
    try { sessionStorage.setItem(CONTEXT, JSON.stringify(context)); } catch {}
  };
  document.addEventListener('click', prepare);
  document.addEventListener('auxclick', prepare);
}
