/**
 * Plani Flamingo's only backend: a Google Apps Script bound to the data workbook (the Google Sheet imported from
 * .cache/plani-flamingo.xlsx). Its web app URL is PUBLIC_REPORT_ENDPOINT, used by the votes on
 * the policies of each city.
 *
 * The import of the workbooks into the site was removed on 2026-12-29: of all this, the site now uses only the votes.
 *
 *   setup()  run once from the editor: creates the private reports workbook ("Plani Flamingo · Raportimet", in your
 *            Drive, shared with no one) with the Raportimet and Kontributet tabs, and adds to this data workbook the
 *            tabs created after it was imported (DATA_TABS: Vlerësimet). Run it again after a tab or column is added:
 *            it adds what is missing and changes nothing else.
 *   POST     one submission from the forms on /raporto/ (JSON, see README): a resident's report becomes a row
 *            of Raportimet, an expert's contribution a row of Kontributet, "në shqyrtim" until the team reviews it.
 *   POST     { type: 'vote', id: '<city>:<proposal>', vote: 'shume' | 'pak' | 'aspak' }: how well a proposal fits one
 *            city, voted on that city's Programi page; a row of the Votat tab of the reports workbook (created on the
 *            first vote). No names, nothing to review.
 *   POST     { type: 'korrigjim', … } from /raporto/#korrigjo: what is wrong with a policy, a block or a figure on the site; a row of the
 *            Korrigjimet tab of the reports workbook (created on the first one), for the team only: GET never serves it.
 *   GET ?votes=1  { votes: { <city>:<proposal>: { shume, pak, aspak } } }: the totals only, read live by Programi.
 *   GET      { data, reports }: every tab of the data workbook, and the reviewed rows of the reports workbook (a public
 *            statusi, or shqyrtimi "pranuar") without the (privat) columns. Nothing in it is more than the site
 *            publishes, so it needs no key.
 *
 * After changing this file: Deploy → Manage deployments → edit → New version,
 * so the URL stays the same. Columns are found by their header, so they can be moved but not renamed.
 */

