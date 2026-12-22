// "Met of zonder accu" (Financieel) en de dagstand zonder accu (Actueel): hetzelfde huis met dezelfde panelen
// zonder accu, op een vast en op een dynamisch contract. Alleen synthetische getallen.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../Balansenergie-All-in.user.js','utf8');
function between(first,last,text=source){
 const start=text.indexOf(first),end=text.indexOf(last,start);
 assert(start>=0&&end>start,'Bronsectie bestaat: '+first);return text.slice(start,end);
}
// Nagebootste localStorage: Object.keys geeft de opgeslagen sleutels, zoals in een browser.
class Opslag{getItem(k){return Object.prototype.hasOwnProperty.call(this,k)?this[k]:null;}setItem(k,v){this[k]=String(v);}removeItem(k){delete this[k];}}
const opslag=new Opslag(),events=[];
['be_zonder_accu_v1','be_zonder_accu_v1:demo','be_zonder_accu_v2:demo','be_zonder_accu_v3:demo','be_zonder_accu_v4:demo','be_iets_anders'].forEach(k=>opslag.setItem(k,'{}'));
// Bewaard door een eerdere testversie: een kaal tarief 'rate', andere tarieven en geen versie.
opslag.setItem('be_overzicht_settings_v1',JSON.stringify({schema:2,salderen:false,eligible:80,compare:{meting:'net',rate:0.21,day:0.32,dynFee:0.02,dynDay:0.2,feed:{'2026':0.10},feedCost:{'2026':0.13}}}));
const EB=0.09161,EB27=0.08802,KAAL=0.19,EBB=EB*1.21;
const c={Date,Math,Set,Object,Number,JSON,Array,Intl,isFinite,BTW:1.21,localStorage:opslag,cfg:{start:new Date('2026-01-01T00:00:00')},
 LEV_DAG:0.21839,TRA_DAG:1.30365,EB_JAAR:{'2025':0.10154,'2026':EB,'2027':EB27},VER_JAAR:{'2026':519.80},NET_JAAR:{'2026':1.30365},
 Event:class{constructor(n){this.type=n;}},document:{dispatchEvent:e=>events.push(e.type)},
 iso:d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
vm.createContext(c);
vm.runInContext(between('  var beOvDefault = {','  function beOvNormalize(')+
 between('  function beOvSum(','  // De eigen cache is')+
 between('  function beOvCalculate(','  function beOvNetwork(')+';this.beOvDefault=beOvDefault;this.beOvSettings=beOvSettings;',c);
// Standaard in deze tests: een verliesvrij model (rendement 96,5% = alleen de accu zelf, geen stilstand, zon 100%)
// en het gemeten verbruik, zodat de bedragen met de hand na te rekenen zijn. Het verliesmodel heeft eigen tests.
function settings(extra,cmp){return Object.assign({vat:true,tax:true,salderen:true,eligible:100,eligibleConfirmed:false,taxAllocation:'tijd',
 supplier:0.21839,rates:{'2026':EB,'2027':EB27},compare:Object.assign({meting:'omvormer',verlies:'meting',idleW:0,rte:96.5,pvEff:100,tarief:KAAL,tariefJaar:'kaal',day:0.25,
  feed:{'2026':0.08,'2027':0.09},feedCost:{'2026':0,'2027':0.05},dynFee:0.02,dynFeeTerug:'af',dynDay:0.2,dynUur:false},cmp)},extra);}
function dag(key,imp,exp,extra){return Object.assign({key,imp,exp,laden:0,ontladen:0,inkoop:imp*0.25,verkoop:exp*0.10,pv:exp,pvBekend:true,accuBekend:true},extra);}
function tot(a,b,label,marge=2e-4){assert(Math.abs(a-b)<marge,label+': '+a+' ≠ '+b);}
function start(dagKey,zomer){return Date.parse(dagKey+'T00:00:00'+(zomer?'+02:00':'+01:00'));}
// Kwartier q = [afname, teruglevering, geladen, ontladen, verbruik, zon op de omvormer]
function bron(dagKey,kwartieren,extra,zomer){
 const s0=start(dagKey,zomer);
 return Object.assign({period:dagKey,interval:'day',data_quality:{complete:true,missing_interval_indexes:[]},day_detail:{data_quality:{complete:true},
  intervals:kwartieren.map((q,i)=>({timestamp:new Date(s0+i*900000).toISOString(),grid_import_kwh:q[0],grid_export_kwh:q[1],battery_charged_kwh:q[2],battery_discharged_kwh:q[3],load_kwh:q[4],solar_direct_kwh:q[5]}))}},extra);
}
function plat(o){return JSON.parse(JSON.stringify(o));}
function som(a){return a.reduce((s,x)=>s+x,0);}
const VRIJ=c.beOvVerliesModel({idleW:0,rte:96.5,pvEff:100});
tot(VRIJ.e,1,'96,5% is alleen de accu zelf: geen omzetverlies',1e-12);assert.equal(VRIJ.idle,0);assert.equal(VRIJ.pv,1);

// 0. Kwartiercaches van eerdere testversies worden bij het laden opgeruimd; andere sleutels blijven.
assert.deepEqual(Object.keys(opslag).sort(),['be_iets_anders','be_overzicht_settings_v1','be_zonder_accu_v4:demo']);
// Instellingen: wat een eerdere testversie bewaarde vervalt (op de aansluiting na); de standaard is het aanbod van
// december 2026. De instellingen van het Balans-contract zelf blijven.
let cmp=c.beOvSettings.compare;
assert.equal(cmp.versie,2);assert.equal(cmp.meting,'net','de aansluiting blijft');assert.equal(cmp.verlies,'model');assert.equal(cmp.rate,undefined,'het oude kale tarief vervalt');
assert.equal(cmp.tarief,0.3140);assert.equal(cmp.tariefJaar,'2027');assert.equal(cmp.idleW,75);assert.equal(cmp.rte,85);assert.equal(cmp.pvEff,97);assert.equal(cmp.vandaag,true);
tot(cmp.day,8.99*12/365,'vaste levering per dag uit € 8,99 per maand',1e-12);assert.deepEqual(plat(cmp.feed),{'2026':0.0858,'2027':0.0858});assert.deepEqual(plat(cmp.feedCost),{'2026':0.123,'2027':0.0453});
assert.equal(cmp.dynFee,0.0182);assert.equal(cmp.dynFeeTerug,'bij');assert.equal(cmp.dynUur,false);
assert.equal(c.beOvSettings.salderen,false);assert.equal(c.beOvSettings.eligible,80);
// 7.9: de standaard is de ACM-mediaan bij de start van het contractjaar (hier 1-1-2026: januari 2026, € 0,244 incl. EB 2026).
assert.equal(cmp.vastBron,'acm');tot(c.beOvCmpKaal(c.beOvSettings,'2026-03-01'),0.244-EB*1.21,'kaal uit de ACM-mediaan 1 jaar vast van januari 2026',1e-12);
const aanbodEigen=Object.assign({},c.beOvSettings,{compare:Object.assign({},cmp,{vastBron:'eigen'})});
tot(c.beOvCmpKaal(aanbodEigen),0.3140-EB27*1.21,'kaal uit het aanbod: € 0,2075',1e-12);tot(c.beOvCmpKaal(aanbodEigen),0.2075,'afgerond',5e-5);
// Een bewaarde versie 2 wordt overgenomen: getallen, keuzes en schakelaars; onzin valt terug op de standaard.
cmp=c.beOvCompareLees({versie:2,meting:'omvormer',verlies:'meting',idleW:70,rte:86,pvEff:98,vandaag:false,tarief:0.3,tariefJaar:'kaal',day:0.3,feed:{'2026':null,'2027':0.09,'2028':0.1},feedCost:{'2027':0.04},dynFee:0.021,dynFeeTerug:'af',dynDay:0.19,dynUur:true});
assert.equal(cmp.verlies,'meting');assert.equal(cmp.idleW,70);assert.equal(cmp.rte,86);assert.equal(cmp.pvEff,98);assert.equal(cmp.vandaag,false);assert.equal(cmp.tarief,0.3);assert.equal(cmp.tariefJaar,'kaal');
assert.equal(cmp.dynFeeTerug,'af');assert.equal(cmp.dynUur,true);assert.equal(cmp.dynFee,0.021);assert.deepEqual(plat(cmp.feed),{'2026':null,'2027':0.09,'2028':0.1});assert.deepEqual(plat(cmp.feedCost),{'2026':0.123,'2027':0.04});
cmp=c.beOvCompareLees({versie:2,meting:'iets',verlies:7,tariefJaar:'27',dynFeeTerug:'soms',dynUur:'ja',vandaag:1,tarief:-1,idleW:'150',rte:null});
assert.equal(cmp.meting,'omvormer');assert.equal(cmp.verlies,'model');assert.equal(cmp.tariefJaar,'2027');assert.equal(cmp.dynFeeTerug,'bij');assert.equal(cmp.dynUur,false);assert.equal(cmp.vandaag,true);assert.equal(cmp.tarief,0.3140);assert.equal(cmp.idleW,75);assert.equal(cmp.rte,85);
for(const leeg of [undefined,null,'tekst',7,[]])assert.equal(c.beOvCompareLees(leeg).tarief,0.3140);
assert.equal(c.beOvCompareLees({versie:2,tariefJaar:'2026'}).tariefJaar,'2026');
// De rekenwijze die bij de instellingen hoort.
assert.equal(c.beOvMethode({meting:'omvormer',verlies:'meting'}),'omvormer');assert.equal(c.beOvMethode({meting:'omvormer',verlies:'model'}),'model');
assert.equal(c.beOvMethode({meting:'net',verlies:'meting'}),'net');assert.equal(c.beOvMethode({meting:'net',verlies:'model'}),'net');assert.equal(c.beOvMethode(undefined),'omvormer');

// 1. Inlezen: verbruik en zon per kwartier, net − accu, lading en ontlading per uur, in hele Wh, van middernacht
// tot middernacht Nederlandse tijd.
const laadOntlaad=Array.from({length:96},(_,i)=>i<48?[0.5,0,0.3,0,0.2,0]:[0,0.1,0,0.2,0.1,0]);
let d=c.beOvKwartierDag(bron('2026-03-01',laadOntlaad),'2026-03-01');
assert.equal(d.t,start('2026-03-01'));assert.equal(d.w.length,24);assert.equal(d.l.length,96);assert.equal(d.s.length,96);
assert.equal(d.w[0],800,'4 × (0,5 − 0,3)');assert.equal(d.w[23],400,'4 × (−0,1 + 0,2)');assert.equal(d.c[0],1200);assert.equal(d.c[23],0);
assert.equal(d.d[0],0);assert.equal(d.d[23],800,'ontladen per uur');
// 7.9: per kwartier ook afname, teruglevering, laden en ontladen (correctie thuisbatterij, beste plan).
assert.deepEqual([d.gi[0],d.ge[0],d.bc[0],d.bd[0]],[500,0,300,0]);assert.deepEqual([d.gi[95],d.ge[95],d.bc[95],d.bd[95]],[0,100,0,200]);
assert.equal(c.beOvKwartierVol(d),true);assert.equal(c.beOvKwartierVol(Object.assign({},d,{gi:undefined})),false,'dag uit een eerdere versie');assert.equal(c.beOvKwartierVol(Object.assign({},d,{bd:d.bd.slice(1)})),false);assert.equal(d.k[0],0);
assert.equal(d.l[0],200);assert.equal(d.l[95],100);assert.equal(som(d.s),0);assert.equal(d.z,false);
assert.equal(c.beOvKwartierGeldig(d),true);
let s1=c.beOvKwartierSom(d,VRIJ,null,'net');tot(s1.imp,14.4,'afname zonder accu');tot(s1.exp,0,'geen teruglevering');assert.equal(s1.prijs,false);tot(s1.ac,14.4,'lading');tot(s1.ont,9.6,'ontlading');assert.equal(s1.uren,24);
s1=c.beOvKwartierSom(d,VRIJ,null,'omvormer');tot(s1.imp,48*0.2+48*0.1,'verbruik − zon');tot(s1.verliesGemeten,0,'net − accu = verbruik: geen verlies');tot(s1.verbruik,14.4,'verbruik in huis');assert.equal(s1.afwijkend,false);
// 'omvormer' rekent per kwartier, 'net' saldeert binnen het uur.
const wissel=Array.from({length:96},(_,i)=>i%2?[0,0.4,0,0,0,0.4]:[0.5,0,0,0,0.5,0]);
d=c.beOvKwartierDag(bron('2026-03-01',wissel),'2026-03-01');
s1=c.beOvKwartierSom(d,VRIJ,null,'omvormer');tot(s1.imp,48*0.5,'per kwartier: afname');tot(s1.exp,48*0.4,'per kwartier: teruglevering');
s1=c.beOvKwartierSom(d,VRIJ,null,'net');tot(s1.imp,24*0.2,'per uur gesaldeerd');tot(s1.exp,0,'geen teruglevering binnen het uur');
const uurWissel=Array.from({length:96},(_,i)=>Math.floor(i/4)%2?[0,0.4,0,0,0,0.4]:[0.5,0,0,0,0.5,0]);
d=c.beOvKwartierDag(bron('2026-03-01',uurWissel),'2026-03-01');
for(const m of ['net','omvormer','model']){s1=c.beOvKwartierSom(d,VRIJ,null,m);tot(s1.imp,12*2,m+': afname per uur');tot(s1.exp,12*1.6,m+': teruglevering per uur');}
// Tellerstappen van 0,1 kWh in de accu (0,13 per kwartier, gemeld als 0,1 0,1 0,2 0,12): per uur klopt het.
const stappen=Array.from({length:96},(_,i)=>[0,0,0,i%4===2?0.2:0.1+(i%4===3?0.02:0),0.13,0]);
d=c.beOvKwartierDag(bron('2026-03-01',stappen),'2026-03-01');
for(const m of ['net','omvormer']){s1=c.beOvKwartierSom(d,VRIJ,null,m);tot(s1.imp,24*0.52,m+': som klopt');tot(s1.exp,0,m+': geen schijnteruglevering');}
// Zomer- en wintertijd: 23 en 25 uur.
d=c.beOvKwartierDag(bron('2026-03-29',laadOntlaad.slice(0,92)),'2026-03-29');assert.equal(d.w.length,23);assert.equal(d.l.length,92);assert.equal(c.beOvKwartierGeldig(d),true);
d=c.beOvKwartierDag(bron('2026-10-25',laadOntlaad.concat(laadOntlaad.slice(0,4)),null,true),'2026-10-25');assert.equal(d.w.length,25);assert.equal(d.s.length,100);assert.equal(c.beOvKwartierGeldig(d),true);
// Verkeerde dag, lege of ontbrekende lijst, ontbrekend of negatief veld, gat, dubbel kwartier, onvolledige bron: niets.
assert.equal(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad),'2026-03-02'),null);
assert.equal(c.beOvKwartierDag(bron('2026-03-01',[]),'2026-03-01'),null);
assert.equal(c.beOvKwartierDag({period:'2026-03-01',interval:'day',day_detail:null},'2026-03-01'),null);
assert.equal(c.beOvKwartierDag(null,'2026-03-01'),null);
function kapot(f){const j=bron('2026-03-01',laadOntlaad);f(j.day_detail.intervals,j);return c.beOvKwartierDag(j,'2026-03-01');}
assert.equal(kapot(q=>{q[40].battery_charged_kwh=null;}),null);
assert.equal(kapot(q=>{q[5].battery_charged_kwh=-0.1;}),null);
assert.equal(kapot(q=>{q[5].grid_import_kwh=-5;}),null,'negatieve netwaarde');
assert.equal(kapot(q=>{q[40].timestamp=q[39].timestamp;}),null);
assert.equal(kapot(q=>{q.splice(10,1);q.push(q[0]);}),null);
assert.equal(kapot((q,j)=>{j.data_quality={complete:false};}),null);
assert.equal(kapot((q,j)=>{j.data_quality={complete:true,missing_interval_indexes:[3]};}),null);
// Ontbrekend of negatief verbruik: de dag blijft bruikbaar voor 'net', zonder verbruik − zon.
d=kapot(q=>{q[7].load_kwh=null;});assert(d&&d.l===null);d=kapot(q=>{q[7].load_kwh=-0.2;});assert(d&&d.l===null);
assert.equal(c.beOvKwartierGeldig(d),true);
assert.equal(c.beOvKwartierSom(d,VRIJ,null,'omvormer'),null);assert.equal(c.beOvKwartierSom(d,VRIJ,null,'model'),null);
s1=c.beOvKwartierSom(d,VRIJ,null,'net');assert(s1);assert.equal(s1.verliesGemeten,null,'zonder verbruik geen gemeten verlies');assert.equal(s1.verbruik,null);assert.equal(s1.afwijkend,false);
// De dag moet van middernacht tot middernacht Nederlandse tijd lopen.
assert.equal(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad.slice(0,92)),'2026-03-01'),null,'92 kwartieren op een gewone dag');
assert.equal(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad.concat(laadOntlaad.slice(0,4))),'2026-03-01'),null,'100 kwartieren op een gewone dag');
assert.equal(c.beOvKwartierDag(bron('2026-03-29',laadOntlaad),'2026-03-29'),null,'96 kwartieren op de korte dag');
assert.equal(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad,null,true),'2026-03-01'),null,'begint een uur te vroeg');
assert.equal(kapot(q=>{q.forEach(x=>{x.timestamp=new Date(Date.parse(x.timestamp)+3600000).toISOString();});}),null,'begint een uur te laat');
// De kwartieren moeten optellen tot het dagtotaal uit dezelfde bron (0,06 kWh speling voor afronding).
const dagtotaal={import_kwh:24,export_kwh:4.8,battery_charged_kwh:14.4,battery_discharged_kwh:9.6};
assert(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad,{series:[dagtotaal]}),'2026-03-01'));
assert(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad,{series:[Object.assign({},dagtotaal,{import_kwh:24.05})]}),'2026-03-01'));
['import_kwh','export_kwh','battery_charged_kwh','battery_discharged_kwh'].forEach(k=>assert.equal(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad,{series:[Object.assign({},dagtotaal,{[k]:dagtotaal[k]+0.2})]}),'2026-03-01'),null,k+' wijkt af'));
assert(c.beOvKwartierDag(bron('2026-03-01',laadOntlaad,{series:[]}),'2026-03-01'),'zonder dagrij geen controle');
// Opslag van eerdere testversies (uursommen met h en ls, of per kwartier met o of v) en kapotte vormen tellen niet.
const goed=c.beOvKwartierDag(bron('2026-03-01',laadOntlaad),'2026-03-01');
const fout=[{t:1,w:Array(24).fill(1),c:Array(24).fill(0),h:Array(24).fill(1),ls:[0,0,0]},{t:1,w:Array(96).fill(5),c:Array(96).fill(0),o:Array(96).fill(0),ls:[0,0,0]},{t:1,w:[5],v:[5]},
 Object.assign({},goed,{t:undefined}),Object.assign({},goed,{s:goed.s.slice(1)}),Object.assign({},goed,{l:goed.l.slice(1)}),Object.assign({},goed,{d:goed.d.slice(1)}),
 Object.assign({},goed,{k:undefined}),Object.assign({},goed,{c:goed.c.map((x,n)=>n?x:null)}),Object.assign({},goed,{l:undefined}),Object.assign({},goed,{s:goed.s.slice(1),l:goed.l.slice(1)}),
 Object.assign({},goed,{s:goed.s.slice(1),l:null}),Object.assign({},goed,{s:goed.s.map((x,n)=>n?x:NaN)}),{leeg:1},null,undefined];
fout.forEach((o,n)=>{assert.equal(c.beOvKwartierGeldig(o),false,'ongeldige vorm '+n);for(const m of ['net','omvormer','model'])assert.equal(c.beOvKwartierSom(o,VRIJ,null,m),null,'ongeldige vorm '+n+' '+m);});

// 2. Zonne-overschot dat de accu in gaat: zonder accu is dat teruglevering, en het is geen lading uit wisselstroom.
// Zon 0,5, verbruik 0,1 van 11 tot 13 uur: 0,4 overschot gaat de accu in, het net staat stil.
const zondag=Array.from({length:96},(_,i)=>i>=44&&i<52?[0,0,0.4,0,0.1,0.5]:[0.1,0,0,0,0.1,0]);
d=c.beOvKwartierDag(bron('2026-03-01',zondag),'2026-03-01');
assert.equal(d.w[11],-1600,'overschot wordt teruglevering');assert.equal(d.c[11],0,'gelijkstroom uit de panelen is geen wisselstroomlading');assert.equal(d.k[11],1600);assert.equal(d.s[44],500);assert.equal(d.l[44],100);
for(const m of ['net','omvormer','model']){s1=c.beOvKwartierSom(d,VRIJ,null,m);tot(s1.exp,2*1.6,m+': overschot is teruglevering');tot(s1.imp,22*0.4,m+': rest is huisverbruik');tot(s1.ac,0,m);tot(s1.dc,3.2,m);}
// Gedeeltelijk: 0,2 overschot en 0,5 geladen betekent 0,3 uit wisselstroom.
d=c.beOvKwartierDag(bron('2026-03-01',zondag.map((q,i)=>i===44?[0.3,0,0.5,0,0.1,0.3]:q)),'2026-03-01');
assert.equal(d.c[11],300);assert.equal(d.k[11],1400);assert.equal(d.w[11],-1400);
// Panelen die niet op de omvormer hangen (geen solar_direct): alle lading loopt via wisselstroom.
d=c.beOvKwartierDag(bron('2026-03-01',zondag.map(q=>[q[0],q[1],q[2],q[3],q[4],undefined])),'2026-03-01');
assert.equal(d.c[11],1600);assert.equal(d.k[11],0);assert.equal(d.w[11],-1600);assert.equal(som(d.s),0);
// Zon per kwartier afgerond op 0,1 kWh: het dagtotaal uit de Historie-bron corrigeert, naar rato van de afgeronde opwek.
d=c.beOvKwartierDag(bron('2026-03-01',zondag),'2026-03-01');assert.equal(d.z,false,'zonder dagtotaal geen correctie');assert.equal(som(d.s),4000);
d=c.beOvKwartierDag(bron('2026-03-01',zondag),'2026-03-01',4.4);assert.equal(d.z,true);
assert.equal(d.s[44],550,'0,4 kWh extra zon over 8 kwartieren: 0,05 per kwartier');assert.equal(d.s[0],0,'buiten de zon geen verandering');assert.equal(som(d.s),4400);assert.equal(d.w[11],-1600,'net en accu blijven');assert.equal(d.l[44],100,'verbruik blijft');
s1=c.beOvKwartierSom(d,VRIJ,null,'omvormer');tot(s1.imp-s1.exp,96*0.1-4.4,'dagsom = verbruik − exacte zon');tot(s1.verliesGemeten,0.4,'het verschil met net − accu telt als verlies met accu');
// Afgeronde opwek nul maar wel zon: gelijk verdeeld over 8 tot 17 uur.
const somber=Array.from({length:96},()=>[0.1,0,0,0,0.1,0]);
d=c.beOvKwartierDag(bron('2026-03-01',somber),'2026-03-01',0.36);assert.equal(d.z,true);
assert.deepEqual(plat(d.s),Array.from({length:96},(_,q)=>q>=32&&q<68?10:0));
// Onzinnig dagtotaal (negatief, niet-getal, 5 kWh of meer verschil): geen correctie. Zonder verbruik blijft de zon gecorrigeerd.
for(const p of [-1,NaN,null,'4,4',9.5]){d=c.beOvKwartierDag(bron('2026-03-01',zondag),'2026-03-01',p);assert.equal(d.z,false,'dagtotaal '+p);assert.equal(som(d.s),4000);}
d=c.beOvKwartierDag(bron('2026-03-01',zondag.map((q,i)=>i===3?[q[0],q[1],q[2],q[3],null,q[5]]:q)),'2026-03-01',4.4);assert.equal(d.l,null);assert.equal(d.z,true);assert.equal(som(d.s),4400);

// 3. Verliesmodel. Een nagebootste installatie met bekende eigenschappen: omzetting 95% per richting, 80 W
// stilstand, zonne-omvormer 97%; de accu zelf 96,5%, dus rendement heen en terug 0,965 × 0,95² = 87,09%.
// Verbruik 0,1 kWh per kwartier; de accu laadt 0–2 uur 1 kWh per kwartier en ontlaadt 2–3 uur 0,5 en 23–24 uur 0,2
// (aan de accuklemmen); zon 0,4 kWh per kwartier van 12 tot 14 uur.
// - 'omvormer': panelen op de omvormer; het overschot (0,3) gaat als gelijkstroom de accu in.
// - 'buiten': panelen elders in huis, buiten de omvormer om (wisselstroom); de omvormer ziet ze niet.
// meetfout = zoveel kWh per kwartier leest de omvormer het verbruik te hoog uit (eigen verbruik dat bij het huis telt).
const E=0.95,ETA=0.97,IDLE=80,RTE=96.5*E*E,stil=IDLE*0.25/1000;
function installatie(dagKey,zomer,soort='omvormer',schaal=1,meetfout=0){
 return bron(dagKey,Array.from({length:96},(_,n)=>{const h=n/4,x=(h<2?1:0)*schaal,y=(h>=2&&h<3?0.5:h>=23?0.2:0)*schaal,zon=h>=12&&h<14?0.4:0,L=0.1;
  if(soort==='buiten'){const net=L-zon+x/E-y*E+stil;return [Math.max(0,net),Math.max(0,-net),x,y,L,undefined];}
  const dc=Math.max(0,zon-L),net=L-(zon-dc)*ETA+x/E-y*E+stil;return [Math.max(0,net),Math.max(0,-net),x+dc,y,L+meetfout,zon];}),null,zomer);
}
const juist={idleW:IDLE,rte:RTE,pvEff:97},JUIST=c.beOvVerliesModel(juist);tot(JUIST.e,E,'e = √(rte / 0,965)',1e-9);assert.equal(JUIST.idle,80);tot(JUIST.pv,0.97,'zon');
// Standaard en grenzen: onzin valt terug op 75 W, 85% en 97%; meer dan 96,5% rendement kan de omzetting niet verklaren.
let model=c.beOvVerliesModel({});assert.equal(model.idle,75);tot(model.rte,0.85,'standaard');tot(model.e,Math.sqrt(0.85/0.965),'standaard e',1e-12);tot(model.pv,0.97,'standaard zon');
assert.deepEqual(plat(c.beOvVerliesModel(undefined)),plat(model));
model=c.beOvVerliesModel({idleW:-5,rte:0,pvEff:140});assert.equal(model.idle,75);tot(model.rte,0.85,'onzin');tot(model.pv,0.97,'onzin');
model=c.beOvVerliesModel({idleW:'80',rte:NaN,pvEff:null});assert.equal(model.idle,75);tot(model.rte,0.85,'geen getal');
assert.equal(c.beOvVerliesModel({idleW:0,rte:100,pvEff:100}).e,1,'begrensd op 1');
const cacheOmv={},cacheBuiten={};
for(let n=1;n<=10;n++){const k='2026-03-'+String(n).padStart(2,'0');cacheOmv[k]=c.beOvKwartierDag(installatie(k),k);cacheBuiten[k]=c.beOvKwartierDag(installatie(k,false,'buiten'),k);}
// Panelen op de omvormer: verbruik − zon × 97% is exact; het model met de juiste waarden geeft via het net hetzelfde.
d=cacheOmv['2026-03-01'];
const omv=c.beOvKwartierSom(d,JUIST,null,'omvormer'),net=c.beOvKwartierSom(d,JUIST,null,'net'),mod=c.beOvKwartierSom(d,JUIST,null,'model');
tot(omv.imp,88*0.1,'verbruik − zon, afname');tot(omv.exp,8*(0.4*ETA-0.1),'verbruik − zon, teruglevering');
tot(net.imp,omv.imp,'net-methode met juiste waarden: zelfde afname',2e-3);tot(net.exp,omv.exp,'net-methode: zelfde teruglevering',2e-3);
tot(mod.imp,omv.imp,'model met juiste waarden: zelfde afname',2e-3);tot(mod.exp,omv.exp,'model: zelfde teruglevering',2e-3);
tot(omv.ac,8,'lading uit het net');tot(omv.dc,8*0.3,'lading uit de panelen');tot(omv.ont,2.8,'ontlading');tot(omv.verbruik,9.6,'verbruik in huis');
tot(omv.verliesModel,24*0.08+8*(1/E-1)+2.8*(1-E)-2.4*(1-ETA),'model: stilstand + laden + ontladen − wat zonnelading uitspaart',1e-9);
tot(omv.verliesGemeten,omv.verliesModel,'gemeten verlies = model bij juiste waarden',5e-3);assert.equal(omv.afwijkend,false);
// Het verliesmodel als het verbruik te hoog wordt uitgelezen: de omvormer telt 80 W eigen verbruik bij het huis en
// laat zelf dus geen stilstand zien. 'omvormer' neemt het te hoge verbruik over; 'model' en 'net' halen het eraf.
const hoog=c.beOvKwartierDag(installatie('2026-03-01',false,'omvormer',1,stil),'2026-03-01');
const hOmv=c.beOvKwartierSom(hoog,JUIST,null,'omvormer'),hMod=c.beOvKwartierSom(hoog,JUIST,null,'model'),hNet=c.beOvKwartierSom(hoog,JUIST,null,'net');
tot(hOmv.imp-hOmv.exp,omv.imp-omv.exp+24*0.08,'omvormer: 80 W te veel verbruik',2e-3);tot(hOmv.verliesGemeten,omv.verliesGemeten-24*0.08,'en zoveel minder gemeten verlies',2e-3);
// (Op 0,02 kWh: het te hoge verbruik verschuift ook de schatting van wat de accu rechtstreeks uit de panelen laadt.)
tot(hMod.imp-hMod.exp,omv.imp-omv.exp,'model: het echte huis',0.02);tot(hNet.imp-hNet.exp,omv.imp-omv.exp,'net: het echte huis',0.02);
tot(hMod.imp,omv.imp,'model: afname per kwartier als het echte huis',0.02);tot(hMod.exp,omv.exp,'model: teruglevering idem',0.02);
// Verkeerde waarden: met 150 W en 85% trekt het model te veel verlies af en lijkt het huis zuiniger dan het is.
const RUIM=c.beOvVerliesModel({idleW:150,rte:85,pvEff:97});
for(const m of ['net','model']){const ruim=c.beOvKwartierSom(d,RUIM,null,m);assert(ruim.imp<omv.imp-1,m+': te veel verlies, minder afname zonder accu');tot(ruim.verliesGemeten,omv.verliesGemeten,m+': het gemeten verlies hangt niet van het model af');assert(ruim.verliesModel>omv.verliesModel+1.5);
 tot(ruim.imp-ruim.exp,omv.imp-omv.exp-(ruim.verliesModel-omv.verliesGemeten),m+': dagtotaal = net − accu − modelverlies',3e-3);}
