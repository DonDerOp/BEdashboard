// 7.6: kwartier met ingeplande dynamische inkoop en aFRR-afname. De afname tot het plan telt tegen de dynamische
// prijs, de rest tegen de aFRR-prijs. Synthetische gegevens; getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = __dirname + '/../', bron = fs.readFileSync(root + 'Balansenergie-All-in.user.js', 'utf8');
const cache = fs.readFileSync(root + 'src/current-tariff-cache.js', 'utf8');
assert(bron.includes(cache), 'src/current-tariff-cache.js staat letterlijk in het userscript');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const KW = 900000, start = Date.parse('2026-12-08T02:15:00Z'), eind = start + KW;
let nu = eind + 3600000;
class Klok extends Date { constructor(...a) { super(...(a.length ? a : [nu])); } static now() { return nu; } }
function opzet(allin) {
  const opslag = new Map();
  const c = { Date: Klok, window: { addEventListener() {} }, setTimeout() {}, clearTimeout() {},
    localStorage: { get length() { return opslag.size; }, key: i => [...opslag.keys()][i], getItem: k => opslag.get(k) || null,
      setItem: (k, v) => opslag.set(k, v), removeItem: k => opslag.delete(k) },
    KLANT: 'test', beLokalePrijsHistorie: {}, actueelAan: !!allin, BTW: 1.21, EB: 0.11085, OPSLAG: 0.02,
    actueelRijen: [], actueelDagPunten: [], beLivePrijsRows: null, actueelDagEnergie: null };
  vm.createContext(c);
  vm.runInContext(cache, c);
  // 7.9: jaarregels voor actueelAllin (beJaarRegels, beAllin).
  vm.runInContext('var EB_JAAR = {"2025": 0.10154, "2026": 0.09161, "2027": 0.08802}, EB_BASIS = 0.09161;', c);
  vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
  vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  // 7.9: correctie van de dubbele energiebelasting'), c);
  vm.runInContext(tussen('  function beVoegPrijzenSamen(', '  async function beVerwerkBron('), c);
  vm.runInContext(tussen('  function actueelEuro(', '  var ACTUEEL_BRIDGE_CODE ='), c);
  vm.runInContext(tussen('  function actueelProjectieBereken(', '\n  // 7.6: dezelfde dag zonder accu'), c);
  vm.runInContext(tussen('  function beOverbrugPrijzen(', '  function beOntvangLivePrijzen('), c);
  vm.runInContext(tussen('  function tariefKwartieren() {', '  function tariefZetNoot() {'), c);
  vm.runInContext(tussen('  function actueelMaakPrijsLabel(', '  function actueelWerkSchemaBij() {'), c);
  vm.runInContext(tussen('  function actueelResultaatHtml(', '  // Native details ondersteunt tikken'), c);
  return c;
}
// Een antwoord van current-prices voor één kwartier, in de vorm die op 8-12-2026 is waargenomen.
function antwoord({ plan = 12000, gemengd = true, waarden = {}, plannen } = {}) {
  return { prices: [{ start, end: eind, provisional: true, values: Object.assign(
      gemengd ? { day_ahead_import: 0.16, afrr_import: 0.10, day_ahead_afrr_import: 0.13, onbalans_export: 0.05 } : { day_ahead_import: 0.16, onbalans_export: 0.05 }, waarden) }],
    dayAheadPlans: plannen || (plan === null ? [] : [{ start, end: eind, direction: 'import', quantityW: plan }]), dayAheadUnavailableWindows: [],
    afrrEventIsps: gemengd ? [start] : [], afrrDiscovery: [{ start, directions: gemengd ? ['import'] : [] }] };
}
let c = opzet(false);
const rijen = (p, oud = []) => c.beVoegPrijzenSamen(oud, p.prices, p.afrrEventIsps, p.afrrDiscovery, p);
const prijsrij = p => c.actueelPrijsRij(rijen(p)[0]);
// Constante afname van w watt over het hele kwartier (of tot een eerder moment).
const punten = (w, tot = eind, vanaf = start) => { const uit = []; for (let t = vanaf; t <= tot; t += 60000) uit.push({ x: t, y: w }); return uit; };
const reken = (p, w, tot = eind) => c.actueelProjectieBereken(punten(w, tot), rijen(p).map(c.actueelPrijsRij), start, eind, nu);
const bijna = (a, b, m) => assert(Math.abs(a - b) < 1e-9, (m || '') + ' ' + a + ' ≠ ' + b);

