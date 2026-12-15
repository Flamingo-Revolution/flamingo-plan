# Historia e zgjedhjeve vendore, 2000–2023

Këto tre skedarë CSV janë të dhënat e seksionit „Shtatë zgjedhje vendore” në faqen `/zgjedhjet/`. Faqja i lexon
drejtpërdrejt: një rregullim këtu del në faqe në ndërtimin e radhës.

Hapini me Excel, LibreOffice ose Google Sheets dhe ruajini si **CSV (UTF-8)**, me presje si ndarës. Mos e ndryshoni
rreshtin e parë (emrat e kolonave). Nëse një rresht është i gabuar (p.sh. tekst ku duhet numër), ndërtimi ndalon dhe
tregon skedarin dhe rreshtin.

## Rregullat

- **Çdo shifër ka burimin e vet.** Kur rregulloni një rresht, vendosni në `burimi` lidhjen ku e keni parë, dhe në
  `burimi_emri` emrin e burimit (p.sh. „KQZ: Vendim nr. …”). Mos e plotësoni nga kujtesa.
- **Burimi kryesor është KQZ.** Wikipedia përdoret aty ku KQZ nuk gjendet më në internet.
- Ku burimi nuk e jep një të dhënë, lëreni bosh. Faqja e tregon si „pa të dhëna”, nuk e hamendëson.
- Shkruani në `shenim` çfarë ndryshuat dhe pse, që ta kontrollojë kush vjen pas jush.

## zgjedhjet.csv: një rresht për çdo zgjedhje

| Kolona | Çfarë mban |
| --- | --- |
| `viti` | 2000, 2003… |
| `data` | data siç shfaqet: „12 tetor 2003” |
| `pjesemarrja` | pjesëmarrja në përqindje, me pikë: `45.7` |
| `njesi` | sa kryetarë u zgjodhën: rreth 373 para 2015, 61 pas |
| `shenim` | një ose dy fjali për atë që ndodhi |
| `shenim_burimesh` | ku burimet nuk pajtohen me njëri-tjetrin (bosh ndryshe) |
| `burimet` | `emri \| lidhja`, disa të ndara me `;` |

## kryetaret.csv: një rresht për çdo kryetar të zgjedhur para 2015

Para 2015 Shqipëria kishte rreth 373 bashki dhe komuna. Sot ato janë njësitë administrative të 61 bashkive, ndaj çdo
rresht lidhet me bashkinë dhe njësinë e sotme. Kryetarët pas 2015 nuk janë këtu: ata janë në tabelën Mandatet.

| Kolona | Çfarë mban |
| --- | --- |
| `viti` | 2000, 2003, 2007 ose 2011 |
| `bashkia` | bashkia e sotme, si në adresën e faqes: `tirane`, `malesi-e-madhe` |
| `njesia` | njësia e sotme, si në adresën e saj: `ura-vajgurore`. Bosh për kryetarin e gjithë qytetit të Tiranës ose Kamzës |
| `qytet` | `po` nëse njësia ishte bashki (qytet), `jo` nëse ishte komunë |
| `kryetari` | emri dhe mbiemri; për 2003 dhe 2007 siç i shkruan KQZ, pa ë dhe ç |
| `partia` | partia ose partitë që e mbështetën, siç i shkruan burimi |
| `krahu` | `ps`, `pd` ose `tjeter`; bosh nëse burimi nuk e jep partinë |
| `burimi_emri`, `burimi` | burimi |
| `shenim` | çfarë u ndryshua dhe pse |

**Krahu.** Një koalicion numërohet për partinë që e udhëhoqi: nëse në `partia` është PS (ose PSSH), `ps`; nëse
është PD, `pd`; ndryshe `tjeter`. LSI kur garon veç është `tjeter`.

Për 2000 u gjetën vetëm kryetarët e disa qyteteve kryesore, pa rezultatet e njësive. Çdo rresht i ri për 2000 (nga KQZ
ose nga arkivi) është i mirëpritur.

## keshillat.csv: një rresht për çdo këshill bashkiak pas 2015

| Kolona | Çfarë mban |
| --- | --- |
| `viti` | 2015, 2019 ose 2023 |
| `bashkia` | bashkia, si më sipër |
| `ps`, `pd`, `te_tjera` | vendet në këshill për çdo krah |
| `gjithsej` | sa anëtarë ka këshilli |
| `ps_perqindja` | vetëm 2019: përqindja e votave të PS për këshillin |
| `burimi_emri`, `burimi` | burimi |
| `kontrolluar_me_kqz` | data kur e krahasuat rreshtin me KQZ, p.sh. `2027-01-15`; bosh nëse jo |
| `shenim` | çfarë u ndryshua dhe pse |

**Krahu.** ASHE numërohet si `ps` dhe APPD si `pd`, por vendet e LSI-së brenda ASHE (2015) shkojnë te `te_tjera`. Në
2023, vendet e Bashkë Fitojmë dhe të PD-së shkojnë të dyja te `pd`. Nëse `ps + pd + te_tjera` del më pak se
`gjithsej`, faqja e tregon diferencën si „pa të dhëna”; më shumë nuk lejohet.

**Për t'u kontrolluar.** Shifrat e 2023 vijnë nga Wikipedia dhe nuk janë krahasuar ende me KQZ: në 16 bashki të veriut
ato u japin „partive të tjera dhe të pavarurve” më shumë vende se PS-së. Nëse keni vendimet e KQZ për shpërndarjen e
mandateve, rregulloni rreshtat dhe plotësoni `kontrolluar_me_kqz`.
