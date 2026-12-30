/**
 * The visitor's own settings (/cilesimet/): how much each part of a policy's score weighs, the points of the reports, the turnout they expect, their bashki, how its policies are listed and how much detail they want.
 * A bashki can have weights of its own (CitySettings.astro): only those that differ from the general ones are kept, so the others go on following them.
 * Kept in this browser only (localStorage) and never sent anywhere. Nothing chosen = the simple view (`START_DETAIL`) with the standard weights.
 *
 * Read by pages and by browser scripts alike, so it imports no data. Base.astro puts `detaje` on <html>
 * before the first paint; the CSS there shows or hides by it:
 * - `data-detaj`: a part left out of the simple view: a section, a tab, a link of the menu. It still shows when the address points at it, when it is the open
 *   page or tab, or when it holds a setting the visitor changed. Without JavaScript everything shows.
 */
import { allowed, leaningKeys, leanings, mainLeaning, standard, weightKeys, type Leaning, type Weights } from './scoring.ts';

export const details = {
  thjeshte: { label: 'E thjeshtë', hint: 'Vetëm kryesoret: politikat, ekonomia, problemet, shërbimet dhe zgjedhjet' },
  mesatare: { label: 'E plotë', hint: 'Të gjitha faqet, skedat, pikët dhe krahasimet' },
  avancuar: { label: 'E avancuar', hint: 'Si e plota, me listat, metodat dhe burimet të hapura' },
} as const;
export type Detail = keyof typeof details;
/** What a visitor who chose nothing sees. `mesatare` here brings the full site back for everyone. */
export const START_DETAIL: Detail = 'thjeshte';

/** How the policies suggested for a bashki are listed on its page (CityScores.astro). */
export const orders = {
  tema: { label: 'Sipas temave', hint: 'E para tema që mbledh më shumë pikë' },
  pike: { label: 'Një listë e vetme', hint: 'Pa tema, nga më shumë te më pak pikë' },
} as const;
export type Order = keyof typeof orders;

/** How many of 100 residents of 18 or more are expected to vote: where it starts and what the visitor may set. It turns voters into votes and moves no points, because every group is taken to vote alike. */
export const TURNOUT = { start: 60, min: 20, max: 100, step: 5 } as const;

export interface Choices { bashkia?: string; pjesemarrja?: number; detaje?: Detail; renditja?: Order; peshat: Weights }
/** `drejtimi` is not chosen by itself: it is the direction that weighs most. */
export interface Settings extends Choices { drejtimi?: Leaning; /** Per bashki, the weights that are not the general ones (`weightsFor`). */ bashkite: Record<string, Partial<Weights>> }

export const STORE = 'plani27-cilesimet';
/** Sent on `window` when the page itself changes the weights of its bashki: the browser tells only the other tabs (`storage`). */
export const CHANGED = 'cilesimet:ndryshim';
/** Sent on `window` when a switch of Base.astro changes the detail, for the form of /cilesimet/. */
export const DETAIL_CHANGED = 'cilesimet:pamja';

const isSlug = (x: unknown): x is string => typeof x === 'string' && /^[a-z-]+$/.test(x);
/** Of what was kept, the weights the site knows, with a value it allows. */
const known = (kept: Record<string, unknown> | null | undefined): Partial<Weights> =>
  Object.fromEntries(weightKeys.filter((k) => allowed(k, kept?.[k])).map((k) => [k, kept![k]]));

