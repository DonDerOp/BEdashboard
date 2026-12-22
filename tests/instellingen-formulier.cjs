// 7.8: het formulier "Voorschotten en contract" in Financieel. De browser mag het opslaan nooit tegenhouden: in 6.7 t/m
// 6.8.x weigerden de dagbedragen met vijf decimalen hun eigen standaardwaarde (stap 0,0001), en tot en met 7.7 hadden
// de maandbedragen en betalingen nog stap 0,01. Een ongeldig veld in een dichtgeklapt deel gaf dan geen melding en er
// werd niets bewaard. Getest tegen het userscript en de twee extensies.
// 7.9, onderaan: het venster "Tarieven en verliezen", voor de correctie thuisbatterij en de accu voor het beste plan.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
for (const pad of ['Balansenergie-All-in.user.js', 'extension/chrome/content.js', 'extension/firefox/content.js']) {
  const bron = fs.readFileSync(__dirname + '/../' + pad, 'utf8');
  const begin = bron.indexOf('var html=\'<form id="settings-form"'), eind = bron.indexOf("$('settings-body').innerHTML=html;", begin);
  assert(begin > 0 && eind > begin, pad + ': formulier niet gevonden');
  const formulier = bron.slice(begin, eind);
  assert(formulier.startsWith('var html=\'<form id="settings-form" novalidate>'), pad + ': novalidate ontbreekt');
  // Elk getalveld: stap "any", behalve het percentage (hele procenten). Geen veld met een decimale stap.
  const velden = formulier.match(/<input[^>]*type="number"[^>]*>/g) || [];
  assert(velden.length >= 7, pad + ': te weinig getalvelden gevonden (' + velden.length + ')');
  velden.forEach((v) => assert(/step="any"/.test(v) || /id="cfg-eligible"[^>]*step="1"/.test(v), pad + ': veld met een vaste stap: ' + v.slice(0, 80)));
  ['cfg-advance', 'cfg-supplier', 'cfg-network'].forEach((id) => assert(new RegExp('id="' + id + '" type="number" min="0" step="any"').test(formulier), pad + ': ' + id));
  // De rijen die later worden toegevoegd (wijziging maandbedrag, werkelijke betaling).
  assert(!/\.step='\.?0?\.0*1'/.test(bron), pad + ': een toegevoegd bedragveld heeft nog een vaste stap');
  assert(bron.includes("bedrag.type='number';bedrag.min='0';bedrag.step='any';") && bron.includes("amount.type='number';amount.min='0';amount.step='any';"), pad);

  // Het opslaan zelf: een leeg of onleesbaar getalveld (waarde '') telt niet stil als nul, en de melding zegt dat er
  // niets is opgeslagen.
  const a = bron.indexOf("$('settings-form').onsubmit=function(e){"), b = bron.indexOf('\n    function exportCSV()', a);
  assert(a > 0 && b > a, pad + ': opslaan niet gevonden');
  const code = bron.slice(a, b).replace(/\}\s*$/, '');
  function probeer(waarden, tarieven) {
    const els = {}, gedaan = { save: 0, opslag: {} };
    const $ = (id) => els[id] || (els[id] = { value: id in waarden ? waarden[id] : '1', style: {}, textContent: '', checked: false, querySelectorAll: () => [] });
    const c = { $, iso: (d) => d.toISOString().slice(0, 10), beOvFinite: (v) => typeof v === 'number' && Number.isFinite(v),
      beOvISO: tarieven ? (d) => d.toISOString().slice(0, 10) : () => { throw Error('te ver'); }, beOvDate: tarieven ? (k) => new Date(k + 'T12:00:00Z') : () => { throw Error('te ver'); },
      // Alles wat het opslaan na de controles aanraakt, nagebootst.
      beVoorschotValideer: () => [], KLANT: 'demo', beOvSettings: { payments: {}, rates: {}, credit: {}, networkRates: {} }, cfg: {}, LS: { startdatum: 'start', voorschot: 'voorschot' },
      localStorage: { setItem: (k, v) => { gedaan.opslag[k] = v; } }, save: () => { gedaan.save++; }, Option: function () {}, contractOptions: () => '', beOvContract: () => ({ index: 0 }),
      updateFilters() {}, cache: { clear() {} }, load() {}, Date,
      shadow: { querySelectorAll: () => (tarieven || []).map((t) => ({ value: t.value, validity: { badInput: !!t.slecht }, dataset: { [t.soort]: t.jaar }, hasAttribute: (n) => n === 'data-' + t.soort })) } };
    ['year', 'contract'].forEach((id) => { els[id] = { value: '2026', innerHTML: '', add() {}, style: {}, querySelectorAll: () => [] }; });
    vm.createContext(c);
    vm.runInContext(code, c);
    els['settings-form'].onsubmit({ preventDefault() {} });
    return Object.assign(els['save-status'], { gedaan, instellingen: c.beOvSettings, cfg: c.cfg });
  }
  for (const leeg of ['cfg-advance', 'cfg-eligible', 'cfg-supplier', 'cfg-network']) {
    const st = probeer({ [leeg]: ' ', 'cfg-start': '2025-11-04' });
    assert.equal(st.textContent, 'Niet opgeslagen: Vul het voorschot, het percentage en de twee dagbedragen in als getal.', pad + ': ' + leeg);
    assert.equal(st.style.color, '#dc3545');
  }
  // Een geslaagde opslag: waarden met vijf decimalen worden bewaard zoals ingevuld.
  const goed = { 'cfg-advance': '55.5', 'cfg-eligible': '100', 'cfg-supplier': '0.21839', 'cfg-network': '1.30365', 'cfg-start': '2025-11-04', 'cfg-salderen': 'aan', 'cfg-payment-mode': 'schema', 'cfg-tax-allocation': 'tijd' };
  const jaren = [{ soort: 'rate', jaar: '2026', value: '0.09161' }, { soort: 'credit', jaar: '2026', value: '519.8' }, { soort: 'network', jaar: '2027', value: '' }];
  let ok = probeer(goed, jaren);
  assert.equal(ok.textContent, 'Opgeslagen.', pad + ': ' + ok.textContent); assert.equal(ok.style.color, ''); assert.equal(ok.gedaan.save, 1);
  assert.equal(ok.instellingen.supplier, 0.21839); assert.equal(ok.instellingen.network, 1.30365); assert.equal(ok.instellingen.rates['2026'], 0.09161);
  assert.equal(ok.instellingen.networkRates['2027'], null, 'een leeg jaarveld valt terug op de standaard'); assert.equal(ok.cfg.voorschot, 55.5); assert.equal(ok.gedaan.opslag.voorschot, '55.5');
  // Jaartarieven: onleesbare invoer wist het jaar niet stil, een negatief tarief en een EB boven € 10 worden gemeld; er
  // wordt dan niets bewaard.
  for (const [tarief, melding] of [[{ soort: 'rate', jaar: '2026', value: '', slecht: true }, 'Niet opgeslagen: Een jaartarief voor 2026 is geen geldig getal.'],
    [{ soort: 'credit', jaar: '2027', value: '-1' }, 'Niet opgeslagen: Een jaartarief moet nul of positief zijn.'],
    [{ soort: 'rate', jaar: '2027', value: '88.02' }, 'Niet opgeslagen: De energiebelasting voor 2027 is hoger dan € 10 per kWh; controleer de invoer.']]) {
    ok = probeer(goed, [tarief]);
    assert.equal(ok.textContent, melding, pad); assert.equal(ok.gedaan.save, 0, pad + ': niets bewaard na een fout'); assert.deepEqual(ok.gedaan.opslag, {});
  }
  assert.equal(probeer(goed, [{ soort: 'credit', jaar: '2027', value: '519.58' }, { soort: 'network', jaar: '2026', value: '88.02' }]).textContent, 'Opgeslagen.', pad + ': de grens van € 10 geldt alleen voor de energiebelasting');
  // Getallen met vijf decimalen komen langs de eerste controle; een ongeldige datum wordt daarna gemeld.
  assert.equal(probeer({ 'cfg-advance': '42.98', 'cfg-eligible': '100', 'cfg-supplier': '0.21839', 'cfg-network': '1.30365', 'cfg-start': 'gisteren' }).textContent,
    'Niet opgeslagen: Vul een geldige contractstart op of vóór vandaag in.', pad);
}
// De oudere kopieën in src/ (niet uitgeleverd) hebben de stap van vier decimalen ook niet meer: die zette een eerdere
// analyse op het verkeerde been.
for (const pad of ['src/dashboard.js', 'src/financial-beta.js']) assert(!fs.readFileSync(__dirname + '/../' + pad, 'utf8').includes('step="0.0001"'), pad);

