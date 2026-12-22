// 7.7 en 7.9: omvormerverlies bij laden en ontladen (beVerlies), de spread voor quitte, de getallen uit de
// Resultaten-tabel (beVerliesGetal), de regels in de popup van "Resultaat vandaag" en de correctie thuisbatterij vanaf
// 2027. Synthetische gegevens; getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const c = { BE_ZA_RHO: 0.965, BTW: 1.21, OPSLAG: 0.02, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161,
  beOvSettings: { compare: { rte: 85 } }, document: { addEventListener() {} } };
vm.createContext(c);
vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
vm.runInContext(tussen('  function beOvVerliesModel(', '  // De rekenwijze die bij de instellingen hoort'), c);
vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  function beVerliesEersteRegel('), c);
vm.runInContext(tussen('  function beOvGetal(', '  function beOvDagTekst('), c);
const bijna = (a, b, m, marge = 1e-9) => assert(Math.abs(a - b) < marge, (m || '') + ' ' + a + ' ≠ ' + b);
const EB26 = 0.11085, EB27 = 0.1065;

// 0. Jaarregels: het Nederlandse kalenderjaar, EB incl. btw afgerond zoals Balans factureert, saldering tot en met 2026.
assert.equal(c.beJaarOp(Date.parse('2026-12-31T23:59:00+01:00')), '2026');
assert.equal(c.beJaarOp(Date.parse('2027-01-01T00:00:00+01:00')), '2027', 'middernacht in Nederland is al 2027');
assert.equal(c.beJaarOp(Date.parse('2027-07-01T00:30:00+02:00')), '2027');
let j = c.beJaarRegels('2026');
assert.equal(j.ebBtw, EB26); assert.equal(j.oud, true); assert.equal(j.saldeert, true); assert.equal(j.correctie, false);
j = c.beJaarRegels('2027');
assert.equal(j.ebBtw, EB27); assert.equal(j.oud, false); assert.equal(j.saldeert, false); assert.equal(j.correctie, true, 'correctie standaard aan'); assert.equal(j.factor, 1.1);
assert.equal(c.beJaarRegels('2028').ebBtw, EB27, 'een onbekend jaar neemt het laatste bekende');
// All-in en terug: tot en met 2026 met btw en EB op teruglevering, vanaf 2027 zonder.
bijna(c.beAllin(0.2, false, c.beJaarRegels('2026')), 0.2 * 1.21 + 0.02 + EB26);
bijna(c.beAllin(0.2, true, c.beJaarRegels('2026')), 0.2 * 1.21 - 0.02 + EB26);
bijna(c.beAllin(0.2, false, c.beJaarRegels('2027')), 0.2 * 1.21 + 0.02 + EB27);
bijna(c.beAllin(0.2, true, c.beJaarRegels('2027')), 0.2 - 0.02 / 1.21, 'vanaf 2027: geen btw en geen EB op teruglevering');
for (const jaar of ['2026', '2027']) for (const exp of [false, true]) bijna(c.beKaalUit(c.beAllin(0.137, exp, c.beJaarRegels(jaar)), exp, c.beJaarRegels(jaar)), 0.137, 'terug ' + jaar + exp);
c.beOvSettings.salderen = false;
// Actueel saldeert tot en met 2026 altijd, zoals tot 7.7: de salderingsinstelling van Financieel verandert dat niet.
bijna(c.beAllin(0.2, true, c.beJaarRegels('2026')), 0.2 * 1.21 - 0.02 + EB26, 'de instelling van Financieel raakt Actueel niet');
assert.equal(c.beJaarRegels('2026').saldeert, true); assert.equal(c.beJaarRegels('2027').saldeert, false);
delete c.beOvSettings.salderen;

// 0b. Correctie thuisbatterij (TNO-memo 7-12-2026): per kwartier de minima, per periode min(factor × ontladen, geladen).
const q = c.beCorrectieKwartieren([3, 0, 0.5, 1], [0, 2.5, 1, 0], [3, 0, 1, 0], [0, 2.8, 0.4, 0]);
bijna(q.laad, 3.5); bijna(q.ont, 2.9, 'zon-export zonder ontladen telt niet');
bijna(c.beCorrectieVolume(q.laad, q.ont, 1.1), 3.19);
bijna(c.beCorrectieVolume(2, 10, 1.1), 2, 'nooit meer dan uit het net geladen');
assert.equal(c.beCorrectieVolume(0, 0, 1.1), 0);

// 1. Verlies, kosten en spread voor quitte bij het standaardrendement van 85%, in 2026 (saldering).
// 'balans' (Resultaten, incl. btw en opslag, zonder EB): all-in = prijs + EB; quitte all-in = P / rte; terug naar
// Balans' prijzen door de EB eraf te halen. Spread = (P + EB) × (1 / rte − 1).
let v = c.beVerlies(51.6, 0.228, 'balans', '2026');
assert.equal(v.pct, 15);
bijna(v.kwh, 7.74, 'kWh');
bijna(v.eur, 7.74 * 0.228, 'euro');
bijna(v.spread, (0.228 + EB26) * (1 / 0.85 - 1), 'spread in Balans-prijzen, met EB op het verlies');
bijna((v.quitte + EB26) * 0.85, 0.228 + EB26, 'all-in: rendement × verkoopprijs = inkoopprijs');
// 'allin': quitte bij P / rte.
v = c.beVerlies(10, 0.314, 'allin', '2026');
bijna(v.eur, 1.5 * 0.314); bijna(v.spread, 0.314 * 0.15 / 0.85); bijna(v.quitte * 0.85, 0.314);
// 'kaal': hetzelfde oordeel als all-in, omgerekend. Het voorbeeld van 10-12-2026: kaal 0,152 → spread 0,079.
v = c.beVerlies(10, 0.152, 'kaal', '2026');
const P = 0.152 * 1.21 + 0.02 + EB26;
bijna(v.allinP, P); bijna(v.allinQ, P / 0.85);
bijna(v.quitte, (P / 0.85 + 0.02 - EB26) / 1.21, 'kale verkoopprijs waarbij all-in quitte');
assert.equal(c.beVerliesEuro(v.spread, 3), '€ 0,079');
bijna(v.eur, 1.5 * 0.152, 'verlies tegen de kale prijs van de regel Import');
// Hetzelfde oordeel: een kale spread net boven de drempel is all-in net boven quitte.
for (const extra of [-0.001, 0.001]) {
  const verkoopKaal = 0.152 + v.spread + extra, winst = 0.85 * c.beAllin(verkoopKaal, true, c.beJaarRegels('2026')) - P;
  assert.equal(winst > 0, extra > 0, 'kaal en all-in zeggen hetzelfde ' + extra);
}
assert.equal(c.beVerlies(10, 0.2, 'onzin', '2026').stand, 'balans', 'onbekende stand: Balans-prijzen');

// 1b. Vanaf 2027: zonder saldering, met correctie thuisbatterij (k = min(1,1 × 0,85; 1) = 0,935 van de kWh zonder EB).
v = c.beVerlies(10, 0.152, 'kaal', '2027');
const P27 = 0.152 * 1.21 + 0.02 + EB27, Q27 = (P27 - 0.935 * EB27) / 0.85;
bijna(v.k, 0.935); bijna(v.allinQ, Q27); bijna(v.quitte, Q27 + 0.02 / 1.21, 'export vanaf 2027: kaal − opslag zonder btw');
assert.equal(c.beVerliesEuro(v.spread, 3), '€ 0,113');
v = c.beVerlies(10, P27, 'allin', '2027');
bijna(v.spread, Q27 - P27); assert(v.spread < 0, 'all-in kan de verkoopprijs onder de inkoopprijs liggen: die bevat EB');
bijna(v.eur, 1.5 * P27 - 10 * (0.935 - 0.85) * EB27, 'EB op het verlies binnen de factor valt ook weg');
// Correctie uitgezet: de EB op alle ingekochte kWh blijft.
c.beOvSettings.compare.ebCorrectie = false;
v = c.beVerlies(10, 0.152, 'kaal', '2027');
bijna(v.allinQ, P27 / 0.85); assert.equal(c.beVerliesEuro(v.spread, 3), '€ 0,230');
c.beOvSettings.compare.ebCorrectie = true; c.beOvSettings.compare.corrFactor = 1.2;
bijna(c.beVerlies(10, 0.152, 'kaal', '2027').k, 1, 'k nooit boven 1');
delete c.beOvSettings.compare.ebCorrectie; delete c.beOvSettings.compare.corrFactor;

// 2. Het percentage volgt het rendement uit "Tarieven en verliezen"; ongeldige waarden vallen terug op 85%.
c.beOvSettings.compare.rte = 90;
v = c.beVerlies(10, 0.2, 'allin', '2026');
assert.equal(v.pct, 10); bijna(v.kwh, 1); bijna(v.spread, 0.2 / 9);
c.beOvSettings.compare.rte = 100;
assert.equal(c.beVerlies(10, 0.2, 'allin', '2026').spread, 0, 'zonder verlies quitte bij dezelfde all-in prijs');
bijna(c.beVerlies(10, 0.2, 'kaal', '2026').spread, 0.04 / 1.21, 'kaal zonder verlies: alleen de opslag');
for (const fout of [0, 150, NaN, '85', null]) { c.beOvSettings.compare.rte = fout; assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 15, 'rte ' + fout); }
c.beOvSettings.compare = undefined;
assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 15, 'zonder instellingen');
c.beOvSettings.compare = { rte: 87.5 };
assert.equal(c.beVerlies(10, 0.2, 'balans').pct, 12.5);
c.beOvSettings.compare.rte = 85;

