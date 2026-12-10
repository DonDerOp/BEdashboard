// 7.7: omvormerverlies bij laden en ontladen (beVerlies), de getallen uit de Resultaten-tabel (beVerliesGetal) en de
// regel in de popup van "Resultaat vandaag". Synthetische gegevens; getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const c = { BE_ZA_RHO: 0.965, BTW: 1.21, OPSLAG: 0.02, beOvSettings: { compare: { rte: 85 } }, document: { addEventListener() {} } };
vm.createContext(c);
vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
vm.runInContext(tussen('  function beOvVerliesModel(', '  // De rekenwijze die bij de instellingen hoort'), c);
vm.runInContext(tussen('  function beVerlies(', '  function beVerliesEersteRegel('), c);
const bijna = (a, b, m) => assert(Math.abs(a - b) < 1e-9, (m || '') + ' ' + a + ' ≠ ' + b);

// 1. Verlies, kosten en spread bij het standaardrendement van 85%. De spread staat in dezelfde prijzen als het
// overzicht. Balans rekent markt × 1,21 + € 0,02 bij inkoop en markt × 1,21 − € 0,02 bij verkoop.
// 'balans' (Resultaten, incl. btw en opslag): de opslag zit al in beide prijzen.
let v = c.beVerlies(51.6, 0.228, 'balans');
assert.equal(v.pct, 15);
bijna(v.kwh, 7.74, 'kWh');
bijna(v.eur, 7.74 * 0.228, 'euro');
bijna(v.spread, 0.228 * 0.15 / 0.85, 'spread in Balans-prijzen');
bijna(v.quitte * 0.85, 0.228, 'rendement × verkoopprijs = inkoopprijs');
bijna(v.quitte - 0.228, v.spread, 'spread = verkoop − inkoop');
assert.equal(v.spreadOpslag, 0, 'opslag zit in de prijzen');
// Dezelfde spread op de marktprijs incl. btw: + 2 ct elke kant.
bijna(v.spreadMarkt, v.spread + 0.04, 'marktprijs: verlies + 4 ct');
bijna((v.quitte + 0.02) - (0.228 - 0.02), v.spreadMarkt, 'marktprijzen: verkoop − inkoop');
// 'allin' (popup all-in): all-in prijzen bevatten de opslag en energiebelasting aan beide kanten.
v = c.beVerlies(10, 0.314, 'allin');
bijna(v.eur, 1.5 * 0.314); bijna(v.spread, 0.314 * 0.15 / 0.85); bijna(v.spreadMarkt, 0.314 * 0.15 / 0.85 + 0.04);
// Na rekenen met all-in = markt × 1,21 ± 0,02 + EB: verkopen tegen markt quitte levert precies de inkoop op.
const EBB = 0.11085, markt = (0.314 - 0.02 - EBB) / 1.21, mUit = markt + v.spreadMarkt / 1.21;
bijna(0.85 * (mUit * 1.21 - 0.02 + EBB), 0.314, 'all-in quitte');
// 'kaal' (popup kaal): kale marktprijs zonder btw; de opslag (€ 0,02 / 1,21 per kant) komt erbij.
v = c.beVerlies(10, 0.15, 'kaal');
const o = 0.02 / 1.21;
bijna(v.spreadOpslag, 2 * o, 'opslag zonder btw, beide kanten');
bijna(v.spreadVerlies, (0.15 + o) * 0.15 / 0.85);
bijna(v.spread, v.spreadVerlies + v.spreadOpslag);
bijna(v.quitte - 0.15, v.spread, 'spread = kale verkoop − kale inkoop');
bijna(0.85 * (v.quitte * 1.21 - 0.02), 0.15 * 1.21 + 0.02, 'kaal: wat Balans uitbetaalt × rendement = wat Balans rekent');
assert.equal(v.spreadMarkt, null);
assert.equal(c.beVerlies(10, 0.2, 'onzin').stand, 'balans', 'onbekende stand: Balans-prijzen');

// 2. Het percentage volgt het rendement uit "Tarieven en verliezen"; ongeldige waarden vallen terug op 85%.
c.beOvSettings.compare.rte = 90;
v = c.beVerlies(10, 0.2, 'balans');
assert.equal(v.pct, 10);
bijna(v.kwh, 1);
bijna(v.spread, 0.2 / 9);
c.beOvSettings.compare.rte = 100;
assert.equal(c.beVerlies(10, 0.2, 'balans').spread, 0, 'zonder verlies geen spread nodig in prijzen met opslag');
bijna(c.beVerlies(10, 0.2, 'kaal').spread, 0.04 / 1.21, 'kaal zonder verlies: alleen de opslag');
for (const fout of [0, 150, NaN, '85', null]) { c.beOvSettings.compare.rte = fout; assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 15, 'rte ' + fout); }
c.beOvSettings.compare = undefined;
assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 15, 'zonder instellingen');
c.beOvSettings.compare = { rte: 87.5 };
assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 12.5);
c.beOvSettings.compare.rte = 85;