// 7.9: het venster "Tarieven en verliezen" (zaDialoog) van begin tot eind, voor de correctie thuisbatterij en de accu voor
// het beste plan: wat bewaard is staat in de velden, en Opslaan bewaart wat er in de velden staat. Met de echte functies
// voor het venster (beOvDialoogHtml), het lezen (beOvDialoogLees) en het inlezen uit de opslag (beOvCompareLees). De
// pagina is nagebootst: de elementen komen uit de HTML die het venster zelf maakt, dus een veld dat het venster niet
// tekent of niet uitleest, valt hier op. De rekenregels zelf staan in financial-zonder-accu.cjs.
function stuk(bron, van, tot, pad) {
  const a = bron.indexOf(van), b = bron.indexOf(tot, a);
  assert(a > 0 && b > a, pad + ': niet gevonden: ' + van.trim());
  return bron.slice(a, b);
}
// De elementen van het venster uit zijn HTML: invoervelden, vinkjes, keuzelijsten, knoppen en de plekken voor meldingen.
function elementen(html) {
  const lijst = [];
  for (const m of html.matchAll(/<(input|select|small|p|form|button)\b([^>]*)>/g)) {
    const el = { tag: m[1], attrs: {}, dataset: {}, style: {}, textContent: '', disabled: false, gefocust: 0,
      setAttribute(n, v) { this.attrs[n] = String(v); }, removeAttribute(n) { delete this.attrs[n]; }, addEventListener() {}, focus() { this.gefocust++; } };
    for (const a of m[2].matchAll(/([a-z-]+)(?:="([^"]*)")?/g)) {
      el.attrs[a[1]] = a[2] === undefined ? '' : a[2];
      if (a[1].startsWith('data-')) el.dataset[a[1].slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = a[2] || '';
    }
    el.id = el.attrs.id || ''; el.type = el.attrs.type || ''; el.value = el.attrs.value || ''; el.checked = 'checked' in el.attrs;
    if (m[1] === 'select') {
      const gekozen = html.slice(m.index, html.indexOf('</select>', m.index)).match(/<option value="([^"]*)" selected>/);
      el.value = gekozen ? gekozen[1] : '';
    }
    lijst.push(el);
  }
  return lijst;
}
// Eén pagina met het venster. bewaard = wat er in de opslag van de browser staat (of niets).
function venster(bron, pad, bewaard) {
  const gedaan = { save: 0 };
  const dlg = { open: false, els: [], showModal() { this.open = true; }, close() { this.open = false; },
    set innerHTML(html) { this.els = elementen(html); },
    querySelectorAll(selector) {
      if (selector === '[data-fout]') return this.els.filter((e) => 'fout' in e.dataset);
      if (selector === 'input[type=text]') return this.els.filter((e) => e.tag === 'input' && e.type === 'text');
      if (selector === '[data-za-feed]') return this.els.filter((e) => 'zaFeed' in e.dataset);
      if (selector === '[data-za-cost]') return this.els.filter((e) => 'zaCost' in e.dataset);
      if (selector === '[aria-invalid="true"]') return this.els.filter((e) => e.attrs['aria-invalid'] === 'true');
      throw Error(pad + ': de test kent deze selector niet: ' + selector);
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; } };
  const $ = (id) => {
    if (id === 'za-dialoog') return dlg;
    const el = dlg.els.find((e) => e.id === id);
    assert(el, pad + ': het venster heeft geen element ' + id);
    return el;
  };
  const c = { $, BTW: 1.21, LEV_DAG: 0.21839, TRA_DAG: 1.30365, EB_JAAR: { '2025': 0.10154, '2026': 0.09161, '2027': 0.08802 }, VER_JAAR: { '2026': 519.80 }, NET_JAAR: { '2026': 1.30365 },
    localStorage: { getItem: (k) => (k === 'be_overzicht_settings_v1' && bewaard ? JSON.stringify(bewaard) : null) },
    cfg: { start: new Date('2025-11-04T00:00:00') }, iso: (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
    // Buiten deze test: de regels onder de velden en het rekenvoorbeeld, het bewaren zelf en het opnieuw tekenen.
    beOvDialoogTekst: () => ({ tarief: '', wijze: '', controle: '', voorbeeld: '' }), beOvVergelijk: () => null, zaLaatste: null, latest: null, zaTekst: '',
    save: () => { gedaan.save++; return true; }, render() {}, setTimeout: () => 0, clearTimeout() {} };
  vm.createContext(c);
  vm.runInContext(stuk(bron, '  var beOvDefault = {', '  function beOvNormalize(', pad) + stuk(bron, '  function beOvCmpJaar(', '  function beOvVastAcm(', pad) +
    stuk(bron, '  function beOvGetal(', '  function beOvDagTekst(', pad) + stuk(bron, '  function beOvInvoerGetal(', '  function beOvDialoogTekst(', pad) +
    stuk(bron, '    function zaDialoog(){', '    function settingsUI() {', pad) + ';this.zaDialoog=zaDialoog;this.instellingen=function(){return beOvSettings;};', c);
  return { dlg, gedaan, veld: $, open: () => c.zaDialoog(), opslaan: () => $('za-form').onsubmit({ preventDefault() {} }), compare: () => c.instellingen().compare };
}
for (const pad of ['Balansenergie-All-in.user.js', 'extension/chrome/content.js', 'extension/firefox/content.js']) {
  const bron = fs.readFileSync(__dirname + '/../' + pad, 'utf8');
  const toont = (v, corr, factor, kwh, kw, min, m) => {
    assert.equal(v.veld('za-corr').type, 'checkbox', pad); assert.equal(v.veld('za-corr').checked, corr, pad + ': vinkje correctie ' + m);
    assert.deepEqual(['za-corrfactor', 'za-accukwh', 'za-accukw', 'za-accumin'].map((id) => v.veld(id).value), [factor, kwh, kw, min], pad + ': velden ' + m);
  };
  // Nooit geopend (geen bewaarde instellingen): correctie aan, factor 1,1, capaciteit en vermogen leeg, laagste lading 5%.
  // Opslaan zonder iets te wijzigen bewaart precies dat; lege capaciteit en leeg vermogen worden niet bewaard.
  let v = venster(bron, pad, null);
  v.open(); assert.equal(v.dlg.open, true, pad); toont(v, true, '1,1', '', '', '5', 'standaard');
  assert.equal(v.veld('za-tarief').disabled, true, pad + ': met de ACM-mediaan staat het eigen tarief uit');
  v.opslaan(); assert.equal(v.gedaan.save, 1, pad); assert.equal(v.dlg.open, false, pad + ': het venster sluit na Opslaan');
  assert.equal(v.compare().ebCorrectie, true, pad); assert.equal(v.compare().corrFactor, 1.1, pad); assert.equal(v.compare().accuMin, 5, pad);
  assert.equal('accuKwh' in v.compare(), false, pad); assert.equal('accuKw' in v.compare(), false, pad);
  // Het vinkje uit: de correctie is uit, en staat bij opnieuw openen nog uit.
  v.open(); v.veld('za-corr').checked = false; v.opslaan();
  assert.equal(v.gedaan.save, 2, pad); assert.equal(v.compare().ebCorrectie, false, pad + ': vinkje uit wordt bewaard');
  v.open(); toont(v, false, '1,1', '', '', '5', 'na uitzetten');
  // En weer aan, met een eigen factor, capaciteit, vermogen en laagste lading (komma of punt).
  v.veld('za-corr').checked = true; v.veld('za-corrfactor').value = '1,25'; v.veld('za-accukwh').value = '48,2'; v.veld('za-accukw').value = '12.5'; v.veld('za-accumin').value = '10';
  v.opslaan(); assert.equal(v.gedaan.save, 3, pad);
  assert.equal(v.compare().ebCorrectie, true, pad); assert.equal(v.compare().corrFactor, 1.25, pad); assert.equal(v.compare().accuKwh, 48.2, pad); assert.equal(v.compare().accuKw, 12.5, pad); assert.equal(v.compare().accuMin, 10, pad);
  v.open(); toont(v, true, '1,25', '48,2', '12,5', '10', 'na invullen');
  // Capaciteit en vermogen weer leeg: de bewaarde waarden verdwijnen (het beste plan kiest dan zelf). Laagste lading 0 mag.
  v.veld('za-accukwh').value = ''; v.veld('za-accukw').value = ' '; v.veld('za-accumin').value = '0';
  v.opslaan(); assert.equal(v.gedaan.save, 4, pad);
  assert.equal('accuKwh' in v.compare(), false, pad + ': leeggemaakte capaciteit'); assert.equal('accuKw' in v.compare(), false, pad + ': leeggemaakt vermogen'); assert.equal(v.compare().accuMin, 0, pad); assert.equal(v.compare().corrFactor, 1.25, pad);

  // Bewaard door 7.9 met de correctie uit: zo staat het venster er na herladen, en Opslaan zonder wijziging houdt alles.
  v = venster(bron, pad, { schema: 2, compare: { versie: 2, vastBron: 'acm2', ebCorrectie: false, corrFactor: 1.5, accuKwh: 13.5, accuKw: 5, accuMin: 20 } });
  v.open(); toont(v, false, '1,5', '13,5', '5', '20', 'bewaard door 7.9');
  v.opslaan(); assert.equal(v.gedaan.save, 1, pad);
  assert.equal(v.compare().ebCorrectie, false, pad); assert.equal(v.compare().corrFactor, 1.5, pad); assert.equal(v.compare().accuKwh, 13.5, pad); assert.equal(v.compare().accuKw, 5, pad); assert.equal(v.compare().accuMin, 20, pad); assert.equal(v.compare().vastBron, 'acm2', pad);
  // Bewaard door 7.6 t/m 7.8 (zonder deze velden, met een eigen tarief): de standaard staat in de nieuwe velden, het eigen
  // tarief en het rendement blijven.
  v = venster(bron, pad, { schema: 2, compare: { versie: 2, tarief: 0.29, tariefJaar: '2027', rte: 88 } });
  v.open(); toont(v, true, '1,1', '', '', '5', 'bewaard door 7.8'); assert.equal(v.veld('za-tarief').value, '0,29', pad); assert.equal(v.veld('za-tarief').disabled, false, pad + ': eigen tarief');
  v.opslaan(); assert.equal(v.gedaan.save, 1, pad);
  assert.equal(v.compare().ebCorrectie, true, pad); assert.equal(v.compare().corrFactor, 1.1, pad); assert.equal(v.compare().accuMin, 5, pad); assert.equal(v.compare().vastBron, 'eigen', pad); assert.equal(v.compare().tarief, 0.29, pad); assert.equal(v.compare().rte, 88, pad);

  // Buiten de grenzen, geen getal of (bij factor en laagste lading) leeg: niets bewaard, het venster blijft open, de
  // melding staat bij het veld en het veld krijgt de focus. Daarna, met een goede waarde, lukt het opslaan.
  v = venster(bron, pad, null); v.open();
  for (const [id, fout, melding, goed, naam, waarde] of [
    ['za-corrfactor', '0,99', 'Vul een factor tussen 1 en 2 in.', '1', 'corrFactor', 1],
    ['za-corrfactor', '2,01', 'Vul een factor tussen 1 en 2 in.', '2', 'corrFactor', 2],
    ['za-corrfactor', '', 'Vul een factor tussen 1 en 2 in.', '1.2', 'corrFactor', 1.2],
    ['za-accukwh', '0,49', 'Vul een capaciteit tussen 0,5 en 1000 kWh in, of laat het veld leeg.', '0,5', 'accuKwh', 0.5],
    ['za-accukwh', '1000,5', 'Vul een capaciteit tussen 0,5 en 1000 kWh in, of laat het veld leeg.', '1000', 'accuKwh', 1000],
    ['za-accukw', '0,09', 'Vul een vermogen tussen 0,1 en 100 kW in, of laat het veld leeg.', '0,1', 'accuKw', 0.1],
    ['za-accukw', 'veel', 'Vul een vermogen tussen 0,1 en 100 kW in, of laat het veld leeg.', '100', 'accuKw', 100],
    ['za-accumin', '50,1', 'Vul een percentage tussen 0 en 50 in.', '50', 'accuMin', 50],
    ['za-accumin', '', 'Vul een percentage tussen 0 en 50 in.', '12,5', 'accuMin', 12.5]]) {
    const voor = v.gedaan.save, bewaardVoor = v.compare(), geval = pad + ': ' + id + ' = "' + fout + '"';
    v.veld(id).value = fout; v.opslaan();
    assert.equal(v.gedaan.save, voor, geval + ': niets bewaard'); assert.equal(v.compare(), bewaardVoor, geval + ': de instellingen blijven zoals ze waren'); assert.equal(v.dlg.open, true, geval + ': het venster blijft open');
    assert.equal(v.dlg.querySelectorAll('[data-fout]').find((e) => e.dataset.fout === id).textContent, melding, geval);
    assert.equal(v.veld(id).attrs['aria-invalid'], 'true', geval + ': het veld is gemarkeerd'); assert.equal(v.veld(id).gefocust, 1, geval + ': het veld krijgt de focus');
    assert.equal(v.veld('za-voorbeeld').textContent, 'Controleer de gemarkeerde velden.', geval);
    v.veld(id).value = goed; v.opslaan();
    assert.equal(v.gedaan.save, voor + 1, geval + ': daarna met ' + goed + ' wel'); assert.equal(v.compare()[naam], waarde, geval + ': bewaard als ' + waarde);
    v.open(); assert.equal(v.veld(id).attrs['aria-invalid'], undefined, geval + ': geen markering meer');
  }
}
console.log('instellingen-formulier: ok');
