"""Social protection by qark, 2024: economic aid, disability payment and pensions, transcribed from the State Social
Service (SHSSH) and Social Insurance Institute (ISSH) reports, checked against the national totals they print.

    python3 data/sources/mbrojtja-sociale/build.py

Writes social-protection-prefectures.csv next to this script, adding each qark's census 2023 population and households
(summed from data/sources/instat/census-2023-municipal.csv) as denominators. No agency publishes these by bashki.
"""
from __future__ import annotations

import csv
from pathlib import Path

HERE = Path(__file__).parent
QARK = ["berat", "diber", "durres", "elbasan", "fier", "gjirokaster", "korce", "kukes", "lezhe", "shkoder", "tirane", "vlore"]

# SHSSH, Raporti vjetor 2024, Grafik nr.2 (p. 66): average families in the economic aid scheme (NE), 2024, by qark.
# Elbasan is printed truncated ("11,19"); it is the national average minus the other qarqe.
AID_TOTAL = 46_878  # same report, "Numri mesatar i familjeve" 2024
aid = dict(zip(QARK, [1_047, 8_618, 595, None, 1_202, 694, 6_773, 7_208, 2_210, 3_789, 2_189, 1_356]))
aid["elbasan"] = AID_TOTAL - sum(v for v in aid.values() if v)
assert str(aid["elbasan"]).startswith("1119"), aid["elbasan"]

# SHSSH, Raporti vjetor 2025, Grafik nr.6 (p. 28): average persons with disabilities paid (PAK), 2024, by qark.
PAK_TOTAL = 73_559  # SHSSH 2024 and 2025 reports, "Numri mesatar i përfituesve të skemës së PAK" 2024
pak = dict(zip(QARK, [3_550, 3_664, 6_772, 13_303, 8_668, 2_072, 5_846, 2_599, 4_523, 5_095, 13_011, 4_456]))

# ISSH, Statistika janar–dhjetor 2024: pensions at the end of 2024 by regional directorate (DR Peshkopi = qark Dibër).
# Totals exclude pensions in transfer between directorates, so they match the printed TOTAL rows, not the national count.
ISSH = {
    "old_age_urban": ([29_008, 14_538, 48_479, 42_395, 62_309, 21_441, 49_186, 8_542, 20_535, 38_264, 138_506, 52_218], 525_421),
    "old_age_rural": ([5_120, 4_563, 6_735, 9_785, 11_321, 3_550, 7_278, 2_626, 4_178, 7_291, 12_908, 6_791], 82_146),
    "invalidity_urban": ([2_251, 2_219, 6_630, 10_317, 5_001, 1_489, 6_007, 2_592, 3_757, 3_395, 13_172, 3_686], 60_516),
    "invalidity_rural": ([367, 190, 643, 756, 670, 158, 377, 60, 310, 300, 1_250, 329], 5_410),
    "family_urban": ([1_481, 2_129, 4_613, 4_175, 3_517, 1_365, 3_408, 1_563, 2_454, 3_120, 13_473, 2_907], 44_205),
    "family_rural": ([136, 261, 539, 416, 389, 68, 216, 121, 147, 203, 1_094, 110], 3_700),
}


def main() -> None:
    assert sum(aid.values()) == AID_TOTAL
    assert sum(pak.values()) == PAK_TOTAL
    for name, (vals, total) in ISSH.items():
        assert sum(vals) == total, (name, sum(vals), total)
    census: dict[str, dict[str, int]] = {q: {"population": 0, "households": 0} for q in QARK}
    with (HERE.parent / "instat/census-2023-municipal.csv").open(encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            for k in ("population", "households"):
                census[r["qark"]][k] += int(r[k])
    rows = []
    for i, q in enumerate(QARK):
        p = {k: v[0][i] for k, v in ISSH.items()}
        rows.append({"prefecture": q, "year": 2024, "economic_aid_families": aid[q], "disability_payment_persons": pak[q],
                     "pensions_old_age": p["old_age_urban"] + p["old_age_rural"],
                     "pensions_invalidity": p["invalidity_urban"] + p["invalidity_rural"],
                     "pensions_family": p["family_urban"] + p["family_rural"],
                     "population_2023": census[q]["population"], "households_2023": census[q]["households"]})
    with (HERE / "social-protection-prefectures.csv").open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"Wrote social-protection-prefectures.csv ({len(rows)} qarqe); Elbasan economic aid rebuilt as {aid['elbasan']}")


if __name__ == "__main__":
    main()
