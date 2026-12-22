// 7.9: the Coulomb counter no longer recalculates and rewrites everything on every poll. This checks that the
// shortcuts give exactly what the full work gave:
// A. core.calculate with resume equals a calculation from the start, at every split point, counting in kWh and
//    counting in Ah with the measured voltage profile (what the module does with an FCC capacity);
// B. the module (persist, compute) after every poll holds the rows a full merge gives and the result a full
//    calculation of those rows gives, and writes to IndexedDB only when asked or after STORE_MS;
// C. the hidden tab and leaving the page go through store() and its listeners; a failed write is tried again.
// Synthetic samples, tested against src/ (which the userscript contains literally).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const kern=fs.readFileSync(__dirname+'/../src/coulomb-core-beta.js','utf8'),bron=fs.readFileSync(__dirname+'/../src/coulomb-beta.js','utf8');
const profiel=fs.readFileSync(__dirname+'/../src/voltage-profile.js','utf8');
const between=(a,b)=>{const i=bron.indexOf(a),j=bron.indexOf(b,i);assert(i>=0&&j>i,'anchor: '+a);return bron.slice(i,j);};
const plain=v=>JSON.parse(JSON.stringify(v));
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
// The voltage profile sits next to the core, as on the page: calculate() counts in Ah when the settings name it
// and give a capacity in Ah.
const g={};vm.createContext(g);vm.runInContext(profiel,g);vm.runInContext(kern,g);
const core=g.BEEnergySOC;
assert(g.BEMeasuredVoltage&&g.BEMeasuredVoltage.id,'the voltage profile is loaded');
// Lets what a listener started (a write through store) finish.
const even=async()=>{for(let i=0;i<20;i++)await null;};

// Samples every 30 s of a small battery (so it cycles fast) between empty and full so the low and high trackers, the 5% and 100%
// calibrations and the releases all occur; now and then a gap, a missing power or a missing SoC.
function samples(seed,n,t0){
  const r=rng(seed),rows=[];let t=t0,soc=20+r()*60,power=0,richting=r()<.5?-1:1;
  for(let i=0;i<n;i++){
    t+=r()<.02?400000+Math.floor(r()*600000):30000;
    if(r()<.03)richting=-richting;
    if(soc>=100)richting=1;if(soc<=5)richting=-1;
    power=richting*(500+r()*9000)*(r()<.1?0:1);
    soc=Math.max(5,Math.min(100,soc-power*30/3600/4820*100*(0.8+r()*0.4)));
    rows.push([t,r()<.03?null:Math.round(soc),r()<.02?null:Math.round(power)]);
  }
  return rows;
}

