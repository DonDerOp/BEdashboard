// 7.5: SOC-prognose uit de energiebalans van forecast_api (PV − verbruik + import − export).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../src/coulomb-beta.js','utf8');
const a=source.indexOf('(function(root){\n  \'use strict\';\n  const clamp='),b=source.indexOf('})(window);',a);
const box={window:{}};vm.createContext(box);vm.runInContext(source.slice(a,b+11),box);
const api=box.window.BESOCExtras,T=Date.parse('2026-12-04T12:00:00Z'),Q=900000;
const cfg={capacity:50,chargeEfficiency:1,dischargeEfficiency:1};
const slots=(extra,n=4)=>Array.from({length:n},(_,k)=>({t:T+k*Q,dt:Q,pv:0,load:.5,...extra}));
// Afgerond op 1e-9: de omrekening kWh ↔ % geeft binaire afrondingsruis.
const run=(s,soc=50,t=T,now=t,c=cfg,power=Infinity)=>Array.from(api.project(s,{soc,t},c,power,now),v=>v===null?null:Math.round(v*1e9)/1e9);

assert.deepEqual(run(slots({imp:3,exp:0})),[50,55,60,65],'geplande import laadt de accu: 3 − 0,5 kWh = +5% per kwartier');
assert.deepEqual(run(slots({imp:0,exp:2})),[50,45,40,35],'geplande export ontlaadt de accu');
assert.deepEqual(run(slots({pv:1})),[50,51,52,53],'zonder netvelden blijft de oude PV/verbruik-raming gelden');
assert.deepEqual(run(slots({pv:1,imp:3})),[50,51,52,53],'alleen import zonder export is geen volledige balans en telt niet mee');
assert.deepEqual(run(slots({pv:1,imp:3,exp:null})),[50,51,52,53],'null is geen nul');
assert.deepEqual(run(slots({imp:.5,exp:0})),[50,50,50,50],'import gelijk aan verbruik laat de accu ongemoeid');
assert.deepEqual(run(slots({imp:3,exp:0}),95),[95,100,100,100],'vol blijft vol, zonder reserve boven 100%');
assert.deepEqual(run(slots({imp:0,exp:2}),8),[8,5,5,5],'leeg blijft op de ondergrens van 5%');
assert.deepEqual(run(slots({imp:3,exp:0}),50,T+Q/2),[null,52.5,57.5,62.5],'een telpunt halverwege een kwartier telt alleen de rest van dat kwartier');
assert.deepEqual(run(slots({imp:3,exp:0}),50,T,T+120001),[null,null,null,null],'een verouderd telpunt geeft geen prognose');
assert.deepEqual(run(slots({imp:3,exp:0}),50,T+3*Q),[null,null,null,50],'laatste kwartier: alleen het startpunt');
assert.deepEqual(run(slots({imp:3,exp:0},1)),[50],'één kwartier');
assert.deepEqual(run([]),[],'geen kwartieren');

const gap=slots({imp:3,exp:0});gap[2].t+=Q;gap[3].t+=Q;
assert.deepEqual(run(gap),[50,55,null,null],'een gat in de tijdas blijft een gat');
const missing=slots({imp:3,exp:0});missing[2].load=undefined;
assert.deepEqual(run(missing),[50,55,null,null],'een kwartier zonder verbruik stopt de prognose');

// Vermogensgrens en rendement gelden ook voor de netstroom.
assert.deepEqual(run(slots({imp:3,exp:0}),50,T,T,cfg,4),[50,52,54,56],'4 kW is hooguit 1 kWh per kwartier');
assert.deepEqual(run(slots({imp:3,exp:0}),50,T,T,{capacity:50,chargeEfficiency:.9,dischargeEfficiency:.9}),[50,54.5,59,63.5],'laadrendement uit de instellingen');

// Verwacht laden/ontladen via het net, afgeleid uit de voorspelling (geen bevestigde inkoop).
const expect=(s,now=T,confirmed=[])=>Array.from(api.expectedGrid(s,now,confirmed),p=>[(p.start-T)/Q,p.direction,Math.round(p.kwh*1e6)/1e6,Math.round(p.quantityW)]);
assert.deepEqual(expect(slots({imp:3,exp:0},2)),[[0,'import',3,12000],[1,'import',3,12000]],'import ruim boven het huisverbruik is laden uit het net; vermogen = hele netstroom');
assert.deepEqual(expect(slots({imp:.5,exp:0},1)),[],'import gelijk aan het verbruik is geen laden');
assert.deepEqual(expect(slots({imp:.74,exp:0},1)),[],'net onder 1 kW boven het verbruik telt niet');
assert.deepEqual(expect(slots({imp:.75,exp:0},1)),[[0,'import',.75,3000]],'precies 1 kW boven het verbruik telt wel');
assert.deepEqual(expect(slots({imp:0,exp:2},1)),[[0,'export',2,8000]],'export zonder PV-overschot is ontladen naar het net');
assert.deepEqual(expect(slots({pv:3,imp:0,exp:2.5},1)),[],'export van het eigen PV-overschot is geen ontladen');
assert.deepEqual(expect(slots({pv:3,imp:0,exp:3.5},1)),[[0,'export',3.5,14000]],'export boven het PV-overschot is ontladen');
assert.deepEqual(expect(slots({imp:3,exp:0}),T+Q),[[1,'import',3,12000],[2,'import',3,12000],[3,'import',3,12000]],'een afgelopen kwartier vervalt');
assert.deepEqual(expect(slots({imp:3,exp:0},2),T+Q-1),[[0,'import',3,12000],[1,'import',3,12000]],'het lopende kwartier telt nog mee');
assert.deepEqual(expect(slots({imp:3,exp:0},2),T,[{direction:'import',start:T}]),[[1,'import',3,12000]],'een bevestigd plan wordt niet ook als verwachting getoond');
assert.deepEqual(expect(slots({imp:3,exp:0},1),T,[{direction:'export',start:T}]),[[0,'import',3,12000]],'een plan in de andere richting sluit niets uit');
assert.deepEqual(expect(slots({imp:3},1)),[],'zonder export is de balans onvolledig');
assert.deepEqual(expect(slots({imp:3,exp:0,pv:null},1)),[],'null is geen nul');
assert.deepEqual(expect([]),[],'geen kwartieren');
assert.deepEqual(expect([{t:T,dt:2*Q,pv:0,load:.5,imp:.9,exp:0}]),[],'een half uur: drempel 0,5 kWh');
assert.deepEqual(expect([{t:T,dt:2*Q,pv:0,load:.5,imp:1,exp:0}]),[[0,'import',1,2000]],'een half uur: vermogen over de hele duur');

// De userscript bevat dezelfde module en vult import/export in de kwartieren.
const full=fs.readFileSync(__dirname+'/../Balansenergie-All-in.user.js','utf8');
assert(full.includes(source),'userscript en src/coulomb-beta.js lopen gelijk');
assert.match(full,/imp:i\.import_kwh\?\.\[k\],exp:i\.export_kwh\?\.\[k\]/);
assert.match(full,/current-prices\/api\/\?start='\+start\+'&installation='\+encodeURIComponent\(id\)/);
assert(!/QNB4|installation=[A-Za-z0-9]{8}['"&]/.test(full),'geen vast klant-ID in de bron');
console.log('forecast-energy-balance ok');