// 1. Het plan reist mee met het kwartier.
let r = rijen(antwoord())[0];
assert.equal(r.dayAheadW, 12000);
assert.equal(rijen(antwoord({ plan: -12000 }))[0].dayAheadW, 12000, 'het teken van het plan doet er niet toe');
assert.equal('dayAheadW' in rijen(antwoord({ plan: null, gemengd: false }))[0], false, 'geen plan, geen vermogen');
assert.equal('dayAheadW' in rijen(antwoord({ plannen: [{ start, end: eind, direction: 'export', quantityW: 5000 }] }))[0], false, 'een exportplan geeft geen importvermogen');
assert.equal('dayAheadW' in rijen(antwoord({ plannen: [{ start, end: eind, direction: 'import' }] }))[0], false, 'plan zonder vermogen');
// Een later antwoord zonder dit plan (buiten het venster) behoudt het vermogen; een nieuw vermogen vervangt het.
let later = c.beVoegPrijzenSamen(rijen(antwoord()), [], undefined, undefined, undefined);
assert.equal(later[0].dayAheadW, 12000, 'archief behoudt het plan');
later = c.beVoegPrijzenSamen(rijen(antwoord()), [], [], [], { prices: [], dayAheadPlans: [{ start, end: eind, direction: 'import', quantityW: 9000 }] });
assert.equal(later[0].dayAheadW, 9000, 'een herzien plan vervangt het vermogen');
later = c.beVoegPrijzenSamen(rijen(antwoord()), [], [], [], { prices: [], dayAheadPlans: [], dayAheadUnavailableWindows: [[start, eind]] });
assert.equal(later[0].dayAheadState, 'unavailable'); assert.equal('dayAheadW' in later[0], false, 'onbekende planning wist het vermogen');
// applyPlanning zelf: een herzien vermogen geeft een nieuwe rij, een ongewijzigd plan dezelfde rij terug.
const api = c.window.BECurrentTariffCache, basis = rijen(antwoord());
assert.equal(api.applyPlanning(basis, { dayAheadPlans: [{ start, end: eind, direction: 'import', quantityW: 9000 }] })[0].dayAheadW, 9000);
const zelfde = api.preparePrices(basis);
assert.equal(api.applyPlanning(zelfde, { dayAheadPlans: [{ start, end: eind, direction: 'import', quantityW: 12000 }] })[0].dayAheadW, 12000);
// Een plan zonder prijsrij krijgt een plaatshouder met het vermogen; een eerdere rij neemt het over.
const zonderRij = antwoord(); zonderRij.prices = [];
assert.equal(rijen(zonderRij)[0].dayAheadW, 12000);
assert.equal(c.beVoegPrijzenSamen(rijen(antwoord({ plan: null, gemengd: false })), zonderRij.prices, zonderRij.afrrEventIsps, zonderRij.afrrDiscovery, zonderRij)[0].dayAheadW, 12000);

// 2. De prijsrij: gesplitst als plan, dynamische prijs en aFRR-afname er zijn.
let q = prijsrij(antwoord());
assert(q.gemengdImport); assert.deepEqual(JSON.parse(JSON.stringify(q.splitImport)), { soort: 'afrr', planW: 12000, dyn: 0.16, boven: 0.10 });
assert.equal(q.ki, 0.16, 'de losse prijs van een gesplitst kwartier is de dynamische');
assert.equal(q.marktImport, 'Dynamisch + aFRR');
q = prijsrij(antwoord({ plannen: [{ start, end: eind, direction: 'import' }] }));
assert.equal(q.splitImport, null); assert.equal(q.ki, 0.13, 'zonder vermogen blijft de mixprijs van Balans gelden');
// Gepland zonder aFRR: ook gesplitst, met de onbalansprijs boven het plan (null zolang die niet bekend is).
q = prijsrij(antwoord({ gemengd: false }));
assert.deepEqual(JSON.parse(JSON.stringify(q.splitImport)), { soort: 'onbalans', planW: 12000, dyn: 0.16, boven: null }); assert.equal(q.ki, 0.16); assert.equal(q.gemengdImport, false);
q = prijsrij(antwoord({ gemengd: false, waarden: { onbalans_import: 0.07 } }));
assert.deepEqual(JSON.parse(JSON.stringify(q.splitImport)), { soort: 'onbalans', planW: 12000, dyn: 0.16, boven: 0.07 }); assert.equal(q.ki, 0.16);
assert.equal(prijsrij(antwoord({ gemengd: false, plannen: [{ start, end: eind, direction: 'import' }] })).splitImport, null, 'zonder vermogen geen splitsing');
q = prijsrij(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } }));
assert.deepEqual(JSON.parse(JSON.stringify(q.splitImport)), { soort: 'afrr', planW: 12000, dyn: 0.16, boven: null }); assert.equal(q.ki, 0.16);
q = prijsrij(antwoord({ waarden: { day_ahead_import: null } }));
assert.equal(q.splitImport, null, 'zonder dynamische prijs geen splitsing'); assert.equal(q.ki, 0.13);
// aFRR-invoeding in een gepland kwartier is geen gemengde afname.
const alleenExport = antwoord(); alleenExport.afrrDiscovery = [{ start, directions: ['export'] }];
q = prijsrij(alleenExport); assert.equal(q.splitImport.soort, 'onbalans', 'voor de afname een gepland kwartier zonder aFRR'); assert.equal(q.ki, 0.16);

