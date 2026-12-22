// 7.9: de Fact(uur)checker saldeert vanaf 1 januari 2027 niet meer (model). Aanleiding (review 22-12-2026): het model
// saldeerde ook de teruglevering van 2027 en keurde daarmee een juiste factuur af. Getest tegen het userscript zelf,
// met verzonnen dagen.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(process.argv[2] || __dirname + '/../Balansenergie-All-in.user.js', 'utf8');
const a = bron.indexOf('  function instellingen() {'), b = bron.indexOf('  // Posten van de factuur, in gewone taal', a);
assert(a > 0 && b > a, 'ankers');
const c = { JSON, Number, Object, Math, Date, OPSLAG: 0.019965, localStorage: { getItem: () => null } };
vm.createContext(c); vm.runInContext(bron.slice(a, b) + '\nthis.model = model;', c);
const bijna = (x, y, m, e = 1e-9) => assert(Math.abs(x - y) < e, m + ': ' + x + ' ≠ ' + y);
const EB26 = 0.09161 * 1.21, EB27 = 0.08802 * 1.21, EB25 = 0.10154 * 1.21;
// Elke dag van [van, tot): afname, teruglevering en zonopwek in kWh.
function dagen(van, tot, per) {
  const uit = [];
  for (let d = new Date(van + 'T12:00:00Z'); d.toISOString().slice(0, 10) < tot; d.setUTCDate(d.getUTCDate() + 1)) uit.push(Object.assign({ d: d.toISOString().slice(0, 10), pvBekend: true }, per(d.toISOString().slice(0, 10))));
  return uit;
}
const model = (van, tot, per) => c.model({ periode: { van, tot } }, { dagen: dagen(van, tot, per), maanden: {} });

// 1. December 2026 en januari 2027, elke dag 20 kWh afname en 15 kWh teruglevering uit de zon. Alleen december wordt
// gesaldeerd: 31 × (20 − 15) = 155 kWh belast tegen het tarief van 2026; januari 31 × 20 = 620 kWh tegen dat van 2027.
let M = model('2026-12-01', '2027-02-01', () => ({ imp: 20, exp: 15, pv: 15 }));
bijna(M.credit, 465, 'alleen de teruglevering van 2026 wordt gesaldeerd'); bijna(M.belastbaar, 775, 'belaste kWh');
bijna(M.ren, 465, 'duurzaam: alleen 2026'); bijna(M.non, 0, 'overig');
bijna(M.tijdKwh['2026'], 155, '2026'); bijna(M.tijdKwh['2027'], 620, '2027'); bijna(M.werkelijkKwh['2026'], 155, 'werkelijk 2026'); bijna(M.werkelijkKwh['2027'], 620, 'werkelijk 2027');
bijna(M.ebTijd, 155 * EB26 + 620 * EB27, 'energiebelasting'); bijna(M.ebWerk, M.ebTijd, 'beide verdelingen gelijk'); assert.equal(M.na2027, true);
assert(Math.abs(M.ebTijd - 83.21) < 0.005, 'ongeveer € 83,21: ' + M.ebTijd);
// De teruglevering van 2027 vult geen saldeerruimte van 2026 op, en de afname van 2027 maakt die ruimte niet groter.
M = model('2026-12-01', '2027-02-01', d => (d < '2027' ? { imp: 10, exp: 30, pv: 30 } : { imp: 40, exp: 50, pv: 50 }));
bijna(M.credit, 310, 'hooguit de afname van 2026'); bijna(M.belastbaar, 31 * 40, 'alle afname van 2027 belast'); bijna(M.tijdKwh['2026'], 0, 'niets belast in 2026');
// Overig (netstroom via de accu): hooguit 5.000 kWh, alleen uit de dagen tot en met 2026.
M = model('2026-12-01', '2027-02-01', d => (d < '2027' ? { imp: 300, exp: 200, pv: 0 } : { imp: 300, exp: 200, pv: 0 }));
bijna(M.non, 6200, 'overig alleen 2026'); bijna(M.nonMee, 5000, 'plafond'); bijna(M.credit, 5000, 'saldering'); bijna(M.belastbaar, 9300 - 5000 + 9300, 'belast');

// 2. Een periode helemaal vóór 2027 rekent zoals voorheen: saldering over alles, tijdsevenredig over de jaren.
M = model('2025-11-01', '2026-11-01', () => ({ imp: 20, exp: 15, pv: 15 }));
bijna(M.credit, 365 * 15, 'saldering 2025/2026'); bijna(M.belastbaar, 365 * 5, 'belast'); assert.equal(M.na2027, false);
bijna(M.ebTijd, 365 * 5 * (61 * EB25 + 304 * EB26) / 365, 'tijdsevenredig zoals voor 7.9'); bijna(M.tijdKwh['2025'], 5 * 61, '2025'); bijna(M.tijdKwh['2026'], 5 * 304, '2026');
// Werkelijk verbruik per jaar: alle teruglevering in 2026, dus 2025 draagt zijn hele afname.
M = model('2025-11-01', '2026-11-01', d => (d < '2026' ? { imp: 20, exp: 0, pv: 0 } : { imp: 20, exp: 10, pv: 10 }));
bijna(M.werkelijkKwh['2025'], 61 * 20, 'werkelijk 2025'); bijna(M.werkelijkKwh['2026'], 304 * 10, 'werkelijk 2026');

// 3. Een periode helemaal in 2027: niets gesaldeerd.
M = model('2027-02-01', '2027-03-01', () => ({ imp: 20, exp: 15, pv: 15 }));
bijna(M.credit, 0, 'geen saldering'); bijna(M.belastbaar, 560, 'alles belast'); bijna(M.ebTijd, 560 * EB27, 'energiebelasting 2027'); bijna(M.ebWerk, 560 * EB27, 'werkelijk');
console.log('factuur-saldering: ok');