// The columns of the workbooks (written by the import script, now removed).
var TABS = {
  "Raportimet": [
    {"h":"id (info)","note":"Vendoset nga formulari. Raportimi publikohet me këtë id (/harta/#r-<id>).","w":10},
    {"h":"marrë (info)","note":"Kur mbërriti, nga formulari.","w":18},
    {"h":"qyteti","w":16},
    {"h":"statusi","list":["në shqyrtim","nuk publikohet","i hapur","në proces","i zgjidhur"],"note":"Bosh ose \"në shqyrtim\": nuk publikohet ende. \"i hapur\", \"në proces\", \"i zgjidhur\": publikohet. \"nuk publikohet\": spam, sulm personal, i paverifikueshëm.","w":14},
    {"h":"data","note":"Kur u dërgua: VVVV-MM-DD.","w":12},
    {"h":"forma (info)","note":"shkurt: formulari i shpejtë (pa kategori: zgjidhi ti). detaje: formulari me detaje.","w":9},
    {"h":"kategoritë","note":"Një ose më shumë, të ndara me presje: sherbim, kopshte, shkolla, shendeti, gjelberim, loje, transport, kulture, uji, permbytjet, mbetjet, rruget, ndricimi, urbanistika, qeverisja, ide, tjeter.","w":22},
    {"h":"njësia","note":"Slug-u i njësisë, si në fletën Njësitë. Bosh: gjithë qyteti ose nuk dihet.","w":16},
    {"h":"vendi","note":"Rruga, lagjja ose fshati, me fjalë.","w":24},
    {"h":"koordinatat","note":"Gjerësia, gjatësia (41.32750, 19.81870), nëse dërguesi e shënoi në hartë.","w":20},
    {"h":"përshkrimi","note":"Teksti siç publikohet: fjalët e dërguesit. Para se ta publikosh, hiq emra, telefona dhe akuza pa bazë ndaj personave.","w":70},
    {"h":"lidhja","note":"Një artikull, foto ose dokument, si lidhje e plotë https://…","w":26},
    {"h":"përgjigjja","note":"Çfarë bëri ekipi ose bashkia: e çuam te plani, u zgjidh më…, bashkia u përgjigj…","w":50},
    {"h":"përditësuar","note":"Kur ndryshoi statusi ose përgjigjja: VVVV-MM-DD.","w":12},
    {"h":"emri (privat)","w":18},
    {"h":"kontakti (privat)","w":22},
    {"h":"ndjekje (privat)","note":"po: dërguesi do të njoftohet kur ndryshon statusi.","w":9},
  ],
  "Kontributet": [
    {"h":"id (info)","note":"Vendoset nga formulari. Raportimi publikohet me këtë id (/harta/#r-<id>).","w":10},
    {"h":"marrë (info)","note":"Kur mbërriti, nga formulari.","w":18},
    {"h":"qyteti","w":16},
    {"h":"shqyrtimi","list":["në shqyrtim","pranuar","aplikuar me dorë","refuzuar"],"note":"Bosh ose \"në shqyrtim\": ende pa kontrolluar. \"pranuar\": aplikohet vetë në fletën e kolonës `fleta` (Shërbimet mbi OpenStreetMap). \"aplikuar me dorë\": e kalove vetë te fleta e të dhënave, skripti e lë. \"refuzuar\": nuk aplikohet.","w":16},
    {"h":"forma (info)","note":"Çfarë zgjodhi eksperti: shkurt, sherbim, skandal, ngjarje, mandat, premtim, problem, korrigjim.","w":10},
    {"h":"fleta","list":["Shërbimet","Skandalet","Ngjarjet","Premtimet","Problemet","Mandatet"],"note":"Ku shkon kur pranohet: Shërbimet, Skandalet, Ngjarjet, Premtimet, Problemet. Bosh (kontribut i shkurtër, korrigjim) ose Mandatet: kaloje me dorë.","w":12},
    {"h":"osm","note":"Shërbimet: id-ja në OpenStreetMap. Bosh: një shërbim që mungon (duhen shtylla dhe koordinatat).","w":18},
    {"h":"shtylla","list":["kopshte","shkolla","shendeti","gjelberim","loje","transport","kulture"],"w":12},
    {"h":"emri","w":26},
    {"h":"koordinatat","w":20},
    {"h":"gjendja","list":["funksionon","nuk funksionon","nuk ekziston"],"w":15},
    {"h":"cilësia","list":["e mirë","mesatare","e dobët"],"w":11},
    {"h":"shënimi","note":"Shërbimet: çfarë pa eksperti. Shfaqet në hartë.","w":40},
    {"h":"kontrolluar","w":12},
    {"h":"metoda (info)","note":"vizite, dokument, media, profesionale.","w":12},
    {"h":"titulli","w":32},
    {"h":"data","w":12},
    {"h":"përmbledhja","note":"Skandalet, Ngjarjet, Premtimet: përmbledhja. Problemet: përshkrimi.","w":60},
    {"h":"njësia","note":"Problemet: slug-et e njësive, të ndara me presje.","w":16},
    {"h":"faza","list":["raportim","hetim","akuzë","gjykim","vendim","mbyllur"],"note":"Skandalet: plotësoje ti para se ta pranosh.","w":11},
    {"h":"lloji","list":["zgjedhje","dorëheqje","shkarkim","gjykatë","tjetër"],"note":"Ngjarjet: plotësoje ti para se ta pranosh.","w":12},
    {"h":"personat","note":"Skandalet, Ngjarjet: id-të nga Kandidatët, nëse ka.","w":16},
    {"h":"kandidati","note":"Premtimet: id-ja nga Kandidatët. Nëse mungon, shtoje te Kandidatët dhe shkruaje këtu.","w":14},
    {"h":"kandidati_emri (info)","note":"Emri i shkruar nga eksperti kur personi nuk ishte te Kandidatët.","w":18},
    {"h":"dhënë","w":16},
    {"h":"rezultati","list":["mbajtur","pjesërisht","pa mbajtur","në proces"],"w":12},
    {"h":"burimi","note":"Lidhja e plotë https://… (bëhet url 1), ose emri i burimit.","w":30},
    {"h":"kontribuuesi (privat)","w":18},
    {"h":"email (privat)","w":22},
    {"h":"roli (privat)","w":22},
    {"h":"fusha (privat)","w":12},
    {"h":"shënimi i ekipit (privat)","note":"Për ekipin: çfarë u kontrollua, me kë u fol.","w":30},
  ],
};
var DATA_TABS = {
  "Vlerësimet": [
    {"h":"qyteti","list":["belsh","berat","bulqize","cerrik","delvine","devoll","diber","dimal","divjake","dropull","durres","elbasan","fier","finiq","fushe-arrez","gjirokaster","gramsh","has","himare","kamez","kavaje","kelcyre","klos","kolonje","konispol","korce","kruje","kucove","kukes","kurbin","lezhe","libohove","librazhd","lushnje","malesi-e-madhe","maliq","mallakaster","mat","memaliaj","mirdite","patos","peqin","permet","pogradec","polican","prrenjas","puke","pustec","roskovec","rrogozhine","sarande","selenice","shijak","shkoder","skrapar","tepelene","tirane","tropoje","vau-dejes","vlore","vore"],"w":16},
    {"h":"rekomandimi","list":["kopsht-modular","grupe-parashkollore","transport-shkollor","kapacitet-shkollor","pike-shendetesore","lulishte-xhepi","linja-periferike","orare-te-hapura","qendra-komunitare","rruge-te-sigurta-shkolle","hije-ne-rruge","ndarja-mbetjeve","leje-ndertimi-hapur","buxhet-i-hapur","buxhetim-pjesemarres","regjistri-kontratave","ndjekja-auditimit","afatet-pergjigjes","etika-interesi","vetevleresim-12","aksesueshmeria","prona-publike","punesim-me-konkurs","konsultim-para-vendimit","ndricimi-rrugeve","uji-24-ore","tregje-fermeret","prokurim-lote","taksa-biznese-reja","zyra-kthimit","leje-nje-sportel","punetori-prona-publike","agroturizem","praktika-me-page"],"note":"Id-ja e rekomandimit nga katalogu (lista në Udhëzime dhe në faqen Metodologjia → Katalogu).","w":22},
    {"h":"statusi","list":["draft","final"],"note":"draft: në shqyrtim nga ekipi, nuk llogaritet. final: hyn në pikët e faqes.","w":9},
    {"h":"vlerësuesi","note":"Kod ose rol (arsim-01, urbanist, mjek-familjeje): JO emër. Kjo fletë lexohet publikisht. Emrat mbahen te ekipi.","w":16},
    {"h":"nevoja","list":["1","2","3","4","5"],"note":"Sa ka nevojë bashkia për këtë: 1 aspak, 2 pak, 3 mesatarisht, 4 shumë, 5 urgjent.","w":9},
    {"h":"realizueshmëria","list":["1","2","3","4","5"],"note":"Sa realiste është brenda mandatit 2027–2031 (kompetenca, kostoja, toka, stafi): 1 aspak, 5 plotësisht.","w":14},
    {"h":"verifikimi","list":["e konfirmuar","nuk konfirmohet"],"note":"Vetëm kur u kontrollua në terren nëse shërbimi mungon vërtet. \"e konfirmuar\": mungon. \"nuk konfirmohet\": ekziston, mungesa ishte e hartës. Bosh: pa kontroll.","w":15},
    {"h":"shënimi","note":"Pse: çfarë u pa, u mat ose u lexua. Shfaqet në faqe.","w":60},
    {"h":"data","note":"Kur u vlerësua: VVVV-MM-DD.","w":12},
    {"h":"burimi 1","note":"Emri i burimit: gazeta, SPAK, KLSH, KQZ…","w":22},
    {"h":"url 1","note":"Lidhja e plotë si tekst, që nis me https://","w":30},
  ],
};
// END GENERATED

