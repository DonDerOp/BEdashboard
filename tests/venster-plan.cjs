// 7.9: het beste plan achteraf over de afgelopen 24 uur (beOptVenster, beOptVensterMarkt) en de tegel "Gemiste
// handel" (beDagTegelsGemist). Synthetische metingen; getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const c = { BE_ZA_RHO: 0.965, BTW: 1.21, OPSLAG: 0.02, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161,
  beOvSettings: { compare: { rte: 85 } }, document: { addEventListener() {} }, window: {}, BE_ACCU_BALANS_KEY: 'be_accu_balans_v1',
  localStorage: { getItem: () => null, setItem() {} }, beNativeFetch: () => Promise.resolve({ ok: false }),
  // Het vaste tarief doet hier niet mee: beOvVandaag geeft de kwartieren ook zonder.
  beOvCmpTarief: () => null };
vm.createContext(c);
vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
vm.runInContext(tussen('  function beOvDate(', '  function beOvDays('), c);
vm.runInContext(tussen('  function beOvKwartierGeldig(', '  // De rekenwijze die bij de instellingen hoort'), c);
vm.runInContext(tussen('  function beOvMethode(', '\n  // '), c);
vm.runInContext(tussen('  function beOvDagVerlies(', '  // Day-ahead-prijzen per dag'), c);
vm.runInContext(tussen('  function beOvKwartierPrijzen(', '  // Eén dag zonder accu per kwartier'), c);
vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  function beVerliesEersteRegel('), c);
vm.runInContext(tussen('  var beOvGeldFmt =', '  // Het verschil door de accu in woorden'), c);
vm.runInContext(tussen('  var beOvTijd =', '  function beOvKwartierHtml('), c);
vm.runInContext(tussen('  var beOvDatum =', '  // De dagstand voor Actueel'), c);
vm.runInContext(tussen('  // 7.9: achteraf het beste plan voor één dag', '  // Tarieven en verliezen: het instelvenster.'), c);
vm.runInContext(tussen('  function beDagTegelsGetal(', '  function beDagTegelsToon('), c);
vm.runInContext(tussen('  function beDagTegelsGemist(', '  // Rekent het plan voor het venster'), c);
const bijna = (a, b, m, marge = 1e-6) => assert(Math.abs(a - b) < marge, (m || '') + ' ' + a + ' ≠ ' + b);
const K = 900000, MIN = 60000, T = 96;
// Het venster begint niet om middernacht: 8-12-2026 13:15 tot 9-12-2026 13:15.
const VAN = Date.parse('2026-12-08T13:15:00+01:00'), TOT = VAN + T * K;
const cmp = { rte: 85, idleW: 75, pvEff: 97, meting: 'omvormer', verlies: 'meting', accuKwh: 10, accuKw: 5, accuMin: 5 };
const st = (extra) => ({ compare: Object.assign({}, cmp, extra), rates: { '2026': 0.09161, '2027': 0.08802 } });
// Een meting per minuut, van tien minuten voor het venster tot tien minuten erna. f(t) geeft {l, p, bo, s}; de
// netmeter volgt daaruit (verbruik + stilstand − zon − ontladen, met bo aan de accuklemmen).
const model = c.beOvVerliesModel(cmp);
function metingen(f, van = VAN - 10 * MIN, tot = TOT + 10 * MIN) {
  const uit = [];
  for (let t = van; t <= tot; t += MIN) {
    const m = Object.assign({ l: 1000, p: 0, bo: 0, s: 50 }, f ? f(t) : null);
    const accu = m.bo < 0 ? m.bo / model.e : m.bo * model.e;   // wisselstroomkant: laden vraagt meer, ontladen levert minder
    uit.push({ t, s: m.s, l: m.l, p: m.p, g: 0, bo: m.bo, po: m.l + model.idle - m.p * model.pv - accu });
  }
  return uit;
}
// Prijzen kaal: de eerste zes uur van het venster goedkoop, de laatste zes duur.
const daPrijs = (ms) => { const n = (ms - VAN) / K; return n < 24 ? 0.05 : n >= 72 ? 0.40 : 0.20; };
const onbalans = {}, rijen = [];
for (let n = -4; n < T + 4; n++) {
  const s = VAN + n * K, p = daPrijs(Math.min(Math.max(s, VAN), TOT - K));
  onbalans[s] = { ki: p + 0.01, ke: p - 0.01, klaar: true };
  rijen.push({ start: s, end: s + K, marktImport: 'onbalans', marktExport: 'onbalans', ki: p + 0.01, ke: p - 0.01, dayAheadState: 'none', splitImport: null, carried: false });
}
const opties = (extra) => Object.assign({ st: st(), id: 'test', klaar: null, da: daPrijs, onbalans, rijen }, extra);

// 1. Een accu die stilstaat: het huis neemt per kwartier 0,25 kWh af, het plan laadt goedkoop en ontlaadt duur.
let r = c.beOptVenster(metingen(), VAN, TOT, opties());
assert.equal(r.ok, true); assert.equal(r.volledig, true); assert.equal(r.meting, 'omvormer');
assert.equal(r.kwartieren.length, T); assert.equal(r.kwartieren[0].t, VAN); assert.equal(r.kwartieren[T - 1].t, TOT - K);
assert.deepEqual({ ...r.venster }, { vanaf: VAN, tot: TOT });
assert.equal(r.jaar, '2026'); assert.equal(r.kwh, 10); assert.equal(r.kw, 5);
r.kwartieren.forEach(k => bijna(k.huis, 0.25, 'huis per kwartier', 1e-9));
bijna(r.start.soc, 0.5, 'de gemeten lading aan het begin'); assert.equal(r.start.gemeten, true);
bijna(r.eind.echt, 0.5, 'de accu stond stil');
// De werkelijke uren: 96 kwartieren × (0,25 + stilstand), in hele Wh zoals de kwartierdata, tegen de onbalansprijs
// van Actueel, all-in.
const j26 = c.beJaarRegels('2026'), idle = 75 / 4000, perKw = Math.round((0.25 + idle) * 1000) / 1000;
let verwacht = 0;
for (let n = 0; n < T; n++) verwacht += perKw * c.beAllin(daPrijs(VAN + n * K) + 0.01, false, j26);
bijna(r.echt.kosten, verwacht, 'werkelijke kosten tegen de prijzen van Actueel', 1e-6);
assert(r.markt && r.markt.oi && !r.markt.da, 'alles op onbalans');
bijna(r.markt.oi.kwh, T * (0.25 + idle), 'volume op onbalans', 0.05);
assert(r.gemist > 0.5, 'er viel iets te halen: ' + r.gemist); assert(r.max > 0.5); bijna(r.gemist, r.gemistMarkt + r.gemistMoment, 'gemist = markt + moment', 1e-9);
assert(r.som.plan.laadKwh > 1 && r.som.plan.huisKwh > 1, 'het plan laadt goedkoop en laat het huis in de dure uren uit de accu leven'); bijna(r.som.echt.laadKwh, 0, 'werkelijk niet geladen');
// Hetzelfde als beOptimaal rechtstreeks met dezelfde kwartieren.
const dag = { t: VAN, gi: [], ge: [], bc: [], bd: [] }, P = { da: [], oi: [], oe: [] };
for (let n = 0; n < T; n++) {
  dag.gi.push(Math.round((0.25 + idle) * 1000)); dag.ge.push(0); dag.bc.push(0); dag.bd.push(0);
  const p = daPrijs(VAN + n * K); P.da.push(p); P.oi.push(p + 0.01); P.oe.push(p - 0.01);
}
const recht = c.beOptimaal(dag, Array(T).fill(0.25), Array(T).fill(0), P, { kwh: 10, kw: 5, min: 0.05, jaar: '2026', model, soc0: 0.5, markt: null });
bijna(r.plan.kosten, recht.plan.kosten, 'zelfde plan als beOptimaal rechtstreeks', 1e-6); bijna(r.max, recht.max, 'zelfde maximum', 1e-6);

// 2. De accu deed iets: twee uur laden met 2 kW (accuklemmen) in het goedkope deel, twee uur ontladen in het dure.
const actief = (t) => { const n = (t - VAN) / K; return n >= 4 && n < 12 ? { bo: -2000 } : n >= 80 && n < 88 ? { bo: 2000 } : null; };
r = c.beOptVenster(metingen(actief), VAN, TOT, opties());
assert.equal(r.ok, true);
bijna(r.som.echt.laadKwh, 4 / model.e, 'werkelijk geladen aan de wisselstroomkant', 0.05);
assert(r.som.echt.ontKwh > 1.5, 'werkelijk naar het net ontladen: ' + r.som.echt.ontKwh);
bijna(r.eind.echt, 0.5 + (4 - 4 / 0.965) / 10, 'lading aan het eind uit de accutellers', 0.005);
assert(r.gemist >= -1e-6, 'het plan is minstens zo goed als de werkelijke sturing op dezelfde markten');
assert(r.opbrengst > 0, 'de werkelijke sturing leverde iets op: ' + r.opbrengst); assert(r.score > 0 && r.score <= 1.0001);

// 3. Wat er kan ontbreken.
assert.deepEqual({ ...c.beOptVenster(metingen(null, VAN + 3600000), VAN, TOT, opties()) }, { ok: false, reden: 'data' }, 'het eerste uur ontbreekt');
assert.deepEqual({ ...c.beOptVenster(metingen().filter(m => m.t < VAN + 40 * K || m.t > VAN + 44 * K), VAN, TOT, opties()) }, { ok: false, reden: 'data' }, 'een gat van een uur');
assert.equal(c.beOptVenster(metingen().filter(m => (m.t / MIN) % 3 === 0), VAN, TOT, opties()).ok, true, 'een meting per drie minuten is genoeg');
assert.deepEqual({ ...c.beOptVenster([], VAN, TOT, opties()) }, { ok: false, reden: 'data' });
assert.deepEqual({ ...c.beOptVenster(metingen(), VAN + 1000, TOT, opties()) }, { ok: false, reden: 'data' }, 'geen heel kwartier');
assert.deepEqual({ ...c.beOptVenster(metingen(), VAN, TOT, opties({ da: ms => (ms === VAN + 10 * K ? null : 0.2) })) }, { ok: false, reden: 'prijs' });
assert.deepEqual({ ...c.beOptVenster(metingen(), VAN, TOT, opties({ da: null })) }, { ok: false, reden: 'prijs' });
assert.equal(c.beOptVenster(metingen(), VAN, TOT, opties({ st: st({ accuKwh: null }) })).reden, 'capaciteit');
// Over de jaarwisseling: elk kwartier met de regels van zijn eigen jaar (2026 met saldering, 2027 zonder en met de
// correctie thuisbatterij).
const NJ = Date.parse('2026-12-31T13:15:00+01:00'), j27 = c.beJaarRegels('2027');
const rj = c.beOptVenster(metingen(null, NJ - 10 * MIN, NJ + T * K + 10 * MIN), NJ, NJ + T * K, opties({ da: () => 0.2, onbalans: {}, rijen: null }));
assert.equal(rj.ok, true); assert.deepEqual([...rj.jaren], ['2026', '2027']); assert.equal(rj.jaar, '2026'); assert.equal(rj.regelsEind.oud, false);
const middernacht = (Date.parse('2027-01-01T00:00:00+01:00') - NJ) / K;
rj.kwartieren.forEach((k, n) => {
  const j = n < middernacht ? j26 : j27;
  bijna(k.pda, c.beAllin(0.2, false, j), 'afnemen in kwartier ' + n, 1e-12); bijna(k.pdx, c.beAllin(0.2, true, j), 'terugleveren in kwartier ' + n, 1e-12);
});
assert(rj.kwartieren[0].pdx - rj.kwartieren[T - 1].pdx > 0.1, 'terugleveren levert in 2027 veel minder op (geen energiebelasting en btw terug)');
// De correctie telt alleen over de kwartieren van 2027: wat het plan in 2026 laadde, doet niet mee.
const duurNa = c.beOptVenster(metingen(null, NJ - 10 * MIN, NJ + T * K + 10 * MIN), NJ, NJ + T * K, opties({ da: ms => (ms < NJ + 30 * K ? 0.01 : ms >= NJ + 60 * K && ms < NJ + 80 * K ? 0.9 : 0.3), onbalans: {}, rijen: null }));
assert(duurNa.som.plan.laadKwh > 3 && duurNa.som.plan.ontKwh > 0.5, 'laadt in 2026, ontlaadt in 2027');
{
  let laad27 = 0, ont27 = 0, laad26 = 0;
  duurNa.kwartieren.forEach((k, n) => { const l = Math.min(k.plan.imp, k.plan.x), u = Math.min(k.plan.exp, k.plan.y); if (n < middernacht) laad26 += l; else { laad27 += l; ont27 += u; } });
  assert(laad26 > 1, 'er is in 2026 geladen: ' + laad26);
  bijna(duurNa.plan.corrKwh, Math.max(0, Math.min(j27.factor * ont27, laad27)), 'correctie alleen over 2027', 1e-9);
}
const beideNa = c.beOptVenster(metingen(null, NJ - 10 * MIN, NJ + T * K + 10 * MIN), NJ, NJ + T * K, opties({ da: ms => (ms >= NJ + 50 * K && ms < NJ + 60 * K ? 0.01 : ms >= NJ + 70 * K && ms < NJ + 85 * K ? 0.9 : 0.3), onbalans: {}, rijen: null }));
assert(beideNa.plan.corrKwh > 0.5, 'laden en ontladen in 2027: wel correctie: ' + beideNa.plan.corrKwh);
// Tot precies middernacht op oudejaarsavond is het nog één jaar; vanaf middernacht het nieuwe.
const OJ = Date.parse('2027-01-01T00:00:00+01:00');
assert.equal(c.beOptVenster(metingen(null, OJ - T * K - 10 * MIN, OJ + 10 * MIN), OJ - T * K, OJ, opties({ da: () => 0.2, onbalans: {}, rijen: null })).jaar, '2026');
assert.equal(c.beOptVenster(metingen(null, OJ - 10 * MIN, OJ + T * K + 10 * MIN), OJ, OJ + T * K, opties({ da: () => 0.2, onbalans: {}, rijen: null })).jaar, '2027');
// Onbalansprijzen die ontbreken of nog voorlopig zijn: wel een uitkomst, maar niet volledig.
const gat = Object.assign({}, onbalans); delete gat[VAN + 5 * K]; gat[VAN + 6 * K] = { ki: 0.1, ke: 0.1, klaar: false }; gat[VAN + 7 * K] = { ki: 99, ke: 0.1, klaar: true };
const gatOnbalans = gat;   // verderop heet in een blok iets anders ook gat
r = c.beOptVenster(metingen(), VAN, TOT, opties({ onbalans: gat }));
assert.equal(r.ok, true); assert.equal(r.volledig, false); assert.equal(r.prijsMis, 3, 'geen prijs, een voorlopige en een onmogelijke');
// De tegel (alleenHeel) zoekt dan niet: zelfde melding, zonder plan. Zonder capaciteit blijft de reden 'capaciteit'.
{
  const kort = c.beOptVenster(metingen(), VAN, TOT, opties({ onbalans: gat, alleenHeel: true }));
  assert.deepEqual(JSON.parse(JSON.stringify(kort)), { ok: false, reden: 'onbalans', prijsMis: 3, aantal: T, venster: { vanaf: VAN, tot: TOT } });
  assert.equal(c.beDagTegelsGemist(kort).uitleg, c.beDagTegelsGemist(r).uitleg); assert.equal(c.beDagTegelsGemist(kort).waarde, '—');
  assert(c.beDagTegelsGemist(kort).uitleg.includes('van 3 van de 96 kwartieren ontbreekt de onbalansprijs'));
  assert.equal(c.beOptVenster(metingen(), VAN, TOT, opties({ alleenHeel: true })).volledig, true, 'met alle prijzen gewoon het plan');
  assert.equal(c.beOptVenster(metingen(), VAN, TOT, opties({ onbalans: gat, alleenHeel: true, st: st({ accuKwh: 0 }) })).reden, 'capaciteit');
}
// Zonder verbruiksmeting: netmeter − accu ('net'), en zon terugregelen kan dan niet.
r = c.beOptVenster(metingen().map(m => ({ t: m.t, s: m.s, po: m.po, bo: m.bo })), VAN, TOT, opties());
assert.equal(r.ok, true); assert.equal(r.meting, 'net'); r.kwartieren.forEach(k => bijna(k.huis, 0.25, 'net: zelfde huis', 1e-6));
// Zonder gemeten lading: afgeleid uit het verloop, zoals op de pagina per dag.
r = c.beOptVenster(metingen().map(m => Object.assign({}, m, { s: null })), VAN, TOT, opties());
assert.equal(r.ok, true); assert.equal(r.start.gemeten, false);
// Een lading die alleen ver van het begin is gemeten, telt niet.
r = c.beOptVenster(metingen().map(m => Object.assign({}, m, { s: Math.abs(m.t - VAN) < 6 * MIN ? null : 80 })), VAN, TOT, opties());
assert.equal(r.start.gemeten, false);
// Zonder de prijzen van Actueel: de werkelijke uren tegen de prijzen van het plan.
r = c.beOptVenster(metingen(), VAN, TOT, opties({ rijen: [] }));
assert.equal(r.ok, true); assert.equal(r.markt, null); bijna(r.gemistMarkt, 0, 'geen marktkeuze te beoordelen', 1e-9);

// 4. De markten uit de rijen van Actueel.
const gi = [1000, 300, 800, 0, 500, 400], ge = [0, 0, 0, 600, 0, 0];
const rij = (n, o) => Object.assign({ start: VAN + n * K, end: VAN + (n + 1) * K, marktImport: 'onbalans', marktExport: 'onbalans', ki: 0.2, ke: 0.1, dayAheadState: 'none', splitImport: null, carried: false }, o);
let m = c.beOptVensterMarkt([
  rij(0, { marktImport: 'Dynamisch + aFRR', dayAheadState: 'planned', ki: 0.1, splitImport: { soort: 'afrr', planW: 2000, dyn: 0.1, boven: 0.3 } }),
  rij(1, { marktImport: 'Dynamisch', dayAheadState: 'planned', ki: 0.12, splitImport: { soort: 'onbalans', planW: 4000, dyn: 0.12, boven: null } }),
  rij(2, { marktImport: 'aFRR', ki: 0.25 }),
  rij(3, { marktExport: 'aFRR', ke: 0.5 }),
  rij(4, { marktImport: 'Dynamisch', dayAheadState: 'planned', ki: 0.11 }),
  rij(5, { carried: true })
], VAN, gi, ge);
assert.equal(m.t, VAN); assert.equal(m.volledig, false, 'kwartier 5 heeft alleen een doorgeschoven rij');
assert.deepEqual([...m.da], [500, 300, 0, 0, 500, 0]); assert.deepEqual([...m.dap], [10000, 12000, null, null, 11000, null]);
assert.deepEqual([...m.ai], [500, 0, 800, 0, 0, 0]); assert.deepEqual([...m.aip], [30000, null, 25000, null, null, null]);
assert.deepEqual([...m.oi], [0, 0, 0, 0, 0, 0]); assert.deepEqual([...m.oe], [0, 0, 0, 0, 0, 0]);
assert.deepEqual([...m.ae], [0, 0, 0, 600, 0, 0]); assert.deepEqual([...m.aep], [null, null, null, 50000, null, null]);
assert.equal(c.beOptMarktGeldig(m, VAN, 6), true, 'dezelfde vorm als beOptMarkt');
assert.equal(c.beOptVensterMarkt([], VAN, gi, ge), null); assert.equal(c.beOptVensterMarkt(null, VAN, gi, ge), null);
assert.equal(c.beOptVensterMarkt([rij(40)], VAN, gi, ge), null, 'geen enkele rij in het venster');
// Een prijs die niet kan: het volume blijft, de prijs niet (beOptimaal telt het dan tegen de prijs van het plan).
m = c.beOptVensterMarkt([rij(0, { ki: 99 })], VAN, [1000], [0]); assert.deepEqual([...m.oi], [1000]); assert.deepEqual([...m.oip], [null]);
assert.equal(m.volledig, false, 'een volume zonder prijs maakt de opgave onvolledig');
assert.equal(c.beOptVensterMarkt([rij(0, { ki: 99 })], VAN, [2], [0]).volledig, true, 'een paar Wh zonder prijs niet');
// Een ingepland kwartier met aFRR-afname boven het plan kost meer dan alles op day-ahead.
r = c.beOptVenster(metingen(), VAN, TOT, opties({ rijen: rijen.map((x, n) => n === 10 ? Object.assign({}, x, { marktImport: 'Dynamisch + aFRR', dayAheadState: 'planned', splitImport: { soort: 'afrr', planW: 400, dyn: 0.05, boven: 0.9 } }) : x) }));
assert(r.markt.da && r.markt.ai, 'day-ahead en aFRR in de markten'); bijna(r.markt.da.kwh, 0.1, 'het plan van 400 W', 1e-9); bijna(r.markt.ai.kwh, 0.25 + idle - 0.1, 'de rest op aFRR', 2e-3);

// 5. De tegel.
assert.equal(c.beDagTegelsGemist(null), null);
for (const [reden, tekst] of [['data', 'metingen van de volle 24 uur'], ['prijs', 'day-ahead-prijzen'], ['capaciteit', 'capaciteit van je accu']]) {
  const t = c.beDagTegelsGemist({ ok: false, reden }); assert.equal(t.waarde, '—'); assert.equal(t.klein, ''); assert(t.uitleg.includes(tekst), reden);
}
let tegel = c.beDagTegelsGemist(c.beOptVenster(metingen(), VAN, TOT, opties({ onbalans: gat })));
assert.equal(tegel.waarde, '—'); assert(tegel.uitleg.includes('van 3 van de 96 kwartieren ontbreekt de onbalansprijs'));
r = c.beOptVenster(metingen(actief), VAN, TOT, opties());
tegel = c.beDagTegelsGemist(r);
assert.match(tegel.waarde, /^€ \d+,\d\d$/); assert.match(tegel.klein, /^\(\d+% van € \d+,\d\d gehaald\)$/);
assert(tegel.uitleg.includes('Beste plan: ') && tegel.uitleg.includes('Werkelijk: ') && tegel.uitleg.includes('Lading: 50% aan het begin, ') && tegel.uitleg.includes('met de regels van 2026. '));
assert(c.beDagTegelsGemist(Object.assign({}, rj, { volledig: true })).uitleg.includes('met de regels van 2026 en 2027 (vanaf 2027 zonder saldering, met de correctie thuisbatterij). '));
assert(!tegel.uitleg.includes('NaN') && !tegel.uitleg.includes('undefined'));
assert(tegel.uitleg.includes('Gehaald is iets anders dan de tegel Handelswinst: die telt alleen de stroom die je aan het net verkocht.'), 'het verschil met Handelswinst staat in de uitleg');
// Deed de werkelijke sturing het beter dan het plan (aFRR), dan staat er geen negatief bedrag.
tegel = c.beDagTegelsGemist(Object.assign({}, r, { gemist: -1.2, opbrengst: r.max + 1.2, score: (r.max + 1.2) / r.max }));
assert.equal(tegel.waarde, '€ 0,00'); assert(tegel.uitleg.includes('beter dan het plan'));
// Kwam de sturing slechter uit dan een accu die niets doet, dan geen negatief percentage maar wat haalbaar was; het verlies staat in de uitleg.
tegel = c.beDagTegelsGemist(Object.assign({}, r, { max: 0.98, gemist: 1.28, opbrengst: -0.30, score: -0.30 / 0.98 }));
assert.equal(tegel.waarde, '€ 1,28'); assert.equal(tegel.klein, '(€ 0,98 haalbaar)', 'kort genoeg voor één regel in de tegel'); assert(tegel.uitleg.includes('gehaald − € 0,30, gemist € 1,28'), 'wat het kostte staat in de uitleg');
assert.equal(c.beDagTegelsGemist(Object.assign({}, r, { max: 0.98, gemist: 0.981, opbrengst: -0.001, score: -0.001 })).klein, '(0% van € 0,98 gehaald)', 'een afrondingsrest onder nul is geen min');
// Viel er weinig te halen, dan geen percentage.
assert.equal(c.beDagTegelsGemist(Object.assign({}, r, { score: null })).klein, '(weinig te halen)');

// 6. De pagina "Beste plan achteraf" met de afgelopen 24 uur: dezelfde weergave, in woorden die bij een venster passen.
{
  const res = c.beOptVenster(metingen(actief), VAN, TOT, opties());
  const html = c.beOptimaalHtml({ dag: 'nu', dagen: ['2026-12-07', '2026-12-08', 'nu'], res, reden: 'bezig', fout: '', tennet: {}, open: false });
  const tekst = html.replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert(html.includes('<option value="nu" selected>Afgelopen 24 uur</option>'));
  assert(html.indexOf('De 24 uur van ') > html.indexOf('opt-dagkeuze') && html.indexOf('De 24 uur van ') < html.indexOf('opt-kern'), 'de toelichting staat tussen de dagkeuze en de score');
  for (const fout of [/deze dag/i, /van de dag/i, /die dag/i, /middernacht/i, /werkelijke dag/i, /wat Balans per markt afrekende/]) assert(!fout.test(tekst), 'past niet bij 24 uur: ' + fout + ' in: ' + (tekst.match(new RegExp('.{60}' + fout.source + '.{40}', 'i')) || [''])[0]);
  for (const stuk of ['uit de metingen van het dashboard', 'lading aan het begin 50% (gemeten)', 'Deze 24 uur', 'Stroomkosten van deze 24 uur', 'de prijzen die Actueel per kwartier toonde'])
    assert(tekst.includes(stuk), 'ontbreekt: ' + stuk);
  assert(html.includes('>13:15</text>'), 'de tijdas begint en eindigt op het venster'); assert(!html.includes('>24:00<'));
  if (process.env.TOON) console.log(tekst.slice(0, 2600));
  // Een dag uit de lijst houdt de woorden van een dag.
  const dagHtml = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08', 'nu'], res: Object.assign({}, res, { venster: undefined }), reden: '', fout: '', tennet: {}, open: false });
  assert(dagHtml.includes('lading om middernacht') && dagHtml.includes('Deze dag') && !dagHtml.includes('uit de metingen van het dashboard'));
  // Niet te berekenen: de reden past bij de metingen, niet bij de dagverwerking van Balans.
  for (const [reden, stuk] of [['data', 'zijn niet compleet'], ['prijs', 'day-ahead-prijzen van de afgelopen 24 uur'], ['bezig', 'worden opgehaald'], ['fout', 'ophalen is mislukt']])
    assert(c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: reden === 'bezig' ? null : { ok: false, reden }, reden: 'bezig', fout: '', tennet: {}, open: false }).includes(stuk), reden);
  assert(c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: { ok: false, reden: 'capaciteit' }, reden: 'bezig', tennet: {}, open: false }).includes('capaciteit van je accu'));
  // Ontbrekende onbalansprijzen: de waarschuwing, ook in de woorden van het venster.
  const mis = c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: c.beOptVenster(metingen(), VAN, TOT, opties({ onbalans: gat })), reden: '', fout: '', tennet: {}, open: false });
  assert(mis.includes('voor deze 24 uur niet te berekenen') && mis.includes('Stroomkosten van deze 24 uur met') && mis.includes('uit de metingen van het dashboard'));
}
// De gemeten lading om middernacht voor een dag uit de lijst (beOptDag, negende argument).
{
  const t0 = Date.parse('2026-12-08T00:00:00+01:00'), vol = v => Array.from({ length: 96 }, () => v), uren = v => Array.from({ length: 24 }, () => v);
  const d = { t: t0, l: vol(250), s: vol(0), w: uren(1075), c: uren(0), k: uren(0), d: uren(0), z: false, gi: vol(269), ge: vol(0), bc: vol(0), bd: vol(0) };
  const prijs = { t: t0, p: Array.from({ length: 96 }, (_, n) => (n < 24 ? 5000 : n >= 68 && n < 84 ? 40000 : 20000)) };
  const zonder = c.beOptDag('2026-12-08', d, null, prijs, {}, st(), 'test', null), met = c.beOptDag('2026-12-08', d, null, prijs, {}, st(), 'test', null, 0.9);
  assert.equal(zonder.ok, true); assert.equal(zonder.start.gemeten, false); assert.equal(met.start.gemeten, true); bijna(met.start.soc, 0.9, 'de gemeten lading', 1e-9);
  // De goedkope uren komen hier eerst: een accu die al vol is, kan daar niets mee, dus het maximum is lager.
  assert(met.max < zonder.max - 0.1, 'de beginlading bepaalt het maximum: ' + met.max + ' tegen ' + zonder.max);
  assert.equal(c.beOptDag('2026-12-08', d, null, prijs, {}, st(), 'test', null, 7).start.gemeten, false, 'een onmogelijke lading telt niet');
}