// 3. De berekening. Plan 12 kW = 3 kWh per kwartier.
r = reken(antwoord(), 14000);                                   // 3,5 kWh: 3 gepland, 0,5 boven het plan
bijna(r.importKwh, 3.5); bijna(r.geprijsdeImportKwh, 3.5); assert.equal(r.prijsOnvolledig, false);
bijna(r.gemengd.dynKwh, 3); bijna(r.gemengd.afrr.kwh, 0.5);
bijna(r.gemengd.dynEur, 3 * 0.16); bijna(r.gemengd.afrr.eur, 0.5 * 0.10);
bijna(r.bedrag, -(3 * 0.16 + 0.5 * 0.10)); bijna(r.resultaatImportEur, 0.53);
bijna(r.inkoopEur, 3 * (0.16 * 1.21 + 0.02) + 0.5 * (0.10 * 1.21 + 0.02), 'inkoop incl. btw en opslag');
assert.equal(r.gemengd.kwartieren, 1); assert.equal(r.gemengd.boven, 1); assert.equal(r.gemengd.afrr.onbekendKwh, 0);
let k = r.gemengd.perKwartier[start];
bijna(k.planKwh, 3); bijna(k.kwh, 3.5); bijna(k.kaal, 0.53 / 3.5, 'gewogen prijs');
bijna(r.ouder, r.bedrag, 'het kwartier is ouder dan twintig minuten'); assert.equal(r.huidig, 0); assert.equal(r.recent, 0);
r = reken(antwoord(), 12000);                                   // precies het plan
bijna(r.gemengd.dynKwh, 3); assert.equal(r.gemengd.afrr.kwh, 0); assert.equal(r.gemengd.boven, 0); bijna(r.bedrag, -0.48);
r = reken(antwoord(), 8000);                                    // onder het plan: alles dynamisch
bijna(r.gemengd.dynKwh, 2); assert.equal(r.gemengd.afrr.kwh, 0); bijna(r.bedrag, -0.32); bijna(r.gemengd.perKwartier[start].kaal, 0.16);
r = reken(antwoord({ waarden: { afrr_import: -0.05, day_ahead_afrr_import: 0.055 } }), 14000);   // negatieve aFRR-prijs
bijna(r.bedrag, -(3 * 0.16 - 0.5 * 0.05)); bijna(r.gemengd.afrr.eur, -0.025);
r = reken(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } }), 14000);     // aFRR-prijs volgt nog
bijna(r.bedrag, -3.5 * 0.16); bijna(r.gemengd.afrr.onbekendKwh, 0.5); assert.equal(r.gemengd.perKwartier[start].boven, null);
assert.equal(r.prijsOnvolledig, false);
// Zonder vermogen: de oude regel, alle afname tegen de mixprijs van Balans.
r = reken(antwoord({ plannen: [{ start, end: eind, direction: 'import' }] }), 14000);
assert.equal(r.gemengd, undefined); bijna(r.bedrag, -3.5 * 0.13);
// Alleen gepland (geen aFRR): tot het plan dynamisch, erboven tegen de onbalansprijs. Telt niet mee in de telling
// van kwartieren met aFRR.
r = reken(antwoord({ gemengd: false, waarden: { onbalans_import: 0.07 } }), 14000);
bijna(r.gemengd.dynKwh, 3); bijna(r.gemengd.onbalans.kwh, 0.5); bijna(r.gemengd.onbalans.eur, 0.5 * 0.07); bijna(r.bedrag, -(3 * 0.16 + 0.5 * 0.07));
assert.equal(r.gemengd.afrr.kwh, 0); assert.equal(r.gemengd.kwartieren, 0); assert.equal(r.gemengd.perKwartier[start].soort, 'onbalans'); bijna(r.gemengd.perKwartier[start].kaal, (3 * 0.16 + 0.5 * 0.07) / 3.5);
// Onbalansprijs nog niet bekend: voorlopig tegen de dynamische prijs, en gemeld.
r = reken(antwoord({ gemengd: false }), 14000);
bijna(r.bedrag, -3.5 * 0.16); bijna(r.gemengd.onbalans.onbekendKwh, 0.5); assert.equal(r.gemengd.perKwartier[start].boven, null);
// Binnen het plan, en net erboven (meetruis): alles dynamisch.
for (const w of [8000, 12040]) { r = reken(antwoord({ gemengd: false, waarden: { onbalans_import: 0.07 } }), w); assert.equal(r.gemengd.onbalans.kwh, 0); bijna(r.bedrag, -w / 4000 * 0.16); }
// Zonder vermogen in het plan: de oude regel, alles tegen de dynamische prijs.
r = reken(antwoord({ gemengd: false, waarden: { onbalans_import: 0.07 }, plannen: [{ start, end: eind, direction: 'import' }] }), 14000);
assert.equal(r.gemengd, undefined); bijna(r.bedrag, -3.5 * 0.16);
// Deels gemeten kwartier (eerste 5 minuten, en verder niets): het plan telt naar rato van de gemeten tijd.
nu = start + 300000;
r = reken(antwoord(), 14000, start + 300000);
bijna(r.gemengd.perKwartier[start].planKwh, 1); bijna(r.gemengd.dynKwh, 1); bijna(r.gemengd.afrr.kwh, 14 / 12 - 1);
bijna(r.huidig, r.bedrag, 'lopend kwartier'); assert.equal(r.ouder, 0);
nu = eind + 3600000;
// Gat in de meting (> 5 minuten): alleen de gemeten tijd telt voor het plan.
let metGat = punten(14000, start + 300000).concat(punten(14000, eind, start + 720000));
r = c.actueelProjectieBereken(metGat, rijen(antwoord()).map(c.actueelPrijsRij), start, eind, nu);
bijna(r.gemengd.perKwartier[start].planKwh, 12 * (300000 + 180000) / 3600000);
bijna(r.gemengd.dynKwh + r.gemengd.afrr.kwh, r.geprijsdeImportKwh);
// Teken wisselt binnen het kwartier: invoeding telt tegen de invoedprijs en niet mee in de afname, wel in de tijd.
let wissel = [{ x: start, y: 16000 }, { x: start + 300000, y: 16000 }, { x: start + 300000 + 1, y: -4000 }, { x: start + 600000, y: -4000 }, { x: start + 600000 + 1, y: 16000 }, { x: eind, y: 16000 }];
r = c.actueelProjectieBereken(wissel, rijen(antwoord()).map(c.actueelPrijsRij), start, eind, nu);
assert(r.exportKwh > 0.3 && r.geprijsdeExportKwh > 0.3);
k = r.gemengd.perKwartier[start];
bijna(k.planKwh, 3, 'de tijd met invoeding telt mee voor het plan'); bijna(k.kwh, r.geprijsdeImportKwh);
bijna(r.bedrag, -(k.dynKwh * 0.16 + k.bovenKwh * 0.10) + r.geprijsdeExportKwh * 0.05);// Invoedprijs onbekend: afname blijft geprijsd en gesplitst.
r = c.actueelProjectieBereken(wissel, rijen(antwoord({ waarden: { onbalans_export: null } })).map(c.actueelPrijsRij), start, eind, nu);
assert.equal(r.geprijsdeExportKwh, 0); assert(r.prijsOnvolledig); bijna(r.gemengd.perKwartier[start].planKwh, 3);
// Twee kwartieren, één gemengd en één gewoon gepland: totalen tellen op en de som klopt met de delen.
const tweede = { start: eind, end: eind + KW, provisional: true, values: { day_ahead_import: 0.20, onbalans_export: 0.05 } };
const twee = antwoord(); twee.prices.push(tweede); twee.dayAheadPlans.push({ start: eind, end: eind + KW, direction: 'import', quantityW: 12000 });
nu = eind + KW + 3600000;
r = c.actueelProjectieBereken(punten(14000, eind + KW), rijen(twee).map(c.actueelPrijsRij), start, eind + KW, nu);
bijna(r.bedrag, -(0.53 + 3.5 * 0.20)); assert.equal(r.gemengd.kwartieren, 1); bijna(r.importKwh, 7);nu = eind + 3600000;
// All-in: dezelfde verdeling, elk deel met btw, opslag en energiebelasting.
c = opzet(true);
r = reken(antwoord(), 14000);
const allin = p => c.actueelAllin(p, false);
bijna(r.gemengd.dynEur, 3 * allin(0.16)); bijna(r.gemengd.afrr.eur, 0.5 * allin(0.10)); bijna(r.bedrag, -(3 * allin(0.16) + 0.5 * allin(0.10)));
bijna(allin(r.gemengd.perKwartier[start].kaal), (3 * allin(0.16) + 0.5 * allin(0.10)) / 3.5, 'all-in van de gewogen prijs is de gewogen all-in prijs');

