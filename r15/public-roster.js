// Public /roster directory and canonical player links. No saved preferences.
const publicRoster = (() => {
  const root = document.getElementById("publicRoster");
  const phone = matchMedia("(max-width: 700px)");
  const esc = value=>escapeHtml(String(value ?? ""));
  const defaults = ()=>({search:"",sort:"number",layout:"",mode:"hitting",membership:"active",scroll:0});
  let ui = defaults();
  let current = null;
  const number = rosterData.number;
  const option = (value,label,selected)=>`<option value="${esc(value)}" ${value===selected?"selected":""}>${esc(label)}</option>`;
  const select = (key,label,options)=>`<label>${label}<select data-rp="${key}" aria-label="${label}">${options}</select></label>`;
  const yearSelect = season=>select("season","Season",[...new Set([...availableStatsSeasons(),...(seasonalReaders.managed("2027")?["2027"]:[])])].map(y=>option(y,y,season)).join(""));
  const group = (key,labels,value)=>`<div class="rp-segment" role="group" aria-label="${key}">${Object.entries(labels).map(([id,text])=>
    `<button data-set="${key}" value="${id}" aria-pressed="${value===id}">${text}</button>`).join("")}</div>`;
  const digits = player=>number(player) ? `<span class="rp-number" aria-hidden="true">${esc(number(player))}</span>` : "";
  const layout = ()=>ui.layout || "grid";

  function urlFor(season,id="",mode="hitting",scope="all") {
    const url = new URL(location.href);
    url.pathname = deploymentBasePath()+VIEW_ROUTES.roster;
    url.hash = "";
    for(const key of ["route","tab","season","scope","player","mode"]) url.searchParams.delete(key);
    url.searchParams.set("season",season);
    if(id) {
      url.searchParams.set("player",id);
      if(mode==="pitching") url.searchParams.set("mode",mode);
      if(scope!=="all") url.searchParams.set("scope",scope);
    }
    return url;
  }
  // Only opaque markers go into history. Origins expire with the document.
  const origins=new Map();
  let pending=null;
  function remember(view,id,button,filters){
    if(!browserRoutingEnabled()||routeViewFromLocation()!==view||isAdminMode())return;
    const key=crypto.randomUUID(),table=button.closest(".ba-scroll");
    origins.set(key,{view,id,filters,href:location.href,y:scrollY,x:scrollX,
      left:table?.scrollLeft||0,top:table?.scrollTop||0,mode:button.dataset.mode});
    if(origins.size>32)origins.delete(origins.keys().next().value);
    history.replaceState({...history.state,returnTo:key},"");
  }
  function returnState(view){
    const item=origins.get(history.state?.returnTo);
    return !isAdminMode()&&item?.view===view&&item.href===location.href?item:null;
  }
  function queueReturn(view){return pending=returnState(view)}
  function restorePosition(view,host){
    const item=returnState(view);
    if(!item||item!==pending)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!host.isConnected||item!==returnState(view)||currentView!==view)return;
      if(pending!==item)return;
      pending=null;
      if(item.filters.expanded&&mobileStatistics.isPhone())mobileStatistics.pop();
      const target=[...host.querySelectorAll(view==="stats"?"[data-stat-player]":"[data-roster-id]")]
        .find(el=>(el.dataset.statPlayer||el.dataset.rosterId)===item.id&&
          (!item.mode||item.mode===el.dataset.mode)&&el.getClientRects().length);
      const table=target?.closest(".ba-scroll");
      if(table)table.scrollTo(item.left,item.top);
      if(target)target.focus({preventScroll:true});
      else {const h=host.querySelector("h1");if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
      window.scrollTo({left:item.x,top:item.y,behavior:"instant"});
    }));
  }
  const origin=()=>origins.get(history.state?.profileFrom);
  function navigate(url,replace=false,profileFrom=null) {
    if(browserRoutingEnabled()) history[replace?"replaceState":"pushState"]({view:"roster",directory:{...ui},profileFrom},"",url);
    switchView("roster",{updateRoute:false});
    window.scrollTo(0,0);
    root.querySelector("h1")?.focus({preventScroll:true});
  }
  function open(id,season,mode,scope="all",replace=false){
    const player=seasonalReaders.managed(season||publicSeasonYear())?{id}:canonicalRosterPlayerForId(id);
    if(!player || isAdminMode()) return;
    const within=currentView==="roster"&&!!current?.id;
    const source=returnState(currentView);
    const key=within?history.state?.profileFrom:!replace&&source?.id===id?history.state.returnTo:null;
    navigate(urlFor(season || (seasonalReaders.managed(publicSeasonYear())?String(publicSeasonYear()):defaultStatsSeasonForPlayer(player.id)),player.id,mode,scope),replace||within,key);
  }
  function back(){
    if(origin()&&browserRoutingEnabled())return history.back();
    ui=defaults();
    navigate(urlFor(current.season),true);
  }

  function directory(host,season){
    const {current:activeYear,players}=rosterData.members(season);
    const rows=players.map(player=>({
      player, active:player.active!==false,
      ...rosterData.line(player,season,"all")
    }));
    host.innerHTML=`<header class="rp-hero rp-roster">
      <div><small>Oakmont Lions Baseball</small><h1 tabindex="-1">Roster</h1></div>
      <div class="rp-year">${season}<small>${activeYear?"Season roster":"Recorded participants"}</small></div>
    </header>
    <p class="rp-coverage" role="status">${season==='2027'?'2027 · Players and coaches.':state.games.some(g=>g.scorebook26)?'2026 Scorebook · Recorded appearances only.':'2026 player stats are awaiting verification.'} A dash indicates an unavailable value.</p>
    <div class="rp-tools">
      ${yearSelect(season)}
      <label class="rp-search">Search<input type="search" aria-label="Search by name or jersey number" placeholder="Name or jersey number" value="${esc(ui.search)}"></label>
      ${activeYear?select("membership","Roster",Object.entries(season==="2027"?{active:"Active roster",inactive:"Inactive",all:"All members"}:{active:"Active Players",inactive:"Inactive Players",all:"All Players"}).map(([v,l])=>option(v,l,ui.membership)).join("")):""}
      ${select("sort","Sort by",option("number","Jersey number",ui.sort)+option("name","Last name",ui.sort))}
      ${group("mode",{hitting:"Batting",pitching:"Pitching"},ui.mode)}
      ${group("layout",{grid:"Grid",list:"List"},layout())}
    </div>
    <div class="rp-count"><strong role="status"></strong><span class="${activeYear?"rp-instruction":""}">${activeYear?"Select a name to view the profile":"Recorded participants only · Current numbers and positions"}</span></div>
    <div class="rp-cards"></div>`;
    const cards=host.querySelector(".rp-cards");
    function refresh(){
      const query=ui.search.toLowerCase().trim().replace(/^#/,"");
      const filtered=rows.filter(({player,active})=>
        (!activeYear || ui.membership==="all" || active===(ui.membership==="active")) &&
        (!query || player.name.toLowerCase().includes(query) || number(player).toLowerCase().includes(query)))
        .sort((a,b)=>rosterData.compare(a.player,b.player,ui.sort));
      const coaches=filtered.filter(r=>r.player.positions?.includes("COACH")).length;
      host.querySelector("[role=status]").textContent=season==="2027"?[(filtered.length-coaches)+" player"+(filtered.length-coaches===1?"":"s"),coaches+" coach"+(coaches===1?"":"es")].join(" · "):filtered.length+" player"+(filtered.length===1?"":"s");
      cards.dataset.layout=layout();
      host.querySelectorAll("[data-set]").forEach(button=>{
        const key=button.dataset.set;
        button.setAttribute("aria-pressed",button.value===(key==="layout"?layout():ui[key]));
      });
      const pitching=ui.mode==="pitching";
      const format=pitching?publicPitching:publicBatting;
      const keys=pitching?["era","whip","k"]:["avg","ops","rbi"];
      cards.innerHTML=filtered.map(row=>{
        const {player}=row, stats=pitching?row.pitching:row.batting;
        const jersey=number(player);
        return `<a class="rp-card" href="${esc(urlFor(season,player.id,ui.mode))}" data-roster-id="${esc(player.id)}">
          ${digits(player)}
          <span class="rp-name">${jersey?`<span class="rp-sr">#${esc(jersey)} </span>`:""}${esc(player.name)}
            <small>${esc(rosterData.attributes(player))}</small></span>
          <span class="rp-values">${keys.map(k=>`<span>${format.columns[k][0]}<b>${stats.gp?format.formatted(stats,k):"—"}</b></span>`).join("")}</span>
          <span class="rp-arrow" aria-hidden="true">›</span></a>`;
      }).join("") || `<p role="status">${rows.length?"No players match the current filters.":publicHistoryStatus==="loading"?"Loading roster…":publicHistoryStatus==="unavailable"?"Roster unavailable. Try again later.":"No roster records published for this season."}</p>`;
    }
    host.querySelector("input").oninput=e=>{ui.search=e.target.value;refresh();};
    host.onclick=e=>{
      const card=e.target.closest("a[data-roster-id]");
      if(card && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
        e.preventDefault();
        remember("roster",card.dataset.rosterId,card,{...ui});
        open(card.dataset.rosterId,season,ui.mode);
      }
      const b=e.target.closest("[data-set]");
      if(b){ui[b.dataset.set]=b.value;refresh();}
    };
    host.onchange=e=>{
      const key=e.target.dataset.rp;
      if(key==="season"){ui.scroll=0;navigate(urlFor(e.target.value));}
      else if(key){ui[key]=e.target.value;refresh();}
    };
    current.refresh=refresh;
    restorePosition("roster",host);
    refresh();
  }
  // Public aliases are season-specific. Only the cleared profile may bridge them.
  let switching=0;
  async function changeProfileSeason(host,id,season,mode,scope){
    const token=++switching, prior=current, selector=host.querySelector('[data-rp="season"]');
    if(!selector||!prior?.id||prior.id!==id)return;
    selector.value=prior.season;
    selector.disabled=true;
    selector.setAttribute("aria-busy","true");
    const valid=()=>token===switching&&current===prior&&host.isConnected&&currentView==="roster"&&!isAdminMode()&&!document.hidden;
    try{
      if(!navigator.onLine||window.LionsCareerAccess?.profiles!==true||location.origin!=="https://www.oakmontlions.com")throw Error();
      const toBook=prior.season==="2027"&&season==="2026";
      const book=window.launchRoster.filter(x=>x.active===true);
      if(!toBook){
        if(prior.season!=="2026"||season!=="2027"||!await seasonalReaders.load("2027")||!valid())throw Error();
      }
      const recent=seasonalReaders.players("2027").filter(x=>x.active===true);
      const previous=book.find(x=>x.id===id);
      // Name only narrows the lookup. The public 2026 ID must also match.
      const candidates=recent.filter(x=>toBook?x.id===id:x.name===previous?.name);
      if(candidates.length!==1)throw Error();
      const member=candidates[0];
      const response=await fetch(lionsCareerRpc.url,{
        method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000),
        headers:{apikey:lionsCareerRpc.key,"Content-Type":"application/json"},
        body:JSON.stringify({y:2027,player_key:member.id})
      });
      if(!response.ok)throw Error();
      const view=await response.json(),link=view?.history26;
      if(!valid()||!navigator.onLine||window.LionsCareerAccess?.profiles!==true||
        !link||view.player!==member.id||view.year!==2027||view.held!==false||view.withdrawn!==false||
        view.availability!=="ready"||!["active","current","published","publicApproved","listed","verified"].every(k=>view[k]===true))throw Error();
      const matches=book.filter(x=>x.id===link.id);
      if(matches.length!==1||matches[0].name!==member.name||String(matches[0].number)!==String(link.number)||
        (!toBook&&link.id!==id))throw Error();
      navigate(urlFor(season,toBook?link.id:member.id,mode,scope),true,history.state?.profileFrom);
    }catch{
      if(valid())navigate(urlFor(season),true);
    }finally{
      selector.disabled=false;
      selector.removeAttribute("aria-busy");
    }
  }

  async function mount(force=false){
    seasonalReaders.clear();
    const active=!isAdminMode();
    root.hidden=!active;
    root.parentElement.classList.toggle("rp-public",active);
    if(!active)root.replaceChildren();
    if(!active || currentView!=="roster")return;
    const params=new URLSearchParams(location.search);
    const season=params.get("season") || (seasonalReaders.managed(2027)&&!params.get("player")?"2027":window.launchRoster?"2026":String(publicSeasonYear()));
    const id=params.get("player");
    const scope=normalizeStatsGameTypeFilter(params.get("scope"));
    const mode=params.get("mode")==="pitching"?"pitching":"hitting";
    current={season,id,scope,mode};
    root.innerHTML='<div class="v8-wrap"></div>';
    const host=root.firstElementChild;
    if(!Array.isArray(window.launchRoster)||!window.launchRoster.length){
      if(publicHistoryStatus!=='loading')host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>'
      return
    }
    const managed=season==='2027'&&seasonalReaders.managed(season)
    if(managed){
      // Use a short-lived directory only for navigation. Profiles still require a fresh read.
      const instant=!id&&force!==true&&seasonalReaders.reuse(season)
      if(instant){
        const active=current, prior=JSON.stringify(seasonalReaders.players(season))
        directory(host,season)
        const ok=await seasonalReaders.load(season,true)
        if(active!==current||!host.isConnected||currentView!=='roster'||isAdminMode())return
        const players=seasonalReaders.players(season)
        if(!ok||!players.length){host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>';return}
        if(JSON.stringify(players)!==prior)directory(host,season)
        return
      }
      const startup=document.documentElement.hasAttribute('data-season-pending')||document.documentElement.hasAttribute('data-release-hold')
      let hint
      if(startup||id)host.setAttribute('data-roster-pending','')
      else{
        host.innerHTML='<header class="rp-hero rp-roster"><div><small>Oakmont Lions Baseball</small><h1 tabindex="-1">Roster</h1></div><div class="rp-year">2027<small>Season roster</small></div></header>'
        hint=setTimeout(()=>{if(host.isConnected)host.insertAdjacentHTML('beforeend','<p class="rp-coverage" role="status">Loading players and coaches...</p>')},300)
      }
      let ok=false
      try{ok=await seasonalReaders.load(season)}
      finally{clearTimeout(hint);host.removeAttribute('data-roster-pending')}
      if(!host.isConnected||currentView!=='roster'||isAdminMode())return
      if(!ok){host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>';return}
      if(!seasonalReaders.players(season).length){
        host.innerHTML='<p role="status">2027 roster unavailable.</p><button>View 2026 roster</button>'
        host.querySelector('button').onclick=()=>navigate(urlFor('2026'))
        return
      }
    }
    if(!managed&&season!=='2026'){
      host.innerHTML='<p role="status">No published roster for this season.</p><button data-prior>View 2026 roster</button>'
      host.querySelector('[data-prior]').onclick=()=>navigate(urlFor('2026'))
      return
    }
    const player=id && (managed?seasonalReaders.players(season):window.launchRoster).find(p=>p.id===id&&p.active===true);
    if((id && !player) || (!managed&&!availableStatsSeasons().includes(season))){
      host.innerHTML='<button>← Back to Roster</button><p role="status">'+(publicHistoryStatus==="loading"?"Loading player records…":"No matching player or season is available.")+'</p>';
      host.querySelector("button").onclick=()=>navigate(urlFor(String(publicSeasonYear())));
    } else if(player){
      const openProfile=(next,year,tab,filter)=>next===id&&year!==season?
        changeProfileSeason(host,next,year,tab,filter):open(next,year,tab,filter);
      current.refresh=playerProfile.mount(host,player,season,mode,scope,{select,option,yearSelect,digits,group,back,open:openProfile});
    } else directory(host,season);
    if(id){
      const control=host.querySelector("[data-back],button");
      if(control&&origin()?.view==="stats")control.textContent="← Back to Stats";
      if(!player&&control&&origin())control.onclick=back;
    }
  }
  function restore(){
    ui={...defaults(),...(queueReturn("roster")?.filters||history.state?.directory)};
  }
  phone.addEventListener("change",()=>{if(currentView==="roster"&&!isAdminMode())current?.refresh?.();});
  const recheck=()=>{if(currentView==="roster"&&seasonalReaders.managed(current?.season))mount(true)};
  window.addEventListener('oakmont-roster-commit',recheck);
  window.addEventListener('focus',recheck);
  window.addEventListener('pageshow',recheck);
  window.addEventListener('offline',recheck);
  window.addEventListener('online',recheck);
  document.addEventListener('visibilitychange',recheck);
  window.addEventListener('pagehide',()=>{if(current?.season==='2027'){seasonalReaders.clear();root.replaceChildren()}})
  let checking=false
  setInterval(async()=>{
    if(checking||document.hidden||currentView!=='roster'||current?.season!=='2027'||!seasonalReaders.managed('2027'))return
    const active=current,prior=JSON.stringify(seasonalReaders.players('2027'))
    checking=true
    try{const ok=await seasonalReaders.load('2027',true);if(active===current&&(!ok||JSON.stringify(seasonalReaders.players('2027'))!==prior))recheck()}finally{checking=false}
  },30000)
  return {mount,open,restore,back,queueReturn,restorePosition,rememberStats:(id,button,filters)=>remember("stats",id,button,filters),leave(){seasonalReaders.clear();current=null;root.replaceChildren();}};
})();
