// Public projection only. Never store the privileged preparation payload.
const seasonControl = (() => {
  const env = window.ScorebookSupabase;
  const enabled = env?.environment==="prod" && env.url==="https://oxtikmowvunvicgvvdqa.supabase.co";
  const key = "oakmont.production434.022."+env?.url;
  let snapshot, stale=true, busy=false, dirty=false;
  const phase = {completed:"Completed · Offseason",offseason:"Offseason",preseason:"Preseason",regular:"In season",prepared:"Prepared"};
  const valid=d=>Number.isInteger(d?.revision)&&Number.isInteger(d.current?.yr)&&Object.hasOwn(phase,d.current.phase)&&d.current.phase!=="prepared";
  if(enabled)try{
    const cache=JSON.parse(localStorage.getItem(key));
    if(valid(cache)) snapshot=cache;
  }catch{}
  async function rpc(staff=false,cmd){
    if(!enabled || !navigator.onLine)throw Error("Offline");
    const client=env.getClient();
    const {data,error}=await client.rpc(cmd?"season022_change":"season022_read",cmd?{cmd}:{staff}).abortSignal(AbortSignal.timeout(9000));
    if(!error&&staff&&!cmd&&data===null)throw Object.assign(Error("Season setup pending"),{code:"NO_SEASON"});
    if(error||!valid(data))throw error||Error("Invalid configuration");
    return data;
  }
  function accept(d){
    if(snapshot && d.revision<snapshot.revision)return;
    snapshot={current:d.current,revision:d.revision};
    stale=false;
    try{localStorage.setItem(key,JSON.stringify(snapshot))}catch{}
  }
  async function refresh(){
    if(!enabled)return;
    try{accept(await rpc())}catch{stale=true}
  }
  const displayDate=s=>s?.opening?formatGameDateWithYear(s.opening)+(s.confirmed?"":" · Tentative"):"TBD";
  const esc=v=>escapeHtml(String(v??""));
  const button=(id,label,gold=false)=>`<button type="button" data-sc22="${id}" class="${gold?"gold":""}">${label}</button>`;
  function defaults(d){
    const y=d.current.yr;
    return `<div class="defaults22">${[
      ["Home",phase[d.current.phase]],["Schedule & Scores",y],["Statistics",y+" · All tabs"],["Roster",y+" · Published roster only"],
      ["Standings",y+" · Matching snapshot only"],["Playoff bracket",y+" · If published"],["Game archive",y],
      ["Team news","Published articles"],["Media","Published videos"]
    ].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join("")}</div>
    <p>Explicit seasons, profiles and game links keep their context. Box scores follow the selected game.</p>`;
  }
  function modal(host,title,body,action){
    const dialog=document.createElement("dialog");
    dialog.className="confirm22";
    dialog.setAttribute("aria-label",title);
    dialog.innerHTML=`<h3>${title}</h3>${body}<footer>${button("cancel",action?"Cancel":"Close")}${action?button("confirm",title,true):""}</footer>`;
    host.append(dialog);
    dialog.addEventListener("cancel",e=>e.stopPropagation());
    dialog.onclose=()=>dialog.remove();
    dialog.onclick=e=>{
      const id=e.target.closest("button")?.dataset.sc22;
      if(!id)return;
      e.stopPropagation();dialog.close();
      if(id==="confirm")action();
    };
    dialog.showModal();dialog.querySelector("[data-sc22=cancel]").focus({preventScroll:true});
  }
  // Only the QA root link opts this document in. Never use a cached role or synthetic date as authority.
  const rehearsalKey="oakmont.production434.homeRehearsal.v1";
  const qaRoot="https://www.oakmontlions.com/";
  let opted=false&&enabled && self===top && location.origin+location.pathname===qaRoot &&
    new URLSearchParams(location.search).get("qaCampaign")==="rehearse";
  let actor="",epoch=0,ui=null,loading=null,style=null,listener=null;
  const staff=()=>opted&&navigator.onLine&&location.href.startsWith(qaRoot)&&
    accessMode==="admin"&&!!supabaseAdminEmail;
  function stopRehearsal(exit=false){
    if(!opted)return;
    epoch++;actor="";loading=null;
    listener?.abort();listener=null;
    ui?.dispose();ui=null;
    const shell=document.querySelector("#club .season11");
    if(shell){
      for(const b of shell.querySelectorAll("[data-show22],[data-apply22]"))b.hidden=true;
      const link=shell.querySelector("[data-opt22]");
      if(link)link.hidden=false;
      for(const [k,msg] of [["draft","Campaign drafts"],["story",""],["time","Rehearsal closed."],["example","Rehearsal closed."]]){
        const el=shell.querySelector("[data-"+k+"22]");if(el)el.textContent=msg;
      }
    }
    style?.remove();style=null;
    if(exit){
      opted=false;
      try{sessionStorage.removeItem(rehearsalKey)}catch{}
      const u=new URL(location.href);u.searchParams.delete("qaCampaign");
      history.replaceState(history.state,"",u);
    }
    if(document.querySelector(".hf-home"))renderHome();
  }
  async function enableRehearsal(main){
    if(!staff())return;
    const who=supabaseAdminEmail,stamp=epoch;
    const valid=()=>stamp===epoch&&staff()&&supabaseAdminEmail===who;
    try{
      if(!ui&&!loading)loading=(async()=>{
        // A successful staff read is mandatory on every new document, including reload.
        if(!main)await rpc(true);
        if(!valid())return;
        const link=document.createElement("link");style=link;
        link.rel="stylesheet";link.href="features/view.css?v=build-419";
        const ready=new Promise((ok,no)=>{link.onload=ok;link.onerror=no});
        document.head.append(link);
        await ready;
        if(!valid())return;
        const {create}=await import("./features/view.js?v=build-434");
        if(!valid())return;
        actor=who;listener=new AbortController();
        ui=create(valid,listener.signal,rehearsalKey,()=>stopRehearsal(true),async()=>{if(!valid())return false;await rpc(true);return valid()});
        if(currentView==="home")renderHome();
      })();
      await loading;
      if(valid()&&main?.isConnected&&isAdminMode()&&!main.querySelector(".hf-admin"))ui?.mount(main,(title,body,action)=>modal(main.closest(".sc22"),title,body,action));
    }catch{
      if(stamp===epoch)stopRehearsal();
      if(main?.isConnected)main.append("QA rehearsal unavailable.");
    }
  }
  function resumeRehearsal(){
    if(!opted||!staff()||ui||loading)return;
    try{if(sessionStorage.getItem(rehearsalKey))void enableRehearsal()}catch{}
  }
  function rehearsalHome(base){
    return ui&&staff()&&actor===supabaseAdminEmail?ui.home(base):base;
  }
  if(opted){
    addEventListener("offline",()=>stopRehearsal());
    addEventListener("pagehide",()=>stopRehearsal());
    addEventListener("pageshow",e=>{if(e.persisted)resumeRehearsal()});
  }


  async function load(host,setDirty){
    const enteringActor=supabaseAdminEmail;
    const note=host.querySelector("[role=status]");
    const main=host.querySelector(".body22");
    main.onclick=null;host.onclick=null;
    main.replaceChildren();note.textContent="Checking administrator access…";
    let d;
    try{d=await rpc(true);accept(d)}
    catch(err){
      stopRehearsal();if(err.code==="NO_SEASON"){snapshot=null;stale=true;try{localStorage.removeItem(key)}catch{} }
      note.textContent=err.code==="NO_SEASON"?"No season has been configured. The 2027 roster and Finance are available separately.":err.code==="42501"?"Administrator authorization required.":"Shared settings unavailable. "+(snapshot?"Last known public default · "+snapshot.current.yr+" · "+phase[snapshot.current.phase]:"No verified configuration.");
      main.innerHTML=(snapshot?defaults(snapshot):"")+button("reload","Check again");
      host.onclick=e=>{if(e.target.dataset.sc22==="reload")load(host,setDirty)};
      return;
    }
    if(!host.isConnected||!enteringActor||enteringActor!==supabaseAdminEmail||!isAdminMode())return;
    const c=d.current,n=d.next,y=c.yr;
    if((snapshot&&d.revision<snapshot.revision)||(n&&(n.yr!==y+1||!["preseason","offseason"].includes(n.preference)))){
      note.textContent="Settings changed or unavailable. Reload before continuing.";
      main.innerHTML=button("reload","Check again");
      host.onclick=e=>{if(e.target.dataset.sc22==="reload")load(host,setDirty)};
      return;
    }
    let scope=n||c;
    const actions={completed:n?"activate":null,offseason:"begin",preseason:"start",regular:"complete"};
    const titles={activate:"Activate "+(y+1),prepare:"Prepare "+(y+1),begin:"Begin preseason",start:"Start season",complete:"Complete season"};
    const action=actions[c.phase];
    const mark=v=>setDirty(dirty=v);
    const discard=()=>!dirty||confirm("Discard unsaved season settings?");
    const names=["Overview","Season Settings","Campaign Manager","Preview & Rehearsal"];
    const scenes=["Website & Identity Launch","New Clubhouse","Uniform Teaser","Uniform Reveal","Road to Opening Day","Opening Week","Standard Home"];
    const hints=["14-day teaser without visitor entry. One gold sweep, then Enter during the logo hold.","Two independent stories. The Season Ahead stays beside the identity story.","Hero only. Keep full artwork hidden.","Single sweep, full-color hold, then three angles and six details.","Field brightens toward first pitch. The countdown needs a confirmed time.","Continue field lighting. Show only verified matchup details.","Return to season-based Home."];
    const fan=label=>`<a href="${qaRoot}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    const year=n?.yr??y+1;
    const ready=n?"Prepared":"Not prepared";
    const start=n?phase[n.preference]||"Unconfirmed":"Unconfirmed";
    // No verified campaign or signed-out thumbnail feed in this build.
    // Never infer public state from a staff draft, tab storage or season phase.
    const publicHome=null;
    const running=publicHome?.state==="running"&&typeof publicHome.name==="string"&&publicHome.name.trim();
    const idle=publicHome?.state==="idle";
    const campaign=running?esc(running):idle?"None running":"Status unavailable";
    const text=v=>typeof v==="string"?v.trim():"";
    const headlines=[text(publicHome?.headline),text(publicHome?.secondary)].filter(Boolean);
    const presentation=running&&headlines.length?esc(headlines.join(" · ")):idle?"Standard homepage":"Preview unavailable";
    const nextName=text(publicHome?.nextCampaign);
    const empty=publicHome?.queueKnown===true&&Array.isArray(publicHome.queue)&&publicHome.queue.length===0;
    const nextLabel=nextName?esc(nextName):empty?"None scheduled":"Status unavailable";
    const nextDetail=nextName&&publicHome?.manual===true&&publicHome?.date===null?"Manual · No date":"";
    const nowBlock=`<div data-running22><small>Campaign</small><h2>${campaign}</h2></div>`;
    const nextBlock=`<div data-next22><small>Next campaign</small><h2>${nextLabel}</h2>${nextDetail}</div>`;
    const transition=n?year+" "+esc(start):year+" · "+ready;
    const summary=`<section class="seasonBand sSummary"><div><small>Public season</small><h2>${y} · ${c.phase==="completed"?"Completed":phase[c.phase]}</h2></div>
      ${nowBlock}${nextBlock}</section>`;
    const thumb=(running||idle)&&publicHome?.image?.startsWith("assets/season/")?`<picture><img alt="Public homepage preview" src="${esc(publicHome.image)}"></picture>`:"";
    const pages=`<details class="seasonCard"><summary>Public defaults by page · ${y}</summary>${defaults(d)}</details>`;
    const readiness=`<small>Next season · Readiness</small><h2>${year} readiness</h2>
      <p class="sRow">Season settings <b>${ready}</b></p><hr><p class="sRow">Starting phase <b>${start}</b></p><hr>
      <p class="sRow">Opening Day <b>${n?.opening?displayDate(n):"Unconfirmed"}</b></p><hr>
      <p>Public pages stay on ${y} until staff confirm activation. No campaign starts automatically.</p>`;
    note.textContent="";
    main.innerHTML=`<div class="ccHero"><h1>Season Control</h1><div>${y} Season<small>${phase[c.phase]}</small></div></div>
      <nav aria-label="Season Control">${names.map((name,i)=>`<button type="button" data-panel22="${i}" aria-controls="seasonPanel${i}" aria-pressed="${i===0}">${name}</button>`).join("")}</nav>
      <div id="seasonPanel0">${summary}<div class="seasonCols">
      <article class="seasonCard fan22" data-fans22><small>What fans see · QA</small><h2>${presentation}</h2>
      ${thumb}<p data-unavailable22 ${thumb?"hidden":""}>Open the public homepage to check the current view.</p>
      ${fan("Open fan homepage")}</article>
      <article class="seasonCard"><small>Next season · Readiness</small><h2>${transition}</h2>
      <p class="sRow">Setup <b>${ready}</b></p><hr><p class="sRow">Opening Day <b>${n?.opening?displayDate(n):"Unconfirmed"}</b></p><hr>
      <p class="sRow">Activation <b>Manual</b></p><hr><p>${y} stays public until you confirm the switch. Activation does not start or switch campaigns.</p>
      <button type="button" data-go22="1">Review ${year} settings →</button></article></div>${pages}
      <details class="seasonCard" data-archive22><summary>Archived Homepage Example · Build 403</summary>
      <picture><source media="(max-width:760px)" srcset="assets/season/390-home.png"><img src="assets/season/1440-home.png" alt="Archived QA Home from Build 403"></picture>
      <button type="button" class="sPlain" data-zoom22>Enlarge</button></details></div>
      <div id="seasonPanel1" hidden><div class="seasonCols">
      <article class="seasonCard">${readiness}
      ${!n?button("prepare",titles.prepare,true):action==="activate"?"Activation is off during private preparation.":"Complete the current season before activation."}</article>
      <article class="seasonCard"><h3 class="settings22">Season settings</h3><form></form></article></div>
      <article class="seasonCard"><small>Season lifecycle</small><h2>${y} · ${phase[c.phase]}</h2><p>Opening Day · ${displayDate(c)}</p>
      <p>Dates never trigger changes. Completing a season returns Home to the recap and cannot be undone.</p>
      ${action&&action!=="activate"?"Season transitions are off during private preparation.":""} ${button("preview","Preview public defaults")}</article>${pages}</div>
      <div id="seasonPanel2" hidden>
      <section class="seasonBand sSummary">${nowBlock}<div data-fans22><small>What fans see</small><h2>${presentation}</h2></div>${nextBlock}</section>
      <article class="seasonCard"><small>Simulation only · This tab</small><h2 data-draft22>Campaign rehearsal</h2>
      <p data-story22></p><p>Saving, previewing and applying a rehearsal leave public Home and the season unchanged.</p>
      <button data-show22 hidden>Preview draft →</button> <button data-apply22 class="sPlain" hidden>Review manual change</button>
      <a data-opt22 href="${qaRoot}?qaCampaign=rehearse" target="_blank" rel="noopener noreferrer">Open campaign rehearsal ↗</a></article>
      <details class="seasonCard"><summary>Campaign timeline · Rehearsal only</summary><div data-time22>Open the rehearsal tab to inspect simulated transitions.</div></details>
      <div data-manager22></div></div>
      <div id="seasonPanel3" hidden><article class="seasonCard"><small>Public view · No simulation</small><h2>Ordinary QA homepage</h2>${fan("Open QA Home")}</article>
      <section class="seasonBand"><div><small>This tab only · No public changes</small><h2>Rehearse a scene</h2>
      <label>Choose a scene<select data-scene22>${scenes.map(v=>`<option>${v}</option>`).join("")}</select></label></div>
      <div aria-live="polite" data-info22></div></section>
      <div data-launch22><div class="top22" hidden></div></div><div data-example22 hidden></div></div>
      <footer>QA · Revision ${d.revision} · Manual transitions only. Ordinary Home opens in a separate tab.</footer>`;
    const find=s=>main.querySelector(s);
    const previewImage=find(".fan22 img");
    if(previewImage)previewImage.onerror=()=>{
      previewImage.parentElement.hidden=true;
      find("[data-unavailable22]").hidden=false;
      for(const n of [0,2]) find("#seasonPanel"+n+" [data-fans22] h2").textContent="Preview unavailable";
    };
    const tabs=[...main.querySelectorAll("[data-panel22]")];
    const selector=find("[data-scene22]");
    function scene(i,draft=false){
      selector.selectedIndex=i;
      find("[data-info22]").innerHTML=`<small>Scene ${i+1} / 7</small><h3>${scenes[i]}</h3><p>${hints[i]}</p>`;
      find("[data-launch22]").hidden=i!==0;
      const example=find("[data-example22]");
      example.hidden=!i;example.replaceChildren();
      if(!i)return;
      if(staff()&&actor===enteringActor&&ui)ui.scene(example,i,draft);
      else example.innerHTML=`<article class="seasonCard">For playback, open the staff rehearsal and choose Season Control.<p><a href="${qaRoot}?qaCampaign=rehearse" target="_blank" rel="noopener noreferrer">Open campaign rehearsal ↗</a></p></article>`;
    }
    selector.onchange=()=>scene(selector.selectedIndex);
    scene(0);
    function show(i){
      tabs.forEach((b,j)=>{b.setAttribute("aria-pressed",String(i===j));find("#seasonPanel"+j).hidden=i!==j});
      tabs[i].focus({preventScroll:true});host.closest("#club").scrollTop=0;
    }
    tabs.forEach((b,i)=>b.onclick=()=>show(i));
    find("[data-go22]").onclick=()=>show(1);
    find("[data-zoom22]").onclick=()=>modal(host,"Archived Homepage Example · Build 403",`<img alt="Archived fan view" src="${esc(find("[data-archive22] img").currentSrc)}">`);
    find("[data-show22]").onclick=()=>{if(staff()&&ui){show(3);scene(ui.draftScene(),true)}};
    find("[data-apply22]").onclick=()=>{if(staff()&&ui)ui.reviewDraft()};


    const form=main.querySelector("form");
    function fields(){
      mark(false);
      main.querySelector(".settings22").textContent=scope.yr+" season settings";
      form.innerHTML=`<label>Editing<select name="scope"><option value="${y}" ${scope===c?"selected":""}>${y} · Current</option>${n?`<option value="${n.yr}" ${scope===n?"selected":""}>${n.yr} · Next</option>`:""}</select></label>
      <label>Opening Day · leave blank for TBD<input type="date" name="opening" min="${scope.yr}-01-01" max="${scope.yr}-12-31" value="${esc(scope.opening)}"></label>
      <label><input type="checkbox" name="confirmed" ${scope.confirmed?"checked":""}> Date confirmed</label>
      ${scope===n?`<label>Experience after activation<select name="preference"><option value="preseason">Preseason</option><option value="offseason" ${n.preference==="offseason"?"selected":""}>Offseason</option></select></label>`:""}
      <p>${scope===n?"Private until activation.":c.phase==="completed"?"Updates this season’s date only. Next Opening Day stays TBD until activation.":"Updates the public date where displayed. No automatic start."}</p>
      <button class="gold">Save settings</button> ${button("reset","Cancel")}`;
    }
    fields();
    mountIdentityRehearsal(find("[data-launch22]"),()=>dirty||busy);
    if(enteringActor===supabaseAdminEmail&&main.isConnected&&isAdminMode())void enableRehearsal(find("[data-manager22]"));
    form.oninput=e=>{if(e.target.name!=="scope")mark(true)};
    form.onchange=e=>{
      if(e.target.name!=="scope")return;
      if(!discard()){e.target.value=scope.yr;return}
      scope=Number(e.target.value)===y?c:n;fields();
    };
    async function send(action,year,extra={}){
      if(busy||!host.isConnected||enteringActor!==supabaseAdminEmail||!isAdminMode())return;
      if(!navigator.onLine){note.textContent="Offline · Reconnect before saving.";return}
      busy=true;main.inert=true;note.textContent="Saving…";
      try{
        const result=await rpc(true,{action,year,current:y,revision:d.revision,token:crypto.randomUUID(),unfinished:d.unfinished,...extra});
        accept(result);mark(false);
        if(host.isConnected){
          await load(host,setDirty);
          note.textContent="Saved · "+note.textContent;
        }
      }catch(err){
        note.textContent=err.code==="42501"?"Administrator access required.":err.code==="P0001"?"Conflict · Settings or schedule changed. Review before reloading.":"Save unconfirmed. Check connection and reload before retrying.";
        note.insertAdjacentHTML("beforeend",button("reload","Reload"));
      }finally{busy=false;main.inert=false}
    }
    form.onsubmit=e=>{
      e.preventDefault();
      const {opening,confirmed,preference}=form.elements;
      if(!opening.value&&confirmed.checked){note.textContent="Choose a date before confirming.";return}
      send("save",scope.yr,{opening:opening.value||null,confirmed:confirmed.checked,preference:preference?.value});
    };
    host.onclick=e=>{
      const k=e.target.closest("[data-sc22]")?.dataset.sc22;
      if(!k||busy)return;
      if(k==="preview")return modal(host,"Public defaults",`<p>${y} · ${phase[c.phase]} · Opening Day ${displayDate(c)}</p>`+defaults(d));
      if(k==="reset"||k==="reload"){if(!discard())return}
      else if(dirty){note.textContent="Save or cancel the season settings before reviewing a transition.";return}
      if(k==="reset"){if(!note.querySelector("button"))note.textContent="";return fields()}
      if(k==="reload"){mark(false);return load(host,setDirty)}
      if(enteringActor!==supabaseAdminEmail||!isAdminMode()||!Object.hasOwn(titles,k)||!(k===action||k==="prepare"&&!n))return;
      const target=k==="activate"?n:c;
      const after={begin:"preseason",start:"regular",complete:"completed",activate:n?.preference,prepare:c.phase}[k];
      modal(host,titles[k],`<p>Before · ${y} · ${phase[c.phase]} · ${displayDate(c)}</p>
      <p>After · ${target.yr} · ${phase[after]} · ${displayDate(target)}</p>
      <p>${k==="activate"?"All season-aware public defaults switch years. No campaign starts. An unpublished roster stays unavailable.":k==="prepare"?"Only next season settings are created.":"Only the homepage phase changes."} Games, historical stats, rosters and payments stay intact.</p>
      ${k==="complete"?`<p>Shared games without final status · ${d.unfinished}. Check pending local edits before completion.</p>`:""}`,
      ()=>send(k,["prepare","activate"].includes(k)?y+1:y));
    };
  }

  // Compare all persisted game data except client-only transfer bookkeeping.
  function canonical(game){
    if(!game)return "";
    const {sync,...data}=game;
    return JSON.stringify(data,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?
      Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  }
  async function diagnostics(host,games){
    const note=host.querySelector("[role=status]");
    const main=host.querySelector(".body22");
    const online=navigator.onLine;
    const stamp=s=>s&&Number.isFinite(Date.parse(s))?new Date(s).toLocaleString():"Unknown";
    const cache=(name,x)=>`<p>${name} · ${esc(x?.season||"Unknown")}<br>${stamp(x?.syncedAt)}</p>`;
    const queued=new Set(queuedCompletedGameIds());
    const lastReport=games.map(g=>g.sync?.lastSyncedAt).filter(v=>Number.isFinite(Date.parse(v))).sort().pop();
    const pending=g=>queued.has(g.id)||pendingSharedGameIds.has(g.id)||activeCompletedGameSyncs.has(g.id)||["pending","syncing"].includes(g.sync?.status);
    games=games.slice().sort((a,b)=>Number(b.sync?.status==="error"||pending(b))-Number(a.sync?.status==="error"||pending(a)));
    const warning=queued.size||pendingSharedGameIds.size||pendingDeletedSharedGameIds.size||games.some(g=>pending(g)||g.sync?.status==="error");
    note.textContent="QA · "+(online?"Browser online":"Browser offline")+" · Checking device and shared records…";
    main.innerHTML=`<div class="top22"><h1>Data &amp; Sync</h1>${button("check","Refresh status")}</div>
      ${warning?'<p class="warning22">Do not clear browser data while changes are waiting to sync.</p>':""}
      <div class="grid22 activity22"><article><h3>Game sync activity</h3>
      <p>Snapshot of this device only. Last sync times are client reports. Shared confirmation requires matching game data.</p>
      <div class="row22 captions22"><small>Game</small><small>Date</small><small>Local status</small><small>Shared status</small><small>Action</small></div><div class="rows22" aria-live="polite">Checking games…</div></article>
      <div><article><h3>This device</h3><p>${navigator.serviceWorker?.controller?"Service worker controlling page":"No controlling worker"} · Full offline readiness unverified</p>
      <p>Last device sync report · ${stamp(lastReport)}</p><p>Build 341 data remains separate. If earlier games are missing, preserve this browser profile and request recovery before re-entering them.</p><p>Matching IndexedDB records are stored locally. Offline access also requires the application shell.</p>
      <p>${queued.size} completed queue · ${pendingSharedGameIds.size} dirty · ${pendingDeletedSharedGameIds.size} pending deletions</p></article>
      <article><h3>External league data</h3>${cache("Standings",window.ScorebookLeagueStandingsCache)}${cache("NABA rosters",window.ScorebookNabaRostersCache)}
      <p>Bundled snapshots · Scheduled job status unknown</p><button data-do="standings">League management</button></article></div></div>`;
    const refreshButton=main.querySelector("[data-sc22]");
    refreshButton.disabled=true;
    const local=Promise.all(games.map(async g=>{try{return await window.ScorebookDB.getGame(g.id)}catch{return null}}));
    let shared=[],access="Shared status unknown";
    try{
      await rpc(true);
      access="Admin verified · QA reachable";
      for(let i=0;i<games.length;i+=30){
        const {data,error}=await env.getClient().from("games").select("id,game_data,updated_at")
          .in("id",games.slice(i,i+30).map(g=>g.id)).abortSignal(AbortSignal.timeout(8000));
        if(error)throw error;
        shared.push(...data);
      }
    }catch(err){access=err.code==="42501"?"Administrator verification failed":"Shared verification unavailable"}
    const saved=await local;
    if(!host.isConnected)return;
    note.textContent="QA · "+(online?"Browser online":"Browser offline")+" · "+access+" · Checked "+new Date().toLocaleTimeString();
    main.querySelector(".rows22").innerHTML=games.map((g,i)=>{
      const remote=shared.find(x=>x.id===g.id);
      const payload=canonical(g);
      const localLabel=!saved[i]?"Unknown":canonical(saved[i])===payload?"Confirmed · IndexedDB":"Local copy differs";
      const status=g.sync?.status==="error"?"Failed · Check access and network":pending(g)?"Pending":!remote?.game_data?"Unknown":
        canonical(remote.game_data)===payload?"Confirmed · Shared":"Different copies · Review";
      return `<div class="row22"><div><strong>Lions vs ${esc(g.opponent)}</strong>${esc(g.id)}</div><div>${esc(g.date)}</div>
        <div><small>Local</small>${localLabel}</div><div><small>Shared</small><b class="${status.startsWith("Confirmed")?"ok22":status.startsWith("Failed")?"fail22":"accent22"}">${status}</b>${g.sync?.lastSyncedAt?"<br>Sync report · "+stamp(g.sync.lastSyncedAt):""}
        ${remote?"<br>Server update · "+stamp(remote.updated_at):""}</div>
        ${gameIsFinal(g)?`<button data-do="review" data-id="${esc(g.id)}">Review</button>`:'<button data-do="center">Game Center</button>'}</div>`;
    }).join("")||"No games available on this device.";
    refreshButton.disabled=false;
    refreshButton.onclick=()=>diagnostics(host,state.games.slice().sort(sortGamesNewestFirst));
  }
  function open(page,games,setDirty){
    dirty=false;
    queueMicrotask(()=>{
      const host=document.querySelector("#club .sc22");
      if(!host)return;
      if(page==="sync")diagnostics(host,games);
      else load(host,setDirty);
    });
    if(page==="season")return '<section class="sc22 season11"><div role="status" aria-live="polite">Checking season…</div><div class="body22"></div></section>';
    return '<section class="sc22"><div role="status">Loading status…</div><div class="body22"></div></section>';
  }
  for(const event of ["online","offline"])window.addEventListener(event,()=>{
    stale=true;
    const note=document.querySelector("#club .sc22 [role=status]");
    if(note)note.textContent=navigator.onLine?"Connection changed · Refresh to verify":"Offline · Last known data only. Writes unavailable.";
  });
  return {enabled,open,refresh,canonical,rehearsalHome,resumeRehearsal,stopRehearsal,get current(){return snapshot?.current},get stale(){return stale},busy:()=>busy};
})();
function publicSeasonYear(){
  return seasonControl.current?.yr||currentLeagueSeason();
}

// Admin-only, tab-local QA rehearsal. No shared writes, URL controls or scheduling.
function mountIdentityRehearsal(main,hasEdits){
 const env=window.ScorebookSupabase
 if(true||!location.pathname.startsWith('/')||
    env?.environment!=='prod'||env.url!=='https://oxtikmowvunvicgvvdqa.supabase.co'||window!==top)return
const LaunchTime = (() => {
  const zone = 'America/New_York'
  const fmt = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const wall = ms => fmt.format(ms).replace(' ','T')
  function parse(value) {
    if(!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(value))return null
    const matches = [4,5].map(h=>Date.parse(value+'Z')+h*3600000).filter(t=>Number.isFinite(t)&&wall(t)===value)
    return matches.length===1 ? matches[0] : null
  }
  function plan({date,time,days}) {
    const end = parse(date+'T'+time)
    if(!end||!Number.isInteger(days)||days<1||days>365)return null
    const local = new Date(Date.parse(date+'T'+time+'Z')-days*86400000).toISOString().slice(0,16)
    const start = parse(local)
    return start ? {start,end,days} : null
  }
  const label = t => new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(t)
  return {wall,plan,label}
})()

 const key='oakmont.production434.rehearsal.date.v1'
 const memory=mountIdentityRehearsal.memory??=new Map()
 function read(k){
  try{return sessionStorage.getItem(k)??memory.get(k)}catch{return memory.get(k)}
 }
 function save(k,value){
  memory.set(k,value)
  try{sessionStorage.setItem(k,value)}catch{}
 }
 const panel=document.createElement('article')
 panel.id='qaLion'
 panel.innerHTML=`<small>QA rehearsal · This tab only</small><h2>Website &amp; Identity Launch</h2>
 <p>Simulate a launch without scheduling it or changing the season.</p>
 <div class="lionDates"><label>Simulated launch date<input type="date" id="lcDate" required></label>
 <label>Simulated launch time · Eastern<input type="time" id="lcTime" required></label>
 <label>Teaser days<input id="lcDays" type="number" required min="1" max="365" value="14"></label></div>
 <p id="lcPlan" aria-live="polite"></p>
 <div class="lionActions"><button type="button" class="gold" data-lion="full">Run full rehearsal</button>
 <button type="button" data-lion="final">Final 30 seconds</button>
 <button type="button" data-lion="reveal">Jump to reveal</button>
 <button type="button" data-lion="light">Inspect lighting</button></div>
 <p>30 seconds of simulated days, then the real-time countdown and reveal.</p>
 <details><summary>Simulate visits after launch</summary>
 <p id="lcVisitor"></p>
 <div class="lionActions"><button type="button" data-lion="arrival">Visit after launch</button>
 <button type="button" data-lion="return">Returning visit</button>
 <button type="button" data-lion="reset">Reset visitor</button></div></details>
 <div role="status"></div><button type="button" hidden data-do="public" style="display:none">Return to Home</button>`
 main.querySelector('.top22').after(panel)
 const get=s=>panel.querySelector(s),date=get('#lcDate'),time=get('#lcTime'),days=get('#lcDays'),note=get('[role=status]')
 const next=LaunchTime.wall(Date.now()+14*86400000)
 date.value=next.slice(0,10);time.value='19:00'
 try{const saved=JSON.parse(read(key));if(saved){date.value=saved.date;time.value=saved.time;days.value=saved.days}}catch{}
 function update(){
  const d={date:date.value,time:time.value,days:days.valueAsNumber}
  const p=LaunchTime.plan(d)
  note.textContent=''
  get('#lcPlan').textContent=p?'Simulated teaser starts '+LaunchTime.label(p.start)+' · Reveal '+LaunchTime.label(p.end):'Check the dates and enter 1–365 days. Avoid skipped or repeated Eastern hours.'
  for(const b of panel.querySelectorAll('[data-lion]'))b.disabled=!p
  if(p){
   save(key,JSON.stringify(d))
   const id='oakmont.production434.identity.v1.'+p.start+'.'+p.end
   const seen=read(id)==='entered'
   get('#lcVisitor').textContent=seen?'Already entered. Reset to see the first visit again.':'First visit waits for Enter. Returning visit opens Home.'
   get('[data-lion=arrival]').textContent=seen?'Visit again':'First visit'
   return {...p,id,seen}
  }
  get('#lcVisitor').textContent=''
 }
 panel.oninput=update;update()
 let open=false
 panel.onclick=event=>{
  const mode=event.target.closest('[data-lion]')?.dataset.lion
  if(!mode||open||!isAdminMode())return
  const trigger=event.target.closest('[data-lion]')
  const p=update()
  if(!p)return
  if(mode==='reset'){save(p.id,'new');update();note.textContent='Visitor reset for this simulated launch.';return}
  if(hasEdits()){note.textContent='Save or cancel your season edits before rehearsing.';return}
  const inspect=mode==='light',arrival=mode==='arrival'
  const home=()=>document.querySelector('h1.v8-title')||document.querySelector('.oh-mast h1')
  const ready=()=>home()?.getBoundingClientRect().height>0&&!document.querySelector('#club')?.open
  function focusHome(){
   const h=home()
   if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
   requestAnimationFrame(()=>{
    if(ready()&&document.activeElement===document.body){
     home().tabIndex=-1;home().focus({preventScroll:true})
    }
   })
  }
  if(mode==='return'||(arrival&&p.seen)){
   get('[data-do=public]').click()
   if(ready()){save(p.id,'entered');focusHome()}
   return
  }
  const box=document.createElement('dialog'),frame=document.createElement('iframe')
  box.className='qaLionStage';box.setAttribute('aria-label','QA identity rehearsal')
  const loading=document.createElement('div')
  loading.setAttribute('role','status')
  loading.innerHTML='Preparing rehearsal… <button type="button">Cancel</button>'
  loading.querySelector('button').onclick=()=>close()
  frame.title='Oakmont Lions reveal';frame.style.visibility='hidden'
  frame.src='identity/fan.html'
  box.append(loading,frame)
  const exit=document.createElement('button')
  exit.type='button';exit.className='qaExit';exit.textContent='×  Exit rehearsal'
  exit.hidden=true
  exit.onclick=()=>close()
  if(!inspect)box.append(exit)
  const tools=document.createElement('div')
  if(inspect){
   tools.innerHTML='<label>Simulated time · Eastern <output></output><input aria-label="Lighting progress" type="range" min="0" max="1000" value="500"></label><button type="button">Done</button>'
   box.append(tools)
  }
  const copy={title:'A new era is coming.',copy:'A new identity. A new home for Oakmont baseball.',welcome:'THE LIONS. REIMAGINED.',support:'New identity. New website. Same Lion Pride.'}
  let raf,timer,started=false,released=false
  function close(entered=false){
   if(!box.isConnected)return
   open=false;clearTimeout(timer);cancelAnimationFrame(raf)
   removeEventListener('pagehide',abort);removeEventListener('popstate',abort);removeEventListener('hashchange',abort)
   if(entered&&started&&ready())save(p.id,'entered')
   box.close();box.remove()
   if(started&&ready())focusHome()
   else if(trigger.isConnected)trigger.focus()
  }
  const abort=()=>close()
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();abort()}})
  function fail(){note.textContent='Rehearsal unavailable. Try again or choose Preview homepage.';close()}
  box.oncancel=e=>{e.preventDefault();abort()}
  frame.onload=async()=>{
   try{
    const fan=frame.contentWindow,doc=fan.document
    if(!fan?.display)throw Error()
    const fit=doc.createElement('style')
    fit.textContent="body.public[data-phase] #scene{\n inset:0;overflow:auto;outline:none;\n padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)\n}\nbody.public #scene #leave{\n display:block;position:static;min-height:48px;margin:22px 0 0;padding:12px 20px;\n background:#d6a151!important;color:#03162d;opacity:1;\n font:700 15px/1.25 Inter,sans-serif;border-radius:8px;border:0;letter-spacing:.01em\n}\nbody.public #scene #leave:focus-visible{outline:3px solid #f4f1ea;outline-offset:4px}\nbody.public #scene #leave[hidden]{visibility:hidden;pointer-events:none}\nbody.public[data-phase=teaser] #scene .foot{display:none}\nbody.public[data-phase=teaser] #scene .lit{\n mask-image:linear-gradient(152deg,#000 0%,#000e calc(var(--litEnd) - 37%),transparent var(--litEnd)),radial-gradient(ellipse 48% 35% at 65% 74%,rgba(0,0,0,var(--shade)),#000);\n mask-composite:intersect\n}\n@media(max-width:700px){\n #scene .hero{flex:1 0 auto}\n #scene .art{height:min(33svh,320px)}\n #scene .lion{width:min(82%,31svh)}\n #scene .copy{padding:0 6vw 14px}\n body.public #scene #leave{width:100%;margin-top:16px}\n #scene .mast{font-size:clamp(16px,5.5vw,22px);padding:14px 6vw;white-space:nowrap}\n #scene .description{margin-bottom:12px}\n}\n@media(max-height:720px) and (max-width:700px){\n #scene .art{height:28svh}\n #scene .lion{width:26svh}\n #scene .mast{padding-block:10px}\n #scene .kicker{margin-bottom:7px}\n #scene .timer-label{margin-bottom:5px}\n #scene .description{font-size:13px}\n}\n@media(orientation:landscape) and (min-width:540px) and (max-height:540px){\n #scene .mast{padding:6px 4%;font-size:18px;flex:none}\n #scene .hero{display:grid;grid-template-columns:54% 46%;flex:1 0 auto;min-height:0;align-items:center}\n #scene .art{position:absolute;inset:0 0 0 52%;height:auto;width:auto;display:grid;place-items:center}\n #scene .lion{width:min(40vw,68vh);max-height:none}\n #scene .copy{max-width:100%;min-width:0;padding:4px 0 10px 7%}\n #scene .kicker{font-size:10px;margin-bottom:5px}\n #scene h1{font-size:clamp(31px,10.6vh,62px);margin:0 0 7px}\n #scene .description{font-size:13px;line-height:1.3;margin-bottom:8px}\n #scene .timer-label{font-size:10px;margin-bottom:4px}\n #scene .timer{grid-template-columns:repeat(4,1fr);gap:4px;max-width:340px}\n #scene .timer strong{font-size:clamp(27px,9vh,50px);line-height:1}\n #scene .timer span{font-size:13px;margin-top:3px;line-height:1.05}\n #scene .foot{padding:0 4% 6px;font-size:11px;flex:none}\n body.public #scene #leave{margin-top:11px;padding:10px 15px;min-height:44px;font-size:14px;width:auto}\n}\nbody.public #scene #leave[hidden]{display:none}\nbody.public[data-phase=teaser] #scene{padding-bottom:calc(56px + env(safe-area-inset-bottom))}\n#scene .maintenance{\n margin:18px 0 0;max-width:420px;color:#deddd8;font:400 15px/1.45 Inter,sans-serif;text-wrap:pretty\n}\nbody.public[data-phase=reveal] #scene .copy:not(:has(button))::after{content:\"\";display:block;height:70px}\n@media(max-width:700px){\n #scene .maintenance{margin-top:14px;font-size:14px;line-height:1.4}\n body.public[data-phase=reveal] #scene .copy:not(:has(button))::after{height:64px}\n}\n@media(orientation:landscape) and (min-width:540px) and (max-height:540px){\n body.public[data-phase=teaser] #scene{padding-bottom:env(safe-area-inset-bottom)}\n #scene .maintenance{margin-top:11px;font-size:13px;line-height:1.35}\n body.public[data-phase=reveal] #scene .copy:not(:has(button))::after{height:55px}\n}\n"
    doc.head.append(fit)
    const action=doc.querySelector('#leave'),scene=doc.querySelector('#scene')
    scene.tabIndex=-1
    // The shared presenter expects a focus target named leave during phase changes.
    // Keep a noninteractive marker until the full-color hold.
    const marker=doc.createElement('span')
    marker.id='leave';marker.hidden=true
    action.replaceWith(marker)
    doc.querySelector('#enter').remove()
    action.textContent='ENTER THE NEW WEBSITE →'
    const maintenance=doc.createElement('p')
    maintenance.className='maintenance'
    maintenance.textContent="We're preparing a new home for Oakmont Lions Baseball. See you at the reveal."
    doc.querySelector('.teaser-copy').append(maintenance)
    action.onclick=()=>{if(released&&action.isConnected)enter()}
    doc.addEventListener('keydown',e=>{
     if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();abort()}
     if(e.key==='Tab'){
      e.stopImmediatePropagation()
      if(inspect||!exit.hidden){
       e.preventDefault()
       ;(inspect?tools.querySelector('input'):exit).focus()
      }
     }
    },true)
    const faces=['700 20px "Barlow Condensed"','italic 700 44px "Barlow Condensed"','400 14px Inter','600 14px Inter','700 14px Inter']
    await Promise.all([...faces.map(async face=>{
     if(!(await doc.fonts.load(face)).length)throw Error()
    }),...[...doc.images].map(i=>i.decode())])
    await doc.fonts.ready
    if(!box.isConnected)return
    clearTimeout(timer)
    if(!panel.isConnected||!isAdminMode()||hasEdits())return abort()
    const duration=p.end-p.start
    let last=''
    function show(ms,playing){
     released=ms>=0
     const progress=Math.min(.9999,Math.max(0,1+ms/duration))
     const state=inspect?'inspect':!released?'teaser':ms<2600?'dark':ms<8440?'enter':'bridge'
     if(last!==state){
      exit.hidden=inspect||released
      if(released)maintenance.remove()
      if(state==='enter'){
       marker.remove()
       doc.querySelector('.copy').append(action)
      }else if(action.isConnected)action.replaceWith(marker)
     }
     fan.display({phase:released?'reveal':'teaser',seconds:Math.max(0,-ms/1000),elapsed:ms,
      progress,d:copy,label:'',playing})
     const x=Math.max(0,(progress-.72)/.28)
     doc.body.style.setProperty('--shade',1-.25*x*x*(3-2*x))
     if(last!==state&&!inspect){
      if(state==='teaser')exit.focus({preventScroll:true})
      else (state==='enter'?action:scene).focus({preventScroll:true})
     }
     last=state
    }
    loading.remove()
    if(inspect){
     const slider=tools.querySelector('input')
     slider.oninput=()=>{
      const left=Math.max(1000,Math.round(duration*(1-slider.valueAsNumber/1000)))
      tools.querySelector('output').textContent=LaunchTime.label(p.end-left)
      show(-left,false)
     }
     tools.querySelector('button').onclick=abort
     slider.oninput();frame.style.visibility='visible';slider.focus();return
    }
    // Keep Season Control underneath the teaser so cancellation never navigates.
    function prepareHome(){
     if(!started){
      if(!panel.isConnected||!isAdminMode()||hasEdits())return false
      started=true
      get('[data-do=public]').click()
     }
     return ready()
    }
    function hold(){
     clearTimeout(timer);cancelAnimationFrame(raf)
     box.style.opacity=1
     show(5000,false)
     exit.hidden=false
     if(!box.querySelector('.qaWait')){
      const status=document.createElement('span')
      status.className='qaWait';status.setAttribute('role','status')
      status.textContent='Home is not ready. Retry Enter or exit rehearsal.'
      box.append(status)
     }
    }
    function enter(){
     if(prepareHome())close(true)
     else hold()
    }
    const end=performance.now()+({full:60000,final:30000,reveal:0,arrival:0})[mode]
    let homeURL=location.href
    frame.style.visibility='visible'
    frame.focus()
    if(arrival){show(5000,false);return}
    timer=setTimeout(()=>{if(box.isConnected)hold()},end-performance.now()+12000)
    function tick(){
     if(!box.isConnected)return
     try{
      const ms=performance.now()-end
      if(location.href!==homeURL)return abort()
      if(ms>=9000||(ms>=0&&matchMedia('(prefers-reduced-motion: reduce)').matches))return enter()
      if(ms>=7800){
       if(!prepareHome())return hold()
       homeURL=location.href
      }
      show(ms < -30000 ? -30000+(ms+30000)*(duration-30000)/30000 : ms,true)
      if(ms>=8440){
       const a=(ms-8440)/560
       box.style.opacity=1-a*a*(3-2*a)
      }
      raf=requestAnimationFrame(tick)
     }catch{fail()}
    }
    tick()
   }catch{fail()}
  }
  open=true
  document.body.append(box);box.showModal()
  addEventListener('pagehide',abort);addEventListener('popstate',abort);addEventListener('hashchange',abort)
  timer=setTimeout(fail,6000)
 }
}



