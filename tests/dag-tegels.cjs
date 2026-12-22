// 7.8: de tegels van "Prijzen afgelopen 24 uur" (beDagTegelsReken, beDagTegelsVerlies: het omvormerverlies). Getest tegen het userscript
// zelf. Synthetische gegevens.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
// 7.9: actueelAllin rekent met de regels van het jaar (beJaarRegels, beAllin); zonder tijd die van nu. De klok staat
// in deze test op 2026, zodat de verwachte bedragen (energiebelasting 2026, met saldering) blijven kloppen.
const Klok = class extends Date { static now() { return Date.parse('2026-12-16T12:00:00Z'); } };
const c = { Map, Math, Number, Array, Object, Date: Klok, BTW: 1.21, EB: 0.11085, OPSLAG: 0.02, ACTUEEL_SALDEERT: true,
  EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161, beOvSettings: { compare: {} } };
vm.createContext(c);
vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  function beVerliesEersteRegel('), c);
vm.runInContext(tussen('  function actueelAllin(', '  var ACTUEEL_BRIDGE_CODE ='), c);
vm.runInContext(tussen('  var BE_DAGTEGEL_DREMPEL = ', '  var beDagTegels = {') + '\nthis.reken = beDagTegelsReken; this.verlies = beDagTegelsVerlies; this.bedrag = beDagTegelsBedrag; this.verkocht = beDagTegelsVerkocht; this.handel = beDagTegelsHandel;', c);
const KW = 900000, MIN = 60000, T0 = Date.parse('2026-12-15T23:00:00Z'), T1 = T0 + 24 * 3600000;
const bijna = (a, b, m) => assert(Math.abs(a - b) < 1e-9, (m || '') + ' ' + a + ' ≠ ' + b);
const allinAf = p => p * 1.21 + 0.02 + 0.11085, allinTerug = p => p * 1.21 - 0.02 + 0.11085;

// Bouwt een dag: per kwartier het netvermogen en het accuvermogen (W), één meting per minuut. Standaard 0 W.
// plan: {kwartiernummer: {po, bo}}.
function dag(plan, { tot = T1, zonder = [] } = {}) {
  const rijen = [];
  for (let t = T0; t <= tot; t += MIN) {
    if (zonder.some(([a, b]) => t > a && t < b)) continue;
    // De meting op een kwartiergrens hoort bij het kwartier dat dan begint; een sprong valt dus in de minuut ervoor.
    const k = Math.floor((t - T0) / KW), w = plan[k] || {};
    rijen.push({ t, po: w.po || 0, bo: w.bo || 0 });
  }
  return rijen;
}
const punten = rijen => rijen.map(r => ({ x: r.t, y: r.po }));
// Prijzen per kwartiernummer: {ki, ke}; standaard 0,20 en 0,10.
const prijzen = (eigen = {}, zonder = []) => start => {
  const k = Math.round((start - T0) / KW);
  return zonder.includes(k) ? null : Object.assign({ ki: 0.2, ke: 0.1 }, eigen[k]);
};
const reken = (plan, prijs, opties) => { const r = dag(plan, opties); return c.reken(punten(r), r, prijs || prijzen(), T0, T1); };
// Eén kwartier op w watt levert w / 4000 kWh, behalve de minuut waarin het vermogen naar het volgende kwartier loopt:
// daar telt het gemiddelde van beide. Met dezelfde waarde in de buurkwartieren valt dat weg; de tests hieronder
// zetten daarom blokken van gelijke kwartieren naast elkaar of rekenen de overgang mee.

// 1. Het gemiddelde is gewogen naar kWh.
// Kwartier 10 en 11: 8 kW afname tegen 0,10; kwartier 20 t/m 23: 1 kW tegen 0,30; de overgangen naar 0 W tellen half.
let u = reken({ 10: { po: 8000 }, 11: { po: 8000 }, 20: { po: 1000 }, 21: { po: 1000 }, 22: { po: 1000 }, 23: { po: 1000 } },
  prijzen({ 9: { ki: 0.1 }, 10: { ki: 0.1 }, 11: { ki: 0.1 }, 19: { ki: 0.3 }, 20: { ki: 0.3 }, 21: { ki: 0.3 }, 22: { ki: 0.3 }, 23: { ki: 0.3 } }));
// Elk blok levert precies vermogen × duur: de oploop in de minuut ervoor en de afloop in de laatste minuut heffen elkaar op.
bijna(u.importKwh, 4 + 1, 'afname');
bijna(u.gemImport, (4 * 0.1 + 1 * 0.3) / 5, 'gewogen gemiddelde');
assert.equal(u.laagsteImport, 0.1); bijna(u.laagsteImportKwh, 4 - 8 / 60 / 2, 'beide kwartieren van 0,10 samen; de oploopminuut ervoor (0,07 kWh in kwartier 9) is te weinig om mee te tellen');
assert.equal(u.hoogsteExportKwh, null);
assert.equal(u.exportKwh, 0); assert.equal(u.gemExport, null); assert.equal(u.hoogsteExport, null);
assert.equal('medImport' in u || 'medExport' in u, false, 'de mediaan is weggehaald');
assert.equal('match' in u, false, 'de koppeling aan de goedkoopste afname is weggehaald');
assert.equal(u.volledig, true);
bijna(u.gemetenMs, 24 * 3600000);
// Zonder weging zou het gemiddelde 0,20 zijn (twee kwartieren); met gelijke kWh is het dat ook.
u = reken({ 10: { po: 4000 }, 20: { po: 4000 } }, prijzen({ 9: { ki: 0.1 }, 10: { ki: 0.1 }, 19: { ki: 0.3 }, 20: { ki: 0.3 } }));
bijna(u.gemImport, 0.2, 'gelijke kWh: het gewone gemiddelde');

// 2. Afname en teruglevering apart, ook binnen één kwartier (nuldoorgang), en de uitersten alleen bij genoeg kWh.
u = reken({ 4: { po: 6000 }, 5: { po: -6000 }, 40: { po: -100 }, 50: { po: 100 } },
  prijzen({ 3: { ki: 0.12 }, 4: { ki: 0.12, ke: 0.31 }, 5: { ki: 0.5, ke: 0.31 }, 40: { ke: 0.9 }, 39: { ke: 0.9 }, 50: { ki: 0.01 }, 49: { ki: 0.01 } }));
// Kwartier 4: 6 kW, in de laatste minuut lineair naar −6 kW: de helft van die minuut is afname, de helft teruglevering.
bijna(u.importKwh, 6 * 0.25 - 6 / 60 / 2 + 6 / 60 / 4 + 0.1 * 0.25, 'afname');
bijna(u.exportKwh, 6 * 0.25 + 6 / 60 / 4 - 6 / 60 / 2 + 0.1 * 0.25, 'teruglevering');
assert.equal(u.laagsteImport, 0.12, '0,025 kWh tegen 0,01 telt niet als laagste prijs');
assert.equal(u.hoogsteExport, 0.31, '0,025 kWh tegen 0,90 telt niet als hoogste prijs');
// De kWh erbij: alleen van de kwartieren met die prijs die zelf groot genoeg zijn. Kwartier 4: veertien minuten op
// 6 kW en de helft van de laatste minuut als afname (0,025 kWh); de 0,05 kWh in de minuut ervoor (kwartier 3, ook
// 0,12) is te weinig. Kwartier 5: veertien minuten op 6 kW en de afloop naar 0 W; de 0,025 kWh export aan het eind
// van kwartier 4 (ook 0,31) is te weinig.
bijna(u.laagsteImportKwh, 14 * 6 / 60 + 6 / 60 / 4, 'kwartier 4');
bijna(u.hoogsteExportKwh, 14 * 6 / 60 + 6 / 60 / 2, 'kwartier 5');

// 3. "Inkoopprijs verkochte stroom": de gemiddelde inkoopprijs gedeeld door het rendement. Voor elke verkochte kWh
// is 1 / rendement kWh ingekocht.
u = reken({ 4: { po: 4000 }, 5: { po: 4000 }, 8: { po: 2000 }, 9: { po: 2000 }, 30: { po: -3000 }, 31: { po: -3000 } },
  prijzen({ 3: { ki: 0.3 }, 4: { ki: 0.3 }, 5: { ki: 0.3 }, 7: { ki: 0.1 }, 8: { ki: 0.1 }, 9: { ki: 0.1 }, 29: { ke: 0.4 }, 30: { ke: 0.4 }, 31: { ke: 0.4 } }));
bijna(u.exportKwh, 1.5); bijna(u.importKwh, 3); bijna(u.gemImport, (2 * 0.3 + 1 * 0.1) / 3);
let vk = c.verkocht(u.gemImport, u.exportKwh, 0.85);
bijna(vk.prijs, u.gemImport / 0.85, 'gemiddelde inkoopprijs, niet de laagste (0,10)');
assert(vk.prijs > u.gemImport, 'met verlies kost een verkochte kWh meer dan een ingekochte');
bijna(vk.ingekochtKwh, 1.5 / 0.85); bijna(vk.verkochtKwh, 1.5); bijna(vk.perKwh, 1 / 0.85); bijna(vk.inkoopprijs, u.gemImport);
bijna(vk.ingekochtKwh * vk.inkoopprijs, vk.verkochtKwh * vk.prijs, 'wat ingekocht is kost evenveel als de verkochte kWh × hun prijs');
// All-in: de gemiddelde inkoopprijs eerst omgerekend, daarna het verlies.
vk = c.verkocht(allinAf(u.gemImport), u.exportKwh, 0.85);
bijna(vk.prijs, allinAf(u.gemImport) / 0.85);
// Zonder verlies is het gewoon de gemiddelde inkoopprijs; een lager rendement maakt het duurder.
bijna(c.verkocht(0.2, 1, 1).prijs, 0.2); bijna(c.verkocht(0.2, 1, 0.5).prijs, 0.4); bijna(c.verkocht(0.2, 1, 0.5).ingekochtKwh, 2);
// Een negatieve gemiddelde inkoopprijs blijft negatief.
bijna(c.verkocht(-0.01, 2, 0.8).prijs, -0.0125);
// Niets verkocht, geen prijs of geen rendement: geen cijfer.
assert.equal(c.verkocht(0.2, 0, 0.85), null); assert.equal(c.verkocht(null, 1, 0.85), null); assert.equal(c.verkocht(NaN, 1, 0.85), null);
assert.equal(c.verkocht(0.2, 1, 0), null); assert.equal(c.verkocht(0.2, undefined, 0.85), null);
// Handelswinst: verkochte kWh × (gemiddelde exportprijs − inkoopprijs verkochte stroom), na te rekenen uit de tegels.
vk = c.verkocht(0.17, 2, 0.85);
let hw = c.handel(0.3, vk);
bijna(hw.eur, 2 * (0.3 - 0.2)); bijna(hw.kwh, 2); bijna(hw.exportprijs, 0.3); bijna(hw.inkoopprijs, 0.2);
bijna(hw.eur, 2 * 0.3 - (2 / 0.85) * 0.17, 'opbrengst min wat er voor die kWh is ingekocht');
// Verlies bij een verkoopprijs onder de inkoopprijs na verlies; precies nul op de grens.
assert(c.handel(0.19, vk).eur < 0); bijna(c.handel(0.2, vk).eur, 0);
// Zonder verlies: het gewone verschil.
bijna(c.handel(0.3, c.verkocht(0.17, 2, 1)).eur, 2 * 0.13);
// All-in met de cijfers van 16-12-2026: de verkochte stroom kostte net iets meer dan hij opbracht.
hw = c.handel(allinTerug(0.2), c.verkocht(allinAf(0.1278), 2.63, 0.85));
assert(hw.eur < 0 && hw.eur > -0.02, 'ongeveer een cent verlies: ' + hw.eur);
// Niets verkocht of geen exportprijs: geen tegel.
assert.equal(c.handel(0.3, null), null); assert.equal(c.handel(null, vk), null); assert.equal(c.handel(NaN, vk), null);

// 4. Volledig alleen met genoeg metingen en prijzen.
u = reken({ 10: { po: 4000 } }, prijzen(), { zonder: [[T0 + 2 * 3600000, T0 + 5 * 3600000]] });
bijna(u.gemetenMs, 21 * 3600000 + 2 * MIN - 2 * MIN, 'een gat van drie uur telt niet mee');
assert.equal(u.volledig, false, 'minder dan 90% gemeten');
u = reken({ 10: { po: 4000 } }, prijzen(), { zonder: [[T0 + 2 * 3600000, T0 + 4 * 3600000]] });
assert.equal(u.volledig, true, '22 van de 24 uur is genoeg');
u = reken({ 10: { po: 4000 }, 11: { po: 4000 }, 20: { po: 4000 } }, prijzen({}, [20, 19]));
bijna(u.importZonderPrijs, 1, 'kwartier zonder prijs');
bijna(u.gemImport, 0.2, 'het gemiddelde gaat over wat een prijs heeft');
assert.equal(u.volledig, false, 'een derde zonder prijs is te veel');
u = reken({ 10: { po: 4000 }, 11: { po: 4000 }, 12: { po: 4000 }, 13: { po: 4000 }, 20: { po: 1000 } }, prijzen({}, [20, 19]));
assert.equal(u.volledig, true, 'een zeventiende zonder prijs mag');
// Een kwartier waarvan alleen de inkoopprijs ontbreekt: de export telt wel.
u = reken({ 10: { po: -4000 } }, s => ({ ke: 0.25, ki: null }));
bijna(u.gemExport, 0.25); assert.equal(u.gemImport, null);
// Niets gemeten: niets, en niet volledig.
u = c.reken([], [], prijzen(), T0, T1);
assert.equal(u.volledig, false); assert.equal(u.importKwh, 0); assert.equal(u.gemImport, null);
// Metingen buiten het venster tellen niet; een meting vlak ervoor geeft het begin.
const ruim = dag({}, { tot: T1 + 3600000 }).map(r => Object.assign(r, { po: 2000 }));
u = c.reken(punten(ruim), ruim, prijzen(), T0 + 3600000, T1);
bijna(u.importKwh, 2 * 23);

// 5. Accu: laden uit het net telt tegen de inkoopprijs, laden uit zon tegen de exportprijs. Ontladen telt niet mee.
// Kwartier 8–11 (1 uur): 10 kW laden, 11 kW afname (1 kW huis). Kwartier 20–23: 2 kW laden bij 0 W net (zon).
// Kwartier 30–33: 4 kW laden bij 1 kW afname (3 kW zon). Kwartier 40–43: 6 kW ontladen. Kwartier 60–63: 5 kW
// ontladen, 3 kW teruglevering.
const blok = (van, w) => Object.fromEntries([0, 1, 2, 3].map(i => [van + i, w]));
const accuDag = Object.assign({}, blok(8, { po: 11000, bo: -10000 }), blok(20, { po: 0, bo: -2000 }), blok(30, { po: 1000, bo: -4000 }),
  blok(40, { po: 0, bo: 6000 }), blok(60, { po: -3000, bo: 5000 }));
const accuPrijs = prijzen(Object.assign({}, ...[7, 8, 9, 10, 11].map(k => ({ [k]: { ki: 0.1 } })), ...[19, 20, 21, 22, 23].map(k => ({ [k]: { ke: 0.05 } })),
  ...[29, 30, 31, 32, 33].map(k => ({ [k]: { ki: 0.3, ke: 0.08 } }))));
u = reken(accuDag, accuPrijs);
const a = u.accu;
bijna(a.laadKwh, 10 + 2 + 4);
bijna(a.netLaad, 10 + 1); bijna(a.netLaadEur, 10 * 0.1 + 1 * 0.3);
bijna(a.zonLaad, 2 + 3); bijna(a.zonLaadEur, 2 * 0.05 + 3 * 0.08);
assert.deepEqual(Object.keys(a).sort(), ['laadKwh', 'ms', 'netLaad', 'netLaadAllin', 'netLaadEur', 'ontKwh', 'zonLaad', 'zonLaadAllin', 'zonLaadEur']);
assert.equal(a.netLaadAllin, null, 'zonder jaarregels geen all-in per kwartier');
// 7.9: de verliezen in drie delen (beVerliesDelen): bij laden, bij ontladen en stilstand. model zoals beOvVerliesModel.
c.BE_ZA_RHO = 0.965;
const model = (rte, idle = 0) => ({ rte, e: Math.min(1, Math.sqrt(rte / 0.965)), idle });
const delenVan = (acc, m) => c.beVerliesDelen(acc.laadKwh, acc.ontKwh, acc.ms / 3600000, m);
assert(a.ontKwh > 0, 'deze dag ontlaadt ook: ' + a.ontKwh); bijna(a.ms, 24 * 3600000);
// Kaal, rendement 85%, stilstand 75 W: laden en ontladen tegen de gemiddelde laadprijs, stilstand tegen de inkoopprijs.
let m85 = model(0.85, 75), d85 = delenVan(a, m85), v = c.verlies(a, m85, false, 0.22);
const laadprijs = (10 * 0.1 + 1 * 0.3 + 2 * 0.05 + 3 * 0.08) / 16;
bijna(v.laadKwh, 16); bijna(v.ontKwh, a.ontKwh); bijna(v.kwh, d85.kwh); bijna(v.laadprijs, laadprijs); bijna(v.prijsAccu, laadprijs); bijna(v.prijsStil, 0.22);
bijna(d85.laad, 16 * (1 / m85.e - 1)); bijna(d85.ont, a.ontKwh * (1 / 0.965 - m85.e)); bijna(d85.stil, 1.8);
bijna(v.eurLaad, d85.laad * laadprijs); bijna(v.eurOnt, d85.ont * laadprijs); bijna(v.eurStil, 1.8 * 0.22); bijna(v.eur, v.eurLaad + v.eurOnt + v.eurStil);
assert.deepEqual(Object.keys(v).sort(), ['delen', 'eur', 'eurLaad', 'eurOnt', 'eurStil', 'kwh', 'laadKwh', 'laadprijs', 'ontKwh', 'prijsAccu', 'prijsStil'], 'geen handel of netto');
// All-in: elke laadprijs apart omgerekend (afname met opslag en energiebelasting erbij, teruglevering met opslag eraf).
v = c.verlies(a, m85, true, 0.33);
const laadAllin = (10 * allinAf(0.1) + 1 * allinAf(0.3) + 2 * allinTerug(0.05) + 3 * allinTerug(0.08)) / 16;
bijna(v.laadprijs, laadAllin); bijna(v.eur, (d85.laad + d85.ont) * laadAllin + 1.8 * 0.33); bijna(v.kwh, d85.kwh, 'de kWh hangen niet van de tariefstand af');
// Een ander rendement of stilstandsverbruik schuift het verlies; de laadprijs blijft.
v = c.verlies(a, model(0.9, 75), false, 0.22);
assert(v.delen.laad < d85.laad && v.delen.ont < d85.ont); bijna(v.delen.stil, 1.8); bijna(v.laadprijs, laadprijs);
bijna(c.verlies(a, model(0.85, 100), false, 0.22).delen.stil, 2.4);
// Zonder stilstand en zonder omzetverlies blijft alleen het verlies van de accu zelf bij ontladen over.
v = c.verlies(a, model(1, 0), false, 0.22);
assert.equal(v.delen.laad, 0); bijna(v.kwh, a.ontKwh * (1 / 0.965 - 1));
// Zonder inkoopprijs telt de stilstand tegen de laadprijs.
bijna(c.verlies(a, m85, false, null).prijsStil, laadprijs);

// 6. Grenzen van de verliestegel.
assert.equal(c.verlies(null, m85, false, 0.2), null);
// Niets geladen en niets ontladen: alleen stilstand, tegen de inkoopprijs; zonder prijs geen tegel.
v = c.verlies(reken({}).accu, m85, false, 0.2); bijna(v.kwh, 1.8); bijna(v.eur, 0.36); assert.equal(v.laadprijs, null);
assert.equal(c.verlies(reken({}).accu, m85, false, null), null, 'geen prijs');
assert.equal(c.verlies(reken({}).accu, model(0.85, 0), false, 0.2), null, 'niets verloren');
// Alleen ontladen (stroom van eerder): het ontlaadverlies telt, tegen de inkoopprijs.
v = c.verlies(reken(blok(40, { po: 0, bo: 6000 })).accu, model(0.85, 0), false, 0.2);
bijna(v.delen.laad, 0); assert(v.ontKwh > 1); bijna(v.delen.ont, v.ontKwh * (1 / 0.965 - m85.e)); bijna(v.prijsAccu, 0.2); bijna(v.eur, v.delen.ont * 0.2);
// Net onder en net boven de ondergrens van 0,05 kWh verlies (zonder stilstand: één kwartier laden op 3 en op 3,3 kW).
assert.equal(c.verlies(reken({ 8: { po: 3000, bo: -3000 } }).accu, model(0.85, 0), false, 0.2), null);
assert(c.verlies(reken({ 8: { po: 3300, bo: -3300 } }).accu, model(0.85, 0), false, 0.2));
// Meer dan een tiende van het laden zonder prijs: geen tegel; minder mag, en de prijs komt dan van de rest.
assert.equal(c.verlies(reken(accuDag, prijzen({}, [7, 8, 9, 10, 11])).accu, m85, false, 0.2), null);
v = c.verlies(reken(Object.assign({}, blok(8, { po: 11000, bo: -10000 }), { 20: { po: 3000, bo: -3000 } }), prijzen({ 8: { ki: 0.1 }, 9: { ki: 0.1 }, 10: { ki: 0.1 }, 11: { ki: 0.1 }, 7: { ki: 0.1 } }, [19, 20])).accu, model(0.85, 0), false, 0.2);
bijna(v.laadKwh, 10.75); bijna(v.laadprijs, 0.1); bijna(v.delen.laad, 10.75 * (1 / m85.e - 1));
// Alleen de exportprijs ontbreekt: laden uit het net telt, laden uit zon heeft geen prijs.
v = c.verlies(reken(accuDag, s => ({ ki: 0.2, ke: null })).accu, m85, false, 0.2);
assert.equal(v, null, 'vijf van de zestien kWh (zon) zonder prijs is te veel');
// Een meting zonder accuvermogen telt niet mee voor de accu, wel voor het net.
const half = dag(accuDag).map(r => (r.t < T0 + 6 * 3600000 ? { t: r.t, po: r.po } : r));
u = c.reken(punten(half), half, accuPrijs, T0, T1);
bijna(u.accu.laadKwh, 4, 'alleen het laden na zes uur'); bijna(u.importKwh, 11 + 1);
// De afname en teruglevering met een prijs staan apart van de totalen.
u = reken({ 10: { po: 4000 }, 11: { po: 4000 }, 20: { po: 4000 }, 30: { po: -2000 } }, prijzen({}, [20, 19]));
bijna(u.geprijsdeImportKwh, 2); bijna(u.importKwh, 3); bijna(u.geprijsdeExportKwh, 0.5);

// 7. Bedragen omrekenen: all-in is per kWh een vaste omrekening, dus via het gemiddelde is exact.
bijna(c.bedrag(10 * 0.1 + 5 * 0.3, 15, false, true), 10 * allinAf(0.1) + 5 * allinAf(0.3));
bijna(c.bedrag(10 * 0.1 + 5 * 0.3, 15, true, true), 10 * allinTerug(0.1) + 5 * allinTerug(0.3));
assert.equal(c.bedrag(2.5, 15, false, false), 2.5); assert.equal(c.bedrag(0, 0, false, true), 0);
// En dus ook voor gemiddelde en uitersten: de volgorde van prijzen blijft gelijk.
assert(allinAf(0.1) < allinAf(0.3) && allinTerug(0.1) < allinTerug(0.3));

// 7.9: all-in per kwartier, met de regels van het jaar van dat kwartier. De eerste helft van het venster telt hier
// als 2026 (met saldering), de tweede als 2027 (zonder saldering, met de correctie thuisbatterij).
{
  const j26 = c.beJaarRegels('2026'), j27 = c.beJaarRegels('2027'), half = T0 + 48 * KW, regels = t => (t < half ? j26 : j27);
  // Twee kwartieren afname van 4 kW (1 kWh) voor en na de grens, twee kwartieren teruglevering van 4 kW voor en na.
  const plan = {}; [10, 11, 60, 61].forEach(k => { plan[k] = { po: 4000 }; }); [20, 21, 70, 71].forEach(k => { plan[k] = { po: -4000 }; });
  // Ook de kwartieren ernaast krijgen die prijs: de minuut waarin het vermogen op- en afloopt valt daar deels in.
  const eigen = {}; [[9, 12, 'ki', 0.10], [59, 62, 'ki', 0.30], [19, 22, 'ke', 0.20], [69, 72, 'ke', 0.30]].forEach(([a, b, veld, p]) => { for (let k = a; k <= b; k++) eigen[k] = { [veld]: p }; });
  const pr = prijzen(eigen);
  const r = dag(plan), ja = c.reken(punten(r), r, pr, T0, T1, regels), nee = c.reken(punten(r), r, pr, T0, T1);
  assert.equal(nee.allin, undefined); bijna(ja.gemImport, nee.gemImport, 'kaal verandert niet'); bijna(ja.gemImport, 0.2, 'kaal gemiddelde', 1e-3);
  bijna(ja.allin.gemImport, (c.beAllin(0.10, false, j26) + c.beAllin(0.30, false, j27)) / 2, 'afname all-in per jaar', 1e-3);
  bijna(ja.allin.gemExport, (c.beAllin(0.20, true, j26) + c.beAllin(0.30, true, j27)) / 2, 'teruglevering all-in per jaar', 1e-3);
  // Kaal is 0,30 de hoogste exportprijs; all-in is dat de 0,20 van 2026, want die krijgt btw en energiebelasting terug.
  assert(c.beAllin(0.20, true, j26) > c.beAllin(0.30, true, j27), 'uitgangspunt van deze test');
  bijna(ja.hoogsteExport, 0.30); bijna(ja.allin.hoogsteExport, c.beAllin(0.20, true, j26)); assert(Math.abs(ja.allin.hoogsteExportKwh - 2) < 0.05, 'de kWh bij die prijs: ' + ja.allin.hoogsteExportKwh);
  bijna(ja.allin.laagsteImport, c.beAllin(0.10, false, j26));
  // De energiebelasting onder de correctie: alleen over de afname van 2027, gemiddeld over alle afname.
  bijna(ja.allin.corr.eb, j27.ebBtw / 2, 'de helft van de afname valt in 2027', 1e-3); assert.equal(ja.allin.corr.factor, j27.factor);
  assert.equal(c.reken(punten(r), r, pr, T0, T1, () => j26).allin.corr, null, 'in 2026 geen correctie');
  // Een venster in één jaar geeft hetzelfde als de vaste omrekening.
  const een = c.reken(punten(r), r, pr, T0, T1, () => j26);
  bijna(een.allin.gemImport, c.beAllin(een.gemImport, false, j26), 'één jaar: vaste omrekening', 1e-9); bijna(een.allin.gemExport, c.beAllin(een.gemExport, true, j26), 'idem teruglevering', 1e-9);
  // Inkoopprijs verkochte stroom met de correctie: (inkoop − k × EB) / rendement, k = min(factor × rendement, 1).
  const zonder = c.verkocht(0.30, 4, 0.85), met = c.verkocht(0.30, 4, 0.85, { eb: 0.10, factor: 1.1 });
  bijna(zonder.prijs, 0.30 / 0.85); assert.equal(zonder.eraf, 0); bijna(met.eraf, Math.min(1.1 * 0.85, 1) * 0.10); bijna(met.prijs, (0.30 - 0.935 * 0.10) / 0.85);
  bijna(c.verkocht(0.30, 4, 0.95, { eb: 0.10, factor: 1.1 }).eraf, 0.10, 'k is hooguit 1');
  assert.equal(c.verkocht(0.30, 4, 0.85, null).eraf, 0); assert.equal(c.verkocht(0.30, 4, 0.85, { eb: 0, factor: 1.1 }).eraf, 0);
  // Verliezen all-in: de laadkosten per kwartier omgerekend, niet het gemiddelde met de regels van nu.
  const laad = {}; [10, 60].forEach(k => { laad[k] = { po: 4000, bo: -4000 }; });
  const rl = dag(laad), ul = c.reken(punten(rl), rl, pr, T0, T1, regels);
  assert(Math.abs(ul.accu.netLaadAllin - ul.accu.netLaad / 2 * (c.beAllin(0.10, false, j26) + c.beAllin(0.30, false, j27))) < 2e-2, 'laadkosten all-in per jaar: ' + ul.accu.netLaadAllin);
  const vl = c.verlies(ul.accu, model(0.85, 75), true, 0.3); bijna(vl.laadprijs, ul.accu.netLaadAllin / ul.accu.netLaad, 'verlies tegen de laadprijs per kwartier');
  bijna(c.verlies(ul.accu, model(0.85, 75), false, 0.2).laadprijs, ul.accu.netLaadEur / ul.accu.netLaad, 'kaal ongewijzigd');
}

// 7.9 (22-12-2026): wisselt de accu binnen één paar metingen van laden naar ontladen, dan tellen beide delen. Het
// gemiddelde van het paar liet ze tegen elkaar wegvallen. Elke minuut om en om 3 kW laden en ontladen: in elk paar
// de helft van de tijd laden (gemiddeld 1,5 kW) en de helft ontladen, dus 0,75 kW × 24 uur = 18 kWh elk.
{
  const rijen = [];
  for (let t = T0, n = 0; t <= T1; t += MIN, n++) rijen.push({ t, po: 0, bo: n % 2 ? 3000 : -3000 });
  const w = c.reken(punten(rijen), rijen, prijzen(), T0, T1);
  bijna(w.accu.laadKwh, 18, 'laden bij wisselend teken'); bijna(w.accu.ontKwh, 18, 'ontladen bij wisselend teken');
  // Ook de afname die bij het laden hoort wordt zo gesplitst: 2 kW afname en 2 kW teruglevering om en om.
  const net = rijen.map((r, n) => ({ t: r.t, po: n % 2 ? -2000 : 2000, bo: n % 2 ? 3000 : -3000 }));
  const v = c.reken(punten(net), net, prijzen(), T0, T1);
  assert(v.accu.netLaad > 0 && v.accu.netLaad <= v.accu.laadKwh + 1e-9, 'laden uit het net blijft binnen het laden: ' + v.accu.netLaad);
  // Zonder tekenwissel verandert er niets: 2 kW laden, een heel uur.
  const vast = dag({ 40: { bo: -2000 }, 41: { bo: -2000 }, 42: { bo: -2000 }, 43: { bo: -2000 } });
  bijna(c.reken(punten(vast), vast, prijzen(), T0, T1).accu.laadKwh, 2, 'gewoon laden');
}
console.log('dag-tegels ok');