// 4. De tariefgrafiek krijgt de verdeling en de gewogen prijs.
c.beLivePrijsRows = rijen(antwoord()); c.actueelDagPunten = punten(14000);
let kw = c.tariefKwartieren().find(x => x.start === start);
assert(kw.gemengdImport && kw.gesplitst);
bijna(kw.gemengd.dynKwh, 3); bijna(kw.gemengd.bovenKwh, 0.5); bijna(kw.gemengd.pd, allin(0.16)); bijna(kw.gemengd.pb, allin(0.10));
bijna(kw.pi, (3 * allin(0.16) + 0.5 * allin(0.10)) / 3.5); bijna(kw.gemengd.pg, kw.pi); bijna(kw.res, r.bedrag);
assert.doesNotThrow(() => JSON.stringify(kw));
c.actueelDagPunten = [];
kw = c.tariefKwartieren().find(x => x.start === start);
assert.equal(kw.gemengd, null); assert(kw.gesplitst); bijna(kw.pi, allin(0.16), 'zonder meting de dynamische prijs');
c.beLivePrijsRows = rijen(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } })); c.actueelDagPunten = punten(14000);
kw = c.tariefKwartieren().find(x => x.start === start);
assert.equal(kw.gemengd.pb, null); bijna(kw.pi, allin(0.16));
// De tooltip-tekst staat in de paginascript-string: de regels bestaan en gebruiken de velden hierboven.
for (const veld of ['g.dynKwh', 'g.bovenKwh', 'g.pd', 'g.pb', 'g.pg', 'g.planKwh', 'g.dynEur', 'g.bovenEur', 'q.gesplitst'])
  assert(tussen('"       if(q.gemengd){', "else if(q.gemengdImport)out.push('Afname: ongewogen").includes(veld), 'tooltip mist ' + veld);