// 7. Review van 21-12-2026.
{
  // De correctie thuisbatterij telt per jaar waarin ze geldt: ook in een venster van 2027 naar 2028 over beide delen.
  const NJ28 = Date.parse('2027-12-31T13:15:00+01:00'), mn = (Date.parse('2028-01-01T00:00:00+01:00') - NJ28) / K;
  const da28 = ms => { const n = (ms - NJ28) / K; return (n >= 50 && n < 60) || (n >= 4 && n < 10) ? 0.01 : (n >= 70 && n < 85) || (n >= 20 && n < 30) ? 0.9 : 0.3; };
  const r28 = c.beOptVenster(metingen(null, NJ28 - 10 * MIN, NJ28 + T * K + 10 * MIN), NJ28, NJ28 + T * K, opties({ da: da28, onbalans: {}, rijen: null }));
  assert.deepEqual([...r28.jaren], ['2027', '2028']);
  const som = { voor: [0, 0], na: [0, 0] };
  r28.kwartieren.forEach((k, n) => { const x = n < mn ? som.voor : som.na; x[0] += Math.min(k.plan.imp, k.plan.x); x[1] += Math.min(k.plan.exp, k.plan.y); });
  const f = c.beJaarRegels('2028').factor, verwachtCorr = Math.min(f * som.voor[1], som.voor[0]) + Math.min(f * som.na[1], som.na[0]);
  assert(Math.min(f * som.na[1], som.na[0]) > 0.5 && Math.min(f * som.voor[1], som.voor[0]) > 0.5, 'in beide jaren geladen en ontladen');
  bijna(r28.plan.corrKwh, verwachtCorr, 'correctie over 2027 en 2028 apart', 1e-9);
  // De pagina noemt bij een venster over de jaarwisseling de regels van beide jaren, en het maximum geen bovengrens.
  const html = c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: Object.assign({}, rj, { volledig: true }), reden: '', fout: '', tennet: {}, open: false });
  assert(html.includes('de regels van elk jaar: 2026 met saldering; 2027 zonder saldering en zonder btw op teruglevering, met de correctie thuisbatterij (deze 24 uur als periode).'), 'beide jaren in de uitgangspunten');
  assert(html.includes('Vanaf 2027 is het een benadering die te laag kan uitvallen: het plan rekent in vaste stappen') && html.includes('en de correctie thuisbatterij is in het zoeken benaderd.') && !html.includes('een bovengrens die niemand vooraf haalt'));
  // Zonder de correctie blijft het vanaf 2027 een benadering (de stappen); tot en met 2026 is het een bovengrens.
  { const zonder = Object.assign({}, rj, { volledig: true, regelsEind: Object.assign({}, rj.regelsEind, { correctie: false }) }), h2 = c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: zonder, reden: '', fout: '', tennet: {}, open: false });
    assert(h2.includes('(zonder saldering scheelt dat geld).') && !h2.includes('is in het zoeken benaderd') && !h2.includes('een bovengrens'));
    const oud = c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: c.beOptVenster(metingen(actief), VAN, TOT, opties()), reden: '', fout: '', tennet: {}, open: false });
    assert(oud.includes('een bovengrens die niemand vooraf haalt.') && !oud.includes('Vanaf 2027 is het een benadering')); }
  // Eindigt het venster om middernacht, dan staat er 24:00 van de dag ervoor.
  const MN = Date.parse('2026-12-09T00:00:00+01:00'), rm = c.beOptVenster(metingen(null, MN - T * K - 10 * MIN, MN + 10 * MIN), MN - T * K, MN, opties({ da: () => 0.2, onbalans: {}, rijen: null }));
  const hm = c.beOptimaalHtml({ dag: 'nu', dagen: ['nu'], res: Object.assign({}, rm, { volledig: true }), reden: '', fout: '', tennet: {}, open: false });
  assert(hm.includes('De 24 uur van ' + c.beOvDagTekst('2026-12-08') + ' 00:00 tot ' + c.beOvDagTekst('2026-12-08') + ' 24:00'), 'eind om middernacht');
}