tot(c.beOvKwartierSom(d,RUIM,null,'omvormer').imp,omv.imp,'omvormer: het model doet er niet toe');
// Zonder verliesmodel zit het verlies in de afname van het huis.
tot(c.beOvKwartierSom(d,VRIJ,null,'net').imp-c.beOvKwartierSom(d,VRIJ,null,'net').exp,96*0.1-8*0.4+omv.verliesGemeten+3.2*0.03,'geen model: net − accu',2e-3);
// Panelen buiten de omvormer: alleen 'net' klopt (verbruik − zon van het huis = 0,1 − 0,4 tijdens zon).
d=cacheBuiten['2026-03-01'];s1=c.beOvKwartierSom(d,JUIST,null,'net');
tot(s1.imp,88*0.1,'buiten: afname',2e-3);tot(s1.exp,8*0.3,'buiten: teruglevering',2e-3);
// Zomertijd: 23 uur, het model telt 23 uur stilstand.
d=c.beOvKwartierDag(bron('2026-03-29',laadOntlaad.slice(0,92)),'2026-03-29');tot(c.beOvKwartierSom(d,JUIST,null,'net').verliesModel,23*0.08+14.4*(1/E-1)+8.8*(1-E),'23 uur',1e-9);
// Een onaannemelijke meting: het gemeten verlies ligt buiten −1 kWh − 2% en 6 kWh per dag + 15% van de doorzet
// (hier 10,8 kWh doorzet: van −1,22 tot 7,62 kWh).
function metVerlies(kwh,basis=cacheOmv['2026-03-01']){const e=Object.assign({},basis);e.l=basis.l.slice();e.l[20]-=Math.round((kwh-omv.verliesGemeten)*1000);return e;}
for(const [kwh,gek] of [[7.5,false],[7.7,true],[-1.1,false],[-1.3,true],[31,true]]){s1=c.beOvKwartierSom(metVerlies(kwh),JUIST,null,'omvormer');tot(s1.verliesGemeten,kwh,'verlies '+kwh,1e-3);assert.equal(s1.afwijkend,gek,'afwijkend bij '+kwh);}
// Panelen buiten de omvormer (3,2 kWh per dag die de omvormer niet ziet): het gemeten verlies is negatief, maar per
// dag nog binnen de ruime grens; over meer dagen valt het wel op (zie 5b).
s1=c.beOvKwartierSom(cacheBuiten['2026-03-01'],JUIST,null,'net');assert(s1.verliesGemeten<-0.5&&s1.verliesGemeten>-1.2,'buiten: negatief verlies '+s1.verliesGemeten);assert.equal(s1.afwijkend,false);

// 4. Prijzen: op tijdstip gekoppeld. 'omvormer' en 'model' rekenen elk kwartier tegen zijn eigen prijs; per uur
// afrekenen en 'net' gebruiken het gemiddelde van de vier kwartierprijzen. Eén ontbrekende prijs en het dynamische deel vervalt.
const piek=Array.from({length:96},(_,i)=>i===0?[0.4,0,0,0,0.4,0]:i<4?[0,0,0,0,0,0]:[0.1,0,0,0,0.1,0]);
d=c.beOvKwartierDag(bron('2026-03-01',piek),'2026-03-01');
const vlak={t:d.t,p:Array(96).fill(10000)},trap={t:d.t,p:vlak.p.map((p,n)=>n<4?[4000,8000,12000,16000][n]:p)}; // € 0,10; eerste uur 0,04 0,08 0,12 0,16
s1=c.beOvKwartierSom(d,VRIJ,vlak,'omvormer');assert.equal(s1.prijs,true);tot(s1.koop,9.6*0.1,'inkoop kaal');tot(s1.verkoop,0,'geen verkoop');
for(const m of ['omvormer','model'])tot(c.beOvKwartierSom(d,VRIJ,trap,m).koop,0.4*0.04+9.2*0.1,m+': het eerste kwartier tegen 0,04');
tot(c.beOvKwartierSom(d,VRIJ,trap,'omvormer',true).koop,0.4*0.10+9.2*0.1,'per uur afgerekend: uurgemiddelde 0,10');
tot(c.beOvKwartierSom(d,VRIJ,trap,'net').koop,0.4*0.10+9.2*0.1,'net-methode: altijd het uurgemiddelde');
// Per uur afrekenen verandert alleen de prijs: afname en teruglevering binnen het uur worden niet tegen elkaar weggestreept.
d=c.beOvKwartierDag(bron('2026-03-01',wissel),'2026-03-01');s1=c.beOvKwartierSom(d,VRIJ,vlak,'omvormer',true);tot(s1.imp,48*0.5,'per uur: afname blijft');tot(s1.exp,48*0.4,'per uur: teruglevering blijft');
d=cacheOmv['2026-03-01'];
s1=c.beOvKwartierSom(d,JUIST,{t:d.t,p:vlak.p.map((p,n)=>n>=48&&n<56?-5000:p)},'omvormer');tot(s1.verkoop,-omv.exp*0.05,'terugleveren bij negatieve prijs kost geld');tot(s1.koop,omv.imp*0.1,'afname');
s1=c.beOvKwartierSom(d,JUIST,{t:d.t-3600000,p:[1,2,3,4].concat(vlak.p)},'omvormer');assert.equal(s1.prijs,true);tot(s1.koop,omv.imp*0.1,'koppeling op tijd, niet op volgnummer');
let zonderPrijs=c.beOvKwartierSom(d,JUIST,{t:d.t,p:vlak.p.slice(0,95)},'omvormer');assert.equal(zonderPrijs.prijs,false,'laatste kwartier zonder prijs');assert.equal(zonderPrijs.koop,0);assert.equal(zonderPrijs.verkoop,0);tot(zonderPrijs.imp,omv.imp,'volumes blijven');
assert.equal(c.beOvKwartierSom(d,JUIST,{t:d.t+900000,p:vlak.p},'omvormer').prijs,false,'eerste kwartier zonder prijs');
assert.equal(c.beOvKwartierSom(d,JUIST,{t:d.t+1,p:vlak.p},'omvormer').prijs,false,'niet op een kwartiergrens');
assert.equal(c.beOvKwartierSom(d,JUIST,{t:d.t,p:vlak.p.map((p,n)=>n===7?null:p)},'net').prijs,false);
assert.equal(c.beOvKwartierSom(d,JUIST,{leeg:1},'net').prijs,false);assert.equal(c.beOvKwartierSom(d,JUIST,undefined,'omvormer').prijs,false);
// Zomertijddag met 23 uur en 92 prijzen.
const kort=c.beOvKwartierDag(bron('2026-03-29',laadOntlaad.slice(0,92)),'2026-03-29');
for(const m of ['net','omvormer']){s1=c.beOvKwartierSom(kort,VRIJ,{t:kort.t,p:Array(92).fill(10000)},m);assert.equal(s1.prijs,true);tot(s1.koop,(12*0.8+11*0.4)*0.1,m+': 23 uur');}

// 5. Vergelijking: alle kolommen over dezelfde dagen (de dagen met kwartierdata in de selectie).
// Per dag zonder accu: 8,8 kWh afname en 8 × (0,4 × 0,97 − 0,1) = 2,304 kWh teruglevering.
const IMP=88,EXP=10*8*(0.4*ETA-0.1);
const rows=Object.keys(cacheOmv).map(k=>dag(k,12,1)).concat([dag('2026-03-11',12,1),dag('2026-03-12',5,0,{voorlopig:true}),dag('2026-03-13',5,0,{accuBekend:false})]);
const cache=Object.assign({},cacheOmv,{'2026-03-12':cacheOmv['2026-03-01'],'2026-03-13':cacheOmv['2026-03-01']}); // wel kwartierdata, toch niet meetellen
const prijzen={};for(let n=1;n<=28;n++){const k='2026-03-'+String(n).padStart(2,'0');prijzen[k]={t:start(k),p:Array(96).fill(10000)};}
let s=settings(null,juist);
function vergelijk(st,a,b,kw,pr,rijen,vandaag){rijen=rijen||rows;return c.beOvVergelijk(rijen,st,a,b,kw,pr,vandaag||'2099-01-01');}
let v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen);
assert.equal(v.days,10,'dag zonder kwartierdata, voorlopige dag en dag zonder accugegevens vallen af');assert.equal(v.prijsOntbreekt,0);
assert.equal(v.meting,'omvormer');assert.equal(v.metingTerugval,false);assert.equal(v.metingVerdacht,false);assert.equal(v.afwijkend,0);assert.deepEqual(plat(v.model),{idleW:80,rte:87.1},'het rendement op één decimaal: 0,965 × 0,95² = 87,09%');
tot(v.vast.imp,IMP,'afname');tot(v.vast.exp,EXP,'teruglevering');tot(v.dyn.imp,IMP,'zelfde volumes dynamisch');tot(v.verbruik,96,'verbruik in huis');
tot(v.vast.stroom,(IMP-EXP)*(KAAL+EBB),'vast contract: alles gesaldeerd');tot(v.vast.vast,10*0.25,'vaste levering vast');
tot(v.dyn.stroom,IMP*(0.121+0.02)-EXP*(0.121-0.02)+(IMP-EXP)*EBB,'dynamisch contract');tot(v.dyn.vast,10*0.2,'vaste levering dynamisch');
const echt=c.beOvTotal(c.beOvCalculate(rows.filter(r=>r.key<='2026-03-10'),s));
tot(v.met.stroom,-echt.result,'werkelijke kant uit het bestaande model, over precies dezelfde dagen');tot(v.met.vast,10*0.21839,'vaste levering nu');
tot(v.vast.bespaard,v.vast.totaal-v.met.totaal,'bespaard t.o.v. vast');tot(v.dyn.bespaard,v.dyn.totaal-v.met.totaal,'bespaard t.o.v. dynamisch');
assert.equal(v.contractOntbreekt,1,'11 maart heeft accugegevens maar geen kwartierdata');assert.equal(v.contractOnvolledig,0);
// Elke kolom als afrekening: levering + energiebelasting na saldering − teruglevering + terugleverkosten = stroomkosten.
for(const k of ['met','vast','dyn']){const x=v[k];tot(x.levering+x.eb-x.terug+x.terugKosten,x.stroom,'opbouw '+k,1e-9);tot(x.totaal,x.stroom+x.vast,'totaal '+k,1e-9);tot(x.perKwh,x.totaal/96,'per kWh verbruik '+k,1e-9);}
tot(v.vast.levering,IMP*KAAL,'levering tegen het kale tarief');tot(v.vast.eb,(IMP-EXP)*EBB,'energiebelasting na saldering');tot(v.vast.terug,EXP*KAAL,'gesaldeerde teruglevering tegen het kale tarief');tot(v.vast.terugKosten,0,'geen terugleverkosten ingesteld');
v=vergelijk(s,'2026-03-01','2026-03-31',Object.assign({},cache,{'2026-03-11':{leeg:1}}),prijzen);assert.equal(v.contractOntbreekt,0,'opgehaald maar onvolledig is niet "ontbreekt"');assert.equal(v.contractOnvolledig,1);
// Verlies: gemeten (net − accu − (verbruik − zon)) naast het model; bij 'omvormer' is het gemeten verlies wat telt.
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen);
tot(v.verliesGemeten,10*omv.verliesGemeten,'gemeten verlies');tot(v.verliesModel,10*omv.verliesModel,'verlies volgens het model');tot(v.verliesKwh,v.verliesGemeten,'omvormer: gemeten');
tot(v.verliesPerDag,omv.verliesGemeten,'per dag');tot(v.verliesModelPerDag,omv.verliesModel,'model per dag');
// Per dag: de dagbedragen tellen op tot de kolommen.
assert.equal(v.dagen.length,10);assert.deepEqual(v.dagen.map(x=>x.key),Object.keys(cacheOmv));
for(const k of ['met','vast','dyn'])tot(som(v.dagen.map(x=>x[k])),v[k].totaal,'dagen tellen op: '+k,1e-6);
// Het tarief zoals het op een aanbod staat: inclusief de energiebelasting van een genoemd jaar. Kaal = all-in − EB incl. btw.
const basis=v.vast.stroom;
tot(vergelijk(settings(null,Object.assign({},juist,{tarief:KAAL+EBB,tariefJaar:'2026'})),'2026-03-01','2026-03-31',cache,prijzen).vast.stroom,basis,'all-in met EB 2026');
tot(vergelijk(settings(null,Object.assign({},juist,{tarief:KAAL+EB27*1.21,tariefJaar:'2027'})),'2026-03-01','2026-03-31',cache,prijzen).vast.stroom,basis,'all-in met EB 2027: zelfde kale tarief');
tot(c.beOvCmpKaal(settings(null,{tarief:0.314,tariefJaar:'2026'})),0.314-EBB,'kaal uit all-in',1e-12);assert.equal(c.beOvCmpKaal(settings(null,{tarief:0.2,tariefJaar:'kaal'})),0.2);
v=vergelijk(settings(null,Object.assign({},juist,{tarief:0.3,tariefJaar:'2031'})),'2026-03-01','2026-03-31',cache,prijzen);
assert.equal(v.vast,null,'EB van dat jaar onbekend: geen verzonnen bedrag');assert(v.dyn&&v.met,'de andere kolommen blijven');assert.equal(v.breakEven,null);assert.equal(v.dagen[0].vast,null);assert(v.dagen[0].dyn>0);
assert(Number.isNaN(c.beOvCmpKaal(settings(null,{tarief:0.3,tariefJaar:'2031'}))));
// Omslagpunt: bij dat tarief (in de eenheid van de instelling) is er niets bespaard of verloren.
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen);assert(v.breakEven>0);
let o=vergelijk(settings(null,Object.assign({},juist,{tarief:v.breakEven})),'2026-03-01','2026-03-31',cache,prijzen);tot(o.vast.bespaard,0,'omslagpunt kaal');
const allin=settings(null,Object.assign({},juist,{tarief:KAAL+EBB,tariefJaar:'2026'}));v=vergelijk(allin,'2026-03-01','2026-03-31',cache,prijzen);
o=vergelijk(settings(null,Object.assign({},juist,{tarief:v.breakEven,tariefJaar:'2026'})),'2026-03-01','2026-03-31',cache,prijzen);tot(o.vast.bespaard,0,'omslagpunt all-in');
tot(v.breakEven-EBB,vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen).breakEven,'zelfde omslagpunt, andere eenheid');
// 7.9: de ACM-mediaan 1 jaar vast bij de start van elk contractjaar (vastBron 'acm'; keuze van de beheerder, 21-12-2026).
{
 const oudStart=c.cfg.start;c.cfg.start=new Date('2025-11-04T00:00:00');
 let a=c.beOvVastAcm('2026-03-01');assert.equal(a.begin,'2025-11-04');assert.equal(a.gebruikt,'2025-11');assert.equal(a.tarief,0.26);assert.equal(a.jaar,'2025');assert.equal(a.buiten,'');
 assert.equal(c.beOvVastAcm('2025-11-04').gebruikt,'2025-11','eerste dag van het contract');assert.equal(c.beOvVastAcm('2026-11-03').gebruikt,'2025-11','laatste dag van het eerste contractjaar');
 a=c.beOvVastAcm('2026-11-04');assert.equal(a.gebruikt,'2026-11','verlengd op de jaardag');assert.equal(a.tarief,0.348);
 tot(c.beOvDagstand({dekking:1,vast:1,dyn:1,voorraad:0,laad:{}},{imp:0,exp:0,inkoop:0,verkoop:0},settings({rates:{'2025':0.10154,'2026':EB,'2027':EB27}},{vastBron:'acm'}),'2026',null,'2026-03-01').tariefVast,0.26-0.10154*1.21+EBB,'de dagstand rekent met het contractjaar van de dag',1e-9);
 a=c.beOvVastAcm('2027-12-01');assert.equal(a.maand,'2027-11');assert.equal(a.gebruikt,'2026-12','na de tabel: de nieuwste maand');assert.equal(a.buiten,'later');
 c.cfg.start=new Date('2024-06-01T00:00:00');a=c.beOvVastAcm('2024-08-01');assert.equal(a.gebruikt,'2025-01','vóór de tabel: de oudste maand');assert.equal(a.buiten,'eerder');
 for(const m of ['2025-01','2025-12','2026-01','2026-12'])assert(c.BE_VAST_ACM[m]>0.2&&c.BE_VAST_ACM[m]<0.4,'tabel '+m);assert.equal(Object.keys(c.BE_VAST_ACM).length,24);
 c.cfg.start=new Date('2025-11-04T00:00:00');
 const EB25=0.10154,rates={'2025':EB25,'2026':EB,'2027':EB27};
 const acm=settings({rates},Object.assign({},juist,{vastBron:'acm'}));
 tot(c.beOvCmpKaal(acm,'2026-03-01'),0.26-EB25*1.21,'kaal: mediaan min de EB van het jaar van die maand',1e-12);
 tot(c.beOvCmpTarief(acm,'2026','2026-03-01').vastAf,0.26-EB25*1.21+EBB,'afname in 2026: levering vast, EB van 2026',1e-12);
 assert(Number.isNaN(c.beOvCmpKaal(settings({rates:{'2026':EB}},{vastBron:'acm'}),'2026-03-01')),'EB 2025 onbekend: geen bedrag');
 // Binnen één contractjaar is de ACM-mediaan hetzelfde als een eigen tarief met die waarde en dat belastingjaar.
 const eigen=settings({rates},Object.assign({},juist,{vastBron:'eigen',tarief:0.26,tariefJaar:'2025'}));
 const va=vergelijk(acm,'2026-03-01','2026-03-31',cache,prijzen),ve=vergelijk(eigen,'2026-03-01','2026-03-31',cache,prijzen);
 tot(va.vast.totaal,ve.vast.totaal,'ACM = eigen tarief met dezelfde waarde',1e-9);
 assert.equal(va.breakEven,null,'bij ACM geen omslagpunt als tarief');tot(va.breakEvenPlus,ve.breakEvenPlus,'wel als verschil met de mediaan',1e-9);tot(ve.breakEven,0.26+ve.breakEvenPlus,'eigen: tarief + verschil',1e-12);
 const oa=vergelijk(settings({rates},Object.assign({},juist,{vastBron:'acm',vastPlus:va.breakEvenPlus})),'2026-03-01','2026-03-31',cache,prijzen);tot(oa.vast.bespaard,0,'omslagpunt ACM');
 // Over de jaardag heen (5 maart): 1 t/m 4 maart rekenen met maart 2025 (EB 2025), 5 t/m 10 maart met maart 2026 (EB 2026).
 c.cfg.start=new Date('2025-03-05T00:00:00');
 const v2=vergelijk(acm,'2026-03-01','2026-03-31',cache,prijzen);
 const e1=vergelijk(settings({rates},Object.assign({},juist,{vastBron:'eigen',tarief:0.27,tariefJaar:'2025'})),'2026-03-01','2026-03-31',cache,prijzen);
 const e2=vergelijk(settings({rates},Object.assign({},juist,{vastBron:'eigen',tarief:0.239,tariefJaar:'2026'})),'2026-03-01','2026-03-31',cache,prijzen);
 v2.dagen.forEach((x,i)=>tot(x.vast,(x.key<'2026-03-05'?e1:e2).dagen[i].vast,'per contractjaar: '+x.key,1e-9));
 assert(v2.dagen.some(x=>x.key<'2026-03-05')&&v2.dagen.some(x=>x.key>='2026-03-05'),'beide contractjaren in de test');
 // 2 jaar of langer vast (acm2): om de twee jaar verlengd, met de eigen reeks van de ACM.
 c.cfg.start=new Date('2025-03-05T00:00:00');
 let b=c.beOvVastAcm('2026-03-01','acm2');assert.equal(b.begin,'2025-03-05');assert.equal(b.eind,'2027-03-04');assert.equal(b.gebruikt,'2025-03');assert.equal(b.tarief,0.27);assert.equal(b.twee,true);
 assert.equal(c.beOvVastAcm('2027-03-04','acm2').gebruikt,'2025-03','laatste dag van de twee jaar');
 b=c.beOvVastAcm('2027-03-05','acm2');assert.equal(b.begin,'2027-03-05');assert.equal(b.gebruikt,'2026-12','verlengd na twee jaar; na de tabel de nieuwste maand');assert.equal(b.buiten,'later');
 assert.equal(c.beOvVastAcm('2026-03-10','acm').gebruikt,'2026-03','1 jaar vast verlengt wel op 5 maart 2026');
 assert.equal(Object.keys(c.BE_VAST_ACM2).length,24);for(const m of Object.keys(c.BE_VAST_ACM2))assert(c.BE_VAST_ACM2[m]>0.2&&c.BE_VAST_ACM2[m]<0.4&&c.BE_VAST_ACM[m]>0,'tabel 2 '+m);
 const acm2=settings({rates},Object.assign({},juist,{vastBron:'acm2'}));
 tot(c.beOvCmpKaal(acm2,'2026-03-20'),0.27-EB25*1.21,'2 jaar: ook na de jaardag het tarief van maart 2025',1e-12);
 // Over de jaardag heen blijft 2 jaar vast op maart 2025 staan; 1 jaar vast gaat naar maart 2026.
 const v3=vergelijk(acm2,'2026-03-01','2026-03-31',cache,prijzen);
 v3.dagen.forEach((x,i)=>tot(x.vast,e1.dagen[i].vast,'2 jaar vast: '+x.key,1e-9));
 // De andere looptijd staat er ter vergelijking bij, in beide richtingen.
 tot(v3.altVast.totaal,v2.vast.totaal,'bij 2 jaar: wat 1 jaar had gekost',1e-9);assert.equal(v3.altVast.bron,'acm');
 tot(v2.altVast.totaal,v3.vast.totaal,'bij 1 jaar: wat 2 jaar had gekost',1e-9);assert.equal(v2.altVast.bron,'acm2');tot(v2.altVast.bespaard,v3.vast.bespaard,'en het verschil door de accu',1e-9);
 assert.equal(e1.altVast,undefined,'bij een eigen tarief geen andere looptijd');
 const p3=nette(c.beOvPaneelHtml(v3,acm2,ctx()));
 assert(p3.includes('contract van twee jaar vanaf '+c.beOvDagTekst('2025-03-05')+' 2025: ACM-mediaan 2 jaar of langer vast van maart 2025, € 0,270'),'uitleg 2 jaar');
 assert(p3.includes('Na twee jaar verleng je'));
 // Beide looptijden hebben een eigen tegel, altijd eerst 1 jaar en dan 2 jaar; de gekozen looptijd bepaalt de rest.
 const p2=nette(c.beOvPaneelHtml(v2,acm,ctx()));
 for(const [pan,v,gekozen] of [[p3,v3,'2 jaar vast'],[p2,v2,'1 jaar vast']]){
  assert(pan.includes('<div class="summary za-tegels za-vier">'),'vier tegels');
  const i1=pan.indexOf('<small>Zonder accu · 1 jaar vast</small>'),i2=pan.indexOf('<small>Zonder accu · 2 jaar vast</small>'),id=pan.indexOf('<small>Zonder accu · dynamisch contract</small>');
  assert(i1>0&&i2>i1&&id>i2,'volgorde: 1 jaar, 2 jaar, dynamisch');assert(!pan.includes('<small>Zonder accu · vast contract</small>'));
  assert(pan.includes('De grafiek en de tabellen hieronder rekenen met '+gekozen+';'));assert(!pan.includes(' in plaats van 1 jaar vast')&&!pan.includes(' in plaats van 2 jaar of langer vast'),'de losse regel is weg');
  const eigenTegel=gekozen==='1 jaar vast'?i1:i2,anderTegel=gekozen==='1 jaar vast'?i2:i1;
  assert(pan.slice(eigenTegel,eigenTegel+200).includes('<strong>'+nette(c.beOvKostenTekst(v.vast.totaal))+'</strong>'),'de gekozen looptijd: '+gekozen);
  assert(pan.slice(anderTegel,anderTegel+200).includes('<strong>'+nette(c.beOvKostenTekst(v.altVast.totaal))+'</strong>'),'de andere looptijd');
 }
 assert(p3.includes('2 jaar of langer vast, afgesloten '+c.beOvDagTekst('2025-03-05')+' 2025 voor € 0,270</small>')&&p3.includes('1 jaar vast, afgesloten '+c.beOvDagTekst('2025-03-05')+' 2025 voor € 0,270 en '+c.beOvDagTekst('2026-03-05')+' 2026 voor € 0,239</small>'),'onder elke tegel zijn eigen contract');
 // Met een eigen tarief blijft het bij één tegel "vast contract".
 const pe=nette(c.beOvPaneelHtml(e1,settings({rates},Object.assign({},juist,{vastBron:'eigen',tarief:0.27,tariefJaar:'2025'})),ctx()));
 assert(pe.includes('<div class="summary za-tegels">')&&pe.includes('<small>Zonder accu · vast contract</small>')&&!pe.includes('rekenen met'));
 c.cfg.start=oudStart;
}
// Inlezen: wie vóór 7.9 een eigen tarief had, houdt dat; wie de standaard had, krijgt de ACM-mediaan.
assert.equal(c.beOvCompareLees({}).vastBron,'acm');assert.equal(c.beOvCompareLees({versie:2,tarief:0.3}).vastBron,'eigen');
assert.equal(c.beOvCompareLees({versie:2,tarief:0.314,tariefJaar:'2027'}).vastBron,'acm');assert.equal(c.beOvCompareLees({versie:2,tarief:0.314,tariefJaar:'2026'}).vastBron,'eigen');
assert.equal(c.beOvCompareLees({versie:2,vastBron:'eigen'}).vastBron,'eigen');assert.equal(c.beOvCompareLees({versie:2,vastBron:'acm',tarief:0.3}).vastBron,'acm');assert.equal(c.beOvCompareLees({versie:2,vastBron:'x'}).vastBron,'acm');assert.equal(c.beOvCompareLees({versie:2,vastBron:'acm2',tarief:0.3}).vastBron,'acm2');
assert.equal(c.beOvCompareLees({tarief:0.3}).vastBron,'acm','een testversie zonder versie 2 vervalt: de standaard');
// 7.9: de correctie thuisbatterij en de accu voor het beste plan bij het inlezen. Een uitgezette correctie blijft uit:
// dat is een keuze, geen ontbrekend veld. Alleen wat ontbreekt of geen aan/uit is, krijgt de standaard: aan, factor
// 1,1, laagste lading 5%, capaciteit en vermogen leeg.
assert.equal(c.beOvCompareLees({versie:2,ebCorrectie:false}).ebCorrectie,false,'uitgezet blijft uit');assert.equal(c.beOvCompareLees({versie:2,ebCorrectie:true}).ebCorrectie,true);
for(const geen of [undefined,null,0,'','nee','false'])assert.equal(c.beOvCompareLees({versie:2,ebCorrectie:geen}).ebCorrectie,true,'geen aan/uit: de standaard ('+geen+')');
assert.equal(c.beOvCompareLees({ebCorrectie:false}).ebCorrectie,true,'een testversie zonder versie 2 vervalt: de standaard');
cmp=c.beOvCompareLees({versie:2,ebCorrectie:false,corrFactor:1.25,accuKwh:48.2,accuKw:12,accuMin:10});
assert.equal(cmp.corrFactor,1.25);assert.equal(cmp.accuKwh,48.2);assert.equal(cmp.accuKw,12);assert.equal(cmp.accuMin,10);
cmp=c.beOvCompareLees({versie:2,tarief:0.3});
assert.equal(cmp.ebCorrectie,true,'bewaard door 7.6 t/m 7.8, zonder deze velden: aan');assert.equal(cmp.corrFactor,1.1);assert.equal(cmp.accuMin,5);assert.equal(cmp.accuKwh,undefined);assert.equal(cmp.accuKw,undefined);
// Hetzelfde via de opslag van de browser: een tweede context leest bij het laden wat 7.9 bewaarde. Na herladen staat
// de correctie nog uit; zonder bewaarde instellingen staat ze aan.
for(const [bewaard,aan,factor,kwh] of [[{schema:2,salderen:true,compare:{versie:2,vastBron:'acm',ebCorrectie:false,corrFactor:1.25,accuKwh:48.2,accuKw:12,accuMin:10}},false,1.25,48.2],[null,true,1.1,undefined]]){
 const opslag2=new Opslag();if(bewaard)opslag2.setItem('be_overzicht_settings_v1',JSON.stringify(bewaard));
 const c2={localStorage:opslag2,LEV_DAG:0.21839,TRA_DAG:1.30365,EB_JAAR:{'2026':EB,'2027':EB27},VER_JAAR:{'2026':519.80},NET_JAAR:{'2026':1.30365}};
 vm.createContext(c2);vm.runInContext(between('  var beOvDefault = {','  function beOvNormalize(')+';this.beOvSettings=beOvSettings;',c2);
 assert.equal(c2.beOvSettings.compare.ebCorrectie,aan,'correctie na het laden');assert.equal(c2.beOvSettings.compare.corrFactor,factor);assert.equal(c2.beOvSettings.compare.accuKwh,kwh);
 assert.equal(c2.beOvSettings.compare.vastBron,'acm');assert.equal(c2.beOvSettings.compare.accuMin,bewaard?10:5);
}
// Selectie: eerste, laatste, enige dag; buiten de data niets.
assert.equal(vergelijk(s,'2026-03-01','2026-03-01',cache,prijzen).days,1);assert.equal(vergelijk(s,'2026-03-10','2026-03-31',cache,prijzen).days,1);
v=vergelijk(s,'2026-04-01','2026-04-30',cache,prijzen);assert.equal(v.days,0);assert.equal(v.vast,null);assert.equal(v.dyn,null);assert.equal(v.met,null);assert.equal(v.breakEven,null);assert.deepEqual(plat(v.dagen),[]);assert.equal(v.verliesGemeten,null);assert.equal(v.alt,null);assert.equal(v.metingVerdacht,false);
v=vergelijk(s,'2026-03-01','2026-03-31',{},prijzen);assert.equal(v.days,0,'zonder kwartierdata geen vergelijking');
assert.equal(vergelijk(s,'2026-03-01','2026-03-31',undefined,prijzen).days,0,'ontbrekende cache');
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,[]);assert.equal(v.days,0);
// Eén dag zonder prijs: vast blijft, dynamisch wacht, en dat wordt gemeld.
const gat=Object.assign({},prijzen);delete gat['2026-03-05'];
v=vergelijk(s,'2026-03-01','2026-03-31',cache,gat);assert.equal(v.days,10);assert.equal(v.dyn,null);assert.equal(v.prijsOntbreekt,1);assert(v.vast.bespaard!==null);assert.equal(v.dagen[4].dyn,null);assert(v.dagen[4].vast>0);
v=vergelijk(s,'2026-03-01','2026-03-31',cache,{});assert.equal(v.dyn,null);assert.equal(v.prijsOntbreekt,10);
// Onbekend EB-tarief is geen nul.
v=vergelijk(settings({rates:{}},juist),'2026-03-01','2026-03-31',cache,prijzen);assert.equal(v.vast,null);assert.equal(v.dyn,null);assert.equal(v.met,null);assert.equal(v.breakEven,null);
// Terugleverkosten gelden over alle teruglevering, ook het gesaldeerde deel.
v=vergelijk(settings(null,Object.assign({},juist,{feedCost:{'2026':0.13}})),'2026-03-01','2026-03-31',cache,prijzen);tot(v.vast.stroom,basis+EXP*0.13,'terugleverkosten over alles');tot(v.vast.terugKosten,EXP*0.13,'apart zichtbaar');tot(v.vast.terug,EXP*KAAL,'de teruglevering zelf blijft');
// Het huis zonder accu saldeert tot 2027 altijd volledig: de salderingsinstellingen horen bij het Balans-contract
// en raken alleen de kolom met accu.
const dynBasis=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen).dyn.stroom,metBasis=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen).met.stroom;
for(const anders of [{salderen:false},{eligible:0},{eligible:40,eligibleConfirmed:true}]){
 o=vergelijk(settings(anders,juist),'2026-03-01','2026-03-31',cache,prijzen);tot(o.vast.stroom,basis,'vast ongewijzigd bij '+JSON.stringify(anders));tot(o.dyn.stroom,dynBasis,'dynamisch ongewijzigd');}
