# Code standards

For anyone, person or agent, who changes this repository. The rules apply to new code and to the code you touch; older code that
breaks them is fixed when you work on it, not in passing.

## 1. Where things go

| What | Where |
|------|-------|
| Hand-written data and its sources | `data/politikat.csv`, `data/sources/<topic>/`, each topic with a README |
| Rules, limits, texts of one country | `scripts/local_elections/countries/<country>/` |
| Calculations | `scripts/local_elections/*.py` |
| Generated data | `data/generated/`, `public/data/` |
| Reading and naming data for the pages | `src/data/<theme>/` |
| Pages, components | `src/pages/`, `src/components/` |

The path of a policy to a page is one line, and each step reads only what comes before it:

`rules.py` (how strong is each need) → `scoring.py` (points) → `adapt.py` (the programme) → `materials.py` (campaign texts) → the site.

- **Python computes, the site renders.** A calculation lives in one place. The one exception is `src/scoring.ts`, which counts the
  points again in the browser with the visitor's weights; the build stops if it disagrees with `scoring.py`. Any other value that must exist
  twice needs the same kind of check.
- **Never edit generated files.** Change the source or the code, then run `npm run analysis`.
- **One programme per bashki**, from `adapt.py`. Do not add a second way of choosing policies.
- **Keep it flat.** Modules side by side; no new `tests/`, `docs/` or nested packages without asking the maintainer.

## 2. Code

- **One subject per file, one job per function.** If a file needs "and" to describe it, or a function no longer fits on a screen, split it.
- **Name the numbers.** A limit, weight or count is a constant at the top of the module that owns it, with a comment that says what it means.
  Other modules read it from there and never repeat the value.
- **Say who decided.** A rule set by the maintainer carries the date: `(maintainer, 30 December 2026)`. A choice nobody has confirmed is called one.
- **Comments say why**, or what the reader cannot see: units, scale, what an empty value means. Every module starts with what it does, what it reads
  and what it writes.
- **Remove what is unused**: imports, constants, files. Git keeps the history.
- **No line over 160 characters**, except data and text.
- **Simplest thing first.** No setting, option or layer for a need nobody has yet.

**Python.** 3.11 or later, standard library only (the notebook is the exception). Type hints on function signatures. Same input, same output: seed anything
random, sort before writing, pass dates in. Read settings of another module as `scoring.PART`, not `from .scoring import PART`:
`sensitivity.py` changes them while it runs.

**TypeScript and Astro.** Strict types, no `any`; imports with their `.ts` ending. What runs in the browser imports no data files: it gets what it
needs from the page or fetches it. Heavy or hidden content is fetched when opened (`src/lazy.ts`). The visitor's settings stay in their browser and are never sent.

## 3. Data

- **Never invent** a figure, a source, a quote or an example. A gap stays empty; an estimate is marked as one, with how it was made.
- **Every figure has a source** and a year, in the row or in the README of its folder.
- **Plain CSV** for tables, in UTF-8 with a header. `;` separates several values in a cell. JSON only for what is nested.
- **Ids are permanent**: short, lower case, with hyphens, no diacritics (`linja-periferike`). Do not rename or reuse one.
- **Fail loudly.** An unknown id, a missing column or two sources that must agree and do not stop the build, with the file, the row and the value.
- **People.** Only public roles and public sources. No private data, and no accusation without its legal status and a link.

## 4. Language

- The site is in Albanian: natural sentences, no word-for-word translations, no slogans. Code, comments and documentation are in English.
- Data columns keep the language they already have; do not mix two in a new file.

## 5. Before you finish

| You changed | Run |
|-------------|-----|
| Calculations, rules or data | `npm run analysis`, then read the diff of `data/generated/` |
| The points or the choice, in Python or TypeScript | the same, then `npm run build` (it checks that the two agree), then `npm test` (it reads the finished build) |
| The method (limits, weights, steps) | also `npm run sensitivity`, and reread `/metodologjia/qendrueshmeria/` |
| Pages or components | `npm run build`, and look at the page on a phone width too |

- **A restructuring changes no output.** Compare the generated files before and after; if one differs, it is a change of method and needs the
  maintainer's agreement.
- **Update what names the thing you moved**: README, comments, and the method as told on the site (`src/data/faqet/pseudokod.ts`, `/metodologjia/`).
- **Say what you did not check.** A failed or skipped check is reported, not left out.
- Two builds in one folder collide: if a server or another build is running, build in a copy.
- Commit only when asked, one subject per commit, with a message that says what changed.
