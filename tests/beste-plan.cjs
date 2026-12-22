// 7.9: achteraf het beste plan voor één dag (beOptimaal, beOptimaalBlokken, beOptimaalHtml). Synthetische dagen;
// getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const c = { BE_ZA_RHO: 0.965, BTW: 1.21, OPSLAG: 0.02, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161,
  beOvSettings: { compare: { rte: 85 } }, document: { addEventListener() {} }, window: {}, BE_ACCU_BALANS_KEY: 'be_accu_balans_v1' };
// Opslag en fetch voor beOptDag: de opgave van Balans komt uit een nagebootste forecast_api.
const opslag = {}, gevraagd = [];
c.localStorage = { getItem: (k) => (k in opslag ? opslag[k] : null), setItem: (k, v) => { opslag[k] = String(v); } };
c.beNativeFetch = (url) => { gevraagd.push(url); return Promise.resolve({ ok: true, json: () => Promise.resolve({ battery_capacity_kwh: 48.2, battery_power_kw: 12 }) }); };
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
vm.runInContext(tussen('  var beOvDatum =', '\n  function beOvVandaag('), c);
vm.runInContext(tussen('  // 7.9: achteraf het beste plan voor één dag', '  // Tarieven en verliezen: het instelvenster.'), c);
const bijna = (a, b, m, marge = 1e-6) => assert(Math.abs(a - b) < marge, (m || '') + ' ' + a + ' ≠ ' + b);
const T = 96, model = c.beOvVerliesModel({ rte: 85, idleW: 75 }), idle = 75 / 4000;
const vol = (v) => Array.from({ length: T }, (_, n) => typeof v === 'function' ? v(n) : v);
// Een dag in de kwartiercache (Wh) met werkelijke stromen; standaard een accu die stilstaat.
function dag(t0, o = {}) {
  return { t: t0, gi: vol(o.gi || 0), ge: vol(o.ge || 0), bc: vol(o.bc || 0), bd: vol(o.bd || 0), s: vol(o.s || 0) };
}
const t26 = Date.parse('2026-12-08T00:00:00+01:00'), t27 = Date.parse('2027-01-12T00:00:00+01:00');
// Prijzen: 's nachts goedkoop (0,05), 's avonds van 17 tot 21 uur duur (0,40), verder 0,20 kaal.
const kaal = vol(n => n < 24 ? 0.05 : n >= 68 && n < 84 ? 0.4 : 0.2);
const huis = vol(0.25), opties = (o = {}) => Object.assign({ kwh: 10, kw: 5, min: 0.05, jaar: '2026', model, soc0: 0.05 }, o);
// De werkelijke dag: het huis van het net, accu stil (afname = huis + stilstand).
const stil = dag(t26, { gi: Math.round((0.25 + idle) * 1000) });

// 1. Goedkoop laden, duur ontladen. Start en eind leeg (de werkelijke accu stond stil).
let r = c.beOptimaal(stil, huis, null, kaal, opties());
assert(r.ok);
assert.equal(r.kwartieren.length, T);
bijna(r.start.soc, 0.05); bijna(r.eind.soc, 0.05, 'eind zoals werkelijk', 0.01);
assert(r.plan.kosten < r.echt.kosten - 1, 'het plan is duidelijk goedkoper: ' + r.plan.kosten + ' / ' + r.echt.kosten);
assert(r.plan.kosten < r.stil, 'het plan is goedkoper dan een accu die niets doet');
// Werkelijk = huis + stilstand van het net: de kosten zijn precies Σ afname × all-in prijs.
const j26 = c.beJaarRegels('2026');
bijna(r.echt.kosten, kaal.reduce((s, p) => s + (0.25 + idle) * c.beAllin(p, false, j26), 0), 'werkelijke kosten', 0.01);
bijna(r.stil, kaal.reduce((s, p) => s + (0.25 + idle) * c.beAllin(p, false, j26), 0), 'accu die niets doet', 1e-9);
// Eén reeks prijzen: één markt, die prijs geldt overal.
assert(r.markten === false && r.markt === null && r.kwartieren.every(k => k.poi === k.pda && k.plan.via === null));
// Grenzen: vermogen, lading en de energiebalans van het plan.
let energie = 0;
r.kwartieren.forEach((k, n) => {
  assert(k.plan.A <= 5 / 4 + 1e-9 && k.plan.B <= 5 / 4 + 1e-9, 'vermogen ' + n);
  assert(k.plan.soc >= 0.05 - 1e-9 && k.plan.soc <= 1 + 1e-9, 'lading ' + n);
  bijna(k.plan.imp - k.plan.exp - k.plan.af * 0, k.huis + idle + k.plan.A - k.plan.B, 'netbalans ' + n);
  energie += k.plan.x - k.plan.y / 0.965;
});
bijna(energie, 0, 'evenveel in de accu als aan het begin', 0.06);
// Wanneer was wat slim: 's nachts laden uit het net, 's avonds leven uit de accu en ontladen naar het net.
let blokken = c.beOptimaalBlokken(r.kwartieren, 'plan');
const acties = new Set(blokken.map(b => b.actie));
assert(acties.has('net-laden'), [...acties]);
assert(blokken.filter(b => b.actie === 'net-laden').every(b => b.van < t26 + 6 * 36e5), 'laden alleen in de goedkope nacht');
assert(blokken.some(b => (b.actie === 'net-ontladen' || b.actie === 'accu-huis') && b.van >= t26 + 17 * 36e5 && b.tot <= t26 + 21 * 36e5), 'ontladen in de dure avond');
// Wat er geladen en ontladen wordt, past bij het rendement: ontladen ≈ 0,85 × laden (wisselstroom).
const A = r.kwartieren.reduce((s, k) => s + k.plan.A, 0), B = r.kwartieren.reduce((s, k) => s + k.plan.B, 0);
bijna(B / A, 0.85, 'rendement heen en terug', 0.02);
// De blokken tellen precies op.
bijna(blokken.filter(b => b.actie === 'net-laden').reduce((s, b) => s + b.kwh, 0), r.kwartieren.filter(k => k.plan.actie === 'net-laden').reduce((s, k) => s + k.plan.A, 0), 'blok-kWh');

// 2. Vlakke prijzen: de accu kan niets verdienen; het plan doet niets en kost zoveel als de werkelijke stilstaande dag.
r = c.beOptimaal(stil, huis, null, vol(0.2), opties());
assert(r.kwartieren.every(k => k.plan.A < 1e-9 && k.plan.B < 1e-9), 'niets laden of ontladen');
bijna(r.plan.kosten, r.echt.kosten, 'gelijk aan werkelijk', 0.01);
// Een werkelijke accu die bij vlakke prijzen heen en weer ging, verloor geld: het plan is beter.
const heenEnWeer = dag(t26, { gi: n => Math.round((0.25 + idle) * 1000 + (n < 16 ? 1000 : 0)), bc: n => n < 16 ? 970 : 0, bd: n => n >= 40 && n < 53 ? 1000 : 0,
  ge: n => n >= 40 && n < 53 ? 700 : 0 });
r = c.beOptimaal(heenEnWeer, huis, null, vol(0.2), opties({ soc0: null }));
assert(r.plan.kosten < r.echt.kosten, 'heen en weer bij vlakke prijzen kost geld');