o=vergelijk(settings({salderen:false},juist),'2026-03-01','2026-03-31',cache,prijzen);assert(o.met.stroom>metBasis+0.5,'met accu zonder saldering: duurder');
// De opslag van de dynamische leverancier bij teruglevering: erbij, eraf of niet.
v=vergelijk(settings(null,Object.assign({},juist,{dynFeeTerug:'bij'})),'2026-03-01','2026-03-31',cache,prijzen);tot(v.dyn.stroom,(IMP-EXP)*(0.121+0.02+EBB),'opslag ook terug: gesaldeerde kWh is evenveel waard als afname');
v=vergelijk(settings(null,Object.assign({},juist,{dynFeeTerug:'geen'})),'2026-03-01','2026-03-31',cache,prijzen);tot(v.dyn.stroom,IMP*(0.121+0.02)-EXP*0.121+(IMP-EXP)*EBB,'geen opslag op teruglevering');
v=vergelijk(settings(null,Object.assign({},juist,{dynFeeTerug:undefined})),'2026-03-01','2026-03-31',cache,prijzen);tot(v.dyn.stroom,(IMP-EXP)*(0.121+0.02+EBB),'zonder keuze: erbij');
// Per uur of per kwartier afrekenen: met een prijs die binnen het uur wisselt geeft dat een ander bedrag.
const zaag={};Object.keys(prijzen).forEach(k=>{zaag[k]={t:start(k),p:Array.from({length:96},(_,n)=>n%4===0?20000:10000)};});
const pieken={},piekRows=[];for(let n=1;n<=3;n++){const k='2026-03-0'+n;pieken[k]=c.beOvKwartierDag(bron(k,Array.from({length:96},(_,i)=>i%4===0?[0.4,0,0,0,0.4,0]:[0,0,0,0,0,0])),k);piekRows.push(dag(k,12,1));}
v=vergelijk(settings(),'2026-03-01','2026-03-03',pieken,zaag,piekRows);tot(v.dyn.stroom,3*9.6*(0.2*1.21+0.02+EBB),'per kwartier: alles in het dure kwartier');
v=vergelijk(settings(null,{dynUur:true}),'2026-03-01','2026-03-03',pieken,zaag,piekRows);tot(v.dyn.stroom,3*9.6*(0.125*1.21+0.02+EBB),'per uur: uurgemiddelde 0,125');
// Zonder btw en EB: kale bedragen.
v=vergelijk(settings({vat:false,tax:false},juist),'2026-03-01','2026-03-31',cache,prijzen);
tot(v.vast.stroom,(IMP-EXP)*KAAL/1.21,'vast kaal');tot(v.dyn.stroom,IMP*(0.1+0.02/1.21)-EXP*(0.1-0.02/1.21),'dynamisch kaal');tot(v.vast.vast,10*0.25/1.21,'vaste levering excl. btw');
// Voordeel volgens Balans: alleen als elke dag een getal heeft.
const metBalans=rows.map(r=>Object.assign({},r,{balansVast:1.5,balansDynamisch:r.key==='2026-03-04'?null:0.5}));
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,metBalans);tot(v.balansVast,15,'som over dezelfde dagen');assert.equal(v.balansDyn,null,'één dag zonder getal: geen som');
assert.equal(vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen).balansVast,null);
// Vandaag en later tellen niet mee, ook niet als er kwartierdata staat.
assert.equal(vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,null,'2026-03-10').days,9);assert.equal(vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,null,'2026-03-01').days,0);
// aFRR- en dealvergoeding worden opgeteld en gemeld, niet verrekend.
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,rows.map(r=>Object.assign({},r,{afrrVergoeding:r.key==='2026-03-02'?1.25:0})));tot(v.afrr,1.25,'som');
tot(v.met.stroom,metBasis,'niet in de kosten');
// Gouden afrekeningen, met de hand uitgerekend. Vattenfall 2027 (aanbod december 2026): 1.000 kWh afname en 400 kWh
// teruglevering kosten 1.000 × 0,3140 − 400 × (0,0858 − 0,0453) = € 297,80.
(function(){
 const uurSom=a=>Array.from({length:24},(_,u)=>a[u*4]+a[u*4+1]+a[u*4+2]+a[u*4+3]),nul=Array(24).fill(0);
 function huis(k,afnameWh,terugWh,zomer){const l=Array.from({length:96},(_,q)=>q<40?afnameWh/40:0),z=Array.from({length:96},(_,q)=>q>=48&&q<88?terugWh/40:0);
  return {t:start(k,zomer),l,s:z,w:uurSom(l).map((x,u)=>x-uurSom(z)[u]),c:nul,k:nul,d:nul,z:true};}
 const aanbod={idleW:0,rte:96.5,pvEff:100,tarief:0.3140,tariefJaar:'2027',day:8.99*12/365,feed:{'2026':0.0858,'2027':0.0858},feedCost:{'2026':0.123,'2027':0.0453},dynFee:0.0182,dynFeeTerug:'bij',dynDay:7*12/365};
 const kw={'2027-02-01':huis('2027-02-01',1000000,400000),'2026-06-01':huis('2026-06-01',1000000,400000,true)},pr={'2027-02-01':{t:start('2027-02-01'),p:Array(96).fill(8000)},'2026-06-01':{t:start('2026-06-01',true),p:Array(96).fill(8000)}};
 let g=vergelijk(settings(null,aanbod),'2027-02-01','2027-02-01',kw,pr,[dag('2027-02-01',1200,100)]);
 tot(g.vast.stroom,297.80,'Vattenfall 2027',1e-6);tot(g.vast.levering+g.vast.eb,314.00,'afname all-in',1e-6);tot(g.vast.terug,400*0.0858,'vergoeding',1e-6);tot(g.vast.terugKosten,400*0.0453,'terugleverkosten',1e-6);tot(g.vast.vast,8.99*12/365,'vaste levering per dag',1e-9);
 // Frank Energie 2027 bij een beursprijs van € 0,08: afname 0,08 × 1,21 + 0,0182 + 0,1065, teruglevering 0,08 + 0,0182 zonder btw.
 tot(g.dyn.stroom,1000*(0.08*1.21+0.0182+EB27*1.21)-400*(0.08+0.0182),'Frank 2027',1e-6);
 // 2026, met saldering. Vattenfall: (1.000 − 400) × (0,2075 + 0,1108) + 400 × 0,123 terugleverkosten. Een dag in 2026
 // kost per kWh de energiebelasting van 2026, ook al noemt het aanbod die van 2027.
 g=vergelijk(settings(null,aanbod),'2026-06-01','2026-06-01',kw,pr,[dag('2026-06-01',1200,100)]);
 const kaal=0.3140-EB27*1.21;tot(g.vast.stroom,600*(kaal+EBB)+400*0.123,'Vattenfall 2026',1e-6);tot((g.vast.levering+g.vast.eb-g.vast.terug)/600,0.2075+0.1108,'€ 0,318 per kWh in 2026',1e-3);
 // Frank 2026: een gesaldeerde kWh terug is evenveel waard als een kWh afname in hetzelfde kwartier.
 tot(g.dyn.stroom,600*(0.08*1.21+0.0182+EBB),'Frank 2026',1e-6);
})();

// 5b. De drie rekenwijzen.
// 'net' en 'model' met de juiste waarden geven hetzelfde als 'omvormer'; met 150 W en 85% lijkt het huis zuiniger.
const sNet=settings(null,Object.assign({},juist,{meting:'net'})),sModel=settings(null,Object.assign({},juist,{verlies:'model'}));
let vNet=vergelijk(sNet,'2026-03-01','2026-03-31',cache,prijzen);assert.equal(vNet.meting,'net');assert.equal(vNet.metingTerugval,false);assert.equal(vNet.alt,null,'bij net is er geen andere aanname');
tot(vNet.vast.imp,IMP,'net: afname',0.02);tot(vNet.vast.exp,EXP,'net: teruglevering',0.02);tot(vNet.verliesKwh,vNet.verliesModel,'net: het model telt');tot(vNet.verliesGemeten,10*omv.verliesGemeten,'gemeten blijft zichtbaar');
assert.equal(vNet.zonOngecorrigeerd,0,'alleen als de zon meetelt');
let vModel=vergelijk(sModel,'2026-03-01','2026-03-31',cache,prijzen);assert.equal(vModel.meting,'model');tot(vModel.vast.imp,IMP,'model: afname',0.02);tot(vModel.vast.exp,EXP,'model: teruglevering',0.02);tot(vModel.verliesKwh,vModel.verliesModel,'model: het model telt');
v=vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen);
// De andere verliesaanname staat ernaast, over dezelfde dagen.
assert.equal(v.alt.meting,'model');tot(v.alt.vast,vModel.vast.bespaard,'alt = de vergelijking met het model');tot(v.alt.dyn,vModel.dyn.bespaard,'alt dynamisch');
assert.equal(vModel.alt.meting,'omvormer');tot(vModel.alt.vast,v.vast.bespaard,'en omgekeerd');
const sRuimModel=settings(null,{verlies:'model',idleW:150,rte:85,pvEff:97}),sRuim=settings(null,{idleW:150,rte:85,pvEff:97}),sRuimNet=settings(null,{meting:'net',idleW:150,rte:85,pvEff:97});
const vRuim=vergelijk(sRuimModel,'2026-03-01','2026-03-31',cache,prijzen),vMeting=vergelijk(sRuim,'2026-03-01','2026-03-31',cache,prijzen),vRuimNet=vergelijk(sRuimNet,'2026-03-01','2026-03-31',cache,prijzen);
assert(vRuim.vast.imp<IMP-10,'te veel verlies afgetrokken');assert(vRuim.vast.bespaard<vMeting.vast.bespaard-1,'en dus minder bespaard met accu');
tot(vRuim.vast.imp-vRuim.vast.exp,IMP-EXP-(vRuim.verliesModel-vRuim.verliesGemeten),'model: net − accu − modelverlies',0.03);
tot(vMeting.alt.vast,vRuim.vast.bespaard,'bij de meting staat het model ernaast');tot(vRuim.alt.vast,vMeting.vast.bespaard,'bij het model de meting');
tot(vRuimNet.vast.imp-vRuimNet.vast.exp,vRuim.vast.imp-vRuim.vast.exp,'net en model: zelfde totaal',0.03);
// Bij 'omvormer' veranderen stilstand en rendement de kosten niet; het rendement van de zonne-omvormer wel.
tot(vMeting.vast.totaal,v.vast.totaal,'omvormer: stilstand en rendement doen er niet toe');tot(vMeting.dyn.totaal,v.dyn.totaal,'ook dynamisch niet');assert(vMeting.verliesModel>v.verliesModel+15,'het model zelf verandert wel');tot(vMeting.verliesGemeten,v.verliesGemeten,'gemeten blijft');
o=vergelijk(settings(null,{idleW:IDLE,rte:RTE,pvEff:100}),'2026-03-01','2026-03-31',cache,prijzen);tot(o.vast.exp-v.vast.exp,10*3.2*0.03,'zon op 100%: 3% meer teruglevering');
// Zon nog niet op het dagtotaal gecorrigeerd: geteld en gemeld.
assert.equal(v.zonOngecorrigeerd,10,'geen dagtotalen opgegeven');assert.equal(vModel.zonOngecorrigeerd,10);
const gecorr={};Object.keys(cache).forEach(k=>{gecorr[k]=Object.assign({},cache[k],{z:true});});assert.equal(vergelijk(s,'2026-03-01','2026-03-31',gecorr,prijzen).zonOngecorrigeerd,0);
// Panelen buiten de omvormer maar toch 'omvormer' gekozen: het gemeten verlies is over het geheel negatief en dat wordt gemeld.
for(const st of [s,sModel]){v=vergelijk(st,'2026-03-01','2026-03-31',cacheBuiten,prijzen);assert.equal(v.days,10);assert.equal(v.afwijkend,0);assert.equal(v.metingVerdacht,true);assert(v.verliesGemeten<-5);}
// Is elke dag onaannemelijk (hier 3 kWh negatief verlies per dag), dan blijft er niets over; geen stille terugval op 'net'.
const alleGek={};Object.keys(cacheOmv).forEach(k=>{alleGek[k]=metVerlies(-3,cacheOmv[k]);});
for(const st of [s,sModel]){v=vergelijk(st,'2026-03-01','2026-03-31',alleGek,prijzen);assert.equal(v.days,0);assert.equal(v.afwijkend,10);assert.equal(v.metingVerdacht,true);assert.equal(v.metingTerugval,false,'geen stille terugval: de gebruiker kiest zelf');assert.equal(v.vast,null);assert.equal(v.meting,st===s?'omvormer':'model');}
assert.equal(vergelijk(sNet,'2026-03-01','2026-03-31',cacheBuiten,prijzen).metingVerdacht,false,'bij net hoort dat zo');assert.equal(vergelijk(sNet,'2026-03-01','2026-03-31',cacheBuiten,prijzen).days,10);
// Eén dag met een onaannemelijke meting (een teller die niet klopt) valt af en wordt gemeld; de rest blijft.
const eenGek=Object.assign({},cacheOmv,{'2026-03-04':metVerlies(31,cacheOmv['2026-03-04'])});
for(const st of [s,sModel]){v=vergelijk(st,'2026-03-01','2026-03-31',eenGek,prijzen);assert.equal(v.days,9);assert.equal(v.afwijkend,1);assert.equal(v.metingVerdacht,false);tot(v.vast.imp,9*8.8,'negen dagen',0.02);assert.equal(v.dagen.some(x=>x.key==='2026-03-04'),false);tot(v.met.imp,9*12,'ook met accu negen dagen');}
v=vergelijk(sNet,'2026-03-01','2026-03-31',eenGek,prijzen);assert.equal(v.days,10,'net gebruikt het verbruik niet');assert.equal(v.afwijkend,0);
// Drie of meer zulke dagen en minstens 30%: waarschijnlijk klopt de aansluiting niet.
const drieGek=Object.assign({},cacheOmv);['2026-03-02','2026-03-04','2026-03-06'].forEach(k=>{drieGek[k]=metVerlies(31,cacheOmv[k]);});
v=vergelijk(s,'2026-03-01','2026-03-31',drieGek,prijzen);assert.equal(v.days,7);assert.equal(v.afwijkend,3);assert.equal(v.metingVerdacht,true);
const tweeGek=Object.assign({},cacheOmv);['2026-03-02','2026-03-04'].forEach(k=>{tweeGek[k]=metVerlies(31,cacheOmv[k]);});assert.equal(vergelijk(s,'2026-03-01','2026-03-31',tweeGek,prijzen).metingVerdacht,false,'twee dagen is geen patroon');
// Een dag zonder verbruikswaarde valt af en wordt gemeld; de andere dagen blijven exact.
const zonderL=Object.assign({},cacheOmv,{'2026-03-05':Object.assign({},cacheOmv['2026-03-05'],{l:null})});
v=vergelijk(s,'2026-03-01','2026-03-31',zonderL,prijzen);assert.equal(v.meting,'omvormer');assert.equal(v.metingTerugval,false);assert.equal(v.days,9);assert.equal(v.zonderVerbruik,1);assert.equal(v.afwijkend,0);tot(v.vast.imp,9*8.8,'negen dagen');
// Zo'n dag buiten de selectie raakt de selectie niet.
v=vergelijk(s,'2026-03-06','2026-03-31',zonderL,prijzen);assert.equal(v.meting,'omvormer');assert.equal(v.zonderVerbruik,0);assert.equal(v.days,5);
// Geen enkele dag in de selectie met verbruik: dan voor alle dagen 'net', en dat wordt gemeld.
const geenL={};Object.keys(cacheOmv).forEach(k=>{geenL[k]=Object.assign({},cacheOmv[k],{l:null});});
for(const st of [s,sModel]){v=vergelijk(st,'2026-03-01','2026-03-31',geenL,prijzen);assert.equal(v.meting,'net');assert.equal(v.metingTerugval,true);assert.equal(v.days,10);assert.equal(v.zonderVerbruik,0);assert.equal(v.verliesGemeten,null);tot(v.verliesKwh,v.verliesModel,'terugval: model');assert.equal(v.alt,null);assert.equal(v.verbruik,null);assert.equal(v.vast.perKwh,null);}
v=vergelijk(sNet,'2026-03-01','2026-03-31',zonderL,prijzen);assert.equal(v.metingTerugval,false,'zelf gekozen is geen terugval');assert.equal(v.zonderVerbruik,0);assert.equal(v.verliesGemeten,null,'niet elke dag gemeten: geen som');
// Over het geheel te veel of negatief verlies, zonder dat losse dagen buiten de grenzen vallen: ook verdacht.
function alleVerlies(perDag){const u={};Object.keys(cacheOmv).forEach(k=>{const e=metVerlies(perDag,cacheOmv[k]);e.c=e.c.map((x,n)=>n<2?15000:0);e.d=e.d.map(()=>0);u[k]=e;});return u;}
for(const [a,b] of [['2026-03-01','2026-03-31'],['2026-03-01','2026-03-01']]){
 v=vergelijk(s,a,b,alleVerlies(2.1+0.09*30),prijzen);assert.equal(v.metingVerdacht,false,'realistisch '+a+' '+b);tot(v.verliesPerDag,4.8,'verlies per dag',1e-3);assert.equal(v.afwijkend,0);}
v=vergelijk(s,'2026-03-01','2026-03-31',alleVerlies(-0.9),prijzen);assert.equal(v.afwijkend,0,'elke dag net binnen de grens');assert.equal(v.metingVerdacht,true,'maar samen duidelijk negatief');
assert.equal(vergelijk(sNet,'2026-03-01','2026-03-31',alleVerlies(-0.9),prijzen).metingVerdacht,false,'alleen als het verbruik wordt gebruikt');

// De uitkomst mag niet afhangen van welke andere dagen toevallig zijn opgehaald: alle kolommen salderen over
// dezelfde dagen. Winter: 14,4 kWh afname per dag, zomer: 2,4 afname en 16,8 teruglevering; de accu doet niets.
(function(){
 const jaar=[],kwJaar={},prJaar={};
 function vul(k,imp,exp){jaar.push(dag(k,imp,exp));const l=Array.from({length:96},(_,q)=>q<48?Math.round(imp*1000/48):0),z=Array.from({length:96},(_,q)=>q<48?0:Math.round(exp*1000/48));
  const uurSom=a=>Array.from({length:24},(_,u)=>a[u*4]+a[u*4+1]+a[u*4+2]+a[u*4+3]),nul=Array(24).fill(0);
  kwJaar[k]={t:start(k,k>='2026-03-29'),l,s:z,w:uurSom(l).map((x,u)=>x-uurSom(z)[u]),c:nul,k:nul,d:nul,z:true};prJaar[k]={t:kwJaar[k].t,p:Array(96).fill(10000)};}
 for(let n=1;n<=28;n++)vul('2026-02-'+String(n).padStart(2,'0'),14.4,0);
 for(let n=1;n<=31;n++)vul('2026-07-'+String(n).padStart(2,'0'),2.4,16.8);
 const st=settings(),alleenJuli=u=>Object.fromEntries(Object.entries(u).filter(([k])=>k>='2026-07'));
 const heel=vergelijk(st,'2026-07-01','2026-07-31',kwJaar,prJaar,jaar),deel=vergelijk(st,'2026-07-01','2026-07-31',alleenJuli(kwJaar),alleenJuli(prJaar),jaar),prijsDeel=vergelijk(st,'2026-07-01','2026-07-31',kwJaar,alleenJuli(prJaar),jaar);
 assert.equal(heel.days,31);assert.equal(deel.days,31);assert.equal(heel.contractOntbreekt,0);assert.equal(deel.contractOntbreekt,28);
 [heel,deel,prijsDeel].forEach(x=>{tot(x.vast.imp,x.met.imp,'zelfde afname');tot(x.vast.exp,x.met.exp,'zelfde teruglevering');});
 tot(deel.vast.stroom-deel.dyn.stroom,31*(2.4*KAAL-16.8*(KAAL/7+0.08*6/7))-31*(2.4*(0.121+0.02)-16.8*(0.1*(1.21/7+6/7)-0.02)),'alleen juli: 2,4 van 16,8 kWh gesaldeerd; de rest dynamisch zonder btw');
 // Welke prijzen er al zijn, verandert de vaste kolom en de kant met accu niet; het dynamische contract verschijnt
 // pas als ook de andere dagen van het contractjaar (die de saldering mee bepalen) een prijs hebben.
 tot(prijsDeel.vast.bespaard,heel.vast.bespaard,'vast hangt niet af van de prijzen');tot(prijsDeel.met.stroom,heel.met.stroom,'werkelijke kant ook niet');
 assert.equal(prijsDeel.dyn,null,'dynamisch wacht op februari');assert.equal(prijsDeel.prijsOntbreekt,28);assert.equal(prijsDeel.contractOntbreekt,0,'kwartierdata is er wel');
 assert.equal(prijsDeel.prijsDagen.length,59,'prijzen gevraagd voor het hele contractjaar');assert.equal(deel.prijsDagen.length,31);
 assert(Math.abs(heel.vast.bespaard-deel.vast.bespaard)>1,'het hele jaar ophalen verandert de saldering, en dat wordt gemeld via contractOntbreekt');
 // Terugleverkosten over alle teruglevering, ook al wordt maar een deel gesaldeerd.
 const kosten=vergelijk(settings(null,{feedCost:{'2026':0.10}}),'2026-07-01','2026-07-31',alleenJuli(kwJaar),alleenJuli(prJaar),jaar);tot(kosten.vast.stroom-deel.vast.stroom,31*16.8*0.10,'kosten over alles');
 // Het omslagpunt is alleen te geven als genoeg kWh tegen het tarief worden afgerekend: in juli wordt alle afname
 // weggesaldeerd (een hoger tarief maakt het vaste contract daar niet duurder), in februari niet.
 assert.equal(deel.breakEven,null,'alleen juli: geen omslagpunt');assert.equal(heel.breakEven,null,'juli binnen het hele jaar: ook niet');assert(vergelijk(st,'2026-02-01','2026-02-28',kwJaar,prJaar,jaar).breakEven>0,'februari: wel');
 // Beide methoden geven hier hetzelfde: geen accu, dus net − accu = verbruik − zon.
 const netto=vergelijk(settings(null,{meting:'net'}),'2026-07-01','2026-07-31',kwJaar,prJaar,jaar);tot(netto.vast.bespaard,heel.vast.bespaard,'methoden gelijk zonder accu');tot(heel.verliesGemeten,0,'geen verlies');
})();

// 6. Vanaf 2027: geen saldering; vergoeding min kosten is wat je per kWh overhoudt, zonder btw.
const kw27={'2027-02-01':Object.assign({},cacheOmv['2026-03-01'],{t:start('2027-02-01')})},pr27={'2027-02-01':{t:start('2027-02-01'),p:Array(96).fill(10000)}};
const r27=[dag('2027-02-01',12,1)],i1=IMP/10,e1=EXP/10;
v=vergelijk(s,'2027-02-01','2027-02-28',kw27,pr27,r27);
tot(v.vast.stroom,i1*(KAAL+EB27*1.21)-e1*0.04,'2027 vast: EB over alle afname, netto 4 cent terug');
tot(v.dyn.stroom,i1*(0.121+0.02+EB27*1.21)-e1*(0.1-0.02),'2027 dynamisch: teruglevering zonder btw, opslag blijft 2 cent');
tot(v.vast.terug,e1*0.09,'2027: vergoeding');tot(v.vast.terugKosten,e1*0.05,'2027: kosten');
tot(vergelijk(settings(null,Object.assign({},juist,{dynFeeTerug:'bij'})),'2027-02-01','2027-02-28',kw27,pr27,r27).dyn.stroom,i1*(0.121+0.02+EB27*1.21)-e1*(0.1+0.02),'2027 dynamisch: opslag erbij');
// Jaartarief: eigen jaar, anders het laatste eerdere, anders de standaard van dat jaar. Nooit een later jaar: de
// bedragen van 2027 (zonder saldering) gelden niet voor 2026.
const tarief={'2026':0.13,'2027':0.05,'2029':null},st7={'2026':0.123,'2027':0.0453};
assert.equal(c.beOvCmpJaar(tarief,'2026',st7),0.13);assert.equal(c.beOvCmpJaar(tarief,'2029',st7),0.05,'leeg jaar: het eerdere');assert.equal(c.beOvCmpJaar(tarief,'2025',st7),0.13,'vóór het eerste jaar: het vroegste bekende jaar');assert.equal(c.beOvCmpJaar({},'2025',st7),0.123);
assert.equal(c.beOvCmpJaar({'2026':0.13,'2027':null},'2027',st7),0.0453,'2027 leeg: de standaard van 2027, niet het bedrag met saldering van 2026');assert.equal(c.beOvCmpJaar({'2027':0.06},'2028',st7),0.06,'geen standaard voor 2028: het eerdere jaar');
assert.equal(c.beOvCmpJaar({'2026':null,'2027':0.05},'2026',st7),0.123,'2026 leeggemaakt: de standaard van 2026, niet 2027');assert.equal(c.beOvCmpJaar({'2027':0.05},'2026',st7),0.123);
assert.equal(c.beOvCmpJaar({},'2026',st7),0.123);assert.equal(c.beOvCmpJaar(undefined,'2028',st7),0.0453);assert.equal(c.beOvCmpJaar({},'2026'),0);assert.equal(c.beOvCmpJaar(st7,'2026',st7),0.123);
v=vergelijk(settings(null,Object.assign({},juist,{feedCost:{'2026':null,'2027':0.05}})),'2026-03-01','2026-03-31',cache,prijzen);tot(v.vast.terugKosten,EXP*0.123,'in de vergelijking: de standaard van 2026');

