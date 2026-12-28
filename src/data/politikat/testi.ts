/**
 * The answer of /politikat/test/: does a policy apply in a bashki, and is it a good suggestion there. No new score: it reads, in order,
 * what adapt.py and rules.py already decided (scores.csv, needs.csv, programmes.json) and says it in words. A need belongs to a problem, not to a policy:
 * many policies can answer the same one and the programme takes one of them, so a strong need alone is never a "yes", only an alternative. Served per bashki by /data/testi/<slug>.json.
 */
import { newMapCities } from '../bashkite/cities.ts';
import { policyCard, programmeOf, scoresOf, show, type Programme, type Score } from './pershtatja.ts';
import { minPopulationById, sizeOf, sizes, sizesById, sizeKeys } from './politikat.ts';
import { figures, needs, otherRules, type Indicator, type Limit } from './rregullat.ts';
import type { Answer, Check, Rule, Support, Test } from './testi-etiketat.ts';

const count = (n: number, one: string, more: string) => (n ? `${n} ${n === 1 ? one : more}` : '');
type Need = Score['needs'][number];
const list = (names: string[]) => names.map((n) => `“${n}”`).join(', ');

/** STRONG in rules.py, out of ten. */
const STRONG = 7;
/** The figures we have do not show the problem. */
const noNeed = (s: Score, need: Score['needs'][number]) => need.strength < 1 || (s.state === 'jo' && s.fits && s.holds);

/** How bad the problem is here, and whether it is worse than elsewhere: the two things the programme puts problems in order by. */
function problem(s: Score, need?: Need): Omit<Check, 'label'> {
  if (!need) return { mark: 'pa', big: 'Nuk e dimë', say: '' };
  const { figures, strength } = need;
  if (noNeed(s, need)) return { mark: 'jo', big: 'Nuk duket këtu', say: `Shifrat që kemi nuk e tregojnë problemin “${need.name}”.`, figures };
  const map = need.from === 'mapped', half = map || need.less, strong = strength >= STRONG;
  return {
    mark: strong && !map && !need.disputed ? 'po' : 'pjeserisht', figures,
    big: need.disputed ? 'Burimet nuk pajtohen' : !strong ? 'I moderuar' : need.special ? 'I fortë dhe i veçantë' : 'I fortë, por i zakonshëm',
    meters: [
      // the map counts half, as everywhere on the site (ON_MAP), and so do the needs in LESS
      { label: 'Sa i rëndë është', value: half ? strength / 2 : strength, text: `${String(half ? strength / 2 : strength).replace('.', ',')} nga 10` },
      { label: 'Krahasuar me të tjerat', value: need.of ? (10 * need.worse) / need.of : 0, text: `më keq se në ${need.worse} nga ${need.of}` },
    ],
    say: `${need.name}. ${map ? 'E tregon vetëm OpenStreetMap, prandaj vlen gjysmën: duhet kontrolluar në terren.' : need.less ? 'Vlen gjysmën, sepse ka vetëm një burim dhe shumica e bashkive me shifër janë në fund të shkallës.' : ''}`.trim(),
  };
}

function verdict(s: Score, outside: string, rival?: Score): [Answer, string] {
  const local = s.here > 0 || s.parts.some((p) => p.key === 'problems' && p.points);
  const need = s.needs.find((n) => n.shown);
  // in every programme, but where the figures show nothing missing it is no new suggestion
  if (s.place === 'berthame' && need && noNeed(s, need)) return local
    ? ['po', 'Shifrat nuk tregojnë mungesë, por një rast ose raport për këtë bashki tregon se duhet.']
    : ['pjeserisht', 'Është në programin e çdo bashkie, por shifrat nuk tregojnë mungesë këtu. Mbahet si standard, jo si politikë e re. Kontrolloni cila pjesë e saj nuk bëhet ende.'];
  if (s.place === 'berthame') return ['po', 'Është nga politikat e qeverisjes së pastër, që i ka programi i çdo bashkie.'];
  if (s.done) return ['jo', 'Bashkia e ka kryer tashmë, prandaj nuk sugjerohet si politikë e re.'];
  if (!s.fits) return ['jo', 'Politika është për bashki të një lloji ose madhësie tjetër.'];
  if (!s.holds) return ['jo', 'Këtu nuk plotësohen kushtet që politika të ketë kuptim.'];
  if (s.place === 'program') return ['po', `Është ndër politikat që Plani27 sugjeron për këtë bashki.${need ? '' : ' Shifër për nevojën nuk kemi: e sjell lloji i bashkisë ose një dokument.'}`];
  if (rival && s.state === 'fort') return ['pjeserisht', `Nevoja është e fortë, por politika bie ndesh me ${list([rival.title])}, që është në program. Zgjidhet vetëm njëra.`];
  if (s.state === 'fort') return need?.disputed
    ? ['pjeserisht', 'Nevoja del e fortë, por burimet nuk pajtohen mes tyre. Duhet kontrolluar para se të propozohet.']
    : ['alternative', `Politika i shkon bashkisë dhe problemi është i fortë, por nuk është ndër sugjerimet e para. ${outside}`];
  if (s.state === 'pjeserisht' && need && need.strength >= STRONG) return ['pjeserisht', 'Nevoja është e fortë, por kushtet e politikës plotësohen vetëm pjesërisht.'];
  if (s.state === 'pjeserisht') return ['pjeserisht', 'Nevoja ekziston, por nuk është e fortë. Ka vend si politikë e dytë, jo si kryesore.'];
  if (local) return ['pjeserisht', 'Shifrat nuk e tregojnë nevojën, por e përmend një rast ose raport për këtë bashki.'];
  if (s.state === 'zgjedhje') return ['hapur', 'Është zgjedhje politike: vendoset nga ekipi dhe banorët, jo nga të dhënat.'];
  if (s.state === 'pa-shifer') return ['hapur', 'I shkon bashkisë, por nuk kemi shifër që tregon nëse duhet. Pyetni banorët.'];
  return ['jo', 'Shifrat nuk tregojnë nevojë për të këtu.'];
}