// 3. Lading om middernacht onbekend: afgeleid uit het verloop. Een accu die eerst 4 kWh ontlaadt en dan 9 kWh laadt,
// moest om middernacht minstens 4 / 0,965 kWh bevatten en mocht na het laden niet over 9,5 kWh bruikbaar gaan: start tussen 4,1 en 4,6.
const verloop = dag(t26, { bd: n => n < 4 ? 1000 : 0, bc: n => n >= 8 && n < 17 ? 1000 : 0, gi: n => n >= 8 && n < 17 ? 1300 : 300, ge: 0 });
r = c.beOptimaal(verloop, huis, null, kaal, opties({ soc0: null }));
const startKwh = (r.start.soc - 0.05) * 10;
assert(startKwh >= 4 - 1e-6 && startKwh <= 10 * 0.95 - (9 - 4 / 0.965) + 1e-6, 'start binnen de grenzen: ' + startKwh);
assert.equal(r.start.gemeten, false);
// Gemeten lading om middernacht wint, binnen de grenzen.
r = c.beOptimaal(verloop, huis, null, kaal, opties({ soc0: 0.5 }));
const binnen = (r.start.soc - 0.05) * 10;
assert(binnen >= 4 - 1e-6 && binnen <= 0.95 * 10, 'gemeten start blijft haalbaar'); assert.equal(r.start.gemeten, true);
// Een werkelijke dag die verder heen en weer gaat dan de capaciteit: gemeld.
r = c.beOptimaal(verloop, huis, null, kaal, opties({ kwh: 4, soc0: null }));
assert(r.ok && r.start.krap, 'capaciteit te klein voor de werkelijke dag');
// De dag gaat 9 kWh heen en weer. 1% van de capaciteit erover (meetfout bij een volle cyclus): niet gemeld; 5%: wel.
assert(!c.beOptimaal(verloop, huis, null, kaal, opties({ kwh: 9 / 0.96, soc0: null })).start.krap, 'kleine overschrijding niet melden');
assert(c.beOptimaal(verloop, huis, null, kaal, opties({ kwh: 9, soc0: null })).start.krap, '5% overschrijding melden');

// 4. Negatieve terugleverprijs met zon: terugregelen zodra de accu vol is.
const zonPv = vol(n => n >= 44 && n < 60 ? 2 : 0), zonHuis = vol(n => 0.25 - zonPv[n]);
const negatief = vol(n => n >= 44 && n < 60 ? -0.3 : 0.2);
r = c.beOptimaal(dag(t26, { gi: n => Math.round(Math.max(0, zonHuis[n] + idle) * 1000), ge: n => Math.round(Math.max(0, -(zonHuis[n] + idle)) * 1000) }), zonHuis, zonPv, negatief, opties());
assert(r.kwartieren.some(k => k.plan.actie === 'terugregelen'), 'zon terugregelen bij een negatieve prijs');
assert(r.kwartieren.some(k => k.plan.actie === 'zon-laden' || k.plan.actie === 'net-laden'), 'eerst de accu vullen');
assert(r.plan.kosten < r.echt.kosten);
// Zonder zongegevens (pv = null) wordt er nooit teruggeregeld.
r = c.beOptimaal(dag(t26, { gi: n => Math.round(Math.max(0, zonHuis[n] + idle) * 1000), ge: n => Math.round(Math.max(0, -(zonHuis[n] + idle)) * 1000) }), zonHuis, null, negatief, opties());
assert(r.kwartieren.every(k => k.plan.af === 0));

// 5. Vanaf 2027: geen saldering, teruglevering zonder EB en btw; de correctie thuisbatterij telt exact mee.
const stil27 = dag(t27, { gi: Math.round((0.25 + idle) * 1000) });
r = c.beOptimaal(stil27, huis, null, kaal, opties({ jaar: '2027' }));
assert(r.ok && !r.regels.oud && r.regels.correctie);
const j27 = c.beJaarRegels('2027');
r.kwartieren.forEach(k => { bijna(k.pout, c.beAllin(k.kaal, true, j27)); });
// Exacte correctie van het plan: min(1,1 × Σ min(export, ontladen), Σ min(afname, laden)).
let laad = 0, ont = 0, kost = 0;
r.kwartieren.forEach(k => { laad += Math.min(k.plan.imp, k.plan.x); ont += Math.min(k.plan.exp, k.plan.y); kost += k.pin * k.plan.imp - k.pout * k.plan.exp; });
bijna(r.plan.corrKwh, Math.min(1.1 * ont, laad), 'correctievolume');
bijna(r.plan.kosten, kost - r.plan.corrKwh * j27.ebBtw, 'kosten met correctie');
const met = r.plan.kosten;
c.beOvSettings.compare.ebCorrectie = false;
r = c.beOptimaal(stil27, huis, null, kaal, opties({ jaar: '2027' }));
assert.equal(r.plan.corrKwh, 0);
assert(r.plan.kosten >= met - 1e-9, 'zonder correctie nooit goedkoper');
delete c.beOvSettings.compare.ebCorrectie;

// Vanaf 2027 zes zoekrondes: het plan is nooit duurder dan met alleen de twee uitersten of zonder vergoeding, en op een
// dag waar laden en ontladen elkaar in de weg zitten ligt het er echt onder of gelijk.
{
  const bronTekst = bron.slice(bron.indexOf('  function beOptimaal('), bron.indexOf('  function beOptimaalBlokken('));
  assert(bronTekst.includes('[[1, 0], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0, 1]]'), 'vijf wegingen naast de ronde zonder vergoeding');
  const drie = {}; vm.createContext(Object.assign(drie, c));
  vm.runInContext(bronTekst.replace('[[1, 0], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0, 1]]', '[[1, 0], [0, 1]]').replace('function beOptimaal(', 'function beOptimaalDrie('), drie);
  // Proefdagen met twee markten en ruis, zoals die waarop de review het verschil vond.
  let beter = 0;
  for (let zaad = 1; zaad <= 24; zaad++) {
    let x = zaad; const wil = () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296;
    const zon27 = vol(n => zaad % 2 === 0 && n > 36 && n < 64 ? 1.2 * Math.sin((n - 36) / 28 * Math.PI) : 0), h27 = vol(n => 0.1 + wil() * 0.3 - zon27[n]), da27 = vol(n => 0.08 + 0.06 * Math.sin(n / 96 * 4 * Math.PI) + wil() * 0.03);
    const pr27 = { da: da27, oi: vol(n => da27[n] + (wil() - 0.5) * 0.2), oe: vol(n => da27[n] + (wil() - 0.5) * 0.2) };
    const d27 = dag(t27, { gi: n => Math.round(Math.max(0, h27[n] + idle) * 1000), ge: n => Math.round(Math.max(0, -(h27[n] + idle)) * 1000) }), o27 = opties({ jaar: '2027', soc0: 0.3, kwh: 10 + (zaad % 4) * 10 });
    const a6 = c.beOptimaal(d27, h27, null, pr27, o27), a3 = drie.beOptimaalDrie(d27, h27, null, pr27, o27);
    assert(a6.plan.kosten <= a3.plan.kosten + 1e-9 && a6.rond <= a3.rond + 1e-9, 'meer rondes is nooit duurder: ' + zaad);
    if (a6.rond < a3.rond - 0.005 || a6.plan.kosten < a3.plan.kosten - 0.005) beter++;
  }
  assert(beter >= 1, 'de extra rondes vinden op proefdagen met zon een goedkoper plan: ' + beter);
}

// 6. Vermogen: leeg = het hoogste van die dag; een te klein vermogen haalt het werkelijke eind niet.
r = c.beOptimaal(verloop, huis, null, kaal, opties({ kw: undefined, soc0: null }));
assert(r.kwAuto); bijna(r.kw, Math.max(1 * 4 / model.e, 1 * 4 * model.e), 'hoogste vermogen van de dag');
r = c.beOptimaal(dag(t26, { bc: n => n < 4 ? 2400 : 0, gi: n => n < 4 ? 2700 : 300 }), huis, null, kaal, opties({ kw: 0.05, soc0: 0.05 }));
assert(r.eind.afwijking > 0.5, 'eind niet te halen met 0,05 kW');

