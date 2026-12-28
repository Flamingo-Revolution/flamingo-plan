/** The pages of the campaign guide (Fushata → Udhëzuesi), in reading order: one short page each under /fushata/plani/. */
export const guidePages = [
  { id: 'kandidati', label: 'Kandidati', title: ['Nga vendimi', 'te fleta e votimit'], text: 'Hapat e atij që kandidon, me radhë dhe me datë.' },
  { id: 'afatet', label: 'Afatet', title: ['Datat që', 'nuk duhen humbur'], text: 'Afatet ligjore, me ditët që mbeten.' },
  { id: 'fushatuesi', label: 'Fushatuesi', title: ['Nga dera', 'te dita e votimit'], text: 'Për vullnetarin që flet me fqinjët. Mjafton një orë në javë.' },
  { id: 'rregullat', label: 'Rregullat', title: ['Çfarë vlen', 'për të gjithë'], text: 'Materialet, paraja dhe të dhënat e banorëve.' },
  { id: 'pyetjet', label: 'Pyetjet e vështira', title: ['Përgjigje', 'të shkurtra'], text: 'Çfarë thua kur të pyesin për paratë, partinë ose një vend pune.' },
  { id: 'gatishmeria', label: 'Çfarë është gati', title: ['Përgatitjet,', 'faza pas faze'], text: 'Çfarë ka fushata dhe çfarë i mungon ende.' },
] as const;
export type GuideId = (typeof guidePages)[number]['id'];
export const guideHref = (id?: GuideId) => `${import.meta.env.BASE_URL}fushata/plani/${id ? `${id}/` : ''}`;
