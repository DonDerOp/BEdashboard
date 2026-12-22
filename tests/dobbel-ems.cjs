// 7.9: de dobbelsteen-EMS op "Beste plan achteraf" (beOptDobbel, beOptDobbelHtml). Synthetische dagen; getest tegen
// het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const c = { BE_ZA_RHO: 0.965, BTW: 1.21, OPSLAG: 0.02, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161,
  beOvSettings: { compare: { rte: 85 } }, document: { addEventListener() {} }, window: {}, BE_ACCU_BALANS_KEY: 'be_accu_balans_v1',
  localStorage: { getItem: () => null, setItem() {} } };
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
vm.runInContext(tussen('  // 7.9: achteraf het beste plan voor één dag', '  // Tarieven en verliezen: het instelvenster.') + '\nthis.DOBBEL = BE_DOBBEL;', c);
const bijna = (a, b, m, marge = 1e-9) => assert(Math.abs(a - b) < marge, (m || '') + ' ' + a + ' ≠ ' + b);
const T = 96, model = c.beOvVerliesModel({ rte: 85, idleW: 75 }), idle = 75 / 4000, e = model.e, rho = 0.965;
const vol = v => Array.from({ length: T }, (_, n) => (typeof v === 'function' ? v(n) : v));
const t26 = Date.parse('2026-12-08T00:00:00+01:00'), t27 = Date.parse('2027-01-12T00:00:00+01:00');
// Een dag met zon tussen 10 en 15 uur; de werkelijke accu stond stil. Twee markten: day-ahead en onbalans.
const huis = vol(n => (n >= 40 && n < 60 ? -0.6 : 0.3));
const prijzen = { da: vol(n => (n < 24 ? 0.05 : n >= 68 && n < 84 ? 0.4 : 0.2)), oi: vol(n => 0.1 + 0.3 * ((n * 7) % 11) / 11), oe: vol(n => 0.08 + 0.3 * ((n * 7) % 11) / 11) };
function geval(t0, jaar, extra = {}) {
  const dag = { t: t0, gi: huis.map(h => Math.round(Math.max(0, h + idle) * 1000)), ge: huis.map(h => Math.round(Math.max(0, -(h + idle)) * 1000)), bc: vol(0), bd: vol(0), s: vol(0) };
  return c.beOptimaal(dag, huis, null, prijzen, Object.assign({ kwh: 10, kw: 5, min: 0.05, jaar, model, soc0: 0.5 }, extra));
}
const r = geval(t26, '2026');
assert(r.ok && r.volledig, 'het plan is er');
bijna(r.verlies.e, e, 'het verliesmodel staat in de uitkomst'); bijna(r.verlies.idle, idle);

// 1. Hetzelfde zaad geeft dezelfde worp; een ander zaad een andere. Zonder zaad dat van de uren zelf.
const d = c.beOptDobbel(r, 12345, 400);
assert.deepEqual(JSON.parse(JSON.stringify(c.beOptDobbel(r, 12345, 400))), JSON.parse(JSON.stringify(d)), 'herhaalbaar');
assert.notDeepEqual(c.beOptDobbel(r, 12346, 400).lijst.map(s => s.oog), d.lijst.map(s => s.oog));
assert.equal(c.beOptDobbel(r).zaad, Math.floor(t26 / 900000)); assert.equal(c.beOptDobbel(r).aantal, 1000);
assert.equal(d.lijst.length, T); assert.equal(d.aantal, 400);