// 7. Fouten: geen capaciteit of geen passende data.
assert.equal(c.beOptimaal(stil, huis, null, kaal, opties({ kwh: null })).reden, 'capaciteit');
assert.equal(c.beOptimaal(stil, huis.slice(1), null, kaal, opties()).reden, 'data');

// 8. Weergave.
r = c.beOptimaal(stil, huis, null, kaal, opties());
const html = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-07', '2026-12-08'], res: r, open: false });
assert(html.includes('<select id="za-opt-dag">') && html.includes('value="2026-12-08" selected'));
// Vorige en volgende dag: op de laatste dag kan alleen terug.
assert(/data-opt-stap="-1" aria-label/.test(html) && /data-opt-stap="1" disabled/.test(html), 'dagknoppen');
// Drie grafieken met een aanwijslijn, de legenda en de regel voor het aangewezen kwartier.
assert.equal((html.match(/data-opt-grafiek/g) || []).length, 3);
assert.equal((html.match(/data-opt-kruis/g) || []).length, 3);
assert(html.includes('Lading van de accu, in procenten van 10,0 kWh') && html.includes('Ontladen naar het net') && html.includes('data-opt-info'));
// Wat de accu deed: per kwartier waarin de accu laadt of ontlaadt een staaf, in de baan van het plan en die van de
// werkelijkheid, met dezelfde schaal. Hier stond de werkelijke accu stil: alleen staven in de baan van het plan.
const staven = (h) => (h.match(/<rect class="opt-g-/g) || []).length, beweegt = (res, kant) => res.kwartieren.filter(k => Math.abs(k[kant].A - k[kant].B) >= 0.005).length;
assert.equal(staven(html), beweegt(r, 'plan') + beweegt(r, 'echt')); assert.equal(beweegt(r, 'echt'), 0); assert(beweegt(r, 'plan') > 10);
assert(html.includes('>Beste plan</text>') && html.includes('>Werkelijk</text>'), 'twee banen met hun naam');
assert(html.includes('Omhoog is laden, omlaag is ontladen'));
assert(!/NaN|undefined|Infinity/.test(html), 'geen ongeldige getallen in de grafieken');
assert(!/class="opt-as"[^>]*>− €/.test(html), 'prijsas begint bij nul als alle prijzen positief zijn');
assert(!html.includes('class="opt-arcering"') && !html.includes('Gearceerd: via day-ahead'), 'zonder markten geen arcering');
// De lijn van de lading begint bij de lading om middernacht en heeft een punt per kwartier.
const ladingPad = html.match(/<path class="opt-lijn opt-plan" d="([^"]+)"/)[1];
assert.equal((ladingPad.match(/[ML]/g) || []).length, T + 1);
const kt = c.beOptKwartierTekst(r, 0);
assert(kt.startsWith('00:00–00:15') && kt.includes('Plan: ') && kt.includes('Werkelijk: ') && kt.includes('lading daarna'), kt);
assert.equal(c.beOptKwartierTekst(r, T), '');
// De score staat bovenaan; de vergelijking zonder accu is weg.
assert(html.includes('van het maximum gehaald') && html.includes('Maximaal haalbaar') && html.includes('Gehaald') && html.includes('Gemist'));
assert(html.includes('aria-label="0% van het maximum"') && html.includes('style="width:0%"'), 'stilstaande accu haalt 0%');
assert(!/zonder accu/i.test(html.replace(/Huis zonder accu/g, '')), 'geen vergelijking zonder accu');
assert(html.includes('Wanneer was wat slim?') && html.includes('Laden uit het net'));
assert(html.includes('00:00–'), 'blok vanaf middernacht');
assert(html.includes('afgeleid uit het verloop van de dag') === false && html.includes('(gemeten)'), 'gemeten start');
assert(html.includes('met saldering'));
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: { ok: false, reden: 'capaciteit' } }).includes('opgave van Balans komt nog binnen'));
// Waar capaciteit en vermogen vandaan komen: eigen instelling zonder toevoeging, anders de bron erbij.
assert(html.includes('Capaciteit 10,0 kWh, laagste') && html.includes('vermogen 5,0 kW, rendement'), 'eigen instelling zonder bron');
r = c.beOptimaal(stil, huis, null, kaal, opties({ kwhBron: 'balans', kwBron: 'balans' }));
assert.equal(r.kwhBron, 'balans'); assert.equal(r.kwBron, 'balans');
let h2 = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(h2.includes('Capaciteit 10,0 kWh (opgave van Balans)') && h2.includes('vermogen 5,0 kW (opgave van Balans)'));
r = c.beOptimaal(stil, huis, null, kaal, opties({ kwhBron: 'coulomb', kw: null, kwBron: 'dag' }));
h2 = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(h2.includes('(uit de Coulombtelling)') && h2.includes('(het hoogste van die dag)') && !h2.includes('opgave van Balans'));
assert(c.beOptimaalHtml({ dag: null, dagen: [], reden: 'data' }).includes('geen bruikbare kwartierdata'));
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], reden: 'bezig' }).includes('worden opgehaald'));
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], reden: 'nietverwerkt' }).includes('nog niet verwerkt'));
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], reden: 'fout', fout: 'HTTP 500' }).includes('Ophalen mislukt (HTTP 500)'));

// 10. beOptDag: capaciteit en vermogen uit de instelling, anders uit Balans' opgave (eerst ophalen, dan bewaard).
(async () => {
  const d = Object.assign(dag(t26, { gi: Math.round((0.25 + idle) * 1000) }), { w: Array(24).fill(1000 + 75), c: Array(24).fill(0), d: Array(24).fill(0), k: Array(24).fill(0), l: vol(250), s: vol(0) });
  const prijs = { t: t26, p: kaal.map((v) => Math.round(v * 1e5)) }, st = { compare: { rte: 85, idleW: 75, pvEff: 97, meting: 'omvormer', verlies: 'meting' } };
  let klaar = 0;
  let o = c.beOptDag('2026-12-08', d, null, prijs, null, st, 'abc', () => klaar++);
  assert.equal(o.reden, 'capaciteit', 'nog niets bekend');
  assert.equal(gevraagd.length, 1); assert(gevraagd[0].includes('/forecast_api/'));
  await new Promise((ok) => setTimeout(ok, 0));
  assert.equal(klaar, 1, 'opnieuw tekenen zodra Balans antwoordt');
  o = c.beOptDag('2026-12-08', d, null, prijs, null, st, 'abc', () => klaar++);
  assert(o.ok && o.kwh === 48.2 && o.kwhBron === 'balans' && o.kw === 12 && o.kwBron === 'balans' && o.meting === 'omvormer');
  assert.equal(gevraagd.length, 1, 'bewaard, niet opnieuw gevraagd');
  o = c.beOptDag('2026-12-08', d, null, prijs, null, { compare: Object.assign({}, st.compare, { accuKwh: 20, accuKw: 5 }) }, 'abc');
  assert(o.ok && o.kwh === 20 && o.kwhBron === 'instelling' && o.kw === 5 && o.kwBron === 'instelling');
  // Zonder verbruikswaarden: netmeter − accu per uur.
  const zonderL = Object.assign({}, d, { l: null });
  assert.equal(c.beOptDag('2026-12-08', zonderL, null, prijs, null, st, 'abc').meting, 'net');
  assert.equal(c.beOptDag('2026-12-08', d, null, null, null, st, 'abc').reden, 'prijs');
  // Met de afrekening per markt en de onbalanscache: markten in de uitkomst.
  const om = c.beOptMarkt(brondag(() => mb([{ market: 'day_ahead', volume_kwh: giKwh, price_eur_per_kwh: 0.242 }])), '2026-12-08');
  o = c.beOptDag('2026-12-08', d, om, prijs, { [t26]: { ki: 0.01, ke: 0.01, klaar: true } }, st, 'abc');
  assert(o.ok && o.markten && o.markt && o.prijsMis === T - 1 && o.kwartieren[0].plan.via === 'onb');
  // Een opgave die niet bij de dag past, valt weg; de dag zonder netmeter per kwartier is niet bruikbaar.
  assert.equal(c.beOptDag('2026-12-08', d, Object.assign({}, om, { t: 1 }), prijs, null, st, 'abc').markt, null);
  assert.equal(c.beOptDag('2026-12-08', Object.assign({}, d, { gi: undefined }), null, prijs, null, st, 'abc').reden, 'data');
  console.log('beste-plan beOptDag: ok');
})().catch((e) => { console.error(e); process.exit(1); });

