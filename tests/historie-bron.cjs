// 7.8: één bron voor current-history (BEHistorie). Balans staat sinds 16-12-2026 ongeveer drie aanvragen per
// minuut toe. Getest tegen het userscript zelf, met een eigen klok, opslag en netwerk. Synthetische gegevens.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const bron = fs.readFileSync(__dirname + '/../Balansenergie-All-in.user.js', 'utf8');
function tussen(eerste, laatste) {
  const a = bron.indexOf(eerste), b = bron.indexOf(laatste, a + 1);
  assert(a >= 0 && b > a, 'anker ontbreekt: ' + eerste + ' … ' + laatste);
  return bron.slice(a, b);
}
const code = tussen('  var BEHistorie = (function () {', '  var origFetch = beApiFetch;');
const UUR = 3600000, MIN = 60000, T0 = Date.parse('2026-12-16T12:00:00Z');
const PAD = 'https://dashboard.balansenergie.nl/customer/current-history/api/';

// Een omgeving met eigen klok, timers, opslag en netwerk. opslag kan gedeeld worden: zo werkt een tweede tabblad.
function opzet({ actueel = false, opslag = new Map(), klok = { nu: T0 }, idb = null, netGeladen = false } = {}) {
  const timers = [], net = [], luisteraars = {};
  const c = {
    URL, Response, Promise, Map, Set, JSON, Math, Number, Array, Object, Error, String,
    Date: { now: () => klok.nu },
    setTimeout: (f, ms) => { const t = { op: klok.nu + ms, f }; timers.push(t); return t; },
    clearTimeout: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); },
    AbortController,
    location: { origin: 'https://dashboard.balansenergie.nl' }, window: {},
    sessionStorage: { getItem: () => null, setItem() {} }, beOnbalansResponse: r => r,
    document: { hidden: false, addEventListener(naam, f) { luisteraars[naam] = f; } },
    indexedDB: idb ? nepIDB(idb) : undefined,
    localStorage: { getItem: k => (opslag.has(k) ? opslag.get(k) : null), setItem: (k, v) => opslag.set(k, String(v)) },
    isActueelPagina: () => actueel,
    // Het netwerk: elke aanvraag komt in net; antwoord() bepaalt wat de bron teruggeeft.
    beNativeFetch: (input) => {
      const u = new URL(typeof input === 'string' ? input : input.href);
      const vraag = { u, op: klok.nu, start: Number(u.searchParams.get('start')), end: Number(u.searchParams.get('end')), sync: u.searchParams.has('sync') };
      net.push(vraag);
      const r = c.antwoord(vraag);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    },
    antwoord: vraag => json(bereik(vraag.start, vraag.end))
  };
  vm.createContext(c);
  // De pagina is al een halve minuut geladen, tenzij netGeladen: dan geldt op Actueel de voorrang voor Balans.
  const nu = klok.nu;
  if (!netGeladen) klok.nu = nu - 30000;
  vm.runInContext(code + '\nthis.H = BEHistorie; this.beApiFetch = beApiFetch;', c);
  klok.nu = nu;
  // Microtaken laten uitlopen; de klok ms verzetten en de timers die dan aflopen uitvoeren.
  const rust = async () => { for (let i = 0; i < 30; i++) await null; };
  const verder = async ms => {
    const doel = klok.nu + ms;
    for (;;) {
      await rust();
      const t = timers.filter(x => x.op <= doel).sort((a, b) => a.op - b.op)[0];
      if (!t) break;
      timers.splice(timers.indexOf(t), 1); klok.nu = t.op; t.f();
    }
    klok.nu = doel; await rust();
  };
  const vraag = (start, end, extra = '') => c.H.fetch(new URL(PAD + '?installation=test' + (start === undefined ? '' : '&start=' + start + '&end=' + end) + extra), PAD, {});
  return { c, net, klok, opslag, rust, verder, vraag, luisteraars };
}
// Een IndexedDB met precies wat de bron gebruikt: open, één objectStore, get en put. inhoud is een Map die
// meerdere "pagina's" delen.
function nepIDB(inhoud) {
  const straks = f => Promise.resolve().then(f);
  return { open() {
    const open = {};
    straks(() => {
      open.result = { createObjectStore() {}, close() {}, transaction() {
        const tx = {};
        const vraag = werk => { const q = {}; straks(() => { q.result = werk(); if (q.onsuccess) q.onsuccess(); straks(() => tx.oncomplete && tx.oncomplete()); }); return q; };
        tx.objectStore = () => ({ get: k => vraag(() => (inhoud.has(k) ? structuredClone(inhoud.get(k)) : undefined)), put: (w, k) => vraag(() => { inhoud.set(k, structuredClone(w)); }) });
        return tx;
      } };
      if (open.onsuccess) open.onsuccess();
    });
    return open;
  } };
}
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, headers) });
// Een meting per minuut in [start, end], met een herkenbare waarde.
function rijen(start, end, w = 1000) {
  const uit = [];
  for (let t = Math.ceil(start / MIN) * MIN; t <= end; t += MIN) uit.push({ t, s: 50, bo: -w, l: 300, p: 0, g: 0, po: w });
  return uit;
}
function bereik(start, end, w) {
  const rows = rijen(start, end, w);
  return { rows, priceSamples: rows.map(r => ({ x: r.t + 1000, y: r.po })), latest: rows.at(-1) || null, start, end, availableStart: end - 25 * UUR, availableEnd: end };
}
// Een belofte die blijft hangen laat Node zonder melding stoppen: dan is de test niet geslaagd.
let afgelopen = false;
process.on('exit', code => { if (!afgelopen && code === 0) { console.error('historie-bron: niet afgelopen, een belofte bleef hangen'); process.exitCode = 1; } });
const lees = async r => ({ status: r.status, wacht: r.headers.get('Retry-After'), body: await r.json() });
// Een aanvraag van Balans' eigen pagina zonder tijdvak; in deze test dekt het antwoord daarvan niets.
const sync = async o => { const u = new URL(PAD + '?installation=test&sync=1'); await o.c.H.fetch(u, u, {}); await o.rust(); };