// 2. Elk kwartier doet wat het oog zegt, binnen vermogen en inhoud, en de boekhouding klopt.
const U = 10 * 0.95, per = 5 / 4;
let inhoud = (0.5 - 0.05) * 10, kost = 0;
const gezien = new Set();
d.lijst.forEach((s, n) => {
  assert(s.oog >= 1 && s.oog <= 6 && Number.isInteger(s.oog)); gezien.add(s.oog);
  assert.equal(s.wat, c.DOBBEL[s.oog]);
  const basis = huis[n] + idle;
  let A = 0, B = 0;
  if (s.oog === 1) A = Math.min(per, (U - inhoud) / e);
  else if (s.oog === 6) B = Math.min(per, inhoud * rho * e);
  else if (s.oog !== 3) { if (basis > 0) B = Math.min(basis, per, inhoud * rho * e); else A = Math.min(-basis, per, (U - inhoud) / e); }
  bijna(s.A, Math.max(0, A), 'laden kwartier ' + n); bijna(s.B, Math.max(0, B), 'ontladen kwartier ' + n);
  assert(s.A === 0 || s.B === 0, 'niet tegelijk laden en ontladen');
  inhoud += s.A * e - s.B / e / rho;
  assert(inhoud > -1e-9 && inhoud < U + 1e-9, 'tussen leeg en vol');
  bijna(s.soc, 0.05 + inhoud / 10, 'lading kwartier ' + n);
  bijna(s.imp - s.exp, basis + s.A - s.B, 'het net sluit de balans');
  // Alles tegen de onbalansprijs, all-in (2026: met saldering).
  const pin = prijzen.oi[n] * 1.21 + 0.02 + 0.11085, pout = prijzen.oe[n] * 1.21 - 0.02 + 0.11085;
  bijna(s.kost, s.imp * pin - s.exp * pout, 'kosten kwartier ' + n);
  kost += s.kost;
  if (s.oog === 3) { assert.equal(s.A, 0); assert.equal(s.B, 0); }
});
assert.equal(gezien.size, 6, 'alle zes de ogen komen voor');
bijna(d.toon.zonderEind, kost, 'som van de kwartieren (2026: geen correctie)');
// Het verschil in eindlading telt tegen de gemiddelde onbalansprijs voor afnemen, door het laadrendement.
const gemPin = prijzen.oi.reduce((a, p) => a + p * 1.21 + 0.02 + 0.11085, 0) / T, eindEcht = (r.eind.echt - 0.05) * 10;
bijna(d.gemPin, gemPin); bijna(d.toon.eindEur, (eindEcht - inhoud) / e * gemPin, 'verrekening eindlading');
bijna(d.toon.kosten, kost + d.toon.eindEur);
// Dezelfde schaal als de werkelijke opbrengst: max − (kosten − kosten van het plan).
bijna(d.toon.opbrengst, r.max - (d.toon.kosten - r.plan.kosten));

// 3. De cijfers over alle worpen: de eerste is de getoonde; gemiddelde, mediaan en uitersten kloppen met elkaar.
assert(d.slechtste <= d.mediaan && d.mediaan <= d.beste && d.slechtste <= d.gem && d.gem <= d.beste);
assert(d.toon.opbrengst >= d.slechtste - 1e-12 && d.toon.opbrengst <= d.beste + 1e-12);
assert(d.beste <= r.max + 0.25 * Math.abs(r.max) + 0.5, 'geen worp ver boven het beste plan: ' + d.beste + ' tegenover ' + r.max);
assert(d.gem < r.max, 'gemiddeld onder het maximum');
assert(d.verslagen >= 0 && d.verslagen <= d.aantal);
// De werkelijke accu stond stil (opbrengst rond nul): elke worp die erboven of eronder zit, telt aan de goede kant.
const een = c.beOptDobbel(r, 777, 1);
assert.equal(een.verslagen, een.toon.opbrengst < r.opbrengst - 1e-9 ? 1 : 0);
assert.equal(een.gem, een.toon.opbrengst); assert.equal(een.mediaan, een.toon.opbrengst);

// 4. Alleen "stil" (elk oog is 3): precies de accu die niets doet, dus opbrengst nul op de verrekening na.
{
  const oud = Object.assign({}, c.DOBBEL);
  for (let o = 1; o <= 6; o++) c.DOBBEL[o] = 'stil';
  const s = c.beOptDobbel(r, 1, 3);
  bijna(s.toon.zonderEind, r.stil, 'gelijk aan de accu die niets doet', 1e-9);
  assert(s.lijst.every(x => x.A === 0 && x.B === 0));
  // Alleen "volgen": de zon gaat de accu in en het huis leeft eruit; goedkoper dan stilstaan.
  for (let o = 1; o <= 6; o++) c.DOBBEL[o] = 'volgen';
  const v = c.beOptDobbel(r, 1, 3);
  assert(v.toon.zonderEind < r.stil - 0.5, 'volgen bespaart: ' + v.toon.zonderEind + ' tegenover ' + r.stil);
  assert(v.lijst.every(x => x.imp < 1e-9 || x.B < x.imp + 5 / 4), 'geen handel met het net');
  assert(v.toon.opbrengst <= r.max + 1e-6, 'onder het beste plan: ' + v.toon.opbrengst + ' tegenover ' + r.max);
  Object.assign(c.DOBBEL, oud);
}

