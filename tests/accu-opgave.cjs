// 7.9: de capaciteit uit Balans' eigen opgave (forecast_api). Aanleiding (review 22-12-2026): na één mislukt verzoek vroeg
// de pagina niets meer, en bleven "Gemiste handel" en "Beste plan achteraf" leeg tot het herladen.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const b = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8'), i = b.indexOf('  var beOptBalansGevraagd = {}, beOptBalansGeheugen = {};'), j = b.indexOf('  // Het plan voor dag: d =', i);
assert(i > 0 && j > i);
(async () => {
  for (const eerst of [() => Promise.resolve({ ok: false, status: 429 }), () => Promise.reject(new Error('weg'))]) {
    let nu = 1e12, n = 0, klaar = 0; const opslag = {};
    const c = { JSON, Math, console, encodeURIComponent, Infinity, Promise, Date: { now: () => nu }, BE_ACCU_BALANS_KEY: 'k', beOvFinite: Number.isFinite, localStorage: { getItem: k => opslag[k] || null, setItem: (k, v) => { opslag[k] = v; } },
      beNativeFetch: () => (++n === 1 ? eerst() : Promise.resolve({ ok: true, json: () => Promise.resolve({ battery_capacity_kwh: 10, battery_power_kw: 5 }) })) };
    vm.createContext(c); vm.runInContext(b.slice(i, j), c);
    const vraag = async () => { const r = c.beOptBalansAccu('test', () => klaar++); for (let k = 0; k < 9; k++) await null; return r; };
    for (let k = 0; k < 20; k++) await vraag(); assert.equal(n, 1, 'niet meteen opnieuw');
    nu += 301000; await vraag(); assert.equal(n, 2); assert.equal(klaar, 1); assert.equal((await vraag()).kwh, 10);
    nu += 8 * 86400000; await vraag(); assert.equal(n, 2, 'na een goed antwoord één keer per paginalading');
  }
  // Een antwoord zonder capaciteit: niet blijven vragen.
  let n = 0, nu = 1e12; const c = { JSON, Math, encodeURIComponent, Infinity, Promise, Date: { now: () => nu }, BE_ACCU_BALANS_KEY: 'k', beOvFinite: Number.isFinite, localStorage: { getItem: () => null, setItem() {} }, beNativeFetch: () => { n++; return Promise.resolve({ ok: true, json: () => Promise.resolve({}) }); } };
  vm.createContext(c); vm.runInContext(b.slice(i, j), c);
  for (let k = 0; k < 5; k++) { c.beOptBalansAccu('test'); for (let q = 0; q < 9; q++) await null; nu += 400000; } assert.equal(n, 1);
  // De opslag van de browser is vol: de opgave blijft deze paginalading in het geheugen, en er wordt niet opnieuw gevraagd.
  // Een vermogen boven 100 kW (een opgave in watt) telt als onbekend, ook als het al zo bewaard was.
  {
    let n = 0, klaar = 0, nu = 1e12, kw = 5; const bewaard = {};
    const maak = opslag => { const c = { JSON, Math, encodeURIComponent, Infinity, Promise, Date: { now: () => nu }, BE_ACCU_BALANS_KEY: 'k', beOvFinite: Number.isFinite, localStorage: opslag,
      beNativeFetch: () => { n++; return Promise.resolve({ ok: true, json: () => Promise.resolve({ battery_capacity_kwh: 10, battery_power_kw: kw }) }); } }; vm.createContext(c); vm.runInContext(b.slice(i, j), c); return c; };
    const vraag = async c => { const r = c.beOptBalansAccu('test', () => klaar++); for (let k = 0; k < 9; k++) await null; return r; };
    const vol = maak({ getItem: () => null, setItem() { throw new Error('vol'); } });
    assert.equal(await vraag(vol), null); const r = await vraag(vol); assert.equal(r && r.kwh, 10, 'uit het geheugen'); assert.equal(r.kw, 5); assert.equal(klaar, 1);
    nu += 400000; await vraag(vol); assert.equal(n, 1, 'niet opnieuw gevraagd');
    kw = 12000; n = 0; const watt = maak({ getItem: k => bewaard[k] || null, setItem: (k, v) => { bewaard[k] = v; } });
    await vraag(watt); const w = await vraag(watt); assert.equal(w.kwh, 10); assert.equal(w.kw, null, 'vermogen in watt telt niet'); assert.equal(JSON.parse(bewaard['k:test']).kw, null);
    bewaard['k:test'] = JSON.stringify({ kwh: 10, kw: 12000, op: nu }); assert.equal((await vraag(maak({ getItem: k => bewaard[k] || null, setItem() {} }))).kw, null, 'ook een oude bewaarde opgave');
    bewaard['k:test'] = JSON.stringify({ kwh: 10, kw: 100, op: nu }); assert.equal((await vraag(maak({ getItem: k => bewaard[k] || null, setItem() {} }))).kw, 100);
  }
  // De grens van het tijdvak voor verrekenprijzen (afrr-market.js, planWens) laat 32 dagen plus een uur toe: na de wintertijd.
  const a = fs.readFileSync(__dirname + '/../src/afrr-market.js', 'utf8'), D = 86400000, op = {};
  const stuk = (x, y) => { const p = a.indexOf(x), q = a.indexOf(y, p); assert(p > 0 && q > p, x); return a.slice(p, q); };
  const w = { JSON, Date, Math, Number, quarter: t => Math.floor(t / 900000) * 900000, localStorage: { getItem: k => op[k] || null } };
  vm.createContext(w); vm.runInContext(stuk('  const PLAN_VRAAG=', '  function planStatus(') + stuk('  const PLAN_DAGEN=27', '  // 7.6: boven de Europese'), w);
  for (const uur of ['21:30', '23:20']) { const t = Date.parse('2027-11-10T' + uur + ':00+01:00'), d = Date.parse('2027-10-20T00:00:00+02:00');
    op.be_onbalans_plan_vraag_v1 = JSON.stringify({ start: d - 10 * D - 3600000, end: d + 22 * D + 3600000, dag: d, op: t }); assert(w.planWens(t), uur); }
  console.log('accu-opgave: ok');
})().catch(e => { console.error(e); process.exit(1); });