// 11. Markten (besluit van de beheerder, 13-12-2026): het huis neemt altijd af op onbalans; laden en ontladen mag op
// onbalans of day-ahead. Op onbalans komt het huisverbruik bovenop het laadvermogen, op day-ahead niet; bij ontladen
// gaat het huisverbruik eraf. Verkopen op day-ahead doet Balans niet; zonderDa rekent zonder.
const daVlak = vol(0.2), daDag = vol(n => n >= 68 && n < 84 ? 0.45 : 0.2);
const onbIn = vol(n => n < 24 ? 0.05 : n >= 68 && n < 84 ? 0.45 : 0.25), onbUit = vol(n => n >= 68 && n < 84 ? 0.4 : 0.1);
r = c.beOptimaal(stil, huis, null, { da: daDag, oi: onbIn, oe: onbUit }, opties());
assert(r.ok && r.markten && r.prijsMis === 0);
r.kwartieren.forEach((k, n) => {
  bijna(k.pin, c.beAllin(onbIn[n], false, j26), 'het huis op onbalans ' + n); bijna(k.pout, c.beAllin(onbUit[n], true, j26), 'teruglevering op onbalans ' + n);
  bijna(k.pda, c.beAllin(daDag[n], false, j26)); bijna(k.pdx, c.beAllin(daDag[n], true, j26));
});
assert(r.kwartieren.filter(k => k.plan.actie === 'net-laden').every(k => k.plan.via === 'onb' && k.t < t26 + 6 * 36e5), 'laden op onbalans in de goedkope nacht');
assert(r.kwartieren.some(k => k.plan.actie === 'net-ontladen'), 'ontladen naar het net');
assert(r.kwartieren.filter(k => k.plan.actie === 'net-huis').every(k => !k.plan.via), 'het huis heeft geen eigen markt: altijd onbalans');
// De score: de werkelijke accu stond stil, dus er is niets gehaald en alles gemist.
assert(r.max > 1, 'er viel iets te halen: ' + r.max);
bijna(r.opbrengst, 0, 'niets gehaald', 0.02); bijna(r.score, 0, 'score', 0.01);
bijna(r.gemist, r.gemistMarkt + r.gemistMoment, 'gemist = markt + moment');
bijna(r.max, r.stil - r.rond, 'max = stil − beste plan dat eindigt waar het begon');
bijna(r.opbrengst, r.max - r.gemist);
// Het huis op day-ahead inkopen kan niet meer: met day-ahead overdag veel goedkoper dan onbalans kost een stilstaande
// accu gewoon de onbalansprijs.
const huisDa = c.beOptimaal(stil, huis, null, { da: vol(0.01), oi: vol(0.3), oe: vol(0.1) }, opties());
bijna(huisDa.stil, T * (0.25 + idle) * c.beAllin(0.3, false, j26), 'het huis op onbalans', 1e-9);
// Laden op day-ahead: huis en accu samen binnen het vermogen (5 kW = 1,25 kWh per kwartier). Op onbalans mag het net meer leveren.
const laadDa = c.beOptimaal(stil, huis, null, { da: vol(n => n < 24 ? 0.02 : 0.3), oi: vol(n => n < 24 ? 0.25 : 0.3), oe: vol(n => n >= 68 && n < 84 ? 0.6 : 0.1) }, opties());
const daKw = laadDa.kwartieren.filter(k => k.plan.actie === 'net-laden' && k.plan.via === 'da');
assert(daKw.length > 0, 'goedkoop laden op day-ahead');
daKw.forEach(k => { assert(k.plan.imp <= 5 / 4 + 1e-9, 'day-ahead: huis en accu samen binnen het vermogen: ' + k.plan.imp); bijna(k.plan.laadNet, k.plan.A, 'wat de accu in gaat'); });
const laadOnb = c.beOptimaal(stil, huis, null, { da: vol(0.3), oi: vol(n => n < 24 ? 0.02 : 0.3), oe: vol(n => n >= 68 && n < 84 ? 0.6 : 0.1) }, opties());
assert(laadOnb.kwartieren.some(k => k.plan.actie === 'net-laden' && k.plan.via === 'onb' && k.plan.imp > 5 / 4 + 0.1), 'onbalans: het huisverbruik komt bovenop het laadvermogen');
// Alleen wat de accu in gaat telt tegen de day-ahead-prijs; het huis in hetzelfde kwartier tegen onbalans.
daKw.slice(0, 3).forEach(k => bijna(k.plan.kost, (k.plan.imp - k.plan.laadNet) * k.pin + k.plan.laadNet * k.pda, 'kosten bij laden op day-ahead'));
// Ontladen: het huis gaat eraf. Wat het net op gaat is wat de accu levert min huis en stilstand.
const ontKw = laadDa.kwartieren.filter(k => k.plan.actie === 'net-ontladen');
assert(ontKw.length > 0);
ontKw.forEach(k => { bijna(k.plan.exp, k.plan.B - 0.25 - idle, 'naar het net = accu − huis'); assert(k.plan.exp <= 5 / 4 - 0.25 - idle + 1e-9); bijna(k.plan.ontNet, k.plan.exp); });
// Verkopen op day-ahead als die hoger is dan onbalans; zonder day-ahead-verkoop is het maximum lager.
const verkoopDa = c.beOptimaal(stil, huis, null, { da: vol(n => n < 24 ? 0.05 : n >= 68 && n < 84 ? 0.6 : 0.25), oi: vol(n => n < 24 ? 0.05 : 0.3), oe: vol(0.1) }, opties());
assert(verkoopDa.kwartieren.some(k => k.plan.actie === 'net-ontladen' && k.plan.via === 'da'), 'verkopen op day-ahead');
assert(verkoopDa.zonderDa.max < verkoopDa.max - 0.5, 'day-ahead-verkoop levert hier duidelijk meer op: ' + verkoopDa.max + ' / ' + verkoopDa.zonderDa.max);
assert(verkoopDa.som.plan.ontDaKwh > 1 && verkoopDa.som.echt.ontDaKwh === 0);
let hv = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: verkoopDa });
assert(hv.includes('<strong>Verkopen op day-ahead</strong> doet Balans niet') && hv.includes('extra op') && hv.includes('Met alleen de markten die Balans nu gebruikt'));
// Is day-ahead nooit hoger, dan maakt het niets uit, en zegt de pagina dat.
assert(Math.abs(r.zonderDa.max - r.max) < 0.005 || r.zonderDa.max <= r.max);
// Ligt de day-ahead-prijs nooit boven de onbalansprijs voor terugleveren, dan levert verkopen op day-ahead niets op.
const geenVoordeel = c.beOptimaal(stil, huis, null, { da: vol(0.1), oi: vol(n => n < 24 ? 0.02 : 0.3), oe: vol(n => n >= 68 && n < 84 ? 0.6 : 0.1) }, opties());
bijna(geenVoordeel.zonderDa.max, geenVoordeel.max, 'zonder voordeel geen verschil', 0.005); assert(geenVoordeel.max > 1);
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: geenVoordeel }).includes('had deze dag niets extra opgeleverd'));
// Wat de accu deed, in getallen: de tabel plan tegenover werkelijk.
const som = verkoopDa.som.plan;
bijna(som.laadKwh, verkoopDa.kwartieren.reduce((s, k) => s + k.plan.laadNet, 0)); bijna(som.ontKwh, verkoopDa.kwartieren.reduce((s, k) => s + k.plan.ontNet, 0));
assert(hv.includes('Wat deed de accu: het beste plan tegenover de werkelijkheid') && hv.includes('Geladen uit het net') && hv.includes('waarvan op day-ahead') && hv.includes('doet Balans niet') && hv.includes('Huis uit de accu'));
// De score is opbrengst gedeeld door het maximum (niet door de kosten): een werkelijke dag die het plan zelf volgt,
// haalt ongeveer 100%.
const alsPlan = (tot) => dag(t26, { gi: n => Math.round((n < tot ? r.kwartieren[n].plan.imp : 0.25 + idle) * 1000), ge: n => Math.round((n < tot ? r.kwartieren[n].plan.exp : 0) * 1000),
  bc: n => Math.round((n < tot ? r.kwartieren[n].plan.x : 0) * 1000), bd: n => Math.round((n < tot ? r.kwartieren[n].plan.y : 0) * 1000) });
