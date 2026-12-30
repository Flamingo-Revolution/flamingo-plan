"""local-elections: the command line.

    local-elections countries                              the built-in country specs
    local-elections new-country <folder>                   copy the template spec to start a country
    local-elections check <spec> [--data <dataset>]        validate a spec (and a dataset against it)
    local-elections import plani-flamingo <repo> <dataset> a Plani Flamingo site → the standard dataset
    local-elections access <spec> <units> <services> <buildings> <dataset>
                                                              measure access from GeoJSON into a new dataset
    local-elections analyze <spec> <dataset> <out>         analysis, recommendations and campaign outputs
    local-elections layers <spec> <dataset> <out> [--root <repo>] [--problems <csv>]
                                                              the data layers (facts, problems, recommendations) as CSV
    local-elections data [<repo>] [--spec albania] [--pbf x.osm.pbf] [--cached]
                                                              the data build: OpenStreetMap extract → measured access
    local-elections site [<repo>]                             everything the site renders: layers, rules, programmes, analysis
    local-elections sensitivity [<repo>]                      how much the programmes change when what we assumed does
"""
from __future__ import annotations

import argparse
import shutil
import sys
from datetime import date
from pathlib import Path

from . import access, adapt, dataset, layers, opendata, osm, plani_flamingo, report, rules, sensitivity, site, spec as specs
from .model import Dataset, Source