// 7. Opslag: per installatie een eigen sleutel; kapotte inhoud geeft een lege lijst.
opslag.setItem('be_zonder_accu_v4:demo','{}');
assert.equal(c.beOvKwartierSchrijf('demo',{'2026-03-01':cacheOmv['2026-03-01']}),true);
assert.deepEqual(Object.keys(c.beOvKwartierLees('demo')),['2026-03-01']);assert.deepEqual(Object.keys(c.beOvKwartierLees('ander')),[]);
assert.equal(c.beOvKwartierGeldig(c.beOvKwartierLees('demo')['2026-03-01']),true,'heen en terug door de opslag');
assert.equal(c.beOvKwartierSchrijf('ander',{'2026-03-05':{leeg:1}}),true);assert.deepEqual(Object.keys(c.beOvKwartierLees('demo')),['2026-03-01']);
assert.equal(c.beOvKwartierSchrijf('demo',{'2026-03-02':cacheOmv['2026-03-02']}),true);assert.deepEqual(Object.keys(c.beOvKwartierLees('demo')).sort(),['2026-03-01','2026-03-02'],'samenvoegen bij het schrijven');
// 7.9: met afname, teruglevering, laden en ontladen per kwartier (correctie thuisbatterij, beste plan) ongeveer 2 kB per dag.
assert(opslag.getItem('be_zonder_accu_v4:demo').length<4500,'twee dagen passen in 4,5 kB: '+opslag.getItem('be_zonder_accu_v4:demo').length);
opslag.setItem('be_zonder_accu_v4:demo','{kapot');assert.deepEqual(Object.keys(c.beOvKwartierLees('demo')),[]);
opslag.setItem('be_epex_historie_v1','{kapot');assert.deepEqual(plat(c.beOvPrijsLees()),{});
opslag.setItem('be_epex_historie_v1',JSON.stringify(prijzen));assert.equal(Object.keys(c.beOvPrijsLees()).length,Object.keys(prijzen).length);
const zet=opslag.setItem;opslag.setItem=()=>{throw Error('vol');};assert.equal(c.beOvKwartierSchrijf('demo',{}),false);delete opslag.setItem;assert.equal(opslag.setItem,zet);
// Prijzen vragen: Actueel (vandaag) en Financieel delen één lijst; elk vervangt alleen zijn eigen wens.
opslag.removeItem('be_epex_historie_vraag_v1');events.length=0;
const vraag=()=>JSON.parse(opslag.getItem('be_epex_historie_vraag_v1'));
c.beOvPrijsVraag('financieel',['2026-03-01','2026-04-01','2026-04-02'],prijzen);assert.deepEqual(vraag(),['2026-04-01','2026-04-02'],'wat er al is, wordt niet gevraagd');assert.deepEqual(events,['be-epex-historie-vraag']);
c.beOvPrijsVraag('actueel',['2026-05-05'],prijzen);assert.deepEqual(vraag(),['2026-05-05','2026-04-01','2026-04-02'],'vandaag eerst');assert.equal(events.length,2);
c.beOvPrijsVraag('actueel',['2026-05-05'],prijzen);assert.equal(events.length,2,'zelfde lijst: geen nieuw verzoek');
c.beOvPrijsVraag('financieel',['2026-04-02','2026-05-05','2026-04-02'],prijzen);assert.deepEqual(vraag(),['2026-05-05','2026-04-02'],'geen dubbele dagen');
c.beOvPrijsVraag('financieel',[],Object.assign({},prijzen,{'2026-05-05':{leeg:Date.now()}}));assert.deepEqual(vraag(),[],'net leeg teruggekomen: zes uur wachten');assert.equal(events.length,3,'een lege lijst is geen verzoek');
c.beOvPrijsVraag('actueel',['2026-05-05'],Object.assign({},prijzen,{'2026-05-05':{leeg:Date.now()-21600001}}));assert.deepEqual(vraag(),['2026-05-05'],'na zes uur opnieuw');
c.beOvPrijsVraag('actueel',undefined,undefined);assert.deepEqual(vraag(),[]);

// 8. Vandaag tot nu toe (Actueel), uit ruwe metingen in watt: {t, po, bo, l, p, g}.
const m0=start('2026-03-01'),uur=3600000,heleDag=m0+24*uur,tien=()=>0.1;
function monsters(f,stap=30000,van=m0,tot=heleDag){const r=[];for(let t=van;t<=tot;t+=stap)r.push(Object.assign({t},f((t-m0)/uur)));return r;}
// Constant 400 W verbruik: 9,6 kWh over de dag.
let va=c.beOvVandaag(monsters(()=>({l:400,p:0,g:0,bo:0,po:400})),m0,heleDag,settings(),tien);
tot(va.imp,9.6,'constante last');tot(va.exp,0,'geen teruglevering');assert.equal(va.deel,false);assert.equal(va.dekking,24*uur);assert.equal(va.meting,'omvormer');
tot(va.vast,9.6*(KAAL+EBB),'vast');tot(va.dyn,9.6*(0.121+0.02+EBB),'dynamisch');tot(va.voorraad,0,'accu stil');assert.equal(va.dynOntbreekt,0);assert.deepEqual(plat(va.laad),{});
// Deel van de dag: alleen tot nu, en nooit vóór het begin.
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0,po:400})),m0,m0+6*uur,settings(),tien);tot(va.imp,2.4,'zes uur');assert.equal(va.dekking,6*uur);assert.equal(va.deel,false);
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0,po:400}),30000,m0-uur,heleDag+uur),m0,heleDag,settings(),tien);tot(va.imp,9.6,'metingen buiten de dag tellen niet');
// Nulpunt binnen een interval: van +400 W naar −1200 W in vijf minuten. Afname ½ × 1/48 h × 0,4 kW, teruglevering ½ × 3/48 h × 1,2 kW.
va=c.beOvVandaag([{t:m0+12*uur,l:400,p:0,bo:0},{t:m0+12*uur+300000,l:400,p:1600,bo:0}],m0,heleDag,settings(),tien);
tot(va.imp,0.4/96,'afname tot het nulpunt',1e-9);tot(va.exp,3.6/96,'teruglevering erna',1e-9);assert.equal(va.deel,true,'vijf minuten is niet de hele dag');
tot(va.vast,(0.4/96-3.6/96)*(KAAL+EBB),'vóór 2027 telt teruglevering als gesaldeerd',1e-9);tot(va.dyn,0.4/96*(0.121+0.02+EBB)-3.6/96*(0.121-0.02+EBB),'dynamisch gesaldeerd',1e-9);
// Kwartiergrens binnen een interval: tien minuten 1200 W over de grens van 00:15, elk kwartier zijn eigen prijs.
const perKwartier=ms=>ms===m0?0.1:ms===m0+900000?0.3:null;
va=c.beOvVandaag([{t:m0+600000,l:1200,p:0,bo:0},{t:m0+900000,l:1200,p:0,bo:0},{t:m0+1200000,l:1200,p:0,bo:0}],m0,heleDag,settings(),perKwartier);
tot(va.imp,0.2,'tien minuten',1e-9);tot(va.dyn,0.1*(0.1*1.21+0.02+EBB)+0.1*(0.3*1.21+0.02+EBB),'elk deel tegen zijn kwartierprijs',1e-9);
va=c.beOvVandaag([{t:m0+600000,l:1200,p:0,bo:0},{t:m0+1200000-1,l:1200,p:0,bo:0}],m0,heleDag,settings(),perKwartier);tot(va.dyn,va.imp/2*(0.1*1.21+0.02+EBB)+va.imp/2*(0.3*1.21+0.02+EBB),'ook zonder meting op de grens',1e-6);
// Een ontbrekende prijs voor een kwartier met stroom: dynamisch onbekend, vast blijft. Zonder stroom telt het niet.
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0})),m0,heleDag,settings(),ms=>ms===m0+10*900000?null:0.1);assert.equal(va.dyn,null);assert.equal(va.dynOntbreekt,1);assert(va.vast>0);
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0}),1000,m0,m0+4*uur).filter(r=>r.t<=m0+2.5*uur||r.t>=m0+2.75*uur),m0,m0+4*uur,settings(),ms=>ms===m0+10*900000?null:0.1);
assert.equal(va.dynOntbreekt,0,'geen meting en dus geen stroom in het kwartier zonder prijs');assert(va.dyn>0);
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0})),m0,heleDag,settings(),null);assert.equal(va.dyn,null);assert.equal(va.dynOntbreekt,96);
// Gaten van meer dan vijf minuten tellen niet mee en worden gemeld.
const metGat=monsters(()=>({l:400,p:0,bo:0})).filter(r=>r.t<=m0+2*uur||r.t>=m0+3*uur);
va=c.beOvVandaag(metGat,m0,heleDag,settings(),tien);tot(va.imp,9.2,'een uur gat');assert.equal(va.deel,true);assert.equal(va.dekking,23*uur);
// 7.9: correctie thuisbatterij van vandaag: per kwartier min(afname, laden) en min(teruglevering, ontladen) uit po en bo.
va=c.beOvVandaag(monsters(u=>u<12?{l:400,p:0,bo:-2000,po:2400}:{l:400,p:0,bo:3000,po:-2600}),m0,heleDag,settings(),tien);tot(va.corr.laad,24,'geladen uit het net',0.1);tot(va.corr.ont,31.2,'ontladen naar het net',0.1);
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0})),m0,heleDag,settings(),tien);assert.equal(va.corr,null,'zonder netmeting geen correctie');
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0}),300000),m0,heleDag,settings(),tien);tot(va.imp,9.6,'precies vijf minuten tussen metingen telt');
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0}),300001,m0,m0+uur),m0,m0+uur,settings(),tien);tot(va.imp,0,'iets meer dan vijf minuten niet');assert.equal(va.dekking,0);assert.equal(va.vast,null);
// Ongesorteerd, dubbele tijd, kapotte of onvolledige rijen: overgeslagen.
const rommel=monsters(()=>({l:400,p:0,bo:0})).reverse().concat([null,{t:NaN,l:1,p:1},{t:m0+1000,l:null,p:0},{t:m0+2000,p:0},{t:m0+30000,l:400,p:0,bo:0}]);
va=c.beOvVandaag(rommel,m0,heleDag,settings(),tien);tot(va.imp,9.6,'rommel');
for(const leeg of [[],null,undefined,[{t:m0,l:400,p:0}]]){va=c.beOvVandaag(leeg,m0,heleDag,settings(),tien);assert.equal(va.dekking,0);assert.equal(va.vast,null);assert.equal(va.dyn,null);assert.equal(va.voorraad,null);assert.equal(va.imp,0);}
// Zon elders in huis (g) telt als opwek; het rendement van de zonne-omvormer geldt voor de zon op de omvormer.
va=c.beOvVandaag(monsters(()=>({l:400,p:1000,g:200,bo:0})),m0,m0+uur,settings(null,{pvEff:97}),tien);tot(va.exp,0.97+0.2-0.4,'zon op en buiten de omvormer');
va=c.beOvVandaag(monsters(()=>({l:400,p:1000,bo:0})),m0,m0+uur,settings(null,{pvEff:97}),tien);tot(va.exp,0.97-0.4,'zonder g-veld');
// De nagebootste installatie uit 3, nu als vermogens: alle rekenwijzen geven de dag van Financieel.
const ruw=monsters(h=>{const x=h<2?4000:0,y=h>=2&&h<3?2000:h>=23?800:0,zon=h>=12&&h<14?1600:0,L=400,dc=Math.max(0,zon-L);
 return {l:L,p:zon,g:0,bo:y-x-dc,po:L-(zon-dc)*ETA+x/E-y*E+IDLE};},1000);
const sDag=settings(null,juist),vDag=vergelijk(sDag,'2026-03-01','2026-03-01',cacheOmv,prijzen,[dag('2026-03-01',12,1)]);
va=c.beOvVandaag(ruw,m0,heleDag,sDag,tien);
tot(va.imp,8.8,'afname',0.01);tot(va.exp,8*(0.4*ETA-0.1),'teruglevering',0.01);tot(va.vast,vDag.vast.stroom,'vast: zelfde bedrag als Financieel voor die dag',0.01);tot(va.dyn,vDag.dyn.stroom,'dynamisch: idem',0.01);
tot(va.laden,8+2.4,'geladen aan de accuklemmen',0.01);tot(va.ontladen,2.8,'ontladen',0.01);tot(va.voorraad,(10.4-2.8/0.965)/E,'voorraad in ingekochte kWh',0.02);
// Wat de accu per kwartier laadde: 's nachts uit het net (1 kWh aan de klemmen = 1/0,95 ingekocht), 's middags uit de panelen.
tot(va.laad[m0].ac,1/E,'eerste kwartier uit het net',0.01);tot(va.laad[m0].dc,0,'niets uit de zon');tot(va.laad[m0+48*900000].dc,0.3,'12 uur: uit de panelen',0.01);tot(va.laad[m0+48*900000].ac,0,'en niets uit het net',1e-6);
tot(som(Object.values(va.laad).map(x=>x.ac)),8/E,'samen uit het net',0.02);tot(som(Object.values(va.laad).map(x=>x.dc)),2.4,'samen uit de panelen',0.02);
for(const [naam,extra] of [['net',{meting:'net'}],['model',{verlies:'model'}]]){const x=c.beOvVandaag(ruw,m0,heleDag,settings(null,Object.assign({},juist,extra)),tien);assert.equal(x.meting,naam);
 tot(x.imp,va.imp,naam+': zelfde afname',0.01);tot(x.exp,va.exp,naam+': zelfde teruglevering',0.01);tot(x.vast,va.vast,naam+': zelfde bedrag',0.01);tot(x.voorraad,va.voorraad,naam+': zelfde voorraad',1e-9);}
// Met 150 W en 85%: 'model' en 'net' trekken meer verlies af, 'omvormer' niet.
const ruimDag=c.beOvVandaag(ruw,m0,heleDag,settings(null,{verlies:'model',idleW:150,rte:85,pvEff:97}),tien);assert(ruimDag.imp<va.imp-1.5,'model met ruime waarden: minder afname');
tot(c.beOvVandaag(ruw,m0,heleDag,settings(null,{idleW:150,rte:85,pvEff:97}),tien).imp,va.imp,'omvormer: geen verschil',1e-9);
// 'net' en 'model' kunnen ook zonder verbruik en zon (panelen elders); 'omvormer' niet.
const kaalRuw=ruw.map(r=>({t:r.t,po:r.po,bo:r.bo}));
assert.equal(c.beOvVandaag(kaalRuw,m0,heleDag,sDag,tien).dekking,0);assert(c.beOvVandaag(kaalRuw,m0,heleDag,settings(null,Object.assign({},juist,{meting:'net'})),tien).dekking>0);
// Zonder accumeting geen voorraad, wel de rest.
va=c.beOvVandaag(monsters(()=>({l:400,p:0})),m0,heleDag,settings(),tien);assert.equal(va.voorraad,null);tot(va.imp,9.6,'zonder bo');assert.deepEqual(plat(va.laad),{});
// Per uur afgerekend: het uurgemiddelde van de vier kwartierprijzen. Last alleen in het eerste kwartier van elk uur.
const zaagPrijs=ms=>((ms-m0)/900000)%4===0?0.2:0.1,blok=monsters(h=>({l:(h%1)<0.25?1600:0,p:0,bo:0}),1000);
va=c.beOvVandaag(blok,m0,heleDag,settings(),zaagPrijs);tot(va.dyn,9.6*(0.2*1.21+0.02+EBB),'per kwartier: dure kwartier',0.01);
va=c.beOvVandaag(blok,m0,heleDag,settings(null,{dynUur:true}),zaagPrijs);tot(va.dyn,9.6*(0.125*1.21+0.02+EBB),'per uur: gemiddelde 0,125',0.01);
va=c.beOvVandaag(blok,m0,heleDag,settings(null,{dynUur:true}),ms=>ms===m0+3*900000?null:zaagPrijs(ms));assert.equal(va.dyn,null,'uurprijs onvolledig');assert.equal(va.dynOntbreekt,2,'het eerste uur: het blok en de overgang ervoor');
// Tarieven per kWh. Vóór 2027 saldeert het huis zonder accu altijd, wat het Balans-contract ook doet; vanaf 2027
// de vergoeding min kosten.
let tar=c.beOvCmpTarief(settings(null,{feedCost:{'2026':0.03}}),'2026');
tot(tar.vastAf,KAAL+EBB,'afname');tot(tar.vastTerug,KAAL+EBB-0.03,'gesaldeerd min terugleverkosten');tot(tar.dynAf(0.1),0.121+0.02+EBB,'dyn afname');tot(tar.dynTerug(0.1),0.121-0.02+EBB,'dyn terug');
tot(c.beOvCmpTarief(settings({salderen:false,eligible:0},{feedCost:{'2026':0.03}}),'2026').vastTerug,KAAL+EBB-0.03,'ongeacht het Balans-contract');
tot(c.beOvCmpTarief(settings(null,{dynFeeTerug:'bij'}),'2026').dynTerug(0.1),0.121+0.02+EBB,'opslag erbij: zelfde als afname');
tar=c.beOvCmpTarief(settings(null,{dynFeeTerug:'bij'}),'2027');tot(tar.vastAf,KAAL+EB27*1.21,'2027 afname');tot(tar.vastTerug,0.09-0.05,'2027: vergoeding min kosten');tot(tar.dynTerug(0.1),0.1+0.02,'2027: zonder btw, opslag erbij');
tot(c.beOvCmpTarief(settings(null,{dynFeeTerug:'geen'}),'2027').dynTerug(0.1),0.1,'2027: geen opslag');tot(c.beOvCmpTarief(settings(),'2027').dynTerug(0.1),0.1-0.02,'2027: opslag eraf');
assert.equal(c.beOvCmpTarief(settings({rates:{}}),'2026'),null);assert.equal(c.beOvCmpTarief(settings(null,{tarief:0.3,tariefJaar:'2031'}),'2026'),null);
// Het aanbod van december 2026 als rekenvoorbeeld: 1 kWh afnemen en terugleveren in 2026 en 2027.
const aanbodSt=settings(null,{tarief:0.3140,tariefJaar:'2027',feed:{'2026':0.0858,'2027':0.0858},feedCost:{'2026':0.123,'2027':0.0453},dynFee:0.0182,dynFeeTerug:'bij'});
tar=c.beOvCmpTarief(aanbodSt,'2027');tot(tar.vastAf,0.3140,'2027: € 0,3140',1e-12);tot(tar.vastTerug,0.0405,'2027: € 0,0405 terug',1e-12);
tar=c.beOvCmpTarief(aanbodSt,'2026');tot(tar.vastAf,0.3140+(EB-EB27)*1.21,'2026: € 0,3183',1e-12);tot(tar.vastAf,0.3183,'afgerond',1e-4);tot(tar.vastTerug,0.3183-0.123,'2026: gesaldeerd min terugleverkosten',1e-4);
// Een dag in 2027 gebruikt de regels van 2027; onbekende belasting geeft volumes zonder bedragen.
const m27=start('2027-02-01');
va=c.beOvVandaag([{t:m27,l:0,p:1200,bo:0},{t:m27+300000,l:0,p:1200,bo:0}],m27,m27+86400000,settings(),tien);tot(va.exp,0.1,'2027',1e-9);tot(va.vast,-0.1*(0.09-0.05),'2027 vast',1e-9);tot(va.dyn,-0.1*(0.1-0.02),'2027 dynamisch',1e-9);
va=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0})),m0,heleDag,settings({rates:{}}),tien);tot(va.imp,9.6,'volumes');assert.equal(va.vast,null);assert.equal(va.dyn,null);

// 8b. De dagstand: met accu tegenover zonder accu, met wat er nog in de accu zit tegen kostprijs.
// Met accu vandaag: 30 kWh afgenomen voor € 6,00 (incl. btw en opslag, zonder EB), 2 kWh teruggeleverd voor € 0,30.
const zaDag={dekking:1,vast:5,dyn:6,voorraad:10,laad:{}},metDag={imp:30,exp:2,inkoop:6,verkoop:0.3},gem=(6+30*EBB)/30;
let ds=c.beOvDagstand(zaDag,Object.assign({},metDag,{imp:0,inkoop:0}),settings(),'2026');assert.equal(ds.prijsBron,'vast');tot(ds.prijs,ds.tariefVast,'niets afgenomen: vast tarief');
ds=c.beOvDagstand(zaDag,metDag,settings(),'2026');
tot(ds.betaald,6+30*EBB-0.3-2*EBB,'betaald: EB over afname, EB terug over gesaldeerde teruglevering');tot(ds.prijs,gem,'zonder laadgegevens: gemiddelde all-in inkoopprijs');assert.equal(ds.prijsBron,'inkoop');
tot(ds.voorraadEur,10*ds.prijs,'tien ingekochte kWh nog in de accu');tot(ds.kosten,ds.betaald-ds.voorraadEur,'kosten van vandaag');
tot(ds.verschilVast,ds.kosten-5,'t.o.v. vast');tot(ds.verschilDyn,ds.kosten-6,'t.o.v. dynamisch');tot(ds.tariefVast,KAAL+EBB,'tarief');
// Met laadgegevens: de kostprijs is wat het laden kostte. 20 kWh uit het net in een kwartier van € 0,20, 5 kWh in
// een kwartier van € 0,40: gemiddeld € 0,24 per ingekochte kWh, niet het daggemiddelde.
const laadPrijs=ms=>ms===1000?{af:0.20,terug:0.05}:ms===2000?{af:0.40,terug:0.05}:null;
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:20,dc:0},2000:{ac:5,dc:0}}}),metDag,settings(),'2026',laadPrijs);tot(ds.prijs,(20*0.2+5*0.4)/25,'kostprijs van het laden');assert.equal(ds.prijsBron,'laden');tot(ds.voorraadEur,10*0.24,'voorraad tegen kostprijs');
// Lading uit de panelen kost wat terugleveren had opgebracht: 9,5 kWh aan de klemmen bij e = 1 en zon 100% is 9,5 × € 0,05.
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:0,dc:9.5}}}),metDag,settings(),'2026',laadPrijs);tot(ds.prijs,0.05,'zonnelading tegen de terugleverprijs');
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:0,dc:9.5}}}),metDag,settings(null,juist),'2026',laadPrijs);tot(ds.prijs,9.5*0.97*0.05/(9.5/E),'met omzetting: per ingekochte kWh');
// De kwartieren van één dag (voor de tabel "Per kwartier"): dezelfde uitwisseling en prijzen als beOvKwartierSom.
tot(c.beOvKwartierPrijzen(d,trap,false)[2],0.12,'kwartierprijs',1e-12);tot(c.beOvKwartierPrijzen(d,trap,true)[2],0.10,'uurgemiddelde',1e-12);assert.equal(c.beOvKwartierPrijzen(d,trap,true).length,96);
for(const geen of [null,{leeg:1},{t:d.t+900000,p:vlak.p},{t:d.t+1,p:vlak.p},{t:d.t,p:vlak.p.slice(0,95)},{t:d.t,p:vlak.p.map((p,n)=>n===7?null:p)}])assert.equal(c.beOvKwartierPrijzen(d,geen,false),null);
const tariefKw=c.beOvCmpTarief(settings(),'2026'),trapNeg={t:d.t,p:trap.p.map((p,n)=>n>=48&&n<56?-5000:p)};
for(const [m,uurprijs] of [['omvormer',false],['omvormer',true],['model',false],['net',false]]){
 const rijen=c.beOvDagKwartieren(d,JUIST,trapNeg,m,uurprijs,tariefKw),som=c.beOvKwartierSom(d,JUIST,trapNeg,m,uurprijs),naam=m+(uurprijs?' per uur':'');
 assert.equal(rijen.length,m==='net'?24:96,naam);assert.equal(rijen[0].t,d.t);assert.equal(rijen[1].t,d.t+(m==='net'?3600000:900000),naam+': begin van de rij');
 tot(rijen.reduce((t,k)=>t+k.imp,0),som.imp,naam+': afname',1e-9);tot(rijen.reduce((t,k)=>t+k.exp,0),som.exp,naam+': teruglevering',1e-9);
 tot(rijen.reduce((t,k)=>t+k.imp*k.kaal,0),som.koop,naam+': inkoop tegen de kale prijs',1e-9);tot(rijen.reduce((t,k)=>t+k.exp*k.kaal,0),som.verkoop,naam+': verkoop tegen de kale prijs',1e-9);
 rijen.forEach(k=>{tot(k.af,tariefKw.dynAf(k.kaal),naam+': afnameprijs',1e-12);tot(k.terug,tariefKw.dynTerug(k.kaal),naam+': terugleverprijs',1e-12);assert(k.imp>=0&&k.exp>=0&&!(k.imp>0&&k.exp>0),naam+': afname of teruglevering');});
 if(m==='net')assert(rijen.every(k=>k.pv===null),'net: geen opwek per rij');
 else{tot(rijen.reduce((t,k)=>t+k.pv,0),d.s.reduce((t,wh)=>t+wh,0)/1000*JUIST.pv,naam+': opwek tegen het rendement',1e-9);if(m==='omvormer')tot(rijen[50].imp-rijen[50].exp+rijen[50].pv,d.l[50]/1000,'omvormer: verbruik = afname − teruglevering + opwek',1e-9);}
}
assert.equal(c.beOvDagKwartieren(d,JUIST,trapNeg,'omvormer',false,tariefKw)[0].kaal,0.04);tot(c.beOvDagKwartieren(d,JUIST,trapNeg,'omvormer',true,tariefKw)[0].kaal,0.10,'per uur afgerekend',1e-12);tot(c.beOvDagKwartieren(d,JUIST,trapNeg,'net',false,tariefKw)[0].kaal,0.10,'net: altijd het uurgemiddelde',1e-12);
// Zonder prijzen of zonder tarief blijven de kWh staan; zonder bruikbare kwartierdata is er niets.
let kwLeeg=c.beOvDagKwartieren(d,JUIST,null,'omvormer',false,tariefKw);assert(kwLeeg.every(k=>k.kaal===null&&k.af===null&&k.terug===null));tot(kwLeeg.reduce((t,k)=>t+k.imp,0),omv.imp,'zonder prijzen: afname',1e-9);
kwLeeg=c.beOvDagKwartieren(d,JUIST,trapNeg,'omvormer',false,null);assert(kwLeeg.every(k=>k.af===null&&k.terug===null));assert.equal(kwLeeg[0].kaal,0.04);
assert.equal(c.beOvDagKwartieren({},JUIST,vlak,'omvormer',false,tariefKw),null);assert.equal(c.beOvDagKwartieren(Object.assign({},d,{l:null}),JUIST,vlak,'omvormer',false,tariefKw),null);assert.equal(c.beOvDagKwartieren(Object.assign({},d,{l:null}),JUIST,vlak,'net',false,tariefKw).length,24);
// Een kwartier zonder prijs telt tegen het daggemiddelde; zonder prijsfunctie alles; te weinig lading: het daggemiddelde.
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:10,dc:0},3000:{ac:10,dc:0}}}),metDag,settings(),'2026',laadPrijs);tot(ds.prijs,(10*0.2+10*gem)/20,'half zonder prijs');
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:10,dc:0}}}),metDag,settings(),'2026');tot(ds.prijs,gem,'geen prijsfunctie');
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:{1000:{ac:0.04,dc:0}}}),metDag,settings(),'2026',laadPrijs);tot(ds.prijs,gem,'nauwelijks geladen: daggemiddelde');
// Accu leger dan om middernacht: stroom van gisteren komt erbij.
ds=c.beOvDagstand(Object.assign({},zaDag,{voorraad:-4}),metDag,settings(),'2026');tot(ds.kosten,ds.betaald+4*ds.prijs,'lege accu kost');
// Zonder accumeting geen oordeel (de inhoud van de accu is dan niet te verrekenen); zonder afname telt de voorraad
// tegen het vaste tarief.
assert.equal(c.beOvDagstand(Object.assign({},zaDag,{voorraad:null}),metDag,settings(),'2026'),null,'geen accumeting: geen stand');
ds=c.beOvDagstand(zaDag,{imp:0,exp:2,inkoop:0,verkoop:0.3},settings(),'2026');tot(ds.prijs,KAAL+EBB,'niets afgenomen: vast tarief');
ds=c.beOvDagstand(Object.assign({},zaDag,{laad:undefined}),metDag,settings(),'2026');tot(ds.prijs,gem,'zonder laad-veld');
// Het Balans-contract saldeert niet, en 2027: geen energiebelasting terug; in 2027 ook geen btw op teruglevering.
tot(c.beOvDagstand(zaDag,metDag,settings({salderen:false}),'2026').betaald,6+30*EBB-0.3,'niet salderen');
tot(c.beOvDagstand(zaDag,metDag,settings(),'2027').betaald,6+30*EB27*1.21-0.3/1.21,'2027');
// 7.9: vanaf 2027 gaat de correctie thuisbatterij van vandaag eraf (za.corr uit beOvVandaag). 20 kWh uit het net
// geladen en 15 kWh naar het net ontladen: min(1,1 × 15; 20) = 16,5 kWh zonder energiebelasting (incl. btw). De
// kostprijs van wat nog in de accu zit blijft de gemiddelde inkoopprijs: (6 + 30 × EB) / 30 per kWh, 10 kWh.
const zaCorr=Object.assign({},zaDag,{corr:{laad:20,ont:15}}),eb27=EB27*1.21,zonderCorr=6+30*eb27-0.3/1.21;
ds=c.beOvDagstand(zaCorr,metDag,settings(),'2027');
tot(ds.corrKwh,16.5,'correctie van vandaag',1e-9);tot(ds.corrEur,16.5*eb27,'correctie in euro',1e-9);tot(ds.betaald,zonderCorr-16.5*eb27,'betaald na de correctie',1e-9);
tot(ds.kosten,zonderCorr-16.5*eb27-10*(6+30*eb27)/30,'kosten van vandaag na de correctie',1e-9);tot(ds.verschilVast,zonderCorr-16.5*eb27-10*(6+30*eb27)/30-5,'het verschil met vast volgt',1e-9);
// De ingestelde verliescorrectiefactor: 1,2 geeft min(18; 20) = 18 kWh, 1,5 geeft min(22,5; 20) = 20 kWh (nooit meer
// dan uit het net geladen). Een factor buiten 1 tot 2, of geen getal, rekent met 1,1.
for(const [factor,kwh] of [[1.2,18],[1,15],[1.5,20],[2,20],[0.9,16.5],[2.5,16.5],['1,2',16.5],[null,16.5]]){
 ds=c.beOvDagstand(zaCorr,metDag,settings(null,{corrFactor:factor}),'2027');tot(ds.corrKwh,kwh,'factor '+factor,1e-9);tot(ds.betaald,zonderCorr-kwh*eb27,'betaald bij factor '+factor,1e-9);
}
// Uitgezet, zonder meting van net en accu (corr ontbreekt) of in 2026: geen correctie.
ds=c.beOvDagstand(zaCorr,metDag,settings(null,{ebCorrectie:false}),'2027');assert.equal(ds.corrKwh,0);assert.equal(ds.corrEur,0);tot(ds.betaald,zonderCorr,'correctie uitgezet',1e-9);
ds=c.beOvDagstand(Object.assign({},zaDag,{corr:null}),metDag,settings(),'2027');assert.equal(ds.corrKwh,0);tot(ds.betaald,zonderCorr,'zonder meting',1e-9);
ds=c.beOvDagstand(zaCorr,metDag,settings(),'2026');assert.equal(ds.corrKwh,0);tot(ds.betaald,6+30*EBB-0.3-2*EBB,'2026: saldering, geen correctie',1e-9);
// Dynamisch nog zonder prijzen: alleen het vaste verschil. Onbruikbare invoer: niets.
ds=c.beOvDagstand(Object.assign({},zaDag,{dyn:null}),metDag,settings(),'2026');assert.equal(ds.verschilDyn,null);assert.equal(ds.dyn,null);assert(Number.isFinite(ds.verschilVast));
for(const [a,b,st,j] of [[null,metDag,settings(),'2026'],[Object.assign({},zaDag,{dekking:0}),metDag,settings(),'2026'],[Object.assign({},zaDag,{vast:null}),metDag,settings(),'2026'],[zaDag,null,settings(),'2026'],
 [zaDag,{imp:30,exp:2,inkoop:NaN,verkoop:0.3},settings(),'2026'],[zaDag,metDag,settings({rates:{}}),'2026'],[zaDag,metDag,settings(),'2031']])assert.equal(c.beOvDagstand(a,b,st,j),null);