const vol100 = c.beOptimaal(alsPlan(T), huis, null, { da: daDag, oi: onbIn, oe: onbUit }, opties());
bijna(vol100.score, 1, 'het plan volgen is 100%', 0.03); bijna(vol100.score, vol100.opbrengst / vol100.max); assert(Math.abs(vol100.max - vol100.stil) > 1, 'max is iets anders dan de kosten');
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: vol100 }).includes('aria-label="' + Math.round(vol100.score * 100) + '% van het maximum"'));
// Vlakke prijzen op beide markten: niets te halen, geen score.
assert.equal(c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.2), oe: vol(0.2) }, opties()).score, null);
// Zonder onbalansprijzen blijft day-ahead over (ook als schatting voor teruglevering): zelfde plan als met één reeks.
const alleenDa = c.beOptimaal(stil, huis, null, { da: kaal, oi: vol(null), oe: vol(null) }, opties()), reeks = c.beOptimaal(stil, huis, null, kaal, opties());
assert.equal(alleenDa.prijsMis, T); assert.equal(reeks.prijsMis, 0); assert.equal(reeks.markten, false);
bijna(alleenDa.plan.kosten, reeks.plan.kosten);
// Ontbreken er onbalansprijzen, dan is het maximum niet te berekenen: geen score, geen plan, geen grafieken, wel een
// duidelijke melding en wat eraan te doen is.
assert.equal(alleenDa.volledig, false); assert.equal(reeks.volledig, true); assert.equal(r.volledig, true);
const onvolledig = (tennet) => c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: alleenDa, tennet });
let ho = onvolledig(undefined);
assert(ho.includes('role="alert"') && ho.includes('Het beste plan is voor deze dag niet te berekenen.') && ho.includes('Van 96 van de 96 kwartieren ontbreekt de onbalansprijs') && ho.includes('vertekend beeld'));
for (const weg of ['van het maximum gehaald', 'Maximaal haalbaar', 'data-opt-grafiek', 'Wanneer was wat slim?', 'za-opt-kwartieren', 'Uitgangspunten']) assert(!ho.includes(weg), 'bij ontbrekende prijzen niet tonen: ' + weg);
assert(ho.includes('<select id="za-opt-dag">') && ho.includes('Stroomkosten van deze dag met de werkelijke sturing'));
// Wat eraan te doen is, hangt af van de TenneT-koppeling.
assert(ho.includes('Met een eigen TenneT-sleutel') && ho.includes('Settlement Prices'));
assert(onvolledig({ sleutel: false, aan: true }).includes('Met een eigen TenneT-sleutel'));
assert(onvolledig({ sleutel: true, aan: false }).includes('staat uit'));
assert(onvolledig({ sleutel: true, aan: true, bezig: true }).includes('worden nu bij TenneT opgehaald'));
assert(onvolledig({ sleutel: true, aan: true }).includes('worden bij TenneT opgevraagd; deze pagina ververst vanzelf'));
const heleDag = { start: t26 - 3600000, end: t26 + 97 * 900000, op: t26 + 30 * 3600000, n: 0, fout: '' };
assert(onvolledig({ sleutel: true, aan: true, poging: heleDag }).includes('(nog) geen officiële prijs'));
assert(onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, heleDag, { fout: 'TenneT weigert de sleutel.' }) }).includes('Ophalen bij TenneT mislukte om 06:00: TenneT weigert de sleutel.'));
// Een geweigerd bereik: de plugin probeert het korter, zonder "na een kwartier".
const korter = onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, heleDag, { fout: 'TenneT weigert een bereik van 27 dagen (HTTP 422).', kleiner: true }) });
assert(korter.includes('TenneT weigert een bereik van 27 dagen (HTTP 422). De plugin vraagt binnen een paar minuten een korter bereik op') && !korter.includes('na een kwartier'));
// Een sleutel zonder toegang blijft geweigerd: niet beloven dat het over een kwartier opnieuw gaat.
const geweigerd = onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, heleDag, { fout: 'TenneT weigert de sleutel voor verrekenprijzen.', geenToegang: true }) });
assert(geweigerd.includes('Zolang de sleutel geen toegang heeft') && !geweigerd.includes('na een kwartier'));
// Staat het paneel uit, dan is dat de melding, ook als er (nog) geen status van de koppeling is.
assert(onvolledig({ aan: false }).includes('staat uit') && !onvolledig({ aan: false }).includes('Met een eigen TenneT-sleutel'));
// Een foutmelding van buiten komt als tekst op de pagina, niet als HTML.
const vreemd = onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, heleDag, { fout: 'Unexpected token <, "<!DOCTYPE "...' }) });
assert(vreemd.includes('&lt;!DOCTYPE') && !vreemd.includes('<!DOCTYPE'));
assert(c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], reden: 'fout', fout: '<b>x</b>' }).includes('(&lt;b&gt;x&lt;/b&gt;)'));
// Al opgehaald, ruim na de dag zelf: er komt geen prijs meer bij en de dag wordt niet opnieuw opgevraagd.
const opgehaald = { start: t26 - 3600000, end: t26 + 97 * 900000, op: t26 + 3 * 86400000 + 13 * 3600000 };
const definitief = onvolledig({ sleutel: true, aan: true, gedaan: [opgehaald], poging: heleDag });
assert(definitief.includes('TenneT heeft voor deze kwartieren geen officiële prijs (opgehaald op 11 dec om 13:00)') && definitief.includes('vraagt deze dag alleen opnieuw op als er van de hele dag niets binnenkwam, hooguit eens per zes uur.'), definitief.slice(definitief.indexOf('TenneT'), definitief.indexOf('TenneT') + 200));
// De afgelopen 24 uur: het eind ligt altijd na het opgehaalde stuk. Een stuk dat tot "nu" reikte (open) dekt het toch;
// zonder die regel bleef er "worden opgevraagd; ververst vanzelf" staan terwijl de volgende aanvraag zes uur weg is.
{
  const kort = Object.assign({}, heleDag, { end: t26 + 90 * 900000 });
  assert(onvolledig({ sleutel: true, aan: true, poging: kort }).includes('worden bij TenneT opgevraagd'), 'een gesloten stuk dat eerder eindigt, dekt niet');
  assert(onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, kort, { open: true }) }).includes('(nog) geen officiële prijs'), 'een open stuk wel');
  assert(onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, kort, { open: true, end: t26 }) }).includes('worden bij TenneT opgevraagd'), 'een open stuk van voor de dag niet');
  // De prijzen kwamen binnen maar pasten niet in de opslag: dat staat er, ook als het stuk van ruim na de dag is.
  const vol = onvolledig({ sleutel: true, aan: true, gedaan: [opgehaald], poging: Object.assign({}, heleDag, { fout: 'De prijzen van TenneT pasten niet in de opslag van de browser.', opslag: true }) });
  assert(vol.includes('pasten niet meer in de opslag van de browser') && !vol.includes('geen officiële prijs'), vol.slice(vol.indexOf('TenneT'), vol.indexOf('TenneT') + 200));
}
// Opgehaald binnen twee dagen na de dag: het kan nog komen.
assert(onvolledig({ sleutel: true, aan: true, gedaan: [Object.assign({}, opgehaald, { op: t26 + 30 * 3600000 })], poging: heleDag }).includes('(nog) geen officiële prijs'));
// Een poging die deze dag niet dekt, zegt niets over deze dag.
assert(onvolledig({ sleutel: true, aan: true, poging: Object.assign({}, heleDag, { start: t26 + 900000 }) }).includes('worden bij TenneT opgevraagd'));
assert(!/NaN|undefined|Infinity/.test(ho));

