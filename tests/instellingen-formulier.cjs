// 7.8: het formulier "Voorschotten en contract" in Financieel. De browser mag het opslaan nooit tegenhouden: in 6.7 t/m
// 6.8.x weigerden de dagbedragen met vijf decimalen hun eigen standaardwaarde (stap 0,0001), en tot en met 7.7 hadden
// de maandbedragen en betalingen nog stap 0,01. Een ongeldig veld in een dichtgeklapt deel gaf dan geen melding en er
// werd niets bewaard. Getest tegen het userscript en de twee extensies.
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
console.log('instellingen-formulier: ok');