// Sluitend met Financieel: een hele dag zonder voorraadverschil geeft hetzelfde verschil als de dagkolommen (zonder vaste kosten).
const dagRij=dag('2026-03-01',12,1),vEen=vergelijk(sDag,'2026-03-01','2026-03-01',cacheOmv,prijzen,[dagRij]);
ds=c.beOvDagstand({dekking:1,vast:vEen.vast.stroom,dyn:vEen.dyn.stroom,voorraad:0,laad:{}},{imp:12,exp:1,inkoop:dagRij.inkoop,verkoop:dagRij.verkoop},sDag,'2026');
tot(ds.kosten,vEen.met.stroom,'met accu: zelfde bedrag als Financieel');tot(-ds.verschilVast,vEen.vast.stroom-vEen.met.stroom,'zelfde verschil als Financieel');

// 8c. Weergave: tekst en HTML zonder DOM. Elke uitvoer moet sluitend zijn en mag geen lekkende waarden bevatten.
function nette(tekst){
 const lek=tekst.match(/.{0,50}(undefined|NaN|\[object|null).{0,50}/);assert(!lek,'lekkende waarde: '+(lek&&lek[0]));
 const stapel=[],los=new Set(['input','line','path','br']);
 for(const m of tekst.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>/g)){if(los.has(m[2]))continue;if(m[1])assert.equal(stapel.pop(),m[2],'sluit-tag past niet: '+m[2]);else stapel.push(m[2]);}
 assert.deepEqual(stapel,[],'alle tags gesloten');
 return tekst.replace(/ /g,' ');
}
function ctx(extra){return Object.assign({verstreken:31,begin:'2026-03-01',eind:'2026-03-31',open:0,bezig:false,status:'',delen:{}},extra);}
assert.equal(c.beOvVerschilTekst(12.3,'vast').replace(/ /g,' '),'€ 12,30 goedkoper dan vast');assert.equal(c.beOvVerschilTekst(-4,'dynamisch').replace(/ /g,' '),'€ 4,00 duurder dan dynamisch');
assert.equal(c.beOvVerschilTekst(0.004,'vast'),'even duur als vast');assert.equal(c.beOvVerschilTekst(0.004),'even duur');assert.equal(c.beOvVerschilTekst(null,'vast'),'nog onbekend');assert.equal(c.beOvVerschilTekst(NaN),'nog onbekend');
assert.equal(c.beOvVerschilKlasse(3),'positive');assert.equal(c.beOvVerschilKlasse(-3),'negative');assert.equal(c.beOvVerschilKlasse(0.001),'');assert.equal(c.beOvVerschilKlasse(null),'');
assert.equal(c.beOvKostenTekst(12.345).replace(/ /g,' '),'€ 12,35');assert.equal(c.beOvKostenTekst(-2.1).replace(/ /g,' '),'€ 2,10 opbrengst');assert.equal(c.beOvKostenTekst(-0.003).replace(/ /g,' '),'€ 0,00');assert.equal(c.beOvKostenTekst(null),'Nog onbekend');
// Het volledige paneel: tegels, grafiek, opbouw, per dag, kanttekeningen, uitleg en knoppen.
v=vergelijk(sRuim,'2026-03-01','2026-03-31',cache,prijzen);
let paneel=nette(c.beOvPaneelHtml(v,sRuim,ctx()));
// De regel energiebelasting in de opbouw noemt wat er in de periode geldt: saldering tot en met 2026, daarna de correctie
// thuisbatterij, en beide als de periode over de jaarwisseling loopt (review 22-12-2026: er stond altijd "na saldering").
for(const [b,e,goed,fout] of [['2026-03-01','2026-12-31','Energiebelasting, na saldering<','correctie thuisbatterij<'],['2027-01-01','2027-01-31','Energiebelasting, na correctie thuisbatterij<','na saldering'],['2026-12-01','2027-01-31','Energiebelasting, na saldering en correctie thuisbatterij<','na saldering<']]){
 const h=nette(c.beOvPaneelHtml(v,sRuim,ctx({begin:b,eind:e})));assert(h.includes(goed),b+': '+goed);assert(!h.includes('Energiebelasting, '+fout)&&!h.includes('Energiebelasting, na '+fout),b+': niet '+fout);}
for(const stuk of ['<h2 id="za-kop" tabindex="-1">Met of zonder accu <span class="za-beta">bèta</span></h2>','Bèta: de vergelijking is nieuw','10 van 31 dagen · t/m 10 mrt','id="za-instellen"','Met accu (Balans)','Zonder accu · vast contract','Zonder accu · dynamisch contract','<svg viewBox',
 'id="za-opbouw"','id="za-dagen"','id="za-kant"','id="za-uitleg"','id="za-csv"','Verlies in omvormer en accu (gemeten)','Per kWh verbruik in huis','Verschil door de accu','Energiebelasting, na saldering','Let op: een vast contract'])assert(paneel.includes(stuk),'paneel bevat: '+stuk);
assert(!paneel.includes('id="za-haal"'),'niets op te halen: geen knop');assert(!paneel.includes('notice warning'),'geen waarschuwing');
assert(paneel.includes('accu '+c.beOvVerschilTekst(v.vast.bespaard).replace(/ /g,' ')),'tegel vast noemt het verschil');assert(paneel.includes('class="'+c.beOvVerschilKlasse(v.vast.bespaard)+'"'));
// De andere verliesaanname en de verhouding tussen meting en model.
assert(paneel.includes('Met jouw verliesmodel (150 W, 85%) in plaats van de meting van de omvormer: accu '+c.beOvVerschilTekst(v.alt.vast,'vast').replace(/ /g,' ')+' en '+c.beOvVerschilTekst(v.alt.dyn,'dynamisch').replace(/ /g,' ')+'.'),'alt-regel');
assert(paneel.includes('De omvormer meet '+c.beOvGetal(v.verliesPerDag,1)+' kWh verlies per dag; jouw verliesmodel (150 W, 85%) geeft '+c.beOvGetal(v.verliesModelPerDag,1)+' kWh per dag.'));
paneel=nette(c.beOvPaneelHtml(vRuim,sRuimModel,ctx()));assert(paneel.includes('Met het verbruik zoals de omvormer het meet in plaats van jouw verliesmodel (150 W, 85%): accu '));assert(paneel.includes('Verlies in omvormer en accu (volgens je verliesmodel)'));assert(paneel.includes('Per dag: wat er van het net kwam'));
paneel=nette(c.beOvPaneelHtml(vRuimNet,sRuimNet,ctx()));assert(!paneel.includes('in plaats van'),'bij net geen tweede uitkomst');assert(paneel.includes('dynamisch, per uur'));assert(paneel.includes('Per uur: wat er van het net kwam'));
// Tarieven in de uitleg: het aanbod van december 2026 voor dagen in 2026 (€ 0,3183 afnemen, gesaldeerd min terugleverkosten).
const sAanbod=settings(null,{tarief:0.3140,tariefJaar:'2027',feed:{'2026':0.0858,'2027':0.0858},feedCost:{'2026':0.123,'2027':0.0453},dynFee:0.0182,dynFeeTerug:'bij'});
paneel=nette(c.beOvPaneelHtml(vergelijk(sAanbod,'2026-03-01','2026-03-31',cache,prijzen),sAanbod,ctx()));
assert(paneel.includes('2026: afnemen € 0,3183 per kWh, terugleveren levert per saldo € 0,1953 op (gesaldeerd, min terugleverkosten)'));assert(paneel.includes('krijg je de opslag erbij'));assert(paneel.includes('€ 0,0182 opslag per kWh'));assert(paneel.includes('Terugleverkosten</th>'));
paneel=nette(c.beOvPaneelHtml(vergelijk(sAanbod,'2026-03-01','2026-03-31',cache,prijzen),sAanbod,ctx({begin:'2026-12-01',eind:'2027-01-31'})));assert(paneel.includes('2027: afnemen € 0,3140 per kWh, terugleveren levert per saldo € 0,0405 op (vergoeding min terugleverkosten, zonder saldering)'));
// 7.9: met de ACM-mediaan noemt de uitleg elk contractjaar in de periode met zijn maand, en het omslagpunt als verschil.
{
 const oudStart=c.cfg.start;c.cfg.start=new Date('2025-03-05T00:00:00');
 const sAcm=settings({rates:{'2025':0.10154,'2026':EB,'2027':EB27}},Object.assign({},juist,{vastBron:'acm'})),vAcm=vergelijk(sAcm,'2026-03-01','2026-03-31',cache,prijzen);
 paneel=nette(c.beOvPaneelHtml(vAcm,sAcm,ctx()));
 assert(paneel.includes('contractjaar vanaf '+c.beOvDagTekst('2025-03-05')+' 2025: ACM-mediaan 1 jaar vast van maart 2025, € 0,270 incl. energiebelasting 2025 en btw = € '+c.beOvGetal(0.27-0.10154*1.21,4)+' levering'),'eerste contractjaar');
 assert(paneel.includes('contractjaar vanaf '+c.beOvDagTekst('2026-03-05')+' 2026: ACM-mediaan 1 jaar vast van maart 2026, € 0,239 incl. energiebelasting 2026 en btw'),'tweede contractjaar');
 assert(!paneel.includes('stand december 2026'));assert(paneel.includes('het vaste tarief is een mediaan van het aanbod'));
 // 7.9: onder de tegels staat waar elk bedrag op rust: welk vast contract, en hoe "zonder accu" is bepaald.
 assert(paneel.includes('<small class="za-tegel-uitleg" style="display:block;margin-top:4px;opacity:.75">1 jaar vast, afgesloten '+c.beOvDagTekst('2025-03-05')+' 2025 voor € 0,270 en '+c.beOvDagTekst('2026-03-05')+' 2026 voor € 0,239</small>'),'vast contract onder de tegel');
 assert(paneel.includes('wat je betaalde; de verliezen van omvormer en accu zitten erin')&&paneel.includes('day-ahead-prijs per kwartier + € '),'de andere tegels');
 assert(paneel.includes(vAcm.meting==='omvormer'?'zoals de omvormer ze meet. Stilstandsverbruik en rendement van de accu spelen daarin geen rol.':'min het verlies volgens je verliesmodel ('),'hoe zonder accu is bepaald');
 assert.equal(c.beOvVastKort(settings(null,{vastBron:'eigen',tarief:0.19,tariefJaar:'kaal'}),'2026-03-01','2026-03-31'),'eigen tarief € 0,1900 kaal');
 assert.equal(c.beOvVastKort(settings(null,{vastBron:'eigen',tarief:0.314,tariefJaar:'2027'}),'2026-03-01','2026-03-31'),'eigen tarief € 0,3140');
 assert.equal(c.beOvVastKort(settings({rates:{'2025':0.10154,'2026':EB}},{vastBron:'acm2'}),'2026-03-01','2026-03-31'),'2 jaar of langer vast, afgesloten '+c.beOvDagTekst('2025-03-05')+' 2025 voor € 0,270');
 assert.equal(c.beOvVastKort(null,'2026-03-01','2026-03-31'),'');
 assert(c.beOvVastKort(sAcm,'2027-03-10','2027-03-10').includes('(mediaan van december 2026)'),'buiten de tabel staat de maand erbij');
 assert(vAcm.breakEvenPlus!==null&&Math.abs(vAcm.breakEvenPlus)<0.5,'omslagpunt aanwezig: '+vAcm.breakEvenPlus);assert(paneel.includes(' de ACM-mediaan ligt, kost een vast contract zonder accu evenveel als met accu.'));
 assert(!paneel.includes('Het tarief waarmee nu is gerekend'));assert(paneel.includes('niet van de ACM'),'de terugleverbedragen komen niet van de ACM');
 // Een omslagpunt dat op een tarief onder de € 0,05 uitkomt, wordt niet getoond.
 assert(!nette(c.beOvPaneelHtml(Object.assign({},vAcm,{breakEvenPlus:-0.20}),sAcm,ctx())).includes('de ACM-mediaan ligt'),'0,239 − 0,20 kan niet');
 assert(nette(c.beOvPaneelHtml(Object.assign({},vAcm,{breakEvenPlus:-0.10}),sAcm,ctx())).includes('€ 0,100 per kWh onder de ACM-mediaan'));
 // Na de tabel: de nieuwste bekende maand, en dat staat erbij.
 paneel=nette(c.beOvPaneelHtml(vAcm,sAcm,ctx({begin:'2027-03-01',eind:'2027-03-31'})));assert(paneel.includes('ACM-mediaan 1 jaar vast van december 2026 (nieuwste bekende maand; die van maart 2027 volgt in een volgende versie)'));
 c.cfg.start=oudStart;
}
// Open delen blijven open; ophalen kan, loopt, of is klaar; de statustekst wordt veilig weergegeven.
paneel=nette(c.beOvPaneelHtml(v,sRuim,ctx({delen:{'za-dagen':true},open:3})));assert(paneel.includes('<details id="za-dagen" style="margin-top:12px" open>'));assert(paneel.includes('<details id="za-opbouw" style="margin-top:12px">'));assert(paneel.includes('id="za-haal">Kwartierdata ophalen · 3 dagen</button>'));
paneel=nette(c.beOvPaneelHtml(v,sRuim,ctx({open:1})));assert(paneel.includes('Kwartierdata ophalen · 1 dag</button>'));
paneel=nette(c.beOvPaneelHtml(v,sRuim,ctx({open:3,bezig:true,status:'Ophalen: 1 / 3 <b>'})));assert(!paneel.includes('id="za-haal"'));assert(paneel.includes('Ophalen: 1 / 3 &lt;b&gt;'));
// Nog geen kwartierdata: uitleg en de knop, geen bedragen.
let leegV=vergelijk(sRuim,'2026-03-01','2026-03-31',{},prijzen);
paneel=nette(c.beOvPaneelHtml(leegV,sRuim,ctx({open:10})));assert(paneel.includes('De vergelijking rekent per kwartier'));assert(paneel.includes('0 van 31 dagen'));assert(!paneel.includes('za-tegels'));assert(!paneel.includes('id="za-csv"'));assert(paneel.includes('id="za-haal"'));
paneel=nette(c.beOvPaneelHtml(leegV,sRuim,ctx()));assert(paneel.includes('Voor deze periode heeft Balans nog geen volledige kwartierdata.'));assert(!paneel.includes('id="za-kant"'),'zonder dagen geen kanttekeningen');
// Dynamisch wacht op prijzen; belasting of tarief onbekend; een verdachte meting; afgevallen dagen.
paneel=nette(c.beOvPaneelHtml(vergelijk(sRuim,'2026-03-01','2026-03-31',cache,gat),sRuim,ctx()));assert(paneel.includes('<strong>Volgt</strong><small>day-ahead-prijzen voor nog 1 dag</small>'));
o=settings({rates:{}},juist);paneel=nette(c.beOvPaneelHtml(vergelijk(o,'2026-03-01','2026-03-31',cache,prijzen),o,ctx()));assert(paneel.includes('notice warning'));assert(paneel.includes('De energiebelasting is voor deze dagen niet te bepalen'));assert(paneel.includes('<strong>Nog onbekend</strong>'));
o=settings(null,Object.assign({},juist,{tarief:0.3,tariefJaar:'2031'}));paneel=nette(c.beOvPaneelHtml(vergelijk(o,'2026-03-01','2026-03-31',cache,prijzen),o,ctx()));assert(paneel.includes('Het vaste tarief is niet om te rekenen'));assert(paneel.includes('tarief of belasting onbekend'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',alleGek,prijzen),s,ctx()));assert(paneel.includes('De meting van de omvormer klopt niet met de netmeter (10 dagen met een onaannemelijk verlies)'));assert(!paneel.includes('za-tegels'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',cacheBuiten,prijzen),s,ctx()));assert(paneel.includes('De meting van de omvormer klopt niet met de netmeter.'),'verdacht zonder afgevallen dagen');assert(paneel.includes('za-tegels'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',eenGek,prijzen),s,ctx()));assert(paneel.includes('1 dag met een onaannemelijke meting'));assert(paneel.includes('telt niet mee'));assert(!paneel.includes('notice warning'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',zonderL,prijzen),s,ctx()));assert(paneel.includes('1 dag heeft bij Balans geen verbruikswaarde en telt daarom niet mee.'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',geenL,prijzen),s,ctx()));assert(paneel.includes('Geen enkele dag in deze periode heeft een verbruikswaarde'));assert(!paneel.includes('Per kWh verbruik in huis'));
paneel=nette(c.beOvPaneelHtml(vergelijk(s,'2026-03-01','2026-03-31',cache,prijzen,metBalans.map(r=>Object.assign({},r,{balansDynamisch:0.5,afrrVergoeding:r.key==='2026-03-02'?1.25:0}))),s,ctx()));
assert(paneel.includes('Balans zelf rekent voor deze dagen € 15,00 voordeel t.o.v. een vast contract en € 5,00 t.o.v. een dynamisch contract'));assert(paneel.includes('Balans keerde in deze dagen € 1,25 aan aFRR- of dealvergoeding uit.'));
// De grafiek: opgeteld verschil; minder dan twee dagen geen grafiek; zonder dynamisch één lijn.
assert.equal(c.beOvGrafiekHtml([]),'');assert.equal(c.beOvGrafiekHtml([{key:'2026-03-01',met:1,vast:2,dyn:3}]),'');assert.equal(c.beOvGrafiekHtml(undefined),'');
let grafiek=nette(c.beOvGrafiekHtml([{key:'2026-03-01',met:5,vast:4,dyn:6},{key:'2026-03-02',met:5,vast:3,dyn:7},{key:'2026-03-03',met:null,vast:3,dyn:7}]));
assert.equal(grafiek.split('<path').length-1,2,'twee lijnen');assert(grafiek.includes('Opgeteld verschil door de accu van 1 mrt t/m 2 mrt: € 3,00 duurder dan vast, € 3,00 goedkoper dan dynamisch.'));
grafiek=nette(c.beOvGrafiekHtml([{key:'2026-03-01',met:5,vast:4,dyn:6},{key:'2026-03-02',met:5,vast:3,dyn:null}]));assert.equal(grafiek.split('<path').length-1,1,'zonder dynamisch één lijn');assert(!grafiek.includes('dynamisch contract, opgeteld'));
// Het instelvenster: invoer met komma of punt, bedragen per maand, en fouten bij het veld.
for(const [tekst,getal] of [['0,3140',0.314],['8.99',8.99],[' 150 ',150],['.5',0.5],['5.',5],['0',0]])assert.equal(c.beOvInvoerGetal(tekst),getal,'invoer '+tekst);
for(const tekst of ['','-1','1,2,3','abc','1e3','€ 5','1.2.3',null,undefined,'+3'])assert(Number.isNaN(c.beOvInvoerGetal(tekst)),'geen getal: '+tekst);
assert.equal(c.beOvInvoerTekst(0.3140),'0,314');assert.equal(c.beOvInvoerTekst(8.99*12/365*365/12),'8,99');assert.equal(c.beOvInvoerTekst(null),'');assert.equal(c.beOvInvoerTekst(75),'75');
assert.deepEqual(plat(c.beOvDialoogJaren(2026)),['2026','2027']);assert.deepEqual(plat(c.beOvDialoogJaren(2028)),['2026','2027','2028','2029']);
const stDlg=Object.assign({},settings(),{compare:c.beOvCompareLees({})});
let dlg=nette(c.beOvDialoogHtml(stDlg,2026));
for(const stuk of ['id="za-form"','id="za-tarief" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-tarief-fout" value="0,314"','<option value="2027" selected>Inclusief energiebelasting 2027 en btw</option>','<option value="kaal">Kaal: zonder energiebelasting, incl. btw</option>',
 'id="za-day" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-day-fout" value="8,99"','data-za-feed="2026" aria-describedby="za-jaren-fout" type="text" inputmode="decimal" autocomplete="off" placeholder="leeg = 0,0858" value="0,0858"','data-za-cost="2026" aria-describedby="za-jaren-fout" type="text" inputmode="decimal" autocomplete="off" placeholder="leeg = 0,123" value="0,123"',
 'data-za-cost="2027" aria-describedby="za-jaren-fout" type="text" inputmode="decimal" autocomplete="off" placeholder="leeg = 0,0453" value="0,0453"','id="za-dynfee" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-dynfee-fout" value="0,0182"','<option value="bij" selected>','<option value="kwartier" selected>',
 '<option value="omvormer" selected>','<option value="model" selected>','id="za-idle" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-idle-fout" value="75"','id="za-rte" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-rte-fout" value="85"','id="za-pv" type="text" inputmode="decimal" autocomplete="off" aria-describedby="za-pv-fout" value="97"',
 'id="za-vandaag" type="checkbox" checked>','id="za-tariefregel"','id="za-wijze"','id="za-controle"','id="za-voorbeeld"','id="za-annuleer"','id="za-standaard"','2026 (met saldering)'])assert(dlg.includes(stuk),'venster bevat: '+stuk);
dlg=nette(c.beOvDialoogHtml(Object.assign({},stDlg,{compare:c.beOvCompareLees({versie:2,vandaag:false,dynUur:true,tariefJaar:'2031',feed:{'2026':null}})}),2026));
assert(dlg.includes('id="za-vandaag" type="checkbox">'));assert(dlg.includes('<option value="uur" selected>'));assert(dlg.includes('<option value="2031" selected>Inclusief energiebelasting 2031 en btw (jaartarief ontbreekt)</option>'));assert(dlg.includes('data-za-feed="2026" aria-describedby="za-jaren-fout" type="text" inputmode="decimal" autocomplete="off" placeholder="leeg = 0,0858" value=""'));
// De jaartabel toont ook jaren waarvoor iets bewaard is en het eerste jaar van het contract; anders verdwijnt een
// bewaarde waarde bij Opslaan en is een contractjaar dat in 2025 begon niet in te vullen.
assert.deepEqual(plat(c.beOvDialoogJaren(2029,{feed:{'2028':0.09},feedCost:{'2026':null}},'2025')),['2025','2026','2027','2028','2029','2030']);
assert.deepEqual(plat(c.beOvDialoogJaren(2026)),['2026','2027']);assert(nette(c.beOvDialoogHtml(stDlg,2026,'2025')).includes('data-za-cost="2025" aria-describedby="za-jaren-fout" type="text" inputmode="decimal" autocomplete="off" placeholder="leeg = 0,123" value=""'),'2025 rekent zonder eigen waarde met 2026');
// Meer decimalen dan gebruikelijk blijven staan: wat het venster toont is wat het bewaart.
assert.equal(c.beOvInvoerTekst(72.5),'72,5');assert.equal(c.beOvInvoerTekst(8.99*12/365*365/12),'8,99');
// Lezen: de waarden van het venster terug naar instellingen.
const ingevuld={'za-tarief':'0,3140','za-tariefjaar':'2027','za-day':'8,99','za-dynfee':'0.0182','za-dynterug':'bij','za-dynday':'7,25','za-dynuur':'kwartier','za-meting':'omvormer','za-verlies':'model','za-pv':'97','za-idle':'75','za-rte':'85',
 vandaag:true,feed:{'2026':'0,0858','2027':'0,0858'},feedCost:{'2026':'0,123','2027':''}};
let gelezen=c.beOvDialoogLees(ingevuld);assert.deepEqual(plat(gelezen.fouten),{});
// Een tarief dat lager is dan de energiebelasting die erin zou zitten, kan niet kloppen (het kale tarief werd negatief).
assert.match(c.beOvDialoogLees(Object.assign({},ingevuld,{'za-tarief':'0,05',rates:{'2027':0.08802}})).fouten['za-tarief'],/lager dan de energiebelasting van 2027/);
assert.deepEqual(plat(c.beOvDialoogLees(Object.assign({},ingevuld,{'za-tarief':'0,05','za-tariefjaar':'kaal',rates:{'2027':0.08802}})).fouten),{},'kaal tarief mag laag zijn');
assert.deepEqual(plat(c.beOvDialoogLees(Object.assign({},ingevuld,{rates:{'2027':0.08802}})).fouten),{});
assert.equal(gelezen.compare.tarief,0.314);assert.equal(gelezen.compare.tariefJaar,'2027');tot(gelezen.compare.day,8.99*12/365,'per maand naar per dag',1e-12);tot(gelezen.compare.dynDay,7.25*12/365,'dynamisch per dag',1e-12);
assert.equal(gelezen.compare.dynFee,0.0182);assert.equal(gelezen.compare.idleW,75);assert.equal(gelezen.compare.rte,85);assert.equal(gelezen.compare.pvEff,97);assert.equal(gelezen.compare.verlies,'model');assert.equal(gelezen.compare.vandaag,true);assert.equal(gelezen.compare.dynUur,false);
assert.deepEqual(plat(gelezen.compare.feed),{'2026':0.0858,'2027':0.0858});assert.deepEqual(plat(gelezen.compare.feedCost),{'2026':0.123,'2027':null},'leeg jaar blijft leeg');assert.equal(gelezen.compare.versie,2);
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-dynuur':'uur','za-meting':'net','za-verlies':'meting','za-dynterug':'af','za-tariefjaar':'kaal',vandaag:false}));
assert.equal(gelezen.compare.dynUur,true);assert.equal(gelezen.compare.meting,'net');assert.equal(gelezen.compare.verlies,'meting');assert.equal(gelezen.compare.dynFeeTerug,'af');assert.equal(gelezen.compare.tariefJaar,'kaal');assert.equal(gelezen.compare.vandaag,false);
// Heen en terug: wat het venster toont, levert bij lezen dezelfde instellingen op.
assert.deepEqual(plat(c.beOvDialoogLees(ingevuld).compare),plat(Object.assign({},stDlg.compare,{feedCost:{'2026':0.123,'2027':null}})),'standaard heen en terug');
// Fouten: per veld, en dan geen instellingen.
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-tarief':'','za-day':'abc','za-dynfee':'-1','za-dynday':'101','za-pv':'49','za-idle':'5001','za-rte':'0'}));
assert.equal(gelezen.compare,null);assert.deepEqual(Object.keys(gelezen.fouten).sort(),['za-day','za-dynday','za-dynfee','za-idle','za-pv','za-rte','za-tarief']);
for(const [veld,goed2,fout2] of [['za-tarief','2','2,01'],['za-pv','50','49,9'],['za-pv','100','100,1'],['za-idle','5000','5000,5'],['za-idle','0','-0'],['za-rte','1','0,9'],['za-rte','100','101'],['za-day','100','100,01'],['za-dynfee','1','1,1'],['za-dynfee','0','x']]){
 assert(c.beOvDialoogLees(Object.assign({},ingevuld,{[veld]:goed2})).compare,veld+' = '+goed2+' mag');assert.equal(c.beOvDialoogLees(Object.assign({},ingevuld,{[veld]:fout2})).compare,null,veld+' = '+fout2+' mag niet');}
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{feed:{'2026':'-0,1'}}));assert.equal(gelezen.compare,null);assert(gelezen.fouten['za-jaren']);
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{feedCost:{'2027':'drie'}}));assert.equal(gelezen.compare,null);assert(gelezen.fouten['za-jaren']);
// 7.9: de keuze voor de ACM-mediaan; een fout eigen tarief houdt dan niets tegen (het veld staat uit).
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-vastbron':'acm','za-tarief':'abc'}));assert.deepEqual(plat(gelezen.fouten),{});assert.equal(gelezen.compare.vastBron,'acm');assert.equal(gelezen.compare.tarief,0.314);
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-vastbron':'acm','za-tarief':'0,29'}));assert.equal(gelezen.compare.tarief,0.29,'een goed eigen tarief blijft bewaard');
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-vastbron':'eigen','za-tarief':'abc'}));assert.equal(gelezen.compare,null);assert(gelezen.fouten['za-tarief']);
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-vastbron':'eigen'}));assert.equal(gelezen.compare.vastBron,'eigen');
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{'za-vastbron':'acm2','za-tarief':'abc'}));assert.deepEqual(plat(gelezen.fouten),{});assert.equal(gelezen.compare.vastBron,'acm2');
assert(nette(c.beOvDialoogHtml(Object.assign({},stDlg,{compare:Object.assign({},stDlg.compare,{vastBron:'acm2'})}),2026)).includes('<option value="acm2" selected>Mediaan 2 jaar of langer vast bij de start van mijn contract (ACM)</option>'));
assert(nette(c.beOvDialoogHtml(stDlg,2026)).includes('<option value="acm" selected>Mediaan 1 jaar vast bij de start van mijn contractjaar (ACM)</option>'));
assert(nette(c.beOvDialoogHtml(Object.assign({},stDlg,{compare:Object.assign({},stDlg.compare,{vastBron:'eigen'})}),2026)).includes('<option value="eigen" selected>Mijn eigen tarief</option>'));
gelezen=c.beOvDialoogLees(Object.assign({},ingevuld,{feed:undefined,feedCost:undefined}));assert.deepEqual(plat(gelezen.compare.feed),{'2026':0.0858,'2027':0.0858},'zonder tabel: de standaard');
// 7.9: de correctie thuisbatterij en de accu voor het beste plan in het venster: het vinkje za-corr (corr) en de velden
// za-corrfactor, za-accukwh, za-accukw en za-accumin.
// Het venster toont wat bewaard is; de standaard is aan, factor 1,1, capaciteit en vermogen leeg, laagste lading 5%.
function veldDlg(id,waarde){return 'id="'+id+'" type="text" inputmode="decimal" autocomplete="off" aria-describedby="'+id+'-fout" value="'+waarde+'"';}
dlg=nette(c.beOvDialoogHtml(stDlg,2026));
for(const stuk of ['id="za-corr" type="checkbox" checked>',veldDlg('za-corrfactor','1,1'),veldDlg('za-accukwh',''),veldDlg('za-accukw',''),veldDlg('za-accumin','5')])assert(dlg.includes(stuk),'venster bevat: '+stuk);
const stAccu=Object.assign({},stDlg,{compare:Object.assign({},stDlg.compare,{ebCorrectie:false,corrFactor:1.25,accuKwh:48.2,accuKw:12,accuMin:10})});
dlg=nette(c.beOvDialoogHtml(stAccu,2026));
for(const stuk of ['id="za-corr" type="checkbox">',veldDlg('za-corrfactor','1,25'),veldDlg('za-accukwh','48,2'),veldDlg('za-accukw','12'),veldDlg('za-accumin','10')])assert(dlg.includes(stuk),'venster bevat: '+stuk);
// Lezen. Het vinkje uit zet de correctie uit; een aanroep zonder het vinkje (zoals vóór 7.9) laat haar aan.
const metAccu=Object.assign({},ingevuld,{corr:true,'za-corrfactor':'1,1','za-accukwh':'','za-accukw':'','za-accumin':'5'});
gelezen=c.beOvDialoogLees(metAccu);assert.deepEqual(plat(gelezen.fouten),{});
assert.equal(gelezen.compare.ebCorrectie,true);assert.equal(gelezen.compare.corrFactor,1.1);assert.equal(gelezen.compare.accuMin,5);
assert.equal('accuKwh' in gelezen.compare,false,'lege capaciteit: niet bewaard, het beste plan kiest zelf');assert.equal('accuKw' in gelezen.compare,false,'leeg vermogen: niet bewaard');
assert.equal(c.beOvDialoogLees(Object.assign({},metAccu,{corr:false})).compare.ebCorrectie,false,'vinkje uit: correctie uit');
assert.equal(c.beOvDialoogLees(ingevuld).compare.ebCorrectie,true,'zonder vinkje in de aanroep: aan');assert.equal(c.beOvDialoogLees(ingevuld).compare.corrFactor,1.1,'zonder veld: de standaard');assert.equal(c.beOvDialoogLees(ingevuld).compare.accuMin,5);
// Ingevulde waarden, met komma of punt.
gelezen=c.beOvDialoogLees(Object.assign({},metAccu,{corr:false,'za-corrfactor':'1,25','za-accukwh':'48,2','za-accukw':'12.5','za-accumin':'10'}));assert.deepEqual(plat(gelezen.fouten),{});
assert.equal(gelezen.compare.ebCorrectie,false);assert.equal(gelezen.compare.corrFactor,1.25);assert.equal(gelezen.compare.accuKwh,48.2);assert.equal(gelezen.compare.accuKw,12.5);assert.equal(gelezen.compare.accuMin,10);
// Een eerder bewaarde capaciteit verdwijnt als het veld wordt leeggemaakt: lezen begint niet bij de oude instellingen.
assert.equal(c.beOvDialoogLees(Object.assign({},metAccu,{'za-accukwh':'  '})).compare.accuKwh,undefined);
// Grenzen: factor 1 tot 2, capaciteit 0,5 tot 1000 kWh, vermogen 0,1 tot 100 kW, laagste lading 0 tot 50%. Buiten de
// grens of geen getal: een fout bij dat veld en geen instellingen. Alleen capaciteit en vermogen mogen leeg zijn.
for(const [veld,naam,goed2,fout2] of [['za-corrfactor','corrFactor','1','0,99'],['za-corrfactor','corrFactor','2','2,01'],['za-corrfactor','corrFactor','1.5',''],['za-corrfactor','corrFactor','1,05','abc'],
 ['za-accukwh','accuKwh','0,5','0,49'],['za-accukwh','accuKwh','1000','1000,5'],['za-accukwh','accuKwh','13,5','-5'],['za-accukwh','accuKwh','48.2','veel'],
 ['za-accukw','accuKw','0,1','0,09'],['za-accukw','accuKw','100','100,1'],['za-accukw','accuKw','12','0'],
 ['za-accumin','accuMin','0','-1'],['za-accumin','accuMin','50','50,1'],['za-accumin','accuMin','12,5',''],['za-accumin','accuMin','20','x']]){
 gelezen=c.beOvDialoogLees(Object.assign({},metAccu,{[veld]:goed2}));assert.deepEqual(plat(gelezen.fouten),{},veld+' = '+goed2+' mag');assert.equal(gelezen.compare[naam],Number(goed2.replace(',','.')),veld+' = '+goed2+' wordt bewaard');
 gelezen=c.beOvDialoogLees(Object.assign({},metAccu,{[veld]:fout2}));assert.equal(gelezen.compare,null,veld+' = "'+fout2+'" mag niet');assert.deepEqual(Object.keys(gelezen.fouten),[veld],'de fout staat bij '+veld);
}
// Heen en terug uit het venster zelf: de waarden die het venster toont, leveren bij lezen dezelfde instellingen op.
function uitVenster(html){
 const w={feed:{},feedCost:{},corr:html.includes('id="za-corr" type="checkbox" checked>'),vandaag:html.includes('id="za-vandaag" type="checkbox" checked>')};
 for(const m of html.matchAll(/<input id="(za-[a-z]+)" type="text"[^>]*? value="([^"]*)">/g))w[m[1]]=m[2];
 for(const m of html.matchAll(/<select id="(za-[a-z]+)">(.*?)<\/select>/g))w[m[1]]=m[2].match(/<option value="([^"]*)" selected>/)[1];
 for(const m of html.matchAll(/data-za-(feed|cost)="(\d{4})"[^>]*? value="([^"]*)">/g))w[m[1]==='feed'?'feed':'feedCost'][m[2]]=m[3];
 return w;
}
for(const st of [stDlg,stAccu]){
 const w=uitVenster(nette(c.beOvDialoogHtml(st,2026)));
 for(const id of ['za-vastbron','za-tarief','za-tariefjaar','za-day','za-dynfee','za-dynterug','za-dynday','za-dynuur','za-meting','za-verlies','za-pv','za-idle','za-rte','za-corrfactor','za-accukwh','za-accukw','za-accumin'])assert.equal(typeof w[id],'string','het venster heeft het veld '+id);
 assert.deepEqual(Object.keys(w.feed),['2026','2027']);assert.deepEqual(Object.keys(w.feedCost),['2026','2027']);
 gelezen=c.beOvDialoogLees(w);assert.deepEqual(plat(gelezen.fouten),{});assert.deepEqual(plat(gelezen.compare),plat(st.compare),'venster heen en terug');
}
// De regels onder de velden.
const stDlgEigen=Object.assign({},stDlg,{compare:Object.assign({},stDlg.compare,{vastBron:'eigen'})});
let regels=c.beOvDialoogTekst(stDlgEigen,null,['2026','2027']);for(const k of Object.keys(regels))regels[k]=nette(regels[k]);
assert.equal(regels.tarief,'= € 0,2075 levering + energiebelasting 2027. Per kWh op het vaste contract, 2026: afnemen € 0,3183, terugleveren € 0,1953 · 2027: afnemen € 0,3140, terugleveren € 0,0405.');
assert(regels.wijze.startsWith('We nemen wat er van het net kwam, halen de accu eraf en trekken het verlies uit je verliesmodel af; je gemeten verbruik bepaalt alleen de verdeling over de dag.'));
assert.equal(regels.controle,'75 W is 1,8 kWh per dag; van 10 kWh laden komt 8,5 kWh terug.');assert.equal(regels.voorbeeld,'');
regels=c.beOvDialoogTekst(sRuim,vMeting,['2026','2031']);for(const k of Object.keys(regels))regels[k]=nette(regels[k]);
assert(regels.tarief.endsWith('2031: energiebelasting onbekend.'));assert(regels.tarief.startsWith('Per kWh op het vaste contract'),'kaal: geen omrekening');assert(regels.wijze.startsWith('We nemen je gemeten verbruik min je zonne-opwek'));
assert.equal(regels.controle,'150 W is 3,6 kWh per dag; van 10 kWh laden komt 8,5 kWh terug. Ter controle: je omvormer meet over 10 dagen '+c.beOvGetal(vMeting.verliesPerDag,1)+' kWh verlies per dag, dit model geeft '+c.beOvGetal(vMeting.verliesModelPerDag,1)+' kWh per dag.');
assert(regels.voorbeeld.startsWith('Met deze instellingen over 10 dagen: met accu € '));assert(regels.voorbeeld.includes(' · zonder accu vast € '));assert(regels.voorbeeld.includes(' · dynamisch € '));
// 7.9: met de ACM-mediaan noemt de regel het contractjaar van vandaag en de maand van de mediaan.
{
 // De regel per jaar volgt de contractjaren: tot de jaardag het tarief van dit contractjaar, daarna dat van het volgende.
 const vandaag=c.iso(new Date()),ditJaar=vandaag.slice(0,4),volgend=String(+ditJaar+1),oudStart=c.cfg.start;
 const stA=Object.assign({},stDlg,{rates:{'2025':0.10154,'2026':EB,'2027':EB27,[ditJaar]:EB27,[volgend]:EB27}});
 // De jaardag ligt halverwege volgend jaar: dat jaar raakt twee contractjaren.
 c.cfg.start=new Date((+ditJaar-1)+'-07-01T00:00:00');
 regels=c.beOvDialoogTekst(stA,null,[ditJaar,volgend]);const tekst=nette(regels.tarief);
 assert.match(tekst,/^Nu: contractjaar vanaf .+ 20\d\d: ACM-mediaan 1 jaar vast van [a-z]+ 20\d\d.*, € 0,\d{3} incl\. energiebelasting 20\d\d en btw = € 0,\d{4} levering\. Per kWh op het vaste contract, /);
 const nu=c.beOvContract(vandaag),straks=c.beOvContract(c.beOvAdd(nu.end,1));
 for(const [begin,jaar] of [[nu.begin,nu.end.slice(0,4)],[straks.begin,straks.begin.slice(0,4)]]){
  const t=c.beOvCmpTarief(stA,jaar,begin);if(jaar<=volgend)assert(tekst.includes('afnemen € '+c.beOvGetal(t.vastAf,4)),'contractjaar vanaf '+begin+' in '+jaar+': '+tekst);
 }
 assert(tekst.includes(c.beOvDagTekst(straks.begin)+' t/m '),'het volgende contractjaar begint op de jaardag: '+tekst);
 assert(tekst.split(volgend+': afnemen').length>=3,'volgend jaar staat er twee keer in, één keer per contractjaar: '+tekst);
 c.cfg.start=oudStart;
}
regels=c.beOvDialoogTekst(settings(null,{tarief:0.3,tariefJaar:'2031'}),null,['2026']);assert.equal(regels.tarief,'De energiebelasting van 2031 ontbreekt bij de jaartarieven; kies een ander jaar of vul het jaartarief in.');
assert(c.beOvDialoogTekst(sRuimNet,vRuimNet,['2026']).wijze.includes('alleen per uur'));
regels=c.beOvDialoogTekst(sRuim,vergelijk(sRuim,'2026-03-01','2026-03-01',cache,prijzen),['2026']);assert(regels.voorbeeld.startsWith('Met deze instellingen over 1 dag: '));assert(regels.controle.includes('over 1 dag '));