// 3. Zonder prijs alleen kWh; zonder of met negatieve lading geen verlies.
for (const stand of ['balans', 'allin', 'kaal']) {
  v = c.beVerlies(20, null, stand);
  bijna(v.kwh, 3); for (const k of ['eur', 'spread', 'quitte']) assert.equal(v[k], null, stand + ' ' + k);
}
for (const geen of [0, -4, null, NaN, undefined]) assert.equal(c.beVerlies(geen, 0.2, 'balans').kwh, 0, 'geladen ' + geen);

// 3b. Teksten.
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'balans')), ' / kWh incl. btw en opslag');
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'allin')), ' / kWh all-in');
assert.equal(c.beVerliesSpreadEenheid(c.beVerlies(1, 0.2, 'kaal')), ' / kWh kaal');
let tekst = c.beVerliesSpreadTekst(c.beVerlies(51.6, 0.228, 'balans', '2026'));
assert(tekst.startsWith('Quitte bij een verkoopprijs vanaf € 0,288, € 0,060 boven de gemiddelde inkoopprijs van € 0,228; daarboven is er winst.'), tekst);
assert(tekst.includes('Met saldering krijg je bij verkoop de energiebelasting terug, maar niet over wat verloren gaat.'), tekst);
assert(tekst.endsWith('Omgerekend naar Balans’ prijzen (incl. btw en opslag, zonder energiebelasting).'), tekst);
tekst = c.beVerliesSpreadTekst(c.beVerlies(1, 0.152, 'kaal', '2027'));
assert(tekst.includes('correctie voor de thuisbatterij geeft de energiebelasting terug over 94% van de ingekochte kWh (verliescorrectiefactor 1,10)'), tekst);
assert(tekst.endsWith('Omgerekend naar de kale marktprijs, zodat kaal en all-in hetzelfde oordeel geven.'), tekst);