// 5. Het label in het schema legt de splitsing uit.
let label = c.actueelMaakPrijsLabel('Import € 0,16/kWh', rijen(antwoord()).map(c.actueelPrijsRij)[0]);
assert.equal(label.text, 'Import ' + c.actueelEuro(allin(0.16)) + '/kWh');
assert.match(label.details[0], /afname tot het plan \(3 kWh\)/); assert.match(label.details[0], /aFRR-prijs van € 0,\d{3}\/kWh/);
assert.doesNotMatch(label.details[0], /ongewogen/);
label = c.actueelMaakPrijsLabel('Import € 0,16/kWh', rijen(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } })).map(c.actueelPrijsRij)[0]);
assert.match(label.details[0], /die nog volgt/);
label = c.actueelMaakPrijsLabel('Import € 0,13/kWh', rijen(antwoord({ plannen: [{ start, end: eind, direction: 'import' }] })).map(c.actueelPrijsRij)[0]);
assert.match(label.details[0], /ongewogen gemiddelde/, 'zonder vermogen de oude toelichting');

// 6. De popup van "Resultaat vandaag": kort en in één raster (omschrijving, hoeveelheid × prijs, bedrag). Alleen als
// er boven het plan is afgenomen, staan onder Import de regels "gepland" en "erboven". De uitleg staat in Financieel.
r = reken(antwoord(), 14000);
let html = c.actueelResultaatHtml(r, true, null);
assert.match(html, /<span class="be-dag-naam">Import<\/span><span class="be-dag-midden">3,5 kWh × € 0,\d{3}<\/span><span class="be-dag-eind"><span style="color:#dc3545">− € 1,10<\/span><\/span>/);
assert.match(html, /<span class="be-dag-naam be-dag-sub">gepland<\/span><span class="be-dag-midden be-dag-sub">3,00 kWh × € 0,\d{3}<\/span><span class="be-dag-eind be-dag-sub">− € 0,97<\/span>/);
assert.match(html, /<span class="be-dag-naam be-dag-sub">aFRR erboven<\/span><span class="be-dag-midden be-dag-sub">0,50 kWh × € 0,\d{3}<\/span><span class="be-dag-eind be-dag-sub">− € 0,13<\/span>/);
assert.match(html, /<span class="be-dag-naam">Export<\/span><span class="be-dag-midden">0,0 kWh<\/span>/);
assert(html.indexOf('>Import<') < html.indexOf('>gepland<') && html.indexOf('>gepland<') < html.indexOf('>aFRR erboven<') && html.indexOf('>aFRR erboven<') < html.indexOf('>Export<'), 'volgorde van de regels');
assert.doesNotMatch(html, /onbalans erboven|Dynamisch \+ aFRR|bleef de afname|nog niet bekend|prijs volgt|be-dag-uitleg/, 'geen uitleg in de popup');
assert.equal((html.match(/<div/g) || []).length, (html.match(/<\/div>/g) || []).length); assert.equal((html.match(/<span/g) || []).length, (html.match(/<\/span>/g) || []).length);
// Elke regel heeft drie cellen, anders verspringt het raster.
const cellen = t => ['naam', 'midden', 'eind'].map(k => (t.match(new RegExp('class="be-dag-' + k + '[ "]', 'g')) || []).length);
assert.deepEqual(cellen(html), [4, 4, 4]); assert.match(html, /<div class="be-dag-tabel"><span class="be-dag-popup-kop">Vandaag · all-in<\/span><span class="be-dag-naam">Import</);
// Binnen het plan: geen extra regels.
html = c.actueelResultaatHtml(reken(antwoord(), 8000), true, null);
assert.doesNotMatch(html, /gepland|erboven/, 'binnen het plan alleen import en export'); assert.deepEqual(cellen(html), [2, 2, 2]);
// aFRR-prijs nog niet bekend: geen prijs maar "prijs volgt", en het bedrag is een benadering.
html = c.actueelResultaatHtml(reken(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } }), 14000), true, null);
assert.match(html, />aFRR erboven<\/span><span class="be-dag-midden be-dag-sub">0,50 kWh × prijs volgt<\/span><span class="be-dag-eind be-dag-sub">≈ − € 0,\d\d<\/span>/);
// Gepland zonder aFRR, boven het plan: onbalans erboven.
html = c.actueelResultaatHtml(reken(antwoord({ gemengd: false, waarden: { onbalans_import: 0.07 } }), 14000), true, null);
assert.match(html, />onbalans erboven<\/span><span class="be-dag-midden be-dag-sub">0,50 kWh × € 0,\d{3}<\/span><span class="be-dag-eind be-dag-sub">− € 0,\d\d<\/span>/); assert.doesNotMatch(html, /aFRR erboven/);
assert.doesNotMatch(html, /NaN|undefined|Infinity/);