const pct = (d: number) => `${Math.round(d * 100)}%`;
/** STRONG and NONE in rules.py. */
const FULL = 0.67, NONE = 0.1;
const stateNames = { fort: 'vlen fort', pjeserisht: 'vlen pjesërisht', jo: 'nuk vlen' };
/** How far a figure has gone between the two limits, as degree() in rules.py, and the same in words. */
const between = (slug: string, i: Indicator, none: Limit, full: Limit) => {
  const f = figures.get(i.id)?.get(slug);
  return { degree: f && Math.max(0, Math.min(1, (f.value - none.value) / (full.value - none.value))), now: f ? show(i, f.value) : 'pa shifër' };
};
const enters: Record<Programme['policies'][number]['why'], string> = {
  'e-vecante': 'Problemet që janë më të rënda këtu se në tre të katërtat e bashkive hyjnë të parat.',
  lloji: 'Çdo lloj bashkie merr të paktën një politikë të bërë për të, kur ka një që i shkon.',
  dokument: 'Deri në dy politika hyjnë sepse i tregon një dokument për bashkinë, edhe pa shifër.',
  'e-perbashket': 'Vendet e lira u jepen problemeve të forta që i kanë edhe shumica e bashkive.',
};

/** Every rule of a policy with what it did here; the last one is why it is in the programme or not. */
function rulesOf(slug: string, s: Score, programme: { mark: Rule['mark']; effect: string; why: string }): Pick<Test, 'rules' | 'sum' | 'clarify'> {
  const own = otherRules.filter((r) => r.id === s.id), rules: Rule[] = [], where = sizesById.get(s.id) ?? [];
  if (where.length < sizeKeys.length) {
    const city = newMapCities.find((c) => c.slug === slug)!, size = sizeOf(city.plus ?? [slug]), ok = where.includes(size);
    rules.push({ mark: ok ? 'po' : 'jo', active: true, kind: 'Madhësia', effect: ok ? 'E lejon' : 'E mbyll', name: `Vetëm për: ${where.map((k) => sizes[k].short).join(', ')}`, lines: [{ rule: '', here: sizes[size].short }], why: '' });
  }
  if (s.done) rules.push({ mark: 'jo', active: true, kind: 'E kryer', effect: 'E mbyll', name: s.done.say, lines: [], why: '' });
  const least = minPopulationById.get(s.id) ?? 0;
  if (least) rules.push({ mark: s.small ? 'jo' : 'po', active: true, kind: 'Popullsia', effect: s.small ? 'E mbyll' : 'E lejon', name: `Vetëm për bashki me mbi ${least / 1000} mijë banorë, sipas klasave të AMVV-së`, lines: [], why: '' });
  for (const r of own.filter((x) => x.role === 'lloji')) rules.push({ mark: s.fits || s.small || s.done ? 'po' : 'jo', active: true, kind: 'Lloji i bashkisë', effect: s.fits || s.small || s.done ? 'E lejon' : 'E mbyll', name: `Vetëm për: ${r.kinds!.join(' ose ')}`, lines: [], why: r.why, theme: r.theme });
  const opened: number[] = [];
  for (const n of needs) {
    const link = n.policies.find((p) => p.id === s.id);
    if (!link) continue;
    const d = s.degrees[n.id] ?? undefined;
    if (d !== undefined) opened.push(d);
    rules.push({
      mark: d === undefined ? 'pa' : d >= FULL ? 'po' : d >= NONE ? 'pjeserisht' : 'jo', active: d !== undefined && d >= NONE, kind: 'Nevoja', name: n.name, why: link.why, theme: n.theme,
      effect: d === undefined ? 'Pa shifër' : d >= FULL ? `E hap: ${pct(d)}` : d >= NONE ? `E hap pjesërisht: ${pct(d)}` : 'Nuk e hap',
      lines: n.figures.length ? n.figures.map((f) => { const x = between(slug, f.indicator, f.none, f.full); return { rule: `${f.indicator.name}: nis te ${show(f.indicator, f.none.value)}, e plotë te ${show(f.indicator, f.full.value)}`, here: x.degree === undefined ? x.now : `${x.now} → ${pct(x.degree)}` }; }) : [{ rule: n.missing ?? '', here: 'pa shifër' }],
    });
  }
  let holds = 1;
  for (const r of own.filter((x) => x.role === 'kusht')) {
    const { degree: d, now } = between(slug, r.indicator!, r.none!, r.full!);
    if (d !== undefined) holds = Math.min(holds, d);
    rules.push({
      mark: d === undefined ? 'pa' : d >= 1 ? 'po' : d >= 0.5 ? 'pjeserisht' : 'jo', active: d !== undefined, kind: 'Kushti', name: r.indicator!.name, why: r.why, theme: r.theme,
      effect: d === undefined ? 'Pa shifër' : d >= 1 ? 'Plotësohet' : d >= 0.5 ? `E ul në ${pct(d)}` : `E mbyll: ${pct(d)}`,
      lines: [{ rule: `nuk vlen te ${show(r.indicator!, r.none!.value)}, vlen plotësisht te ${show(r.indicator!, r.full!.value)}`, here: now }],
    });
  }
  for (const r of own.filter((x) => x.role === 'zgjedhje')) rules.push({ mark: 'pa', active: true, kind: 'Zgjedhje politike', effect: 'E lë të hapur', name: r.why, lines: [], why: '', theme: r.theme });
  for (const r of own.filter((x) => x.role === 'pa-te-dhena')) rules.push({ mark: 'pa', active: !opened.length, kind: 'Mungojnë të dhënat', effect: opened.length ? 'Nuk ndikon' : 'E lë të hapur', name: r.why, lines: [], why: '', theme: r.theme });
  const cases = s.parts.find((p) => p.key === 'problems')!, reports = s.parts.find((p) => p.key === 'reports')!;
  if (cases.points) rules.push({ mark: 'po', active: true, kind: 'Problematikat', effect: `Jep ${cases.points} pikë`, name: 'Çdo rast i dokumentuar këtu jep 5 pikë, deri në 10', lines: [], why: '' });
  if (reports.points) rules.push({ mark: s.here ? 'po' : 'pjeserisht', active: true, kind: 'Raportet', effect: `Japin ${reports.points} pikë`, name: 'Pikë sipas institucionit, më shumë kur e kërkojnë; raportet për gjithë vendin vlejnë gjysmën', lines: [], why: '' });
  rules.push({ mark: programme.mark, active: true, kind: 'Programi', effect: programme.effect, name: programme.why, lines: [], why: '' });

  // the same sum as apply() in rules.py: the strongest need, held back by the condition that holds least
  const best = opened.length ? Math.max(...opened) : undefined, d = best === undefined ? undefined : best * holds;
  const word = d === undefined ? undefined : d >= FULL ? 'fort' : d >= NONE ? 'pjeserisht' : 'jo';
  if (s.fits && word && s.state !== 'zgjedhje' && s.state !== 'pa-shifer' && word !== s.state) throw new Error(`testi.ts: rregullat për "${s.id}" te ${slug} japin "${word}", rules.py "${s.state}"`);
  return {
    rules,
    sum: s.fits && word && s.state !== 'pa-shifer' && s.state !== 'zgjedhje' ? `Nevoja më e fortë ${pct(best!)}${own.some((r) => r.role === 'kusht') ? ` × kushti më i dobët ${pct(holds)} = ${pct(d!)}` : ''}: ${stateNames[word]}. Nga 67% vlen fort, nga 10% pjesërisht.` : undefined,
    clarify: own.filter((r) => r.role === 'sqaron').flatMap((r) => { const f = figures.get(r.indicator!.id)?.get(slug); return f ? [{ name: r.indicator!.name, now: show(r.indicator!, f.value), why: r.why }] : []; }),
  };
}