def _print_problems(problems: list[str]) -> None:
    for p in problems:
        print(f"  ! {p}", file=sys.stderr)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="local-elections", description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("countries", help="list the built-in country specs")
    p = sub.add_parser("new-country", help="copy the template spec into a folder")
    p.add_argument("folder")
    p = sub.add_parser("check", help="validate a spec, and optionally a dataset")
    p.add_argument("spec")
    p.add_argument("--data")
    p = sub.add_parser("import", help="convert another source into the standard dataset")
    p.add_argument("source", choices=["plani-flamingo"])
    p.add_argument("repo")
    p.add_argument("dataset")
    p = sub.add_parser("access", help="measure access to services from GeoJSON")
    for a in ("spec", "units", "services", "buildings", "dataset"):
        p.add_argument(a)
    p.add_argument("--country", help="id written into the dataset (default: the spec's)")
    p = sub.add_parser("analyze", help="run the analysis and write the outputs")
    p.add_argument("spec")
    p.add_argument("dataset")
    p.add_argument("out")
    p = sub.add_parser("layers", help="write the data layers: places, facts, problems, recommendations")
    p.add_argument("spec")
    p.add_argument("dataset")
    p.add_argument("out")
    p.add_argument("--root", default=".", help="folder the tables of layers.toml are read from (default: .)")
    p.add_argument("--problems", help="CSV of problems from residents or experts, in the columns of problems.csv")
    p = sub.add_parser("data", help="the data build: OpenStreetMap extract → data/generated/ and public/data/")
    p.add_argument("repo", nargs="?", default=".")
    p.add_argument("--spec", default="albania")
    p.add_argument("--pbf", help="the extract (default: .cache/, downloaded from the spec's osm.pbf_url if missing)")
    p.add_argument("--cached", action="store_true", help="use the layers already in .cache/ without the extract")
    p.add_argument("--out", help="write under this folder instead of the repo (to compare)")
    p.add_argument("--fetched-at", help="date of the extract, when the cache's file dates are not it (YYYY-MM-DD)")
    p = sub.add_parser("site", help="everything the Plani Flamingo site renders, in order: layers, rules, programmes, analysis (data/generated/)")
    p.add_argument("repo", nargs="?", default=".")
    p.add_argument("--spec", default="albania")
    p.add_argument("--date", default=date.today().isoformat(), help="grant calls with a deadline before this day are closed")
    p = sub.add_parser("sensitivity", help="how much the programmes change when the limits, settings and figures do (after `site`; a minute or two)")
    p.add_argument("repo", nargs="?", default=".")
    p.add_argument("--spec", default="albania")
    p.add_argument("--date", default=date.today().isoformat(), help="the same day as for `site`")
    args = ap.parse_args(argv)

    try:
        if args.cmd == "countries":
            for c in specs.available():
                s = specs.load(c)
                print(f"{c}\t{s.country['name']}\t{len(s.pillars)} pillars, {len(s.recommendations)} recommendations, "
                      f"{len(s.phases)} phases, {len(s.materials)} materials")
        elif args.cmd == "new-country":
            dest = Path(args.folder)
            if dest.exists():
                print(f"{dest} exists: choose a new folder", file=sys.stderr)
                return 1
            shutil.copytree(specs.COUNTRIES / "_template", dest)
            print(f"Wrote {dest}. Edit the four TOML files, then: local-elections check {dest}")
        elif args.cmd == "check":
            s = specs.load(args.spec)
            print(f"spec ok: {s.country['name']}, {len(s.recommendations)} recommendations")
            if args.data:
                problems = dataset.validate(dataset.load(args.data), s)
                _print_problems(problems)
                print(f"dataset: {len(problems)} problem(s)")
        elif args.cmd == "import":
            ds = plani_flamingo.load(args.repo, warn=lambda m: print(f"  ! {m}", file=sys.stderr))
            dataset.save(ds, args.dataset)
            print(f"Wrote {args.dataset}: {len(ds.municipalities)} municipalities, {len(ds.units)} units, "
                  f"{len(ds.mandates)} mandates, {len(ds.councils)} councils, {len(ds.candidates)} candidates, "
                  f"{len(ds.scandals)} cases, {len(ds.events)} events, {len(ds.local_points)} local points")
        elif args.cmd == "access":
            s = specs.load(args.spec)
            munis, units = access.compute(s, args.units, args.services, args.buildings)
            ds = Dataset(country=args.country or s.country["id"], generated_at=date.today().isoformat(),
                         sources=[Source("OpenStreetMap contributors (ODbL)", "https://www.openstreetmap.org/copyright")],
                         municipalities=munis, units=units)
            dataset.save(ds, args.dataset)
            print(f"Wrote {args.dataset}: {len(munis)} municipalities, {len(units)} units. "
                  "Add politics.json and programme.json for the swing index and local points.")
        elif args.cmd == "analyze":
            s = specs.load(args.spec)
            ds = dataset.load(args.dataset)
            _print_problems(dataset.validate(ds, s))
            out = report.write(s, report.analyze(s, ds), args.out)
            print(f"Wrote {out}: national.json, municipalities/, field-plan.csv, recommendations.md, campaign.md")
        elif args.cmd == "layers":
            s = specs.load(args.spec)
            ds = dataset.load(args.dataset)
            extra = layers.read_problems(args.problems) if args.problems else []
            built = layers.build(s, ds, args.root, extra, warn=lambda m: print(f"  ! {m}", file=sys.stderr))
            _print_problems(layers.validate(built))
            layers.save(built, args.out)
            print(f"Wrote {args.out}: {len(built.places)} places, {len(built.facts)} facts, {len(built.problems)} problems")
            empty = [v for _, v, n in layers.coverage(built) if not n]
            if empty:
                print(f"  no source yet for {len(empty)} variable(s): {', '.join(empty)}")
        elif args.cmd == "data":
            s = specs.load(args.spec)
            if not s.osm:
                raise specs.SpecError(f"{args.spec}: country.toml has no [osm] table")
            out = Path(args.out or args.repo)
            if args.out:  # read the cache of the repo, write elsewhere
                (out / ".cache").exists() or (out / ".cache").symlink_to((Path(args.repo) / ".cache").resolve())
            osm.build(s, out, plani_flamingo.service_edits(args.repo), Path(args.pbf) if args.pbf else None, use_cache=args.cached,
                      fetched_at=args.fetched_at)
        elif args.cmd == "sensitivity":
            sensitivity.write(Path(args.repo), args.spec, args.date)
        elif args.cmd == "site":
            s, root = specs.load(args.spec), Path(args.repo)
            warn = lambda m: print(f"  ! {m}", file=sys.stderr)  # noqa: E731
            read = lambda: plani_flamingo.load(root, warn=lambda m: None)  # noqa: E731  (each step adds the merged bashki to its own copy)
            _print_problems(dataset.validate(plani_flamingo.load(root, warn=warn), s))
            built = layers.build(s, read(), root, [], warn=warn)
            _print_problems(layers.validate(built))
            print(f"Wrote {layers.save(built, root / 'data/generated/layers')}: {len(built.facts)} facts, {len(built.problems)} problems")
            rules.write(root, args.spec)
            adapt.write(root, args.spec, args.date)
            out = root / "data/generated/analysis"
            counts = site.export(s, read(), out) | opendata.export(s, root, out, warn=warn)
            print(f"Wrote {out}: " + ", ".join(f"{k} ({n})" for k, n in counts.items()))
    except (specs.SpecError, FileNotFoundError, KeyError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
