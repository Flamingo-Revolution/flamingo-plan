# KQZ: rezultatet zyrtare të zgjedhjeve

Rezultatet e Komisionit Qendror të Zgjedhjeve (KQZ) sipas bashkisë dhe njësisë administrative, për zgjedhjet vendore
të 14 majit 2023 dhe zgjedhjet parlamentare të 11 majit 2025.

| Skedari | Çfarë mban |
| --- | --- |
| `kryetaret-2023.csv` | çdo kandidat për kryetar: partia, votat, përqindja, renditja |
| `kryetaret-2023-njesi.csv` | gara për kryetar e numëruar në çdo njësi |
| `pjesemarrja-2023.csv` | për çdo bashki: zgjedhësit, votuesit, pjesëmarrja, fituesi, diferenca me të dytin |
| `keshillat-2023.csv` | votat dhe mandatet e çdo partie në çdo këshill bashkiak |
| `parlamentare-2025.csv` | votat e çdo partie në çdo bashki, 2025 |
| `parlamentare-2025-njesi.csv` | të njëjtat sipas njësisë |
| `pjesemarrja-2025.csv` | për çdo bashki: zgjedhësit, votuesit, pjesëmarrja, dy partitë e para |

## Burimi

- 2023: <https://iemis.kqz.gov.al/results2023/results2023.htm> (skedarët e datës 28/06/2023)
- 2025: <https://iemis.kqz.gov.al/results2025/> (skedarët e datës 26/05/2025)

Faqet e KQZ janë aplikacione që lexojnë skedarë të dhënash; `build.py` i shkarkon në `.cache/kqz/` dhe i kthen në
CSV. Përshkrimi i çdo fushe është në krye të `build.py`. Ekzekutoje nga rrënja e repos:

    python3 data/sources/kqz/build.py            # përdor skedarët e shkarkuar
    python3 data/sources/kqz/build.py --refresh  # i shkarkon sërish

## Kontrollet

- Pjesëmarrja kombëtare 2023 del 38.24%, siç e shpalli KQZ (38.2%); PS fitoi 53 bashki, BF 7, MEGA 1.
- Mandatet e këshillave 2023 përputhen me `data/elections/keshillat.csv` në të 61 bashkitë.
- 2025, votat brenda vendit: PS 52.15%, PD-ASHM 34.27%, pjesëmarrja 42.19%.

## Kufizimet

- **Rrogozhinë**: gara për kryetar u anulua dhe u përsërit më 23 korrik 2023. **Kukës**: zgjedhje të pjesshme më
  8 tetor 2023. Këto skedarë kanë rezultatin e 14 majit për të dyja.
- **Votat nga jashtë (2025)** numërohen vetëm sipas qarkut, ndaj nuk janë në shifrat e bashkive.
- **Kamëz**: KQZ e numëron qytetin si një njësi; harta e ndan në Njësinë 1, Njësinë 2 dhe Bathore, ndaj ai rresht
  s'ka `njesia_id`.
- Dy totale të KQZ (`v9`, `v13`) nuk kanë emër askund në aplikacion dhe nuk janë marrë.
- Licenca: të dhëna publike të KQZ; përmend burimin.