var PUBLISHED = ['i hapur', 'në proces', 'i zgjidhur'];
var ACCEPTED = 'pranuar';
/** Tabs of the data workbook that are not data. */
var NOT_DATA = ['Udhëzime', 'Listat'];
/** Longest text kept from one field: enough for any report, not for a dump. */
var MAX = 5000;

function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('REPORTS_ID');
  var book;
  try { book = id && SpreadsheetApp.openById(id); } catch (e) { book = null; }
  if (!book) {
    book = SpreadsheetApp.create('Plani Flamingo · Raportimet');
    props.setProperty('REPORTS_ID', book.getId());
  }
  ensureTabs(book, TABS);
  ensureTabs(SpreadsheetApp.getActiveSpreadsheet(), DATA_TABS);
  var first = book.getSheetByName('Sheet1') || book.getSheetByName('Fleta1');
  if (first && book.getSheets().length > 1) book.deleteSheet(first);
  Logger.log('Reports workbook: ' + book.getUrl());
}

/** Creates the tabs of `tabs` that `book` lacks, and the columns a tab lacks, at its end; changes nothing else. */
function ensureTabs(book, tabs) {
  Object.keys(tabs).forEach(function (name) {
    var cols = tabs[name];
    var sheet = book.getSheetByName(name) || book.insertSheet(name);
    var have = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(key) : [];
    cols.forEach(function (c) {
      if (have.indexOf(key(c.h)) >= 0) return;
      var col = have.length + 1;
      if (col > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), col - sheet.getMaxColumns());
      have.push(key(c.h));
      var head = sheet.getRange(1, col).setValue(c.h).setFontWeight('bold')
        .setBackground(/\(privat\)$/.test(c.h) ? '#ffd9d9' : /\(info\)$/.test(c.h) ? '#f1f1f4' : '#ffd6ec');
      if (c.note) head.setNote(c.note);
      sheet.setColumnWidth(col, Math.round(c.w * 7));
      var body = sheet.getRange(2, col, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
      if (c.list) body.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(c.list, true).setAllowInvalid(true).build());
    });
    sheet.setFrozenRows(1);
  });
}