// 12. beOptMarkt: wat Balans per kwartier op welke markt afrekende.
function brondag(fn) {
  return { period: '2026-12-08', interval: 'day', day_detail: { intervals: vol(n => Object.assign({ timestamp: new Date(t26 + n * 900000).toISOString(), grid_import_kwh: 0, grid_export_kwh: 0,
    market_breakdown: { available: true, include_vat: true, purchases: [], sales: [] } }, fn(n))) } };
}
const mb = (purchases, sales, btw = true) => ({ market_breakdown: { available: true, include_vat: btw, purchases, sales: sales || [] } });
let m = c.beOptMarkt(brondag(n => n < 4 ? mb([{ market: 'day_ahead', volume_kwh: 3, price_eur_per_kwh: 0.242 }])
  : n === 4 ? mb([{ market: 'day_ahead', volume_kwh: 2, price_eur_per_kwh: 0.242 }, { market: 'afrr', volume_kwh: 1.0004, price_eur_per_kwh: 0.121 }, { market: 'imbalance', volume_kwh: 0.5, price_eur_per_kwh: 0.3 }], [], false)
  : n === 5 ? mb([], [{ market: 'imbalance', volume_kwh: 0, price_eur_per_kwh: 0.363 }, { market: 'afrr', volume_kwh: 0.9, price_eur_per_kwh: 1.21 }]) : {}), '2026-12-08');
assert(m && m.volledig === true); assert.equal(m.t, t26);
['da', 'oi', 'ai', 'oe', 'ae'].forEach(v => { assert.equal(m[v].length, T); assert.equal(m[v + 'p'].length, T); });
assert.equal(m.da[0], 3000); assert.equal(m.dap[0], 20000, 'prijs zonder btw, in 0,001 cent');
assert.equal(m.da[4], 2000); assert.equal(m.ai[4], 1000); assert.equal(m.aip[4], 12100); assert.equal(m.dap[4], 24200); assert.equal(m.oip[4], 30000, 'zonder include_vat is de prijs al kaal');
assert.equal(m.oe[5], 0); assert.equal(m.oep[5], 30000, 'een prijs zonder volume blijft bewaard'); assert.equal(m.ae[5], 900); assert.equal(m.aep[5], 100000);
assert.equal(m.dap[10], null); assert.equal(m.da[10], 0);
assert(c.beOptMarktGeldig(m, t26, T) && !c.beOptMarktGeldig(m, t26 + 1, T) && !c.beOptMarktGeldig(null, t26, T));
// Een onbekende markt, een onmogelijke prijs of een kwartier met uitwisseling zonder opgave: niet volledig.
assert.equal(c.beOptMarkt(brondag(n => n === 7 ? mb([{ market: 'nieuw', volume_kwh: 1, price_eur_per_kwh: 0.1 }]) : {}), '2026-12-08').volledig, false);
assert.equal(c.beOptMarkt(brondag(n => n === 7 ? mb([{ market: 'imbalance', volume_kwh: 1, price_eur_per_kwh: 7.9e28 }]) : {}), '2026-12-08').volledig, false);
assert.equal(c.beOptMarkt(brondag(n => n === 7 ? { grid_import_kwh: 1, market_breakdown: { available: false } } : {}), '2026-12-08').volledig, false);
assert.equal(c.beOptMarkt(brondag(() => ({})), '2026-12-09'), null, 'andere dag');
assert.equal(c.beOptMarkt({ period: '2026-12-08', day_detail: null }, '2026-12-08'), null);

// 13. beOptPrijzen: Balans' eigen onbalansprijs gaat voor de cache; een onmogelijke prijs telt als onbekend.
const dPrijs = Object.assign(dag(t26), { s: vol(0) }), epex = { t: t26, p: kaal.map(v => Math.round(v * 1e5)) };
const cache = { [t26]: { ki: 0.11, ke: 0.09, klaar: true }, [t26 + 900000]: { ki: 0.12, ke: 0.08, klaar: true }, [t26 + 1800000]: { ki: 99, ke: 0.07, klaar: true }, [t26 + 3600000]: { ki: 0.5, ke: 0.4, klaar: false } };
const mPrijs = c.beOptMarkt(brondag(n => n === 0 ? mb([{ market: 'imbalance', volume_kwh: 1, price_eur_per_kwh: 0.605 }]) : {}), '2026-12-08');
let pr = c.beOptPrijzen(dPrijs, mPrijs, epex, cache);
bijna(pr.da[0], 0.05); bijna(pr.da[70], 0.4);
bijna(pr.oi[0], 0.5, 'prijs van Balans'); bijna(pr.oe[0], 0.09, 'cache voor de andere kant');
bijna(pr.oi[1], 0.12); bijna(pr.oe[1], 0.08);
assert.equal(pr.oi[2], null, 'boven de prijsgrens'); bijna(pr.oe[2], 0.07); assert.equal(pr.oi[3], null); assert.equal(pr.oe[3], null);
// Een voorlopige prijs (halverwege het kwartier geschat) telt niet als bekend.
assert.equal(pr.oi[4], null); assert.equal(pr.oe[4], null);
assert.equal(c.beOptPrijzen(dPrijs, null, null, cache), null, 'zonder day-ahead-prijzen geen plan');

