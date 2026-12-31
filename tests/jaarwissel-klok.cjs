// 7.9: de overgang naar 2027 gaat vanzelf, ook als de pagina over middernacht open blijft: dezelfde geladen code, alleen
// de klok loopt door. Script, paginabrug (ACTUEEL_BRIDGE_CODE) en biedlijn (BID) moeten elk kwartier hetzelfde rekenen,
// ook met instellingen die nog in 2026 zijn verstuurd. Getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const NJ = Date.parse('2027-01-01T00:00:00+01:00');
let nu = NJ - 1;
class Klok extends Date { constructor(...a) { if (a.length) super(...a); else super(nu); } static now() { return nu; } }
const c = { Map, Math, Number, Array, Object, JSON, String, Date: Klok, BTW: 1.21, OPSLAG: 0.02,
  EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161, beOvSettings: { compare: {}, rates: {} } };
vm.createContext(c);
vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  function beVerliesEersteRegel('), c);
vm.runInContext(tussen('  function actueelAllin(', '  var ACTUEEL_BRIDGE_CODE ='), c);
vm.runInContext(tussen('  var ACTUEEL_BRIDGE_CODE =', '\n\n  function ') , c);
const bijna = (a, b, m) => assert(Math.abs(a - b) < 1e-9, m + ': ' + a + ' ≠ ' + b);

// De paginabrug en de biedlijn, met wat actueelStuur om 23:59 verstuurde.
const instel = () => ({ btw: 1.21, opslag: 0.02, eb: c.beJaarRegels(c.beJaarOp()).ebBtw, saldeert: c.beJaarRegels(c.beJaarOp()).saldeert, jaren: JSON.parse(JSON.stringify(c.actueelJaren())) });
const verstuurd = instel();
const brug = { Date: Klok, Number, st: verstuurd };
vm.createContext(brug);
vm.runInContext(c.ACTUEEL_BRIDGE_CODE.split('\n').filter(r => /^ function (regels|allin)\(/.test(r)).join('\n'), brug);
const bid = { Date: Klok, Number };
vm.createContext(bid);
vm.runInContext(tussen('    function displayPrice(value, direction, tariff, settings, t) {', '    function points(direction, tariff, settings)'), bid);

const oudIn = p => p * 1.21 + 0.02 + 0.11085, oudUit = p => p * 1.21 - 0.02 + 0.11085;
const nieuwIn = p => p * 1.21 + 0.02 + 0.10650, nieuwUit = p => p - 0.02 / 1.21;
function controleer(moment, t, af, terug) {
  for (const p of [-0.05, 0, 0.1]) {
    bijna(c.actueelAllin(p, false, t), af(p), moment + ' afname'); bijna(c.actueelAllin(p, true, t), terug(p), moment + ' teruglevering');
    bijna(brug.allin(p, false, t), af(p), moment + ' afname in de grafiek'); bijna(brug.allin(p, true, t), terug(p), moment + ' teruglevering in de grafiek');
    bijna(bid.displayPrice(p, 'import', { allin: true }, verstuurd, t), af(p), moment + ' bieding afname');
    bijna(bid.displayPrice(p, 'export', { allin: true }, verstuurd, t), terug(p), moment + ' bieding teruglevering');
  }
}
// Eén milliseconde voor middernacht gelden de regels van 2026, op middernacht die van 2027; zonder herladen.
controleer('23:59, nu', undefined, oudIn, oudUit);
controleer('23:59, morgen', NJ + 900000, nieuwIn, nieuwUit);
assert.equal(c.beJaarRegels(c.beJaarOp()).correctie, false, '2026: nog geen correctie thuisbatterij');
nu = NJ;
controleer('00:00, nu', undefined, nieuwIn, nieuwUit);
controleer('00:00, gisteren', NJ - 900000, oudIn, oudUit);
const j = c.beJaarRegels(c.beJaarOp());
assert.equal(j.jaar, '2027'); assert.equal(j.saldeert, false); assert.equal(j.oud, false);
assert.equal(j.correctie, true, 'de correctie thuisbatterij gaat vanzelf aan'); assert.equal(j.factor, 1.1);
assert.equal(instel().saldeert, false);

// Op 1 januari 2027 staan er nog kwartieren van 2026 in beeld: de teksten zeggen dat erbij, alleen die dag.
{
  vm.runInContext(tussen('  function actueelNootAllin() {', '  var ACTUEEL_NOOT_KAAL ='), c);
  const D = 86400000, zin = () => c.beJaarWisselTekst(), noot = () => c.actueelNootAllin();
  nu = NJ - 1; assert.equal(zin(), ''); assert(!noot().includes('1 januari'));
  nu = NJ; assert(zin().includes('regels van 2026') && zin().startsWith(' De kwartieren'), zin()); assert(noot().includes('niet meer gesaldeerd). De kwartieren van vóór 1 januari tellen met de regels van 2026'), noot());
  assert(!noot().includes('  '), 'geen dubbele spatie');
  nu = NJ + D - 1; assert(zin().includes('2026'));
  nu = NJ + D; assert.equal(zin(), ''); assert(!noot().includes('1 januari'));
  nu = Date.parse('2028-01-01T00:30:00+01:00'); assert.equal(zin(), '', '2027 en 2028 hebben dezelfde regels');
  nu = Date.parse('2026-01-01T00:30:00+01:00'); assert.equal(zin(), '');
  nu = NJ;
}

// De correctie: stroom uit het net die via de accu weer naar het net gaat, krijgt de energiebelasting terug. Geladen
// 100 kWh, 85 kWh teruggeleverd uit de accu: 1,1 × 85 = 93,5 kWh. Zon die rechtstreeks het net op gaat, telt niet mee.
const kw = c.beCorrectieKwartieren([100, 0, 0], [0, 85, 40], [100, 0, 0], [0, 85, 0]);
bijna(c.beCorrectieVolume(kw.laad, kw.ont, j.factor), 93.5, 'correctievolume');
bijna(c.beCorrectieVolume(100, 95, j.factor), 100, 'nooit meer dan er uit het net is geladen');
console.log('jaarwissel-klok: ok');