export function testsOf(slug: string): Test[] {
  const all = scoresOf(slug), programme = all.filter((s) => s.place === 'program');
  const plan = programmeOf(slug)!, answered = new Map(plan.policies.flatMap((p) => p.needs.map((n) => [n.name, p] as const)));
  const left = new Map(plan.left.flatMap((l) => l.names.map((n) => [n, l.why] as const)));
  /** Why a policy with a need is not in the programme. */
  const reason = (s: Score, need?: Need): string => {
    const by = need && answered.get(need.name), why = need && left.get(need.name);
    if (by) return `Të njëjtit problem programi i përgjigjet me ${list([by.title])}. Mund të zgjidhet kjo në vend të saj.`;
    if (why === 'e mbulon bërthama') return 'Problemin e mbulojnë politikat e qeverisjes së pastër, që janë në çdo bashki.';
    if (why === 'nuk pati vend në program') return need!.special
      ? 'Problemi është i veçantë këtu, por nuk pati vend: para tij kaluan problemet që i mbështesin më shumë raportet dhe burimet.'
      : `Problemin e kanë të fortë edhe ${need!.strong} nga ${need!.of} bashkitë e tjera, dhe programi u jep përparësi atyre që janë të veçanta këtu.`;
    return 'Nuk u zgjodh në programin e sugjeruar.';
  };
  return all.map((s) => {
    const part = (key: string) => s.parts.find((p) => p.key === key)!;
    const profile = part('profile'), cases = part('problems'), reports = part('reports'), card = policyCard(s.id);
    const need = s.needs.find((n) => n.shown), core = s.place === 'berthame';
    const rival = programme.find((p) => p.points.excludes === s.id || s.points.excludes === p.id);
    const [answer, why] = verdict(s, reason(s, need), rival);
    const here = reports.links.filter((l) => !l.say.includes('për gjithë vendin'));
    const checks: Check[] = [
      {
        label: 'Lloji dhe kushtet', mark: !s.fits || !s.holds ? 'jo' : s.limits.length || !profile.points ? 'pjeserisht' : 'po',
        big: s.done ? 'E kryer tashmë' : !s.fits || !s.holds ? 'Nuk i shkon' : s.limits.length || !profile.points ? 'I shkon pjesërisht' : 'I shkon',
        say: `${profile.why}${!s.holds ? ' Kushtet e politikës nuk plotësohen.' : s.limits.length ? ' Kushtet e politikës plotësohen vetëm pjesërisht.' : ''}`, figures: s.limits,
      },
      {
        label: 'Problemi që zgjidh', ...problem(s, need), ...(need ? {} : { say: part('indicators').why }),
      },
      {
        label: 'Raste dhe raporte', mark: cases.points || s.here ? 'po' : reports.links.length ? 'pjeserisht' : 'pa',
        big: [count(cases.links.length, 'rast', 'raste'), count(reports.links.length, 'raport', 'raporte')].filter(Boolean).join(', ') || 'Asnjë',
        say: cases.links.length || reports.links.length
          ? [cases.links.length ? cases.why : '', here.length ? `${count(here.length, 'raport', 'raporte')} për këtë bashki.` : '', reports.links.length > here.length ? `${count(reports.links.length - here.length, 'raport', 'raporte')} për gjithë vendin.` : ''].filter(Boolean).join(' ')
          : 'Asnjë rast ose raport nuk e përmend.',
        links: [...cases.links, ...reports.links],
      },
      {
        label: 'Vendi në program', mark: core || s.place === 'program' ? 'po' : rival ? 'jo' : 'pjeserisht',
        big: core ? 'Në çdo bashki' : s.place === 'program' ? 'Në program' : rival ? 'Përplaset' : 'Jashtë programit',
        say: core ? 'Është në çdo bashki.' : s.place === 'program' ? 'Është në programin e sugjeruar.'
          : rival ? `Bie ndesh me ${list([rival.title])}, që është në program.`
          : answer !== 'alternative' && need && !noNeed(s, need) && s.fits && s.holds ? reason(s, need) : 'Nuk është në programin e sugjeruar.',
      },
    ];
    const support = ([
      ['treguesit', need && !noNeed(s, need)], ['raportet', reports.links.length], ['problematikat', cases.links.length], ['profili', s.fits && !s.points.general && profile.points],
    ] as [Support, unknown][]).filter(([, has]) => has).map(([k]) => k);
    const chosen = plan.policies.find((p) => p.id === s.id);
    const last = core ? { mark: 'po' as const, effect: 'Hyn gjithmonë', why: 'Politikat e qeverisjes së pastër janë në programin e çdo bashkie.' }
      : chosen ? { mark: 'po' as const, effect: 'Hyn në program', why: enters[chosen.why] }
      : { mark: 'jo' as const, effect: 'Mbetet jashtë', why: !s.fits || !s.holds ? 'Një rregull më sipër e mbyll.' : !rival && need && noNeed(s, need) ? 'Asnjë nevojë nuk e hap këtu.' : !rival && !need ? 'Pa shifër nuk hyn vetë: e vendosin ekipi dhe banorët.' : rival ? checks[3].say : reason(s, need) };
    return { id: s.id, support, ...rulesOf(slug, s, last), answer, why, body: card.body, cost: card.cost, checks, inProgramme: s.place === 'program' || core, href: s.href };
  });
}