// 3. Zonder prijs alleen kWh; zonder of met negatieve lading geen verlies; een negatieve prijs maakt het verlies een opbrengst.
for (const stand of ['balans', 'allin', 'kaal']) {
  v = c.beVerlies(20, null, stand);
  bijna(v.kwh, 3); for (const k of ['eur', 'spread', 'quitte', 'spreadVerlies', 'spreadMarkt']) assert.equal(v[k], null, stand + ' ' + k);
}
for (const geen of [0, -4, null, NaN, undefined]) assert.equal(c.beVerlies(geen, 0.2, 'balans').kwh, 0, 'geladen ' + geen);
v = c.beVerlies(10, -0.05, 'balans');
bijna(v.eur, -0.075); bijna(v.spread, -0.05 * 0.15 / 0.85, 'bij een negatieve inkoopprijs mag de verkoopprijs lager zijn');

// 3b. Teksten.
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'balans')), ' / kWh incl. btw en opslag');
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'allin')), ' / kWh all-in, incl. opslag');
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'kaal')), ' / kWh kaal, incl. opslag');
assert.equal(c.beVerliesSpreadTekst(c.beVerlies(51.6, 0.228, 'balans')), 'De verkoopprijs moest minstens € 0,040 per kWh boven de inkoopprijs liggen: ' +
  'inkoop gemiddeld € 0,228, quitte bij verkoop vanaf € 0,268. De opslag van € 0,02 bij inkoop en bij verkoop zit al in deze prijzen; ' +
  'op de marktprijs incl. btw is de spread € 0,080 (€ 0,040 verlies + € 0,040 opslag).');
assert(c.beVerliesSpreadTekst(c.beVerlies(1, 0.314, 'allin')).startsWith('De all-in verkoopprijs moest minstens € 0,055 per kWh boven de all-in inkoopprijs liggen'));
assert(c.beVerliesSpreadTekst(c.beVerlies(1, 0.314, 'allin')).endsWith('All-in telt energiebelasting op inkoop en verkoop (saldering).'));
assert.equal(c.beVerliesSpreadTekst(c.beVerlies(1, 0.15, 'kaal')), '€ 0,029 door het verlies + € 0,033 opslag (€ 0,0165 bij inkoop en € 0,0165 bij verkoop, zonder btw) = ' +
  '€ 0,062 per kWh op de kale marktprijs. Inkoop gemiddeld € 0,150 kaal, quitte bij verkoop vanaf € 0,212 kaal. Zonder btw en energiebelasting.');

// 4. Bedragen in euro's.
assert.equal(c.beVerliesEuro(1.7648, 2), '€ 1,76');
assert.equal(c.beVerliesEuro(0.0402353, 3), '€ 0,040');
assert.equal(c.beVerliesEuro(-0.075, 2), '− € 0,08');
assert.equal(c.beVerliesEuro(1234.5, 2), '€ 1.234,50');

// 5. Getallen uit de cellen van Balans (zoals waargenomen op 10-12-2026).
for (const [tekst, getal] of [['51,6 kWh', 51.6], ['€ 0,228 / kWh ', 0.228], ['€ -2,65', -2.65], ['€ −2,65', -2.65], ['- € 0,050', -0.05], ['−€ 0,050', -0.05],['1.234,5 kWh', 1234.5],
  ['0 kWh', 0], ['12 kWh', 12], ['—', null], ['', null], [undefined, null]]) assert.equal(c.beVerliesGetal(tekst), getal, JSON.stringify(tekst));

// 6. De popup van "Resultaat vandaag": een regel onder Export, alleen als er vandaag geladen is.
Object.assign(c, { KLANT: 'demo', actueelEnergieDag: () => ({ key: '2026-12-10' }), actueelDagEnergie: null });
vm.runInContext(tussen('  function actueelResultaatHtml(', '  // Native details ondersteunt tikken'), c);
const res = { bedrag: -5.2, stukken: 5, importKwh: 30, exportKwh: 10, geprijsdeImportKwh: 30, geprijsdeExportKwh: 10, ongeprijsdeImportKwh: 0,
  ongeprijsdeExportKwh: 0, resultaatImportEur: 6.84, resultaatExportEur: 1.64, inkoopEur: 6.0, verkoopEur: 1.2, gemengd: null };
