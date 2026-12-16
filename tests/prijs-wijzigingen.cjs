// 7.8: Balans' eigen pagina vraagt current-prices na het eerste antwoord alleen nog als wijzigingen op
// (quarterUpdates, removedQuarters). De aanvulling van onbalans- en EPEX-prijzen moet daar ook op werken, en de
// voorlopige rij van het lopende kwartier moet meekomen en na het kwartier weer verdwijnen.
// Getest tegen het userscript zelf. Synthetische gegevens.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const code = tussen('  var BETenergy = (function () {', '  var actueelAan =');
const KW = 900000, q1 = Date.parse('2026-12-16T10:00:00Z'), q2 = q1 + KW, q3 = q2 + KW, q4 = q3 + KW;

let afgelopen = false;
process.on('exit', c => { if (!afgelopen && c === 0) { console.error('prijs-wijzigingen: niet afgelopen'); process.exitCode = 1; } });

function opzet({ onbalans, epex = {} }) {
  const klok = { nu: q3 + 5 * 60000 }, luisteraars = {};
  const opslag = new Map([['be_onbalans_tenergy_v1', JSON.stringify(onbalans)], ['be_epex_kwartier_v1', JSON.stringify(epex)]]);
  const c = { Response, Promise, Map, Set, JSON, Math, Number, Array, Object, Date: { now: () => klok.nu, parse: Date.parse },
    window: {}, document: { addEventListener(naam, f) { luisteraars[naam] = f; } },
    localStorage: { getItem: k => (opslag.has(k) ? opslag.get(k) : null), setItem: (k, v) => opslag.set(k, String(v)) } };
  vm.createContext(c);
  vm.runInContext(code + '\nthis.verwerk = beOnbalansResponse;', c);
  const verwerk = async (body, natief, init = {}) => {
    const uit = await c.verwerk(new Response(typeof body === 'string' ? body : JSON.stringify(body), Object.assign({ status: 200, headers: { 'Content-Type': 'application/json', 'X-Price-Refresh-After': '36' } }, init)), natief);
    return uit;
  };
  // De cache verandert tijdens het bezoek: het userscriptdeel schrijft hem en meldt dat met een gebeurtenis.
  const zetCache = nieuw => { opslag.set('be_onbalans_tenergy_v1', JSON.stringify(nieuw)); luisteraars['be-onbalans-tenergy-update'](); };
  return { c, klok, verwerk, zetCache };
}
const rij = (start, values = {}) => ({ start, end: start + KW, provisional: false, fresh: true, updatedAt: null, values });
const plan = start => ({ start, end: start + KW, direction: 'import', quantityW: 5000 });
// Wat Balans' pagina met een antwoord doet (naar applyPriceUpdate in current_prices.js, gelezen 16-12-2026).
function pagina(vorig, nieuw) {
  if (!Array.isArray(nieuw.quarterUpdates)) return nieuw;
  const prices = new Map(vorig.prices.map(r => [r.start, r])), discovery = new Map(vorig.afrrDiscovery.map(r => [r.start, r]));
  const actief = new Set(vorig.afrrEventIsps), plans = new Map();
  for (const p of vorig.dayAheadPlans) plans.set(p.start, (plans.get(p.start) || []).concat([p]));
  for (const s of nieuw.removedQuarters) { prices.delete(s); discovery.delete(s); actief.delete(s); plans.delete(s); }
  for (const u of nieuw.quarterUpdates) {
    if (u.price) prices.set(u.start, u.price); else prices.delete(u.start);
    if (u.discovery) discovery.set(u.start, u.discovery); else discovery.delete(u.start);
    if (u.activated) actief.add(u.start); else actief.delete(u.start);
    if (u.plans.length) plans.set(u.start, u.plans); else plans.delete(u.start);
  }
  const opvolgorde = v => Array.from(v).sort((a, b) => a.start - b.start);
  return { prices: opvolgorde(prices.values()), afrrDiscovery: opvolgorde(discovery.values()), dayAheadPlans: opvolgorde(Array.from(plans.values()).flat()),
    afrrEventIsps: [...actief].sort((a, b) => a - b) };
}
const cache = { [q1]: { ki: 0.11, ke: 0.09, bron: 'tenergy', klaar: true }, [q2]: { ki: 0.21, ke: 0.19, bron: 'tenergy', klaar: true },
  [q3]: { ki: 0.31, ke: 0.29, bron: 'tenergy', klaar: false }, [q4]: { ki: 0.41, ke: 0.39, bron: 'tenergy', klaar: false } };
