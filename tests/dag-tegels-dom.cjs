// 7.9: wat de tegels van "Prijzen afgelopen 24 uur" tonen (beDagTegelsToon), op een kleine nagebootste pagina.
// Aanleiding: bij de omrekening per kwartier werden "Hoogste exportprijs" en "Laagste inkoopprijs" in de stand
// all-in twee keer omgerekend (review 21-12-2026). Synthetische metingen; getest tegen het userscript zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const NIEUW = __dirname + '/../Balansenergie-All-in.user.js';
class Node_ { constructor() { this.parentElement = null; }
  get nextSibling() { const s = this.parentElement.childNodes; return s[s.indexOf(this) + 1] || null; }
  remove() { if (this.parentElement) { const s = this.parentElement.childNodes; s.splice(s.indexOf(this), 1); this.parentElement = null; } } }
class Text_ extends Node_ { constructor(t) { super(); this.textContent = t; } }
class El extends Node_ {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.childNodes = []; this.attrs = {}; this._t = ''; this.hidden = false; this.dataset = {}; this.open = false; }
  get children() { return this.childNodes.filter(n => n instanceof El); }
  get firstElementChild() { return this.children[0] || null; } get lastElementChild() { const c = this.children; return c[c.length - 1] || null; }
  get nextElementSibling() { const s = this.parentElement.children; return s[s.indexOf(this) + 1] || null; }
  get textContent() { return this.childNodes.length ? this.childNodes.map(n => n.textContent).join('') : this._t; }
  set textContent(v) { this.childNodes.forEach(n => { n.parentElement = null; }); this.childNodes = []; this._t = String(v); }
  get id() { return this.attrs.id || ''; } set id(v) { this.attrs.id = v; }
  get className() { return this.attrs.class || ''; } set className(v) { this.attrs.class = v; }
  appendChild(n) { n.remove(); if (this._t) { const t = new Text_(this._t); this._t = ''; t.parentElement = this; this.childNodes.push(t); } n.parentElement = this; this.childNodes.push(n); return n; }
  insertBefore(n, ref) { if (!ref) return this.appendChild(n); n.remove(); n.parentElement = this; this.childNodes.splice(this.childNodes.indexOf(ref), 0, n); return n; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } hasAttribute(k) { return k in this.attrs; } removeAttribute(k) { delete this.attrs[k]; }
  contains(n) { for (; n; n = n.parentElement) if (n === this) return true; return false; }
  getBoundingClientRect() { return { width: 0, left: 0, right: 1000 }; }
  matches(sel) {
    const m = /^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i.exec(sel); assert(m, 'selector ' + sel);
    if (m[1] && m[1].toUpperCase() !== this.tagName) return false;
    if (m[2] && !m[2].slice(1).split('.').every(k => this.className.split(/\s+/).includes(k))) return false;
    return (m[3].match(/\[[^\]]+\]/g) || []).every(a => { const p = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(a); assert(p, a); return p[1] in this.attrs && (p[2] === undefined || this.attrs[p[1]] === p[2]); });
  }
  querySelectorAll(sel) { const uit = []; const loop = e => e.children.forEach(k => { if (k.matches(sel)) uit.push(k); loop(k); }); loop(this); return uit; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
function pagina() {
  const body = new El('body'), head = new El('head'), sectie = new El('section'); sectie.id = 'current-day-prices'; body.appendChild(sectie);
  const h6 = new El('h6'); h6.textContent = 'Prijzen afgelopen 24 uur'; sectie.appendChild(h6);
  const lijst = new El('dl'); lijst.className = 'current-day-price-values'; sectie.appendChild(lijst);
  // De eerste drie tegels: de waarde is een span in de dd; bij hoogste en laagste de dd zelf.
  ['averageImport', 'averageExport', 'matchedPrice'].forEach(k => { const d = new El('div'), dt = new El('dt'), dd = new El('dd'), sp = new El('span'), vol = new El('small');
    sp.setAttribute('data-day-price', k); sp.textContent = 'B'; vol.setAttribute('data-day-volume', ''); dd.appendChild(sp); dd.appendChild(vol); d.appendChild(dt); d.appendChild(dd); lijst.appendChild(d); });
  ['highestExport', 'lowestImport'].forEach(k => { const d = new El('div'), dt = new El('dt'), dd = new El('dd'); dd.setAttribute('data-day-price', k); dd.textContent = 'B'; d.appendChild(dt); d.appendChild(dd); lijst.appendChild(d); });
  const document = { head, body, documentElement: { clientWidth: 1200 }, hidden: false, addEventListener() {}, createElement: t => new El(t), createTextNode: t => new Text_(t),
    getElementById: id => [head, body].map(r => r.querySelector('[id="' + id + '"]')).find(Boolean) || null, querySelectorAll: () => [] };
  return { document, sectie, lijst };
}
function laad(BRON, nu, opslag = new Map()) {
  const bron = fs.readFileSync(BRON, 'utf8');
  const tussen = (a0, b0) => { const a = bron.indexOf(a0), b = bron.indexOf(b0, a + 1); assert(a >= 0 && b > a, 'anker: ' + a0); return bron.slice(a, b); };
  const Klok = class extends Date { static now() { return nu; } };
  const p = pagina();
  const c = { Map, Math, Number, Array, Object, Date: Klok, BTW: 1.21, OPSLAG: 0.02, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, EB_BASIS: 0.09161, beOvSettings: { compare: { rte: 85 } },
    document: p.document, BE_ZA_RHO: 0.965, console, actueelAan: true, matchMedia: () => ({ matches: false }), window: {}, KLANT: 'test', localStorage: { getItem: k => (opslag.has(k) ? opslag.get(k) : null), setItem: (k, v) => opslag.set(k, String(v)) } };
  vm.createContext(c);
  vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
  vm.runInContext(tussen('  function beOvVerliesModel(', '  // 7.9: de regels van een kalenderjaar'), c);
  vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  function beVerliesEersteRegel('), c);
  vm.runInContext(tussen('  function beVerliesEuro(', '  // Resultaten: Balans'), c);
  vm.runInContext(tussen('  function actueelEuro(', '  var ACTUEEL_BRIDGE_CODE ='), c);
  vm.runInContext(tussen('  var BE_DAGTEGEL_DREMPEL = ', '  /* 7.9: tegel "Gemiste handel"') + '\nfunction beDagTegelsGemist(r) { return r ? { waarde: r.waarde, klein: "(nep)", uitleg: "nep" } : null; }\nthis.api = { reken: beDagTegelsReken, toon: beDagTegelsToon, staat: beDagTegels, zetAan: function (v) { actueelAan = v; }, bewaar: beDagTegelsBewaar, herstel: beDagTegelsHerstel, zetKlant: function (k) { KLANT = k; } };', c);
  vm.runInContext(tussen('  function beOptVensterHeel(', '  // Staan er genoeg kwartierprijzen in rijen'), c);
  return { c, p };
}
function teksten(p) {
  const uit = {};
  ['averageImport', 'averageExport', 'matchedPrice', 'highestExport', 'lowestImport'].forEach(k => { const e = p.sectie.querySelector('[data-be-dp="' + k + '"]'), v = p.sectie.querySelector('[data-be-dp-vol="' + k + '"]'); uit[k] = e ? (e.querySelector('[data-be-dp-w]') || e).textContent + (v ? ' ' + v.textContent : '') : '(Balans)'; });
  p.lijst.querySelectorAll('[data-be-dp-tegel]').forEach(b => { uit[b.getAttribute('data-be-dp-tegel')] = b.querySelector('[data-be-dp]').textContent + ' ' + b.querySelector('[data-be-dp-vol]').textContent; });
  return uit;
}
const KW = 900000, MIN = 60000;
// Een venster van 24 uur: acht kwartieren laden uit het net, acht kwartieren terugleveren, verder een kleine afname.
function geval(T0) {
  const T1 = T0 + 86400000, rijen = [];
  for (let t = T0; t <= T1; t += MIN) {
    const k = Math.floor((t - T0) / KW);
    rijen.push({ t, po: k >= 8 && k < 16 ? 4000 : k >= 60 && k < 68 ? -3000 : 300, bo: k >= 8 && k < 16 ? -3500 : k >= 60 && k < 68 ? 3200 : 0 });
  }
  const prijs = start => { const k = Math.round((start - T0) / KW); return { ki: k < 20 ? 0.05 + k * 0.001 : 0.22, ke: k >= 60 && k < 68 ? 0.3 + (k - 60) * 0.01 : 0.12 }; };
  const uit = {};
  for (const aan of [true, false]) {
    const { c, p } = laad(NIEUW, T1 + 1000);
    c.api.zetAan(aan);
    c.api.staat.uit = c.api.reken(rijen.map(r => ({ x: r.t, y: r.po })), rijen, prijs, T0, T1, start => c.beJaarRegels(c.beJaarOp(start)));
    c.api.staat.op = T1 + 1000;
    assert(c.api.staat.uit.volledig, 'volledig');
    c.api.toon(); c.api.toon();
    uit[aan ? 'allin' : 'kaal'] = { t: teksten(p), u: c.api.staat.uit, c };
  }
  return uit;
}
const getal = tekst => Number(String(tekst).replace(/[^0-9,−-]/g, '').replace('−', '-').replace(',', '.'));
for (const [naam, T0, jaar] of [['2026', Date.parse('2026-12-15T11:00:00Z'), '2026'], ['2027', Date.parse('2027-01-14T11:00:00Z'), '2027']]) {
  const g = geval(T0), j = g.allin.c.beJaarRegels(jaar), u = g.kaal.u, A = g.allin.c.beAllin;
  const prijsUit = t => getal(String(t).split('/kWh')[0]);
  // Kaal: de tegels tonen de kale uitkomst.
  for (const [tegel, veld] of [['averageImport', 'gemImport'], ['averageExport', 'gemExport'], ['highestExport', 'hoogsteExport'], ['lowestImport', 'laagsteImport']])
    assert(Math.abs(prijsUit(g.kaal.t[tegel]) - u[veld]) < 0.0006, naam + ' kaal ' + tegel + ': ' + g.kaal.t[tegel] + ' tegenover ' + u[veld]);
  // All-in, één jaar: precies één keer omgerekend met de regels van dat jaar.
  for (const [tegel, veld, isExport] of [['averageImport', 'gemImport', false], ['averageExport', 'gemExport', true], ['highestExport', 'hoogsteExport', true], ['lowestImport', 'laagsteImport', false]])
    assert(Math.abs(prijsUit(g.allin.t[tegel]) - A(u[veld], isExport, j)) < 0.0006, naam + ' all-in ' + tegel + ': ' + g.allin.t[tegel] + ' tegenover ' + A(u[veld], isExport, j));
  // De tegels van de plugin zelf staan er, en de inkoopprijs van verkochte stroom is er in beide standen.
  for (const s of ['allin', 'kaal']) { assert(/€/.test(g[s].t.verlies), naam + ' verliezen ' + s); assert(/€/.test(g[s].t.handel), naam + ' handelswinst ' + s); assert(/€/.test(g[s].t.matchedPrice), naam + ' inkoopprijs verkochte stroom ' + s); }
  // Vanaf 2027 met de correctie thuisbatterij is de all-in inkoopprijs van verkochte stroom lager dan gemiddelde inkoop / rendement.
  const zonderCorr = A(u.gemImport, false, j) / 0.85, getoond = prijsUit(g.allin.t.matchedPrice);
  if (jaar === '2026') assert(Math.abs(getoond - zonderCorr) < 0.0006, '2026: geen correctie: ' + getoond + ' tegenover ' + zonderCorr);
  else assert(Math.abs(getoond - (A(u.gemImport, false, j) - Math.min(j.factor * 0.85, 1) * j.ebBtw) / 0.85) < 0.0006, '2027: met correctie: ' + getoond);
}

// 7.9 (22-12-2026): de tegel "Opslag Balans", de vaste volgorde, wachttekens zolang er niets is, en de bewaarde
// uitkomst waarmee een volgende pagina begint.
{
  const bijna = (a, b, m) => assert(Math.abs(a - b) < 0.006, m + ': ' + a + ' tegenover ' + b);
  const volgorde = p => p.lijst.querySelectorAll('[data-be-dp-tegel]').map(b => b.getAttribute('data-be-dp-tegel')).join(',');
  for (const [T0, oud] of [[Date.parse('2026-12-15T11:00:00Z'), true], [Date.parse('2027-01-14T11:00:00Z'), false]]) {
    const g = geval(T0), u = g.kaal.u;
    assert(u.importKwh > 5 && u.exportKwh > 5, 'verkeer in beide richtingen');
    bijna(getal(g.allin.t.opslag.split('(')[0]), u.importKwh * 0.02 + u.exportKwh * (oud ? 0.02 : 0.02 / 1.21), 'opslag all-in ' + (oud ? 2026 : 2027));
    bijna(getal(g.kaal.t.opslag.split('(')[0]), (u.importKwh + u.exportKwh) * 0.02 / 1.21, 'opslag kaal');
    assert(g.allin.t.opslag.includes('(' + (u.importKwh + u.exportKwh).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kWh)'), 'kWh erbij: ' + g.allin.t.opslag);
  }
  // Over de jaarwisseling: tot middernacht met btw op teruglevering, daarna zonder.
  {
    const T0 = Date.parse('2026-12-31T11:00:00Z'), g = geval(T0), u = g.allin.u;
    assert(u.opslag.allin < (u.importKwh + u.exportKwh) * 0.02 - 0.01 && u.opslag.allin > u.importKwh * 0.02 + u.exportKwh * 0.02 / 1.21 - 1e-9, 'per kwartier omgerekend: ' + u.opslag.allin);
  }
  const T0 = Date.parse('2026-12-15T11:00:00Z'), T1 = T0 + 86400000, vol = geval(T0);
  // Zonder uitkomst: alle vier de tegels staan er met een wachtteken, in de vaste volgorde.
  let { c, p } = laad(NIEUW, T1 + 1000);
  c.api.toon(); c.api.toon();
  assert.equal(volgorde(p), 'verlies,opslag,handel,gemist');
  for (const k of ['verlies', 'opslag', 'handel', 'gemist']) assert.equal(teksten(p)[k].trim(), '…', k + ' wacht');
  // Komt de uitkomst, dan vullen ze zich op dezelfde plek; een dag zonder teruglevering heeft geen Handelswinst.
  c.api.staat.uit = vol.allin.u; c.api.staat.op = T1 + 1000; c.api.toon();
  assert.equal(volgorde(p), 'verlies,opslag,handel,gemist');
  assert(/€/.test(teksten(p).verlies) && /€/.test(teksten(p).opslag) && /€/.test(teksten(p).handel), 'gevuld');
  assert.equal(teksten(p).gemist.trim(), '…', 'het plan komt apart');
  c.api.staat.plan = { klant: 'test', op: T1 + 1000, res: { ok: true, volledig: true, venster: { tot: T1 }, waarde: '€ 1,23', markt: {}, onbekendKwh: 0, kwartieren: [] } }; c.api.toon();
  assert.equal(teksten(p).gemist, '€ 1,23 (nep)');
  // Bewaren, en een volgende pagina een halve minuut later: alles staat er bij het eerste tonen.
  const opslag = new Map();
  ({ c, p } = laad(NIEUW, T1 + 1000, opslag));
  c.api.staat.uit = vol.allin.u; c.api.staat.uitKlant = 'test'; c.api.staat.op = T1 + 1000;
  c.api.staat.plan = { klant: 'test', op: T1 + 1000, res: { ok: true, volledig: true, venster: { tot: T1 }, waarde: '€ 1,23', markt: {}, onbekendKwh: 0, kwartieren: [] } };
  c.api.toon(); const eerst = teksten(p);
  c.api.bewaar('test');
  assert(opslag.get('be_dagtegels_v1').length < 4000, 'klein: ' + opslag.get('be_dagtegels_v1').length);
  const volgende = (na, klant = 'test', instel) => { const o = laad(NIEUW, T1 + na, opslag); if (instel) o.c.beOvSettings.compare.rte = instel; o.c.api.zetKlant(klant); o.c.api.herstel(klant); o.c.api.toon(); return teksten(o.p); };
  assert.deepEqual(volgende(30000), eerst, 'een halve minuut later: dezelfde tegels, meteen');
  // Na een kwartier zijn de 24 uur te oud voor de tegels; "Gemiste handel" blijft tot een uur.
  let t = volgende(16 * MIN);
  assert.equal(t.verlies.trim(), '…'); assert.equal(t.averageImport, '(Balans)'); assert.equal(t.gemist, '€ 1,23 (nep)');
  t = volgende(61 * MIN); assert.equal(t.gemist.trim(), '…', 'na een uur ook het plan niet meer');
  // Een andere installatie of andere instellingen: niets overnemen. Een tijd in de toekomst (klok verzet) ook niet.
  t = volgende(30000, 'ander'); assert.equal(t.verlies.trim(), '…'); assert.equal(t.gemist.trim(), '…');
  t = volgende(30000, 'test', 80); assert.equal(t.verlies.trim(), '…'); assert.equal(t.gemist.trim(), '…');
  t = volgende(-3600000); assert.equal(t.verlies.trim(), '…'); assert.equal(t.gemist.trim(), '…');
  // Een plan dat nog op de prijzen van Actueel wacht, wordt niet bewaard.
  {
    const leeg = new Map(), o = laad(NIEUW, T1 + 1000, leeg);
    o.c.api.staat.uit = vol.allin.u; o.c.api.staat.plan = { klant: 'test', op: T1 + 1000, res: { ok: true, volledig: true, venster: { tot: T1 }, waarde: '€ 9,99', markt: null, onbekendKwh: 0, kwartieren: [] } };
    o.c.api.bewaar('test'); assert.equal(JSON.parse(leeg.get('be_dagtegels_v1')).plan, null);
  }
  // De uitkomst hoort bij één installatie (review 22-12-2026). De pagina begint met de laatst bekeken installatie en
  // corrigeert dat daarna: de herstelde uitkomst van de vorige mag dan niet blijven staan, en niet onder de nieuwe worden
  // bewaard.
  {
    const o = laad(NIEUW, T1 + 30000, opslag);
    o.c.api.herstel('test'); o.c.api.toon(); assert(/€/.test(teksten(o.p).verlies), 'eerst de bewaarde tegels van de vorige installatie');
    o.c.api.zetKlant('ander'); o.c.api.herstel('ander'); o.c.api.toon();
    assert.equal(teksten(o.p).verlies.trim(), '…', 'na de wissel niet de uitkomst van de vorige'); assert.equal(o.c.api.staat.uit, null);
    // Een uitkomst die nog bij de vorige hoort, wordt niet onder de nieuwe bewaard.
    const leeg = new Map(), q = laad(NIEUW, T1 + 1000, leeg);
    q.c.api.staat.uit = vol.allin.u; q.c.api.staat.uitKlant = 'test'; q.c.api.staat.op = T1 + 1000;
    q.c.api.bewaar('ander'); assert.equal(JSON.parse(leeg.get('be_dagtegels_v1')).uit, null, 'niet onder een andere installatie');
    q.c.api.bewaar('test'); assert.notEqual(JSON.parse(leeg.get('be_dagtegels_v1')).uit, null);
  }
  // Lopen de 24 uur over de jaarwisseling en heeft de plugin zelf nog niets, dan rekent hij Balans' ene afgeronde prijs
  // niet om met de regels van één jaar: er staat een wachtteken met uitleg. Buiten de jaarwisseling wel "≈".
  for (const [moment, wacht] of [[Date.parse('2027-01-01T09:00:00Z'), true], [Date.parse('2027-01-02T09:00:00Z'), false], [Date.parse('2026-12-31T09:00:00Z'), false]]) {
    const o = laad(NIEUW, moment);
    o.c.api.staat.balans = { averageExport: 0.3, averageImport: 0.2 }; o.c.api.toon();
    const tegel = teksten(o.p).averageExport;
    assert.equal(/^…/.test(tegel), wacht, new Date(moment).toISOString() + ': ' + tegel); if (!wacht) assert(/^≈ € /.test(tegel), tegel);
  }
  // Kapotte opslag is geen fout.
  opslag.set('be_dagtegels_v1', '{kapot'); t = volgende(30000); assert.equal(t.verlies.trim(), '…');
}
// 7.9 (22-12-2026): de voetnoot en de uitleg noemen de regels van het jaar waarin wordt gerekend.
{
  const bron = fs.readFileSync(NIEUW, 'utf8'), a = bron.indexOf('  function actueelNootAllin() {'), b = bron.indexOf('  var ACTUEEL_NOOT_KAAL', a);
  assert(a >= 0 && b > a, 'anker voetnoot');
  const noot = nu => { const { c } = laad(NIEUW, nu); vm.runInContext(bron.slice(a, b) + '\nthis.noot = actueelNootAllin;', c); return c; };
  const n26 = noot(Date.parse('2026-12-22T12:00:00Z')), n27 = noot(Date.parse('2027-01-02T12:00:00Z'));
  assert.equal(n26.noot(), 'All-in prijzen per kWh: kale prijs × 1,21, plus € 0,02 leverkosten en € 0,11085 energiebelasting incl. btw. Lopende kwartieren (ISP) zijn een schatting en worden ongeveer twee minuten na afloop vastgesteld.', '2026 ongewijzigd');
  assert(n27.noot().includes('€ 0,10650 energiebelasting incl. btw; teruglevering is de kale prijs min € 0,0165 leverkosten, zonder btw en zonder energiebelasting'), n27.noot());
  // Met een eigen tarief voor 2027 in Financieel noemt de voetnoot dat tarief.
  n27.beOvSettings.rates = { '2027': 0.09 };
  assert(n27.noot().includes('€ 0,10890 energiebelasting'), n27.noot());
  // De uitleg bij een tegel in 2027: teruglevering zonder btw en energiebelasting.
  const T0 = Date.parse('2027-01-14T11:00:00Z'), g = geval(T0), tekst = g.allin.c.document.getElementById('current-day-prices').querySelector('[data-be-dp-tegel="verlies"]').querySelector('.be-dp-uitleg').textContent;
  assert(tekst.includes('teruglevering min de opslag, zonder btw en energiebelasting'), tekst);
  const g26 = geval(Date.parse('2026-12-15T11:00:00Z')), tekst26 = g26.allin.c.document.getElementById('current-day-prices').querySelector('[data-be-dp-tegel="verlies"]').querySelector('.be-dp-uitleg').textContent;
  assert(tekst26.includes('All-in: incl. btw, opslag van Balans en energiebelasting.'), tekst26);
  // Op 1 januari 2027 staan er nog kwartieren van 2026 in de 24 uur: de uitleg zegt dat erbij, alleen die dag.
  const g1 = geval(Date.parse('2026-12-31T11:00:00Z')), tekst1 = g1.allin.c.document.getElementById('current-day-prices').querySelector('[data-be-dp-tegel="verlies"]').querySelector('.be-dp-uitleg').textContent;
  assert(tekst1.includes('zonder btw en energiebelasting. De kwartieren van vóór 1 januari tellen met de regels van 2026: teruglevering toen nog incl. btw en energiebelasting.'), tekst1);
  assert(!tekst.includes('1 januari') && !tekst26.includes('1 januari'));
}
{
  // Een bewaarde tegel "Gemiste handel" blijft staan en bewaard zolang het verse plan nog niet volledig is (review 22-12-2026).
  const opslag = new Map(), T = Date.UTC(2026, 5, 10, 10, 0, 0), u = { volledig: true, opslag: { kaal: 0, allin: 0 }, tot: T };
  let q = laad(NIEUW, T + 60000, opslag);
  opslag.set('be_dagtegels_v1', JSON.stringify({ klant: 'test', instel: vm.runInContext('beDagTegelsInstel()', q.c), uit: null, plan: { tot: T, tegel: { waarde: '€ 1,79', klein: '(oud)', uitleg: 'x' } } }));
  q.c.api.herstel('test'); q.c.api.toon(); assert.equal(teksten(q.p).gemist, '€ 1,79 (oud)');
  q.c.api.staat.plan = { klant: 'test', op: T + 60000, res: { ok: true, volledig: false, venster: { tot: T }, waarde: '—', markt: {}, onbekendKwh: 0, kwartieren: [] } };
  q.c.api.toon(); assert.equal(teksten(q.p).gemist, '€ 1,79 (oud)', 'niet terug naar —'); q.c.api.bewaar('test'); assert.equal(JSON.parse(opslag.get('be_dagtegels_v1')).plan.tegel.waarde, '€ 1,79', 'niet gewist');
  q.c.api.staat.plan.res = Object.assign({}, q.c.api.staat.plan.res, { volledig: true, waarde: '€ 2,00' });
  q.c.api.toon(); assert.equal(teksten(q.p).gemist, '€ 2,00 (nep)'); q.c.api.bewaar('test'); assert.equal(JSON.parse(opslag.get('be_dagtegels_v1')).plan.tegel.waarde, '€ 2,00');
  q.c.beOvSettings.compare.rte = 80; q.c.api.staat.plan = null; q.c.api.toon(); assert.equal(teksten(q.p).gemist.trim(), '…', 'andere instellingen: de bewaarde geldt niet meer');
}
console.log('dag-tegels-dom ok');
