# Shëndeti: open posts for doctors in public hospitals

`spitalet-vende-bosh.csv`: one row per hospital, the latest notice for doctors on the vacancy portal of the Ministry of Health,
[Mjekë për Shqipërinë](https://mjeke.shendetesia.gov.al/), read on 29 December 2026 and copied by hand.

- `bashkia`: slug of the old bashki (61). `vende_bosh`: posts in the notice; `specialitetet` lists them, repeated when there are several.
- Two notices whose dates overlap (hospitals of the Vlorë region, 11 and 12 November) count as one; a specialty in both counts once.
- Left out: psychologists, the methadone units, the psychiatric hospitals and the university hospitals of Tirana.
- `e_fundit` = `jo`: the latest notice closed before October 2026, so the post may be filled since. Do not compare these with the others.
- An open post is not the whole shortage: a post taken off the staff list is not advertised, and one filled by a retired doctor on a
  short contract can be. A low number does not mean a good hospital. A hospital serves more than its own bashki.
- The notices change every few weeks: read them again before using a number in print.

`operacionet.csv`: planned and actual operations in each regional and municipal hospital. 2024 from table 22 (p. 125) of the
[October 2025 audit of KLSH](https://klsh.org.al/wp-content/uploads/2025/12/Raport-FSDKSH-tetor-2025-WEB-.pdf), 2023 from pages 77 and 78 of the 2024 audit (`klsh-spitalet-2024` in studimet.csv).

- `services.hospital_operations` = operations done / planned in 2024, so each hospital is compared with its own plan and not with its size.
- Kolonjë's row for 2023 is blank in the report, and is read as 0. Has, Tepelenë, Përmet, Skrapar and Peqin are not in the tables: no figure, not zero.
- The university hospitals of Tirana are left out.

`rikonstruksionet.csv`: hospital buildings with reconstruction money in the [report on the 2026 budget](https://kuvendiwebfiles.blob.core.windows.net/webfiles/202511041330558470RELACION%20-%20BUXHETI%202026.pdf), pages 29 and 30.
Not used as a need: it says where works are paid for, not where buildings are bad. Mat and Dibër are in the cases, not here.