// A. Resume at every split point equals the full calculation. Twice: counting in kWh (a capacity in kWh only), and
// counting in Ah as the module does with an FCC capacity: settings() always names the voltage profile, and with a
// capacity in Ah the charge is integrated through the measured voltage (inputAh, outputAh and the SoC from them).
{
  let gevallen=0,gezien={laag:0,hoog:0,ijk:0,gat:0,anker:0};
  for(const ah of [false,true])for(let seed=1;seed<=40;seed++){
    const rows=samples(seed,220,Date.UTC(2026,11,1)),r=rng(seed*7919+(ah?1:0));
    const manual=seed%3?[]:[{t:rows[40][0],soc:55,kind:'handmatig'},{t:rows[150][0],soc:30,kind:'handmatig'},{t:rows[10][0]+1,soc:99,kind:'not on a sample'}];
    const kwh=seed%5?48.2:10,c=ah?{capacity:kwh,capacityAh:kwh===10?195:940,voltageProfile:g.BEMeasuredVoltage.id}:{capacity:kwh};
    const full=core.calculate(rows,c,manual);
    if(ah)assert(full.inputAh>0&&full.outputAh>0&&full.points.some(p=>p.inputAh>0&&p.inputAh<full.inputAh),'seed '+seed+': Ah mode counts in Ah');
    else assert.equal(full.inputAh,0,'without a capacity in Ah nothing is counted in Ah');
    full.points.forEach(p=>{if(p.lowState.mode==='tracking')gezien.laag++;if(p.highState.mode==='tracking')gezien.hoog++;if(p.gap)gezien.gat++;if(p.anchor&&/ijking/.test(p.anchor.kind))gezien.ijk++;if(p.anchor&&p.anchor.kind==='handmatig')gezien.anker++;});
    for(let s=0;s<12;s++){
      const k=1+Math.floor(r()*(rows.length-1)),deel=core.calculate(rows.slice(0,k),c,manual);
      const verder=core.calculate(rows,c,manual,{points:deel.points.slice(),gaps:deel.gaps,events:deel.events.slice()});
      assert.deepEqual(plain(verder),plain(full),'seed '+seed+(ah?' (Ah)':'')+', resume after '+k+' of '+rows.length);
      // Twice in a row (a poll after a poll).
      const m=Math.min(rows.length,k+1+Math.floor(r()*20)),stap=core.calculate(rows.slice(0,m),c,manual,{points:deel.points.slice(),gaps:deel.gaps,events:deel.events.slice()});
      assert.deepEqual(plain(core.calculate(rows,c,manual,{points:stap.points.slice(),gaps:stap.gaps,events:stap.events.slice()})),plain(full),'seed '+seed+(ah?' (Ah)':'')+', two steps');
      gevallen++;
    }
    // Resume with all points changes nothing; without resume the input is still cleaned (unsorted, duplicate, invalid).
    assert.deepEqual(plain(core.calculate(rows,c,manual,{points:full.points.slice(),gaps:full.gaps,events:full.events.slice()})),plain(full));
    assert.deepEqual(plain(core.calculate([...rows].reverse().concat([rows[3],null,[NaN,1,1]]),c,manual)),plain(full),'cleaning as before');
  }
  for(const [naam,n] of Object.entries(gezien))assert(n>20,'the samples exercise '+naam+': '+n);
  assert(gevallen>=960);
}

