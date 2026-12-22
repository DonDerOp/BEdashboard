// 7.6: een onbalansprijs boven de technische prijsgrens (€ 15 per kWh) is een storing bij de bron. Zo'n prijs telt
// als afwezig; is er geen bruikbare prijs van het kwartier zelf, dan geldt tijdelijk die van het vorige kwartier.
// Synthetische gegevens; getest tegen het userscript en de bronbestanden zelf.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const root = __dirname + '/../', user = fs.readFileSync(root + 'Balansenergie-All-in.user.js', 'utf8');
const Q = 900000, now = Date.parse('2026-12-09T10:31:00+01:00'), q = now - now % Q, ONZIN = 1e21, VORIG = 'vorig-kwartier';
class Klok extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
const kopie = x => JSON.parse(JSON.stringify(x));

// ---- Paginadeel (BETenergy) ----
function pagina(cache) {
  const a = user.indexOf('  var BETenergy = (function'), b = user.indexOf('  window.BETenergy = {', a);
  assert(a > 0 && b > a, 'BETenergy gevonden');
  const store = { be_onbalans_tenergy_v1: JSON.stringify(cache || {}) }, luisteraars = [];
  const ctx = { localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { addEventListener: (_, f) => luisteraars.push(f), dispatchEvent() {} }, Date: Klok };
  const B = new Function(...Object.keys(ctx), user.slice(a, b) + ';return BETenergy;')(...Object.values(ctx));
  B.zet = c => { store.be_onbalans_tenergy_v1 = JSON.stringify(c); luisteraars.forEach(f => f()); };
  return B;
}
const goed = { ki: 0.10, ke: 0.09, klaar: true, bron: 'tenergy' };
{
  // Balans levert zelf onzin, ook negatief; de cache kent alleen het vorige kwartier.
  let B = pagina({ [q - 2 * Q]: goed });
  let rijen = [{ start: q - Q, values: { onbalans_import: ONZIN, onbalans_export: -ONZIN, afrr_import: 0.3 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0].values), { onbalans_import: 0.10, onbalans_export: 0.09, afrr_import: 0.3 });
  assert.deepEqual(kopie(rijen[0].beOnbalansBron), { import: VORIG, export: VORIG });
  // Zodra de cache de echte prijs heeft, vervangt die de overgenomen prijs.
  B.zet({ [q - 2 * Q]: goed, [q - Q]: { ki: 0.3, ke: 0.25, klaar: true, bron: 'tennet-12s' } });
  B.vulAanRijen(rijen);
  assert.deepEqual([rijen[0].values.onbalans_import, rijen[0].values.onbalans_export], [0.3, 0.25]);
  assert.deepEqual(kopie(rijen[0].beOnbalansBron), { import: 'tennet-berekend', export: 'tennet-berekend' });
  // Een eigen prijs van Balans in een later antwoord blijft gewoon staan, zonder kenmerk.
  rijen = [{ start: q - Q, values: { onbalans_import: 0.7, onbalans_export: 0.6 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0]), { start: q - Q, values: { onbalans_import: 0.7, onbalans_export: 0.6 } });

  // De grens zelf is nog een prijs; net erboven en oneindig niet.
  B = pagina({ [q - 2 * Q]: goed });
  rijen = [{ start: q - Q, values: { onbalans_import: 15, onbalans_export: -15 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0]), { start: q - Q, values: { onbalans_import: 15, onbalans_export: -15 } }, 'precies de grens blijft');
  rijen = [{ start: q - Q, values: { onbalans_import: 15.0001, onbalans_export: -Infinity } }];
  B.vulAanRijen(rijen);
  assert.deepEqual([rijen[0].values.onbalans_import, rijen[0].values.onbalans_export], [0.10, 0.09]);
  // Een prijs die alleen ontbreekt, wordt niet overgenomen; ook geen tekst of NaN.
  for (const waarden of [{}, { onbalans_import: null, onbalans_export: null }, { onbalans_import: 'abc', onbalans_export: NaN }]) {
    rijen = [{ start: q - Q, values: Object.assign({}, waarden) }];
    B.vulAanRijen(rijen);
    assert.equal(Number.isFinite(rijen[0].values.onbalans_import) || Number.isFinite(rijen[0].values.onbalans_export), false, 'ontbrekend blijft ontbrekend');
    assert.equal('beOnbalansBron' in rijen[0], false);
  }
  // Een kwartier in de toekomst blijft onaangeroerd.
  rijen = [{ start: q + Q, values: { onbalans_import: ONZIN } }];
  B.vulAanRijen(rijen);
  assert.equal(rijen[0].values.onbalans_import, ONZIN);

  // Onzin in de cache aan één kant: die kant neemt het vorige kwartier over, de andere komt gewoon uit de cache.
  B = pagina({ [q - 2 * Q]: goed, [q - Q]: { ki: ONZIN, ke: 0.2, klaar: true, bron: 'tenergy' } });
  rijen = [{ start: q - Q, values: {} }];
  B.vulAanRijen(rijen);
  assert.deepEqual([rijen[0].values.onbalans_import, rijen[0].values.onbalans_export], [0.10, 0.2]);
  assert.deepEqual(kopie(rijen[0].beOnbalansBron), { import: VORIG, export: 'tenergy' });
  // Een bruikbare prijs van Balans wint van onzin in de cache en krijgt geen kenmerk.
  rijen = [{ start: q - Q, values: { onbalans_import: 0.5, onbalans_export: 0.4 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0]), { start: q - Q, values: { onbalans_import: 0.5, onbalans_export: 0.4 } });

  // Meer kwartieren onzin achter elkaar: allemaal de laatste bruikbare prijs, en de eigen prijs in de lijst gaat
  // voor de cache. In beide volgordes van de lijst.
  for (const omgekeerd of [false, true]) {
    B = pagina({ [q - 3 * Q]: { ki: 0.4, ke: 0.35, klaar: true, bron: 'tenergy' }, [q - 2 * Q]: { ki: ONZIN, ke: ONZIN, klaar: true, bron: 'tenergy' } });
    rijen = [{ start: q - 3 * Q, values: { onbalans_import: 0.5 } }, { start: q - 2 * Q, values: {} }, { start: q - Q, values: { onbalans_import: ONZIN, onbalans_export: ONZIN } }];
    if (omgekeerd) rijen.reverse();
    B.vulAanRijen(rijen);
    const op = s => rijen.find(r => r.start === s);
    assert.deepEqual([op(q - 3 * Q).values.onbalans_import, op(q - 3 * Q).values.onbalans_export], [0.5, 0.35]);
    for (const s of [q - 2 * Q, q - Q]) {
      assert.deepEqual([op(s).values.onbalans_import, op(s).values.onbalans_export], [0.5, 0.35], 'volgorde ' + omgekeerd);
      assert.deepEqual(kopie(op(s).beOnbalansBron), { import: VORIG, export: VORIG });
    }
    // Nog een keer aanvullen verandert niets.
    const eerst = JSON.stringify(rijen);
    B.vulAanRijen(rijen);
    assert.equal(JSON.stringify(rijen), eerst, 'herhalen is stabiel');
  }

  // Precies de grens in de cache is ook een prijs, als prijs van het kwartier en als vorige prijs; negatieve onzin
  // in de cache is onzin.
  B = pagina({ [q - 3 * Q]: { ki: 15, ke: -15, klaar: true, bron: 'tenergy' }, [q - 2 * Q]: { ki: -ONZIN, ke: -ONZIN, klaar: true, bron: 'tenergy' } });
  rijen = [{ start: q - 3 * Q, values: {} }, { start: q - 2 * Q, values: {} }];
  B.vulAanRijen(rijen);
  assert.deepEqual(rijen.map(x => [x.values.onbalans_import, x.values.onbalans_export, x.beOnbalansBron.import]), [[15, -15, 'tenergy'], [15, -15, VORIG]]);
  B = pagina({});
  rijen = [{ start: q - 2 * Q, values: { onbalans_import: 15, onbalans_export: -15 } }, { start: q - Q, values: { onbalans_import: ONZIN, onbalans_export: ONZIN } }];
  B.vulAanRijen(rijen);
  assert.deepEqual([rijen[1].values.onbalans_import, rijen[1].values.onbalans_export], [15, -15]);
  // Een eerder overgenomen prijs is geen bron: is de prijs waar hij vandaan kwam inmiddels anders, dan volgt elk
  // kwartier die, in welke volgorde de lijst ook staat.
  B = pagina({});
  rijen = [{ start: q - Q, values: { onbalans_import: 0.1 }, beOnbalansBron: { import: VORIG } }, { start: q - 2 * Q, values: { onbalans_import: 0.1 }, beOnbalansBron: { import: VORIG } },
    { start: q - 3 * Q, values: { onbalans_import: 0.5 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(rijen.map(x => x.values.onbalans_import), [0.5, 0.5, 0.5]);

  // Hooguit een etmaal terug.
  B = pagina({ [q - 97 * Q]: goed });
  rijen = [{ start: q - Q, values: { onbalans_import: ONZIN } }];
  B.vulAanRijen(rijen);
  assert.equal(rijen[0].values.onbalans_import, 0.10, '96 kwartieren terug telt nog');
  B = pagina({ [q - 98 * Q]: goed });
  rijen = [{ start: q - Q, values: { onbalans_import: ONZIN } }];
  B.vulAanRijen(rijen);
  assert.equal(rijen[0].values.onbalans_import, null, 'verder terug niet');
  assert.equal('beOnbalansBron' in rijen[0], false);

  // Een eerder overgenomen prijs die niet meer te bepalen is, vervalt; het kenmerk van de andere kant blijft.
  B = pagina({});
  rijen = [{ start: q - Q, values: { onbalans_import: 0.10, onbalans_export: 0.2 }, beOnbalansBron: { import: VORIG, export: 'tenergy' } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0]), { start: q - Q, values: { onbalans_import: null, onbalans_export: 0.2 }, beOnbalansBron: { export: 'tenergy' } });
  rijen = [{ start: q - Q, values: { onbalans_import: 0.10, onbalans_export: 0.2 }, beOnbalansBron: { import: VORIG, export: VORIG } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0]), { start: q - Q, values: { onbalans_import: null, onbalans_export: null } });

  // Wat eerder van het kwartier bewaard is: onzin eruit, de rest blijft.
  B = pagina({});
  rijen = [{ start: q - Q, values: {}, bewaardeTarieven: { onbalans_import: ONZIN, onbalans_export: 0.2, afrr_import: 0.3 } }];
  B.vulAanRijen(rijen);
  assert.deepEqual(kopie(rijen[0].bewaardeTarieven), { onbalans_export: 0.2, afrr_import: 0.3 });

  // Antwoord van current-prices: rijen worden gevuld en het lopende kwartier komt erbij.
  B = pagina({ [q - Q]: goed, [q]: { ki: ONZIN, ke: ONZIN, klaar: false, bron: 'tenergy' } });
  let j = { prices: [{ start: q - Q, end: q, values: { onbalans_import: ONZIN } }] };
  B.vulAan(j, now);
  assert.deepEqual(kopie(j.prices[0].values), { onbalans_import: 0.10, onbalans_export: 0.09 });
  assert.deepEqual(kopie(j.prices[0].beOnbalansBron), { import: 'tenergy', export: 'tenergy' }, 'de cache heeft de prijs van het kwartier zelf');
  assert.deepEqual(kopie(j.prices[1]), { start: q, end: q + Q, provisional: true, fresh: true, updatedAt: null,
    values: { onbalans_import: 0.10, onbalans_export: 0.09 }, beOnbalansBron: { import: VORIG, export: VORIG } }, 'lopend kwartier met de vorige prijs');
  // De vorige prijs kan ook alleen in het antwoord zelf staan.
  B = pagina({});
  j = { prices: [{ start: q - 2 * Q, end: q - Q, values: { onbalans_import: 0.5, onbalans_export: 0.45 } }, { start: q - Q, end: q, values: { onbalans_import: ONZIN, onbalans_export: ONZIN } }] };
  B.vulAan(j, now);
  assert.deepEqual(kopie(j.prices[1]), { start: q - Q, end: q, values: { onbalans_import: 0.5, onbalans_export: 0.45 }, beOnbalansBron: { import: VORIG, export: VORIG } });
  // Het lopende kwartier met een gewone prijs ziet eruit als voorheen.
  B = pagina({ [q]: { ki: 0.11, ke: 0.21, klaar: false, bron: 'tenergy' } });
  j = { prices: [] };
  B.vulAan(j, now);
  assert.deepEqual(kopie(j.prices), [{ start: q, end: q + Q, provisional: true, fresh: true, updatedAt: null,
    values: { onbalans_import: 0.11, onbalans_export: 0.21 }, beOnbalansBron: { import: 'tenergy-voorlopig', export: 'tenergy-voorlopig' } }]);
  // Onzin in het lopende kwartier en niets om over te nemen: geen rij.
  B = pagina({ [q]: { ki: ONZIN, ke: ONZIN, klaar: false, bron: 'tenergy' } });
  j = { prices: [] };
  B.vulAan(j, now);
  assert.equal(j.prices.length, 0);
}

// ---- Ophaler van Tenergy (src/tenergy.js) ----
{
  const src = fs.readFileSync(root + 'src/tenergy.js', 'utf8');
  assert(user.includes(src), 'src/tenergy.js staat letterlijk in het userscript');
  const q0 = q - Q, D = (t, v) => ({ Key: '/Date(' + t + ')/', Value: v });
  // Minuut 3 t/m 17 na de kwartierstart; waarden in €/MWh.
  function haal(store, waarden, t0) {
    const data = waarden.map((v, i) => D(q0 + (3 + i) * 60000, v));
    const html = '<script>var data = ' + JSON.stringify({ ChartSeries: [{ Id: 'PRICES_TAKE', Data: data }, { Id: 'PRICES_FEED', Data: data }] }) + '; serialChart.updateChart(data, false);</script>';
    class Tijd extends Date { constructor(...x) { super(...(x.length ? x : [t0])); } static now() { return t0; } }
    const ctx = { location: { hostname: 'dashboard.balansenergie.nl' }, window: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      document: { hidden: false, addEventListener() {}, dispatchEvent() {} }, Event: class {}, setInterval() {}, console: { warn() {} },
      DOMParser: class { parseFromString() { return { querySelectorAll: () => [] }; } }, Date: Tijd,
      GM_xmlhttpRequest: o => o.onload({ status: 200, responseText: html }) };
    new Function(...Object.keys(ctx), src)(...Object.values(ctx));
    return JSON.parse(store.be_onbalans_tenergy_v1 || '{}')[q0];
  }
  const half = Array(12).fill(120), heel = half.concat([ONZIN * 1000, ONZIN * 1000, ONZIN * 1000]), laat = q0 + 18 * 60000 + 10000;
  // Eerst een bruikbare voorlopige prijs, daarna een onmogelijke eindwaarde: de bruikbare blijft.
  let store = {};
  let r = haal(store, half, q0 + 14 * 60000 + 30000);
  assert.deepEqual([r.ki, r.klaar], [0.12, false]);
  r = haal(store, heel, laat);
  assert.deepEqual([r.ki, r.ke, r.klaar], [0.12, 0.12, false], 'onzin vervangt geen bruikbare prijs');
  // Zonder eerdere prijs in de cache: de laatste bruikbare minuut van het kwartier zelf, als voorlopige prijs.
  r = haal({}, heel, laat);
  assert.deepEqual([r.ki, r.ke, r.klaar, r.minuut], [0.12, 0.12, false, q0 + 14 * 60000]);
  r = haal({}, [120, 130, ONZIN * 1000, 140, -ONZIN * 1000], q0 + 8 * 60000 + 30000);
  assert.deepEqual([r.ki, r.klaar, r.minuut], [0.14, false, q0 + 6 * 60000], 'onzin midden in het kwartier wordt overgeslagen');
  // Vervangt Tenergy achteraf het hele kwartier door onzin, dan blijft de eerder opgehaalde prijs staan.
  store = {};
  haal(store, half, q0 + 14 * 60000 + 30000);
  r = haal(store, Array(15).fill(ONZIN * 1000), laat);
  assert.deepEqual([r.ki, r.ke, r.klaar], [0.12, 0.12, false], 'onzin vervangt geen bruikbare prijs');
  // Geen enkele bruikbare minuut: de onzin wordt bewaard, zodat het paginadeel hem herkent.
  r = haal({}, Array(15).fill(ONZIN * 1000), laat);
  assert(r.ki > 15 && r.klaar === true, 'onzin zonder alternatief wordt bewaard');

  // Waargenomen op 7-12-2026: Tenergy gaf kort Decimal.MaxValue van .NET (2^96 − 1) door en herstelde dat. Hier het
  // zwaarste geval, twee hele kwartieren lang, en daarna het herstel.
  // Van ophalen tot en met de pagina: beide kwartieren krijgen de prijs van het kwartier ervoor, en na het
  // herstel hun eigen prijs.
  const MAX = '79228162514264337593543950335', qa = q - 3 * Q, na = q + 3 * 60000 + 30000;
  function reeksen(b, c2) {
    // Kwartier A: minuut 3 t/m 17 op 100 €/MWh; B en C: 15 minuten elk met de opgegeven waarde.
    const stuk = (begin, v) => Array.from({ length: 15 }, (_, i) => '{"Key":"/Date(' + (begin + (3 + i) * 60000) + ')/","Value":' + v + '}');
    const data = '[' + stuk(qa, 100).concat(stuk(qa + Q, b), stuk(qa + 2 * Q, c2)).join(',') + ']';
    return '<script>var data = {"ChartSeries":[{"Id":"PRICES_TAKE","Data":' + data + '},{"Id":"PRICES_FEED","Data":' + data + '}]}; serialChart.updateChart(data, false);</script>';
  }
  function ophalen(store, html) {
    class Tijd extends Date { constructor(...x) { super(...(x.length ? x : [na])); } static now() { return na; } }
    const ctx = { location: { hostname: 'dashboard.balansenergie.nl' }, window: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      document: { hidden: false, addEventListener() {}, dispatchEvent() {} }, Event: class {}, setInterval() {}, console: { warn() {} },
      DOMParser: class { parseFromString() { return { querySelectorAll: () => [] }; } }, Date: Tijd,
      GM_xmlhttpRequest: o => o.onload({ status: 200, responseText: html }) };
    new Function(...Object.keys(ctx), src)(...Object.values(ctx));
    return JSON.parse(store.be_onbalans_tenergy_v1);
  }
  store = {};
  let cache = ophalen(store, reeksen(MAX, MAX));
  assert.deepEqual([cache[qa].ki, cache[qa].klaar], [0.1, true]);
  assert(cache[qa + Q].ki > 1e25 && cache[qa + 2 * Q].ki > 1e25, 'Decimal.MaxValue komt als eindig getal binnen');
  let B = pagina(cache);
  let rijen = [qa, qa + Q, qa + 2 * Q].map(s => ({ start: s, end: s + Q, values: {} }));
  B.vulAanRijen(rijen);
  assert.deepEqual(rijen.map(x => x.values.onbalans_import), [0.1, 0.1, 0.1]);
  assert.deepEqual(rijen.map(x => x.values.onbalans_export), [0.1, 0.1, 0.1]);
  assert.deepEqual(rijen.map(x => x.beOnbalansBron.import), ['tenergy', VORIG, VORIG]);
  cache = ophalen(store, reeksen(200, 300));
  assert.deepEqual([cache[qa + Q].ki, cache[qa + Q].klaar, cache[qa + 2 * Q].ki], [0.2, true, 0.3], 'herstelde reeks vervangt de onzin');
  B.zet(cache);
  B.vulAanRijen(rijen);
  assert.deepEqual(rijen.map(x => x.values.onbalans_import), [0.1, 0.2, 0.3]);
  assert.deepEqual(rijen.map(x => x.beOnbalansBron.import), ['tenergy', 'tenergy', 'tenergy']);
  // Onzin in de cache houdt een latere bruikbare prijs niet tegen, ook niet als hij afgesloten of van TenneT was.
  for (const oud of [{ ki: ONZIN, ke: ONZIN, klaar: true, bron: 'tenergy' }, { ki: ONZIN, ke: 0.1, klaar: true, bron: 'tennet-12s' }, { ki: 0.1, ke: -ONZIN, klaar: true, bron: 'tennet-officieel' }]) {
    r = haal({ be_onbalans_tenergy_v1: JSON.stringify({ [q0]: oud }) }, half, q0 + 14 * 60000 + 30000);
    assert.deepEqual([r.ki, r.ke, r.klaar, r.bron], [0.12, 0.12, false, 'tenergy'], 'vervangt onzin van ' + oud.bron);
  }
  // Een bruikbare prijs van TenneT blijft voorgaan, en een gewone afgesloten prijs komt er gewoon in.
  r = haal({ be_onbalans_tenergy_v1: JSON.stringify({ [q0]: { ki: 9, ke: 9, klaar: true, bron: 'tennet-12s' } }) }, half, q0 + 14 * 60000 + 30000);
  assert.deepEqual([r.ki, r.bron], [9, 'tennet-12s']);
  r = haal({}, half.concat([130, 140, 15000]), laat);
  assert.deepEqual([r.ki, r.klaar], [15, true], 'precies de grens is een prijs');
}

// ---- Opslag van TenneT (src/afrr-market.js) ----
{
  const src = fs.readFileSync(root + 'src/afrr-market.js', 'utf8');
  assert(user.endsWith(src), 'het userscript eindigt op src/afrr-market.js');
  const a = src.indexOf("  const PRIJS_CACHE='be_onbalans_tenergy_v1'"), b = src.indexOf('  let nextSettlementCheck', a);
  assert(a > 0 && b > a, 'opslagdeel gevonden');
  function tennet(cache) {
    const store = { be_onbalans_tenergy_v1: JSON.stringify(cache || {}) };
    const ctx = { QUARTER: Q, quarter: t => t - t % Q, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      document: { dispatchEvent() {} }, Event: class {}, Date: Klok };
    const f = new Function(...Object.keys(ctx), src.slice(a, b) + ';return {sluitKwartierenAf,schrijfOfficieel};')(...Object.values(ctx));
    f.lees = s => JSON.parse(store.be_onbalans_tenergy_v1)[s];
    return f;
  }
  const q0 = q - 4 * Q;
  // 75 punten in het kwartier met opregelen tegen prijs p (€/MWh), en één punt erna.
  const reeks = p => Array.from({ length: 75 }, (_, i) => ({ start: q0 + i * 12000, up: 50, down: 0, upPrice: p, downPrice: null, midPrice: 80 }))
    .concat([{ start: q0 + Q, up: 0, down: 0, upPrice: null, downPrice: null, midPrice: 90 }]);
  const tg = { ki: 0.2, ke: 0.2, klaar: true, bron: 'tenergy' };
  // 12 s: onzin vervangt geen bruikbare Tenergy-prijs, wordt zonder alternatief wel bewaard.
  let t = tennet({ [q0]: tg });
  t.sluitKwartierenAf(reeks(ONZIN * 1000));
  assert.deepEqual(t.lees(q0), tg);
  t = tennet({});
  t.sluitKwartierenAf(reeks(ONZIN * 1000));
  assert(t.lees(q0).ki > 15 && t.lees(q0).bron === 'tennet-12s');
  // 12 s: een gewone prijs vervangt Tenergy, en ook onzin van een hogere bron.
  t = tennet({ [q0]: tg });
  t.sluitKwartierenAf(reeks(300));
  assert.deepEqual([t.lees(q0).ki, t.lees(q0).bron, t.lees(q0).tg.ki], [0.3, 'tennet-12s', 0.2]);
  for (const bron of ['tennet-12s', 'tennet-officieel', 'tenergy']) {
    t = tennet({ [q0]: { ki: ONZIN, ke: ONZIN, klaar: true, bron } });
    t.sluitKwartierenAf(reeks(300));
    assert.deepEqual([t.lees(q0).ki, t.lees(q0).bron, 'tg' in t.lees(q0)], [0.3, 'tennet-12s', false], 'vervangt onzin van ' + bron);
  }
  t = tennet({ [q0]: { ki: 9, ke: 9, klaar: true, bron: 'tennet-officieel' } });
  t.sluitKwartierenAf(reeks(300));
  assert.equal(t.lees(q0).ki, 9, 'een bruikbare officiële prijs blijft');
  // Officieel: dezelfde regels.
  const officieel = (ki, ke) => [{ start: q0, end: q0 + Q, ki, ke, rs: 1 }];
  t = tennet({ [q0]: { ki: 0.3, ke: 0.3, klaar: true, bron: 'tennet-12s', rs: 1 } });
  t.schrijfOfficieel(officieel(ONZIN, 0.3));
  assert.deepEqual([t.lees(q0).ki, t.lees(q0).bron], [0.3, 'tennet-12s'], 'officiële onzin vervangt geen bruikbare prijs');
  t.schrijfOfficieel(officieel(0.3, -ONZIN));
  assert.deepEqual([t.lees(q0).ke, t.lees(q0).bron], [0.3, 'tennet-12s'], 'ook aan de invoedkant');
  t = tennet({});
  t.schrijfOfficieel(officieel(ONZIN, ONZIN));
  assert(t.lees(q0).ki > 15 && t.lees(q0).bron === 'tennet-officieel');
  t = tennet({ [q0]: { ki: ONZIN, ke: ONZIN, klaar: true, bron: 'tennet-12s', rs: 1 } });
  t.schrijfOfficieel(officieel(0.31, 0.29));
  assert.deepEqual([t.lees(q0).ki, t.lees(q0).ke, t.lees(q0).bron, 'berekend' in t.lees(q0)], [0.31, 0.29, 'tennet-officieel', false], 'onzin gaat niet mee als eerdere schatting');
  t = tennet({ [q0]: { ki: 0.3, ke: 0.3, klaar: true, bron: 'tennet-12s', rs: 1 } });
  t.schrijfOfficieel(officieel(0.31, 0.29));
  assert.deepEqual([t.lees(q0).ki, t.lees(q0).bron, t.lees(q0).berekend.ki], [0.31, 'tennet-officieel', 0.3]);
}

// ---- Verder op de pagina: kenmerk in de prijsrij, de grafiekrij en de tooltip ----
{
  const cache = fs.readFileSync(root + 'src/current-tariff-cache.js', 'utf8');
  function tussen(eerste, laatste) {
    const a = user.indexOf(eerste), b = user.indexOf(laatste, a + 1);
    assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste);
    return user.slice(a, b);
  }
  const start = q - 8 * Q, eind = start + Q, opslag = new Map();
  const c = { Date: Klok, window: { addEventListener() {} }, setTimeout() {}, clearTimeout() {},
    localStorage: { get length() { return opslag.size; }, key: i => [...opslag.keys()][i], getItem: k => opslag.get(k) || null, setItem: (k, v) => opslag.set(k, v), removeItem: k => opslag.delete(k) },
    KLANT: 'test', beLokalePrijsHistorie: {}, actueelAan: false, BTW: 1.21, EB: 0.11085, OPSLAG: 0.02,
    actueelRijen: [], actueelDagPunten: [], beLivePrijsRows: null };
  vm.createContext(c);
  vm.runInContext(cache, c);
  // 7.9: jaarregels voor actueelAllin (beJaarRegels, beAllin).
  vm.runInContext('var EB_JAAR = {"2025": 0.10154, "2026": 0.09161, "2027": 0.08802}, EB_BASIS = 0.09161;', c);
  vm.runInContext(tussen('  function beOvFinite(', '\n  function beOvNormalize('), c);
  vm.runInContext(tussen('  var BE_CORR_FACTOR = 1.1;', '  // 7.9: correctie van de dubbele energiebelasting'), c);
  vm.runInContext(tussen('  function beVoegPrijzenSamen(', '  async function beVerwerkBron('), c);
  vm.runInContext(tussen('  function actueelEuro(', '  var ACTUEEL_BRIDGE_CODE ='), c);
  vm.runInContext(tussen('  function actueelProjectieBereken(', '\n  // 7.6: dezelfde dag zonder accu'), c);
  vm.runInContext(tussen('  function beOverbrugPrijzen(', '  function beOntvangLivePrijzen('), c);
  vm.runInContext(tussen('  function tariefKwartieren() {', '  function tariefZetNoot() {'), c);
  function antwoord(bron, o = {}) {
    const rij = { start, end: eind, provisional: false, values: Object.assign({ onbalans_import: 0.2, onbalans_export: 0.1 }, o.waarden) };
    if (bron) rij.beOnbalansBron = bron;
    return { prices: [rij], dayAheadPlans: o.plan ? [{ start, end: eind, direction: 'import', quantityW: o.plan }] : [], dayAheadUnavailableWindows: [],
      afrrEventIsps: o.afrr ? [start] : [], afrrDiscovery: [{ start, directions: o.afrr || [] }] };
  }
  const samen = (p, oud = []) => c.beVoegPrijzenSamen(oud, p.prices, p.afrrEventIsps, p.afrrDiscovery, p);
  const prijsrij = p => c.actueelPrijsRij(samen(p)[0]);
  // Gewoon kwartier: geen kenmerk, definitief blijft definitief.
  let r = prijsrij(antwoord(null));
  assert.deepEqual([r.onbalansVervangen, r.provisional, r.ki, r.ke], [false, false, 0.2, 0.1]);
  r = prijsrij(antwoord({ import: 'tenergy', export: 'tenergy' }));
  assert.deepEqual([r.onbalansVervangen, r.provisional], [false, false]);
  // Overgenomen prijs: gemarkeerd en voorlopig, per kant.
  for (const bron of [{ import: VORIG }, { export: VORIG }, { import: VORIG, export: VORIG }]) {
    r = prijsrij(antwoord(bron));
    assert.deepEqual([r.onbalansVervangen, r.provisional, r.ki, r.ke], [true, true, 0.2, 0.1]);
  }
  // Telt de onbalansprijs van die kant niet (aFRR), dan ook geen markering.
  r = prijsrij(antwoord({ import: VORIG }, { afrr: ['import'], waarden: { afrr_import: 0.3 } }));
  assert.deepEqual([r.onbalansVervangen, r.ki], [false, 0.3]);
  r = prijsrij(antwoord({ export: VORIG }, { afrr: ['export'], waarden: { afrr_export: 0.3 } }));
  assert.deepEqual([r.onbalansVervangen, r.ke], [false, 0.3]);
  // Gepland kwartier: de onbalansprijs geldt boven het plan, dus de markering ook.
  r = prijsrij(antwoord({ import: VORIG }, { plan: 12000, waarden: { day_ahead_import: 0.16 } }));
  assert.deepEqual([r.onbalansVervangen, r.splitImport.soort, r.splitImport.boven], [true, 'onbalans', 0.2]);
  // Een overgenomen prijs wordt niet bewaard als prijs van dit kwartier; een gewone wel.
  let rij = samen(antwoord({ import: VORIG }))[0];
  assert.deepEqual(kopie(rij.bewaardeTarieven), { onbalans_export: 0.1 });
  rij = samen(antwoord({ import: 'tenergy', export: 'tenergy' }))[0];
  assert.deepEqual(kopie(rij.bewaardeTarieven), { onbalans_import: 0.2, onbalans_export: 0.1 });
  // Valt de prijs later weg, dan leeft de overgenomen prijs niet voort als "laatst bekend".
  const eerder = samen(antwoord({ import: VORIG }));
  r = c.actueelPrijsRij(samen(antwoord(null, { waarden: { onbalans_import: null } }), eerder)[0]);
  assert.deepEqual([r.ki, r.ke, r.onbalansVervangen], [null, 0.1, false]);
  // De grafiekrij draagt het kenmerk en de tooltip meldt het.
  c.beLivePrijsRows = samen(antwoord({ import: VORIG }));
  assert.equal(c.tariefKwartieren().find(x => x.start === start).vervangen, true);
  c.beLivePrijsRows = samen(antwoord(null));
  assert.equal(c.tariefKwartieren().find(x => x.start === start).vervangen, false);
  // De grens geldt voor de kale prijs: btw, opslag en energiebelasting komen er pas na de controle bij. Een kwartier
  // van precies € 15 kaal blijft dus staan, ook al ligt de all-in prijs die ervan wordt getoond boven de 15.
  {
    const B = pagina({});
    const p = antwoord(null, { waarden: { onbalans_import: 15, onbalans_export: -15 } });
    B.vulAanRijen(p.prices);
    assert.deepEqual(kopie(p.prices[0].values), { onbalans_import: 15, onbalans_export: -15 });
    c.actueelAan = true;
    c.beLivePrijsRows = samen(p);
    const kw = c.tariefKwartieren().find(x => x.start === start);
    assert.deepEqual([kw.vervangen, kw.wacht, kw.values.onbalans_import], [false, false, 15]);
    assert(Math.abs(c.actueelAllin(15, false) - (15 * 1.21 + 0.02 + 0.11085)) < 1e-9 && c.actueelAllin(15, false) > 18);
    // De all-in prijs zelf gaat nooit door de controle: wat de pagina aanvult en bewaart, is de kale prijs.
    B.vulAanRijen(c.beLivePrijsRows);
    assert.equal(c.beLivePrijsRows[0].values.onbalans_import, 15);
    c.actueelAan = false;
  }
  const brug = vm.runInNewContext('(' + tussen('  var ACTUEEL_BRIDGE_CODE =', '\n  function ').replace(/^\s*var ACTUEEL_BRIDGE_CODE =/, '').replace(/;\s*$/, '') + ')');
  assert.doesNotThrow(() => new vm.Script(brug), 'de paginascript-string is geldige JavaScript');
  const m = /if\(q\.vervangen\)out\.push\('[^']+'\);/.exec(brug);
  assert(m, 'tooltipregel gevonden');
  for (const vervangen of [true, false]) {
    const o = { q: { vervangen }, out: [] };
    vm.runInNewContext(m[0], o);
    assert.deepEqual(kopie(o.out), vervangen ? ['Opgehaalde onbalansprijs onbruikbaar; tijdelijk de prijs van het vorige kwartier.'] : []);
  }
}
console.log('onbalans-onzin: ok');