// 8. Vlak na het laden zijn er nog maar een paar kwartierprijzen van Actueel (22-12-2026: pagina € 13,03, tegel € 12,41
// over dezelfde uren). Zo'n uitkomst is geen eindstand: de tegel wacht, en rekent opnieuw als de prijzen er zijn.
{
  // De prijzen van Actueel liggen hier 5 cent boven die van het plan, zodat het verschil te zien is.
  const duur = rijen.map(q => Object.assign({}, q, { ki: q.ki + 0.05 })), paar = duur.slice(50, 52), m = metingen(actief);
  const vroeg = c.beOptVenster(m, VAN, TOT, opties({ rijen: paar })), goed = c.beOptVenster(m, VAN, TOT, opties({ rijen: duur })), zonder = c.beOptVenster(m, VAN, TOT, opties({ rijen: null }));
  assert(goed.echt.kosten > vroeg.echt.kosten + 0.1, 'te vroeg rekenen geeft andere werkelijke kosten: ' + vroeg.echt.kosten + ' tegenover ' + goed.echt.kosten);
  assert.deepEqual([vroeg, goed, zonder].map(q => [c.beOptVensterHeel(q), c.beOptVensterWacht(q)]), [[false, true], [true, false], [false, true]]);
  // Eén kwartier zonder prijs: niet af (opnieuw proberen), wel te tonen.
  const een = c.beOptVenster(m, VAN, TOT, opties({ rijen: duur.filter(q => q.start !== VAN + 40 * K) }));
  assert.deepEqual([c.beOptVensterHeel(een), c.beOptVensterWacht(een)], [false, false]);
  for (const niets of [null, undefined, { ok: false, reden: 'data' }, { ok: true, volledig: false }]) { assert.equal(c.beOptVensterHeel(niets), false); assert.equal(c.beOptVensterWacht(niets), false); }
  // Genoeg rijen voor het venster: hooguit twee kwartieren mogen missen; dubbele, overbrugde en andere uren tellen niet.
  const binnen = duur.filter(q => q.start >= VAN && q.end <= TOT);
  assert.equal(c.beOptRijenGenoeg(duur, VAN, TOT), true); assert.equal(c.beOptRijenGenoeg(binnen.slice(2), VAN, TOT), true); assert.equal(c.beOptRijenGenoeg(binnen.slice(3), VAN, TOT), false);
  assert.equal(c.beOptRijenGenoeg(binnen.slice(3).concat(binnen.slice(3, 9)), VAN, TOT), false); assert.equal(c.beOptRijenGenoeg(binnen.map(q => Object.assign({}, q, { carried: true })), VAN, TOT), false);
  assert.equal(c.beOptRijenGenoeg([], VAN, TOT), false); assert.equal(c.beOptRijenGenoeg(null, VAN, TOT), false);

  // De aansturing van de tegel (beDagTegelsPlan) met een eigen klok.
  let klok = TOT + 5000, gerekend = 0;
  const echte = c.beOptVenster;
  Object.assign(c, { Date: class extends Date { static now() { return klok; } }, beOvSettings: st(), actueelRijen: paar, beDagTegels: { plan: null }, beOvPrijsLees: () => ({}), beOvPrijsVraag() {}, BEDayAhead: { prijzen: () => ({}) }, beOptDaPrijs: () => daPrijs });
  c.localStorage = { getItem: k => (k === 'be_onbalans_tenergy_v1' ? JSON.stringify(onbalans) : null), setItem() {} };
  c.beOptVenster = function () { gerekend++; return echte.apply(null, arguments); };
  vm.runInContext(tussen('  function beDagTegelsPlan(', '  // De metingen van [vanaf, tot] uit BEHistorie; null'), c);
  const stap = () => c.beDagTegelsPlan({ rows: m }, VAN, TOT, 'test'), D = c.beDagTegels;
  stap(); assert.equal(gerekend, 1); assert.equal(D.plan, null, 'te weinig prijzen: niets tonen'); assert.equal(D.planWacht, true);
  klok += 5000; stap(); assert.equal(gerekend, 1, 'niet vaker dan elk kwart van een minuut');
  c.actueelRijen = duur; klok += 10000; stap();
  assert.equal(gerekend, 2); assert.equal(D.planWacht, false); bijna(D.plan.res.echt.kosten, goed.echt.kosten, 'met alle prijzen de juiste kosten');
  klok += 120000; stap(); assert.equal(gerekend, 2, 'af: dit kwartier niet meer rekenen');
  // Komen de prijzen nooit, dan na acht keer wachten toch tonen, en daarna hooguit eens per minuut.
  Object.assign(D, { plan: null, planKeer: 0, planWacht: false, planSleutel: '', planPoging: 0 }); c.actueelRijen = []; gerekend = 0;
  for (let i = 0; i < 8; i++) { stap(); assert.equal(D.plan, null, 'poging ' + i); klok += 15000; }
  stap(); assert.equal(gerekend, 9); assert(D.plan && D.plan.res.ok && c.beDagTegelsGemist(D.plan.res).uitleg.includes('ontbraken'), 'met de reden in de uitleg');
  // Zonder iets nieuws geen nieuwe zoektocht (onder de regels van 2027 kost die enkele tienden van een seconde);
  // komt er een meting, een onbalansprijs of een andere accu bij, dan wel.
  klok += 15000; stap(); assert.equal(gerekend, 9); klok += 50000; stap(); assert.equal(gerekend, 9, 'niets nieuws: niet opnieuw');
  klok += 61000; c.beDagTegelsPlan({ rows: m.concat([Object.assign({}, m[20])]) }, VAN, TOT, 'test'); assert.equal(gerekend, 10, 'een meting erbij');
  klok += 61000; c.beDagTegelsPlan({ rows: m.concat([Object.assign({}, m[20])]) }, VAN, TOT, 'test'); assert.equal(gerekend, 10);
  { const oud = c.beOvSettings; c.beOvSettings = st(); c.beOvSettings.compare.accuKwh = 10; klok += 61000; stap(); assert.equal(gerekend, 11, 'weer zonder die meting'); c.beOvSettings = oud; }
  // Ontbreekt een onbalansprijs, dan zoekt de tegel niet en meldt hij dat; elke minuut opnieuw kijken kost dan niets.
  {
    const heleOpslag = c.localStorage, zoek = c.beOptimaal; let gezocht = 0;
    c.beOptimaal = function () { gezocht++; return zoek.apply(null, arguments); };
    c.localStorage = { getItem: k => (k === 'be_onbalans_tenergy_v1' ? JSON.stringify(gatOnbalans) : null), setItem() {} };
    Object.assign(D, { plan: null, planKeer: 0, planWacht: false, planSleutel: '', planPoging: 0 }); c.actueelRijen = duur;
    stap(); assert.equal(D.plan.res.reden, 'onbalans'); assert.equal(D.plan.res.prijsMis, 3); assert.equal(gezocht, 0, 'geen zoektocht');
    klok += 61000; stap(); assert.equal(gezocht, 0);
    // De prijzen komen: nu wel, en met het volledige plan.
    c.localStorage = heleOpslag; klok += 61000; stap(); assert.equal(gezocht, 1); assert.equal(c.beOptVensterHeel(D.plan.res), true);
    // Een volledige uitkomst van het vorige kwartier blijft staan als de laatste onbalansprijs nog mist.
    const heel = { sleutel: 'x', klant: 'test', instel: JSON.stringify([c.beOvSettings.compare, c.beOvSettings.rates, true]), op: klok, res: goed };
    c.localStorage = { getItem: k => (k === 'be_onbalans_tenergy_v1' ? JSON.stringify(gatOnbalans) : null), setItem() {} };
    Object.assign(D, { plan: heel, planKeer: 0, planWacht: false, planSleutel: '', planPoging: 0 }); stap(); assert.equal(D.plan, heel, 'vorige volledige uitkomst blijft');
    c.localStorage = heleOpslag; c.beOptimaal = zoek; c.actueelRijen = [];
  }
  // Wat binnenkomt waar de tegel op wachtte, laat hem meteen opnieuw rekenen.
  {
    const echteAccu = c.beOptAccu, melders = [];
    c.beOptAccu = function (cmpr, id, klaar) { melders.push(klaar); return echteAccu.apply(null, arguments); };
    Object.assign(D, { plan: null, planKeer: 0, planWacht: false, planSleutel: '', planPoging: 0 }); c.actueelRijen = duur; stap();
    assert(melders.length >= 2 && melders.every(f => f === c.beDagTegelsPlanOpnieuw), 'elke vraag naar de accu geeft de melder mee: ' + melders.length);
    c.beOptAccu = echteAccu; c.actueelRijen = [];
  }
  Object.assign(D, { planPoging: klok, poging: klok }); c.beDagTegelsPlanOpnieuw(); assert.equal(D.planPoging, 0); assert.equal(D.poging, 0);
  // Komen de day-ahead-prijzen binnen (be-epex-historie) terwijl de tegel daarop wachtte, dan meteen; anders niet.
  {
    let bij = null; const echtDoc = c.document;
    Object.assign(c, { document: { addEventListener(naam, f) { if (naam === 'be-epex-historie') bij = f; } }, isActueelPagina: () => false, actueelProjectieToon() {} });
    vm.runInContext(tussen('  var actueelZaPrijs = null, actueelZaVorig = null;', '  function actueelZonderAccu() {'), c);
    assert.equal(typeof bij, 'function');
    for (const [res, direct] of [[{ ok: false, reden: 'prijs' }, true], [{ ok: false, reden: 'data' }, false], [{ ok: false, reden: 'onbalans' }, false], [goed, false]]) {
      Object.assign(D, { plan: { sleutel: 'x', klant: 'test', res }, planPoging: klok, poging: klok }); bij();
      assert.equal(D.planPoging === 0 && D.poging === 0, direct, JSON.stringify(res).slice(0, 40));
    }
    Object.assign(D, { plan: null, planPoging: klok, poging: klok }); bij(); assert.equal(D.planPoging, klok, 'zonder uitkomst niets');
    c.document = echtDoc;
  }
  // Een volledige uitkomst van het vorige kwartier blijft staan terwijl er gewacht wordt.
  const vorig = { sleutel: 'x', klant: 'test', instel: '', op: klok, res: goed };
  Object.assign(D, { plan: vorig, planKeer: 0, planWacht: false, planSleutel: '', planPoging: 0 }); stap(); assert.equal(D.plan, vorig);
  c.beOptVenster = echte;
  assert(c.beDagTegelsGemist(een).uitleg.includes('kWh is de prijs van Actueel niet bekend')); assert(!c.beDagTegelsGemist(goed).uitleg.includes('niet bekend'));

  // 9. Slechter dan een accu die niets doet: geen negatief percentage, geen "€ -0,28", op de tegel noch op de pagina.
  const slecht = Object.assign({}, goed, { max: 0.96, opbrengst: -0.91, gemist: 1.87, score: -0.91 / 0.96, zonderDa: { max: 0.8, plan: 0, gemist: 1.7, opbrengst: -0.9, score: -0.9 / 0.8 } });
  const kern = c.beOptScoreHtml(slecht).replace(/\u00a0/g, ' '), uitleg = c.beDagTegelsGemist(slecht).uitleg;
  assert(kern.includes('<b>0%</b>') && kern.includes('de sturing kostte € 0,91 meer dan een accu die niets doet') && kern.includes('daar niets van.'), kern);
  assert(!/[−-]\s?\d+%/.test(kern + uitleg), 'geen negatief percentage'); assert(uitleg.includes('gehaald − € 0,91') && !uitleg.includes('€ -'), uitleg);

  // 10. Tot waar het venster loopt: het laatste kwartier met een onbalansprijs, hooguit twee kwartier terug.
  const nu = TOT + 60000, met = (...n) => Object.fromEntries(n.map(i => [TOT - (i + 1) * K, { ki: 0.1, ke: -0.1, klaar: true }]));
  const eind = x => (TOT - c.beOptVensterEind(nu, x)) / K;
  assert.deepEqual([met(0, 1), met(1, 2), met(2), met(3), {}, null].map(eind), [0, 1, 2, 0, 0, 0]);
  assert.equal(eind({ [TOT - K]: { ki: 0.1, ke: 0.1, klaar: false }, [TOT - 2 * K]: { ki: 0.1, ke: 0.1, klaar: true } }), 1, 'een voorlopige prijs telt niet');
  assert.equal(eind({ [TOT - K]: { ki: 99, ke: 0.1, klaar: true }, [TOT - 2 * K]: { ki: 0.1, ke: 0.1, klaar: true } }), 1, 'een onmogelijke prijs telt niet');

  // 11. Bij 'omvormer' mag een meting zonder accuvermogen niet stil meetellen: dan liever geen uitkomst.
  const zonderBo = m.map((q, i) => (q.t > VAN + 40 * K && q.t < VAN + 52 * K && i % 15 > 4 ? Object.assign({}, q, { bo: null }) : q)), omv = opties({ rijen: duur, st: Object.assign(st(), { compare: Object.assign({}, st().compare, { meting: 'omvormer' }) }) });
  assert.equal(c.beOptVenster(m, VAN, TOT, omv).ok, true);
  const gat = c.beOptVenster(zonderBo, VAN, TOT, omv); assert(!gat.ok || gat.meting === 'net', 'niet met de rekenwijze omvormer');
}
console.log('venster-plan: ok');