// 14. De werkelijke dag tegen wat Balans afrekende. Alles op day-ahead gekocht terwijl onbalans elk kwartier
// goedkoper was: het verschil is marktkeuze, niet het moment.
const giKwh = Math.round((0.25 + idle) * 1000) / 1000;
const opDa = c.beOptMarkt(brondag(() => mb([{ market: 'day_ahead', volume_kwh: giKwh, price_eur_per_kwh: 0.2 * 1.21 }])), '2026-12-08');
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.18), oe: vol(0.05) }, opties({ markt: opDa }));
assert(r.ok && r.markt && r.marktVolledig === true && r.onbekendKwh < 1e-9);
bijna(r.echt.kosten, T * giKwh * c.beAllin(0.2, false, j26), 'werkelijk = volume × day-ahead all-in', 1e-6);
bijna(r.gemistMarkt, T * giKwh * 0.02 * 1.21, 'marktkeuze: het prijsverschil met btw', 1e-6);
bijna(r.gemistMoment, 0, 'geen ander moment', 0.02);
bijna(r.markt.da.kwh, T * giKwh); assert.equal(r.markt.da.kwartieren, T);
const altOnb = r.markt.da.alt.onb;
assert.equal(altOnb.beter, T); bijna(altOnb.beterEur, T * giKwh * 0.0242, 'beter', 1e-6); bijna(altOnb.eigen - altOnb.eur, T * giKwh * 0.0242, 'alles op onbalans', 1e-6);
assert.equal(r.markt.da.alt.da, undefined, 'geen vergelijking met de eigen markt');
assert(r.kwartieren.every(k => k.echt.via === 'da' && Math.abs(k.echt.markt.da - giKwh) < 1e-9));
let hm = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(hm.includes('Inkoop op day-ahead') && hm.includes('onbalans in 96 van 96 kwartieren') && hm.includes('goedkoper') && !hm.includes('Inkoop op aFRR'));
assert(hm.includes('Marktkeuze: dezelfde stroom') && hm.includes('gemist'));
assert(hm.includes('opt-poi') && hm.includes('opt-poe') && hm.includes('opt-pda') && hm.includes('Gearceerd: via day-ahead'), 'markten in de grafiek');
// De arcering staat precies op de staven van laden en ontladen via day-ahead (plan en werkelijk).
const opDaKw = (res, kant) => res.kwartieren.filter(k => Math.abs(k[kant].A - k[kant].B) >= 0.005 && k[kant].via === 'da' && !(k[kant].A - k[kant].B < 0 && !(k[kant].exp > 0.01))).length;
assert.equal((hm.match(/class="opt-arcering"/g) || []).length, opDaKw(r, 'plan') + opDaKw(r, 'echt'));
assert(!/NaN|undefined|Infinity/.test(hm));
assert(c.beOptKwartierTekst(r, 0).includes('onbalans afnemen') && c.beOptKwartierTekst(r, 0).includes('(day-ahead)'));
// Omgekeerd: op onbalans gekocht terwijl day-ahead goedkoper was.
const opOnb = c.beOptMarkt(brondag(() => mb([{ market: 'imbalance', volume_kwh: giKwh, price_eur_per_kwh: 0.3 * 1.21 }])), '2026-12-08');
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.3), oe: vol(0.05) }, opties({ markt: opOnb }));
// Het huis kan niet op day-ahead: voor de toegestane markten was onbalans goed. De tabel laat wel zien dat day-ahead
// goedkoper was geweest.
bijna(r.gemistMarkt, 0, 'het huis loopt op onbalans', 1e-6); assert.equal(r.markt.oi.alt.da.beter, T);
// aFRR tegen een prijs onder beide markten: de werkelijke dag is beter dan het plan.
const opAfrr = c.beOptMarkt(brondag(() => mb([{ market: 'afrr', volume_kwh: giKwh, price_eur_per_kwh: 0 }])), '2026-12-08');
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.18), oe: vol(0.05) }, opties({ markt: opAfrr }));
assert(r.gemist < -1 && r.gemistMarkt < -1, 'beter dan het plan: ' + r.gemist);
assert(r.markt.ai.alt.da.beter === 0 && r.markt.ai.alt.onb.beter === 0);
hm = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(hm.includes('Beter dan het plan') && hm.includes('Inkoop op aFRR') && hm.includes('in geen enkel kwartier') && hm.includes('gewonnen'));
// Volume dat Balans niet per markt opgeeft, telt tegen de prijs van het plan en wordt gemeld.
const half = c.beOptMarkt(brondag(() => mb([{ market: 'day_ahead', volume_kwh: 0.1, price_eur_per_kwh: 0.242 }])), '2026-12-08');
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.18), oe: vol(0.05) }, opties({ markt: half }));
bijna(r.onbekendKwh, T * (giKwh - 0.1), 'onbekend volume', 1e-6);
bijna(r.echt.kosten, T * (0.1 * c.beAllin(0.2, false, j26) + (giKwh - 0.1) * c.beAllin(0.18, false, j26)), 'rest tegen de planprijs', 1e-6);
// Een opgave van een andere dag wordt genegeerd.
assert.equal(c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.18), oe: vol(0.05) }, opties({ markt: Object.assign({}, opDa, { t: t26 + 86400000 }) })).markt, null);
// Een onbalanspiek ver boven de day-ahead-prijzen wordt in de grafiek afgekapt en gemeld.
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(n => n === 40 ? 4 : 0.25), oe: vol(0.1) }, opties());
hm = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(hm.includes('Prijzen buiten de schaal zijn afgekapt'));
assert(!c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: reeks }).includes('afgekapt'));

// Een deel van de day-ahead-kwartieren zonder onbalansprijs: dat deel blijft buiten de vergelijking, met uitleg.
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(n => n < 48 ? 0.1 : null), oe: vol(0.05) }, opties({ markt: opDa }));
assert.equal(r.markt.da.alt.onb.kwartieren, 48); bijna(r.markt.da.alt.onb.kwh, 48 * giKwh);
hm = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(hm.includes('12,9 kWh niet vergeleken: geen onbalansprijs bekend') && hm.includes('Waarom ontbreekt een onbalansprijs?') && hm.includes('Van 48 van de 96 kwartieren ontbreekt de onbalansprijs') && !hm.includes('van het maximum gehaald'));
// Nergens een onbalansprijs: dat staat er, in plaats van een lege cel.
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(null), oe: vol(null) }, opties({ markt: opDa }));
assert.equal(r.markt.da.alt.onb, undefined);
hm = c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r });
assert(hm.includes('Op onbalans: geen prijs bekend') && hm.includes('Waarom ontbreekt een onbalansprijs?'));
// Alles bekend: geen uitleg over ontbrekende prijzen.
r = c.beOptimaal(stil, huis, null, { da: daVlak, oi: vol(0.18), oe: vol(0.05) }, opties({ markt: opDa }));
assert(!c.beOptimaalHtml({ dag: '2026-12-08', dagen: ['2026-12-08'], res: r }).includes('Waarom ontbreekt'));