function reportsBook() {
  var id = PropertiesService.getScriptProperties().getProperty('REPORTS_ID');
  if (!id) throw new Error('Run setup() first.');
  return SpreadsheetApp.openById(id);
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.type === 'vote') return vote(body);
    if (body.type === 'korrigjim') return review(body);
    var city = String(body.city || '');
    if (!/^[a-z0-9-]{2,40}$/.test(city)) return reply({ ok: false, error: 'city' });
    var id = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    var received = Utilities.formatDate(new Date(), 'Europe/Tirane', "yyyy-MM-dd'T'HH:mm");
    var row;
    if (body.type === 'banor') {
      var text = clean(body.text);
      if (text.length < 10) return reply({ ok: false, error: 'text' });
      row = {
        tab: 'Raportimet', id: id, marrë: received, qyteti: city, statusi: 'në shqyrtim', data: received.slice(0, 10),
        forma: body.simple ? 'shkurt' : 'detaje', kategoritë: list(body.categories).join(', '), njësia: clean(body.unit),
        vendi: clean(body.place), koordinatat: coords(body.location), përshkrimi: text, lidhja: clean(body.link),
        emri: clean(body.name), kontakti: clean(body.contact), ndjekje: body.followUp ? 'po' : '',
      };
    } else if (body.type === 'ekspert') {
      var c = body.contribution || {}, who = body.contributor || {};
      row = {
        tab: 'Kontributet', id: id, marrë: received, qyteti: city, shqyrtimi: 'në shqyrtim',
        forma: body.kind === 'info' ? clean(c.lloji) || 'korrigjim' : clean(body.kind), fleta: clean(c.tab),
        osm: clean(c.osm), shtylla: clean(c.shtylla), emri: clean(c.emri), koordinatat: clean(c.koordinatat),
        gjendja: clean(c.gjendja), cilësia: clean(c['cilësia']), shënimi: clean(c['shënimi']), kontrolluar: clean(c.kontrolluar),
        metoda: clean(c.metoda), titulli: clean(c.titulli), data: clean(c.data), përmbledhja: clean(c['përmbledhja']),
        njësia: clean(c['njësia']), kandidati: clean(c.kandidati), kandidati_emri: clean(c.kandidati_emri),
        dhënë: clean(c['dhënë']), rezultati: clean(c.rezultati), burimi: clean(c.burimi),
        kontribuuesi: clean(who.name), email: clean(who.email), roli: clean(who.role), fusha: clean(who.field),
      };
    } else {
      return reply({ ok: false, error: 'type' });
    }
    append(row);
    return reply({ ok: true, id: id });
  } catch (err) {
    return reply({ ok: false, error: 'server' });
  }
}