/** What is kept, without anything the site no longer knows. */
export function settings(): Settings {
  let s: Record<string, any> = {};
  try { s = JSON.parse(localStorage.getItem(STORE) || '{}') ?? {}; } catch {}
  const peshat: Weights = { ...standard, ...known(s.peshat) };
  // before the weights, one direction was chosen
  if (!s.peshat && Object.hasOwn(leanings, s.drejtimi)) for (const k of leaningKeys) if (k !== s.drejtimi) peshat[k] = 0;
  const bashkite = Object.fromEntries(Object.entries<Record<string, unknown>>(s.bashkite ?? {}).filter(([slug]) => isSlug(slug)).map(([slug, w]) => [slug, known(w)] as const).filter(([, w]) => Object.keys(w).length));
  return {
    bashkia: isSlug(s.bashkia) ? s.bashkia : undefined,
    detaje: Object.hasOwn(details, s.detaje) ? s.detaje : undefined,
    renditja: Object.hasOwn(orders, s.renditja) ? s.renditja : undefined,
    pjesemarrja: Number.isInteger(s.pjesemarrja) && s.pjesemarrja >= TURNOUT.min && s.pjesemarrja <= TURNOUT.max && s.pjesemarrja % TURNOUT.step === 0 ? s.pjesemarrja : undefined,
    peshat, drejtimi: mainLeaning(peshat), bashkite,
  };
}

/** The weights that count in a bashki: its own where it has them, otherwise the general ones. */
export const weightsFor = (slug: string, s: Settings = settings()): Weights => ({ ...s.peshat, ...s.bashkite[slug] });

/** False when the browser does not let us keep it. */
function keep(all: Record<string, unknown>): boolean {
  try {
    if (Object.keys(all).length) localStorage.setItem(STORE, JSON.stringify(all)); else localStorage.removeItem(STORE);
    return true;
  } catch { return false; }
}

/** What is written down: only what is not the standard. */
function packed({ bashkia, detaje, renditja, pjesemarrja, peshat }: Choices, bashkite: Settings['bashkite']) {
  const own = Object.fromEntries(weightKeys.filter((k) => peshat[k] !== standard[k]).map((k) => [k, peshat[k]]));
  return {
    ...(bashkia && { bashkia }), ...(detaje && { detaje }), ...(renditja && { renditja }), ...(pjesemarrja && pjesemarrja !== TURNOUT.start && { pjesemarrja }),
    ...(Object.keys(own).length && { peshat: own }), ...(Object.keys(bashkite).length && { bashkite }),
  };
}

/** Keeps the general choices and shows them on the page at once; those of each bashki stay as they are. False when the browser does not let us keep them. */
export function save(choices: Choices): boolean {
  const kept = keep(packed(choices, settings().bashkite));
  show(choices);
  return kept;
}

/** Keeps the weights of one bashki: those equal to the general ones are left out, and go on following them. */
export function saveCity(slug: string, weights: Weights): boolean {
  const s = settings(), { [slug]: _, ...others } = s.bashkite;
  const own = Object.fromEntries(weightKeys.filter((k) => weights[k] !== s.peshat[k]).map((k) => [k, weights[k]]));
  return keep(packed(s, Object.keys(own).length ? { ...others, [slug]: own } : others));
}

/** Keeps how much detail the visitor wants, from the switches outside /cilesimet/ (Base.astro); the page follows at once. */
export function saveDetail(detaje: Detail): void {
  const s = settings();
  save({ ...s, detaje: detaje === START_DETAIL ? undefined : detaje });
  show({ ...s, detaje }); // also when the browser does not let us keep it
  window.dispatchEvent(new Event(DETAIL_CHANGED));
}

/** Every bashki follows the general weights again. */
export const clearCities = () => keep(packed(settings(), {}));

/** The standard weights again, the general ones and those of every bashki; the other choices stay. */
export const clearWeights = () => keep(packed({ ...settings(), peshat: standard }, {}));

/** The parts of the page that follow the settings: the attribute on <html> and the pickers of the visitor's bashki. */
export function show(s: Pick<Settings, 'bashkia' | 'detaje'>) {
  const root = document.documentElement;
  root.dataset.detaje = s.detaje ?? START_DETAIL;
  // pickers that lead to a bashki's page open on the visitor's own
  if (s.bashkia) for (const select of document.querySelectorAll<HTMLSelectElement>('[data-bashkia-ime]')) {
    const own = [...select.options].find((o) => o.value.includes(`/${s.bashkia}/`));
    if (own) select.value = own.value;
  }
}

/** How many rows a list shows before “Shiko edhe…”: all of them in the advanced view. */
export const firstRows = (n: number) => (settings().detaje === 'avancuar' ? Infinity : n);