// 15. Blokken: een kort blok tussen twee gelijke gaat erin op; de markten tellen per blok mee.
const kw = (actie, via, n) => ({ t: t26 + n * 900000, pin: 0.3, pout: 0.2, plan: { actie, via, A: actie === 'net-laden' ? 1 : 0, B: 0, imp: actie === 'net-huis' ? 0.3 : 1.3, exp: 0, af: 0 } });
const reeksKw = [].concat([0, 1, 2, 3].map(n => kw('net-laden', 'da', n)), [kw('net-huis', 'onb', 4)], [5, 6, 7, 8].map(n => kw('net-laden', 'onb', n)), [9, 10, 11].map(n => kw('net-huis', 'da', n)));
assert.equal(c.beOptimaalBlokken(reeksKw, 'plan').length, 4);
blokken = c.beOptimaalBlokken(reeksKw, 'plan', true);
assert.equal(blokken.length, 2);
assert(blokken[0].actie === 'net-laden' && blokken[0].onderbroken && blokken[0].tot === t26 + 9 * 900000); bijna(blokken[0].kwh, 8);
bijna(blokken[0].via.da, 4); bijna(blokken[0].via.onb, 4);
assert.equal(c.beOptViaTekst(blokken[0].via), 'day-ahead 50%, onbalans 50%');
assert.equal(c.beOptViaTekst({ da: 3 }), 'day-ahead'); assert.equal(c.beOptViaTekst({ da: 9.8, afrr: 0.2 }), 'day-ahead'); assert.equal(c.beOptViaTekst({}), '');
assert(!blokken[1].onderbroken && blokken[1].actie === 'net-huis');
// Drie kwartieren ertussen is geen korte onderbreking.
assert.equal(c.beOptimaalBlokken([].concat([0, 1].map(n => kw('net-laden', 'da', n)), [2, 3, 4].map(n => kw('net-huis', 'da', n)), [5, 6].map(n => kw('net-laden', 'da', n))), 'plan', true).length, 3);

// 9. Snelheid: een dag met 400 standen en 10 kW blijft ruim onder een seconde, ook met zes zoekrondes (2027).
const t = Date.now();
c.beOptimaal(stil27, huis, null, kaal, opties({ jaar: '2027', kwh: 20, kw: 10 }));
assert(Date.now() - t < 1000, 'te traag: ' + (Date.now() - t) + ' ms');

// 10. Review van 21-12-2026 (7.9).
// Een accu die niets doet op een dag met zon tegen een negatieve prijs: opbrengst nul, niet negatief. Terugregelen
// is sturing: het zit in het maximum, niet in "een accu die niets doet".
{
  const zon = n => n >= 40 && n < 56, hz = vol(n => zon(n) ? -2 : 0.25), pz = vol(n => zon(n) ? 2.2 : 0), neg = vol(n => zon(n) ? -0.30 : 0.2);
  const dz = dag(t26, { gi: n => zon(n) ? 0 : Math.round((0.25 + idle) * 1000), ge: n => zon(n) ? Math.round((2 - idle) * 1000) : 0 });
  const rz = c.beOptimaal(dz, hz, pz, neg, opties());
  bijna(rz.opbrengst, 0, 'accu deed niets: geen opbrengst en geen verlies', 0.02);
  bijna(rz.echt.kosten, rz.stil, 'werkelijk = een accu die niets doet', 0.02);
  assert(rz.max > 1, 'terugregelen en laden waren iets waard: ' + rz.max); assert(rz.gemist > 1); bijna(rz.score, 0, 'niets gehaald', 0.01);
  assert(rz.kwartieren.some(k => k.plan.af > 0.5), 'het plan regelt terug');
}
// Zonder opgave per markt: speelt de werkelijke dag het plan na, dan is ook zonder verkoop op day-ahead hooguit
// 100% gehaald (eerder kreeg de werkelijke dag die verkoop wel en het plan niet).
{
  const P = { da: kaal, oi: kaal.map(p => p + 0.02), oe: kaal.map(p => p - 0.08) };
  const r1 = c.beOptimaal(stil, huis, null, P, opties());
  assert(r1.som.plan.ontDaKwh > 0.5, 'het plan verkoopt op day-ahead: ' + r1.som.plan.ontDaKwh);
  const na = dag(t26, { gi: n => Math.round(r1.kwartieren[n].plan.imp * 1000), ge: n => Math.round(r1.kwartieren[n].plan.exp * 1000),
    bc: n => Math.round(r1.kwartieren[n].plan.x * 1000), bd: n => Math.round(r1.kwartieren[n].plan.y * 1000) });
  const r2 = c.beOptimaal(na, huis, null, P, opties());
  bijna(r2.gemist, 0, 'het plan nagespeeld: niets gemist', 0.02); bijna(r2.score, 1, '100%', 0.01);
  assert(r2.zonderDa.score <= 1.01, 'zonder day-ahead-verkoop hooguit 100%: ' + r2.zonderDa.score);
  assert(r2.zonderDa.gemist >= -0.02, 'en niet beter dan dat plan: ' + r2.zonderDa.gemist);
  assert(r2.zonderDa.max < r2.max - 0.05, 'verkopen op day-ahead was iets waard');
}
// Een gemeten beginlading die niet bij het verloop past, wordt opgeschoven en dat staat erbij.
{
  const leeg = dag(t26, { gi: Math.round((0.25 + idle) * 1000), bd: n => n < 8 ? 500 : 0 });
  const rv = c.beOptimaal(leeg, huis, null, kaal, opties({ soc0: 0.05 }));
  assert.equal(rv.start.gemeten, true); assert.equal(rv.start.verschoven, true); assert.equal(rv.start.gemetenSoc, 0.05); assert(rv.start.soc > 0.4);
  assert.equal(c.beOptimaal(stil, huis, null, kaal, opties({ soc0: 0.5 })).start.verschoven, false);
  assert.equal(c.beOptimaal(stil, huis, null, kaal, opties({ soc0: null })).start.verschoven, false);
}

// 11. Geen afrondingspiekjes (gemeld door de beheerder, 21-12-2026): de inhoud telt in stappen, en een stap meer dan
// het huis vraagt gaf steeds een tiende kWh "ontladen naar het net". Het plan rondt nu naar beneden af.
{
  let zaad = 11; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  const wissel = vol(() => 0.05 + rnd() * 0.45), zonnig = wissel.map((h, n) => n > 40 && n < 60 ? h - 0.3 - rnd() : h);
  const prijs = vol(n => 0.10 + 0.08 * Math.sin(n / 7) + rnd() * 0.04), P = { da: prijs, oi: prijs.map(p => p + (rnd() - 0.4) * 0.1), oe: prijs.map(p => p + (rnd() - 0.6) * 0.1) };
  for (const h of [wissel, zonnig]) {
    const dg = dag(t26, { gi: n => Math.max(0, Math.round((h[n] + idle) * 1000)), ge: n => Math.max(0, Math.round(-(h[n] + idle) * 1000)) });
    const rr = c.beOptimaal(dg, h, null, P, opties({ kwh: 48.2, kw: 12, soc0: 0.5 }));
    const d = 48.2 * 0.95 / 400, stapOnt = d * 0.965 * model.e, stapLaad = d / model.e;
    rr.kwartieren.forEach((k, n) => {
      const basis = h[n] + idle;
      assert(!(k.plan.B > 0 && basis > 0 && k.plan.exp > 1e-9 && k.plan.exp < stapOnt - 1e-9), 'restje naar het net in kwartier ' + n + ': ' + k.plan.exp);
      assert(!(k.plan.A > 0 && basis < 0 && k.plan.imp > 1e-9 && k.plan.imp < stapLaad - 1e-9), 'restje uit het net in kwartier ' + n + ': ' + k.plan.imp);
      // "Ontladen naar het net" alleen als het meeste het net op gaat.
      if (k.plan.B > 0.01) assert.equal(k.plan.actie, k.plan.exp > 0.01 && k.plan.exp >= k.plan.B / 2 ? 'net-ontladen' : 'accu-huis', 'actie in kwartier ' + n);
    });
    assert(rr.kwartieren.some(k => k.plan.actie === 'accu-huis') && rr.kwartieren.some(k => k.plan.actie === 'net-ontladen'), 'beide soorten komen voor');
    assert(rr.max > 0 && rr.gemist > 0);
  }
}

console.log('beste-plan: ok');