// 8d. De balk "Resultaat vandaag" op Actueel met de dagstand (actueelResultaatHtml en actueelDagstand).
Object.assign(c,{KLANT:'demo',OPSLAG:0.02,isActueelPagina:()=>true,actueelProjectieToon(){},BEDayAhead:{prijzen:()=>({[m0]:0.07})},actueelRijen:[],actueelDagEnergie:null});
c.document.addEventListener=()=>{};
vm.runInContext(between('  var actueelZaPrijs = null','  // Native details ondersteunt tikken'),c);
const resDag={bedrag:-15.38,stukken:5,importKwh:40.4,exportKwh:0.8,geprijsdeImportKwh:40.4,geprijsdeExportKwh:0.8,ongeprijsdeImportKwh:0,ongeprijsdeExportKwh:0,resultaatImportEur:15.85,resultaatExportEur:0.47,inkoopEur:11.37,verkoopEur:0.38};
let balk=nette(c.actueelResultaatHtml(resDag,true,null));
assert(balk.includes('<span class="be-dag-label">Resultaat vandaag</span>'));assert(balk.includes('40,4 kWh import · 0,8 kWh export'));assert(!balk.includes('Accu vandaag'),'zonder dagstand geen oordeel');assert(!balk.includes('aria-label'),'de samenvatting verbergt de bedragen niet meer');assert(balk.includes('details tonen'));
const standDuur={za:{imp:32.8,exp:0,meting:'model',deel:false,vast:10.44,dyn:12.46},tot:m0+22.9*uur,jaar:'2026',stand:{betaald:15.38,voorraad:2.0,voorraadEur:0.77,prijs:0.385,prijsBron:'laden',kosten:14.61,vast:10.44,dyn:12.46,verschilVast:4.17,verschilDyn:2.15,tariefVast:0.3183}};
balk=nette(c.actueelResultaatHtml(resDag,true,standDuur));
assert(balk.includes('<span class="be-dag-label be-dag-accu">Accu vandaag (bèta)</span>'));assert(balk.includes('≈ € 4,20 duurder dan vast</span> · <span style="color:#dc3545">≈ € 2,20 duurder dan dynamisch</span>'),'oordeel in woorden, afgerond op tien cent');
assert(balk.includes('title="Met accu ben je vandaag tot nu toe ongeveer € 4,20 duurder dan zonder accu met een vast contract, en ongeveer € 2,20 duurder dan zonder accu met een dynamisch contract."'));
// De popup is kort: drie regels in één raster (omschrijving, bedrag, oordeel) en één link. De opbouw en de uitleg
// staan in Financieel (beOvVandaagHtml).
// Het verschil staat op de regel van het contract zonder accu, gezien vanuit dat contract en tot op de cent: met accu
// € 14,61 tegenover vast € 10,44 is "vast € 4,17 goedkoper". Alle bedragen staan in de laatste kolom.
const cel=(naam,midden,eind,klasse)=>{const k=klasse?' '+klasse:'';return '<span class="be-dag-naam'+k+'">'+naam+'</span><span class="be-dag-midden'+k+'">'+midden+'</span><span class="be-dag-eind'+k+'">'+eind+'</span>';};
for(const stuk of ['<span class="be-dag-popup-kop be-dag-kop2">Met of zonder accu (bèta) · tot 22:54</span>',cel('Met accu betaald','','€ 15,38'),'>accu voller dan om middernacht</span></span><span class="be-dag-midden be-dag-sub">≈ 2,0 kWh × € 0,385</span><span class="be-dag-eind be-dag-sub">− € 0,77</span>',
 '<span title="Niet wat er in de accu zit, maar hoeveel voller of leger hij is dan om middernacht. Die stroom telt tegen wat het laden van vandaag per kWh kostte: uit het net tegen de inkoopprijs van dat kwartier, uit de panelen tegen wat terugleveren had opgebracht.">',cel('Met accu, per saldo','','€ 14,61','be-dag-som'),
 cel('Zonder accu, vast','€ 4,17 goedkoper','€ 10,44'),cel('Zonder accu, dynamisch','€ 2,15 goedkoper','€ 12,46'),'<div class="be-dag-tabel"><span class="be-dag-popup-kop">Vandaag · all-in</span>',
 cel('Import','40,4 kWh × € 0,392','<span style="color:#dc3545">− € 15,85</span>'),cel('Export','0,8 kWh × € '+(0.47/0.8).toLocaleString('nl-NL',{minimumFractionDigits:3,maximumFractionDigits:3}),'<span style="color:#198754">+ € 0,47</span>'),
 '<span class="be-dag-links"><a href="#be-energieoverzicht" data-be-za="paneel">Details en uitleg</a></span>'])assert(balk.includes(stuk),'balk bevat: '+stuk);
for(const weg of ['data-schatting','be-dag-uitleg','De accu is nu voller','Teruglevering telt','data-be-za="instellingen"','duurder</span><span class="be-dag-eind"'])assert(!balk.includes(weg),'niet in de popup: '+weg);
assert.equal((balk.match(/class="be-dag-tabel"/g)||[]).length,1,'één raster voor beide delen');
// Goedkoper, gelijk, accu leger dan om middernacht, en een oordeel dat vooral schatting is.
balk=nette(c.actueelResultaatHtml(resDag,false,Object.assign({},standDuur,{za:Object.assign({},standDuur.za,{exp:1.24,deel:true,meting:'net'}),jaar:'2027',stand:Object.assign({},standDuur.stand,{voorraad:-1.5,voorraadEur:-0.58,kosten:10.13,dyn:10.09,verschilVast:-0.31,verschilDyn:0.04})})));
// Een oordeel dat vooral schatting is, krijgt in de balk geen eigen kleur (het donkere thema laat een inline kleur winnen).
assert(balk.includes('<span>≈ € 0,30 goedkoper dan vast</span> · <span>gelijk aan dynamisch</span>'));
assert(balk.includes(cel('Zonder accu, vast','€ 0,31 duurder','€ 10,44')),'met accu goedkoper: vast is duurder');assert(balk.includes(cel('Zonder accu, dynamisch','€ 0,04 goedkoper','€ 10,09')));
// Het verschil komt uit de afgeronde bedragen die ernaast staan: € 16,314 en € 13,486 tonen als 16,31 en 13,49, dus 2,82.
assert(nette(c.actueelResultaatHtml(resDag,true,Object.assign({},standDuur,{stand:Object.assign({},standDuur.stand,{kosten:16.314,vast:13.486,verschilVast:2.828})}))).includes(cel('Zonder accu, vast','€ 2,82 goedkoper','€ 13,49')));
assert(balk.includes('>accu leger dan om middernacht</span></span><span class="be-dag-midden be-dag-sub">≈ 1,5 kWh × € 0,385</span><span class="be-dag-eind be-dag-sub">+ € 0,58</span>'));
assert(balk.includes('Wat die stroom gisteren kostte, weet de plugin niet; daarom de prijs van vandaag."'),'leger: de prijs is die van vandaag');
// Negatieve kostprijs van de accu-inhoud: het teken volgt het bedrag.
assert(nette(c.actueelResultaatHtml(resDag,false,Object.assign({},standDuur,{stand:Object.assign({},standDuur.stand,{voorraad:6.4,voorraadEur:-0.21,prijs:-0.033})}))).includes('<span class="be-dag-midden be-dag-sub">≈ 6,4 kWh × − € 0,033</span><span class="be-dag-eind be-dag-sub">+ € 0,21</span>'));
assert(nette(c.actueelResultaatHtml(resDag,false,Object.assign({},standDuur,{stand:Object.assign({},standDuur.stand,{kosten:10.444,verschilVast:0.004})}))).includes(cel('Zonder accu, vast','even duur','€ 10,44')));
assert(balk.includes('data-schatting="1"'),'de correctie is groter dan het verschil');assert(balk.includes('title="Grotendeels schatting: het verschil in accu-inhoud met middernacht is ≈ 1,5 kWh. Met accu ben je'));assert(balk.includes('even duur als zonder accu met een dynamisch contract'));
assert(balk.includes('<span class="be-dag-uitleg">Een deel van de metingen ontbreekt.</span>'),'alleen de korte melding');assert(balk.includes('Met of zonder accu (bèta) · all-in · tot 22:54'),'boven kaal, onder altijd all-in: dat staat erbij');assert(!balk.includes('netmeter'));assert(balk.includes('Vandaag · kaal'));
// Kleine voorraad: gewoon "Met accu". Dynamisch nog zonder prijzen. Met accu nog zonder prijzen.
balk=nette(c.actueelResultaatHtml(resDag,true,Object.assign({},standDuur,{stand:Object.assign({},standDuur.stand,{voorraad:0.1,voorraadEur:0.04,dyn:null,verschilDyn:null})})));
assert(balk.includes(cel('Met accu','','€ 14,61','be-dag-som')));assert(!balk.includes('om middernacht'));assert(balk.includes('<span class="be-dag-wacht">dynamisch: prijzen volgen</span>'));assert(balk.includes(cel('Zonder accu, dynamisch','','<span class="be-dag-wacht">volgt</span>')));
assert(!balk.includes(', en ongeveer'),'de volzin noemt alleen wat bekend is');
balk=nette(c.actueelResultaatHtml(resDag,true,{za:standDuur.za,tot:standDuur.tot,jaar:'2026',stand:null}));
assert(balk.includes('volgt zodra de prijzen er zijn'));assert(balk.includes('<span class="be-dag-uitleg">Verschil volgt zodra de prijzen er zijn.</span>'));assert(balk.includes(cel('Zonder accu, vast','','€ 10,44')));assert(!balk.includes('Met accu'));
balk=nette(c.actueelResultaatHtml(resDag,false,Object.assign({},standDuur,{stand:null,reden:'accu'})));
assert(balk.includes('volgt: accumeting onvolledig'));assert(balk.includes('<span class="be-dag-uitleg">Verschil volgt: accumeting onvolledig.</span>'));
// In elke vorm heeft elke regel drie cellen, en blijven de elementen in balans.
for(const vorm of [null,standDuur,Object.assign({},standDuur,{stand:null})]){const t=c.actueelResultaatHtml(resDag,true,vorm),tel=k=>(t.match(new RegExp('class="be-dag-'+k+'[ "]','g'))||[]).length;
 assert.equal(tel('naam'),tel('midden'));assert.equal(tel('naam'),tel('eind'));assert.equal((t.match(/<span/g)||[]).length,(t.match(/<\/span>/g)||[]).length);assert.equal((t.match(/<div/g)||[]).length,(t.match(/<\/div>/g)||[]).length);}

// "Vandaag tot nu toe" in Financieel: de volledige opbouw en de uitleg bij de dagstand.
const standVol=Object.assign({},standDuur,{stand:Object.assign({prijs:0.385},standDuur.stand)});
let vd=nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},true));
// Zit er een correctie thuisbatterij in wat je met accu betaalde (vanaf 2027), dan staat die erbij: anders is de regel niet
// na te rekenen (review 22-12-2026). Zonder correctie niets.
assert(!vd.includes('correctie thuisbatterij</th>'));
{const metCorr=nette(c.beOvVandaagHtml({res:resDag,dagstand:Object.assign({},standVol,{stand:Object.assign({},standVol.stand,{corrEur:1.76})}),aan:true},true));
 assert(metCorr.includes('Met accu betaald · 40,4 kWh afname, 0,8 kWh teruglevering · na € 1,76 correctie thuisbatterij</th>'),metCorr.slice(metCorr.indexOf('Met accu betaald'),metCorr.indexOf('Met accu betaald')+160));}
for(const stuk of ['<details id="za-vandaag" style="margin-top:12px" open><summary>Vandaag tot nu toe · tot 22:54</summary>','Met accu betaald · 40,4 kWh afname, 0,8 kWh teruglevering</th><td>€ 15,38</td>',
 'Accu voller dan om middernacht · ≈ 2,0 kWh × € 0,385 (kostprijs laden vandaag)</th><td>− € 0,77</td>','<tr class="known-row"><th scope="row">Kosten van vandaag met accu</th><td>€ 14,61</td>','Zonder accu, vast contract · 32,8 kWh afname · € 0,318 per kWh</th><td>€ 10,44</td>',
 'Zonder accu, dynamisch contract</th><td>€ 12,46</td>','Met accu ten opzichte van vast</th><td><span class="negative">€ 4,17 duurder</span></td>','Met accu ten opzichte van dynamisch</th><td><span class="negative">€ 2,15 duurder</span></td>',
 'De accu is nu voller dan om middernacht.','niet uit het laadpercentage. Die stroom telt tegen wat het laden van vandaag per kWh kostte','Tussenstand incl. energiebelasting en btw, zonder vaste kosten. Teruglevering telt als gesaldeerd.'])assert(vd.includes(stuk),'vandaag bevat: '+stuk);