const nette = s => s.replace(/\s+/g, ' ');
const cel = (naam, midden, bedrag, klasse) => { const k = klasse ? ' ' + klasse : ''; return '<span class="be-dag-naam' + k + '">' + naam + '</span><span class="be-dag-midden' + k + '">' + midden + '</span><span class="be-dag-eind' + k + '">' + bedrag + '</span>'; };
let html = nette(c.actueelResultaatHtml(res, true, null));
assert(!html.includes('Omvormerverlies'), 'zonder metingen geen regel');
c.actueelDagEnergie = { scope: 'demo:2026-12-10', battery: { plus: 15, min: 20, deel: false } };
html = nette(c.actueelResultaatHtml(res, true, null));
// 15% van 20 kWh = 3 kWh, × € 0,228 (6,84 / 30, all-in) = € 0,68. Spread in all-in prijzen: 0,228 × 0,15 / 0,85 = € 0,040.
assert(html.includes('Omvormerverlies (15%)</span></span><span class="be-dag-midden">3,0 kWh × € 0,228</span><span class="be-dag-eind"><span style="color:#6c757d">€ 0,68</span></span>'), html);
assert(html.includes('>spread nodig voor winst</span></span><span class="be-dag-midden be-dag-sub">≥ € 0,040 / kWh all-in, incl. opslag</span>'), html);
assert(html.includes('title="De all-in verkoopprijs moest minstens € 0,040 per kWh boven de all-in inkoopprijs liggen'), 'opbouw in de tooltip');
assert(html.indexOf('Omvormerverlies') > html.indexOf('>Export<'), 'onder Export');
// Een deel van de metingen ontbreekt: ≈ voor de kWh.
c.actueelDagEnergie.battery.deel = true;
assert(nette(c.actueelResultaatHtml(res, true, null)).includes('≈ 3,0 kWh × € 0,228'));
c.actueelDagEnergie.battery.deel = false;
// Nog geen inkoopprijs: kWh met "prijs volgt" en geen spread.
html = nette(c.actueelResultaatHtml(Object.assign({}, res, { geprijsdeImportKwh: 0, resultaatImportEur: 0 }), true, null));
assert(html.includes(cel('<span title="15% van 20,0 kWh geladen komt niet terug, tegen de inkoopprijs van de regel Import (all-in: incl. btw, opslag en energiebelasting). Het bedrag zit al in Import en Export. Het rendement stel je in bij Financieel › Tarieven en verliezen.">Omvormerverlies (15%)</span>', '3,0 kWh', '<span class="be-dag-wacht">prijs volgt</span>')), html);
assert(!html.includes('spread nodig'));
// Nauwelijks geladen, metingen van gisteren of van een andere installatie: geen regel.
c.actueelDagEnergie.battery.min = 0.04;
assert(!c.actueelResultaatHtml(res, true, null).includes('Omvormerverlies'));
c.actueelDagEnergie = { scope: 'demo:2026-12-09', battery: { plus: 15, min: 20, deel: false } };
assert(!c.actueelResultaatHtml(res, true, null).includes('Omvormerverlies'), 'gisteren');
c.actueelDagEnergie = { scope: 'ander:2026-12-10', battery: { plus: 15, min: 20, deel: false } };
assert(!c.actueelResultaatHtml(res, true, null).includes('Omvormerverlies'), 'andere installatie');
// Kale stand: kosten en spread in kale prijzen. Import kaal: 4,50 / 30 = € 0,150; spread (0,150 + 0,0165) × 0,15 / 0,85 + 0,033 = € 0,062.
c.actueelDagEnergie = { scope: 'demo:2026-12-10', battery: { plus: 15, min: 20, deel: false } };
html = nette(c.actueelResultaatHtml(Object.assign({}, res, { resultaatImportEur: 4.5 }), false, null));
assert(html.includes('(kaal: marktprijs zonder btw, opslag en energiebelasting)'));
assert(html.includes('<span class="be-dag-midden">3,0 kWh × € 0,150</span>'));
assert(html.includes('>≥ € 0,062 / kWh kaal, incl. opslag</span>'), html);
// Een ander rendement: ander percentage in de kop.
c.actueelDagEnergie = { scope: 'demo:2026-12-10', battery: { plus: 15, min: 20, deel: false } };
c.beOvSettings.compare.rte = 87.5;
assert(c.actueelResultaatHtml(res, true, null).includes('Omvormerverlies (12,5%)'));

console.log('omvormerverlies: ok');