// 7. Eén grens van 0,02 kWh boven het plan, voor bedrag, telling, tooltip, popup en arcering.
r = reken(antwoord(), 12040);
bijna(r.gemengd.afrr.kwh, 0, 'een honderdste kWh boven het plan is meetruis'); assert.equal(r.gemengd.boven, 0); bijna(r.gemengd.dynKwh, 3.01); bijna(r.gemengd.perKwartier[start].bovenKwh, 0);
assert.doesNotMatch(c.actueelResultaatHtml(r, true, null), /erboven/);
r = reken(antwoord(), 12200);
bijna(r.gemengd.afrr.kwh, 0.05, 'vanaf 0,02 kWh telt het als aFRR'); assert.equal(r.gemengd.boven, 1); bijna(r.gemengd.perKwartier[start].bovenKwh, 0.05);
// Onbekende aFRR-prijs bij een klein volume: de regel staat er, met "prijs volgt".
html = c.actueelResultaatHtml(reken(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } }), 12160), true, null);
assert.match(html, />aFRR erboven<\/span><span class="be-dag-midden be-dag-sub">0,04 kWh × prijs volgt</);

// 8. Een prijsrij die niet precies een kwartier duurt, wordt niet gesplitst en houdt de mixprijs van Balans.
const lang = antwoord(); lang.prices[0].end = eind + KW;
q = prijsrij(lang);
assert.equal(q.splitImport, null); assert.equal(q.ki, 0.13, 'rij van twee kwartieren: de mixprijs');

// 9. Een later antwoord dat het plan nog noemt maar zonder bruikbaar vermogen, laat het bekende vermogen staan.
for (const w of [undefined, null, 0]) {
  const zonderW = antwoord({ plannen: [{ start, end: eind, direction: 'import', quantityW: w }] });
  assert.equal(c.beVoegPrijzenSamen(rijen(antwoord()), zonderW.prices, zonderW.afrrEventIsps, zonderW.afrrDiscovery, zonderW)[0].dayAheadW, 12000, 'met prijsrij, vermogen ' + w);
  zonderW.prices = [];
  assert.equal(c.beVoegPrijzenSamen(rijen(antwoord()), zonderW.prices, zonderW.afrrEventIsps, zonderW.afrrDiscovery, zonderW)[0].dayAheadW, 12000, 'zonder prijsrij, vermogen ' + w);
}
const geenPlan = antwoord({ plan: null });
assert.equal('dayAheadW' in c.beVoegPrijzenSamen(rijen(antwoord()), geenPlan.prices, geenPlan.afrrEventIsps, geenPlan.afrrDiscovery, geenPlan)[0], false, 'vervalt het plan, dan ook het vermogen');

// 10. De tooltipcode zelf: de paginascript-string moet te ontleden zijn en de regels moeten kloppen. De tooltip krijgt
// de kwartieren als JSON (zoals op de pagina); hier wordt de code uit de string gehaald en uitgevoerd.
const brugTekst = vm.runInNewContext('(' + tussen('  var ACTUEEL_BRIDGE_CODE =', '\n  function ').replace(/^\s*var ACTUEEL_BRIDGE_CODE =/, '').replace(/;\s*$/, '') + ')');
assert.doesNotThrow(() => new vm.Script(brugTekst), 'de paginascript-string is geldige JavaScript');
c.beLivePrijsRows = rijen(antwoord()); c.actueelDagPunten = punten(14000);
kw = JSON.parse(JSON.stringify(c.tariefKwartieren().find(x => x.start === start)));
const a0 = brugTekst.indexOf('if(q.gemengd){'), a1 = brugTekst.indexOf("else if(q.gemengdImport)out.push('Afname: ongewogen");
assert(a0 > 0 && a1 > a0, 'tooltipblok gevonden');
function tooltip(kwartier) {
  const euro = n => '€ ' + n.toFixed(2).replace('.', ','), o = { q: kwartier, out: [],
    kwh: n => n.toFixed(2).replace('.', ',') + ' kWh', tgPrijs: n => '€ ' + n.toFixed(3).replace('.', ',') + '/kWh', eur: euro };
  vm.runInNewContext(brugTekst.slice(a0, a1) + '{}', o);
  return o.out;
}
let regels = tooltip(kw);
assert.equal(regels.length, 3, regels.join(' | '));
assert.match(regels[0], /^Gepland \(dynamisch\): 3,00 kWh × € 0,\d{3}\/kWh = € \d,\d\d$/);
assert.match(regels[1], /^Boven het plan \(aFRR\): 0,50 kWh × € 0,\d{3}\/kWh = € 0,\d\d$/);
assert.match(regels[2], /^Samen: 3,50 kWh/);
// Elk bedrag bij zijn eigen regel.
const bedrag = v => '€ ' + Math.abs(v).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
assert.notEqual(bedrag(kw.gemengd.dynEur), bedrag(kw.gemengd.bovenEur));
assert(regels[0].endsWith('= ' + bedrag(kw.gemengd.dynEur)), regels[0]); assert(regels[1].endsWith('= ' + bedrag(kw.gemengd.bovenEur)), regels[1]);
assert(regels[2].endsWith('= ' + bedrag(kw.gemengd.dynEur + kw.gemengd.bovenEur)), regels[2]);
c.actueelDagPunten = punten(8000);
regels = tooltip(JSON.parse(JSON.stringify(c.tariefKwartieren().find(x => x.start === start))));
assert(regels.some(t => /^Niet meer afgenomen dan het plan/.test(t)), regels.join(' | ')); assert(!regels.some(t => /^Boven het plan/.test(t)));
c.beLivePrijsRows = rijen(antwoord({ waarden: { afrr_import: null, day_ahead_afrr_import: null } })); c.actueelDagPunten = punten(14000);
regels = tooltip(JSON.parse(JSON.stringify(c.tariefKwartieren().find(x => x.start === start))));
assert(regels.some(t => /^Boven het plan \(aFRR\): 0,50 kWh × .*\(aFRR-prijs volgt\)/.test(t)), regels.join(' | '));

