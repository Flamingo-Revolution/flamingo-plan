/**
 * Parts of a page that are not in its HTML, so that it opens fast: small HTML files written at build time (the pages under `pjese/`), fetched only when needed.
 * `<div data-lazy="<address>">` is filled when it comes into view, which for a closed tab is when the tab opens. `data-lazy-ids="pike-"`: the ids inside start
 * so, and a link to one of them loads it first (Tabs.astro). What stands in it before (LazyPart.astro) is the note that it is loading.
 */
const files = new Map<string, Promise<string>>();
/** The text of a file, asked for once; after a failure the next call tries again. */
export function part(url: string): Promise<string> {
  let file = files.get(url);
  if (!file) {
    file = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.text(); });
    file.catch(() => files.delete(url));
    files.set(url, file);
  }
  return file;
}

/** What to show when a part does not come, with a button that tries again. */
export function failed(again: () => void): HTMLElement {
  const p = document.createElement('p'), b = document.createElement('button');
  p.className = 'note';
  p.setAttribute('role', 'alert');
  b.type = 'button';
  b.className = 'button';
  b.textContent = 'Provo përsëri';
  b.addEventListener('click', again);
  p.append('Kjo pjesë nuk u ngarkua. ', b);
  return p;
}

/** Fills a popup: its title at once, then the rest from its file. `still`: whether it is wanted yet, as another may be opened meanwhile. `filled` runs once it is all there. */
export async function fillPopup(body: HTMLElement, title: HTMLElement, url: string, still: () => boolean, filled = () => {}): Promise<void> {
  const file = part(url), wait = document.createElement('p'), slow = setTimeout(() => { wait.textContent = 'Po ngarkohet…'; }, 200);
  body.replaceChildren(title, wait);
  try {
    const html = await file;
    if (!still()) return;
    wait.outerHTML = html;
  } catch {
    if (still()) wait.replaceWith(failed(() => fillPopup(body, title, url, still, filled)));
    return;
  } finally { clearTimeout(slow); }
  filled();
}

const loading = new WeakMap<HTMLElement, Promise<void>>();
/** Fills an element from its file, once. Rejects when the file does not come. */
export function load(el: HTMLElement): Promise<void> {
  let done = loading.get(el);
  if (!done) {
    done = part(el.dataset.lazy!).then((html) => { el.innerHTML = html; el.removeAttribute('data-lazy'); });
    done.catch(() => { loading.delete(el); el.replaceChildren(failed(() => { load(el).catch(() => {}); })); });
    loading.set(el, done);
  }
  return done;
}

const watch = new IntersectionObserver((seen) => {
  for (const x of seen) if (x.isIntersecting) { watch.unobserve(x.target); load(x.target as HTMLElement).catch(() => {}); }
}, { rootMargin: '400px' });
for (const el of document.querySelectorAll<HTMLElement>('[data-lazy]')) watch.observe(el);

/** Loads the part that has the element with this id, if one says so. */
export async function loadFor(id: string): Promise<boolean> {
  const el = [...document.querySelectorAll<HTMLElement>('[data-lazy][data-lazy-ids]')].find((x) => id.startsWith(x.dataset.lazyIds!));
  if (!el) return false;
  try { await load(el); return true; } catch { return false; }
}
