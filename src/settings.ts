/**
 * The visitor's own settings (/cilesimet/): how much each part of a policy's score weighs, their bashki and how much detail they want.
 * Kept in this browser only (localStorage) and never sent anywhere. Nothing chosen = the site as everyone sees it.
 *
 * Read by pages and by browser scripts alike, so it imports no data. Base.astro puts `detaje` on <html>
 * before the first paint; the CSS there shows or hides by it:
 * - `data-detaj`: a part left out of the simple view (unless the address points at it).
 */
import { leaningKeys, leanings, mainLeaning, standard, STEP, weightKeys, type Leaning, type Weights } from './scoring.ts';

export const details = {
  thjeshte: { label: 'E thjeshtë', hint: 'Vetëm kryesoret, pa tabela krahasuese dhe referenca' },
  mesatare: { label: 'E zakonshme', hint: 'Faqja siç e shohin të gjithë' },
  avancuar: { label: 'E avancuar', hint: 'Listat të plota, metodat dhe burimet të hapura' },
} as const;
export type Detail = keyof typeof details;

export interface Choices { bashkia?: string; detaje?: Detail; peshat: Weights }
/** `drejtimi` is not chosen by itself: it is the direction that weighs most. */
export interface Settings extends Choices { drejtimi?: Leaning }

export const STORE = 'plani27-cilesimet';

/** What is kept, without anything the site no longer knows. */
export function settings(): Settings {
  let s: Record<string, any> = {};
  try { s = JSON.parse(localStorage.getItem(STORE) || '{}') ?? {}; } catch {}
  const peshat = { ...standard };
  for (const k of weightKeys) { const v = s.peshat?.[k]; if (Number.isInteger(v) && v >= 0 && v <= 100 && v % STEP === 0) peshat[k] = v; }
  // before the weights, one direction was chosen
  if (!s.peshat && Object.hasOwn(leanings, s.drejtimi)) for (const k of leaningKeys) if (k !== s.drejtimi) peshat[k] = 0;
  return {
    bashkia: typeof s.bashkia === 'string' && /^[a-z-]+$/.test(s.bashkia) ? s.bashkia : undefined,
    detaje: Object.hasOwn(details, s.detaje) ? s.detaje : undefined,
    peshat, drejtimi: mainLeaning(peshat),
  };
}

/** Keeps the choices, of the weights only those that are not the standard, and shows them on the page at once. False when the browser does not let us keep them. */
export function save({ bashkia, detaje, peshat }: Choices): boolean {
  let kept = true;
  const own = Object.fromEntries(weightKeys.filter((k) => peshat[k] !== standard[k]).map((k) => [k, peshat[k]]));
  const all = { ...(bashkia && { bashkia }), ...(detaje && { detaje }), ...(Object.keys(own).length && { peshat: own }) };
  try {
    if (Object.keys(all).length) localStorage.setItem(STORE, JSON.stringify(all)); else localStorage.removeItem(STORE);
  } catch { kept = false; }
  show({ bashkia, detaje });
  return kept;
}

/** The parts of the page that follow the settings: the attribute on <html> and the pickers of the visitor's bashki. */
export function show(s: Pick<Settings, 'bashkia' | 'detaje'>) {
  const root = document.documentElement;
  if (s.detaje) root.dataset.detaje = s.detaje; else delete root.dataset.detaje;
  // pickers that lead to a bashki's page open on the visitor's own
  if (s.bashkia) for (const select of document.querySelectorAll<HTMLSelectElement>('[data-bashkia-ime]')) {
    const own = [...select.options].find((o) => o.value.includes(`/${s.bashkia}/`));
    if (own) select.value = own.value;
  }
}

/** How many rows a list shows before “Shiko edhe…”: all of them in the advanced view. */
export const firstRows = (n: number) => (settings().detaje === 'avancuar' ? Infinity : n);