// 11. De arcering in de vermogensgrafiek: alleen in kwartieren die de plugin krijgt aangewezen. Onder de netlijn
// blauw tot het plan en daarboven paars (aFRR) of geel (onbalans). De plugin komt uit de paginascript-string en
// tekent hier op een nagemaakt canvas dat alleen de aanroepen bijhoudt.
const p0 = brugTekst.indexOf(' function arceer('), p1 = brugTekst.indexOf(' var TG_KW=900000;');
assert(p0 > 0 && p1 > p0, 'arceerblok gevonden');
function teken(arcering, opties = {}) {
  const stappen = [], plugins = [];
  const t = new Proxy({}, { get: (o, k) => k in o ? o[k] : (...a) => { stappen.push([k, ...a]); },
    set: (o, k, v) => { stappen.push(['=' + k, v]); return true; } });
  const zand = { CANVAS: 'battery-chart', Chart: { register: p => plugins.push(p) }, Path2D: undefined,
    document: { documentElement: { getAttribute: () => opties.donker ? 'aan' : null } },
    st: { arcering, rijen: [{ start, end: eind, splitImport: { soort: 'afrr', planW: 12000, dyn: 0.16, boven: 0.10 } },
      { start: eind, end: eind + KW, splitImport: null }] } };
  vm.runInNewContext(brugTekst.slice(p0, p1), zand);
  assert.equal(plugins.length, 1); assert.equal(plugins[0].id, 'bePlanArcering');
  // 1 pixel per 10 seconden; 0 W ligt op 300 px, 100 W per pixel naar boven. De netlijn staat op 14 kW.
  const punten = []; for (let ms = start - 60000; ms <= eind + 60000; ms += 60000) punten.push({ x: (ms - start) / 10000 + 100, y: 300 - 14000 / 100 });
  plugins[0].beforeDatasetsDraw({ canvas: { id: opties.canvas || 'battery-chart' }, ctx: t, chartArea: { left: 0, right: 400, top: 0, bottom: 400 },
    scales: { x: { getPixelForValue: ms => (ms - start) / 10000 + 100 }, y: { getPixelForValue: w => 300 - w / 100 } },
    data: { datasets: [{ label: opties.label || 'Netaansluiting' }] }, isDatasetVisible: () => !opties.verborgen, getDatasetMeta: () => ({ yAxisID: 'y', data: punten }) });
  return stappen;
}
let stappen = teken({ [start]: 'afrr' });
const vullingen = s => s.filter(x => x[0] === 'fillRect'), kleur = s => s.filter(x => x[0] === '=fillStyle').map(x => x[1]);
assert.deepEqual(kleur(stappen), ['rgba(47,121,150,.10)', 'rgba(107,63,160,.10)'], 'blauw tot het plan, paars erboven');
// Het kwartier loopt van 100 tot 190 px; het plan (12 kW) ligt op 180 px, nul op 300 px.
assert.deepEqual(vullingen(stappen), [['fillRect', 100, 180, 90, 120], ['fillRect', 100, 0, 90, 180]]);
// Vier begrenzingen: het grafiekvlak, het vlak onder de netlijn en de twee stroken (tot het plan en erboven).
assert.equal(stappen.filter(x => x[0] === 'clip').length, 4, 'begrensd op het vlak onder de netlijn'); assert(stappen.some(x => x[0] === 'lineTo' && x[2] === 160), 'de netlijn (14 kW = 160 px) begrenst het vlak');
assert.equal(stappen.filter(x => x[0] === 'save').length, stappen.filter(x => x[0] === 'restore').length);
assert.deepEqual(kleur(teken({ [start]: 'onbalans' })), ['rgba(47,121,150,.10)', 'rgba(200,140,0,.10)'], 'geel voor onbalans');
assert.deepEqual(kleur(teken({ [start]: 'afrr' }, { donker: true })), ['rgba(120,180,255,.10)', 'rgba(190,150,240,.10)']);
// Niets te tekenen: geen aangewezen kwartier, een kwartier zonder plan, een andere grafiek, de netlijn verborgen.
for (const [a, o] of [[{}, {}], [{ [eind]: 'afrr' }, {}], [{ [start]: 'afrr' }, { canvas: 'be-tarief-chart' }], [{ [start]: 'afrr' }, { verborgen: true }], [{ [start]: 'afrr' }, { label: 'Batterij' }], [{ [start]: 'iets' }, {}], [{ [start]: 'dyn' }, {}]])
  assert.equal(vullingen(teken(a, o)).length, 0, JSON.stringify([a, o]));
