chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(message?.type!=='be-epex-fetch')return;
  try{
    const url=new URL(message.url);
    // 6.8.1: publieke Tenergy-pagina met actuele onbalansprijzen; alleen dit exacte adres.
    if(new URL(sender.url).origin==='https://dashboard.balansenergie.nl' &&
       url.href==='https://services.tenergy.nl/public.aspx/actualimbalanceprices'){
      fetch(url.href,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)})
        .then(async r=>reply({status:r.status,text:r.status===200?await r.text():''})).catch(()=>reply({error:true}));
      return true;
    }
    // 7.6: EnergyZero voor day-ahead-prijzen van eerdere dagen; alleen deze ene vraagvorm.
    if(new URL(sender.url).origin==='https://dashboard.balansenergie.nl' &&
       url.origin==='https://public.api.energyzero.nl' && url.pathname==='/v1/prices' &&
       [...url.searchParams.keys()].sort().join()==='date,energy_type,interval' &&
       /^\d{2}-\d{2}-\d{4}$/.test(url.searchParams.get('date')||'') &&
       url.searchParams.get('interval')==='INTERVAL_QUARTER' &&
       url.searchParams.get('energy_type')==='ENERGY_TYPE_ELECTRICITY'){
      fetch(url.href,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)})
        .then(async r=>reply({status:r.status,text:r.status===200?await r.text():''})).catch(()=>reply({error:true}));
      return true;
    }
    if(new URL(sender.url).origin!=='https://dashboard.balansenergie.nl' ||
       url.origin!=='https://dataportal-api.nordpoolgroup.com' ||
       url.pathname!=='/api/DayAheadPrices' ||
       !/^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date')||'') ||
       url.searchParams.get('market')!=='DayAhead' ||
       url.searchParams.get('deliveryArea')!=='NL' ||
       url.searchParams.get('currency')!=='EUR')throw Error('Invalid request');
    fetch(url.href,{credentials:'omit',signal:AbortSignal.timeout(20000)})
      .then(async r=>reply({status:r.status,text:await r.text()})).catch(()=>reply({error:true}));
    return true;
  }catch(_){reply({error:true});}
});

// Chrome/Edge laden dit als service worker; Firefox laadt beide bestanden via background.scripts.
if(typeof importScripts==='function')importScripts('afrr-background.js');