// 4. Bedragen in euro's.
assert.equal(c.beVerliesEuro(1.7648, 2), '€ 1,76');
assert.equal(c.beVerliesEuro(0.0402353, 3), '€ 0,040');
assert.equal(c.beVerliesEuro(-0.075, 2), '− € 0,08');
assert.equal(c.beVerliesEuro(1234.5, 2), '€ 1.234,50');

// 5. Getallen uit de cellen van Balans (zoals waargenomen op 10-12-2026).
for (const [t, getal] of [['51,6 kWh', 51.6], ['€ 0,228 / kWh ', 0.228], ['€ -2,65', -2.65], ['€ −2,65', -2.65], ['- € 0,050', -0.05], ['−€ 0,050', -0.05],['1.234,5 kWh', 1234.5],
  ['0 kWh', 0], ['12 kWh', 12], ['—', null], ['', null], [undefined, null]]) assert.equal(c.beVerliesGetal(t), getal, JSON.stringify(t));

// 6. De popup van "Resultaat vandaag": een regel onder Export, alleen als er vandaag geladen is.
Object.assign(c, { KLANT: 'demo', actueelEnergieDag: () => ({ key: '2026-12-10' }), actueelDagEnergie: null, actueelZonderAccu: () => null });
vm.runInContext(tussen('  function actueelResultaatHtml(', '  // Native details ondersteunt tikken'), c);
const res = { bedrag: -5.2, stukken: 5, importKwh: 30, exportKwh: 10, geprijsdeImportKwh: 30, geprijsdeExportKwh: 10, ongeprijsdeImportKwh: 0,
  ongeprijsdeExportKwh: 0, resultaatImportEur: 6.84, resultaatExportEur: 1.64, inkoopEur: 6.0, verkoopEur: 1.2, gemengd: null, bronVanaf: Date.parse('2026-12-10T00:00:00+01:00') };