(async () => {
  // 1. Leeg geheugen, niet op Actueel: één aanvraag voor precies het gevraagde tijdvak.
  let o = opzet();
  let a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(a.status, 200);
  assert.equal(o.net.length, 1);
  assert.equal(o.net[0].start, T0 - UUR); assert.equal(o.net[0].end, T0); assert.equal(o.net[0].sync, false);
  assert.equal(o.net[0].u.searchParams.get('installation'), 'test');
  assert.equal(a.body.rows.length, 61, 'eerste en laatste meting tellen mee');
  assert.equal(a.body.rows[0].t, T0 - UUR); assert.equal(a.body.rows.at(-1).t, T0);
  assert.equal(a.body.latest.t, T0);
  assert.equal(a.body.priceSamples.length, 60, 'het monster één seconde na het eind valt buiten het tijdvak');
  assert.equal(a.body.beHistorie, 'geheugen');

  // Binnen de minuut komt alles uit het geheugen, ook een korter en een later tijdvak.
  await o.verder(15000);
  a = await lees(await o.vraag(T0 - 10 * MIN, o.klok.nu));
  assert.equal(o.net.length, 1, 'geen tweede aanvraag binnen de minuut');
  assert.equal(a.body.rows.length, 11);
  await o.verder(44000);   // 59 s na de eerste
  await o.vraag(T0 - UUR, o.klok.nu);
  assert.equal(o.net.length, 1, 'op 59 s nog steeds uit het geheugen');
  // Na een minuut: alleen het eind aanvullen, met vijf minuten overlap.
  await o.verder(2000);    // 61 s
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 2);
  assert.equal(o.net[1].start, T0 - 5 * MIN, 'vanaf vijf minuten voor het eind van de dekking');
  assert.equal(o.net[1].end, o.klok.nu);
  assert.equal(a.body.rows.at(-1).t, T0 + MIN, 'de nieuwe meting zit erbij');
  assert.equal(a.body.rows.length, 62, 'overlappende metingen tellen één keer');

  // 2. Een ouder begin dan de dekking: een nieuwe aanvraag vanaf dat begin (na de tussentijd van 30 s).
  await o.verder(31000);
  a = await lees(await o.vraag(T0 - 3 * UUR, o.klok.nu));
  assert.equal(o.net.length, 3); assert.equal(o.net[2].start, T0 - 3 * UUR);
  assert.equal(a.body.rows[0].t, T0 - 3 * UUR);

  // 3. Op Actueel haalt de eerste eigen aanvraag het hele venster van 25 uur; latere aanroepers met een ander
  // begin (dagresultaat, archief met 26 uur) krijgen het uit het geheugen.
  o = opzet({ actueel: true });
  await o.vraag(T0 - 10 * MIN, T0);
  assert.equal(o.net.length, 1); assert.equal(o.net[0].start, T0 - 25 * UUR);
  a = await lees(await o.vraag(T0 - 12 * UUR, T0));
  assert.equal(a.body.rows.length, 12 * 60 + 1);
  a = await lees(await o.vraag(T0 - 26 * UUR, T0));
  assert.equal(a.body.rows.length, 25 * 60 + 1, 'verder dan 25 uur terug levert de bron niet');
  a = await lees(await o.vraag(undefined));
  assert.equal(a.body.rows.length, 25 * 60 + 1, 'zonder tijdvak: het hele venster');
  assert.equal(o.net.length, 1, 'alles uit één aanvraag');

  // 4. Een tijdvak dat helemaal buiten het venster valt: leeg antwoord zonder aanvraag.
  o = opzet();
  a = await lees(await o.vraag(T0 - 40 * UUR, T0 - 30 * UUR));
  assert.equal(a.status, 200); assert.deepEqual(a.body.rows, []); assert.equal(a.body.latest, null);
  a = await lees(await o.vraag(T0, T0));
  assert.deepEqual(a.body.rows, [], 'leeg tijdvak');
  assert.equal(o.net.length, 0);

  // 5. Gelijktijdige aanroepers delen één aanvraag.
  o = opzet({ actueel: true });
  const samen = await Promise.all([o.vraag(T0 - UUR, T0), o.vraag(T0 - 20 * UUR, T0), o.vraag(T0 - 5 * MIN, T0)]);
  assert.equal(o.net.length, 1);
  assert.deepEqual(await Promise.all(samen.map(async r => (await r.json()).rows.length)), [61, 1201, 6]);

  // 6. Een aanvraag van Balans zelf gaat ongewijzigd door en wordt meegelezen.
  o = opzet({ actueel: true });
  let eigenAntwoord = null;
  o.c.antwoord = v => (eigenAntwoord = json(Object.assign(bereik(T0 - 6 * UUR, T0), { cursor: 'c1' })));
  const natiefUrl = new URL(PAD + '?installation=test&sync=1');
  let r = await o.c.H.fetch(natiefUrl, natiefUrl, { credentials: 'same-origin' });
  assert.equal(r, eigenAntwoord, 'Balans krijgt het antwoord van de bron zelf');
  assert.equal((await r.json()).cursor, 'c1', 'en kan het nog lezen');
  await o.rust();
  assert.equal(o.net.length, 1); assert.equal(o.net[0].sync, true);
  // De plugin vraagt het laatste uur: gedekt door Balans' eigen antwoord.
  a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(o.net.length, 1, 'geen eigen aanvraag nodig');
  assert.equal(a.body.rows.length, 61);
  // Sinds middernacht is niet gedekt (alleen zes uur): één eigen aanvraag voor het hele venster.
  o.c.antwoord = v => json(bereik(v.start, v.end));
  a = await lees(await o.vraag(T0 - 12 * UUR, T0));
  assert.equal(o.net.length, 2); assert.equal(o.net[1].sync, false); assert.equal(o.net[1].start, T0 - 25 * UUR);
  assert.equal(a.body.rows.length, 721);

  // Balans ververst na een minuut met alleen de wijzigingen: die vervangen het genoemde tijdvak en schuiven de
  // dekking op, zodat de plugin op Actueel zelf niets meer hoeft te vragen.
  await o.verder(MIN);
  const t1 = o.klok.nu;
  // De nieuwe rijen staan op andere tijdstippen dan de oude: de oude moeten dus echt weg.
  o.c.antwoord = v => json({ rows: rijen(T0 - 10 * MIN, t1, 2222).map(x => Object.assign(x, { t: x.t - 30000 })), priceSamples: [{ x: t1 - 500, y: 2222 }], latest: { t: t1, po: 2222 },
    start: t1 - 6 * UUR, end: t1, replaceFrom: T0 - 10 * MIN, replaceThrough: t1, cursor: 'c2' });
  const update = new URL(PAD + '?installation=test&sync=1&cursor=c1&start=' + (t1 - 6 * UUR) + '&end=' + t1);
  await o.c.H.fetch(update, update, {});
  await o.rust();
  await o.verder(45000);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 3, 'drie aanvragen: twee van Balans, één eigen');
  assert.equal(a.body.rows.filter(x => x.po === 2222).length, 12, 'de vervangen periode heeft de nieuwe waarden');
  assert.equal(a.body.rows.filter(x => x.t >= T0 - 10 * MIN && x.po !== 2222).length, 0, 'en geen oude meer');
  assert.equal(a.body.rows.at(-1).t, t1 - 30000);
  assert.equal(a.body.priceSamples.filter(p => p.x >= T0 - 10 * MIN).length, 1, 'ook de monsters van dat tijdvak zijn vervangen');
  assert.equal(a.body.latest.po, 2222);
  // Een verversing zonder wijzigingen (replaceFrom na replaceThrough) schuift de dekking ook op.
  await o.verder(15000);
  const t2 = o.klok.nu;
  o.c.antwoord = v => json({ rows: [], priceSamples: [], latest: null, start: t2 - 6 * UUR, end: t2, replaceFrom: t1 + 1, replaceThrough: t1, cursor: 'c3' });
  const leeg = new URL(PAD + '?installation=test&sync=1&cursor=c2&start=' + (t2 - 6 * UUR) + '&end=' + t2);
  await o.c.H.fetch(leeg, leeg, {});
  await o.rust();
  await o.verder(90000);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 4, 'anderhalve minuut na Balans\' verversing nog steeds zonder eigen aanvraag');
  assert.equal(a.body.rows.at(-1).t, t1 - 30000, 'er zijn geen nieuwe metingen');

  // 7. Hooguit drie per minuut. Wie het begin van zijn tijdvak nog helemaal mist (dringend), mag ook de derde
  // plek gebruiken: zonder die ene aanvraag blijven dagtotalen en dagresultaat leeg, en Balans' pagina wacht bij
  // een 429 zelf even.
  o = opzet();
  await sync(o); await o.verder(5000); await sync(o); await o.verder(5000);
  a = await lees(await o.vraag(T0 - 25 * UUR, o.klok.nu));
  assert.equal(a.status, 200, 'twee aanvragen van Balans in de laatste minuut: de derde plek is voor ons');
  assert.equal(o.net.length, 3);
  // Zijn alle drie de plekken bezet, dan wacht de aanroeper; duurt dat langer dan 20 s, dan krijgt hij 429 met de
  // wachttijd en gaat er niets naar de bron.
  o = opzet();
  for (let i = 0; i < 3; i++) { await sync(o); await o.verder(5000); }
  a = await lees(await o.vraag(T0 - 25 * UUR, o.klok.nu));
  assert.equal(a.status, 429); assert.equal(a.body.error, 'history_rate_limited');
  assert.equal(a.wacht, '45', 'tot de eerste van de drie een minuut oud is');
  assert.equal(o.net.length, 3);
  // Is de wachttijd kort, dan wacht de aanroeper en gaat de aanvraag daarna uit.
  await o.verder(30000);   // nog 15 s tot de eerste aanvraag een minuut oud is
  let later = o.vraag(T0 - UUR, o.klok.nu), klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(14000);
  assert.equal(klaar, false, 'wacht nog'); assert.equal(o.net.length, 3);
  await o.verder(2000);
  assert.equal(klaar, true); assert.equal(o.net.length, 4);
  assert.equal((await later).status, 200);
  // Twee eigen aanvragen liggen minstens 30 s uit elkaar: een aanroeper met een ouder begin wacht daarop.
  await o.verder(10000);
  later = o.vraag(T0 - 9 * UUR, o.klok.nu); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(18000);
  assert.equal(klaar, false); assert.equal(o.net.length, 4);
  await o.verder(3000);
  assert.equal(klaar, true); assert.equal(o.net.length, 5); assert.equal(o.net[4].start, T0 - 9 * UUR);

  // Wie alleen het eind wil verversen (het begin is er al), laat één plek per minuut vrij voor Balans.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  await o.verder(80000); await sync(o); await o.verder(5000); await sync(o);   // Balans op 80 s en 85 s
  await o.verder(40000);   // 125 s: het eind is ouder dan 100 s, de eigen aanvraag van 0 s telt niet meer mee
  later = o.vraag(T0 - UUR, o.klok.nu); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(14000);
  assert.equal(klaar, false, 'twee aanvragen in de laatste minuut: wachten'); assert.equal(o.net.length, 3);
  await o.verder(1200);    // op 140 s is de eerste van Balans een minuut oud
  assert.equal(klaar, true); assert.equal(o.net.length, 4);
  assert.equal((await (await later).json()).beHistorie, 'geheugen');
  // Kan dat niet binnen 20 s, dan krijgt hij wat er is.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  await o.verder(95000); await sync(o); await o.verder(5000); await sync(o);   // Balans op 95 s en 100 s
  await o.verder(5000);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(a.status, 200); assert.equal(a.body.beHistorie, 'verouderd'); assert.equal(o.net.length, 3);

  // 8. De teller geldt voor alle tabbladen samen (gedeelde localStorage), het geheugen niet.
  const gedeeld = new Map(), klok = { nu: T0 };
  const tab1 = opzet({ opslag: gedeeld, klok }), tab2 = opzet({ opslag: gedeeld, klok });
  await tab1.vraag(T0 - UUR, T0);
  assert.equal(tab1.net.length, 1);
  a = await lees(await tab2.vraag(T0 - UUR, T0));
  assert.equal(a.status, 429, 'het tweede tabblad moet 30 s wachten en geeft dat door');
  assert.equal(a.wacht, '30'); assert.equal(tab2.net.length, 0);
  await tab2.verder(30000);
  a = await lees(await tab2.vraag(T0 - UUR, klok.nu));
  assert.equal(a.status, 200); assert.equal(tab2.net.length, 1);

  // 9. Weigert de bron (429), dan geldt de Retry-After voor de volgende eigen aanvragen en blijven de andere
  // API's vrij. Met een dekking van hooguit vijf minuten oud krijgt de aanroeper die, gemarkeerd als verouderd.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  await o.verder(2 * MIN);
  o.c.antwoord = () => json({ error: 'history_rate_limited', retryAfter: 40 }, 429, { 'Retry-After': '40' });
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 2);
  assert.equal(a.status, 200); assert.equal(a.body.beHistorie, 'verouderd');
  assert.equal(a.body.rows.at(-1).t, T0);
  await o.verder(10000);
  o.c.antwoord = v => json(bereik(v.start, v.end));
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 2, 'binnen de Retry-After geen nieuwe aanvraag');
  assert.equal(a.body.beHistorie, 'verouderd');
  await o.verder(29000);   // 39 s na de weigering: de aanroeper wacht de laatste seconde af
  later = o.vraag(T0 - UUR, o.klok.nu);
  await o.verder(500);
  assert.equal(o.net.length, 2, 'nog binnen de Retry-After');
  await o.verder(1000);
  a = await lees(await later);
  assert.equal(o.net.length, 3); assert.equal(a.body.beHistorie, 'geheugen');
  // Ouder dan vijf minuten is geen antwoord meer: dan 429 met de wachttijd van de bron.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  await o.verder(6 * MIN);
  o.c.antwoord = () => json({ error: 'history_rate_limited' }, 429, { 'Retry-After': '7' });
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(a.status, 429); assert.equal(a.wacht, '7');
  // Zonder Retry-After: 60 s, zoals Balans' eigen pagina.
  o = opzet();
  o.c.antwoord = () => json({}, 429);
  a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(a.status, 429); assert.equal(a.wacht, '60');
  // Ook een 429 op Balans' eigen aanvraag houdt de plugin tegen.
  o = opzet();
  o.c.antwoord = () => json({}, 429, { 'Retry-After': '25' });
  const u429 = new URL(PAD + '?installation=test&sync=1');
  r = await o.c.H.fetch(u429, u429, {});
  assert.equal(r.status, 429, 'Balans ziet zijn eigen 429');
  await o.rust();
  a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(a.status, 429); assert.equal(a.wacht, '25'); assert.equal(o.net.length, 1);

  // 10. Een andere fout van de bron komt met dezelfde status terug; een netwerkfout blijft een afgewezen belofte.
  o = opzet();
  o.c.antwoord = () => json({}, 403);
  a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(a.status, 403); assert.equal(a.body.error, 'history_unavailable');
  o = opzet();
  o.c.antwoord = () => new TypeError('Failed to fetch');
  await assert.rejects(o.vraag(T0 - UUR, T0), /Failed to fetch/);
  // Een antwoord zonder rows is geen historie.
  o = opzet();
  o.c.antwoord = () => json({ fout: true });
  a = await lees(await o.vraag(T0 - UUR, T0));
  assert.equal(a.status, 502);
  // Na een mislukte aanvraag kan de volgende gewoon weer (na de tussentijd).
  o.c.antwoord = v => json(bereik(v.start, v.end));
  await o.verder(31000);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(a.status, 200); assert.equal(o.net.length, 2);

  // 11. Een verborgen tabblad vraagt zelf niets op; wat er is, blijft beschikbaar.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  o.c.document.hidden = true;
  await o.verder(2 * MIN);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net.length, 1); assert.equal(a.body.beHistorie, 'verouderd');
  await o.verder(5 * MIN);
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(a.status, 429); assert.equal(o.net.length, 1);
  o.c.document.hidden = false;
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(a.status, 200); assert.equal(o.net.length, 2);

  // 12. Is Balans' eigen aanvraag onderweg, dan wacht de plugin het antwoord af in plaats van zelf te vragen.
  o = opzet();
  let los;
  o.c.antwoord = () => new Promise(ok => { los = ok; });
  o.c.beNativeFetch = (input) => { o.net.push({ sync: true }); return new Promise(ok => { los = () => ok(json(bereik(T0 - 6 * UUR, T0))); }); };
  const onderweg = new URL(PAD + '?installation=test&sync=1');
  const pNatief = o.c.H.fetch(onderweg, onderweg, {});
  later = o.vraag(T0 - UUR, T0); klaar = false;
  later.then(() => { klaar = true; });
  await o.rust();
  assert.equal(klaar, false); assert.equal(o.net.length, 1);
  los(); await pNatief; await o.rust();
  assert.equal(klaar, true); assert.equal(o.net.length, 1, 'geen eigen aanvraag');
  assert.equal((await (await later).json()).rows.length, 61);

  // Blijft Balans' aanvraag hangen, dan wacht de plugin daar hooguit acht seconden op.
  o = opzet();
  const echt = o.c.beNativeFetch;
  o.c.beNativeFetch = (input, init) => (String(input.href || input).includes('sync') ? (o.net.push({ sync: true }), new Promise(() => {})) : echt(input, init));
  const hangt = new URL(PAD + '?installation=test&sync=1');
  o.c.H.fetch(hangt, hangt, {});
  later = o.vraag(T0 - UUR, T0); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(7000);
  assert.equal(klaar, false);
  await o.verder(1500);
  assert.equal(klaar, true); assert.equal(o.net.length, 2);
  assert.equal((await later).status, 200);

  // 13. Weigert de bron een dringende aanvraag met een korte Retry-After, dan volgt precies dan één herkansing:
  // anders is de plek alweer weg voordat de aanroeper terugkomt.
  o = opzet();
  let n429 = 1;
  o.c.antwoord = v => (n429-- > 0 ? json({ error: 'history_rate_limited' }, 429, { 'Retry-After': '5' }) : json(bereik(v.start, v.end)));
  later = o.vraag(T0 - UUR, T0); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(5000);
  assert.equal(klaar, false); assert.equal(o.net.length, 1);
  await o.verder(400);
  assert.equal(klaar, true); assert.equal(o.net.length, 2);
  assert.equal((await later).status, 200);
  // Eén herkansing, niet meer.
  o = opzet();
  o.c.antwoord = () => json({ error: 'history_rate_limited' }, 429, { 'Retry-After': '5' });
  later = o.vraag(T0 - UUR, T0);
  await o.verder(6000);
  a = await lees(await later);
  assert.equal(a.status, 429); assert.equal(o.net.length, 2);
  await o.verder(60000);
  assert.equal(o.net.length, 2, 'zonder aanroeper gaat er niets meer uit');
  // Geen herkansing als het begin er al is: dan volstaat wat er ligt (zie 9).

  // 14. Aanroepers in dezelfde ronde met elk een ander begin (de terugval per dag vraagt meerdere dagen tegelijk)
  // delen buiten Actueel één aanvraag vanaf het vroegste begin.
  o = opzet();
  const ronde = await Promise.all([o.vraag(T0 - UUR, T0), o.vraag(T0 - 9 * UUR, T0), o.vraag(T0 - 3 * UUR, T0 - 2 * UUR)]);
  assert.equal(o.net.length, 1); assert.equal(o.net[0].start, T0 - 9 * UUR);
  assert.deepEqual(await Promise.all(ronde.map(async x => (await x.json()).rows.length)), [61, 541, 61]);

  // 15. Een volledig antwoord vervangt wat er voor dat tijdvak was: de bron dunt oudere metingen uit, dus dezelfde
  // periode komt later met andere tijdstippen terug.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  await o.verder(61000);
  o.c.antwoord = v => { const b = bereik(v.start, v.end, 3333); b.rows.forEach(x => { x.t += 20000; }); b.rows.pop(); return json(b); };
  a = await lees(await o.vraag(T0 - UUR, o.klok.nu));
  assert.equal(o.net[1].start, T0 - 5 * MIN);
  assert.equal(a.body.rows.filter(x => x.t >= T0 - 5 * MIN && x.po !== 3333).length, 0, 'de oude metingen van de overlap zijn weg');
  assert.equal(a.body.rows.filter(x => x.t < T0 - 5 * MIN).length, 55, 'wat ervoor ligt blijft');

  // 16. De dekking volgt wat wij vroegen, niet wat de bron als start en end noemt: begint de bron later (korter
  // bewaard) of loopt zijn klok achter, dan vragen we niet steeds opnieuw.
  o = opzet({ actueel: true });
  o.c.antwoord = v => json(Object.assign(bereik(v.end - 2 * UUR, v.end - 90000), { start: v.end - 2 * UUR, end: v.end - 90000 }));
  a = await lees(await o.vraag(T0 - 12 * UUR, T0));
  assert.equal(a.body.rows.length, 119);
  await o.verder(31000);
  await o.vraag(T0 - 12 * UUR, o.klok.nu);
  await o.vraag(T0 - 20 * UUR, o.klok.nu);
  assert.equal(o.net.length, 1, 'geen nieuwe aanvraag voor wat de bron niet heeft');
  // Balans' eigen antwoord noemt de tijd van de bron als end; een minuut verschil met onze klok is nog "tot nu".
  o = opzet();
  o.c.antwoord = () => json(Object.assign(bereik(T0 - 6 * UUR, T0 - 70000), { end: T0 - 70000 }));
  await sync(o);
  await o.vraag(T0 - UUR, T0);
  assert.equal(o.net.length, 1, 'gedekt door het antwoord van Balans');
  // Een tijdvak dat echt in het verleden eindigt (de gebruiker heeft de grafiek verschoven) dekt het heden niet.
  o = opzet();
  o.c.antwoord = v => json(v.sync ? bereik(T0 - 6 * UUR, T0 - 2 * UUR) : bereik(v.start, v.end));
  await sync(o);
  await o.vraag(T0 - UUR, T0);
  assert.equal(o.net.length, 2);

  // 17. Via beApiFetch: een 429 op de historie zet de pauze van de andere API's niet (dat deed 7.7 wel, waardoor
  // de plugin daarna ook de prijzen en de voorspelling zelf met 429 beantwoordde); een 429 op een andere API wel.
  o = opzet();
  o.c.antwoord = () => json({}, 429, { 'Retry-After': '30' });
  let viaApi = await o.c.beApiFetch(PAD + '?installation=test&start=' + (T0 - UUR) + '&end=' + T0, {});
  assert.equal(viaApi.status, 429);
  assert.equal(o.opslag.has('be_api_retry_until'), false);
  assert.equal(o.opslag.has('be_hist_wacht_tot_v1'), true);
  const anders = 'https://dashboard.balansenergie.nl/customer/test/forecast_api/';
  o.c.beNativeFetch = () => Promise.resolve(json({ ok: 1 }));
  viaApi = await o.c.beApiFetch(anders, {});
  assert.equal(viaApi.status, 200, 'de voorspelling blijft bereikbaar');
  o.c.beNativeFetch = () => Promise.resolve(json({}, 429, { 'Retry-After': '30' }));
  await o.verder(61000);
  viaApi = await o.c.beApiFetch(anders, {});
  assert.equal(viaApi.status, 429);
  assert.equal(o.opslag.has('be_api_retry_until'), true);
  // Een URL-object, zoals Balans' pagina meegeeft, komt ook bij de historie uit.
  o = opzet();
  viaApi = await o.c.beApiFetch(new URL(PAD + '?installation=test&sync=1'), {});
  assert.equal(o.net.length, 1); assert.equal(o.net[0].sync, true);

  // 18. Het geheugen staat ook in IndexedDB. Een volgende pagina begint daarmee: op Actueel is dan genoeg wat
  // Balans zelf ophaalt (de laatste zes uur), zonder eigen aanvraag.
  const idb = new Map(), deelKlok = { nu: T0 }, deelOpslag = new Map();
  let p1 = opzet({ actueel: true, idb, klok: deelKlok, opslag: deelOpslag });
  await p1.vraag(T0 - 12 * UUR, T0);
  assert.equal(p1.net.length, 1); assert.equal(idb.size, 0, 'nog niet bewaard');
  await p1.verder(3000);
  assert.equal(idb.size, 1, 'kort na het eerste antwoord bewaard');
  assert.equal(idb.get('test').rijen.length, 25 * 60 + 1);
  // De volgende pagina, een minuut later.
  await p1.verder(57000);
  let p2 = opzet({ actueel: true, idb, klok: deelKlok, opslag: deelOpslag });
  p2.c.antwoord = v => json(v.sync ? bereik(deelKlok.nu - 6 * UUR, deelKlok.nu) : bereik(v.start, v.end));
  await sync(p2);
  a = await lees(await p2.vraag(T0 - 12 * UUR, deelKlok.nu));
  assert.equal(p2.net.length, 1, 'alleen de aanvraag van Balans');
  assert.equal(a.body.rows.length, 12 * 60 + 2); assert.equal(a.body.rows[0].t, T0 - 12 * UUR); assert.equal(a.body.rows.at(-1).t, T0 + MIN);
  assert.equal(a.body.beHistorie, 'geheugen');
  // Bij het verlaten van de pagina wordt meteen bewaard, niet pas na vijf minuten.
  await p2.verder(10000);
  const bewaardOp = idb.get('test').op;
  p2.c.document.hidden = true; p2.luisteraars.visibilitychange(); await p2.rust();
  assert(idb.get('test').op > bewaardOp, 'opnieuw bewaard bij verbergen');
  // dekking() noemt het laatst gedekte stuk zonder iets op te vragen; precies dat stuk komt daarna uit het
  // geheugen, ook als het eind al minuten oud is (voor de snelle eerste uitkomst van de tegels).
  await p2.verder(10 * MIN);
  let p2b = opzet({ actueel: true, idb, klok: deelKlok, opslag: deelOpslag, netGeladen: true });
  const stuk = await p2b.c.H.dekking('test');
  assert.equal(stuk.van, idb.get('test').dekking[0].van); assert.equal(stuk.tot, idb.get('test').dekking.at(-1).tot);
  assert(deelKlok.nu - stuk.tot > 9 * MIN, 'het eind is ruim negen minuten oud');
  a = await lees(await p2b.vraag(stuk.tot - 24 * UUR, stuk.tot));
  assert.equal(p2b.net.length, 0, 'niets opgevraagd, ook niet vlak na het laden');
  assert.equal(a.status, 200); assert.equal(a.body.beHistorie, 'geheugen');
  assert.equal(a.body.rows.at(-1).t, Math.floor(stuk.tot / MIN) * MIN); assert.equal(a.body.rows[0].t, Math.ceil((stuk.tot - 24 * UUR) / MIN) * MIN);
  // Zonder bewaarde metingen is er geen stuk.
  assert.equal(await opzet().c.H.dekking('test'), null);
  // Acht uur later: Balans dekt de laatste zes uur, het bewaarde houdt eerder op. De eigen aanvraag vult alleen
  // het gat, vanaf vijf minuten voor het eind van het bewaarde.
  deelKlok.nu = T0 + 8 * UUR;
  const eindBewaard = idb.get('test').dekking.at(-1).tot;
  let p3 = opzet({ actueel: true, idb, klok: deelKlok, opslag: new Map() });
  p3.c.antwoord = v => json(v.sync ? bereik(deelKlok.nu - 6 * UUR, deelKlok.nu) : bereik(v.start, v.end));
  await sync(p3);
  a = await lees(await p3.vraag(T0 - 4 * UUR, deelKlok.nu));
  assert.equal(p3.net.length, 2); assert.equal(p3.net[1].start, eindBewaard - 5 * MIN);
  assert.equal(a.body.rows.length, 12 * 60 + 1, 'twaalf uur aaneengesloten');
  await p3.vraag(T0 - 16 * UUR, deelKlok.nu);
  assert.equal(p3.net.length, 2, 'ook het oudere deel komt uit het bewaarde');
  // Wat ouder is dan het venster telt niet meer mee: dan weer het hele venster.
  deelKlok.nu = T0 + 60 * UUR;
  let p4 = opzet({ actueel: true, idb, klok: deelKlok, opslag: new Map() });
  a = await lees(await p4.vraag(deelKlok.nu - UUR, deelKlok.nu));
  assert.equal(p4.net.length, 1); assert.equal(p4.net[0].start, deelKlok.nu - 25 * UUR);
  // Onleesbare of vreemde inhoud wordt genegeerd.
  const vreemd = new Map([['test', { rijen: 'nee', dekking: [{ van: 'x' }] }]]);
  let p5 = opzet({ idb: vreemd });
  a = await lees(await p5.vraag(T0 - UUR, T0));
  assert.equal(a.status, 200); assert.equal(p5.net.length, 1);

  // 19. Net na het laden gaat op Actueel Balans' eigen grafiek voor: de eigen aanvraag wacht op het eerste antwoord
  // van de pagina.
  o = opzet({ actueel: true, netGeladen: true });
  later = o.vraag(T0 - 12 * UUR, T0); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(5000);
  assert.equal(klaar, false); assert.equal(o.net.length, 0, 'nog niets gevraagd');
  o.c.antwoord = v => json(v.sync ? bereik(o.klok.nu - 6 * UUR, o.klok.nu) : bereik(v.start, v.end));
  await sync(o);
  await o.verder(1100);
  assert.equal(klaar, true); assert.equal(o.net.length, 2); assert.equal(o.net[0].sync, true); assert.equal(o.net[1].sync, false);
  // Komt dat antwoord niet (Balans krijgt zelf 429), dan gaat de eigen aanvraag twintig seconden na het laden.
  o = opzet({ actueel: true, netGeladen: true });
  later = o.vraag(T0 - 12 * UUR, T0); klaar = false;
  later.then(() => { klaar = true; });
  await o.verder(19000);
  assert.equal(klaar, false); assert.equal(o.net.length, 0);
  await o.verder(1200);
  assert.equal(klaar, true); assert.equal(o.net.length, 1);
  // Buiten Actueel is er geen grafiek van Balans om op te wachten.
  o = opzet({ netGeladen: true });
  await o.vraag(T0 - UUR, T0);
  assert.equal(o.net.length, 1);

  // 20. De status voor de console noemt aantallen, geen metingen.
  o = opzet();
  await o.vraag(T0 - UUR, T0);
  const st = o.c.H.status();
  assert.equal(st.aanvragenLaatsteMinuut, 1); assert.equal(st.installaties[0].rijen, 61);
  assert.equal(JSON.stringify(st).includes('"po"'), false);

  afgelopen = true;
  console.log('historie-bron ok');
})().catch(e => { console.error(e); process.exit(1); });