assert(!vd.includes('Geplande inkoop'),'zonder geplande kwartieren geen tweede tabel');assert(!/NaN|undefined|Infinity/.test(vd));
assert(nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},false)).includes('<details id="za-vandaag" style="margin-top:12px"><summary>'),'dichtgeklapt blijft dicht');
assert.equal(c.beOvVandaagHtml(null,true),'');assert.equal(c.beOvVandaagHtml({res:resDag,dagstand:null,aan:true},true),'');
// 7.9: met de instellingen erbij noemt de tabel het vaste contract en de uitleg het verliesmodel.
{
 const metAcm=nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},true,settings({rates:{'2025':0.10154,'2026':EB,'2027':EB27}},{vastBron:'acm'})));
 assert(/Zonder accu, vast contract \(1 jaar vast, afgesloten \d+ \w+ 20\d\d voor € 0,\d{3}( \(mediaan van \w+ 20\d\d\))?\) · /.test(metAcm),'het contract in de tabel: '+(metAcm.match(/Zonder accu, vast contract[^<]{0,120}/)||[''])[0]);
 // Beide looptijden in de tabel, eerst 1 jaar en dan 2 jaar, elk met zijn eigen verschil.
 const i1=metAcm.indexOf('Zonder accu, vast contract (1 jaar vast, afgesloten'),i2=metAcm.indexOf('Zonder accu, vast contract (2 jaar of langer vast, afgesloten');
 assert(i1>0&&i2>i1,'twee regels vast, 1 jaar eerst');assert(metAcm.indexOf('Met accu ten opzichte van 1 jaar vast')>i2&&metAcm.indexOf('Met accu ten opzichte van 2 jaar vast')>metAcm.indexOf('Met accu ten opzichte van 1 jaar vast'));
 assert(!metAcm.includes('Met accu ten opzichte van vast<'));
 {
  const st2=settings({rates:{'2025':0.10154,'2026':EB,'2027':EB27}},{vastBron:'acm2'}),vandaag=c.beOvDatum.format(new Date(standVol.tot)),t2=c.beOvCmpTarief(st2,standVol.jaar,vandaag);
  const vast2=standVol.za.imp*t2.vastAf-standVol.za.exp*t2.vastTerug;
  assert(metAcm.slice(i2,i2+260).includes('</th><td>'+nette(c.beOvKostenTekst(vast2))+'</td>'),'2 jaar vast: dezelfde kWh tegen dat tarief: '+metAcm.slice(i2,i2+260));
  // Is 2 jaar de keuze, dan staat de tabel in dezelfde volgorde en is 1 jaar de tweede berekening.
  const om=nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},true,st2));
  assert(om.indexOf('(1 jaar vast, afgesloten')>0&&om.indexOf('(2 jaar of langer vast, afgesloten')>om.indexOf('(1 jaar vast, afgesloten'));
 }
 const metEigen=nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},true,settings()));
 assert(metEigen.includes('Met accu ten opzichte van vast<')&&!metEigen.includes('2 jaar'),'eigen tarief: één regel');
 assert(metEigen.includes('Zonder accu, vast contract (eigen tarief € 0,1900 kaal) · '));
 const viaNet=nette(c.beOvVandaagHtml({res:resDag,aan:true,dagstand:Object.assign({},standVol,{za:Object.assign({},standVol.za,{meting:'model'})})},true,settings(null,{idleW:150,rte:85})));
 assert(viaNet.includes('Zonder accu is geschat uit netmeter − accu − verlies volgens je verliesmodel (150 W stilstand, 85% rendement).'));
 if(standVol.za.meting==='omvormer')assert(metEigen.includes('zoals de omvormer ze meet; stilstand en rendement van de accu spelen daarin geen rol.'));
}
// Accu leger, 2027, panelen buiten de omvormer, metingen ontbreken.
vd=nette(c.beOvVandaagHtml({res:resDag,aan:false,dagstand:Object.assign({},standDuur,{za:Object.assign({},standDuur.za,{exp:1.24,deel:true,meting:'net'}),jaar:'2027',stand:Object.assign({},standDuur.stand,{prijs:0.385,voorraad:-1.5,voorraadEur:-0.58,verschilVast:-0.31,verschilDyn:0.04})})},true));
for(const stuk of ['Accu leger dan om middernacht · ≈ 1,5 kWh × € 0,385 (kostprijs laden vandaag)</th><td>+ € 0,58</td>','daarom de prijs van vandaag.','32,8 kWh afname, 1,2 kWh teruglevering','<span class="positive">€ 0,31 goedkoper</span>','De accu is nu leger dan om middernacht.',
 'Zonder accu is geschat uit netmeter − accu − verlies.','Een deel van de metingen van vandaag ontbreekt.'])assert(vd.includes(stuk),'vandaag bevat: '+stuk);
assert(!vd.includes('Teruglevering telt als gesaldeerd'),'vanaf 2027 niet meer');
// Negatieve kostprijs: het teken volgt het bedrag.
vd=nette(c.beOvVandaagHtml({res:resDag,aan:true,dagstand:Object.assign({},standDuur,{stand:Object.assign({},standDuur.stand,{voorraad:6.4,voorraadEur:-0.21,prijs:-0.033})})},true));
assert(vd.includes('Accu voller dan om middernacht · ≈ 6,4 kWh × − € 0,033 (kostprijs laden vandaag)</th><td>+ € 0,21</td>'),'geen "− € -0,21"');
// 7.7: waar de kWh vandaan komen (laden en ontladen aan de accu, omgerekend), in de popup en in Financieel.
const metTellers=Object.assign({},standDuur,{za:Object.assign({},standDuur.za,{laden:22.1,ontladen:15.1}),stand:Object.assign({},standDuur.stand,{voorraad:6.9,voorraadEur:2.17})});
const kwhZin='Sinds middernacht 22,1 kWh geladen en 15,1 kWh ontladen, gemeten aan de accu. Omgerekend naar stroom van het net (met het rendement uit Tarieven en verliezen) is de accu ≈ 6,9 kWh voller. Wat je netto van het net nam (import − export), ging ook naar je eigen verbruik en naar verliezen; dat is dus meer.';
assert(nette(c.actueelResultaatHtml(resDag,true,metTellers)).includes('middernacht. '+kwhZin+' Die stroom telt tegen'),'popup: kWh-zin in de tooltip');
assert(nette(c.beOvVandaagHtml({res:resDag,dagstand:metTellers,aan:true},true)).includes('niet uit het laadpercentage. '+kwhZin+' Die stroom telt tegen'),'Financieel: kWh-zin in de uitleg');
assert(c.beOvVoorraadKwhZin(Object.assign({},metTellers.za,{laden:5,ontladen:9}),{voorraad:-4.3}).includes('≈ 4,3 kWh leger.'));
assert.equal(c.beOvVoorraadKwhZin(standDuur.za,metTellers.stand),'','zonder tellers geen zin');
assert(!/  /.test(nette(c.actueelResultaatHtml(resDag,true,standDuur)).replace(/> </g,'')),'geen dubbele spatie zonder tellers');
// 7.7: de prijs van het verschil in accu-inhoud zegt waar hij vandaan komt.
assert.equal(c.beOvVoorraadPrijsTekst({prijsBron:'inkoop',voorraad:1}).kort,'gem. inkoopprijs vandaag');
assert.equal(c.beOvVoorraadPrijsTekst({prijsBron:'vast',voorraad:1}).kort,'vast tarief');
assert(c.beOvVoorraadPrijsTekst({prijsBron:'inkoop',voorraad:-1}).zin.startsWith('Vandaag is nog niet geladen; die stroom telt tegen de gemiddelde inkoopprijs van vandaag. Wat die stroom gisteren kostte'));
assert(!c.beOvVoorraadPrijsTekst({prijsBron:'laden',voorraad:1}).zin.includes('gisteren'));assert(!vd.includes('€ -'));assert(vd.includes('toen terugleveren geld kostte'));
// Geen stand: de reden, en alleen wat bekend is.
vd=nette(c.beOvVandaagHtml({res:resDag,aan:true,dagstand:Object.assign({},standDuur,{stand:null,reden:'accu'})},true));
assert(vd.includes('ontbreekt een deel van het accuvermogen'));assert(vd.includes('Zonder accu, vast contract · 32,8 kWh afname</th><td>€ 10,44</td>'));assert(!vd.includes('Met accu betaald'));
assert(nette(c.beOvVandaagHtml({res:resDag,aan:true,dagstand:Object.assign({},standDuur,{stand:null})},true)).includes('Nog niet alle stroom met accu heeft een prijs; het verschil volgt.'));
// Geplande inkoop: het geplande deel en wat erboven kwam, per soort, met de uitleg van de regel.
const metPlan=Object.assign({},resDag,{gemengd:{kwartieren:2,boven:1,dynKwh:6,dynEur:1.95,afrr:{kwh:0.5,eur:0.16,onbekendKwh:0},onbalans:{kwh:0.2,eur:0.05,onbekendKwh:0.2},perKwartier:{}}});
vd=nette(c.beOvVandaagHtml({res:metPlan,dagstand:standVol,aan:true},true));
for(const stuk of ['Gepland, dynamische prijs · 6,00 kWh × gem. € 0,325</th><td>€ 1,95</td>','Boven het plan, aFRR-prijs · 0,50 kWh × gem. € 0,320</th><td>€ 0,16</td>','Boven het plan, onbalansprijs · 0,20 kWh × gem. € 0,250</th><td>≈ € 0,05</td>',
 'Geplande inkoop (all-in):','In 1 van de 2 kwartieren met aFRR bleef de afname binnen het plan.','Voor 0,20 kWh is de onbalansprijs nog niet bekend','zijn die kwartieren gearceerd'])assert(vd.includes(stuk),'vandaag bevat: '+stuk);
assert(!vd.includes('aFRR-prijs nog niet bekend'));assert(nette(c.beOvVandaagHtml({res:metPlan,dagstand:standVol,aan:false},true)).includes('Geplande inkoop (kale prijs):'));
assert.equal((vd.match(/<table/g)||[]).length,2);assert.equal((vd.match(/<tr/g)||[]).length,(vd.match(/<\/tr>/g)||[]).length);
// Per kwartier: de berekening van het dynamische contract zonder accu (kwartier in beOvVandaag en het uitklapdeel).
// 400 W verbruik; in het tweede uur 1600 W zon. Uur 1 € 0,10, uur 2 om en om € 0,10 en € 0,30, uur 3 zonder prijs.
// De zon gaat binnen één milliseconde aan en uit, zodat elk kwartier een rond getal heeft.
const uurPrijs=ms=>ms<m0+uur?0.1:ms<m0+2*uur?((ms-m0)/900000%2?0.3:0.1):null,KQ=900000;
const kwRuw=(tot,extra)=>{const r=[];for(let t=m0;t<=tot;t+=30000)r.push(Object.assign({t,l:400,p:t>=m0+uur&&t<m0+2*uur?1600:0,bo:0},extra));
 return r.concat([Object.assign({t:m0+uur-1,l:400,p:0,bo:0},extra),Object.assign({t:m0+2*uur-1,l:400,p:1600,bo:0},extra)]).filter(x=>x.t<=tot);};
const zaUur=c.beOvVandaag(kwRuw(m0+2.5*uur),m0,m0+2.5*uur,settings(),uurPrijs);
assert.equal(Object.keys(zaUur.kwartier).length,10);
let kq=zaUur.kwartier[m0];tot(kq.imp,0.1,'kwartier: afname',1e-6);tot(kq.exp,0,'kwartier: geen teruglevering',1e-6);tot(kq.pv,0,'kwartier: geen zon',1e-6);assert.equal(kq.kaal,0.1);
tot(kq.af,0.121+0.02+EBB,'kwartier: afnameprijs',1e-9);tot(kq.terug,0.121-0.02+EBB,'kwartier: terugleverprijs',1e-9);
kq=zaUur.kwartier[m0+5*KQ];tot(kq.imp,0,'zon: geen afname',1e-6);tot(kq.exp,0.3,'zon: teruglevering',1e-6);tot(kq.pv,0.4,'zon: opwek',1e-6);tot(kq.imp-kq.exp+kq.pv,0.1,'verbruik = afname − teruglevering + opwek',1e-6);
assert.equal(kq.kaal,0.3);tot(kq.af,0.363+0.02+EBB,'elk kwartier zijn eigen prijs',1e-9);tot(kq.terug,0.363-0.02+EBB,'ook bij teruglevering',1e-9);
kq=zaUur.kwartier[m0+8*KQ];assert.equal(kq.kaal,null);assert.equal(kq.af,null);assert.equal(kq.terug,null);tot(kq.imp,0.1,'zonder prijs wel de kWh',1e-6);assert.equal(zaUur.dyn,null);
// De kwartieren tellen op tot de dagwaarden.
const zaTwee=c.beOvVandaag(kwRuw(m0+2*uur),m0,m0+2*uur,settings(),uurPrijs),kwLijst=za=>Object.keys(za.kwartier).map(k=>za.kwartier[k]);
tot(kwLijst(zaTwee).reduce((t,k)=>t+k.imp*k.af-k.exp*k.terug,0),zaTwee.dyn,'som van de kwartieren = het dynamische bedrag',1e-12);tot(kwLijst(zaTwee).reduce((t,k)=>t+k.imp,0),zaTwee.imp,'afname',1e-12);tot(kwLijst(zaTwee).reduce((t,k)=>t+k.exp,0),zaTwee.exp,'teruglevering',1e-12);
const zaHeel=c.beOvVandaag(ruw,m0,heleDag,sDag,tien);assert.equal(kwLijst(zaHeel).length,96);tot(kwLijst(zaHeel).reduce((t,k)=>t+k.imp*k.af-k.exp*k.terug,0),zaHeel.dyn,'hele dag met zon en accu',1e-9);
tot(kwLijst(zaHeel).reduce((t,k)=>t+k.pv,0),3.2*0.97,'opwek van de dag: twee uur 1600 W tegen 97%',0.01);tot(kwLijst(zaHeel).reduce((t,k)=>t+k.imp-k.exp+k.pv,0),9.6,'verbruik van de dag: 400 W',0.01);
// Per uur afgerekend: elk kwartier krijgt de uurprijs. Zon tegen het ingestelde rendement, en zon buiten de omvormer telt mee.
kq=c.beOvVandaag(kwRuw(m0+2*uur),m0,m0+2*uur,settings(null,{dynUur:true}),uurPrijs).kwartier[m0+5*KQ];tot(kq.kaal,0.2,'uurgemiddelde',1e-9);tot(kq.af,0.242+0.02+EBB,'uurprijs',1e-9);
kq=c.beOvVandaag(kwRuw(m0+2*uur),m0,m0+2*uur,settings(null,{pvEff:97}),uurPrijs).kwartier[m0+5*KQ];tot(kq.pv,0.388,'opwek tegen 97%',1e-6);tot(kq.exp,0.288,'teruglevering volgt de opwek',1e-6);
tot(c.beOvVandaag(monsters(()=>({l:400,p:1000,g:200,bo:0}),30000,m0,m0+uur),m0,m0+uur,settings(),tien).kwartier[m0].pv,0.3,'zon op en buiten de omvormer',1e-6);
// Netmeter − accu: de opwek alleen als de omvormer die meet; ontbreekt hij in een deel van het kwartier, dan is hij onbekend.
const sKwModel=settings(null,{verlies:'model'}),sKwNet=settings(null,{meting:'net'});
assert.equal(c.beOvVandaag(monsters(()=>({bo:0,po:400}),30000,m0,m0+uur),m0,m0+uur,sKwModel,tien).kwartier[m0].pv,null);
const zaModel=c.beOvVandaag(monsters(h=>h>=0.25&&h<0.5?{bo:0,po:400}:{l:400,p:0,bo:0,po:400},30000,m0,m0+uur),m0,m0+uur,sKwModel,tien);
assert.equal(zaModel.meting,'model');assert.equal(zaModel.kwartier[m0+KQ].pv,null);assert.equal(zaModel.kwartier[m0].pv,null,'ook het kwartier waarin de meting wegvalt');tot(zaModel.kwartier[m0+3*KQ].pv,0,'de rest wel',1e-9);tot(zaModel.kwartier[m0+KQ].imp,0.1,'de afname blijft bekend',1e-6);
// Het uitklapdeel: per kwartier kWh × prijs = bedrag, en het totaal is het dynamische bedrag van de eerste tabel.
const dagKw=(za,stand,extra)=>({res:resDag,aan:true,dagstand:Object.assign({za:za,tot:m0+2*uur,jaar:'2026',stand:stand,reden:''},extra)}),standTwee=c.beOvDagstand(zaTwee,{imp:3,exp:1,inkoop:0.7,verkoop:0.05},settings(),'2026');
vd=nette(c.beOvVandaagHtml(dagKw(zaTwee,standTwee),true,settings(),true));
for(const stuk of ['<details id="za-kwartieren" style="margin-top:10px" open><summary>Per kwartier: zonder accu op een dynamisch contract</summary>','Zonder accu, dynamisch contract · gem. € 0,252 per kWh afname</th><td>€ 0,30 opbrengst</td>',
 '<th scope="col">Kwartier</th><th scope="col">Verbruik<small','>Opwek<small','>Afname<small','>Teruglevering<small','>EPEX-prijs<small style="display:block;font-weight:400;text-transform:none;letter-spacing:0">kaal, € per kWh</small>','>Prijs teruglevering<small',
 'afname × prijs − teruglevering × prijs</small></th></tr></thead>',
 '<tr><th scope="row">00:00</th><td>0,100</td><td>0,000</td><td>0,100</td><td>0,000</td><td>0,1000</td><td>0,2518</td><td>0,2118</td><td>€ 0,025</td></tr>',
 '<tr><th scope="row">01:15</th><td>0,100</td><td>0,400</td><td>0,000</td><td>0,300</td><td>0,3000</td><td>0,4938</td><td>0,4538</td><td>− € 0,136</td></tr>',
 '<tfoot><tr class="known-row"><th scope="row">Totaal</th><td>0,800</td><td>1,600</td><td>0,400</td><td>1,200</td><td></td><td>gem. 0,2518</td><td>gem. 0,3328</td><td>€ 0,30 opbrengst</td></tr></tfoot>',
 'de accu staat hier niet in. Verbruik en opwek zoals de omvormer ze meet. De opwek telt tegen 100% van de meting','Het lopende kwartier is nog niet compleet.',
 'Prijs afname = EPEX-prijs × 1,21 (btw) + € 0,0200 opslag + € 0,1108 energiebelasting. Prijs teruglevering = EPEX-prijs × 1,21 − € 0,0200 opslag + € 0,1108 energiebelasting (gesaldeerd). De opslag is aan te passen'])assert(vd.includes(stuk),'per kwartier bevat: '+stuk);
assert.equal((vd.split('<details id="za-kwartieren"')[1].match(/<th scope="row">/g)||[]).length,9,'acht kwartieren en het totaal');assert.equal((vd.match(/<table/g)||[]).length,2);assert(!vd.includes('uurgemiddelde'));assert(!vd.includes('Met accu</th>'));
// Dichtgeklapt; zonder instellingen (een aanroep van vóór dit deel) of zonder kwartieren geen tabel.
assert(nette(c.beOvVandaagHtml(dagKw(zaTwee,standTwee),true,settings(),false)).includes('<details id="za-kwartieren" style="margin-top:10px"><summary>'));assert(!nette(c.beOvVandaagHtml(dagKw(zaTwee,standTwee),true)).includes('za-kwartieren'));
assert(!nette(c.beOvVandaagHtml({res:resDag,dagstand:standVol,aan:true},true,settings(),true)).includes('za-kwartieren'));
// Geen teruglevering vandaag: die kolommen en die formule vervallen.
const zaAf=c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0}),30000,m0,m0+uur),m0,m0+uur,settings(),tien);
vd=nette(c.beOvVandaagHtml(dagKw(zaAf,null,{tot:m0+uur}),true,settings(),true));
for(const stuk of ['<tr><th scope="row">00:00</th><td>0,100</td><td>0,000</td><td>0,100</td><td>0,1000</td><td>0,2518</td><td>€ 0,025</td></tr>','afname × prijs</small></th></tr></thead>',
 '<th scope="row">Totaal</th><td>0,400</td><td>0,000</td><td>0,400</td><td></td><td>gem. 0,2518</td><td>€ 0,10</td></tr>','energiebelasting. De opslag is aan te passen'])assert(vd.includes(stuk),'zonder teruglevering bevat: '+stuk);
assert(!vd.includes('Teruglevering<small'));assert(!vd.includes('Prijs teruglevering'));
// Een kwartier zonder prijs: geen prijs en geen bedrag in die rij, en het totaal volgt.
vd=nette(c.beOvVandaagHtml(dagKw(zaUur,null,{tot:m0+2.5*uur}),true,settings(),true));
for(const stuk of ['<tr><th scope="row">02:00</th><td>0,100</td><td>0,000</td><td>0,100</td><td>0,000</td><td>—</td><td>—</td><td>—</td><td>prijs volgt</td></tr>','<td>gem. 0,2518</td><td>gem. 0,3328</td><td>prijzen volgen</td></tr></tfoot>',
 'Zonder accu, dynamisch contract</th><td>prijzen volgen</td>'])assert(vd.includes(stuk),'zonder prijs bevat: '+stuk);
// Negatieve beursprijs, en een kwartier zonder stroom en zonder prijs.
vd=nette(c.beOvVandaagHtml(dagKw(c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0}),30000,m0,m0+uur),m0,m0+uur,settings(),()=>-0.05),null),true,settings(),true));
assert(vd.includes('<td>− 0,0500</td><td>0,0703</td><td>€ 0,007</td></tr>'),'negatieve prijs met een minteken');
vd=nette(c.beOvVandaagHtml(dagKw(c.beOvVandaag(monsters(h=>({l:h<=0.25?0:400,p:0,bo:0}),30000,m0,m0+uur),m0,m0+uur,settings(),ms=>ms===m0?null:0.1),null),true,settings(),true));
assert(vd.includes('<tr><th scope="row">00:00</th><td>0,000</td><td>0,000</td><td>0,000</td><td>—</td><td>—</td><td>—</td></tr>'),'niets te prijzen: een streepje, geen "prijs volgt"');assert(!vd.includes('prijzen volgen'),'het totaal blijft bekend');
// Panelen of verbruik buiten de omvormer om: geen verbruik en opwek. Verliesmodel: het verbruik is afgeleid. Opwek deels onbekend: streepjes.
vd=nette(c.beOvVandaagHtml(dagKw(c.beOvVandaag(monsters(()=>({l:400,p:0,bo:0,po:400}),30000,m0,m0+uur),m0,m0+uur,sKwNet,tien),null),true,sKwNet,true));
assert(vd.includes('<th scope="col">Kwartier</th><th scope="col">Afname<small'));assert(vd.includes('<tr><th scope="row">00:00</th><td>0,100</td><td>0,1000</td>'));assert(vd.includes('de accu staat hier niet in. Afname en teruglevering komen uit netmeter − accu − verlies. Afname en teruglevering binnen'));assert(!vd.includes('Opwek'));
vd=nette(c.beOvVandaagHtml(dagKw(zaModel,null),true,sKwModel,true));
for(const stuk of ['Afname en teruglevering komen uit netmeter − accu − verlies; het verbruik is daaruit afgeleid (afname − teruglevering + opwek). De opwek telt tegen 100%','<tr><th scope="row">00:15</th><td>—</td><td>—</td><td>0,100</td>',
 '<tr><th scope="row">00:45</th><td>0,100</td><td>0,000</td><td>0,100</td>','<th scope="row">Totaal</th><td>—</td><td>—</td><td>0,400</td>'])assert(vd.includes(stuk),'verliesmodel bevat: '+stuk);
assert(!nette(c.beOvVandaagHtml(dagKw(c.beOvVandaag(monsters(()=>({bo:0,po:400}),30000,m0,m0+uur),m0,m0+uur,sKwModel,tien),null),true,sKwModel,true)).includes('Opwek<small'),'nergens opwek gemeten: geen kolommen');
// De formule volgt de instellingen en het jaar.
const formule=(st,jaar)=>nette(c.beOvVandaagHtml(dagKw(zaTwee,null,{jaar:jaar||'2026'}),true,st,true));
assert(formule(settings(null,{dynFeeTerug:'bij'})).includes('Prijs teruglevering = EPEX-prijs × 1,21 + € 0,0200 opslag + € 0,1108 energiebelasting (gesaldeerd).'));
assert(formule(settings(null,{dynFeeTerug:'geen'})).includes('Prijs teruglevering = EPEX-prijs × 1,21 + € 0,1108 energiebelasting (gesaldeerd).'));
vd=formule(settings(),'2027');assert(vd.includes('+ € 0,1065 energiebelasting. Prijs teruglevering = EPEX-prijs − € 0,0200 opslag, zonder btw en zonder energiebelasting.'));
vd=formule(settings(null,{dynUur:true}));assert(vd.includes('uurgemiddelde, kaal, € per kWh'));assert(vd.includes('Er wordt per uur afgerekend: elk kwartier krijgt het gemiddelde van de vier kwartierprijzen van dat uur.'));
// Per kwartier in het paneel: de berekening van één gekozen dag, met de aansluiting op het bedrag in "Per dag".
const vKw=vergelijk(sRuim,'2026-03-01','2026-03-31',cache,prijzen),kwKeys=vKw.dagen.map(x=>x.key),kwVan=(vg,st,k)=>c.beOvDagKwartieren(cache[k],c.beOvVerliesModel(st.compare),prijzen[k],vg.meting,!!st.compare.dynUur,c.beOvCmpTarief(st,k.slice(0,4)));
const kwPaneel=(vg,st,k,extra)=>nette(c.beOvPaneelHtml(vg,st,ctx(Object.assign({kwartier:{dag:k,dagen:vg.dagen.map(x=>x.key),rijen:kwVan(vg,st,k)}},extra))));
paneel=kwPaneel(vKw,sRuim,'2026-03-02');
let kwDeel=paneel.split('<details id="za-kwartier-dag"')[1].split('</details>')[0];
for(const stuk of [' style="margin-top:12px"><summary>Per kwartier: een dag zonder accu op een dynamisch contract</summary>','Dag<select id="za-kw-dag"><option value="2026-03-01">1 mrt 2026</option><option value="2026-03-02" selected>2 mrt 2026</option>',
 '<th scope="col">Kwartier</th><th scope="col">Verbruik<small','<tr><th scope="row">00:00</th><td>0,100</td><td>0,000</td><td>0,100</td><td>0,000</td><td>0,1000</td><td>0,2518</td><td>0,2118</td><td>€ 0,025</td></tr>',
 '<tfoot><tr class="known-row"><th scope="row">Totaal</th><td>9,600</td><td>3,104</td><td>8,800</td><td>2,304</td><td></td><td>gem. 0,2518</td><td>gem. 0,2118</td><td>€ 1,73</td></tr>',
 '<tr><th scope="row">Vaste leveringskosten</th><td colspan="8">+ € 0,20</td></tr><tr class="known-row"><th scope="row">Deze dag in “Per dag”</th><td colspan="8">€ 1,93</td></tr></tfoot>',
 'Verbruik en opwek zoals de omvormer ze meet. De opwek telt tegen 97% van de meting, zoals een gewone zonne-omvormer zou leveren. Binnen een kwartier zijn afname en teruglevering tegen elkaar weggestreept.</p>',
 'Prijs afname = EPEX-prijs × 1,21 (btw) + € 0,0200 opslag + € 0,1108 energiebelasting.'])assert(kwDeel.includes(stuk),'per kwartier in het paneel bevat: '+stuk);