// 5. 2027 met de correctie thuisbatterij: geen energiebelasting over wat uit het net via de accu weer het net op ging.
{
  const r27 = geval(t27, '2027'), d27 = c.beOptDobbel(r27, 12345, 50);
  let laad = 0, ont = 0, som = 0;
  d27.lijst.forEach(s => { laad += Math.min(s.imp, s.x); ont += Math.min(s.exp, s.y); som += s.kost; });
  const j = c.beJaarRegels('2027'), volume = c.beCorrectieVolume(laad, ont, j.factor);
  assert(volume > 0.5, 'er valt iets te corrigeren: ' + volume);
  bijna(d27.toon.corrEur, volume * j.ebBtw, 'correctie'); bijna(d27.toon.zonderEind, som - volume * j.ebBtw);
  // Zonder de correctie in de instellingen niet.
  c.beOvSettings.compare.ebCorrectie = false;
  assert.equal(c.beOptDobbel(geval(t27, '2027'), 12345, 50).toon.corrEur, 0);
  delete c.beOvSettings.compare.ebCorrectie;
}

// 6. Zonder volledig plan geen dobbelsteen; de weergave is dan leeg.
assert.equal(c.beOptDobbel(null), null); assert.equal(c.beOptDobbel({ ok: false }), null);
assert.equal(c.beOptDobbel(Object.assign({}, r, { volledig: false })), null);
assert.equal(c.beOptDobbelHtml(r, null), ''); assert.equal(c.beOptDobbelHtml(r, { uit: null }), '');

// 7. De weergave: dicht tenzij hij open stond, de vier tegels, de knop, twee grafieken met de dobbelsteen, en de zin
// over de werkelijke sturing past bij het aantal verslagen worpen.
{
  const dicht = c.beOptDobbelHtml(r, { uit: d, open: false }), open = c.beOptDobbelHtml(r, { uit: d, open: true });
  assert(/<details id="za-opt-dobbel"[^>]*>/.test(dicht) && !/<details id="za-opt-dobbel"[^>]* open/.test(dicht));
  assert(/<details id="za-opt-dobbel"[^>]* open/.test(open));
  for (const t of ['Deze worp', 'Gemiddeld over 400 worpen', 'Beste worp', 'Slechtste worp', 'data-opt-gooi', 'Dobbelsteen', 'Werkelijk']) assert(dicht.includes(t), t);
  assert.equal((dicht.match(/<svg /g) || []).length, 2, 'twee grafieken');
  assert(dicht.includes('opt-lijn opt-dobbel') && dicht.includes('opt-lijn opt-echt'));
  assert(!dicht.includes('Beste plan</text>'), 'geen baan van het plan in deze grafiek');
  assert(!/NaN|undefined|Infinity/.test(dicht), 'geen lege waarden');
  const zin = n => c.beOptDobbelHtml(r, { uit: Object.assign({}, d, { verslagen: n }) });
  assert(zin(400).includes('beter dan alle 400 worpen')); assert(zin(0).includes('alle 400 worpen deden het beter')); assert(zin(100).includes('beter dan 100 van de 400 worpen (25%)'));
  // In de pagina staat hij na de markten, en de gewone grafieken zijn onveranderd.
  const dagen = [c.beOvDatum.format(new Date(t26))], pagina = c.beOptimaalHtml({ dag: dagen[0], dagen, res: r, dobbel: { uit: d, open: false } }), zonder = c.beOptimaalHtml({ dag: dagen[0], dagen, res: r });
  assert(pagina.includes('za-opt-dobbel') && !zonder.includes('za-opt-dobbel'));
  assert.equal(pagina.replace(c.beOptDobbelHtml(r, { uit: d, open: false }), ''), zonder, 'de rest van de pagina verandert niet');
  // Aanwijzen: in de grafiek van de dobbelsteen staat erbij wat er gegooid is.
  const s0 = d.lijst[0];
  assert(c.beOptKwartierTekst(r, 0, d).includes('Dobbelsteen gooit ' + s0.oog + ':'));
  assert(!c.beOptKwartierTekst(r, 0).includes('Dobbelsteen'));
}
console.log('dobbel-ems ok');
