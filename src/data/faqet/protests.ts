/**
 * Revolucioni Flamingo, the 2026 protests Plani27 grew out of: the movement's site, and the coverage of the key days.
 * Shown on /flamingot/#protestat; the photo credits there name where each picture comes from.
 */
export const fr = 'https://www.flamingorevolution.eu';

export interface Protest { date: string; place: string; img: string; alt: string; title: string; body: string; href: string }

const base = import.meta.env.BASE_URL;
export const protests: Protest[] = [
  { date: '16 maj 2026', place: 'Akërni, Vlorë', img: `${base}images/flamingot/akerni.jpg`, alt: 'Protestues duke marshuar pranë gardhit të kantierit në Akërni', title: 'Protesta e parë', body: 'Banorët protestojnë pranë kantierit në zonën e mbrojtur Pishë Poro-Nartë.', href: 'https://citizens.al/2026/05/18/narte-qytetaret-rrezojne-gardhin-dhe-zbulojne-fadromat-ne-zonen-e-mbrojtur/' },
  { date: '30 maj 2026', place: 'Zvërnec', img: `${base}images/flamingot/zverneci.jpg`, alt: 'Zvërneci dhe Laguna e Nartës nga lart', title: 'Shkëndija', body: 'Një protestues tërhiqet zvarrë nga siguria private ndërsa policia nuk ndërhyn. Pamjet e kthejnë konfliktin lokal në valë kombëtare.', href: 'https://citizens.al/2026/05/31/shqiperia-nuk-shitet-dhuna-ne-zvernec-ndez-protesten-ne-tirane/' },
  { date: '4 qershor 2026', place: '8 qytete', img: `${base}images/flamingot/vala-kombetare.jpg`, alt: 'Turmë protestuesish me pankarta para Kryeministrisë në Tiranë', title: 'Vala kombëtare', body: 'Protesta njëkohësisht në tetë qytete të Shqipërisë dhe tubimet e para të diasporës.', href: 'https://citizens.al/2026/06/07/tete-dite-proteste-nga-narta-te-shqiperia-e-re/' },
  { date: '13 qershor 2026', place: 'Tiranë', img: `${base}images/flamingot/100-mije-ne-tirane.jpg`, alt: 'Lumë njerëzish me flamuj shqiptarë në bulevardin e Tiranës', title: '100 mijë në bulevard', body: 'Një nga tubimet më të mëdha që nga rënia e komunizmit.', href: 'https://gazetadita.al/foto-lume-njerezor-ne-bulevard-shqiperia-perjeton-protesten-me-te-madhe-pas-renies-se-komunizmit/' },
  { date: '13 qershor 2026', place: 'Rrjoll', img: `${base}images/flamingot/rrjolli.jpg`, alt: 'Banorë duke shqyer gardhin me tela me gjemba në Rrjoll, me flamurin shqiptar', title: 'Edhe në Veri', body: 'Banorët e Rrjollit protestojnë kundër punimeve për resortin.', href: 'https://citizens.al/2026/06/13/nje-tjeter-gardh-bie-banoret-e-rrjollit-protestojne-kunder-punimeve-per-resortin-turistik/' },
  { date: '5 korrik 2026', place: 'Nikaj-Mërtur', img: `${base}images/flamingot/mertur.jpg`, alt: 'Lumi Mërtur dhe punimet pranë shtratit të tij, pamje nga ajri', title: 'Për lumin', body: 'Banorët organizohen për mbrojtjen e lumit të tyre.', href: 'https://citizens.al/2026/07/06/nikaj-merturi-organizohet-ne-proteste-per-mbrojtjen-e-lumit/' },
];
