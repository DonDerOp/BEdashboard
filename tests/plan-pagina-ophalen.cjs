// 7.9: "Beste plan achteraf", afgelopen 24 uur: wat de pagina doet als de metingen niet meteen binnenkomen.
// Aanleiding (22-12-2026): na het laden mislukte de eerste aanvraag. De pagina noemde dat "niet compleet" en probeerde
// het pas na twee minuten opnieuw. Draait de echte paginacode met een eigen klok; het rekenen zelf is nagebootst.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(process.argv[2] || __dirname + '/../Balansenergie-All-in.user.js', 'utf8');
const a = bron.indexOf("  var BE_PLAN_HERKANS = "), b = bron.indexOf('  var contractLaatsteDag = iso(', a);
assert(a > 0 && b > a, 'ankers');
const K = 900000, BEGIN = Date.UTC(2026, 5, 10, 10, 1, 0);

const eindVan = bron.indexOf('  function beOptVensterEind('), eindTot = bron.indexOf('  // Staan er genoeg kwartierprijzen in rijen', eindVan); assert(eindVan > 0 && eindTot > eindVan);
// prijsNa = zo lang na een kwartier is de onbalansprijs ervan bekend; dagen = {bewaard, vol} voor de losse dagen.
function pagina(antwoord, verborgen = false, { prijsNa = 0, bewaard = null, vol = false, results = null } = {}) {
  let nu = BEGIN, nr = 0, pauzeTot = null; const taken = [], luister = {}, beeld = [], vragen = [], dagVragen = [];
  const plan = (f, ms, elke) => { taken.push({ id: ++nr, t: nu + ms, f, elke }); return nr; };
  const wis = id => { const i = taken.findIndex(x => x.id === id); if (i >= 0) taken.splice(i, 1); };
  const el = () => ({ style: {}, hidden: false, innerHTML: '', className: '', classList: { add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, toggleAttribute() {}, addEventListener() {}, contains: () => false, isConnected: true,
    attachShadow() { const inhoud = el(); return Object.assign(el(), { addEventListener: (n, f) => hoor('schaduw:' + n, f), getElementById: id => (id === 'inhoud' ? inhoud : null), querySelectorAll: () => [], querySelector: () => null }); } });
  const hoor = (naam, f) => (luister[naam] = luister[naam] || []).push(f);
  const document = { hidden: verborgen, readyState: 'complete', body: { appendChild() {} }, documentElement: { getAttribute: () => null }, createElement: el, querySelector: () => null, querySelectorAll: () => [], addEventListener: hoor, dispatchEvent() {} };
  const c = { document, console, Math, Number, JSON, Object, Array, Promise, String, Error, URL, Event: class {}, KLANT: 'test', innerWidth: 1200,
    Date: class extends Date { constructor(...x) { super(...(x.length ? x : [nu])); } static now() { return nu; } },
    setTimeout: (f, ms) => plan(f, ms || 0), clearTimeout: wis, setInterval: (f, ms) => plan(f, ms, ms),
    BE_OPT_PRIJSGRENS: 15, beNativeFetch: () => { dagVragen.push((nu - BEGIN) / 1000); return results(dagVragen.length); }, encodeURIComponent, URLSearchParams,
    beOvKwartierDag: j => j.d, beOptMarkt: j => j.m, beOvKwartierVol: () => false, beOptDag: (k, d, m) => ({ ok: true, volledig: true, heel: true, merk: d.merk, kwartieren: [{ t: 0 }], plan: {}, start: {}, eind: {} }),
    localStorage: { getItem: k => (k === 'be_onbalans_tenergy_v1' ? JSON.stringify(Object.fromEntries([...Array(8)].map((_, i) => Math.floor(nu / K) * K - (i + 1) * K).filter(q => nu >= q + K + prijsNa).map(q => [q, { ki: 0.1, ke: 0.1, klaar: true }]))) : k === 'be_api_retry_until' ? pauzeTot : k.startsWith('be_plan_dagen_v1') && bewaard ? JSON.stringify(bewaard) : null), setItem(k, v) { if (k === 'be_api_retry_until') { pauzeTot = v; return; } if (!k.startsWith('be_plan_dagen_v1')) return; if (vol) throw new Error('vol'); bewaard = JSON.parse(v); } }, location: { origin: 'https://voorbeeld.test', hash: '#beste-plan', pathname: '/customer/', search: '' }, history: { pushState() {} },
    geldigeKlant: () => true, beOvDatum: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }), beOvAdd: (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10),
    beOvKwartierLees: () => ({}), beOvPrijsLees: () => ({}), beOvPrijsVraag() {}, beOvFinite: Number.isFinite, beOvSettings: { compare: {}, rates: {} }, voorlopigeDagGrenzen: () => null, BEDayAhead: { prijzen: () => ({}) }, beOptDaPrijs: () => null,
    isActueelPagina: () => false, actueelRijen: [], actueelPrijsRij: x => x, beOptRijenGenoeg: () => false,
    beOptVenster: (rijen, van, tot) => (rijen.length ? { ok: true, volledig: true, heel: true, venster: { vanaf: van, tot }, kwartieren: [{ t: van }], plan: {}, start: {}, eind: {} } : { ok: false, reden: 'data' }),
    beOptVensterHeel: r => !!(r && r.ok && r.heel), beOptDobbel: () => null,
    beOptimaalHtml: x => { beeld.push({ s: (nu - BEGIN) / 1000, stand: x.res && x.res.ok ? 'uitkomst' : (x.res && x.res.reden) || x.reden, tot: x.res && x.res.venster && x.res.venster.tot, fout: x.fout, dag: x.dag, merk: x.res && x.res.merk }); return ''; },
    origFetch: u => {
      if (u.includes('current-prices')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ prices: [] }) });
      vragen.push((nu - BEGIN) / 1000);
      const s = document.hidden ? 429 : antwoord(vragen.length, nu);
      if (s === 'weg') return Promise.reject(new Error('Failed to fetch'));
      return Promise.resolve({ ok: s === 200 || s === 'half', status: s === 'half' ? 200 : s, json: () => Promise.resolve({ rows: s === 200 ? [1] : [] }) });
    } };
  c.window = { addEventListener: hoor }; vm.createContext(c); vm.runInContext(bron.slice(eindVan, eindTot), c); vm.runInContext(bron.slice(a, b), c);
  const rust = async () => { for (let i = 0; i < 40; i++) await null; };
  return { beeld, vragen, dagVragen, klant: k => { c.KLANT = k; }, pauze: t => { pauzeTot = String(t); }, kies: d => (luister['schaduw:change'] || []).forEach(f => f({ target: { id: 'za-opt-dag', value: d } })), document, meld: n => (luister[n] || []).forEach(f => f({})), laatste: () => beeld[beeld.length - 1],
    async tot(s) { const eind = BEGIN + s * 1000; await rust();
      for (;;) { taken.sort((x, y) => x.t - y.t || x.id - y.id); const t = taken[0]; if (!t || t.t > eind) break; nu = Math.max(nu, t.t); if (t.elke) t.t += t.elke; else taken.shift(); t.f(); await rust(); }
      nu = eind; } };
}
const standen = p => p.beeld.map(x => x.stand).filter((x, i, l) => x !== l[i - 1]);
(async () => {
  // 1. Meteen goed: één aanvraag, en binnen het kwartier geen tweede.
  let p = pagina(() => 200); await p.tot(600);
  assert.deepEqual(standen(p), ['bezig', 'uitkomst']); assert.equal(p.vragen.length, 1);

  // 2. Eén keer mislukt (geweigerd, geen verbinding of een half antwoord): nooit een foutmelding, na tien seconden goed.
  for (const eerst of [429, 500, 'weg', 'half']) {
    p = pagina(n => (n === 1 ? eerst : 200)); await p.tot(12);
    assert.deepEqual(standen(p), ['bezig', 'uitkomst'], String(eerst)); assert.equal(p.vragen.length, 2);
  }

  // 3. Blijft het mislukken, dan na drie herkansingen de echte reden, en daarna hooguit eens per minuut een poging.
  for (const [soort, reden, fout] of [[429, 'fout', 'HTTP 429'], ['weg', 'fout', 'Failed to fetch'], ['half', 'data', '']]) {
    p = pagina(() => soort); await p.tot(29); assert.deepEqual(standen(p), ['bezig'], 'nog aan het proberen');
    await p.tot(45); assert.deepEqual(standen(p), ['bezig', reden]); assert.equal(p.laatste().fout, fout); assert.equal(p.vragen.length, 4);
    await p.tot(345); assert(p.vragen.length >= 6 && p.vragen.length <= 9, soort + ': ' + p.vragen.join()); assert.deepEqual(standen(p), ['bezig', reden]);
    for (let i = 5; i < p.vragen.length; i++) assert(p.vragen[i] - p.vragen[i - 1] >= 60, 'hooguit eens per minuut');
  }
  p = pagina((n, nu) => (nu < BEGIN + 200000 ? 429 : 200)); await p.tot(330); assert.equal(p.laatste().stand, 'uitkomst', 'herstelt later vanzelf');

  // 4. Een nieuw kwartier dat eerst mislukt: de vorige uitkomst blijft staan, en de nieuwe komt er kort daarna.
  const GRENS = (Math.floor(BEGIN / K) + 1) * K, eerste = Math.floor(BEGIN / K) * K;
  let over = 0; p = pagina((n, nu) => (nu < GRENS ? 200 : ++over > 2 ? 200 : 429)); await p.tot(1000);
  assert.deepEqual(standen(p), ['bezig', 'uitkomst']); assert.equal(p.laatste().tot, GRENS);
  assert(p.beeld.some(x => BEGIN + x.s * 1000 > GRENS && x.tot === eerste), 'de vorige bleef staan'); assert.equal(over, 3);

  // 5. Geladen in een verborgen tabblad: geen reeks pogingen op de achtergrond, en bij terugkomst meteen goed.
  p = pagina(() => 200, true); await p.tot(300); assert(p.vragen.length <= 2, 'verborgen: ' + p.vragen.join());
  p.document.hidden = false; p.meld('visibilitychange'); await p.tot(303);
  assert.equal(p.laatste().stand, 'uitkomst'); assert(!standen(p).includes('fout') && !standen(p).includes('data'));
  const n = p.vragen.length; p.meld('visibilitychange'); await p.tot(310); assert.equal(p.vragen.length, n, 'met een hele uitkomst geen extra aanvraag');

  // 6. De onbalansprijs van een kwartier komt pas later: de vorige volledige uitkomst blijft staan tot hij er is, en
  // wie de pagina juist dan opent, krijgt meteen de 24 uur tot het kwartier ervoor. Nooit "niet te berekenen".
  p = pagina(() => 200, false, { prijsNa: 240000 }); await p.tot(120); assert.equal(p.laatste().tot, eerste - K); assert.equal(p.vragen.length, 1, 'niet elke minuut opnieuw');
  await p.tot(1000); assert.deepEqual(standen(p), ['bezig', 'uitkomst']); assert.equal(p.laatste().tot, eerste); await p.tot(1140); assert.equal(p.laatste().tot, GRENS); assert.equal(p.vragen.length, 3);

  // 7. Een bewaarde dag zonder marktopgave wordt één keer opnieuw opgehaald, ook als het antwoord niet te bewaren is
  // (volle opslag): dan telt het nieuwere uit het geheugen, zonder nieuwe verzoeken.
  const DAG = '2026-06-08', oud = { [DAG]: { d: { t: Date.UTC(2026, 5, 7, 22), merk: 'oud' }, m: null, op: BEGIN - 7200000 } };
  const ok = m => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ d: { t: Date.UTC(2026, 5, 7, 22), merk: 'nieuw' }, m }) });
  for (const m of [null, { volledig: true }]) {
    p = pagina(() => 200, false, { bewaard: oud, vol: true, results: () => ok(m) }); await p.tot(5); p.kies(DAG); await p.tot(300);
    assert.equal(p.dagVragen.length, 1, 'verzoeken: ' + p.dagVragen.length); assert.equal(p.laatste().merk, 'nieuw');
    await p.tot(9000); p.meld('be-epex-historie'); await p.tot(9010); assert.equal(p.dagVragen.length, 1, 'ook na uren niet nog eens');
  }

  // 8. Een verzoek dat nooit antwoordt, houdt de andere dagen niet vast.
  p = pagina(() => 200, false, { results: n => (n === 1 ? new Promise(() => {}) : ok({ volledig: true })) }); await p.tot(5); p.kies('2026-06-07'); await p.tot(10); p.kies('2026-06-06'); await p.tot(40);
  assert.equal(p.laatste().dag, '2026-06-06'); assert.equal(p.laatste().stand, 'uitkomst'); p.kies('2026-06-07'); await p.tot(60); assert.equal(p.laatste().stand, 'uitkomst', 'opnieuw kiezen probeert het nog eens');

  // 9. Blijft het na een goede uitkomst mislukken (een gat in de metingen blijft 24 uur in het venster), dan blijft de
  // oude uitkomst hooguit drie kwartier staan. Daarna de reden, en zodra het weer lukt de nieuwe uitkomst.
  p = pagina((n, nu) => (n === 1 || nu > BEGIN + 6000000 ? 200 : 'half')); await p.tot(3500);
  assert.equal(p.laatste().stand, 'uitkomst'); assert.equal(p.laatste().tot, eerste, 'binnen drie kwartier: de oude uitkomst');
  await p.tot(4300); assert.equal(p.laatste().stand, 'data', 'na drie kwartier de reden, niet de uitkomst van een uur geleden');
  await p.tot(5400); assert.equal(p.laatste().stand, 'data');
  await p.tot(6200); assert.equal(p.laatste().stand, 'uitkomst'); assert(p.laatste().tot > eerste + 4 * K);

  // 10. Een dag die op de pauze van Balans stuit (HTTP 429): na de pauze vanzelf opnieuw, zonder een andere dag te kiezen.
  const druk = { ok: false, status: 429, headers: { get: () => '90' }, json: () => Promise.resolve({}) };
  p = pagina(() => 200, false, { results: n => (n === 1 ? Promise.resolve(druk) : ok({ volledig: true })) }); await p.tot(5); p.kies('2026-06-07'); await p.tot(60);
  assert.equal(p.laatste().stand, 'pauze'); assert.equal(p.dagVragen.length, 1, 'tijdens de pauze geen verzoek');
  await p.tot(110); assert.equal(p.laatste().stand, 'uitkomst', 'na de pauze vanzelf'); assert.equal(p.dagVragen.length, 2);
  // Loopt de pauze al (van een ander deel van de plugin), dan gaat er geen verzoek uit; ook dan daarna vanzelf. Een
  // bewaarde dag zonder marktopgave verbruikt zijn ene verversing niet aan een verzoek dat nooit is verstuurd.
  p = pagina(() => 200, false, { bewaard: oud, results: () => ok({ volledig: true }) }); await p.tot(5);
  p.pauze(BEGIN + 80000); p.kies(DAG); await p.tot(60); assert.equal(p.dagVragen.length, 0); assert.equal(p.laatste().merk, 'oud');
  await p.tot(120); assert.equal(p.dagVragen.length, 1, 'na de pauze alsnog ververst'); assert.equal(p.laatste().merk, 'nieuw');

  // 11. De stand van het ophalen geldt per installatie: een mislukte dag van de ene houdt de andere niet tegen.
  const stuk = { ok: false, status: 500, headers: { get: () => null }, json: () => Promise.resolve({}) };
  p = pagina(() => 200, false, { results: n => (n === 1 ? Promise.resolve(stuk) : ok({ volledig: true })) }); await p.tot(5); p.kies('2026-06-07'); await p.tot(20);
  assert.equal(p.laatste().stand, 'fout'); p.klant('ander'); p.meld('be-epex-historie'); await p.tot(40);
  assert.equal(p.dagVragen.length, 2, 'voor de andere installatie wel een verzoek'); assert.equal(p.laatste().stand, 'uitkomst');
  console.log('plan-pagina-ophalen: ok');
})().catch(e => { console.error(e); process.exit(1); });
