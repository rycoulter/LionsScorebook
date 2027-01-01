// Loaded only by the isolated QA host. The bundled resolver remains authoritative for other years.
window.LeagueDirectory=(()=>{
  const config=window.ScorebookSupabase,qa="https://oxtikmowvunvicgvvdqa.supabase.co";
  if(!(location.origin==="https://www.oakmontlions.com"&&location.pathname.startsWith("/"))||config?.environment!=="prod"||config.url!==qa)return null;
  const client=config.getClient(),registry=window.MatchupImages,original=registry.teamBrand;
  const key="oakmont.production434.league019:2027:v1";
  const normalize=registry.normalizeOpponentName;
  const catalog=new Map();
  for(const id of registry.brandIds){
    if(id==="oakmont-lions")continue;
    const b=original(id);
    for(const path of b.sources)catalog.set(path,b);
  }
  const objectUrl=(id,path)=>path&&path.startsWith(id+"/")&&/^[a-z0-9-]+\/[a-f0-9]{64}\.(webp|png)$/.test(path)
    ?qa+"/storage/v1/object/public/league-logos-019/"+path:"";
  let profiles=new Map(),schedule=null,revision=-1,sessionId="",pending;
  function publish(doc){
    if(!doc||!Array.isArray(doc.teams)||doc.revision<revision)return;
    const next=new Map();
    for(const t of doc.teams){
      if(!Number.isInteger(t.version)||t.version<0||t.id==="oakmont-lions"||!/^[a-z0-9-]+$/.test(t.id)||!/^#[A-F0-9]{6}$/.test(t.atmosphere)||!/^[A-Z0-9]{1,6}$/.test(t.code))continue;
      for(const n of [t.id,t.name,t.short,t.code,...t.names||[]])next.set(normalize(n),t);
    }
    revision=doc.revision;profiles=next;
    const minimal=doc.teams.map(({aliases,alias,mapped,archived,...t})=>t);
    try{localStorage.setItem(key,JSON.stringify({teams:minimal,revision}))}catch{}
  }
  registry.teamBrand=(name,side="opponent",season=2027)=>{
    const b=original(name,side,season);
    if(b.id==="oakmont-lions"||String(season).slice(0,4)!=="2027")return b;
    const t=profiles.get(normalize(b.id||name));
    if(!t)return b;
    const art=catalog.get(t.repo),remote=objectUrl(t.id,t.objectKey);
    const sources=remote?[remote,...original(t.id).sources]:art?art.sources.slice(art.sources.indexOf(t.repo)):[];
    return {...original(t.id),key:original(t.id).key||t.id,id:t.id,name:t.name,shortName:t.short,abbreviation:t.code,
      primary:t.primary,secondary:t.secondary,accent:t.atmosphere,atmosphere:t.atmosphere,
      opticalScale:art?.opticalScale,opticalShiftY:art?.opticalShiftY,facing:art?.facing,
      sources,logo:sources[0]||"",legacy:art?.legacy||"",fallback:sources.length?"":"initials"};
  };
  try{publish(JSON.parse(localStorage.getItem(key)))}catch{}
  async function rpc(name,body){
    if(!client||!navigator.onLine)throw Error("Reconnect to Clubhouse and sign in.");
    const {data,error}=await client.rpc("league019_"+name,body);
    if(error)throw Error(error.code==="P0001"?error.message:"Directory request failed. Check your admin session and connection.");
    return data;
  }
  function accept(doc){
    publish(doc);
    const aa=new Set(doc.alignment.filter(a=>a.season===2027&&a.division==="AA").map(a=>a.team));
    schedule=doc.teams.filter(t=>!t.archived&&t.id!=="oakmont-lions")
      .sort((a,b)=>Number(aa.has(b.id))-Number(aa.has(a.id))||a.name.localeCompare(b.name)).map(t=>t.name);
    if(typeof populateOpponentSelect==="function")populateOpponentSelect();
    return doc;
  }
  async function read(){
    const session=sessionId,doc=await rpc("read",{staff:true});
    if(session!==sessionId||doc.revision<revision)throw Error("Session or directory changed. Reopen.");
    return accept(doc);
  }
  async function save(expected,action,payload,file){
    const session=sessionId;
    if(file)throw Error("League logo uploads are unavailable during private preparation. Existing images are retained.");
    const signature=JSON.stringify([expected,action,payload]);
    if(pending?.signature!==signature)pending={signature,id:crypto.randomUUID()};
    if(session!==sessionId)throw Error("Session changed. Reopen.");
    const doc=await rpc("save",{expected,request_id:pending.id,action,payload});
    if(session!==sessionId)throw Error("Session changed. Reopen.");
    pending=null;return accept(doc);
  }
  async function sync(){
    try{
      const prior=revision;
      if(sessionId)await read();else publish(await rpc("read",{staff:false}));
      if(prior!==revision&&profiles.size&&typeof render==="function"&&!document.querySelector("#club[open]")&&!isAdminMode())render();
    }catch{/* Leave the last confirmed public directory in place. */}
  }
  client?.auth.onAuthStateChange((event,s)=>{
    if(sessionId!==(s?.user.id||"")){schedule=null;sessionId=s?.user.id||"";pending=null}
    if(event!=="TOKEN_REFRESHED")setTimeout(sync,0);
  });
  window.addEventListener("online",sync);
  document.getElementById("gameDateInput")?.addEventListener("change",()=>populateOpponentSelect());
  window.addEventListener("load",sync);
  const rosterId=name=>profiles.get(normalize(name))?.id;
  return {read,save,objectUrl,original,rosterId,options:season=>String(season)==="2027"&&sessionId?schedule:null};
})();