// B. The module. Also loaded: store() with the page's listeners for a hidden tab and for leaving (box.luister holds
// them; poll is a counter here). box.mislukt makes a transaction abort after the read, without storing anything.
function module_({klok,stored}){
  const luister={};
  const box={record:{rows:[],manual:[]},recordVersion:0,resultVersion:0,computedVersion:-1,computedSettings:'',pruneAttempt:null,result:null,id:'demo',DAY:86400000,
    capaciteit:48.2,core,Date:class extends Date{static now(){return klok.nu;}},JSON,Math,Map,Array,Object,Number,Promise,Error,Infinity,writes:0,reads:0,calculations:0,
    polls:0,mislukt:false,luister,document:{hidden:false,addEventListener(naam,f){luister[naam]=f;}},window:{addEventListener(naam,f){luister[naam]=f;}}};
  box.settings=()=>({capacity:box.capaciteit});
  box.poll=()=>{box.polls++;};
  box.db={transaction(){const tx={abort(){}};const store={
    get(){const req={};box.reads++;queueMicrotask(()=>{req.result=stored.v?structuredClone(stored.v):undefined;req.onsuccess();queueMicrotask(()=>box.mislukt?tx.onabort():tx.oncomplete());});return req;},
    put(value){if(box.mislukt)return;box.writes++;stored.v=structuredClone(plain(value));}};tx.objectStore=()=>store;return tx;}};
  vm.createContext(box);
  vm.runInContext(between('  const sameRows=','  async function request(url){')+between('  function compute(){','  async function poll(){')+
    between('  function store(leaving){',"  window.addEventListener('storage'")+
    '\nthis.persist=persist;this.compute=compute;this.staat=()=>({record,result,storedAt,unsaved});this.STORE_MS=STORE_MS;',box);
  assert.equal(typeof luister.visibilitychange,'function','the listener for a hidden tab is loaded');assert.equal(typeof luister.pagehide,'function','and the one for leaving the page');
  return box;
}
// What a full merge gives: the last row per timestamp, ascending.
const voegSamen=(alle)=>[...new Map(alle.filter(core.valid).map(r=>[r[0],r])).values()].sort((a,b)=>a[0]-b[0]);
(async()=>{
  for(let seed=1;seed<=12;seed++){
    const r=rng(seed*104729),T0=Date.UTC(2026,11,10),klok={nu:T0},stored={v:null},box=module_({klok,stored});
    const bronRijen=samples(seed+100,900,T0);let alle=[],manual=[],tot=0;
    await box.persist();box.compute();
    assert.equal(box.reads,1,'the first call reads the stored record');
    let schrijfVorig=box.writes,laatsteSchrijf=klok.nu,resultaat=box.staat().result;
    while(tot<bronRijen.length){
      // A poll: the rows since five minutes before the last one; some of the overlap corrected, sometimes a row out of order.
      const van=Math.max(0,tot-10),nieuw=1+Math.floor(r()*8);tot=Math.min(bronRijen.length,tot+nieuw);
      let incoming=bronRijen.slice(van,tot).map(x=>x.slice());
      if(r()<.3&&incoming.length>3){const i=Math.floor(r()*Math.min(incoming.length,10));incoming[i][2]=(incoming[i][2]||0)+100;bronRijen[van+i]=incoming[i].slice();}
      if(r()<.2)incoming=incoming.reverse();
      if(r()<.1)incoming.push([NaN,1,1]);
      klok.nu=Math.max(klok.nu,bronRijen[tot-1][0])+1000;
      const stap=r();
      if(stap<.04){
        // A manual anchor is always written.
        // On the newest sample, or on an older one that this poll does not bring: then everything after it changes.
        const anker={t:bronRijen[r()<.5?tot-1:Math.floor(r()*tot)][0],soc:10+Math.floor(r()*80),kind:'handmatig'};
        manual=[...manual.filter(a=>a.t!==anker.t),anker];
        await box.persist(incoming,anker);assert(box.writes>schrijfVorig,'an anchor is stored at once');laatsteSchrijf=klok.nu;
      }else if(stap<.08){
        await box.persist(incoming,null,true);laatsteSchrijf=klok.nu;
      }else{
        const moest=klok.nu-laatsteSchrijf>=box.STORE_MS,voor=box.writes;
        await box.persist(incoming);
        if(moest)laatsteSchrijf=klok.nu;else assert.equal(box.writes,voor,'within STORE_MS a poll only merges in memory');
      }
      schrijfVorig=box.writes;
      if(r()<.03)box.capaciteit=box.capaciteit===48.2?20:48.2;
      alle=alle.concat(incoming);
      box.compute();
      const s=box.staat(),verwacht=voegSamen(alle);
      assert.deepEqual(plain(s.record.rows),plain(verwacht),'seed '+seed+': rows after '+tot);
      assert.deepEqual(plain(s.record.manual),plain(manual));
      assert.deepEqual(plain(s.result),plain(core.calculate(verwacht,{capacity:box.capaciteit},manual)),'seed '+seed+': result after '+tot+' rows');
      // Nothing new: the same result object, no calculation.
      const zelfde=s.result;await box.persist(incoming.filter(core.valid).slice(0,2));box.compute();
      assert.equal(box.staat().result,zelfde,'identical samples keep the calculated result');
    }
    // Hidden tab: what is in memory is written, and a second page starts with it. Through the page's own listener
    // (store), a minute after the last write; see C for the rules.
    klok.nu+=60000;box.document.hidden=true;box.luister.visibilitychange();await even();box.document.hidden=false;
    assert.deepEqual(plain(stored.v.rows),plain(voegSamen(alle)));assert.equal(box.staat().unsaved,false);
    const tweede=module_({klok,stored});tweede.capaciteit=box.capaciteit;await tweede.persist();tweede.compute();
    assert.deepEqual(plain(tweede.staat().result),plain(box.staat().result),'a reload gives the same result');
    // After STORE_MS a plain poll writes again, and adopts what another tab stored in the meantime.
    const ander=[klok.nu+5000,50,-1000];stored.v.rows.push(ander);
    klok.nu+=box.STORE_MS+1;const voorSchrijf=box.writes;
    await box.persist([[klok.nu-1000,51,-900]]);box.compute();
    assert.equal(box.writes,voorSchrijf+1,'after STORE_MS the poll writes');
    assert(box.staat().record.rows.some(x=>x[0]===ander[0]),'another tab’s rows are adopted at a write');
    assert.deepEqual(plain(box.staat().result),plain(core.calculate(box.staat().record.rows,{capacity:box.capaciteit},box.staat().record.manual)));
  }

  // C. The hidden tab and leaving the page (store and its listeners). Nothing is written unless a poll left rows in
  // memory (unsaved); a hidden tab writes at most once a minute, counted from the last read or write; leaving the page
  // (pagehide) writes at once; a tab that becomes visible polls.
  {
    const T=Date.UTC(2026,11,20,10),klok={nu:T},stored={v:null},box=module_({klok,stored}),rij=n=>[T+n*15000,50+n,-1000];
    const verborgen=async()=>{box.document.hidden=true;box.luister.visibilitychange();await even();};
    const weg=async()=>{box.luister.pagehide();await even();};
    await box.persist();box.compute();
    assert.equal(box.reads,1);assert.equal(box.staat().unsaved,false);
    // A poll leaves a row in memory. Half a minute after the page read the store, hiding the tab does not write yet.
    klok.nu=T+20000;await box.persist([rij(1)]);
    assert.equal(box.staat().unsaved,true,'a poll that brings a row leaves it unsaved');assert.equal(box.writes,0);
    klok.nu=T+30000;await verborgen();
    assert.equal(box.reads,1,'a hidden tab does not write within a minute');assert.equal(box.writes,0);assert.equal(box.staat().unsaved,true);
    // A minute after the read it does.
    klok.nu=T+61000;await verborgen();
    assert.equal(box.writes,1,'a hidden tab writes what is unsaved');assert.deepEqual(plain(stored.v.rows),[rij(1)]);assert.equal(box.staat().unsaved,false);
    // Nothing unsaved: hiding again or leaving does not touch the store.
    klok.nu=T+200000;await verborgen();await weg();
    assert.equal(box.reads,2,'nothing unsaved: no read and no write');assert.equal(box.writes,1);
    // Visible again: a poll, no write.
    box.document.hidden=false;box.luister.visibilitychange();await even();
    assert.equal(box.polls,1,'a tab that becomes visible polls');assert.equal(box.writes,1);
    // A new row is written when the tab is hidden: the last write is more than a minute ago. A row that comes ten
    // seconds after that write waits while the tab is hidden, and is written when the page is left.
    await box.persist([rij(2)]);await verborgen();
    assert.equal(box.writes,2);assert.deepEqual(plain(stored.v.rows),[rij(1),rij(2)]);
    klok.nu+=10000;await box.persist([rij(3)]);await verborgen();
    assert.equal(box.writes,2,'ten seconds after a write a hidden tab waits');assert.equal(box.staat().unsaved,true);
    await weg();
    assert.equal(box.writes,3,'leaving the page writes at once');assert.deepEqual(plain(stored.v.rows),[rij(1),rij(2),rij(3)]);assert.equal(box.staat().unsaved,false);
    // The same samples again change nothing: nothing unsaved, so leaving does not read.
    const lezen=box.reads;await box.persist([rij(3)]);assert.equal(box.staat().unsaved,false);await weg();
    assert.equal(box.reads,lezen,'identical samples leave nothing to write');
  }

  // A write that fails does not count as written: the next poll tries again instead of waiting ten minutes, and
  // brings the rows of the failed attempt along (they stayed in memory).
  {
    const T=Date.UTC(2026,11,20,10),klok={nu:T},stored={v:null},box=module_({klok,stored});
    await box.persist();
    const eerst=box.staat().storedAt;assert.equal(eerst,T);
    klok.nu=T+box.STORE_MS+1;box.mislukt=true;
    await assert.rejects(box.persist([[T+1000,50,-1000]]),'the poll reports the failed write');
    assert.equal(box.staat().storedAt,eerst,'a failed write leaves the time of the last write as it was');assert.equal(box.writes,0);assert.equal(stored.v,null);
    box.mislukt=false;klok.nu+=15000;
    await box.persist([[T+16000,51,-1000]]);
    assert.equal(box.writes,1,'the next poll writes');assert.deepEqual(plain(stored.v.rows),[[T+1000,50,-1000],[T+16000,51,-1000]]);
    assert.equal(box.staat().storedAt,klok.nu);
  }

  // Pruning after 30 days still happens at a write, and the calculation afterwards equals a full one on what is kept.
  {
    const nu=Date.UTC(2027,0,20),klok={nu},stored={v:null},box=module_({klok,stored});
    // Four hours without a gap around the 30-day mark (the counter state there is certain), then the last three hours.
    const oud=[];for(let t=nu-30*86400000-2*3600000;t<nu-30*86400000+2*3600000;t+=30000)oud.push([t,50,-1000]);
    const vers=samples(6,300,nu-3*3600000).filter(x=>x[0]<nu);
    stored.v={rows:oud.concat(vers),manual:[]};
    await box.persist();box.compute();
    const s=box.staat();
    assert(s.record.rows.length<oud.length+vers.length&&s.record.rows[0][0]>=nu-30*86400000,'rows older than 30 days are gone');
    assert(s.record.manual.some(a=>a.kind==='bewaard telpunt'),'with the counter state kept');
    assert.deepEqual(plain(s.result),plain(core.calculate(s.record.rows,{capacity:48.2},s.record.manual)));
    // Polls after that continue from there.
    for(let i=0;i<5;i++){klok.nu+=30000;await box.persist([[klok.nu,60+i,-2000]]);box.compute();
      assert.deepEqual(plain(box.staat().result),plain(core.calculate(box.staat().record.rows,{capacity:48.2},box.staat().record.manual)),'poll '+i+' after pruning');}
  }

  // A stored record that is not ascending (an older version, or damage) is still merged correctly.
  {
    const nu=Date.UTC(2026,11,20),klok={nu},stored={v:{rows:[[nu-60000,50,100],[nu-120000,51,200],[nu-60000,49,150],null,[NaN,1,1]],manual:[]}},box=module_({klok,stored});
    await box.persist([[nu-30000,48,90]]);box.compute();
    assert.deepEqual(plain(box.staat().record.rows),[[nu-120000,51,200],[nu-60000,49,150],[nu-30000,48,90]]);
  }

  // Without IndexedDB everything stays in memory, as before.
  {
    const nu=Date.UTC(2026,11,20),box=module_({klok:{nu},stored:{v:null}});box.db=null;vm.runInContext('db=null',box);
    await box.persist([[nu-60000,50,100]]);await box.persist([[nu-30000,49,90]],{t:nu-30000,soc:40,kind:'handmatig'});box.compute();
    assert.equal(box.writes,0);assert.equal(box.staat().record.rows.length,2);assert.equal(box.staat().record.manual[0].soc,40);assert.equal(box.staat().unsaved,false);
  }
  console.log('PASS Coulomb incremental: resume equals a full calculation, in kWh and in Ah; polls merge in memory, write on request or after ten minutes, and keep rows and result equal to the full work; a hidden tab writes at most once a minute, leaving the page at once, a failed write is retried.');
})().catch(error=>{console.error(error);process.exitCode=1;});
