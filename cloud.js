/* Authentication + cloud synchronization for the MTG dashboard.
   Must load before the existing inline dashboard/import scripts. */
window.mtgReady = (async () => {
  if (!window.supabase?.createClient) { alert('Supabase bibliotheek is niet geladen. Controleer je internetverbinding of adblocker.'); throw Error('Supabase SDK ontbreekt'); }
  const supabase = window.supabase.createClient(window.MTG_SUPABASE_URL, window.MTG_SUPABASE_KEY);
  window.mtgClient = supabase;
  const {data:{user},error} = await supabase.auth.getUser();
  if(error || !user){location.replace('login.html');return new Promise(()=>{});}
  const {data, error:readError} = await supabase.from('mtg_dashboard_state').select('data').eq('user_id',user.id).maybeSingle();
  if(readError) {alert('Cloud laden mislukt: '+readError.message);throw readError;}
  const key='mtg-business-v1';
  const local=localStorage.getItem(key);
  if(data?.data) localStorage.setItem(key,JSON.stringify(data.data));
  else if(local){
    // First sign-in: migrate existing browser inventory to the private cloud.
    let parsed;try{parsed=JSON.parse(local)}catch{parsed=null}
    if(parsed && Array.isArray(parsed.items)){
      const {error:e}=await supabase.from('mtg_dashboard_state').upsert({user_id:user.id,data:parsed,updated_at:new Date().toISOString()});
      if(e){alert('Eerste cloudopslag mislukt: '+e.message);throw e;}
    }
  }
  // Sync all subsequent saves made by the existing dashboard/import code.
  const original=Storage.prototype.setItem;
  let pending=Promise.resolve();
  Storage.prototype.setItem=function(k,v){
    original.call(this,k,v);
    if(this===localStorage && k===key){
      pending=pending.then(async()=>{
        const {error:e}=await supabase.from('mtg_dashboard_state').upsert({user_id:user.id,data:JSON.parse(v),updated_at:new Date().toISOString()});
        if(e){console.error('Cloud sync failed',e);showSync('Cloudopslag mislukt: '+e.message)}
        else showSync('☁ Opgeslagen in Supabase');
      }).catch(e=>showSync('Cloudfout: '+e.message));
    }
  };
  function showSync(t){let el=document.getElementById('cloud-status');if(el)el.textContent=t}
  const header=document.querySelector('header');
  if(header){const box=document.createElement('div');box.style.marginTop='10px';box.className='account-panel';box.innerHTML='<span id="cloud-status">☁ Verbonden</span><button type="button" id="profileName" title="Gebruikersnaam wijzigen"></button><button type="button" id="logout">Uitloggen</button>';header.append(box);const profile=document.getElementById('profileName');profile.textContent='👤 '+(user.user_metadata?.username||user.email?.split('@')[0]||'Account');profile.onclick=async()=>{const name=prompt('Gebruikersnaam (2-30 tekens):',user.user_metadata?.username||'');if(name===null)return;const value=name.trim();if(value.length<2||value.length>30)return alert('Gebruik 2 tot 30 tekens.');const {error:e}=await supabase.auth.updateUser({data:{username:value}});if(e)return alert(e.message);user.user_metadata.username=value;profile.textContent='👤 '+value};document.getElementById('logout').onclick=async()=>{await pending;await supabase.auth.signOut();localStorage.removeItem(key);location.replace('login.html')};}
  // Do not hide the page; a failed CDN or auth request must never produce a blank screen.
})();
