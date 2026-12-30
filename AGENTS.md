# AGENTS.md

How to work with the project's task and idea lists, and with its code. Read this before changing either.

## Two lists, two purposes

| File | What it holds | Who decides |
|------|---------------|-------------|
| `todo.csv` | **Musts.** Work the project has committed to doing. | Only the maintainer adds or removes items. |
| `ideas.csv` | **Open ideas.** Suggestions that may or may not be done, often modelled on a comparable project. | Anyone can propose; nothing here is a commitment. |

Keep them separate. Do not copy ideas into `todo.csv` on your own: an idea becomes a must only when the maintainer says so.

## todo.csv

Columns: `id,area,task,details,status,priority`

- `id`: next integer; never reuse or renumber.
- `area`: short grouping (e.g. Policy database, Campaign, Mapping, Outreach).
- `task`: one sentence, starting with a verb.
- `details`: scope, acceptance notes, or empty.
- `status`: `todo`, `doing`, `done`, or `dropped`. Mark finished items `done` instead of deleting them, so the history stays visible.
- `priority`: `high`, `medium`, or `low`.

## ideas.csv

Columns: `id,area,idea,project_fit,comparable_project,reference_url,priority`

- `project_fit`: how the idea connects to what already exists on the site.
- `comparable_project` / `reference_url`: an existing project that does something similar, with a link.

## Process

1. New suggestion → add a row to `ideas.csv`.
2. Maintainer accepts it → add a row to `todo.csv` (mention the idea id in `details`), leave the idea row in place.
3. Starting work → set `status` to `doing`.
4. Finished → set `status` to `done`; if it changed the site, note where in `details`.
5. Keep both files valid CSV: quote any field containing a comma.

## Code

Before writing or changing code or data, read [code-standards.md](code-standards.md) and follow it. The three rules that matter most:

1. Python computes, the site renders: one implementation of each calculation.
2. A restructuring changes no output: compare the generated files before and after.
3. Never invent a figure, a source or an example. A gap stays empty, or is marked as an estimate.
