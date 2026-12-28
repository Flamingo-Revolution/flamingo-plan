/**
 * The method as pseudocode, one entry per step of /metodologjia/, mirroring scripts/local_elections/osm.py and
 * scripts/local_elections/programme.py. `concept` is the block of the page it belongs to.
 */
import { indexPillars } from '../treguesit/pillars.ts';
import { tierLabels, weights } from '../politikat/recommendations.ts';
import { reform } from '../bashkite/merger.ts';

export interface Pseudo { id: string; num: string; title: string; file: string; concept: string; code: string; note?: string }
/** The method as pseudocode, kept as strings so the template does not read the braces and arrows as markup. */
const w = weights;
const steps: Pseudo[] = [
  { id: 'kod-kufijte', num: '3.1', title: 'Kufijtë', file: 'scripts/local_elections/osm.py', concept: 'kufijte', code: `bashkitë ← kufij admin_level=7, emri fillon me "Bashkia"
qarku(B) ← kufiri admin_level=6 që përmban një pikë të B
njësitë  ← kufij admin_level=8
  nëse ≥2 nën-njësi admin_level=9 mbulojnë > 90% të njësisë: zëvendësoje me to
  nën-njësi pa njësi mëmë: njësi më vete
  dy kufij me të njëjtin emër në një bashki: mbaj më të madhin
urbane(N) ← N vjen nga ndarje urbane
            ose N ka emrin e bashkisë
            ose N përmban place=town|city` },
  { id: 'kod-sherbimet', num: '3.2', title: 'Shërbimet', file: 'scripts/local_elections/osm.py · data/sources/sheets.json', concept: 'sherbimet', code: `për çdo objekt O me amenity|leisure|healthcare|tourism=museum|bus_stop|public_transport:
  k ← kategoria e parë, rregulli i së cilës përputhet me O
  nëse ekziston objekt me kategori k dhe emër të njëjtë brenda 150 m: kapërceje
  hyrjet(O) ← pika             nëse O është pikë
              ← skaji çdo ~40 m nëse O është sipërfaqe
për çdo korrigjim K në sheets.json:
  "nuk funksionon" | "nuk ekziston" → hiq O nga aksesi
  kategori / koordinata të reja     → zëvendëso ato të OSM
  rresht pa identifikues OSM        → shto shërbim të ri` },
  { id: 'kod-banesat', num: '3.3', title: 'Banesat', file: 'scripts/local_elections/osm.py', concept: 'banesat', code: `banesë(D) ← building ∈ {yes, house, apartments, residential, …}
            dhe D nuk ka amenity|shop|office|tourism|healthcare|…
kate(D)   ← building:levels, ose 1; maksimumi 40
pesha(D)  ← min(sipërfaqja e gjurmës në m², 20 000) × kate(D)
nëse pesha(D) ≤ 15: përjashtoje`, note: 'Sipërfaqet llogariten në një projeksion metrik lokal (ekuidistant azimutal, me qendër 41,15° V); gabimi është nën 2% në gjithë Shqipërinë. Kufijtë 20 000 m² dhe 40 kate presin gabimet e hartës (një gjurmë e gabuar ose një numër katesh i shtypur keq).' },
  { id: 'kod-aksesi', num: '3.4', title: 'Aksesi, cilësia dhe treguesi', file: 'scripts/local_elections/osm.py', concept: 'aksesi', code: `për çdo kategori k dhe banesë D:
  arrin(D, k) ← ekziston hyrje e një shërbimi k brenda pragut[k] nga qendra e D
aksesi[k]  ← round(100 × Σ pesha(D | arrin) / Σ pesha(D), 1)
treguesi   ← mesatarja e aksesi[k] për k në {${indexPillars.join(', ')}}
cilësia[k] ← Σ pesha × vlerësimi më i mirë brenda pragut / Σ pesha
             (vetëm banesat që arrijnë një shërbim të vlerësuar; pa asnjë: bosh, jo 0)` },
  { id: 'kod-bashkimi', num: '3.5', title: `Bashkimi i bashkive (${reform.voted})`, file: 'scripts/local_elections/territory.py', concept: 'bashkimi', code: `për çdo bashki të re R = B₀ (marrësja) + B₁ … Bₙ (ato që i bashkohen):
  njësitë(R)     ← njësitë(B₀) ∪ … ∪ njësitë(Bₙ)          # njësitë kalojnë të plota, pa u rillogaritur
  banesat(R)     ← Σ banesat(Bᵢ)
  sipërfaqja(R)  ← Σ sipërfaqja e banimit(Bᵢ)
  aksesi(R)[k]   ← 100 × (1 − Σ pa_akses(Bᵢ)[k] / sipërfaqja(R))   # me peshë, jo mesatare e thjeshtë e bashkive
  cilësia(R)[k]  ← mesatare e cilësia(Bᵢ)[k], me peshë sipërfaqen që arrin një shërbim të vlerësuar
  treguesi(R)    ← mesatarja e aksesi(R)[k], si më sipër
  popullsia(R)   ← Σ popullsia(Bᵢ)                       # Censusi 2023
  renditja       ← mes ${reform.after} bashkive, jo ${reform.before}
  prioriteti     ← relative mes ${reform.after} bashkive; njësitë e B₁ … Bₙ hyjnë si njësi të R` },
  { id: 'kod-prioriteti', num: '4.1', title: 'Prioriteti', file: 'scripts/local_elections/programme.py', concept: 'prioriteti', code: `për çdo rekomandim R dhe bashki B:
  N ← njësitë e B në fushëveprim të R, me ≥ 50 banesa
  absolute ← Σ banesat(N) × max(0, (objektivi − aksesi(N)) / objektivi) / Σ banesat(N)
  relative ← pjesa e 61 bashkive me absolute rreptësisht më të vogël
  të_dhënat ← round(100 × (${w.need.absolute} × absolute + ${w.need.relative} × relative))
  ekspertët ← (mesorja e notave 1–5 − 1) × 25    # vetëm me ≥ ${w.expert.minRaters} vlerësues
  prioriteti ← (${w.priority.data} × të_dhënat + ${w.priority.expert} × ekspertët + ${w.priority.survey} × anketa)
               / shuma e peshave të pjesëve që ekzistojnë
  nëse asnjë shërbim k nuk është hartëzuar në N: shëno "?"   # mungesa mund të jetë e hartës`, note: 'Për rekomandimet e shënuara ranked në katalog (ato që janë vetë një renditje), prioriteti është vetëm round(100 × absolute), pa pjesën relative.' },
  { id: 'kod-realizueshmeria', num: '4.3', title: 'Realizueshmëria dhe matrica', file: 'scripts/local_elections/programme.py', concept: 'realizueshmeria', code: `realizueshmëria(R, B) ← round(100 × (${w.feasibility.competence} × kompetenca(R)
                                  + ${w.feasibility.affordability} × përballueshmëria(kostoja(R), popullsia(B))
                                  + ${w.feasibility.time} × koha(R)))
grupi ← matrica(prioriteti ≥ ${w.split.priority}, realizueshmëria ≥ ${w.split.feasibility}, "?")` },
  { id: 'kod-programi', num: '4.4', title: 'Programi', file: 'scripts/local_elections/programme.py', concept: 'programi', code: `kandidatët ← R me prioritet ≥ ${w.tier.minPriority} dhe pa "?"
zgjedhur ← []
përsërit 6 herë:
  për çdo R në kandidatët:
    renditja(R) ← ${w.tier.priority} × prioriteti + ${w.tier.feasibility} × realizueshmëria
                  − ${w.tier.domainPenalty} × (sa R në zgjedhur kanë të njëjtën fushë)
  shto te zgjedhur R-në me renditjen më të lartë   # barazim: realizueshmëria
nëse zgjedhur < 6: plotëso me pikat "?" dhe pastaj me ato të qeverisjes
zgjedhur[0..2] → "${tierLabels.must.label}", zgjedhur[3..5] → "${tierLabels.second.label}"` },
];

export const pseudo: Record<string, Pseudo> = Object.fromEntries(steps.map((s) => [s.concept, s]));