assert.equal((kwDeel.match(/<th scope="row">/g)||[]).length,96+3,'96 kwartieren, het totaal en twee regels eronder');assert(!kwDeel.includes('Verrekening over het contractjaar'),'de kwartieren tellen op tot het dagbedrag');assert(!kwDeel.includes('lopende kwartier'));
// De som van de kwartieren plus de vaste kosten is het bedrag van die dag, voor elke dag van de vergelijking.
for(const k of kwKeys){const som=kwVan(vKw,sRuim,k).reduce((t,x)=>t+x.imp*x.af-x.exp*x.terug,0);tot(som+sRuim.compare.dynDay,vKw.dagen.find(x=>x.key===k).dyn,'kwartieren sluiten aan op de dag '+k,1e-9);}
// Wijkt het dagbedrag af (saldering of energiebelasting over het contractjaar), dan staat het verschil er als eigen regel.
const vKwAnders=delta=>Object.assign({},vKw,{dagen:vKw.dagen.map(x=>x.key==='2026-03-02'?Object.assign({},x,{dyn:x.dyn===null||delta===null?null:x.dyn+delta}):x)});
assert(kwPaneel(vKwAnders(0.5),sRuim,'2026-03-02').includes('<tr><th scope="row">Verrekening over het contractjaar (saldering en energiebelasting)</th><td colspan="8">+ € 0,50</td></tr><tr><th scope="row">Vaste leveringskosten</th><td colspan="8">+ € 0,20</td></tr><tr class="known-row"><th scope="row">Deze dag in “Per dag”</th><td colspan="8">€ 2,43</td></tr>'));
assert(kwPaneel(vKwAnders(-0.5),sRuim,'2026-03-02').includes('(saldering en energiebelasting)</th><td colspan="8">− € 0,50</td></tr>'));assert(!kwPaneel(vKwAnders(0.004),sRuim,'2026-03-02').includes('Verrekening over het contractjaar'),'onder een halve cent geen regel');
paneel=kwPaneel(vKwAnders(null),sRuim,'2026-03-02');assert(paneel.includes('<td>€ 1,73</td></tr></tfoot>'),'zonder dagbedrag alleen het totaal');assert(!paneel.split('<details id="za-kwartier-dag"')[1].split('</details>')[0].includes('Vaste leveringskosten'));
// Uitgeklapt blijft uitgeklapt; zonder gekozen dag, zonder dagen of zonder kwartierdata geen tabel.
assert(kwPaneel(vKw,sRuim,'2026-03-02',{delen:{'za-kwartier-dag':true}}).includes('<details id="za-kwartier-dag" style="margin-top:12px" open>'));
assert(!nette(c.beOvPaneelHtml(vKw,sRuim,ctx())).includes('za-kwartier-dag'));assert(!nette(c.beOvPaneelHtml(leegV,sRuim,ctx({kwartier:{dag:'2026-03-02',dagen:kwKeys,rijen:null}}))).includes('za-kwartier-dag'),'zonder dagen in de vergelijking geen deel');
paneel=nette(c.beOvPaneelHtml(vKw,sRuim,ctx({kwartier:{dag:'2026-03-02',dagen:kwKeys,rijen:null}})));assert(paneel.includes('Voor deze dag is er geen bruikbare kwartierdata.'));assert(paneel.includes('id="za-kw-dag"'),'de dagkiezer blijft');
// Panelen of verbruik buiten de omvormer om: een rij per uur, zonder verbruik en opwek.
const vKwNet=vergelijk(sRuimNet,'2026-03-01','2026-03-31',cache,prijzen);paneel=kwPaneel(vKwNet,sRuimNet,'2026-03-02');kwDeel=paneel.split('<details id="za-kwartier-dag"')[1].split('</details>')[0];
for(const stuk of ['<th scope="col">Uur</th><th scope="col">Afname<small','uurgemiddelde, kaal, € per kWh','Per uur wat hetzelfde huis zonder accu','Afname en teruglevering komen uit netmeter − accu − verlies. Binnen een uur zijn afname en teruglevering tegen elkaar weggestreept.',
 'Deze dag in “Per dag”'])assert(kwDeel.includes(stuk),'per uur in het paneel bevat: '+stuk);
assert.equal((kwDeel.match(/<th scope="row">\d\d:00<\/th>/g)||[]).length,24);assert(!kwDeel.includes('Opwek'));assert(!kwDeel.includes('Verrekening over het contractjaar'),'ook per uur sluit de som aan');
// Zonder prijzen voor de dag: de kWh staan er, de bedragen volgen.
paneel=nette(c.beOvPaneelHtml(vKw,sRuim,ctx({kwartier:{dag:'2026-03-02',dagen:kwKeys,rijen:c.beOvDagKwartieren(cache['2026-03-02'],c.beOvVerliesModel(sRuim.compare),null,'omvormer',false,c.beOvCmpTarief(sRuim,'2026'))}})));
assert(paneel.includes('<td>—</td><td>—</td><td>—</td><td>prijs volgt</td></tr>'));assert(paneel.includes('<td>prijzen volgen</td></tr></tfoot>'),'zonder som geen aansluiting op de dag');
// Het jaar van de dag bepaalt de energiebelasting in de formule; ontbreekt die, dan geen formule.
assert(!nette(c.beOvPaneelHtml(vKw,settings({rates:{}},{idleW:150,rte:85,pvEff:97}),ctx({kwartier:{dag:'2026-03-02',dagen:kwKeys,rijen:kwVan(vKw,settings({rates:{}},{idleW:150,rte:85,pvEff:97}),'2026-03-02')}}))).includes('Prijs afname ='));
// Het blok staat bovenaan het paneel, direct onder de inleiding; zonder dagstand staat er niets.
assert(nette(c.beOvPaneelHtml(leegV,sRuim,ctx({vandaag:'<details id="za-vandaag"></details>'}))).includes('meld wat niet klopt.</p><details id="za-vandaag"></details>'));assert(!nette(c.beOvPaneelHtml(leegV,sRuim,ctx())).includes('za-vandaag'));
// actueelDagstand: de lijm tussen de metingen van Actueel en beOvDagstand.
const zetActueel=(code)=>vm.runInContext(code,c);
// De kant met accu begint op hetzelfde moment als de metingen zonder accu (m0); anders geen dagstand.
const dagstandVan=(r,vanaf)=>c.actueelDagstand(r,vanaf===undefined?m0:vanaf);
c.beOvSettings=settings(null,juist);
assert.equal(dagstandVan(resDag),null,'nog geen metingen');
opslag.setItem('be_epex_historie_v1',JSON.stringify({'2026-03-01':{t:m0,p:Array(96).fill(10000)}}));opslag.removeItem('be_epex_historie_vraag_v1');
c.actueelDagEnergie={scope:'demo:2026-03-01',dag:'2026-03-01',start:m0,tot:m0+40*60000,ruw:monsters(()=>({l:400,p:0,bo:0,po:400}),30000,m0,m0+40*60000)};
assert.equal(dagstandVan(resDag),null,'minder dan een uur aan metingen: nog geen dagstand');
c.actueelDagEnergie={scope:'demo:2026-03-01',dag:'2026-03-01',start:m0,tot:heleDag,ruw:ruw};
c.actueelRijen=Array.from({length:96},(_,q)=>({start:m0+q*900000,end:m0+(q+1)*900000,ki:q<8?0.05:0.15,ke:0.03}));
let stand=dagstandVan(resDag);
assert.equal(dagstandVan(resDag,m0+3600000),null,'met accu vanaf een ander moment (browserklok in een andere tijdzone): geen dagstand');
// 7.9: dagtotalen uit bewaarde metingen die al lang ophouden, geven nog geen oordeel; een vers antwoord wel.
c.actueelDagEnergie.bewaard=true;assert.equal(dagstandVan(resDag),null,'bewaarde metingen van maanden oud: geen dagstand');delete c.actueelDagEnergie.bewaard;
assert.equal(stand.jaar,'2026');assert.equal(stand.tot,heleDag);tot(stand.za.imp,8.8,'zonder accu uit de ruwe metingen',0.01);tot(stand.za.dyn,vDag.dyn.stroom,'kwartierprijzen uit de prijshistorie',0.01);
tot(stand.stand.betaald,11.37+40.4*EBB-0.38-0.8*EBB,'met accu, all-in volgens de regels van het jaar');
// De kostprijs van de voorraad komt uit de kwartieren waarin geladen is: 8 kWh uit het net tegen € 0,05 kaal, 2,4 kWh uit de panelen tegen € 0,03.
tot(stand.stand.prijs,(8/E*(0.05*1.21+0.02+EBB)+2.4*0.97*(0.03*1.21-0.02+EBB))/((8+2.4)/E),'kostprijs per ingekochte kWh',2e-3);
assert.deepEqual(JSON.parse(opslag.getItem('be_epex_historie_vraag_v1')),[],'de prijzen van vandaag zijn er al');
// Een klein ongeprijsd restje telt mee tegen de gemiddelde prijs; meer dan een tiende: het verschil volgt.
let rest=dagstandVan(Object.assign({},resDag,{importKwh:42.4,ongeprijsdeImportKwh:2}));tot(rest.stand.betaald,11.37*42.4/40.4+42.4*EBB-0.38-0.8*EBB,'restje opgeschaald');
rest=dagstandVan(Object.assign({},resDag,{importKwh:50,ongeprijsdeImportKwh:9.6}));assert.equal(rest.stand,null);assert(rest.za.vast>0,'zonder accu blijft bekend');
assert.equal(dagstandVan(Object.assign({},resDag,{stukken:0})).stand,null,'nog niets geprijsd');
// Zonder prijshistorie voor vandaag: de EPEX-kaart als bron, en de dag wordt aangevraagd.
opslag.setItem('be_epex_historie_v1','{}');zetActueel('actueelZaPrijs=null;');events.length=0;
stand=dagstandVan(resDag);assert.equal(stand.za.dyn,null,'alleen het eerste kwartier heeft een prijs');assert.deepEqual(JSON.parse(opslag.getItem('be_epex_historie_vraag_v1')),['2026-03-01']);assert.deepEqual(events,['be-epex-historie-vraag']);
// Andere installatie in de metingen, of uitgezet in de instellingen: geen dagstand.
c.actueelDagEnergie=Object.assign({},c.actueelDagEnergie,{scope:'ander:2026-03-01'});assert.equal(dagstandVan(resDag),null);
c.actueelDagEnergie=Object.assign({},c.actueelDagEnergie,{scope:'demo:2026-03-01'});c.beOvSettings=settings(null,Object.assign({},juist,{vandaag:false}));assert.equal(dagstandVan(resDag),null);

// 9. Prijshistorie ophalen (userscript- en extensiewereld): zelfde code in beide. Eén antwoord bevat drie dagen.
module.exports=(async()=>{
 for(const file of ['src/epex.js','extension/chrome/epex.js']){
  const tekst=fs.readFileSync(__dirname+'/../'+file,'utf8'),blok=between("  const HISTORY_ASK=","  document.addEventListener('be-epex-historie-vraag',refreshHistory);",tekst);
  const store={},gevraagd=[],gebeurd=[];let hidden=false,antwoord,schrijven=true;
  const w={Date,JSON,Array,Math,Promise,Intl,Number,String,Object,Event:class{constructor(n){this.type=n;}},setTimeout:f=>f(),
   document:{get hidden(){return hidden;},addEventListener(){},dispatchEvent:e=>gebeurd.push(e.type)},
   read:k=>k in store?store[k]:null,save:(k,x)=>{if(schrijven)store[k]=x;},
   request:async url=>{const m=url.match(/date=(\d{2})-(\d{2})-(\d{4})&interval=INTERVAL_QUARTER&energy_type=ENERGY_TYPE_ELECTRICITY$/);assert(m,'vraagvorm '+url);const dd=m[3]+'-'+m[2]+'-'+m[1];gevraagd.push(dd);return antwoord(dd);},
   normalise:body=>{if(body.fout)throw Error('vorm');return body.rows;}};
  vm.createContext(w);vm.runInContext(blok+';this.run=refreshHistory;',w);
  const zomer=k=>k>'2026-03-29'&&k<='2026-10-25',lengte=k=>k==='2026-03-29'?92:k==='2026-10-25'?100:96;
  const eenDag=(k,n=lengte(k))=>Array.from({length:n},(_,q)=>({start:start(k,zomer(k))+q*900000,end:start(k,zomer(k))+(q+1)*900000,price:0.08537}));
  const buur=(k,stap)=>new Date(Date.parse(k+'T12:00:00Z')+stap*86400000).toISOString().slice(0,10);
  const drie=k=>({rows:[buur(k,-1),k,buur(k,1)].flatMap(x=>eenDag(x))});
  const hist=()=>JSON.parse(store.be_epex_historie_v1||'{}'),zetVraag=l=>{store.be_epex_historie_vraag_v1=JSON.stringify(l);};
  // Niets gevraagd, lege of kapotte vraag: geen verzoek.
  await w.run();zetVraag([]);await w.run();store.be_epex_historie_vraag_v1='{kapot';await w.run();store.be_epex_historie_vraag_v1='"tekst"';await w.run();
  assert.equal(gevraagd.length,0,file);
  // Drie opeenvolgende dagen gevraagd, één ongeldige datum: één verzoek vult ze alle drie.
  antwoord=drie;zetVraag(['2026-03-02','geen-datum','2026-03-03','2026-03-04']);await w.run();
  assert.deepEqual(gevraagd,['2026-03-02','2026-03-04'],'3 maart kwam al mee met 2 maart');
  assert.equal(hist()['2026-03-02'].t,start('2026-03-02'));assert.equal(hist()['2026-03-02'].p.length,96);assert.equal(hist()['2026-03-02'].p[0],8537);
  assert(hist()['2026-03-01'].p&&hist()['2026-03-05'].p,'buurdagen worden bewaard');
  // Al aanwezig: niet opnieuw. Verborgen tabblad: niets.
  await w.run();assert.equal(gevraagd.length,2);
  hidden=true;zetVraag(['2026-03-10']);await w.run();assert.equal(gevraagd.length,2);hidden=false;
  // Zomer- en wintertijd: de dag wordt op Nederlandse datum gesplitst.
  zetVraag(['2026-03-29','2026-10-25']);await w.run();
  assert.equal(hist()['2026-03-29'].p.length,92);assert.equal(hist()['2026-10-25'].p.length,100);assert.equal(hist()['2026-03-28'].p.length,96);
  // Onvolledige dag, gat in de reeks, onbekende vorm: leeg gemarkeerd. Na drie mislukkingen op rij wacht alles een half uur.
  const soorten={'2026-04-10':k=>({rows:eenDag(k,91)}),'2026-04-13':k=>{const r={rows:eenDag(k)};r.rows[50].start+=900000;return r;},'2026-04-16':()=>({fout:true})};
  antwoord=k=>soorten[k]?soorten[k](k):drie(k);zetVraag(Object.keys(soorten).concat(['2026-04-20']));const voor=gevraagd.length;await w.run();
  Object.keys(soorten).forEach(k=>assert(hist()[k].leeg>0&&!hist()[k].p,file+' '+k));
  assert.deepEqual(gevraagd.slice(voor),Object.keys(soorten));assert.equal(hist()['2026-04-20'],undefined);
  assert(Number(store.be_epex_historie_wacht_v1)>Date.now()+1700000,'wachttijd gezet');
  await w.run();assert.equal(gevraagd.length,voor+3,'tijdens de wachttijd geen verzoeken, ook niet na een nieuwe vraag');
  store.be_epex_historie_wacht_v1=String(Date.now()-1);await w.run();
  assert.deepEqual(gevraagd.slice(voor+3),['2026-04-20'],'na de wachttijd gaat de rest door; lege dagen wachten zes uur');
  // Een leeg gemarkeerde dag komt na zes uur terug; een mislukte dag tussen goede dagen stopt de ronde niet.
  const h=hist();h['2026-04-10'].leeg=Date.now()-21600001;store.be_epex_historie_v1=JSON.stringify(h);antwoord=drie;const voor2=gevraagd.length;await w.run();
  assert.deepEqual(gevraagd.slice(voor2),['2026-04-10']);assert.equal(hist()['2026-04-10'].p.length,96);
  // Bewaren lukt niet (opslag vol): één verzoek, daarna stil tot de pagina opnieuw laadt.
  schrijven=false;zetVraag(['2026-05-01','2026-05-10','2026-05-20']);const voor3=gevraagd.length;await w.run();await w.run();
  assert.equal(gevraagd.length,voor3+1,'geen eindeloze herhaling als bewaren mislukt');schrijven=true;
 }
 const zelfde=n=>between("  const HISTORY_ASK=","  mount();mountForecast();",fs.readFileSync(__dirname+'/../'+n,'utf8'));
 assert.equal(zelfde('src/epex.js'),zelfde('extension/chrome/epex.js'),'userscript en extensie halen op dezelfde manier op');
 assert(source.includes(fs.readFileSync(__dirname+'/../src/epex.js','utf8')),'src/epex.js staat letterlijk in de userscript');
 // De extensie-achtergrond laat alleen deze ene vraagvorm naar EnergyZero door.
 const bg=fs.readFileSync(__dirname+'/../extension/chrome/epex-background.js','utf8');let luister;const antwoorden=[],opgehaald=[];
 const b={URL,AbortSignal,chrome:{runtime:{onMessage:{addListener:f=>{luister=f;}}}},fetch:async u=>{opgehaald.push(u);return {status:200,text:async()=>'{}'};}};
 vm.createContext(b);vm.runInContext(bg.replace("if(typeof importScripts==='function')importScripts('afrr-background.js');",''),b);
 const stuur=(url,van='https://dashboard.balansenergie.nl/customer/demo/')=>luister({type:'be-epex-fetch',url},{url:van},r=>antwoorden.push(r));
 const goedeVraag='https://public.api.energyzero.nl/v1/prices?date=20-11-2026&interval=INTERVAL_QUARTER&energy_type=ENERGY_TYPE_ELECTRICITY';
 assert.equal(stuur(goedeVraag),true);assert.deepEqual(opgehaald,[goedeVraag]);
 for(const anders of [goedeVraag.replace('20-11-2026','2026-11-20'),goedeVraag+'&extra=1',goedeVraag.replace('/v1/prices','/v1/other'),goedeVraag.replace('INTERVAL_QUARTER','INTERVAL_HOUR'),goedeVraag.replace('public.api.energyzero.nl','public.api.energyzero.nl.example.org')])stuur(anders);
 stuur(goedeVraag,'https://example.org/');
 assert.equal(opgehaald.length,1,'andere vraagvormen en andere afzenders worden geweigerd');
 // 7.9: correctie thuisbatterij vanaf 2027 in beOvCalculate, per kalendermaand (TNO-memo van 7-12-2026).
 {
  const s27=settings(),r27=[dag('2027-01-10',20,15,{laden:18,ontladen:16}),dag('2027-01-11',10,0),dag('2027-02-01',4,6,{laden:5,ontladen:5}),dag('2026-12-31',20,15,{laden:18,ontladen:16})];
  const vind=(lijst,k)=>lijst.find(x=>x.key===k);
  // Zonder kwartierdata geschat uit de dagtotalen: laden min(20, 18) = 18, ontladen min(15, 16) = 15; januari min(1,1 × 15; 18) = 16,5.
  let uit=c.beOvCalculate(r27,s27),a=vind(uit,'2027-01-10');
  tot(a.corrKwh,16.5,'correctie januari');assert.equal(a.corrBron,'dag');tot(vind(uit,'2027-01-11').corrKwh,0,'dag zonder laden');
  tot(vind(uit,'2027-02-01').corrKwh,Math.min(1.1*5,4),'februari is een eigen periode');assert.equal(vind(uit,'2026-12-31').corrKwh,0,'2026: saldering');
  tot(a.taxable,20-16.5,'belast na correctie');tot(a.ebCreditEx,16.5*EB27,'EB terug');tot(a.ebShown,(20-16.5)*EB27*1.21,'EB op de nota');
  tot(c.beOvTotal(uit.filter(x=>x.key>='2027')).corrKwh,16.5+4,'totaal');
  // Met kwartierdata: per kwartier de minima. Laden 5 + 0 + 0 + 10 = 15, ontladen 0 + 8 + 2 + 0 = 10: min(11; 15) = 11.
  const leeg=n=>Array(n).fill(0),rij=v=>v.concat(leeg(92));
  const kw={'2027-01-10':{t:0,l:null,s:leeg(96),w:leeg(24),c:leeg(24),k:leeg(24),d:leeg(24),gi:rij([5000,0,5000,10000]),ge:rij([0,8000,7000,0]),bc:rij([5000,0,0,13000]),bd:rij([0,9000,2000,0])}};
  uit=c.beOvCalculate(r27,s27,kw);a=vind(uit,'2027-01-10');tot(a.corrKwh,11,'per kwartier');assert.equal(a.corrBron,'kwartier');
  // Een voorlopige dag heeft geen accutellers (laden en ontladen 0, geen accuBekend): onbekend, niet "niets geladen".
  uit=c.beOvCalculate([dag('2027-01-12',40,30,{voorlopig:true,accuBekend:undefined}),dag('2027-01-10',20,15,{laden:18,ontladen:16})],s27);
  assert.equal(vind(uit,'2027-01-12').corrBron,'onbekend');tot(vind(uit,'2027-01-12').corrKwh,0,'volgt later');tot(vind(uit,'2027-01-10').corrKwh,16.5,'de andere dag verandert niet');
  // De prognose rekent verstreken dagen met dezelfde kwartierdata als de bekende stand.
  {
   vm.runInContext(between('  function beOvForecast(','  function beOvApplyMonthResult('),c);
   const dagen=[];for(let t=Date.UTC(2027,0,1);t<Date.UTC(2027,1,1);t+=86400000)dagen.push(dag(new Date(t).toISOString().slice(0,10),20,15,{laden:18,ontladen:16}));
   const kwart=Object.fromEntries(dagen.map(x=>[x.key,Object.assign({},kw['2027-01-10'])])),bekend=c.beOvCalculate(dagen,s27,kwart),pr=c.beOvForecast(dagen,{a:'2027-01-01',b:'2027-02-10'},s27,'2027-02-01',[],kwart);
   assert(pr.rows,'prognose: '+pr.reason);const jan=pr.rows.filter(x=>x.key<'2027-02-01');assert.equal(jan.length,31);
   tot(c.beOvTotal(jan).corrKwh,c.beOvTotal(bekend).corrKwh,'zelfde correctie');tot(c.beOvTotal(jan).result,c.beOvTotal(bekend).result,'zelfde resultaat');tot(c.beOvTotal(jan).corrKwh,31*11,'per kwartier gemeten');
  }
  // Uitgezet, of een prognosedag: geen correctie.
  uit=c.beOvCalculate(r27,settings({},{ebCorrectie:false}),kw);assert.equal(vind(uit,'2027-01-10').corrKwh,0);tot(vind(uit,'2027-01-10').ebCreditEx,0,'geen EB terug');
  uit=c.beOvCalculate([dag('2027-01-10',20,15,{laden:18,ontladen:16,forecast:true})],s27);assert.equal(uit[0].corrKwh,0,'prognose');
  // De ingestelde verliescorrectiefactor (compare.corrFactor). Uit de dagtotalen (laden 18, ontladen 15): 1,2 geeft
  // min(18; 18) = 18 kWh, 1,05 geeft 15,75, 1 geeft 15 en 2 geeft min(30; 18) = 18. Een factor buiten 1 tot 2, of geen
  // getal, rekent met 1,1: 16,5 kWh. Februari (laden 4, ontladen 5) blijft 4 kWh: nooit meer dan uit het net geladen.
  for(const [factor,kwh] of [[1.2,18],[1.05,15.75],[1,15],[2,18],[0.9,16.5],[2.5,16.5],['1,2',16.5],[null,16.5]]){
   uit=c.beOvCalculate(r27,settings({},{corrFactor:factor}));a=vind(uit,'2027-01-10');
   tot(a.corrKwh,kwh,'factor '+factor,1e-9);tot(a.ebCreditEx,kwh*EB27,'EB terug bij factor '+factor,1e-9);tot(a.taxable,20-kwh,'belast bij factor '+factor,1e-9);tot(vind(uit,'2027-02-01').corrKwh,4,'februari bij factor '+factor,1e-9);
  }
  // Met kwartierdata (laden 15, ontladen 10): 1,2 geeft 12 kWh, 1,5 geeft min(15; 15) = 15 en 2 geeft min(20; 15) = 15.
  for(const [factor,kwh] of [[1.2,12],[1.5,15],[2,15]])tot(vind(c.beOvCalculate(r27,settings({},{corrFactor:factor}),kw),'2027-01-10').corrKwh,kwh,'per kwartier, factor '+factor,1e-9);
  // De grens van 10.000 kWh per contractjaar (daarboven een andere schijf: "Nog onbekend") telt de belaste afname, dus
  // ná de correctie. Twee dagen met elk 6.000 kWh afname, 5.000 teruglevering, 5.500 geladen en 5.200 ontladen: uit het
  // net geladen 2 × 5.500 = 11.000, naar het net ontladen 2 × 5.000 = 10.000, correctie min(1,1 × 10.000; 11.000) =
  // 11.000 kWh. Belast 12.000 − 11.000 = 1.000 kWh: bekend. Zonder correctie 12.000 kWh: onbekend.
  const groot=[dag('2027-04-10',6000,5000,{laden:5500,ontladen:5200}),dag('2027-04-11',6000,5000,{laden:5500,ontladen:5200})];
  uit=c.beOvCalculate(groot,s27);
  tot(c.beOvTotal(uit).corrKwh,11000,'correctie over april',1e-6);tot(c.beOvTotal(uit).taxable,1000,'belaste afname',1e-6);
  uit.forEach(x=>tot(x.ebShown,500*EB27*1.21,'onder de grens na de correctie: '+x.key,1e-6));tot(c.beOvTotal(uit).ebShown,1000*EB27*1.21,'EB over 1.000 kWh',1e-6);
  uit=c.beOvCalculate(groot,settings({},{ebCorrectie:false}));
  uit.forEach(x=>assert.equal(x.ebShown,null,'zonder correctie boven de grens: '+x.key));assert.equal(c.beOvTotal(uit).ebShown,null);assert.equal(c.beOvTotal(uit).result,null);
  // Precies op de grens blijft bekend: een derde dag met 9.000 kWh afname maakt 1.000 + 9.000 = 10.000 kWh belast.
  // Een halve kWh meer en het hele contractjaar is onbekend, ook de dagen met correctie.
  uit=c.beOvCalculate(groot.concat([dag('2027-05-01',9000,0)]),s27);tot(c.beOvTotal(uit).taxable,10000,'op de grens',1e-6);tot(c.beOvTotal(uit).ebShown,10000*EB27*1.21,'op de grens: bekend',1e-6);
  uit=c.beOvCalculate(groot.concat([dag('2027-05-01',9000.5,0)]),s27);tot(c.beOvTotal(uit).taxable,10000.5,'net erboven',1e-6);uit.forEach(x=>assert.equal(x.ebShown,null,'boven de grens: '+x.key));
  // Een contractjaar over de jaarwisseling (start 4-11-2026) telt beide delen samen. December 2026: 6.000 kWh afname en
  // 1.000 kWh teruglevering van de panelen, gesaldeerd: 5.000 kWh belast. Januari 2027: 6.000 kWh afname, 5.000 terug,
  // 5.500 geladen en 5.000 ontladen: correctie min(1,1 × 5.000; 5.500) = 5.500, dus 500 kWh belast. Samen 5.500 kWh:
  // bekend, 5.000 kWh tegen de EB van 2026 en 500 kWh tegen die van 2027. Zonder correctie 5.000 + 6.000 = 11.000 kWh:
  // onbekend, ook voor december.
  {
   const oudStart=c.cfg.start;c.cfg.start=new Date('2026-11-04T00:00:00');
   const wissel=[dag('2026-12-01',6000,1000),dag('2027-01-10',6000,5000,{laden:5500,ontladen:5000})];
   uit=c.beOvCalculate(wissel,s27);assert.equal(vind(uit,'2026-12-01').contract,'2026-11-04');assert.equal(vind(uit,'2027-01-10').contract,'2026-11-04');
   tot(vind(uit,'2026-12-01').taxable,5000,'december: gesaldeerd',1e-6);tot(vind(uit,'2027-01-10').taxable,500,'januari: na de correctie',1e-6);
   tot(vind(uit,'2026-12-01').ebShown,5000*EB*1.21,'december: EB 2026',1e-6);tot(vind(uit,'2027-01-10').ebShown,500*EB27*1.21,'januari: EB 2027',1e-6);
   uit=c.beOvCalculate(wissel,settings({},{ebCorrectie:false}));
   assert.equal(vind(uit,'2026-12-01').ebShown,null,'zonder correctie boven de grens: ook december');assert.equal(vind(uit,'2027-01-10').ebShown,null);
   c.cfg.start=oudStart;
  }
  // De periode is de maand, niet de dag: op de ene dag laden uit het net, op de andere ontladen naar het net. Per dag
  // gerekend zou er niets te corrigeren zijn; per maand min(1,1 × 10; 10) = 10 kWh, verdeeld naar het laden.
  uit=c.beOvCalculate([dag('2027-03-05',12,0,{laden:10,ontladen:0}),dag('2027-03-06',1,10,{laden:0,ontladen:10})],s27);
  tot(vind(uit,'2027-03-05').corrKwh,10,'maand: laden op de ene dag, ontladen op de andere');tot(vind(uit,'2027-03-06').corrKwh,0,'verdeeld naar het laden');
  // Wat Financieel van een dag nodig heeft: vóór 2027 de gewone kwartierdata, vanaf 2027 ook de vier reeksen.
  const oud=Object.assign({},kw['2027-01-10']);delete oud.gi;delete oud.ge;delete oud.bc;delete oud.bd;
  assert.equal(c.beOvKwartierKlaar('2026-12-31',oud),true,'een dag van voor 2027 uit een eerdere versie hoeft niet opnieuw');assert.equal(c.beOvKwartierKlaar('2027-01-01',oud),false);
  assert.equal(c.beOvKwartierKlaar('2027-01-10',kw['2027-01-10']),true);assert.equal(c.beOvKwartierKlaar('2026-06-01',null),false);
 }
 console.log('financial-zonder-accu: ok');
})();
if(require.main===module)module.exports.catch(e=>{console.error(e);process.exit(1);});
