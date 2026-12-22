// 7.9: "Beste plan achteraf" vraagt officiële verrekenprijzen bij TenneT (afrr-market.js: planWens, planStatus en het
// begin van refreshSettlement). Getest met een nagebootste planner en aanvraag; er gaat niets het net op en er komt
// geen echte sleutel aan te pas.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const SLEUTEL = 'proef-sleutel-niet-echt', UUR = 3600000, DAG = 86400000, QUARTER = 900000;
for (const pad of ['src/afrr-market.js', 'extension/chrome/afrr-market.js', 'extension/firefox/afrr-market.js']) {
  const bron = fs.readFileSync(__dirname + '/../' + pad, 'utf8');
  const a = bron.indexOf("  const PRIJS_CACHE='be_onbalans_tenergy_v1'"), b = bron.indexOf('  async function tick(){', a);
  assert(a > 0 && b > a, pad + ': code niet gevonden');
  planner(bron, pad).catch((e) => { console.error(e); process.exit(1); });

  let nu = Date.parse('2026-12-11T12:07:00Z');
  const opslag = {}, gebeurtenissen = [], aanvragen = [], haast = [], vol = new Set();
  let reserveer = () => ({ reserved: true, state: {} }), antwoord = () => ({ quarters: [] });
  const c = {
    QUARTER, quarter: (t) => Math.floor(t / QUARTER) * QUARTER,
    Fault: class Fault extends Error { constructor(kind, message, status) { super(message); this.kind = kind; this.status = status || 0; } },
    localStorage: { getItem: (k) => (k in opslag ? opslag[k] : null), setItem: (k, v) => { if (vol.has(k)) throw new Error('opslag vol'); opslag[k] = String(v); } },
    document: { hidden: false, getElementById: () => null, createElement: () => ({}), documentElement: { appendChild() {} }, dispatchEvent: (e) => { gebeurtenissen.push(e.type); } },
    Event: class { constructor(type) { this.type = type; } },
    config: { enabled: true, key: SLEUTEL, scope: 'production' }, owner: 'tab', destroyed: false, panelEnabled: () => true,
    coordinator: { read: async () => null, reserve: async (...p) => { haast.push([p[3], p[4]]); return reserveer(...p); }, success: async () => ({ scope: 'production', good: { quarters: [] } }),
      failure: async (...p) => { aanvragen.push(['mislukt', p[2].message]); } },
    request: async (cfg, kanaal, bereik) => { aanvragen.push([kanaal, bereik.start, bereik.end]); return antwoord(bereik); },
    Date: { now: () => nu },
  };
  vm.createContext(c);
  vm.runInContext(bron.slice(a, b) + '\nthis.planWens = planWens; this.refreshSettlement = refreshSettlement; this.zetCheck = (v) => { nextSettlementCheck = v; };', c);
  const dag = Date.parse('2026-11-29T23:00:00Z'), bereik = { start: dag - 10 * DAG - UUR, end: dag + 21 * DAG + UUR };
  const wens = (o) => { opslag.be_onbalans_plan_vraag_v1 = JSON.stringify(Object.assign({ start: bereik.start, end: bereik.end, dag, op: nu - 5000 }, o)); };
  const status = () => JSON.parse(opslag.be_onbalans_plan_status_v1 || '{}'), cache = () => JSON.parse(opslag.be_onbalans_tenergy_v1 || '{}');
  const zetDagen = (n) => { opslag.be_onbalans_plan_status_v1 = JSON.stringify(Object.assign(status(), { dagen: n })); };
  const eind = c.quarter(nu - UUR), opgevraagd = () => aanvragen.filter((x) => x[0] === 'settlement');

  // planWens: alleen een verse, geldige vraag met de dag in beeld; het eind nooit later dan een uur geleden.
  assert.equal(c.planWens(nu), null, 'zonder vraag');
  wens({ op: nu - 11 * 60000 }); assert.equal(c.planWens(nu), null, 'ouder dan tien minuten');
  wens({ start: bereik.start + 1 }); assert.equal(c.planWens(nu), null, 'niet op een kwartier');
  wens({ dag: undefined }); assert.equal(c.planWens(nu), null, 'zonder dag');
  wens({ dag: bereik.start - DAG }); assert.equal(c.planWens(nu), null, 'dag buiten het bereik');
  wens({ start: dag - 40 * DAG - UUR }); assert.equal(c.planWens(nu), null, 'meer dan 32 dagen');
  wens({ start: dag - 70 * DAG - UUR, end: dag - 50 * DAG }); assert.equal(c.planWens(nu), null, 'ouder dan de cache bewaart');
  opslag.be_onbalans_plan_vraag_v1 = '{kapot'; assert.equal(c.planWens(nu), null);
  // Het stuk: standaard 27 dagen (TenneT: "maximum range is 1 month"; met vier uur marge onder de kortste maand; hier
  // past het hele bereik tot een uur geleden erin), daarna wat de status zegt.
  assert(bron.includes('const PLAN_DAGEN=27;'), pad);
  wens({});
  assert.deepEqual({ ...c.planWens(nu) }, { start: bereik.start, end: eind, dagStart: dag - UUR, dagEind: dag + 25 * UUR, dagen: 27, open: true });
  zetDagen(3); assert.deepEqual({ ...c.planWens(nu) }, { start: dag - DAG - UUR, end: dag + 2 * DAG + UUR, dagStart: dag - UUR, dagEind: dag + 25 * UUR, dagen: 3, open: false });
  zetDagen(1); assert.deepEqual({ ...c.planWens(nu) }, { start: dag - UUR, end: dag + 25 * UUR, dagStart: dag - UUR, dagEind: dag + 25 * UUR, dagen: 1, open: false });
  // Aan de rand van het bereik schuift het stuk naar binnen in plaats van korter te worden.
  zetDagen(3); wens({ dag: bereik.start + UUR }); assert.deepEqual([c.planWens(nu).start, c.planWens(nu).end], [bereik.start, bereik.start + 3 * DAG + 2 * UUR]);
  zetDagen(99); wens({}); assert.equal(c.planWens(nu).dagen, 27, 'een onzinnige waarde telt niet');
  // Het volle bereik van de pagina (31 dagen) wordt een stuk van 27 dagen en twee uur rond de dag in beeld.
  wens({ start: eind - 31 * DAG - UUR, end: eind + 12 * UUR, dag: eind - 20 * DAG });
  assert.equal(c.planWens(nu).end - c.planWens(nu).start, 27 * DAG + 2 * UUR); assert(c.planWens(nu).start <= eind - 20 * DAG - UUR && c.planWens(nu).end >= eind - 19 * DAG);
  delete opslag.be_onbalans_plan_status_v1;

  (async () => {
    // Zonder vraag: geen aanvraag voor het plan; de status zegt alleen dat er een sleutel is.
    delete opslag.be_onbalans_plan_vraag_v1;
    await c.refreshSettlement();
    assert.equal(aanvragen.length, 0); assert.equal(status().sleutel, true);

    // TenneT weigert het bereik (422): meteen daarna de helft, en nog eens; wat werkt, wordt onthouden.
    wens({}); c.zetCheck(0);
    c.request = async (cfg, kanaal, r) => { aanvragen.push([kanaal, r.start, r.end]); if (r.end - r.start > 8 * DAG) throw new c.Fault('http', 'TenneT-API geeft HTTP 422.', 422); return antwoord(r); };
    antwoord = () => ({ quarters: [{ start: dag, end: dag + QUARTER, ki: 0.123, ke: 0.1, rs: 2 }, { start: dag + QUARTER, end: dag + 2 * QUARTER, ki: 0.2, ke: 0.2 }, { start: dag - 2 * DAG, end: dag - 2 * DAG + QUARTER, ki: 0.3, ke: 0.3 }] });
    await c.refreshSettlement();
    let st = status();
    assert(st.dagen === 13 && st.poging.kleiner === true && st.poging.fout === 'TenneT weigert een bereik van 27 dagen (HTTP 422).' && st.bezig === false, JSON.stringify(st));
    assert.deepEqual(haast, [['settlement', true]], 'met haast: de gebruiker wacht erop');
    await c.refreshSettlement();   // geen kwartier wachten na een geweigerd bereik
    assert.equal(status().dagen, 6); assert.equal(opgevraagd().length, 2);
    nu += 60000; wens({}); await c.refreshSettlement();
    st = status();
    assert.equal(opgevraagd().length, 3);
    assert.deepEqual(opgevraagd()[2].slice(1), [dag - 2 * DAG - UUR, dag + 4 * DAG + UUR], 'zes dagen rond de dag in beeld');
    assert(st.dagen === 6 && st.poging.fout === '' && st.poging.n === 2 && st.gedaan.length === 1 && st.poging.kleiner === undefined, JSON.stringify(st));
    // De prijzen gaan de cache in, ook voor kwartieren die er nog niet in stonden.
    assert.equal(cache()[dag].ki, 0.123); assert.equal(cache()[dag].ke, 0.1); assert.equal(cache()[dag].bron, 'tennet-officieel'); assert.equal(cache()[dag - 2 * DAG].ki, 0.3);
    assert(gebeurtenissen.includes('be-onbalans-plan-status') && gebeurtenissen.includes('be-onbalans-tenergy-update'));

    // Een dag die al is opgehaald, wordt niet opnieuw opgehaald: dezelfde dag niet, een andere dag binnen het stuk
    // niet, en ook na zes uur of een week niet (de aanvraag viel ruim na die dag, de prijzen veranderen niet meer).
    let n0 = opgevraagd().length;
    c.zetCheck(0); await c.refreshSettlement();
    wens({ dag: dag + 2 * DAG }); c.zetCheck(0); await c.refreshSettlement();
    nu += 7 * UUR; wens({}); c.zetCheck(0); await c.refreshSettlement();
    nu += 7 * DAG; wens({ start: bereik.start + 7 * DAG, end: bereik.end + 7 * DAG }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0, 'geen nieuwe aanvraag voor een dag die al is opgehaald');
    nu -= 7 * DAG + 7 * UUR;
    // Een dag buiten de opgehaalde stukken wel.
    wens({ dag: dag + 6 * DAG }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0 + 1); assert.equal(status().gedaan.length, 2);
    // Gisteren: de aanvraag valt binnen twee dagen na die dag, TenneT kan de prijzen nog nabrengen. Niet meteen
    // opnieuw, na zes uur wel.
    const gisteren = Date.parse('2026-12-09T23:00:00Z');
    wens({ dag: gisteren }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0 + 2);
    nu += 60000; wens({ dag: gisteren }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0 + 2, 'niet meteen opnieuw');
    nu += 7 * UUR; wens({ dag: gisteren }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0 + 3, 'gisteren na zes uur opnieuw');
    n0 = opgevraagd().length;

    // Net na middernacht is gisteren nog niet helemaal op te halen (tot een uur geleden). Het stuk dat tot "nu" reikte,
    // dekt die dag toch: anders schuift het eind elk kwartier op en volgt er elk kwartier een aanvraag.
    {
      const bewaard = [nu, opslag.be_onbalans_plan_status_v1];
      opslag.be_onbalans_plan_status_v1 = JSON.stringify({ dagen: 6 });   // de nagebootste TenneT weigert meer dan acht dagen
      const middernacht = Date.parse('2026-12-11T23:00:00Z'), giste = middernacht - DAG, heel = { start: middernacht - 31 * DAG - UUR, end: middernacht + UUR, dag: giste };
      nu = middernacht + 20 * 60000; wens(Object.assign({}, heel, { op: nu })); c.zetCheck(0);
      const m0 = opgevraagd().length;
      await c.refreshSettlement();
      assert.equal(opgevraagd().length, m0 + 1); assert.equal(status().gedaan[0].open, true); assert.equal(status().poging.open, true, 'de pagina moet weten dat het stuk tot nu reikte');
      for (let k = 1; k <= 8; k++) { nu += 15 * 60000; wens(Object.assign({}, heel, { op: nu })); c.zetCheck(0); await c.refreshSettlement(); }
      assert.equal(opgevraagd().length, m0 + 1, 'geen aanvraag per kwartier na middernacht');
      // Twee uur na een aanvraag nog niet opnieuw, na zes uur wel (de prijzen van gisteren kunnen nog komen).
      nu = middernacht + 5 * UUR; wens(Object.assign({}, heel, { op: nu })); c.zetCheck(0); await c.refreshSettlement();
      assert.equal(opgevraagd().length, m0 + 1, 'binnen zes uur niet opnieuw');
      nu = middernacht + 7 * UUR; wens(Object.assign({}, heel, { op: nu })); c.zetCheck(0); await c.refreshSettlement();
      assert.equal(opgevraagd().length, m0 + 2);
      // Een open stuk dekt geen dag die erna begint.
      nu = middernacht + DAG + 2 * UUR; wens({ start: heel.start + DAG, end: heel.end + DAG, dag: middernacht, op: nu }); c.zetCheck(0); await c.refreshSettlement();
      assert.equal(opgevraagd().length, m0 + 3, 'de volgende dag is niet gedekt door het stuk van gisteren');
      nu = bewaard[0]; opslag.be_onbalans_plan_status_v1 = bewaard[1]; n0 = opgevraagd().length;
    }
    // De planner geeft geen ruimte: wachten, geen aanvraag.
    wens({ dag: dag - 8 * DAG }); c.zetCheck(0); reserveer = () => ({ reserved: false, retryAt: nu + 400000, state: {} });
    await c.refreshSettlement();
    assert.equal(opgevraagd().length, n0); assert.equal(status().wacht, nu + 400000);
    // De sleutel heeft geen toegang: dat staat in de status.
    c.zetCheck(0); reserveer = () => ({ reserved: false, retryAt: 0, state: { authBlocked: true } });
    await c.refreshSettlement();
    assert(/Settlement Prices/.test(status().poging.fout) && status().poging.n === 0 && status().poging.geenToegang === true);
    // Een andere fout: de melding in de status, de planner hoort het, en die dag een kwartier niet opnieuw.
    nu += 20 * 60000; wens({ dag: dag - 8 * DAG }); c.zetCheck(0); reserveer = () => ({ reserved: true, state: {} });
    c.request = async (cfg, kanaal, r) => { aanvragen.push([kanaal, r.start, r.end]); throw new c.Fault('network', 'TenneT reageert niet.'); };
    await c.refreshSettlement();
    assert.equal(status().poging.fout, 'TenneT reageert niet.'); assert.equal(status().poging.kleiner, false); assert.equal(status().dagen, 6);
    assert.deepEqual(aanvragen[aanvragen.length - 1], ['mislukt', 'TenneT reageert niet.']);
    const voor = opgevraagd().length;
    nu += 5 * 60000; wens({ dag: dag - 8 * DAG }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, voor, 'binnen een kwartier niet opnieuw');
    nu += 11 * 60000; wens({ dag: dag - 8 * DAG }); c.zetCheck(0); await c.refreshSettlement();
    assert.equal(opgevraagd().length, voor + 1, 'na een kwartier wel');
    // Een fout die geen eigen melding van de koppeling is, komt niet letterlijk in de status.
    nu += 16 * 60000; wens({ dag: dag - 8 * DAG }); c.zetCheck(0);
    c.request = async () => { throw new TypeError('intern detail https://voorbeeld.invalid/pad'); };
    await c.refreshSettlement();
    assert.equal(status().poging.fout, 'De aanvraag kon niet worden voltooid.');
    // Een 422 bij één dag is een gewone fout: niet verder verkleinen.
    zetDagen(1); nu += 16 * 60000; wens({ dag: dag - 8 * DAG }); c.zetCheck(0);
    c.request = async () => { throw new c.Fault('http', 'TenneT-API geeft HTTP 422.', 422); };
    await c.refreshSettlement();
    assert(status().dagen === 1 && status().poging.kleiner === false && status().poging.fout === 'TenneT-API geeft HTTP 422.');

    // Review 22-12-2026: wat er gebeurt als er niets bruikbaars binnenkomt of niets te bewaren valt.
    {
      const statusVoor = opslag.be_onbalans_plan_status_v1, D = dag - 6 * DAG, prijs = { start: D, end: D + QUARTER, ki: 0.11, ke: 0.1 };
      let geef = [];
      c.request = async (cfg, kanaal, r) => { aanvragen.push([kanaal, r.start, r.end]); return { quarters: geef }; };
      reserveer = () => ({ reserved: true, state: {} });
      const vraag = async (minuten) => { nu += minuten * 60000; wens({ dag: D }); c.zetCheck(0); await c.refreshSettlement(); return opgevraagd().length; };
      const zonderD = () => { const k = cache(); delete k[D]; opslag.be_onbalans_tenergy_v1 = JSON.stringify(k); };
      // a. Een antwoord zonder één prijs van de dag in beeld (leeg, of TenneT gaf maar een deel van het bereik) is niet
      // definitief: binnen zes uur niet opnieuw, daarna wel. Staat er daarna een officiële prijs van die dag, dan wel.
      opslag.be_onbalans_plan_status_v1 = JSON.stringify({ dagen: 6 });
      let m = opgevraagd().length;
      assert.equal(await vraag(16), m + 1); assert.equal(status().poging.n, 0); assert.equal(status().gedaan.length, 1);
      assert.equal(await vraag(60), m + 1, 'binnen zes uur niet opnieuw');
      geef = [prijs];
      assert.equal(await vraag(6 * 60), m + 2, 'na zes uur wel: van die dag kwam niets binnen');
      assert.equal(cache()[D].bron, 'tennet-officieel'); assert.equal(status().poging.n, 1);
      assert.equal(await vraag(7 * 60), m + 2, 'met een officiële prijs van die dag is het definitief');
      assert.equal(await vraag(3 * 24 * 60), m + 2, 'ook dagen later niet opnieuw');
      // b. De prijzen passen niet in de opslag: dat staat in de status, het telt niet als definitief, en er volgt geen
      // aanvraag per minuut of per kwartier.
      opslag.be_onbalans_plan_status_v1 = JSON.stringify({ dagen: 6 }); zonderD(); vol.add('be_onbalans_tenergy_v1');
      m = opgevraagd().length;
      assert.equal(await vraag(16), m + 1);
      assert(status().poging.opslag === true && /pasten niet in de opslag/.test(status().poging.fout) && cache()[D] === undefined, JSON.stringify(status().poging));
      assert.equal(await vraag(1), m + 1); assert.equal(await vraag(20), m + 1, 'geen aanvraag per kwartier bij een volle opslag');
      assert.equal(await vraag(6 * 60), m + 2, 'na zes uur opnieuw');
      vol.clear();
      assert.equal(await vraag(6 * 60 + 1), m + 3); assert.equal(cache()[D].ki, 0.11); assert.equal(status().poging.fout, ''); assert.equal(status().poging.opslag, undefined);
      // c. Ook de status past niet meer in de opslag: de koppeling onthoudt hem dan zelf. Zonder dat wist de volgende
      // ronde niet dat er net was opgehaald en ging er elke minuut een aanvraag uit.
      opslag.be_onbalans_plan_status_v1 = JSON.stringify({ dagen: 6 }); zonderD(); geef = [];
      vol.add('be_onbalans_plan_status_v1'); m = opgevraagd().length;
      assert.equal(await vraag(1), m + 1); assert.equal(status().gedaan, undefined, 'de status in de opslag is niet bijgewerkt');
      for (let k = 0; k < 12; k++) await vraag(1);
      assert.equal(opgevraagd().length, m + 1, 'geen aanvraag per minuut als de status niet te bewaren is');
      vol.clear(); await vraag(1);
      assert.equal(opgevraagd().length, m + 1); assert.equal(status().gedaan.length, 1, 'zodra het weer past, staat de status in de opslag');
      opslag.be_onbalans_plan_status_v1 = statusVoor;
    }
    // Zonder sleutel: geen aanvraag, en de status zegt dat. De sleutel zelf staat nergens in de opslag.
    c.config.key = ''; c.zetCheck(0); c.request = async () => { throw Error('mag niet'); }; nu += 16 * 60000; wens({ dag: dag - 8 * DAG });
    await c.refreshSettlement();
    assert.equal(status().sleutel, false);
    assert(!JSON.stringify(opslag).includes(SLEUTEL), pad + ': de sleutel staat in de opslag');
    console.log('plan-verrekenprijzen ' + pad + ': ok');
  })().catch((e) => { console.error(e); process.exit(1); });
}

