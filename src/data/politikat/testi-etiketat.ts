/** The answers of /politikat/test/ and their shape, for the page and the build alike. Imports no data. */
interface Figure { name: string; now: string; median: string; aim?: string }

export const answers = {
  po: 'Po, është sugjerim i mirë',
  alternative: 'Vlen, por si alternativë',
  pjeserisht: 'Ndoshta, vlen pjesërisht',
  hapur: 'E hapur, shifrat nuk e vendosin',
  jo: 'Jo, nuk sugjerohet',
} as const;
/** The same in a word or two, for the list of policies. */
export const short: Record<keyof typeof answers, string> = { po: 'Po', alternative: 'Alternativë', pjeserisht: 'Ndoshta', hapur: 'E hapur', jo: 'Jo' };
export type Answer = keyof typeof answers;
/** What can speak for a policy in a bashki: figures that show the need, reports (also on the whole country), documented cases, being made for its kind. */
export const supports = { treguesit: 'Treguesit', raportet: 'Raportet', problematikat: 'Problematikat', profili: 'Profili' } as const;
export type Support = keyof typeof supports;
export type Mark = 'po' | 'pjeserisht' | 'jo' | 'pa';
/** Always four, as the page draws them two by two: kind and conditions, need, cases and reports, programme. */
export interface Check { label: string; mark: Mark; /** The result in a few words. */ big: string; /** Drawn as bars, from 0 to 10. */ meters?: { label: string; value: number; text: string }[]; say: string; figures?: Figure[]; links?: { say: string; label: string; href: string; state: string }[] }
/** A rule of the policy and what it did in this bashki. `active`: it opened, held back or closed the policy, or put it in or out of the programme. */
export interface Rule { mark: Mark; active: boolean; kind: string; /** What it did. */ effect: string; name: string; lines: { rule: string; here: string }[]; why: string; /** Theme on the page of the rules. */ theme?: string }
export interface Test { id: string; answer: Answer; why: string; body: string; cost: string; checks: Check[]; support: Support[]; rules: Rule[]; /** Need × conditions, against the limits of the rules. */ sum?: string; /** Figures that only help decide how or where. */ clarify: { name: string; now: string; why: string }[]; /** Opens it on the page of the bashki. */ inProgramme: boolean; href?: string }
