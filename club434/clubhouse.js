// Staff workspace. Internal views retain the underlying route and scorer.
const clubhouse = (() => {
  const root = document.createElement("dialog");
  root.id = "club";
  root.addEventListener("error", event => {
    // The directory editor owns its own artwork availability feedback.
    if (!event.target.closest("#leagueAdmin")) window.MatchupImages.fallbackLogo(event.target);
  }, true);
  root.dataset.lionsV8 = "";
  root.setAttribute("aria-label","Lions Clubhouse");
  const entries = document.querySelectorAll("[data-club-entry]");
  document.body.append(root);
  const labels = {dash:"Command Center",center:"Game Center",review:"Game Review",games:"Schedule",roster:"Roster",standings:"League Management",finance:"Finance",newsEditor:"Lions Press Box",highlights:"Media",...(seasonControl.enabled?{season:"Season Control"}:{account:"Account"}),sync:"Data & Sync",staffDashboard:"Staff dashboard",public:"Home",logout:"Sign out"};
  const groups = {games:"Club operations",newsEditor:"Content",season:"Administration",account:"Administration"};
  let page="dash", id="", tab="Box Score", dirty=false, filter="", draft;
  const observer=createMatchupObserver();
  const q=s=>root.querySelector(s);
  const e=v=>escapeHtml(String(v??""));
  const btn=(key,title=labels[key],game="",active=false)=>`<button type="button" data-do="${key}" data-id="${e(game)}" class="${active?"gold":""}">${e(title)}</button>`;
  const games=()=>state.games.filter(g=>g.id).slice().sort(sortGamesNewestFirst);
  const selected=()=>state.games.find(g=>g.id===id);
  const status=g=>gameIsFinal(g)?"Final":gameIsPostponed(g)?"Postponed":g.status==="active"?"In progress":"Upcoming";
  const details=g=>[formatGameDateWithYear(g.date),formatGameTimeDisplay(g.time),gameLocationLabel(g)].filter(Boolean).join(" · ");
  function match(g,variant="compact"){
    return renderHeadToHead(g,{variant,statusLabel:status(g)})+`<p>${e(details(g))}</p>`;
  }
  const actions=g=>btn("review","Game Review",g.id,true)+btn("box","Edit Box Score",g.id)+btn("bat","Enter Player Stats",g.id);
  function syncText(g){
    const status=stableGameSyncState(g,{keepActiveSync:true}).status;
    return "Shared sync · "+(["synced","syncing","error","pending"].includes(status)?status:"not verified");
  }
  function localText(game){
    if(!game)return "No game selected";
    const saved=storage.loadLibrary()?.gamesById?.[game.id];
    return saved?"Record in local library · latest write unverified":"Local copy not verified";
  }
  function commandGames(pool,today){
    const active=pool.find(g=>status(g)==="In progress");
    const upcoming=pool.filter(g=>g.status==="scheduled"&&status(g)==="Upcoming"&&g.date>=today).reverse();
    const finals=pool.filter(gameIsFinal);
    return {active,upcoming,finals,primary:active||upcoming[0],secondary:finals[0]||(active&&upcoming[0])};
  }
  function commandMatch(g,empty){
    if(!g)return `<article><h3>${empty}</h3><p>No matching games this season.</p>${btn("games","View schedule")}</article>`;
    const active=status(g)==="In progress",final=gameIsFinal(g);
    const recorded=active&&[g.score?.lions,g.score?.opponent].every(n=>Number.isInteger(n)&&n>=0)&&
      Boolean(g.events?.length||g.score.lions||g.score.opponent);
    const title=active?"In progress":final?"Recent game":"Next game";
    const label=[gameIsPostseason(g)?"Postseason":"",recorded?"Recorded score":final?"Final":""].filter(Boolean).join(" · ");
    return `<article class="ccGame"><h3>${title}${label?" · "+label:""}</h3>
      ${renderHeadToHead(g,{variant:"compact",recorded,statusLabel:label||title})}
      <p>${e(details(g))}</p><div class="ccButtons">${final?actions(g):
        btn("center","Manage Game",g.id,true)}</div></article>`;
  }
  function commandStatus(g){
    if(!g)return "Shared status unknown";
    if(g.sync?.status==="error")return "Sync failed";
    if(queuedCompletedGameIds().includes(g.id)||pendingSharedGameIds.has(g.id)||activeCompletedGameSyncs.has(g.id)||["pending","syncing"].includes(g.sync?.status))return "Shared sync pending";
    return "Shared copy unverified";
  }
  async function commandReads(host,season,g){
    const email=supabaseAdminEmail;
    const valid=()=>host.isConnected&&isAdminMode()&&email===supabaseAdminEmail;
    const put=(key,value)=>{if(valid())host.querySelector(key).textContent=value};
    if(g)window.ScorebookDB?.getGame(g.id).then(saved=>{
      if(saved)put(".ccLocal",seasonControl.canonical(saved)===seasonControl.canonical(g)?"Saved on this device":"Local copy differs");
    }).catch(()=>{});
    if(!email||!navigator.onLine||!seasonControl.enabled)return;
    try{
      const client=supabaseStorage.getClient();
      const {data,error}=await client.auth.getUser();
      if(error||data?.user?.email?.toLowerCase()!==email.toLowerCase()||!valid())return;
      const access=await supabaseStorage.isAdminEmail(email);
      if(access.error||!access.data||!valid())return;
      if(window.FinanceJournal?.enabled)FinanceJournal.session().read().then(({plans})=>{
        const plan=plans.find(x=>x.season===season&&x.revision);
        if(!plan?.players?.length)return;
        const balance=financeViewModel(plan).outstandingTotal;
        if(Number.isFinite(balance))put(".ccDues",balance.toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0}));
      }).catch(()=>{});
      if(window.ContentPublishing)Promise.all(["news","media"].map(async kind=>{
        const rows=await ContentPublishing.rpc("read",{k:kind});
        return rows.filter(x=>["published","draft"].includes(x.visibility)).map(x=>{
          const r=x.record;
          return {page:kind==="news"?"newsEditor":"highlights",title:r.title,id:x.id,
            date:r.article_date||r.date||state.games.find(g=>g.id===r.game_id)?.date||r.created_at?.slice(0,10),
            visibility:x.visibility+(x.draft&&x.visibility==="published"?" · draft edits":"")};
        });
      })).then(groups=>{
        if(!valid())return;
        host.querySelector(".ccItems").innerHTML=groups.flat().sort((a,b)=>String(b.date||"").localeCompare(a.date||"")).slice(0,3)
          .map(x=>`<div><small>${x.page==="newsEditor"?"News":"Video"}</small><span>${e(x.title||"Untitled")}<br><time>${e(x.date||"Undated")} · ${e(x.visibility)}</time></span>${btn(x.page,"Edit",x.id)}</div>`).join("")||"No recent content";
      }).catch(()=>{});
      if(g&&commandStatus(g)==="Shared copy unverified"){
        const result=await client.from("games").select("game_data").eq("id",g.id).maybeSingle().abortSignal(AbortSignal.timeout(8000));
        if(!result.error&&result.data?.game_data&&commandStatus(g)==="Shared copy unverified")
          put(".ccShared",seasonControl.canonical(result.data.game_data)===seasonControl.canonical(g)?"Shared copy matches":"Shared copy differs");
      }
    }catch{/* Keep unavailable statuses on blocked reads. */}
  }
  function dashboard(){
    const season=String(publicSeasonYear());
    const phase=seasonControl.stale?"":seasonControl.current?.phase;
    const phaseName=({completed:"Completed · Offseason",offseason:"Offseason",preseason:"Preseason",regular:"In season"})[phase];
    const pool=games().filter(g=>g.date?.startsWith(season+"-"));
    const {active,upcoming,finals,primary,secondary}=commandGames(pool,todayValue());
    const r=seasonRecord(finals),record=finals.length&&finals.every(hasFinalScore)?[r.wins,r.losses,...(r.ties?[r.ties]:[])].join("–"):"—";
    const focus=active||finals[0]||primary;
    const offseason=["completed","offseason"].includes(phase);
    const shortcuts=[["addGame","Add Game","M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M12 13v5 M9.5 15.5h5"],
      ["results","Enter Results","M2 5h20v14H2z M7 9v6 M15 9h3v3h-3v3h3 M11 10v.2 M11 14v.2"],
      ["roster","Manage Roster","M16 21v-2a6 6 0 0 0-12 0v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4q6 3 0 6 M17 13q5 1 5 7"],
      ["payment","Record Payment","M2 5h20v14H2z M2 10h20 M6 15h4"]];
    return `<div class="cc" data-focus="${e(focus?.id)}">
      <div class="ccHero"><h1>Command Center</h1><div>${e(season)} Season<small>${e(phaseName)}</small></div></div>
      <div class="ccQuick" role="group" aria-label="Quick actions">${shortcuts.map(([k,title,path])=>`<button data-do="${k}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${title}</button>`).join("")}</div>
      <div class="columns">${!primary&&offseason?`<article><h3>Season preparation</h3><p>Review the schedule and returning players before the next season.</p>${btn("games")}${btn("roster")}${seasonControl.enabled?btn("season"):""}</article>`:commandMatch(primary,phase==="preseason"?"Season opener":"Next game")}
      ${commandMatch(secondary,"Recent game")}</div>
      <article><h3>Club overview</h3><div class="metrics">
      ${[["Active roster · Global",state.roster.filter(p=>p.active!==false).length||"—"],["Scorebook · All games",record],["Upcoming games",pool.length?upcoming.length:"—"],["Outstanding dues","—"]].map(([k,v],i)=>`<div>${k}<strong class="${i===3?"ccDues":""}">${v}</strong></div>`).join("")}</div></article>
      <div><a href="/r15/editor.html" class="v8-button">Private launch drafts &amp; artwork</a></div><div class="columns"><article><h3>Recent content</h3><div class="ccItems">Content unavailable</div></article>
      <article><h3>Data &amp; Sync</h3><small>${focus?e(formatGameDateWithYear(focus.date)+" · "+focus.opponent):"No game selected"}</small>
      <p class="ccLocal">Local save unverified</p><p class="ccShared">${commandStatus(focus)}</p>${btn("sync","View sync details")}${seasonControl.enabled?btn("season"):""}</article></div></div>`;
  }
  const schedule=createScheduleManager({root,discard:()=>discard(),setDirty:value=>dirty=value,
    navigate:(dest,key,section)=>{filter="";show(dest,key,section)},
    legacy:(year,type)=>{leave();scheduleSeasonFilter=year;gameFilter=type||"regular";switchView("games");renderGames()}
  });
  const rosterManager=createRosterManager({root,discard:()=>discard(),setDirty:value=>dirty=value,
    legacy:()=>{leave();switchView("roster");renderRoster()}
  });
  const league=(location.origin==="http://127.0.0.1:4744" || window.LeagueDirectory) && window.ScorebookSupabase?.environment==="prod" &&
    window.createLeaguePreview?.({root,discard:()=>discard(),setDirty:value=>dirty=value});
  if(league)labels.standings="League & Opponents";
  const finance=window.ScorebookSupabase?.environment==="prod" && window.createClubFinance?.({
    root,setDirty:value=>dirty=value,discard:()=>discard(),leave,
    legacy:year=>{leave();if(year)financePlannerSeason=year;switchView("finance")}
  });
  const editorial=window.createClubContent?.({root,setDirty:v=>dirty=v,discard:()=>discard(),leave,
    legacy:view=>{leave();switchView(view)}});
  const isContent=k=>editorial&&["newsEditor","highlights"].includes(k);
  const controlPage=()=>seasonControl.enabled&&["season","sync"].includes(page);
  const manual=window.createScoreWorkspace?.({root,dirty:v=>dirty=v,back:backToCenter});
  let manualTop=0;
  function backToCenter(){
    if(!manual||!q("#sg")||!discard())return;
    manual.close();q("#sg").remove();if(page==="review"){show("review",id);return}q(".gc").hidden=false;
    paintCenter();root.scrollTop=manualTop;
    q("[data-manual]")?.focus({preventScroll:true});
  }
  function content(){
    if(controlPage())return seasonControl.open(page,games(),v=>dirty=v);
    if(isContent(page))return editorial.open(page,id);
    if(finance&&page==="finance")return finance.open();
    if(league&&page==="standings")return league.open();
    if(page==="roster")return rosterManager.open();
    if(page==="games")return schedule.open(id);
    if(page==="account") return `<article>${supabaseAdminEmail?"Signed in as administrator":"Local admin access"} ${btn("logout")}</article>`;
    if(page==="sync") return `<article>${navigator.onLine?"Browser online":"Browser offline"} · Local changes and shared uploads are separate.
      ${games().filter(gameIsFinal).map(g=>`<p>${e(g.opponent)} · ${e(details(g))} · ${e(syncText(g))} ${btn("review","Review",g.id)}</p>`).join("")}</article>`;
    if(page==="center")return center();
    if(page==="review")return review();
    return dashboard();
  }
  function show(dest=page,game=id,section=tab){
    if(!isAdminMode())return;
    manual?.close();
    if(isContent(page))editorial.close();
    if(league&&page==="standings")league.close();
    if(finance&&page==="finance")finance.close();
    if(dest==="center"){
      const target=state.games.find(g=>g.id===game);
      Object.assign(gc,{year:target?gameYear(target):String(publicSeasonYear()),search:"",detail:!!target,top:0,results:section==="results"});
      filter="";
    }
    page=dest; id=game; tab=section; dirty=false; draft=null;
    root.innerHTML=`<aside id="clubMenu" aria-label="Clubhouse navigation"><header><img width="46" height="46" style="object-fit:contain" src="assets/branding/2027/lions-head.svg" alt="">Oakmont Lions<br>Clubhouse</header>
      <button type="button" class="ccClose" data-do="more">Close menu ×</button>
      ${Object.keys(labels).map(k=>(groups[k]?`<small>${groups[k]}</small>`:"")+btn(k,labels[k],"",page===k)+(k==="games"&&location.origin==='https://www.oakmontlions.com'&&isAdminMode()&&accessMode==="admin"&&supabaseAdminEmail?btn("aaLocal","Playoff bracket"):"")+(k==="highlights"&&isAdminMode()&&accessMode==="admin"&&supabaseAdminEmail?(milestones.available()?'<button type="button" id="milestoneEntry" data-do="milestones">Milestone Watch</button>':'')+((milestones.capability("badges")?btn("readBadges","Career badges · Read only"):"")+(milestones.capability("titles")?btn("championship","Trophy Case · Championships"):""))+'<button type="button" id="creativeEntry" data-do="creative">Creative Studio</button>':"")).join("")}</aside>
      <section class="workspace"><header><button type="button" class="ccMenu" data-do="more" aria-controls="clubMenu" aria-label="Clubhouse menu" aria-expanded="false">☰</button><img class="ccMenu" width="34" height="34" alt="" style="object-fit:contain" src="assets/branding/2027/lions-head.svg"><b>Clubhouse<em class="ccCrumb"> / ${labels[page]}</em></b> <span>${e(page==="dash"?publicSeasonYear():currentLeagueSeason())} Season · Admin</span></header><h1 ${page==="center"||page==="dash"||controlPage()||isContent(page)||page==="roster"||finance&&page==="finance"||league&&page==="standings"?"hidden":""}>${page==="games"?"Schedule Management":labels[page]}</h1>${content()}</section>
`;
    if(page==="center")paintCenter();
    if(controlPage())q(".workspace header > span").textContent="Clubhouse · Admin";
    if(page==="roster")q(".workspace header > span").textContent=q("#rosterAdmin [name=year]").value+" Season · Admin";
    if(page==="games")q(".workspace header > span").textContent=schedule.season()+" Season · Admin";
    root.classList.remove("more");
    if(!root.open)root.showModal();
    root.scrollTop=0;
    if(page==="dash"){
      const host=q(".cc");
      commandReads(host,String(publicSeasonYear()),state.games.find(g=>g.id===host.dataset.focus));
    }
    q("aside .gold")?.setAttribute("aria-current","page");
    q(".workspace").tabIndex=-1;
    q(".workspace").focus({preventScroll:true});
    observeMatchups(root,observer);
  }
  function leave(){manual?.close();editorial?.close();if(finance)finance.close();if(league)league.close();observer?.disconnect();root.close();root.replaceChildren();dirty=false;draft=null}
  const discard=()=>!manual?.busy()&&!seasonControl.busy()&&!editorial?.busy()&&!finance?.busy?.()&&!league?.locked?.()&&!rosterManager.locked()&&!schedule.locked()&&(!dirty||confirm("Discard unsaved changes?"));
  window.addEventListener("resize",()=>{
    if(root.classList.contains("more")&&innerWidth>(q("#fin")?1024:1000))q(".ccClose").click();
  });
  root.addEventListener("keydown",ev=>{
    if(ev.key==="Escape"&&root.classList.contains("more")){
      ev.preventDefault();ev.stopPropagation();q(".ccClose").click();
    }
  });
  root.oncancel=ev=>{ev.preventDefault();if(root.classList.contains("more"))q('[data-do="more"]').click();else if(q("#sg"))backToCenter();else if(page==="center"&&gc.detail&&matchMedia("(max-width:729px)").matches)q('[data-do="gcBack"]').click();else if(isContent(page)&&editorial.escape())return;else if(finance&&page==="finance"&&finance.escape())return;else if(discard()){leave();if(currentView==="home"){location.replace("/");return}if(PUBLIC_READ_VIEWS.has(currentView)){api.publicView=true;render();switchView(currentView)}}};
  window.addEventListener("beforeunload",ev=>{if(dirty){ev.preventDefault();ev.returnValue=""}});
  root.onclick=async ev=>{
    const b=ev.target.closest("[data-do]");
    if(!b||!isAdminMode())return;
    const k=b.dataset.do, key=b.dataset.id;
    if(k==='aaLocal'&&location.origin==='https://www.oakmontlions.com'){
      const actor=supabaseAdminEmail
      return aaOpen(root,()=>root.open&&isAdminMode()&&accessMode==='admin'&&!!actor&&supabaseAdminEmail===actor,()=>state.games,discard)
    }
    if(k==="championship"&&milestones.capability("titles")){
      const actor=supabaseAdminEmail
      const valid=()=>root.open&&isAdminMode()&&accessMode==='admin'&&!!actor&&actor===supabaseAdminEmail&&milestones.capability("titles")
      if(valid())return window.openTitleReview(b,valid)
      return
    }
    if(k==="readBadges"&&milestones.capability("badges")){
      const actor=supabaseAdminEmail
      const active=()=>root.open&&accessMode==="admin"&&isAdminMode()&&supabaseAdminEmail===actor&&milestones.capability("badges")
      try{
        if(!document.getElementById("tcPreviewStyle"))await new Promise((resolve,reject)=>{
          const css=document.createElement("link")
          css.id="tcPreviewStyle";css.rel="stylesheet";css.href="case/preview.css"
          css.onload=resolve;css.onerror=()=>{css.remove();reject(Error())};document.head.append(css)
        })
        const preview=await import("./case/read.js?v=47357e196ecc746c")
        if(active())preview.open(b,active,milestones.readBadges)
      }catch{if(active())b.textContent="Badges unavailable · Retry"}
      return
    }
    if(k==="practiceTrophy"&&milestones.canPractice()){
      const actor=supabaseAdminEmail
      const active=()=>root.open&&accessMode==="admin"&&isAdminMode()&&supabaseAdminEmail===actor&&milestones.canPractice()
      try{
        if(!document.getElementById("tcPreviewStyle"))await new Promise((resolve,reject)=>{
          const css=document.createElement("link")
          css.id="tcPreviewStyle";css.rel="stylesheet";css.href="case/preview.css"
          css.onload=resolve;css.onerror=()=>{css.remove();reject(Error())};document.head.append(css)
        })
        const preview=await import("./case/preview.js")
        if(active())preview.open(b,active)
      }catch{if(active())b.textContent="Preview unavailable · Retry"}
      return
    }
    if(k==="practiceMilestones"&&milestones.canPractice())return milestones.launch(false,true);
    if(k==="milestones"&&milestones.available())return milestones.launch();
    if(k==="creative"){
      if(!root.open||accessMode!=="admin"||!supabaseAdminEmail)return;
      const actor=supabaseAdminEmail;
      try{
        const {studio}=await import("./core/studio.js");
        if(root.open&&isAdminMode()&&accessMode==="admin"&&actor===supabaseAdminEmail)await studio();
      }catch{
        document.getElementById("d04")?.close();
        if(root.open)alert("Creative Studio could not load. Check your connection and try again.");
      }
      return;
    }
    if(k==="more"){
      const open=root.classList.toggle("more");
      root.querySelectorAll('[data-do="more"]').forEach(el=>el.setAttribute("aria-expanded",String(open)));
      q(".workspace").inert=open;
      if(open)q("aside button").focus();
      else q(".workspace .fMenu,.workspace:not(:has(#fin)) .ccMenu")?.focus();
      return
    }
    if(k==="manualBack"){backToCenter();return}
    if(k==="openRecord"&&page==="review"&&key===id&&manual&&discard()){
      dirty=false;draft=null;q(".workspace").insertAdjacentHTML("beforeend",'<div id="sg"></div>');root.scrollTop=0;manual.open(q("#sg"),id,"",true);return;
    }
    if(k==="manual"&&manual&&page==="center"&&key===id&&selected()){
      if(!discard())return;
      const item=gameIndex(state.games,gc.year,gc.search,todayValue());
      const number=[...item.values()].flat().find(row=>row.g.id===id)?.number;
      manualTop=root.scrollTop;dirty=false;
      q(".gc").hidden=true;q(".gc").insertAdjacentHTML("afterend",'<div id="sg"></div>');
      root.scrollTop=0;manual.open(q("#sg"),id,number);return;
    }
    if(reviewAction(k,key)||handleAction(k,key,b))return;
    if(!discard())return;
    if(k==="addGame"){show("games","");schedule.add();return}
    if(k==="results"){
      show("center","","results");return;
    }
    if(k==="payment"&&finance){
      show("finance","");
      q("#fin").insertAdjacentHTML("beforebegin","<p>Check the season, then choose Record payment. Save a season plan first if needed.</p>");
      return;
    }
    if(k==="payment"){leave();switchView("finance");return}
    if(k==="start"){
      const target=games().find(g=>g.id===key);
      if(page==="center"&&target&&["Canceled","Unconfirmed"].includes(gameGroup(target,todayValue()))){paintCenter();return}
      if(!target||gameIsFinal(target)){show("center",key);return}
      leave();scoreScheduledGame(key);return
    }
    if(["box","bat","review"].includes(k)){show("review",key,""+(k==="bat"?"Batting":"Box Score"));return}
    if(isContent(k)){show(k,key);return}
    if(finance&&k==="finance"){show(k);return}
    if(league&&k==="standings"){show(k);return}
    if(["dash","center","sync","season","account","games","roster"].includes(k)){filter="";show(k,key);return}
    leave();
    if(k==="logout"){signOutAdmin();return}
    if(k==="public"){location.replace("/");return}
    if(k==="staffDashboard"){switchView("home");return}
    switchView(k);
  };
  const api={
    previewLine(game,line){return box(game,line)},
    publicView:false,
    editContent(page,key){if(!isContent(page)||!isAdminMode())return false;if(discard())show(page,key);return true},
    openFinance(){if(finance&&isAdminMode()&&discard())show("finance")},
    access(){
      manual?.check();
      if(accessMode!=="admin"&&!indexAdminAccessEnabled())api.publicView=false;
      if(!isAdminMode()&&root.open)leave();
      if(root.open&&page==="games")schedule.refresh();
      if(root.open&&page==="roster")rosterManager.refresh();
      const verified = accessMode==="admin" && Boolean(supabaseAdminEmail);
    if(!verified)document.getElementById("d04")?.close();
      entries.forEach(button=>button.hidden=!verified || ["score","lineupSetup"].includes(currentView));
      document.querySelectorAll("[data-v8-staff]").forEach(button=>button.hidden=verified);
    },
    enter(){
      if(api.publicView){api.publicView=false;render();switchView(currentView)}
      if(!isAdminMode())return;
      if(currentView==="scorebook"&&page==="review"&&scorebookGameId===id)show("review",id);
      else show("dash","");
    }
  };
  entries.forEach(button=>button.onclick=()=>{
    if(accessMode!=="admin" || !supabaseAdminEmail)return;
    document.querySelector("#v8-drawer[open]")?.close();
    api.enter();
  });

  function label(g){
    const peers=games().filter(x=>x.date===g.date).reverse();
    return gameMatchupLabel(g)+" · "+details(g)+(peers.length>1?" · Game "+(peers.findIndex(x=>x.id===g.id)+1):"");
  }
  const gc={year:"",search:"",detail:false,top:0,results:false};
  const groupNames=["In Progress","Upcoming","Needs Review","Completed","Postponed","Canceled","Unconfirmed"];
  function gameGroup(g,today){
    if(gameIsFinal(g))return hasFinalScore(g)?"Completed":"Needs Review";
    if(/^cancell?ed$/i.test(g.status)||g.cancelledAt||g.canceledAt)return "Canceled";
    if(gameIsPostponed(g))return "Postponed";
    if(g.status==="active")return "In Progress";
    if(!["scheduled","rescheduled"].includes(g.status))return "Unconfirmed";
    return g.date&&g.date<today?"Needs Review":"Upcoming";
  }
  const gameYear=g=>/^\d{4}-/.test(g.date)?g.date.slice(0,4):"Undated";
  function gameIndex(rows,year,search,today){
    const unique=new Map();
    for(const game of rows)if(game.id&&!unique.has(game.id))unique.set(game.id,game);
    const pool=[...unique.values()].filter(g=>year==="All"||gameYear(g)===year);
    pool.sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999")||
      (gameStartMinutes(a)??1440)-(gameStartMinutes(b)??1440)||String(a.id).localeCompare(String(b.id)));
    const dates=new Map();
    for(const g of pool)if(g.date)dates.set(g.date,[...(dates.get(g.date)||[]),g.id]);
    const groups=new Map(groupNames.map(k=>[k,[]]));
    const terms=search.toLowerCase().trim().split(/\s+/);
    for(const g of pool){
      const peers=dates.get(g.date);
      const number=peers?.length>1?"Game "+(peers.indexOf(g.id)+1):"";
      const date=formatGameDateWithYear(g.date),field=scheduleVenue(g);
      const time=gameStartMinutes(g)==null?"Time TBD":formatGameTimeDisplay(g.time);
      const title=gameMatchupLabel(g);
      const text=[g.opponent,title,date,g.date,time,field,gameLocationAddress(g),number].join(" ").toLowerCase();
      if(!terms.every(word=>text.includes(word)))continue;
      const group=gameGroup(g,today);
      const label=gameIsFinal(g)?"Final":group==="Needs Review"?"Result pending":group;
      groups.get(group).push({g,title,date,time,field,number,group,label});
    }
    for(const key of ["Completed","Needs Review","Postponed"])groups.get(key).sort((a,b)=>(b.g.date||"").localeCompare(a.g.date||""));
    return groups;
  }
  function recordedScore(g){
    return g.status==="active"&&!gameIsFinal(g)&&[g.score?.lions,g.score?.opponent].every(n=>Number.isInteger(n)&&n>=0)&&
      Boolean(g.events?.length||g.score.lions||g.score.opponent);
  }
  function gameRow({g,title,date,time,field,number,label}){
    const rival=window.MatchupImages.displayBrand(g.opponent||"Opponent","opponent");
    const score=hasFinalScore(g)||recordedScore(g);
    const order=lionsSide(g)==="away"?["lions","opponent"]:["opponent","lions"];
    return `<button class="gameRow ${id===g.id?"selected":""}" aria-pressed="${id===g.id}" data-do="select" data-id="${e(g.id)}" type="button">
      ${window.MatchupImages.logoMarkup(rival,"right")}<span>${e(title)}
      <small>${e([date,time,number].filter(Boolean).join(" · "))}</small><small>${e(field)}</small></span>
      <span>${e(label)}${score?`<small>${hasFinalScore(g)?gameResultKey(g):"Recorded"} ${order.map(k=>`<b data-tone="${resultTone(g,k)}">${e(g.score[k])}</b>`).join(" – ")}</small>`:gameIsFinal(g)?"<small>Score TBD</small>":""}</span></button>`;
  }
  function gameEvidence(g){
    const events=g.events||[],pitch=Object.values(g.pitchingStatEdits||{});
    const rows=[
      ["Final score",hasFinalScore(g)],
      ["Box score edits",Object.keys(rawBoxScoreLineEditMap(g)).length],
      ["Batting stats",Object.keys(g.hittingStatEdits||{}).length||events.some(x=>x.scope!=="defense"&&x.playerId)],
      ["Pitching stats",pitch.length||events.some(x=>x.pitcherId)],
      ["Spray chart",sprayEventsForGame({...g}).length],
      ["Pitcher decisions",pitch.some(x=>x.stats?.decision||x.decision)]
    ];
    return `<section class="gcEvidence"><h3>Shared game completion</h3><p>Recorded data may be partial.</p><dl>${rows.map(([label,found])=>`<div><dt>${label}</dt><dd>${found?"Recorded":"—"}</dd></div>`).join("")}</dl></section>`;
  }
  function gamePanel(item){
    if(!item)return "<p>Select a game to see details.</p>";
    const {g,title,date,time,field,number,group,label}=item;
    const final=gameIsFinal(g),active=group==="In Progress",scheduled=["scheduled","rescheduled"].includes(g.status)&&["Upcoming","Needs Review"].includes(group);
    const statusLine=hasFinalScore(g)?"Final · "+gameDayResult(g).label:final?"Final · Score unavailable":recordedScore(g)?"In progress · Recorded score":label;
    const competition=g.gameType==="regular"||gameIsPostseason(g)?gameTypeLabel(g):"Unknown";
    const draftable=manual?.eligible(g);
    const entry=manual?'<button data-do="manual" data-manual data-id="'+e(g.id)+'" class="gold" '+(draftable?"":"hidden")+'>'+(g.manualRecord?"Edit Game Record":final?"Enter Manual Overrides":"Score Game")+'</button>':"";
    const play=btn("start","Play-by-Play Scorebook",g.id);
    const tools=entry+(final?(g.manualRecord?"":actions(g))+btn("gcBook","Play-by-Play Scorebook",g.id):
      active?(draftable?btn("start","Continue Play-by-Play",g.id):btn("start","Continue Scoring",g.id,true))+(draftable?"":btn("quick","Quick Score",g.id)):
      scheduled?(draftable?"":manual?btn("quick","Quick Score",g.id):btn("quick","Score Game",g.id,true))+play:group==="Postponed"?btn("start","Continue postponed",g.id):"");
    return `<div class="gcPanel">
      ${renderHeadToHead(g,{variant:"featured",statusLabel:statusLine,recorded:recordedScore(g)})}
      <p class="gcMeta">${e([date,time,field,number].filter(Boolean).join(" · "))}</p>
      <div class="gcButtons">${tools}${btn("games","Manage Schedule",g.id,!tools||["Canceled","Unconfirmed","Postponed"].includes(group))}</div>
      ${draftable?"<p>Manual stats take precedence. A queued final is local until verified.</p>":manual&&(active||scheduled)?"<p>Existing scoring evidence is protected. Manual entry unavailable. Continue with the existing game tools.</p>":scheduled?"<p>Score Game opens Quick Score for final result entry.</p>":active?"<p>Continue Scoring resumes the Play-by-Play Scorebook.</p>":""}
      <div class="quick"></div>
      <div class="gcInfo"><section><h3>Game details</h3><dl>
        <div><dt>Status</dt><dd>${e(label)}</dd></div>
        <div><dt>Competition</dt><dd>${e(competition)}</dd></div>
        <div><dt>Lions</dt><dd>${lionsSide(g)==="away"?"Away":"Home"}</dd></div>
        <div><dt>Inning</dt><dd>${active&&g.events?.length&&Number.isInteger(g.current?.inning)&&["top","bottom"].includes(g.current.half)?e(halfInningLabel(g)):"Not verified"}</dd></div></dl></section>
        <section class="gcSave"><h3>Save &amp; Sync</h3>${e(localText(g))}<br>${e(commandStatus(g))}<br>${btn("sync","View sync details")}</section></div>
      ${gameEvidence(g)}</div>`;
  }
  function center(){
    const years=[...new Set([String(publicSeasonYear()),...games().map(gameYear)])].sort().reverse();
    if(!gc.year)gc.year=String(publicSeasonYear());
    return `<div class="gc">
      <div class="ccHero"><h1>Game Center</h1><select aria-label="Game season" id="gcYear">${["All",...years].map(y=>opt(y,y==="All"?"All seasons":y,gc.year)).join("")}</select></div>
      ${milestones.canPractice()?btn("practiceMilestones","QA · Milestones test game"):""}
      ${gc.results?"<p>Select a game to enter a result or continue scoring.</p>":""}
      <div class="gcTools"><input id="gcSearch" type="search" aria-label="Search opponent, date or venue" placeholder="Search opponent, date or venue" value="${e(gc.search)}"><div class="gcFilters"></div><select id="gcStatus" aria-label="Filter by game status"></select></div>
      <div class="gcSplit"><div class="gcRows"></div><div class="gcDetail"><button type="button" data-do="gcBack">‹ Back to Games</button><article></article></div></div></div>`;
  }
  function paintCenter(){
    const groups=gameIndex(state.games,gc.year,gc.search,todayValue());
    const all=[...groups.values()].flat();
    const list=filter?groups.get(filter):all;
    const item=list.find(row=>row.g.id===id)||list[0];
    id=item?.g.id||"";
    const closed=new Set([...root.querySelectorAll(".gcRows details:not([open])")].map(d=>d.dataset.group));
    const filters=[["",all],...[...groups].slice(0,5)];
    q("#gcStatus").innerHTML=filters.map(([k,rows])=>opt(k,(k||"All Games")+" · "+rows.length,filter)).join("");
    q(".gcFilters").innerHTML=filters.map(([k,rows])=>btn("filter",(k||"All Games")+" · "+rows.length,k,filter===k)).join("");
    q(".gcFilters .gold").setAttribute("aria-pressed","true");
    q(".gcRows").innerHTML=[...groups].filter(([k,rows])=>rows.length&&(!filter||filter===k)).map(([k,rows])=>
      `<details data-group="${k}" ${closed.has(k)&&!filter?"":"open"}><summary>${k} · ${rows.length}</summary>${rows.map(gameRow).join("")}</details>`).join("")||"<p>No games match this selection.</p>";
    q(".gcRows").querySelectorAll("details").forEach(group=>{
      const summary=group.querySelector("summary");
      const expanded=()=>summary.setAttribute("aria-expanded",String(group.open));
      expanded();group.ontoggle=expanded;
    });
    q(".gcDetail article").innerHTML=gamePanel(item);
    if(item)manual?.badge(q("[data-manual]"),id);
    if(item)q(".gcPanel").dataset.side=lionsSide(item.g);
    q(".gc").classList.toggle("gcOpen",Boolean(gc.detail&&item));
    q(".workspace header > span").textContent=(gc.year==="All"?"All seasons":gc.year)+" · Admin";
    dirty=false;
  }
  function quick(g){
    if(!g||gameIsFinal(g)||gameIsPostponed(g))return;
    const snapshot=JSON.stringify(g);
    q(".quick").innerHTML=`<form><h3>Quick Score</h3>${["lions","opponent"].map(k=>`<label>${k==="lions"?"Lions":e(g.opponent)} <input name="${k}" type="number" min="0" max="99" step="1" required value="${e(g.score?.[k]??0)}"></label>`).join("")}<p>This completes the game.</p><button class="gold">Save Final Score</button>${btn("select","Cancel",g.id)}</form>`;
    const f=q(".quick form");
    f.elements.lions.focus();
    f.oninput=()=>dirty=true;
    f.onsubmit=async event=>{
      event.preventDefault();
      if(!f.reportValidity()||!confirm("Complete "+label(g)+" with these scores?"))return;
      const save=f.querySelector("button");
      save.disabled=true;
      try{
        const saved=await saveQuickScoreResult(event,{id:g.id,lions:f.elements.lions,opponent:f.elements.opponent,
          current:x=>f.isConnected&&id===g.id&&JSON.stringify(x)===snapshot});
        if(saved)show("review",saved,"Box Score");
        else if(f.isConnected)alert("Game unavailable or changed. Reload before scoring.");
      }finally{save.disabled=false}
    };
  }
  const tabs=["Box Score","Batting","Pitching","Spray Chart","Scorebook"];
  const known=v=>v!=null&&String(v).trim()!=="";
  const opt=(key,title,value)=>`<option value="${e(key)}" ${value===key?"selected":""}>${e(title)}</option>`;
  function review(){
    const finals=games().filter(gameIsFinal);
    if(!id)id=finals[0]?.id||"";
    const g=finals.find(x=>x.id===id);
    const picker=`<label>Select game <select id="clubGame"><option value="">Choose final</option>${finals.map(x=>opt(x.id,label(x),id)).join("")}</select></label>`;
    if(!g)return picker+"<p>No selected final available.</p>";
    if(g.manualRecord&&manual?.eligible(g))return picker+btn("openRecord","Edit Game Record",g.id,true);
    if(g.manualRecord)return picker+"<p>Use Game Center → Edit Game Record to correct manual scoring.</p>"+btn("center","Game Center");
    const copy=deepClone(g);
    draft={snapshot:JSON.stringify(g),game:copy};
    const body=tab===tabs[0]?box(copy):grid(copy);
    return picker+(manual?.eligible(g)?btn("openRecord","Enter manual stats",g.id,true):"")+match(g,"banner")+`<div class="club-tabs">${tabs.map(t=>btn("tab",t,t,t===tab)).join("")}</div>
      <article>${tab==="Box Score"?`<div class="boxLayout"><div>${body}</div><section><h3>Game details</h3>
      <p>Date · ${e(formatGameDateWithYear(g.date))}</p><p>Location · ${e(gameLocationLabel(g)||"Unavailable")}</p>
      <p>Game type · ${gameIsPostseason(g)?"Postseason":"Regular season"}</p><p>Status · Final</p>
      <p>Schedule changes are managed in Schedule.</p></section></div>`:body}<footer>${btn("save","Save "+tab,"",true)}${btn("cancel","Cancel")} ${btn("legacy","Individual editors")}<p role="status">${e(localText(g))} · ${e(syncText(g))}</p></footer></article>`;
  }
  function box(g,detachedLine){
    if(detachedLine){
      const view=scoreLineProjection(g,detachedLine);
      const head=["Team",...view.innings,"R","H","E"].map(v=>"<th>"+v+"</th>").join("");
      const body=view.rows.map(r=>"<tr>"+[r.name,...r.cells,r.runs,r.hits,r.errors].map(v=>"<td>"+e(String(v))+"</td>").join("")+"</tr>").join("");
      return '<div class="scroll"><table><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
    }
    const keys=Object.values(rawBoxScoreLineEditMap(g)).flatMap(x=>Object.keys(x?.runsByInning||{}).map(Number)).filter(n=>Number.isInteger(n)&&n>0);
    draft.floor=Math.max(1,...g.events.map(x=>Number(x.inning)||1));
    draft.count=Math.max(draft.floor,...keys,Number(g.inning)>1?Number(g.inning):draft.floor>1?draft.floor:7);
    draft.lines=boxScoreTeams(g).map(t=>{
      const edit=boxScoreLineEditForTeam(g,t.key)||{}, raw=boxScoreBattingEvents(g,t).filter(x=>!x.manualStatEdit);
      const line=boxScoreLineForTeam(g,t,boxScoreInnings(g));
      const values={...edit.runsByInning};
      for(const x of raw){
        const n=x.inning;
        if(n&&!known(values[n])&&raw.filter(y=>y.inning===n).every(y=>known(y.runs)))values[n]=line.runsByInning[n];
      }
      values.hits=edit.hits??(raw.length?line.hits:"");
      values.errors=edit.errors??(line.errors||"");
      return {...t,edit,values,changed:new Set()};
    });
    return `<h3>Line score</h3>${btn("add","+ Add Inning")}${btn("remove","Remove Last")}<div class="scroll" id="lines">${lineTable()}</div>
      <p>Blank innings are unknown or unplayed. R shows a subtotal when incomplete. The final stays unchanged. Resolve complete discrepancies before saving.</p>`;
  }
  function sum(row){
    const nums=Object.keys(row.values).filter(k=>Number(k)>0&&known(row.values[k]));
    return {count:nums.length,total:nums.reduce((s,k)=>s+Number(row.values[k]),0)};
  }
  function runs(row){
    const {count,total}=sum(row);
    return count?total+(count<draft.count?"*":""):row.score;
  }
  function lineTable(){
    const cols=Array.from({length:draft.count},(_,i)=>i+1).concat(["R","hits","errors"]);
    return `<table><thead><tr><th>Team</th>${cols.map(k=>`<th>${k==="hits"?"H":k==="errors"?"E":k}</th>`).join("")}</tr></thead><tbody>${draft.lines.map((r,i)=>`<tr><th>${e(r.name)}</th>${cols.map(k=>k==="R"?`<td data-total="${i}">${runs(r)}</td>`:`<td><input aria-label="${e(r.name)} ${k}" data-team="${i}" data-col="${k}" type="number" min="0" max="${Number(k)?99:999}" value="${e(r.values[k])}"></td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  function saveLines(g){
    for(const r of draft.lines){
      if(!r.changed.size)continue;
      const line={...r.edit,runsByInning:{...r.edit.runsByInning},updatedAt:new Date().toISOString()};
      let changedRuns=false;
      for(const k of r.changed){
        const target=Number(k)?line.runsByInning:line;
        if(Number(k))changedRuns=true;
        if(known(r.values[k]))target[k]=Number(r.values[k]);else delete target[k];
      }
      const {count,total}=sum(r);
      if(changedRuns&&count){
        if(total>999)return alert("Total exceeds the supported range.");
        if(count===draft.count&&total!==r.score){
          alert(r.name+" · Complete innings disagree with the final. Review the line or correct the result separately.");
          return false;
        }
        if(r.edit.runs==null)line.runs=r.score;
      }
      boxScoreLineEditMap(g)[r.key]=line;
    }
    syncScoreBySide(g);
    return true;
  }
  function grid(g){
    const pitch=tab==="Pitching", spray=tab==="Spray Chart";
    draft.pitch=pitch;
    draft.fields=pitch?bulkPitchingStatFields:[{key:"position",label:"POS"},...bulkHittingStatFields];
    draft.rows=rosterStatPlayerRows().sort(comparePlayersForBulkStats).map(p=>{
      const pid=p.id, old=pitch?equivalentPitchingStatEdit(g,pid):equivalentHittingStatEdit(g,pid);
      const recorded=!!old||(pitch?playerHasPitchingGameLine(g,pid):playerHasHittingGameLine(g,pid)||g.events.some(x=>x.runnerAdvancements?.some(a=>playerIdMatches(playerIdAliasSet(pid),a.runnerId))));
      if(!recorded&&p.active===false)return null;
      const line=recorded?(pitch?pitchingStatEditDraft:hittingStatEditDraft)(pid,g,g.date?.slice(0,4)):{stats:{}};
      const raw={};
      for(const {key} of draft.fields){
        const v=key==="position"?line.position:key==="ip"&&line.stats.outs?formatInnings(line.stats.outs):line.stats[key];
        const stored=old?.stats||old;
        const storedValue=key==="ip"?(stored?.outs??stored?.ip):stored?.[key];
        raw[key]=v?String(v):known(storedValue)&&Number(storedValue)===0?(key==="ip"?"0.0":"0"):"";
      }
      const sprays=pitch?[]:deepClone(old?old.sprays||[]:gameSpraysForEditDraft(pid,g));
      // Keep historical unknown results distinct from the legacy default GO.
      if(!pitch&&!old)for(const point of sprays){
        const event=g.events.find(x=>x.id===point.id);
        if(event&&!statEditSprayResultSet.has(event.result))point.result="";
      }
      return {p,raw,recorded,old,sprays,initial:JSON.stringify(raw),visible:!pitch||recorded};
    }).filter(Boolean);
    if(!draft.rows.length)return "<p>No eligible players</p>";
    if(spray)return `<label>Player <select id="chartPlayer">${draft.rows.map((r,i)=>opt(i,r.p.name,0)).join("")}</select></label><div id="single">${chart(0)}</div>`;
    const controls=pitch?`<label>Add Pitcher <select id="pitchAdd"><option value="">Select player</option>${draft.rows.map((r,i)=>r.visible?"":opt(i,r.p.name)).join("")}</select></label>`:
      `<select aria-label="Roster filter" id="rosterMode"><option>All Roster Players</option><option>Recorded Players</option></select>`;
    return controls+`<input type="search" id="rowSearch" aria-label="Search players" placeholder="Search players">
    <p>Totals include hidden players. Blank means missing. Stored zeros are shown, including legacy defaults. Saving replaces edited player lines.</p>
    <div id="rates">${rates()}</div><div class="scroll"><table><thead><tr><th>Player</th>${draft.fields.map(f=>`<th>${f.label}</th>`).join("")}</tr></thead>
    <tbody>${draft.rows.map(({p,visible,raw},i)=>`<tr data-row="${i}" ${visible?"":"hidden"}><th>${e(p.number)} ${e(p.name)} ${pitch?"":btn("chart","Chart",i)}</th>
      ${draft.fields.map(({key,label})=>{
        const attr=`aria-label="${e(p.name)} ${label}" data-key="${key}"`;
        const options=key==="position"?["",...gameStatPositions]:key==="decision"?["","win","loss","noDecision"]:null;
        return `<td>${options?`<select ${attr}>${options.map(v=>opt(v,v||"—",raw[key])).join("")}</select>`:
          `<input ${attr} type="text" inputmode="${key==="ip"?"decimal":"numeric"}" pattern="${key==="ip"?"[0-9]{1,2}([.][012])?":"[0-9]{1,2}"}" value="${e(raw[key])}">`}</td>`;
      }).join("")}</tr>`).join("")}</tbody><tfoot>${totals()}</tfoot></table></div><dialog id="chartDialog"></dialog>`;
  }
  function rates(){
    const a=emptyStats();
    let outs=0,er=0;
    for(const {raw,visible} of draft.rows){
      if(!visible)continue;
      if(draft.pitch){
        const s=normalizeManualPitchingStats(raw);
        outs+=s.outs;er+=s.earnedRuns;a.h+=s.h;a.bb+=s.bb;
      }else{
        const s=normalizeManualHittingStats(raw);
        for(const k of ["h","ab","bb","hbp","sac"])a[k]+=s[k];
        a.tb+=s.singles+2*s.doubles+3*s.triples+4*s.hr;
      }
    }
    if(draft.pitch)return outs?`ERA ${formatEra(er*ERA_GAME_INNINGS/(outs/3))} · WHIP ${divide(a.h+a.bb,outs/3).toFixed(2)}`:"ERA — · WHIP —";
    finishStats(a);
    return ["avg","obp","slg","ops"].map(k=>k.toUpperCase()+" "+(a.ab+a.bb+a.hbp+a.sac?a[k].toFixed(3):"—")).join(" · ");
  }
  function totals(){
    const visible=draft.rows.filter(r=>r.visible);
    const all=visible.map(r=>draft.pitch?normalizeManualPitchingStats(r.raw):normalizeManualHittingStats(r.raw));
    return "<tr><th>Team totals</th>"+draft.fields.map(({key})=>{
      const n=all.reduce((acc,s)=>acc+Number(s[key==="ip"?"outs":key]||0),0);
      return `<td>${!n&&!visible.some(r=>known(r.raw[key]))?"—":key==="ip"?formatInnings(n):["decision","position"].includes(key)?"—":n}</td>`;
    }).join("")+"</tr>";
  }
  function filterRows(){
    draft.rows.forEach((r,i)=>{
      q(`[data-row="${i}"]`).hidden=!r.visible||(!r.recorded&&q("#rosterMode")?.selectedIndex===1)||!String(r.p.name+" "+r.p.number).toLowerCase().includes(q("#rowSearch").value.toLowerCase());
    });
  }
  function saveRows(g){
    const pitch=draft.pitch;
    let changed=false;
    for(const r of draft.rows||[]){
      const pid=r.p.id;
      if(!r.chartChanged&&r.initial===JSON.stringify(r.raw))continue;
      const stats=pitch?normalizeManualPitchingStats(r.raw):normalizeManualHittingStats(r.raw);
      const has=pitch?manualPitchingStatLineHasValues(stats):manualHittingStatLineHasValues(stats)||r.raw.position||r.sprays.length;
      if(!pitch&&!r.old&&r.recorded&&r.chartChanged&&r.initial===JSON.stringify(r.raw)){
        return alert("This player has scored events. Save a reviewed manual batting line before replacing the recorded chart.");
      }
      if(!has&&Object.values(r.raw).some(known))return alert("A zero-only row for "+r.p.name+" cannot establish participation. Clear it or enter a supported line.");
      if(!has&&!r.old)continue;
      if(!has&&!confirm("Clear saved override for "+r.p.name+"?"))return false;
      if(has&&!r.old&&r.recorded&&!confirm("Replace recorded statistics for "+r.p.name+" with this manual line? Original events remain stored."))return false;
      if(!pitch&&r.sprays.some(s=>!statEditSprayResultSet.has(s.result)))return alert("Unspecified historical contact cannot safely be converted. Keep this line unchanged.");
      // A chart-only change must not normalize or replace a saved hitting line.
      if(!pitch&&r.old&&r.initial===JSON.stringify(r.raw)&&has){
        equivalentHittingStatEdit(g,pid).sprays=r.sprays;
        equivalentHittingStatEdit(g,pid).updatedAt=new Date().toISOString();
        changed=true;
        continue;
      }
      // Existing consumers normalize sparse inputs. Keep a zero only if supplied.
      for(const k of Object.keys(stats)){
        const source=k==="outs"?"ip":k;
        if(stats[k]===0&&!known(r.raw[source]))delete stats[k];
      }
      // Legacy writers cannot represent every factual exception. Fail before writing.
      for(const {key,label} of draft.fields){
        if(key==="position"||key==="decision")continue;
        const value=key==="ip"?stats.outs:stats[key];
        const entered=key==="ip"?parsePitchingOuts(r.raw.ip):Number(r.raw[key]);
        if(known(r.raw[key])?value!==entered:!!value)
          return alert(r.p.name+" · This legacy editor would change or infer "+label+". Review the row. Nothing saved.");
      }
      const entry={gameId:g.id,playerId:pid,stats,updatedAt:new Date().toISOString()};
      if(pitch){
        removeEquivalentPitchingStatEdits(g,pid);
        if(has)pitchingStatEditMap(g)[pid]=entry;
      }else{
        removeEquivalentHittingStatEdits(g,pid);
        if(has)hittingStatEditMap(g)[pid]={...entry,position:normalizeGameStatPosition(r.raw.position),sprays:r.sprays};
      }
      changed=true;
    }
    if(!changed)return alert("No statistical changes. A zero-only row cannot establish participation.");
    return true;
  }
  const results={"1B":"Single","2B":"Double","3B":"Triple",HR:"Home Run",GO:"Ground Out",FO:"Flyout",LO:"Lineout",SAC:"Sacrifice"};
  function chart(i){
    const r=draft.rows[i], s=normalizeManualHittingStats(r.raw);
    draft.plot={i,points:deepClone(r.sprays),current:-1};
    return `<h3>${e(r.p.name)} · ${s.h} H / ${s.ab} AB</h3><label>Contact <select id="contact">${Object.entries(results).map(([v,n])=>opt(v,n,"1B")).join("")}</select></label>
    <p>● Hit · × Out · <span class="sac">× Sacrifice</span> · Select a point to correct it. Stats are entered separately.</p>
    <div class="columns"><div id="diamond" tabindex="0" role="button" aria-label="Place contact on field. Enter places at 50,45">${markers()}</div>
    <div><div id="points">${pointList()}</div>${btn("erase","Remove selected")}</div></div>
    ${tab==="Batting"?btn("apply","Apply Chart","",true)+btn("dismiss","Cancel"):""}`;
  }
  function markers(){
    return draft.plot.points.map((s,i)=>`<span data-point="${i}" class="${s.result==="SAC"?"sac":statEditSprayHitResults.has(s.result)?"hit":"out"} ${draft.plot.current===i?"picked":""}" title="${results[s.result]||"Out (unspecified)"}" style="left:${Number(s.x)}%;top:${Number(s.y)}%">${statEditSprayHitResults.has(s.result)?"●":"×"}</span>`).join("");
  }
  function pointList(){
    return draft.plot.points.map((s,i)=>btn("point",(i+1)+" · "+(results[s.result]||"Out (unspecified)")+" · "+(s.zone||""),i,draft.plot.current===i)).join("")||"<p>No recorded contact</p>";
  }
  function updatePlot(change=false){
    q("#diamond").innerHTML=markers();
    q("#points").innerHTML=pointList();
    if(change){
      draft.plot.changed=true;
      if(tab==="Spray Chart")applyPlot();
    }
  }
  function applyPlot(){
    const {i,points,changed}=draft.plot;
    points.forEach((s,j)=>s.order=j+1);
    if(!changed)return;
    const r=draft.rows[i];
    r.sprays=deepClone(points);
    r.chartChanged=dirty=true;
  }
  function place(x,y){
    x=Math.max(4,Math.min(96,Math.round(x)));
    y=Math.max(4,Math.min(96,Math.round(y)));
    const result=q("#contact").value, a=draft.plot.points;
    draft.plot.current=a.length;
    a.push({id:createId("spray"),result,type:statEditSprayTypeForResult(result),x,y,zone:sprayZone(x,y),order:a.length+1});
    updatePlot(true);
  }
  function save(){
    const target=selected();
    if(!dirty)return;
    const invalid=q("input:invalid");
    if(invalid){invalid.closest("tr")?.removeAttribute("hidden");invalid.reportValidity();return}
    if(!target||!gameIsFinal(target)||!isAdminMode()||JSON.stringify(target)!==draft.snapshot)return alert("Game changed. Reload before saving.");
    const copy=deepClone(target);
    if(!(draft.lines?saveLines(copy):saveRows(copy)))return;
    const reason=draft.lines?"box-score-edit":draft.pitch?"bulk-pitching-stat-edit":"bulk-game-stat-edit";
    if(draft.lines){
      target.boxScoreLineEdits=copy.boxScoreLineEdits;
      target.score=copy.score;
      syncScoreBySide(target);
    }else if(draft.pitch)target.pitchingStatEdits=copy.pitchingStatEdits;
    else target.hittingStatEdits=copy.hittingStatEdits;
    markSharedGamesDirty(target.id);
    markGameSyncPending(target);
    queueCompletedGameSync(target.id,{reason});
    saveStateWithOptions({liveSyncReason:reason});
    render();
    requestCompletedGameSyncRetry(reason);
    show();
    q('[role=status]').prepend("Local save requested. ");
  }
  root.oninput=({target:t})=>{
    if(t.id==="gcSearch"&&isAdminMode()){
      if(!discard()){t.value=gc.search;return}
      gc.search=t.value;gc.detail=false;paintCenter();return;
    }
    if(t.id==="rowSearch")return filterRows();
    const {team,col,key}=t.dataset;
    if(col){
      dirty=true;
      const r=draft.lines[team];
      r.changed.add(col); r.values[col]=t.value;
      q(`[data-total="${team}"]`).textContent=runs(r);
    }
    if(key){
      dirty=true;
      draft.rows[t.closest("tr").dataset.row].raw[key]=t.value;
      q("tfoot").innerHTML=totals();q("#rates").textContent=rates();
    }
  };
  root.onchange=({target:t})=>{
    if(t.id==="gcStatus"&&isAdminMode()){
      if(!discard()){t.value=filter;return}
      filter=t.value;gc.detail=false;paintCenter();return;
    }
    if(t.id==="gcYear"&&isAdminMode()){
      if(!discard()){t.value=gc.year;return}
      gc.year=t.value;gc.detail=false;id="";paintCenter();return;
    }
    if(t.id==="clubGame"){if(discard())show("review",t.value);else t.value=id}
    if(t.id==="rosterMode")filterRows();
    if(t.id==="pitchAdd"&&t.value){
      draft.rows[t.value].visible=true;
      t.selectedOptions[0].remove();
      t.value="";q("#rowSearch").value="";filterRows();
    }
    if(t.id==="chartPlayer"){
      if(!discard()){t.value=draft.plot.i;return}
      const i=t.value;
      show();q("#chartPlayer").value=i;q("#single").innerHTML=chart(i);
    }
  };
  root.onkeydown=ev=>{
    if(ev.target.id==="diamond"&&["Enter"," "].includes(ev.key)){ev.preventDefault();place(50,45)}
    if(ev.key==="Enter"&&ev.target.matches("td input")){
      ev.preventDefault();
      const fields=[...root.querySelectorAll("tbody input,tbody select")].filter(n=>n.offsetWidth);
      fields[fields.indexOf(ev.target)+(ev.shiftKey?-1:1)]?.focus();
    }
  };
  root.addEventListener("click",ev=>{
    const t=ev.target;
    if(t.dataset.point){draft.plot.current=Number(t.dataset.point);updatePlot()}
    if(t.id==="diamond"){
      const a=t.getBoundingClientRect();
      place((ev.clientX-a.left)/a.width*100,(ev.clientY-a.top)/a.height*100);
    }
  });
  function reviewAction(k,key){
    switch(k){
      case "tab":
        if(!discard())break;
        if(key==="Scorebook"){if(selected()&&gameIsFinal(selected())){leave();openGameScorebook(id)}}
        else show(page,id,key);
        break;
      case "legacy":if(discard()){leave();openGameStats(id)}break;
      case "cancel":if(discard())show();break;
      case "save":save();break;
      case "add":
      case "remove":{
        const n=draft.count;
        if(k==="add"){if(n>=99)break;draft.count++}
        else{
          if(n<=draft.floor){alert("Recorded innings cannot be removed.");break}
          if(draft.lines.some(r=>known(r.values[n]))&&!confirm("Remove inning "+n+" and its entered values?"))break;
          for(const r of draft.lines){if(known(r.values[n])){delete r.values[n];r.changed.add(String(n));dirty=true}}
          draft.count--;
        }
        q("#lines").innerHTML=lineTable();break;
      }
      case "chart":q("#chartDialog").innerHTML=chart(key);q("#chartDialog").showModal();break;
      case "apply":applyPlot();q("#chartDialog").close();break;
      case "dismiss":q("#chartDialog").close();break;
      case "point":draft.plot.current=Number(key);updatePlot();break;
      case "erase":
        if(draft.plot.current>=0){draft.plot.points.splice(draft.plot.current,1);draft.plot.current=-1;updatePlot(true)}
        break;
      default:return false;
    }
    return true;
  }

  function handleAction(k,key,b){
    if(page!=="center")return false;
    if(k==="gcBack"){
      if(discard()){
        gc.detail=false;
        paintCenter();
        q(".gameRow.selected")?.focus({preventScroll:true});
        root.scrollTop=gc.top;
      }
      return true;
    }
    if(k==="gcBook"){
      if(discard()&&key===id&&selected()&&gameIsFinal(selected())){leave();openGameScorebook(key)}
      return true;
    }
    if(k==="filter"||k==="select"){
      if(!discard())return true;
      const mobile=matchMedia("(max-width:729px)").matches;
      if(k==="filter"){filter=key;gc.detail=false}
      else{
        if(!gc.detail||!mobile)gc.top=root.scrollTop;
        id=key;gc.detail=true;
      }
      paintCenter();
      if(k==="filter")q(".gcFilters .gold")?.focus();
      else if(mobile){root.scrollTop=0;q('[data-do="gcBack"]').focus()}
      else {
        q(".gameRow.selected")?.focus({preventScroll:true});
        if(q(".gcDetail").getBoundingClientRect().top<0)q(".gcDetail").scrollIntoView({block:"start"});
      }
      return true;
    }
    if(k==="quick"){
      const game=selected();
      if(!q(".quick form")&&game&&key===game.id&&["active","scheduled","rescheduled"].includes(game.status)&&
        ["Upcoming","In Progress","Needs Review"].includes(gameGroup(game,todayValue())))quick(game);
      return true;
    }
    return false
  }
  return api;
})();

function aaFeed(games,m,d){
 const oak=d.teams.indexOf('Oakmont Lions')+1
 if(!oak||![m.seedA,m.seedB].includes(oak))return []
 const other=oak===m.seedA?m.seedB:m.seedA
 return games.flatMap(g=>{
  const rev=g.revision??Date.parse(g.updatedAt)
  if(!g.id||games.filter(x=>x.id===g.id).length!==1||g.gameType!=='postseason'||!/^2027-/.test(g.date)||g.opponent!==d.teams[other-1]||!['home','away'].includes(g.lionsSide)||!Number.isSafeInteger(rev)||rev<=0||(g.division!=null&&g.division!=='AA')||!['completed','final','live','in_progress','active','postponed','scheduled'].includes(g.status))return []
  const home=g.lionsSide==='home'
  return [{id:g.id,rev,actualDivision:g.division??null,year:2027,division:'AA',phase:g.gameType,date:g.date,home:home?oak:other,away:home?other:oak,h:g.score?.[home?'lions':'opponent'],v:g.score?.[home?'opponent':'lions'],status:({completed:'final',active:'live',in_progress:'live'})[g.status]||g.status}]
 })
}
function aaOpen(root,allowed,read,discard){
 if(!allowed()||!discard())return
 const dlg=document.createElement('dialog'),f=document.createElement('iframe'),b=document.createElement('button')
 dlg.style.cssText='width:98vw;height:96dvh;max-width:98vw;max-height:96dvh;background:#080f1c;padding:6px;border:0;margin:auto'
 f.title='Playoff bracket';f.style.cssText='display:block;width:100%;height:calc(100% - 46px);border:0'
 f.aaAllowed=()=>allowed()&&dlg.open
 f.aaRequest=cmd=>{if(!f.aaAllowed())throw Error();return window.ScorebookSupabase.getClient().rpc('aa27_staff',{cmd})}
 f.aaFeed=(m,d)=>f.aaAllowed()?aaFeed(f.aaSource||[],m,d):[]
 b.textContent='← Clubhouse';b.style.cssText='height:42px;color:white;background:#112840;border:1px solid #e4ad52'
 function exit(){if(!allowed()||!f.contentWindow?.aaDirty?.()||confirm('Discard unsaved bracket changes?'))dlg.close()}
 b.onclick=exit;dlg.oncancel=e=>{e.preventDefault();exit()}
 f.src='/club434/aa27.html';dlg.append(b,f);document.body.append(dlg);dlg.showModal()
 const timer=setInterval(()=>{if(!allowed())dlg.close()},150)
 dlg.onclose=()=>{clearInterval(timer);dlg.remove()}
}
if(typeof module!=='undefined')module.exports=aaFeed