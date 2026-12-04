// 7.5: extension/chrome/ is de bron (Chrome en Edge); extension/firefox/ is daarvan afgeleid.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../',ext=root+'extension/chrome/',fxDir=root+'extension/firefox/';
const manifest=JSON.parse(fs.readFileSync(ext+'manifest.json','utf8'));
const full=fs.readFileSync(root+'Balansenergie-All-in.user.js','utf8');

assert.equal(manifest.manifest_version,3);
assert.equal(manifest.version,full.match(/^\/\/ @version\s+(\S+)$/m)[1],'manifest en userscript hebben dezelfde versie');
assert.equal(manifest.name,'Balansenergie All-in');

// Chrome/Edge: alleen de service worker. background.scripts geeft daar de fout
// "'background.scripts' requires manifest version of 2 or lower".
assert.deepEqual(manifest.background,{service_worker:'epex-background.js'});
assert.equal(manifest.browser_specific_settings,undefined);
assert.equal(manifest.content_scripts[0].world,'MAIN');
const worker=fs.readFileSync(ext+'epex-background.js','utf8');
assert.match(worker,/if\(typeof importScripts==='function'\)importScripts\('afrr-background\.js'\);/,'importScripts bestaat niet in een Firefox-achtergrondpagina');
assert.equal(worker.match(/importScripts\(/g).length,1);

// Firefox: zelfde bestanden, eigen manifest. Geen service worker, wel beide achtergrondscripts.
const {firefoxManifest}=require('../scripts/firefox-manifest.cjs'),fx=firefoxManifest(manifest);
assert.deepEqual(fx.background,{scripts:['epex-background.js','afrr-background.js']});
const gecko=fx.browser_specific_settings.gecko;
assert.match(gecko.id,/^[\w.-]+@[\w.-]+$/);
assert(Number(gecko.strict_min_version.split('.')[0])>=128,'world: MAIN in content_scripts vraagt Firefox 128');
assert.deepEqual(gecko.data_collection_permissions,{required:['none']});
for(const key of Object.keys(manifest))if(key!=='background')assert.deepEqual(fx[key],manifest[key],key+' gelijk in beide manifesten');
assert.equal(manifest.browser_specific_settings,undefined,'de afleiding wijzigt het Chrome-manifest niet');

// De Firefox-map bevat precies dezelfde bestanden, met alleen het afgeleide manifest anders.
assert.deepEqual(fs.readdirSync(fxDir).sort(),fs.readdirSync(ext).sort());
for(const file of fs.readdirSync(ext)){
  if(file==='manifest.json')assert.deepEqual(JSON.parse(fs.readFileSync(fxDir+file,'utf8')),fx,'extension/firefox/manifest.json is de afleiding');
  else assert.equal(fs.readFileSync(fxDir+file,'utf8'),fs.readFileSync(ext+file,'utf8'),file+' gelijk in chrome/ en firefox/');
}

// Elk genoemd bestand bestaat en is geldige JavaScript; er ligt niets ongebruikts in de map.
const listed=new Set(['manifest.json',...fx.background.scripts,
  ...manifest.content_scripts.flatMap(c=>c.js),...manifest.web_accessible_resources.flatMap(r=>r.resources)]);
assert.deepEqual(fs.readdirSync(ext).sort(),[...listed].sort());
for(const file of listed)if(file.endsWith('.js'))new vm.Script(fs.readFileSync(ext+file,'utf8'),{filename:file});

// Gedeelde bestanden lopen gelijk met src/ en de userscript.
for(const file of ['afrr-market.js','tenergy.js','afrr-background.js','afrr-extension.js','epex-background.js'])
  assert.equal(fs.readFileSync(ext+file,'utf8'),fs.readFileSync(root+'src/'+file,'utf8'),file+' gelijk aan src/');
const content=fs.readFileSync(ext+'content.js','utf8');
assert(content.includes(fs.readFileSync(root+'src/coulomb-beta.js','utf8')),'content.js bevat dezelfde Coulomb- en forecastcode als de userscript');
assert(!content.includes('==UserScript=='),'content.js heeft geen userscript-kop');
console.log('extension-manifest ok');