function doGet(e) {
  if (e && e.parameter && e.parameter.votes) return reply({ votes: tally() });
  var data = {};
  SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (sheet) {
    if (NOT_DATA.indexOf(sheet.getName()) < 0) data[sheet.getName()] = sheet.getDataRange().getDisplayValues();
  });
  var book = reportsBook(), reports = {};
  [['Raportimet', 'statusi', function (v) { return PUBLISHED.indexOf(v) >= 0; }],
   ['Kontributet', 'shqyrtimi', function (v) { return v === ACCEPTED; }]].forEach(function (t) {
    var sheet = book.getSheetByName(t[0]);
    if (!sheet) return;
    var values = sheet.getDataRange().getDisplayValues();
    var head = values[0] || [];
    var keep = head.map(function (h, i) { return /\(privat\)\s*$/.test(h) ? -1 : i; }).filter(function (i) { return i >= 0; });
    var at = head.map(key).indexOf(key(t[1]));
    var rows = values.slice(1).filter(function (r) { return at >= 0 && t[2](String(r[at]).trim().toLowerCase()); });
    reports[t[0]] = [head].concat(rows).map(function (r) { return keep.map(function (i) { return unsafe(r[i]); }); });
  });
  return ContentService.createTextOutput(JSON.stringify({ data: data, reports: reports })).setMimeType(ContentService.MimeType.JSON);
}

/** Writes one row under the matching headers; a header the row has no value for stays empty. */
function append(row) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var book = reportsBook();
    if (REVIEW_TABS[row.tab] && !book.getSheetByName(row.tab)) ensureTabs(book, REVIEW_TABS);
    var sheet = book.getSheetByName(row.tab);
    if (!sheet) throw new Error('No ' + row.tab + ' tab: run setup().');
    var head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var byKey = {};
    Object.keys(row).forEach(function (k) { byKey[key(k)] = row[k]; });
    var cells = head.map(function (h) { var v = byKey[key(h)]; return v == null ? '' : safe(v); });
    // Plain text, so Sheets keeps dates, coordinates and ids as written.
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, cells.length).setNumberFormat('@').setValues([cells]);
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------------- corrections

/** Tabs created on their first row and read by the team only (doGet does not serve them): what is wrong on the site, from /raporto/#korrigjo. */
var REVIEW_TABS = {
  "Korrigjimet": [
    {"h":"id (info)","w":10},
    {"h":"marrë (info)","w":18},
    {"h":"statusi","list":["në shqyrtim","rregulluar","nuk pranohet"],"note":"Për ekipin. Asgjë nga kjo fletë nuk publikohet.","w":13},
    {"h":"lloji (info)","note":"nuk është e saktë, nuk është përfaqësuese, duhet rregulluar, mendim.","w":18},
    {"h":"për (info)","note":"politikë, grup politikash, çështje, shërbim, informacion, faqe, tjetër.","w":16},
    {"h":"faqja (info)","note":"Adresa brenda faqes, me pjesën pas #, ose lidhja siç e ngjiti dërguesi.","w":30},
    {"h":"titulli (info)","note":"Politika, grupi ose pjesa, siç quhej në faqe.","w":40},
    {"h":"teksti","w":70},
    {"h":"burimi","w":30},
    {"h":"kontakti (privat)","w":22},
    {"h":"shënimi i ekipit (privat)","w":30},
  ],
};
var REVIEW_KINDS = { pasakte: 'nuk është e saktë', perfaqesim: 'nuk është përfaqësuese', rregullim: 'duhet rregulluar', mendim: 'mendim' };
var REVIEW_ABOUT = { politike: 'politikë', bllok: 'grup politikash', rast: 'çështje', sherbim: 'shërbim', info: 'informacion', faqe: 'faqe', tjeter: 'tjetër' };
function review(body) {
  var text = clean(body.text), page = clean(body.page).slice(0, 500), part = clean(body.part).slice(0, 120);
  if (text.length < 10) return reply({ ok: false, error: 'text' });
  if (!REVIEW_KINDS.hasOwnProperty(body.kind)) return reply({ ok: false, error: 'kind' });
  if (!REVIEW_ABOUT.hasOwnProperty(body.about)) return reply({ ok: false, error: 'about' });
  var id = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  append({
    tab: 'Korrigjimet', id: id, marrë: Utilities.formatDate(new Date(), 'Europe/Tirane', "yyyy-MM-dd'T'HH:mm"), statusi: 'në shqyrtim',
    lloji: REVIEW_KINDS[body.kind], për: REVIEW_ABOUT[body.about], faqja: page + (part ? '#' + part : ''),
    titulli: clean(body.title).slice(0, 200), teksti: text, burimi: clean(body.source), kontakti: clean(body.contact),
  });
  return reply({ ok: true, id: id });
}