const nette = s => s.replace(/\s+/g, ' ');
const cel = (naam, midden, bedrag, klasse) => { const k = klasse ? ' ' + klasse : ''; return '<span class="be-dag-naam' + k + '">' + naam + '</span><span class="be-dag-midden' + k + '">' + midden + '</span><span class="be-dag-eind' + k + '">' + bedrag + '</span>'; };
let html = nette(c.actueelResultaatHtml(res, true, null));
assert(!html.includes('Verliezen omvormer en accu'), 'zonder metingen geen regel');
// 7.9: de verliezen in drie delen (beVerliesDelen): bij laden, bij ontladen en stilstand sinds middernacht.
const m0 = Date.parse('2026-12-10T00:00:00+01:00'), energie = extra => Object.assign({ scope: 'demo:2026-12-10', start: m0, tot: m0 + 12 * 3600000, battery: { plus: 15, min: 20, deel: false } }, extra);
const nl = (v, d) => v.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
const e85 = Math.sqrt(0.85 / 0.965), laad = 20 * (1 / e85 - 1), ont = 15 * (1 / 0.965 - e85), stil = 75 * 12 / 1000, samen = laad + ont + stil;
// Laden en weer ontladen van dezelfde stroom verliest samen precies 15%: 20 kWh in de accu geeft 20 × 0,965 af.
const heenTerug = c.beVerliesDelen(20, 20 * 0.965, 0, { e: e85, idle: 75 });
assert(Math.abs(heenTerug.kwh - 0.15 * heenTerug.laadAc) < 1e-9, 'laden en ontladen samen = 15% van wat uit het net kwam'); assert.equal(heenTerug.stil, 0);
assert(Math.abs(c.beVerliesDelen(20, 15, 12, { e: e85, idle: 75 }).kwh - samen) < 1e-12); assert.equal(c.beVerliesDelen(0, 0, 24, { e: e85, idle: 75 }).kwh, 1.8, 'alleen stilstand');
assert.equal(c.beVerliesDelen(-1, NaN, -3, { e: e85, idle: 75 }).kwh, 0, 'onzin telt niet');
c.actueelDagEnergie = energie();
html = nette(c.actueelResultaatHtml(res, true, null));
// 1,3 + 1,5 + 0,9 = 3,7 kWh, × € 0,228 (6,84 / 30, all-in). Spread voor quitte all-in: 0,228 × 0,15 / 0,85 = € 0,040.
assert.equal(nl(samen, 1), '3,7'); assert.equal(nl(laad, 1), '1,3'); assert.equal(nl(ont, 1), '1,5'); assert.equal(nl(stil, 1), '0,9');
assert(html.includes('Verliezen omvormer en accu</span></span><span class="be-dag-midden">3,7 kWh × € 0,228</span><span class="be-dag-eind"><span style="color:#6c757d">€ ' + nl(samen * 0.228, 2) + '</span></span>'), html);
for (const [naam, kwh] of [['bij laden', laad], ['bij ontladen', ont], ['stilstand', stil]])
  assert(html.includes('>' + naam + '</span></span><span class="be-dag-midden be-dag-sub">' + nl(kwh, 1) + ' kWh</span><span class="be-dag-eind be-dag-sub"><span style="color:#6c757d">€ ' + nl(kwh * 0.228, 2) + '</span></span>'), naam + ': ' + html);
