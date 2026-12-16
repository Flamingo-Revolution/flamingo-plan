/**
 * The three basics of the Flamingo plan, F1–F3. Every proposal (catalogue and local points) belongs to one of them:
 * the landing page shows them as cards, and Rekomandimet groups the proposals under them.
 */
export type GroupKey = 'F1' | 'F2' | 'F3';

export const groups: Record<GroupKey, { yes: string; no: string; text: string }> = {
  F1: { yes: 'Zhvillimi', no: 'emigrimi', text: 'Kopsht, shkollë dhe mjek afër shtëpisë, që askush të mos ikë për t’i gjetur.' },
  F2: { yes: 'Qytetarët', no: 'partia', text: 'Buxhet e kontrata në dritë, punësim me konkurs: bashkia u shërben qytetarëve.' },
  F3: { yes: 'Infrastruktura', no: 'parullat', text: 'Ujë, dritë, trotuare dhe autobus për çdo lagje e fshat, para çdo fasade.' },
};

export const groupKeys = Object.keys(groups) as GroupKey[];