// ---------------------------------------------------------------------------------------------------- votes

/** How well a proposal fits a city, voted on /<city>/: one row per vote, totals served by GET ?votes=1. */
var VOTES = 'Votat';
function votesSheet() {
  var book = reportsBook();
  var sheet = book.getSheetByName(VOTES);
  if (!sheet) {
    sheet = book.insertSheet(VOTES);
    sheet.getRange(1, 1, 1, 3).setValues([['marrë', 'propozimi', 'vota']]).setFontWeight('bold').setBackground('#ffd6ec');
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** FIT: the answers to "how well does it fit this city?", as sent and as written in the sheet. */
var FIT = { shume: 'shumë', pak: 'pak', aspak: 'aspak' };
/** The id is the city and the proposal: a catalogue id (durres:kopsht-modular) or a local point (durres:porti). */
function vote(body) {
  var id = String(body.id || '');
  if (!/^[a-z0-9-]{2,40}:[a-z0-9-]{2,40}$/.test(id)) return reply({ ok: false, error: 'id' });
  var v = FIT.hasOwnProperty(body.vote) ? FIT[body.vote] : '';
  if (!v) return reply({ ok: false, error: 'vote' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var received = Utilities.formatDate(new Date(), 'Europe/Tirane', "yyyy-MM-dd'T'HH:mm");
    votesSheet().appendRow([received, id, v]);
  } finally {
    lock.releaseLock();
  }
  return reply({ ok: true });
}
function tally() {
  var out = {};
  var sheet;
  try { sheet = reportsBook().getSheetByName(VOTES); } catch (err) { return out; }
  if (!sheet) return out;
  sheet.getDataRange().getDisplayValues().slice(1).forEach(function (r) {
    var id = String(r[1]).trim(), v = String(r[2]).trim();
    if (!id || id.indexOf(':') < 0) return; // rows from the old national pro/kundër vote are ignored
    var t = out[id] || (out[id] = { shume: 0, pak: 0, aspak: 0 });
    Object.keys(FIT).forEach(function (k) { if (v === FIT[k]) t[k]++; });
  });
  return out;
}

/** A header as scripts/editorial.ts compares them: lower case, no accents, no (info)/(privat). */
function key(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\((info|privat)\)/, '').replace(/\s+/g, ' ').trim();
}
function clean(v) { return v == null ? '' : String(v).replace(/\r/g, '').trim().slice(0, MAX); }
function list(v) { return Array.isArray(v) ? v.map(clean).filter(function (x) { return /^[a-z0-9-]{1,30}$/.test(x); }) : []; }
function coords(loc) {
  if (!loc || !isFinite(loc.lat) || !isFinite(loc.lon)) return '';
  return Number(loc.lat).toFixed(5) + ', ' + Number(loc.lon).toFixed(5);
}
/** Text that Sheets would read as a formula (=, +, -, @) is kept as text. */
function safe(v) { var s = String(v); return /^[=+\-@]/.test(s) ? "'" + s : s; }
/** The apostrophe of safe(), if the sheet kept it as text. */
function unsafe(v) { return String(v).replace(/^'(?=[=+\-@])/, ''); }
/** Apps Script always answers 200: the form reads `ok`. */
function reply(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