assert(html.includes('75 W × 12,0 gemeten uur sinds middernacht.') && html.includes('De accu gaf 15,0 kWh af') && html.includes('kwam 20,0 kWh in de accu'), 'opbouw in de tooltips');
// 7.9 (22-12-2026): stilstand telt over de gemeten uren, zoals de tegel "Verliezen"; een gat van een uur telt niet mee.
c.actueelDagEnergie = energie({ battery: { plus: 15, min: 20, deel: true, ms: 11 * 3600000 } });
assert(nette(c.actueelResultaatHtml(res, true, null)).includes('75 W × 11,0 gemeten uur sinds middernacht.'), 'gemeten uren');
c.actueelDagEnergie = energie();
assert(html.includes('>spread voor quitte</span></span><span class="be-dag-midden be-dag-sub">€ 0,040 / kWh all-in</span>'), html);
assert(html.includes('title="Quitte bij een verkoopprijs vanaf € 0,268 all-in, € 0,040 boven de gemiddelde inkoopprijs van € 0,228 all-in'), 'opbouw in de tooltip');
assert(html.indexOf('Verliezen omvormer en accu') > html.indexOf('>Export<'), 'onder Export');
assert(html.indexOf('bij laden') < html.indexOf('bij ontladen') && html.indexOf('bij ontladen') < html.indexOf('>stilstand<') && html.indexOf('>stilstand<') < html.indexOf('spread voor quitte'), 'volgorde');
assert(!html.includes('Correctie thuisbatterij'), 'in 2026 geen correctie');
// Een deel van de metingen ontbreekt: ≈ voor de kWh.
c.actueelDagEnergie.battery.deel = true;
assert(nette(c.actueelResultaatHtml(res, true, null)).includes('≈ 3,7 kWh × € 0,228'));
c.actueelDagEnergie.battery.deel = false;
// Nog geen inkoopprijs: kWh met "prijs volgt", geen bedragen bij de delen en geen spread.
html = nette(c.actueelResultaatHtml(Object.assign({}, res, { geprijsdeImportKwh: 0, resultaatImportEur: 0 }), true, null));
assert(html.includes('<span class="be-dag-midden">3,7 kWh</span><span class="be-dag-eind"><span class="be-dag-wacht">prijs volgt</span></span>'), html);
assert(html.includes('>bij laden</span></span><span class="be-dag-midden be-dag-sub">1,3 kWh</span><span class="be-dag-eind be-dag-sub"></span>'), html);
assert(!html.includes('spread voor quitte'));
// Niet geladen maar wel ontladen (stroom van gisteren): de regel staat er, met ontladen en stilstand.
c.actueelDagEnergie = energie({ battery: { plus: 15, min: 0, deel: false } });
html = nette(c.actueelResultaatHtml(res, true, null));
assert(html.includes(nl(ont + stil, 1) + ' kWh × € 0,228') && html.includes('>bij laden</span></span><span class="be-dag-midden be-dag-sub">0,0 kWh</span>'), 'alleen ontladen: ' + html);
// Nog vrijwel niets gebeurd (vlak na middernacht), metingen van gisteren of van een andere installatie: geen regel.
c.actueelDagEnergie = energie({ tot: m0 + 60000, battery: { plus: 0.01, min: 0.01, deel: false } });
assert(!c.actueelResultaatHtml(res, true, null).includes('Verliezen omvormer en accu'));
c.actueelDagEnergie = energie({ scope: 'demo:2026-12-09' });
assert(!c.actueelResultaatHtml(res, true, null).includes('Verliezen omvormer en accu'), 'gisteren');
c.actueelDagEnergie = energie({ scope: 'ander:2026-12-10' });
assert(!c.actueelResultaatHtml(res, true, null).includes('Verliezen omvormer en accu'), 'andere installatie');
// Kale stand: kosten in kale prijzen, spread zo dat kaal en all-in hetzelfde oordeel geven. Import kaal 4,50 / 30 = € 0,150.
c.actueelDagEnergie = energie();
html = nette(c.actueelResultaatHtml(Object.assign({}, res, { resultaatImportEur: 4.5 }), false, null));
assert(html.includes('(kaal: marktprijs zonder btw, opslag en energiebelasting)'));
assert(html.includes('<span class="be-dag-midden">3,7 kWh × € 0,150</span>'));
assert(html.includes('>' + c.beVerliesEuro(c.beVerlies(20, 0.15, 'kaal', '2026').spread, 3) + ' / kWh kaal</span>'), html);
// Een ander rendement en een ander stilstandsverbruik: andere verliezen.
c.beOvSettings.compare.rte = 87.5; c.beOvSettings.compare.idleW = 100;
const e875 = Math.sqrt(0.875 / 0.965);
html = nette(c.actueelResultaatHtml(res, true, null));
assert(html.includes(nl(20 * (1 / e875 - 1) + 15 * (1 / 0.965 - e875) + 1.2, 1) + ' kWh × € 0,228') && html.includes('100 W × 12,0 gemeten uur') && html.includes('87,5% heen en terug'), html);
// Een rendement van 57% staat er als "57%": 0,57 × 100 is door de drijvende komma net geen heel getal en gaf "57,0%".
for (const [rte, tekst] of [[57, '57% heen en terug'], [29, '29% heen en terug'], [58, '58% heen en terug'], [87.5, '87,5% heen en terug'], [85, '85% heen en terug']]) {
  c.beOvSettings.compare.rte = rte; assert(nette(c.actueelResultaatHtml(res, true)).includes('(' + tekst), rte + ': ' + tekst);
}
delete c.beOvSettings.compare.idleW;
c.beOvSettings.compare.rte = 85;