const vind = (staat, start) => staat.prices.find(r => r.start === start);

(async () => {
  // 1. Het eerste (volledige) antwoord: als vanouds aangevuld, met de voorlopige rij van het lopende kwartier (q3).
  // Balans kent voor q3 wel een plan, discovery en activatie, maar nog geen prijsrij.
  let o = opzet({ onbalans: cache, epex: { [q2]: 0.15 } });
  const volledig = () => ({ prices: [rij(q1, { afrr_import: 0.1 })], dayAheadPlans: [plan(q3)], afrrEventIsps: [q1, q3],
    afrrDiscovery: [{ start: q1, directions: ['import'] }, { start: q3, directions: [] }], generatedAt: o.klok.nu, priceRevision: 'r1' });
  let r = await o.verwerk(volledig(), true);
  assert.equal(r.status, 200); assert.equal(r.headers.get('X-Price-Refresh-After'), '36', 'de koppen blijven');
  let staat = pagina(null, await r.json());
  assert.equal(vind(staat, q1).values.onbalans_import, 0.11); assert.equal(vind(staat, q1).beOnbalansBron.import, 'tenergy');
  assert.equal(vind(staat, q1).values.afrr_import, 0.1, 'een waarde van Balans blijft');
  assert.equal(vind(staat, q3).values.onbalans_import, 0.31, 'voorlopige rij van het lopende kwartier');
  assert.equal(vind(staat, q3).provisional, true);
  assert.equal(staat.prices.length, 2);

  // 2. Een wijziging met een rij voor q2 zonder onbalansprijs en een ingeplande afname zonder dynamische prijs:
  // beide aangevuld. De rij van q3 gaat opnieuw mee (de schatting is intussen bijgewerkt) en q3 houdt zijn plan,
  // discovery en activatie.
  // De pagina-code leest de cache bij het laden en bij de gebeurtenis; bouw daarom een nieuwe omgeving met dezelfde stand.
  const o2 = opzet({ onbalans: Object.assign({}, cache, { [q3]: { ki: 0.33, ke: 0.3, bron: 'tenergy', klaar: false } }), epex: { [q2]: 0.15 } });
  await o2.verwerk(volledig(), true);
  o2.klok.nu += 60000;
  const delta1 = { quarterUpdates: [{ start: q2, price: rij(q2, { day_ahead_import: null }), discovery: { start: q2, directions: [] }, activated: false, plans: [plan(q2)] }],
    removedQuarters: [], generatedAt: o2.klok.nu, priceRevision: 'r2' };
  r = await o2.verwerk(delta1, true);
  let j = await r.json();
  assert.equal(j.priceRevision, 'r2');
  staat = pagina(staat, j);
  assert.equal(vind(staat, q2).values.onbalans_import, 0.21); assert.equal(vind(staat, q2).values.onbalans_export, 0.19);
  assert.equal(vind(staat, q2).values.day_ahead_import, 0.15, 'EPEX voor de ingeplande afname'); assert.equal(vind(staat, q2).beDayAheadBron, 'epex');
  assert.equal(vind(staat, q3).values.onbalans_import, 0.33, 'de bijgewerkte schatting van het lopende kwartier');
  assert.deepEqual(staat.dayAheadPlans.map(p => p.start), [q2, q3], 'het plan van q3 blijft');
  assert.deepEqual(staat.afrrEventIsps, [q1, q3], 'de activatie van q3 blijft');
  assert.deepEqual(staat.afrrDiscovery.map(d => d.start), [q1, q2, q3]);
  assert.equal(staat.prices.length, 3);

  // 3. Een wijziging zonder inhoud in hetzelfde kwartier: alleen onze rij van q3 gaat opnieuw mee.
  o2.klok.nu += 60000;
  j = await (await o2.verwerk({ quarterUpdates: [], removedQuarters: [], priceRevision: 'r3' }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => u.start), [q3]);
  assert.deepEqual(j.removedQuarters, []);
  staat = pagina(staat, j);
  assert.equal(staat.prices.length, 3);

  // 4. Het kwartier is voorbij en Balans heeft voor q3 nog steeds geen rij: onze rij verdwijnt (prijs null), het
  // plan en de activatie van q3 blijven, en het nieuwe lopende kwartier (q4) krijgt zijn voorlopige rij.
  o2.klok.nu = q4 + 60000;
  j = await (await o2.verwerk({ quarterUpdates: [], removedQuarters: [], priceRevision: 'r4' }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.price === null]), [[q3, true], [q4, false]]);
  staat = pagina(staat, j);
  assert.equal(vind(staat, q3), undefined);
  assert.equal(vind(staat, q4).values.onbalans_export, 0.39);
  assert.deepEqual(staat.dayAheadPlans.map(p => p.start), [q2, q3]);
  assert.deepEqual(staat.afrrEventIsps, [q1, q3]);
  // Daarna wordt q3 niet nog eens weggehaald.
  o2.klok.nu += 60000;
  j = await (await o2.verwerk({ quarterUpdates: [], removedQuarters: [], priceRevision: 'r5' }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => u.start), [q4]);

  // 5. Levert Balans zelf een rij voor het lopende kwartier, dan komt er geen van ons bij, en na het kwartier halen
  // we niets weg. De rij van Balans wordt wel aangevuld.
  o2.klok.nu += 60000;
  j = await (await o2.verwerk({ quarterUpdates: [{ start: q4, price: rij(q4, { onbalans_import: 0.5 }), discovery: null, activated: true, plans: [] }], removedQuarters: [], priceRevision: 'r6' }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => u.start), [q4], 'alleen de rij van Balans');
  assert.equal(j.quarterUpdates[0].price.values.onbalans_import, 0.5, 'de prijs van Balans gaat voor');
  assert.equal(j.quarterUpdates[0].price.values.onbalans_export, 0.39, 'de ontbrekende kant uit de cache');
  staat = pagina(staat, j);
  o2.klok.nu = q4 + KW + 60000;   // q5, waarvoor de cache niets heeft
  j = await (await o2.verwerk({ quarterUpdates: [], removedQuarters: [], priceRevision: 'r7' }, true)).json();
  assert.deepEqual(j.quarterUpdates, [], 'niets weg te halen en geen prijs voor het nieuwe kwartier');
  staat = pagina(staat, j);
  assert.equal(vind(staat, q4).values.onbalans_import, 0.5);

  // 6. Haalt Balans een kwartier weg, dan vergeten wij het ook: een latere rij van ons draagt niets ouds mee.
  const o3 = opzet({ onbalans: cache });
  await o3.verwerk({ prices: [], dayAheadPlans: [plan(q3)], afrrEventIsps: [q3], afrrDiscovery: [{ start: q3, directions: [] }] }, true);
  j = await (await o3.verwerk({ quarterUpdates: [], removedQuarters: [q3], priceRevision: 'x' }, true)).json();
  assert.deepEqual(j.removedQuarters, [q3]);
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.discovery, u.activated, u.plans]), [[q3, null, false, []]]);

  // 7. Een eigen aanvraag van de plugin (zonder sync) verandert niets aan wat we van de pagina bijhouden, en een
  // antwoord met wijzigingen op zo'n aanvraag blijft zoals het is.
  const o4 = opzet({ onbalans: cache });
  await o4.verwerk({ prices: [rij(q1)], dayAheadPlans: [plan(q3)], afrrEventIsps: [], afrrDiscovery: [] }, true);
  j = await (await o4.verwerk({ prices: [rij(q1), rij(q3, { onbalans_import: 0.7, onbalans_export: 0.6 })], dayAheadPlans: [], afrrEventIsps: [], afrrDiscovery: [] }, false)).json();
  assert.equal(j.prices.length, 2, 'het eigen antwoord is volledig en wordt gewoon aangevuld');
  assert.equal(j.prices[0].values.onbalans_import, 0.11);
  const ruw = { quarterUpdates: [{ start: q2, price: rij(q2), discovery: null, activated: false, plans: [] }], removedQuarters: [] };
  assert.deepEqual(await (await o4.verwerk(ruw, false)).json(), ruw);
  j = await (await o4.verwerk({ quarterUpdates: [], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.plans.length]), [[q3, 1]], 'de pagina heeft voor q3 nog steeds geen rij maar wel een plan');

  // 8. Zonder prijs in de cache voor het lopende kwartier komt er geen rij bij; een wijziging zonder prijsrij
  // (alleen activatie) blijft heel.
  const o5 = opzet({ onbalans: { [q1]: cache[q1] } });
  await o5.verwerk({ prices: [rij(q1)], dayAheadPlans: [], afrrEventIsps: [], afrrDiscovery: [] }, true);
  j = await (await o5.verwerk({ quarterUpdates: [{ start: q2, price: null, discovery: null, activated: true, plans: [] }], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates, [{ start: q2, price: null, discovery: null, activated: true, plans: [] }]);

  // 9. Een antwoord dat geen JSON is, of een wijziging in een onverwachte vorm, komt ongewijzigd terug.
  const kapot = new Response('<html>', { status: 200 });
  assert.equal(await o5.c.verwerk(kapot, true), kapot);
  const vreemd = new Response(JSON.stringify({ quarterUpdates: [null, { start: 'x' }, { start: q2, price: 'tekst', plans: 'geen' }] }), { status: 200 });
  j = await (await o5.c.verwerk(vreemd, true)).json();
  assert.deepEqual(j.quarterUpdates.slice(0, 3), [null, { start: 'x' }, { start: q2, price: 'tekst', plans: 'geen' }]);

  // 10. De rij van het lopende kwartier die wij meesturen houdt zijn EPEX-prijs als het kwartier is ingepland.
  const o6 = opzet({ onbalans: cache, epex: { [q3]: 0.17 } });
  j = await (await o6.verwerk({ prices: [rij(q1)], dayAheadPlans: [plan(q3)], afrrEventIsps: [], afrrDiscovery: [] }, true)).json();
  assert.equal(j.prices.find(r => r.start === q3).values.day_ahead_import, 0.17);
  o6.klok.nu += 60000;
  j = await (await o6.verwerk({ quarterUpdates: [], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.price.values.day_ahead_import, u.price.beDayAheadBron]), [[q3, 0.17, 'epex']]);

  // 11. Een rij die de pagina al heeft, gaat opnieuw mee zodra de cache er iets beters voor heeft (een voorlopige
  // prijs wordt definitief, of er komt alsnog een prijs), en daarna niet nog eens.
  const o7 = opzet({ onbalans: { [q1]: { ki: 0.11, ke: 0.09, bron: 'tenergy', klaar: false } } });
  j = await (await o7.verwerk({ prices: [rij(q1), rij(q2, { afrr_import: 0.1 })], dayAheadPlans: [], afrrEventIsps: [q2], afrrDiscovery: [{ start: q2, directions: ['import'] }] }, true)).json();
  assert.equal(j.prices[0].beOnbalansBron.import, 'tenergy-voorlopig');
  assert.equal(j.prices[1].values.onbalans_import, undefined, 'voor q2 heeft de cache nog niets');
  j = await (await o7.verwerk({ quarterUpdates: [], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates, [], 'niets veranderd, niets meegestuurd');
  o7.zetCache({ [q1]: { ki: 0.12, ke: 0.08, bron: 'tennet-officieel', klaar: true }, [q2]: { ki: 0.21, ke: 0.19, bron: 'tenergy', klaar: true } });
  j = await (await o7.verwerk({ quarterUpdates: [], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.price.values.onbalans_import, u.price.beOnbalansBron.import, u.activated, u.discovery && u.discovery.start]),
    [[q1, 0.12, 'tennet', false, null], [q2, 0.21, 'tenergy', true, q2]], 'beide rijen opnieuw, met wat de pagina voor het kwartier had');
  assert.equal(j.quarterUpdates[1].price.values.afrr_import, 0.1);
  j = await (await o7.verwerk({ quarterUpdates: [], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates, []);
  // Een rij die in dezelfde wijziging al van Balans komt, gaat niet dubbel mee.
  o7.zetCache({ [q1]: { ki: 0.13, ke: 0.08, bron: 'tennet-officieel', klaar: true }, [q2]: { ki: 0.21, ke: 0.19, bron: 'tenergy', klaar: true } });
  j = await (await o7.verwerk({ quarterUpdates: [{ start: q1, price: rij(q1), discovery: null, activated: false, plans: [] }], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.price.values.onbalans_import]), [[q1, 0.13]]);

  // 12. Komt er een wijziging voordat wij een volledig antwoord van de pagina zagen, dan weten we niet wat de
  // pagina heeft: alleen de meegestuurde rijen aanvullen, niets toevoegen.
  const o8 = opzet({ onbalans: cache });
  j = await (await o8.verwerk({ quarterUpdates: [{ start: q2, price: rij(q2), discovery: null, activated: true, plans: [plan(q2)] }], removedQuarters: [] }, true)).json();
  assert.deepEqual(j.quarterUpdates.map(u => [u.start, u.price.values.onbalans_import, u.activated, u.plans.length]), [[q2, 0.21, true, 1]]);

  afgelopen = true;
  console.log('prijs-wijzigingen ok');
})().catch(e => { console.error(e); process.exit(1); });
