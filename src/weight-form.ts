/**
 * The weights as fields of a form (WeightFields.astro), in the browser: reads them, fills them and writes beside each what it is worth.
 * Shared by /cilesimet/ and by the popup of a bashki (CitySettings.astro). Imports no data.
 */
import { allowed, isGroup, isPoints, PER_REPORT, REPORT_STEP, say, weightKeys, type Weight, type Weights } from './scoring.ts';

/** Said when a number cannot be kept. */
export const BAD_POINTS = `Pikët shkojnë nga 0 në ${PER_REPORT}, me hap ${String(REPORT_STEP).replace('.', ',')}. Të tjerat u ruajtën.`;

export function weightForm(form: HTMLFormElement) {
  const field = (k: Weight) => form.elements.namedItem(k) as HTMLInputElement;
  /** A group is a tick, every other weight a number. */
  const text = (k: Weight) => (isGroup(k) ? (field(k).checked ? '100' : '0') : field(k).value);
  const good = (k: Weight) => text(k) !== '' && allowed(k, Number(text(k)));
  const put = (k: Weight, n: number) => { if (isGroup(k)) field(k).checked = n > 0; else field(k).value = String(n); };
  return {
    fill(w: Weights) { for (const k of weightKeys) put(k, w[k]); },
    /** What can be kept: a number still being written, or out of range, leaves the last good one. */
    read(last: Weights): { weights: Weights; bad: boolean } {
      return { weights: Object.fromEntries(weightKeys.map((k) => [k, good(k) ? Number(text(k)) : last[k]])) as Weights, bad: !weightKeys.every(good) };
    },
    /** Writes what each field is worth and marks those that differ from `usual`. Gives back the weights as they stand in the form. */
    paint(usual: Weights): Weights {
      const now = Object.fromEntries(weightKeys.map((k) => [k, Number(text(k))])) as Weights;
      for (const k of weightKeys) {
        const input = field(k), own = now[k] !== usual[k];
        if (isGroup(k)) { input.closest('.option')!.classList.toggle('is-own', own); continue; }
        if (isPoints(k)) { input.classList.toggle('is-own', own); continue; }
        const worth = say(k, now);
        form.querySelector(`[data-out="${k}"]`)!.textContent = worth;
        input.setAttribute('aria-valuetext', worth);
        input.closest('[data-weight]')!.classList.toggle('is-own', own);
      }
      return now;
    },
    /** Leaving a field with a number that was not kept brings back the one that is. True when it did. */
    restore(name: string, kept: Weights): boolean {
      const k = weightKeys.find((x) => x === name);
      if (!k || good(k)) return false;
      put(k, kept[k]);
      return true;
    },
  };
}