// De aanvraagplanner zelf (createCoordinator) met een opslag in het geheugen, en de lezer van het antwoord.
function nepIndexedDB() {
  const data = new Map();
  const db = { createObjectStore() {}, transaction() {
    const tx = { abort() {} }; let open = 0;
    const store = { get(id) { const r = {}; open++; queueMicrotask(() => { r.result = data.has(id) ? structuredClone(data.get(id)) : undefined; r.onsuccess(); if (!--open) queueMicrotask(() => tx.oncomplete()); }); return r; },
      put(row) { data.set(row.id, structuredClone(row)); } };
    tx.objectStore = () => store; return tx;
  } };
  return { open() { const req = {}; queueMicrotask(() => { req.result = db; req.onupgradeneeded(); req.onsuccess(); }); return req; } };
}
async function planner(bron, pad) {
  const a = bron.indexOf('  const INTERVAL='), b = bron.indexOf('  function manager(){', a);
  assert(a > 0 && b > a, pad + ': planner niet gevonden');
  const opslag = {}, c = { localStorage: { getItem: (k) => (k in opslag ? opslag[k] : null), setItem: (k, v) => { opslag[k] = String(v); } }, Intl, Date, Math, structuredClone, queueMicrotask };
  vm.createContext(c);
  vm.runInContext(bron.slice(a, b) + '\nthis.createCoordinator = createCoordinator; this.Fault = Fault; this.parseSettlement = parseSettlement;', c);
  const t0 = Date.parse('2026-12-11T12:00:00Z'), MIN = 60000, scope = 'production', gelukt = async (co, t, haast) => {
    const r = await co.reserve(scope, 'tab', t, 'settlement', haast);
    if (r.reserved) await co.success(scope, 'tab', { quarters: [] }, t + 500, 'settlement');
    return r;
  };
  // Na een geslaagde aanvraag: zonder haast een kwartier wachten, met haast een minuut.
  let co = c.createCoordinator(nepIndexedDB());
  assert.equal((await gelukt(co, t0)).reserved, true);
  let r = await co.reserve(scope, 'tab', t0 + 2 * MIN, 'settlement');
  assert(r.reserved === false && r.retryAt === t0 + 15 * MIN, pad + ': zonder haast een kwartier');
  assert.equal((await co.reserve(scope, 'tab', t0 + 30000, 'settlement', true)).reserved, false, pad + ': met haast niet binnen een minuut');
  assert.equal((await gelukt(co, t0 + 2 * MIN, true)).reserved, true, pad + ': met haast na een minuut');
  // Na een geweigerd bereik (422): met haast een minuut na de poging opnieuw, zonder haast niet.
  co = c.createCoordinator(nepIndexedDB());
  assert.equal((await co.reserve(scope, 'tab', t0, 'settlement', true)).reserved, true);
  await co.failure(scope, 'tab', new c.Fault('http', 'TenneT-API geeft HTTP 422.', 422), t0 + 500, 'settlement');
  assert.equal((await co.reserve(scope, 'tab', t0 + 30000, 'settlement', true)).reserved, false);
  assert.equal((await co.reserve(scope, 'tab', t0 + 2 * MIN, 'settlement')).reserved, false, pad + ': zonder haast blijft het wachten');
  assert.equal((await co.reserve(scope, 'tab', t0 + 2 * MIN, 'settlement', true)).reserved, true, pad + ': na een 422 met haast binnen een paar minuten');
  // Na een andere fout helpt haast niet: de gewone wachttijd geldt.
  co = c.createCoordinator(nepIndexedDB());
  await co.reserve(scope, 'tab', t0, 'settlement', true);
  await co.failure(scope, 'tab', new c.Fault('http', 'TenneT-API geeft HTTP 500.', 500), t0 + 500, 'settlement');
  r = await co.reserve(scope, 'tab', t0 + 5 * MIN, 'settlement', true);
  assert(r.reserved === false && r.retryAt >= t0 + 15 * MIN, pad + ': na een andere fout geen haast');
  // Een geweigerde sleutel blijft geweigerd.
  co = c.createCoordinator(nepIndexedDB());
  await co.reserve(scope, 'tab', t0, 'settlement', true);
  await co.failure(scope, 'tab', new c.Fault('auth', 'Geen toegang.', 403), t0 + 500, 'settlement');
  r = await co.reserve(scope, 'tab', t0 + 60 * MIN, 'settlement', true);
  assert(r.reserved === false && r.state.authBlocked === true, pad + ': sleutel zonder toegang');
  // De daglimiet van 25 aanvragen blijft gelden, ook met haast.
  co = c.createCoordinator(nepIndexedDB());
  let toegelaten = 0;
  for (let k = 0; k < 30; k++) if ((await gelukt(co, t0 + k * 2 * MIN, true)).reserved) toegelaten++;
  assert.equal(toegelaten, 25, pad + ': daglimiet');

  // Het antwoord van TenneT. In de nacht van de wintertijd komt 02:00-03:00 twee keer voor; zonder tijdzone vallen
  // die op hetzelfde kwartier. Dat maakt alleen die kwartieren onbekend, niet het hele antwoord.
  const punt = (van, tot, prijs) => ({ timeInterval_start: van, timeInterval_end: tot, shortage: prijs, surplus: prijs });
  const antwoord = (punten) => ({ Response: { informationType: 'SETTLEMENT_PRICES', TimeSeries: [{ Period: { Points: punten } }] } });
  const uit = c.parseSettlement(antwoord([punt('2027-10-30T12:00', '2027-10-30T12:15', 100), punt('2027-10-31T02:00', '2027-10-31T02:15', 50), punt('2027-10-31T02:15', '2027-10-31T02:30', 60),
    punt('2027-10-31T02:00', '2027-10-31T02:15', 70), punt('2027-10-31T02:15', '2027-10-31T02:30', 60), punt('2027-10-31T04:00', '2027-10-31T04:15', 80)])).quarters;
  const starts = uit.map((q) => new Date(q.start).toISOString());
  assert(starts.includes('2027-10-30T10:00:00.000Z') && starts.includes('2027-10-31T03:00:00.000Z'), pad + ': de rest van het antwoord blijft: ' + starts);
  assert(!starts.includes('2027-10-31T01:00:00.000Z'), pad + ': het tegenstrijdige dubbele kwartier is onbekend');
  assert.equal(uit.find((q) => q.start === Date.parse('2027-10-30T10:00:00Z')).ki, 0.1);
  // Buiten dat ene uur blijft een tegenstrijdigheid een fout.
  assert.throws(() => c.parseSettlement(antwoord([punt('2027-10-30T12:00', '2027-10-30T12:15', 100), punt('2027-10-30T12:00', '2027-10-30T12:15', 90)])), /Tegenstrijdige/);
  console.log('plan-verrekenprijzen planner ' + pad + ': ok');
}
