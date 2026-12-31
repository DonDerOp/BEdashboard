const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../src/afrr-background.js','utf8');
const CONFIG='be-afrr-market-settings-v1',BUDGET='be-afrr-background-budget-v1',key='LOCAL-TEST-KEY';
const latest='https://api.tennet.eu/publications/v1/balance-delta-high-res/latest';
const mol='https://api.tennet.eu/publications/v1/merit-order-list?date_from=25-10-2026%2011%3A45%3A00&date_to=25-10-2026%2012%3A15%3A00';
let now=Date.parse('2026-10-25T12:03:01Z'),responseStatus=200,retry='',calls=[];
const store=new Map([[CONFIG,{key,enabled:true,environment:'production'}]]);
const local={async get(k){return {[k]:structuredClone(store.get(k))};},async set(values){for(const [k,v] of Object.entries(values))store.set(k,structuredClone(v));},async remove(k){store.delete(k);}};
class Clock extends Date{static now(){return now;}}
function worker(){
 let listener;const chrome={storage:{local},runtime:{onMessage:{addListener(fn){listener=fn;}}}};
 const c={chrome,URL,Date:Clock,AbortSignal,fetch:async(url,options)=>{calls.push({url,options});return {status:responseStatus,headers:{get:()=>retry},text:async()=>'{"publicData":true}'};}};
 vm.createContext(c);vm.runInContext(source,c);
 return (url=latest,sender='https://dashboard.balansenergie.nl/customer/test/')=>new Promise(resolve=>listener({type:'be-afrr-fetch',url},{url:sender},resolve));
}
(async()=>{
 let send=worker();
 assert((await send(latest,'https://evil.example/')).error);assert.equal(calls.length,0);
 assert((await send('https://evil.example/publications/v1/balance-delta-high-res/latest')).error);assert.equal(calls.length,0);
 assert((await send(mol+'&apikey=should-never-be-in-query')).error);assert.equal(calls.length,0);
 assert.equal((await send()).status,200);assert.equal(calls.length,1);assert.equal(calls[0].options.headers.apikey,key);assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.redirect,'error');
 now+=100;assert.equal((await send(mol)).status,429);assert.equal(calls.length,1,'global 1.1-second guard spans endpoints');
 now+=1000;assert.equal((await send(mol)).status,200);
 now-=1100;
 for(let i=1;i<5;i++){now+=12000;assert.equal((await send()).status,200);}
 now+=11000;send=worker();assert.equal((await send()).status,429,'five-per-minute guard survives worker restart');assert.equal(calls.length,6);
 now+=1000;assert.equal((await send()).status,200);
 now+=12000;responseStatus=429;retry='120';assert.equal((await send()).status,429);
 const failedAt=now;now+=60000;send=worker();const before=calls.length;assert.equal((await send(mol)).status,429);assert.equal(calls.length,before,'upstream Retry-After survives worker restart');
 now=failedAt+120000;responseStatus=200;assert.equal((await send()).status,200);
 now+=12000;store.set(BUDGET,{all:[],live:[],mol:Array.from({length:500},(_,i)=>now-500000+i),nextAt:0});
 assert.equal((await send(mol)).status,429);assert.equal((await send()).status,200,'daily MOL cap does not disable live-data allowance');
 // 7.9: verrekenprijzen. Het bereik komt van de echte planWens en settlementPath uit afrr-market.js: de aanvraag van
 // "Beste plan achteraf" (27 dagen, en na halveren tot een dag) en de gewone aanvraag moeten door de controle;
 // langer dan 28 dagen, meer dan een uur voorbij nu en een scheef kwartier niet.
 {
  const market=fs.readFileSync(__dirname+'/../src/afrr-market.js','utf8'),K=900000,H=3600000,D=86400000,host='https://api.tennet.eu';
  const cut=name=>{const a=market.indexOf('  function '+name+'(');assert(a>=0,name);const rest=market.slice(a+3),b=rest.search(/\n  (?:function |const |let |\/\/ )/);return market.slice(a,a+3+b);};
  const opslag=new Map(),box={Date:Clock,Math,Number,JSON,encodeURIComponent,String,localStorage:{getItem:k=>opslag.has(k)?opslag.get(k):null,setItem:(k,v)=>opslag.set(k,v)}};
  vm.createContext(box);
  vm.runInContext("const QUARTER=900000,SETTLEMENT_PATH='/publications/v1/settlement-prices',PLAN_VRAAG='be_onbalans_plan_vraag_v1',PLAN_STATUS='be_onbalans_plan_status_v1';"+
   market.match(/const PLAN_DAGEN=\d+;/)[0]+'const quarter=t=>Math.floor(t/QUARTER)*QUARTER;let planStatusGeheugen=null;\n'+
   ['utcParameter','settlementPath','leesPlanStatus','planWens'].map(cut).join('\n')+'\nglobalThis.api={settlementPath,planWens,quarter,PLAN_DAGEN};',box);
  const {settlementPath,planWens,quarter,PLAN_DAGEN}=box.api;
  store.delete(BUDGET);responseStatus=200;retry='';now=Date.parse('2026-12-31T10:07:00Z');send=worker();
  const stuur=async(naam,bereik,goed)=>{now+=12000;const voor=calls.length,antwoord=await send(host+settlementPath(bereik));
   assert.equal(!antwoord.error&&antwoord.status===200,goed,naam);assert.equal(calls.length,voor+(goed?1:0),naam+': aanvraag naar TenneT');};
  const middernacht=Date.parse('2026-12-30T23:00:00Z');
  for(const [terug,dagen] of [[1,null],[10,null],[30,null],[10,1],[1,1]]){
   opslag.set('be_onbalans_plan_vraag_v1',JSON.stringify({start:middernacht-31*D,end:now,dag:middernacht-terug*D,op:now}));
   opslag.set('be_onbalans_plan_status_v1',JSON.stringify(dagen?{dagen}:{}));
   const wens=planWens(now);assert(wens,'planWens '+terug);
   assert.equal(wens.dagen,dagen||PLAN_DAGEN);
   await stuur('planpagina, dag '+terug+' terug, '+wens.dagen+' dagen',wens,true);
  }
  await stuur('gewoon: laatste 20 uur',{start:quarter(now-20*H),end:quarter(now-2*H)},true);
  await stuur('gewoon: kwartier dat net voorbij is',{start:quarter(now)-K,end:quarter(now)},true);
  await stuur('gewoon: drie dagen inhalen',{start:quarter(now-3*D),end:quarter(now-H)},true);
  await stuur('precies 28 dagen',{start:quarter(now)-28*D+H,end:quarter(now)-H},true);
  await stuur('een kwartier meer dan 28 dagen',{start:quarter(now)-28*D+H-K,end:quarter(now)-H},false);
  await stuur('eind meer dan een uur voorbij nu',{start:quarter(now)-D,end:quarter(now)+K},false);
  await stuur('geen heel kwartier',{start:quarter(now)-D+60000,end:quarter(now)-H},false);
  await stuur('eind voor begin',{start:quarter(now)-H,end:quarter(now)-4*H},false);
  // De biedladder houdt zijn grens van een uur.
  now+=12000;assert((await send(host+'/publications/v1/merit-order-list?date_from=31-12-2026%2008%3A00%3A00&date_to=31-12-2026%2009%3A15%3A00')).error,'biedladder langer dan een uur');
 }
 // Adapter sends no API key through runtime messages and persists privately.
 let sent;const adapterBox={chrome:{storage:{local},runtime:{sendMessage(message,reply){sent=message;reply({status:200,text:'{}'});}}}};
 vm.createContext(adapterBox);vm.runInContext(fs.readFileSync(__dirname+'/../src/afrr-extension.js','utf8'),adapterBox);
 const manager=adapterBox.BEAfrrExtensionManager;assert.equal((await manager.get(CONFIG,{})).key,key);
 await new Promise(resolve=>manager.request({url:latest,headers:{apikey:key},onload:resolve}));
 assert(!JSON.stringify(sent).includes(key));assert.equal(sent.type,'be-afrr-fetch');
 console.log('PASS extension: isolated key storage, fixed endpoints/sender, no key in runtime requests, persistent cross-tab minute/day budgets, restart protection, Retry-After, omitted credentials and the settlement range of the plan page.');
})().catch(e=>{console.error(e);process.exitCode=1;});