// 7. Vanaf 2027: de correctie thuisbatterij als eigen regel en in het saldo (alleen all-in).
const dag27 = Date.parse('2027-01-05T00:00:00+01:00'), res27 = Object.assign({}, res, { bronVanaf: dag27 });
Object.assign(c, { actueelEnergieDag: () => ({ key: '2027-01-05' }) });
c.actueelDagEnergie = { scope: 'demo:2027-01-05', battery: { plus: 15, min: 20, deel: false } };
const stand = { za: { corr: { laad: 20, ont: 15 }, vast: 1, dyn: null, deel: false }, stand: null, reden: '', tot: dag27 + 36e6 };
html = nette(c.actueelResultaatHtml(res27, true, stand));
// min(1,1 × 15; 20) = 16,5 kWh × € 0,1065 = € 1,76; saldo − 5,20 + 1,76 = − 3,44.
assert(html.includes('>Correctie thuisbatterij</span>'), html);
assert(html.includes('≈ 16,5 kWh × € 0,1065<'), 'het tarief in vier decimalen: 16,5 × 0,1065 geeft het bedrag ernaast (met 0,107 kwam je op € 1,77): ' + html);
assert(html.includes('+ € 1,76'), html);
assert(html.includes('− € 3,44'), 'saldo met correctie');
assert(!nette(c.actueelResultaatHtml(res27, false, stand)).includes('Correctie thuisbatterij'), 'kaal: geen EB, dus geen correctie');
c.beOvSettings.compare.ebCorrectie = false;
assert(!nette(c.actueelResultaatHtml(res27, true, stand)).includes('Correctie thuisbatterij'), 'uitgezet');
delete c.beOvSettings.compare.ebCorrectie;

console.log('omvormerverlies: ok');