assert.equal(teken(undefined).length, 0, 'zonder gegevens raakt de plugin het canvas niet aan');
assert.equal(teken({}).length, 0, 'zonder aangewezen kwartier doet de plugin niets (de grafiek tekent elke seconde)');
assert.equal(teken({ [start]: 'dyn', [eind]: 'dyn' }).length, 0, 'alleen kwartieren binnen het plan: ook niets');
assert.deepEqual(kleur(teken({ [start]: 'afrr', [eind]: 'dyn' })), ['rgba(47,121,150,.10)', 'rgba(107,63,160,.10)'], 'gemengd: alleen het kwartier boven het plan');

// 12. De tooltip van de vermogensgrafiek: in een gepland kwartier het vermogen van de ingeplande inkoop en, in een
// gearceerd kwartier, wat daarboven komt. Wat Balans zelf in afterBody zet, blijft staan.
function tooltipRegels(arcering, watt, opties = {}) {
  const plugins = [];
  const zand = { CANVAS: 'battery-chart', Chart: { register: p => plugins.push(p) }, document: { documentElement: { getAttribute: () => null } },
    st: { arcering, rijen: [{ start, end: eind, splitImport: { soort: 'afrr', planW: 12000, dyn: 0.16, boven: 0.10 } }, { start: eind, end: eind + KW, splitImport: null }] } };
  vm.runInNewContext(brugTekst.slice(p0, p1), zand);
  const grafiek = { canvas: { id: opties.canvas || 'battery-chart' }, config: { options: opties.bestaand ? { plugins: { tooltip: { callbacks: { afterBody: () => opties.bestaand } } } } : {} } };
  plugins[0].beforeUpdate(grafiek); plugins[0].beforeUpdate(grafiek);          // twee keer: niet dubbel inpakken
  const terug = grafiek.config.options.plugins && grafiek.config.options.plugins.tooltip.callbacks.afterBody;
  if (!terug) return null;
  return Array.from(terug([{ dataset: { label: 'Batterij' }, parsed: { x: opties.tijd || start + 60000, y: -5000 } },
    { dataset: { label: 'Netaansluiting' }, parsed: { x: opties.tijd || start + 60000, y: watt } }]));
}
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 14000), ['EPEX-inkoop: 12,00 kW', 'aFRR erboven: 2,00 kW']);
assert.deepEqual(tooltipRegels({ [start]: 'onbalans' }, 12500), ['EPEX-inkoop: 12,00 kW', 'Onbalans erboven: 0,50 kW']);
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 11000), ['EPEX-inkoop: 11,00 kW'], 'op dit moment onder het plan');
assert.deepEqual(tooltipRegels({ [start]: 'dyn' }, 14000), ['EPEX-inkoop: 14,00 kW'], 'binnen het plan gebleven: het hele kwartier telt als ingeplande inkoop');
assert.deepEqual(tooltipRegels({}, 14000), [], 'niet beoordeeld (een eerdere dag): geen regel, ook niet boven het plan');
assert.deepEqual(tooltipRegels(undefined, 14000), []);
assert.deepEqual(tooltipRegels({}, 14000, { bestaand: ['van Balans'] }), ['van Balans'], 'wat Balans zette blijft staan');
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 14000, { bestaand: ['van Balans'] }), ['van Balans', 'EPEX-inkoop: 12,00 kW', 'aFRR erboven: 2,00 kW']);
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 14000, { bestaand: 'losse regel' }), ['losse regel', 'EPEX-inkoop: 12,00 kW', 'aFRR erboven: 2,00 kW']);
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 14000, { tijd: eind + 60000 }), [], 'kwartier zonder plan: niets erbij');
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, -500), [], 'teruglevering: niets erbij');
assert.deepEqual(tooltipRegels({ [start]: 'afrr' }, 0), []);
assert.equal(tooltipRegels({ [start]: 'afrr' }, 14000, { canvas: 'be-tarief-chart' }), null, 'andere grafieken blijven ongemoeid');
console.log('gemengd-kwartier: ok');
