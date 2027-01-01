// Schedule authoring. Draft values stay outside the game library until commit.
function scheduleEntryIssues(rows, season, opponents, venues, existing, editing, identity) {
  const seen = new Set(existing.filter(g => g.id !== editing).map(identity));
  return rows.map(row => {
    const date = new Date(row.date + "T12:00:00Z");
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10) !== row.date ||
        row.date.slice(0,4) !== season) return "Choose a valid date in " + season + ".";
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return "Enter a valid start time.";
    if (!opponents.includes(row.opponent)) return "Choose an opponent.";
    if (!venues.includes(row.field)) return "Choose a field or Field TBD.";
    if (!["home","away"].includes(row.side) || !["regular","postseason"].includes(row.type)) return "Choose side and game type.";
    const key = identity(row);
    if (seen.has(key)) return "Possible duplicate. Check opponent, date and start time.";
    seen.add(key);
    return "";
  });
}

function createScheduleManager({root, setDirty, discard, navigate, legacy}) {
  const esc = value => escapeHtml(String(value ?? ""));
  const preview = location.origin === "http://127.0.0.1:4742" && window.ScorebookSupabase?.environment === "prod"
    ? window.fixtureFields : null;
  const store=scheduleDirectory();
  const directory = () => store.active();
  const types = {regular:"Regular Season", postseason:"Postseason"};
  const statuses = ["Scheduled","Final","Postponed","In progress","Canceled","Unconfirmed"];
  const status = g => gameIsFinal(g) ? "Final" : gameIsPostponed(g) ? "Postponed" :
    g.status === "active" ? "In progress" : ({canceled:"Canceled",unconfirmed:"Unconfirmed"})[scheduleState(g)] || "Scheduled";
  const identity = g => [g.date, gameStartMinutes(g), window.MatchupImages.teamBrand(g.opponent,"opponent",g.date).key ||
    window.MatchupImages.normalizeOpponentName(g.opponent)].join("|");
  const started = g => g && (g.postponedFromStatus==="active" || g.lineupSetupStarted || g.events?.length ||
    g.plateAppearances?.length || Object.keys(g.hittingStatEdits||{}).length || Object.keys(g.pitchingStatEdits||{}).length);
  const editable = g => g && ["Scheduled","Postponed"].includes(status(g));
  const pool = () => state.games.filter(g => g.id && g.date?.startsWith(year+"-")).sort(scheduleStartOrder);
  const empty = () => ({date:"", time:"", opponent:"", side:"home", field:"", type:phase || "regular"});
  const option = (v,title,current) => `<option value="${esc(v)}" ${current===v?"selected":""}>${esc(title)}</option>`;
  const options = (items,current) => Object.entries(items).map(([k,v])=>option(k,v,current)).join("");
  const button = (act,label,key="",gold=false) => `<button type="button" data-action="${act}" data-ref="${esc(key)}" class="${gold?"gold":""}">${esc(label)}</button>`;
  const at = selector => root.querySelector("#scheduleAdmin "+selector);
  const panel = () => root.querySelector("#scheduleAdmin");
  const byId = key => state.games.find(g=>g.id===key);
  let year, month, phase="", filter="", mode="", rows=[], original=null, notice="", busy=false, receipt=null;
  const scopedOptions = () => [...new Set([...(window.LeagueDirectory?.options(year)||knownOpponentOptions()),...(original?.opponent?[original.opponent]:[])])];
  const venues = () => [...new Set([...directory().map(f=>f.name),...(original?.location?[original.location]:[]),"__tbd"])];
  const summary = r => [formatGameDateWithYear(r.date),formatGameTimeDisplay(r.time),r.opponent,r.side==="home"?"Home":"Away",
    r.field==="__tbd"?"Field TBD":r.field,types[r.type]].join(" · ");
  function initialMonth(){
    const list=pool();
    return (list.find(g=>g.date>=todayValue()&&status(g)==="Scheduled")||list[0])?.date.slice(5,7)||"04";
  }
  function reset(){
    postponing=false;rows=[];original=null;receipt=null;mode="";notice="";setDirty(false);
  }
  function open(selectedId){
    reset();
    const selected=byId(selectedId);
    if(selected?.date){query="";listedMonth="";layout="list";year=selected.date.slice(0,4);month=selected.date.slice(5,7);phase=filter=""}
    year=normalizeScheduleSeasonFilter(year||String(currentLeagueSeason()));
    month=month||initialMonth();
    store.load().then(()=>{
      populateFieldLocationSelects();
      if(!panel() || busy || panel().querySelector("dialog[open]"))return;
      if(!mode)return refresh();
      panel().querySelectorAll("[data-cell=field]").forEach((el,i)=>el.innerHTML=fieldOptions(rows[i]));
    });
    return '<div id="scheduleAdmin">'+markup()+'</div>';
  }
  let layout="list", query="", listedMonth="", selected="", postponing=false;
  const observer=createMatchupObserver();
  const dateOf=d=>new Date(d+"T12:00:00");
  const monthLabel=m=>dateOf(year+"-"+m+"-01").toLocaleString("en-US",{month:"long"});
  const brand=g=>window.MatchupImages.displayBrand(g.opponent,"opponent");
  const gameTime=g=>formatGameTimeDisplay(g.time)||"TBD";
  const side=g=>lionsSide(g)==="home"?"Home":"Away";
  const locationText=g=>gameLocationLabel(g)||gameLocationAddress(g)||"Field TBD";
  const prettyDate=g=>dateOf(g.date).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
  const select=(key,label,values)=>`<select aria-label="${label}" data-scope="${key}">${values}</select>`;
  function controls(){
    const calendar=layout==="calendar";
    const months=scheduleCalendarMonthOptions(year).map(v=>v.slice(5));
    return `<div class="smFilters">
      ${calendar?`<div class="smMonth">${button("prev","‹")}<h3>${monthLabel(month)} ${year}</h3>${button("next","›")}</div>`:
        `<input type="search" aria-label="Search games" placeholder="Search games…" value="${esc(query)}" data-search>`}
      ${select(calendar?"month":"listed","Month",(calendar?"":option("","All Months",listedMonth))+months.map(m=>option(m,monthLabel(m),calendar?month:listedMonth)).join(""))}
      ${select("phase","Competition",options({"":"All Competitions",...types},phase))}
      ${select("filter","Status",option("","All Statuses",filter)+statuses.map(s=>option(s,s,filter)).join(""))}
      ${calendar&&todayValue().startsWith(year+"-")?button("today","Today"):""}
    </div>`;
  }
  function actions(g){
    const edit=editable(g),final=gameIsFinal(g);
    return `<div class="smActions">${edit?button("edit",gameIsPostponed(g)?"Reschedule":"Edit",g.id):button("view","View",g.id)}
      <button type="button" data-action="more" aria-label="More actions for ${esc(g.opponent)}" aria-expanded="false">•••</button>
      <div hidden>${edit&&!gameIsPostponed(g)?button("edit","Reschedule",g.id)+button("postpone","Mark postponed",g.id):""}
      ${edit?button("second","Add doubleheader game",g.id):""}
      ${final?button("view","Game Review",g.id):""}${button("center","Open in Game Center",g.id)}</div></div>`;
  }
  function gameRow(g,scope){
    const b=brand(g),s=status(g);
    const same=scope.filter(x=>x.date===g.date&&identity(x).split("|").pop()===identity(g).split("|").pop());
    return `<div class="smGame"><span>${esc(prettyDate(g))}</span><span>${esc(gameTime(g))}</span>
      <span class="smRival">${window.MatchupImages.logoMarkup(b,"right")}${esc(b.shortName||g.opponent)}${same.length>1?" · G"+(same.indexOf(g)+1):""}</span>
      <span>${side(g)}</span><span>${esc(locationText(g))}</span><span>${types[normalizeGameType(g.gameType)]}</span>
      <span class="smStatus" data-status="${s}">${s}</span>${actions(g)}</div>`;
  }
  function results(scope){
    const visible=scope.filter(g=>(!filter||status(g)===filter)&&(!phase||normalizeGameType(g.gameType)===phase));
    if(layout==="calendar")return calendar(visible.filter(g=>g.date.slice(5,7)===month),scope);
    const found=visible.filter(g=>(!listedMonth||g.date.slice(5,7)===listedMonth)&&
      [g.opponent,brand(g).shortName,g.date,prettyDate(g),side(g),locationText(g),status(g),gameTime(g)].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
    const months=[...new Set(found.map(g=>g.date.slice(5,7)))].sort().reverse();
    if(!found.length)return "<p>No games match this season and filters.</p>";
    return `<div class="smGame smLabels"><span>Date</span><span>Time</span><span>Opponent</span><span>H/A</span><span>Field</span><span>Competition</span><span>Status</span></div>`+
      months.map(m=>{
        const games=found.filter(g=>g.date.slice(5,7)===m);
        return `<details open class="smGroup"><summary>${monthLabel(m)} ${year} <small>(${games.length} game${games.length===1?"":"s"})</small></summary>
          ${games.map(g=>gameRow(g,scope)).join("")}</details>`;
      }).join("");
  }
  function calendar(games,scope){
    const prefix=year+"-"+month+"-",start=dateOf(prefix+"01").getDay(),count=new Date(+year,+month,0).getDate();
    if(!selected.startsWith(prefix))selected=games[0]?.date||prefix+"01";
    const cells=Array.from({length:Math.ceil((count+start)/7)*7},(_,i)=>{
      const n=i-start+1;
      if(n<1||n>count)return "<span></span>";
      const day=prefix+String(n).padStart(2,"0"),group=games.filter(g=>g.date===day);
      return `<button data-action="day" data-ref="${day}" aria-label="${day}, ${group.length} games" aria-pressed="${day===selected}"><span>${n}</span>
        ${group.slice(0,3).map(g=>{
          const b=brand(g);
          return `<span class="smEvent" data-side="${gameIsPostponed(g)?"off":side(g)}">${window.MatchupImages.logoMarkup(b,"right")}<b>${esc(b.shortName||g.opponent)} · ${side(g)[0]}</b><small>${esc(status(g)==="Scheduled"?gameTime(g):status(g))}</small></span>`;
        }).join("")}${group.length>3?`<small>+${group.length-3}</small>`:""}</button>`;
    }).join("");
    const dayGames=games.filter(g=>g.date===selected);
    return `<div class="smCalendar"><div class="smGrid">${"Sun Mon Tue Wed Thu Fri Sat".split(" ").map(d=>`<b>${d}</b>`).join("")}${cells}</div>
      <div class="smAgenda"><h3>${prettyDate({date:selected})}</h3>${dayGames.length} game${dayGames.length===1?"":"s"}
        ${dayGames.map(g=>gameRow(g,scope)).join("")}${button("dated","+ Add game on "+prettyDate({date:selected}),selected)}</div></div>
      <div class="smLegend"><b>Legend</b><span>Home</span><span>Away</span><span>Postponed</span></div>`;
  }
  function list(scope){
    const cards=[["Total games","","▦"],["Upcoming","Scheduled","▷"],["Completed","Final","✓"],["Postponed","Postponed","Ⅱ"]];
    return `<div class="smCounts">${cards.map(([label,s,icon])=>`<button data-action="count" data-ref="${s}"><i aria-hidden="true">${icon}</i><span>${label}<b>${scope.filter(g=>!s||status(g)===s).length}</b></span></button>`).join("")}</div>
    <div class="smTabs">${button("list","☷  List","",layout==="list")}${button("calendar","▦  Calendar","",layout==="calendar")}</div>
    ${controls()}<div class="smResults">${results(scope)}</div>
    <div class="smBottom">${button("legacy","Existing schedule tools")}</div>`;
  }
  function fieldOptions(r){
    return option("","Choose field",r.field)+venues().map(n=>option(n,n==="__tbd"?"Field TBD":n,r.field)).join("");
  }
  let defaults={side:"home",type:"regular",field:""};
  const blankRow=()=>({...empty(),...defaults,selection:directory().find(f=>f.name===defaults.field)});
  function row(r,i){
    const bulk=mode==="bulk";
    const field=(k,label,choices)=>`<label>${label}${choices?
      `<select data-cell="${k}" ${started(original)&&["opponent","side","type"].includes(k)?"disabled":""}>${choices}</select>`:
      `<input type="${k}" data-cell="${k}" value="${esc(r[k])}" ${k==="date"?`min="${year}-01-01" max="${year}-12-31"`:""}>`}</label>`;
    const opponent=field("opponent","Opponent",option("","Choose opponent",r.opponent)+scopedOptions().map(n=>option(n,n,r.opponent)).join(""));
    const sideField=bulk?field("side","Lions side",options({home:"Home",away:"Away"},r.side)):
      `<div class="smSide" role="group" aria-label="Lions side">Lions side<div>${["home","away"].map(v=>`<button type="button" data-action="side" data-ref="${v}" aria-pressed="${v===r.side}" ${started(original)?"disabled":""}>${v==="home"?"Home":"Away"}</button>`).join("")}</div></div>`;
    const date=field("date","Game date"),time=field("time","Start time");
    const venue=field("field","Field",fieldOptions(r)),competition=field("type","Competition",options(types,r.type));
    return `<fieldset data-index="${i}">${bulk?
      `<legend>Game ${i+1}</legend>${date}${time}${opponent}${sideField}${venue}${competition}<div>${button("copy","Duplicate",i)}${button("drop","Remove",i)}</div>`:
      opponent+sideField+date+time+competition+`<div>${venue}${button("venue","+ Add Field")}</div>`}
      <div role="alert" class="issue">${r.issue?`Game ${i+1} · ${esc(r.issue)}`:""}</div></fieldset>`;
  }
  const entered = () => rows.filter(r=>mode==="single"||r.touched);
  function match(){
    const r=rows[0];
    return r.opponent?renderHeadToHead({opponent:r.opponent,date:r.date||year+"-01-01",time:r.time,lionsSide:r.side,status:"scheduled"},{variant:"compact",statusLabel:"Lions · "+(r.side==="home"?"Home":"Away")}):"<p>Select an opponent to preview the matchup.</p>";
  }
  function publicPreview(){
    const r=rows[0];
    if(!r.opponent)return "";
    const when=[r.date?prettyDate(r):"",rows.map(x=>x.time?gameTime(x):"").filter(Boolean).join(" / "),r.side==="home"?"Home":"Away",r.field==="__tbd"?"Field TBD":r.field].filter(Boolean);
    return '<h3>Public matchup preview</h3>'+match()+'<p>'+esc(when.join(" · "))+'</p>';
  }
  function draftSummary(){
    const input=entered(),home=input.filter(r=>r.side==="home").length;
    const issues=scheduleEntryIssues(input,year,scopedOptions(),venues(),state.games,null,identity);
    const pairs=new Map();
    for(const r of input)if(r.date&&r.opponent){
      const key=r.date+"|"+identity(r).split("|").pop();
      pairs.set(key,(pairs.get(key)||0)+1);
    }
    return [["Games",input.length],["Home",home],["Away",input.length-home],["Doubleheaders",[...pairs.values()].filter(n=>n===2).length],["Need attention",issues.filter(Boolean).length]].map(([label,n])=>`<span><b>${n}</b>${label}</span>`).join("");
  }
  function markup(){
    const scope=pool();
    const history=preview?"Sample data · changes reset on reload":publicHistoryStatus==="ready"?"":publicHistoryStatus==="loading"?"Loading shared schedule · local games shown":"Shared schedule unavailable · local games shown";
    const message=`<p role="status" tabindex="-1">${esc([notice||history,store.status()].filter(Boolean).join(" "))}</p>`;
    const season=`<select aria-label="Season" data-scope="year" ${mode?"disabled":""}>${availableScheduleSeasons().map(s=>option(s,s+" Season",year)).join("")}</select>`;
    const toolbar=`<div class="smToolbar">${season}${mode?"":button("add","+ Add Game","",true)+button("bulk","Bulk Entry")}${button("fields","Manage Fields")}</div>`;
    const title=t=>`<div class="ccHero"><h1>${t}</h1></div>`;
    if(mode==="review")return title("Review Games")+message+`<article class="smReview"><h3>${entered().length} games · ${year}</h3><ol>${entered().map(r=>`<li>${esc(summary(r))}</li>`).join("")}</ol>
      <div class="smBottom">${button("back","Back to Entry")}${button("cancel","Cancel")}${button("save","Save "+entered().length+" Games", "",true)}</div></article>`;
    if(mode==="bulk")return title("Bulk Schedule Entry")+toolbar+message+`
      <details class="smDefaults" ${matchMedia("(min-width:761px)").matches?"open":""}><summary>Defaults for new rows</summary>
        <div>${[["type","Competition",options(types,defaults.type)],["field","Field",fieldOptions(defaults)],["side","Lions side",options({home:"Home",away:"Away"},defaults.side)]].map(([k,label,o])=>`<label>${label}<select data-default="${k}">${o}</select></label>`).join("")}</div></details>
      <div class="smBottom">${button("row","+ Add Row","",true)}${button("pair","Add Doubleheader")}</div>
      <div class="smBatch">${rows.map(row).join("")}</div>
      <article class="smSummary"><h3>Draft schedule summary</h3><div>${draftSummary()}</div></article>
      <div class="smBottom">${button("cancel","Cancel")}${receipt?button("retry","Retry local verification"):button("review","Review Games →","",true)}</div>`;
    const dashboard=title("Schedule Management")+toolbar+(mode?"":message)+list(scope);
    if(!mode)return dashboard;
    return dashboard+`<dialog class="smEditor" aria-labelledby="smEditHeading">
      <div class="smToolbar"><h3 id="smEditHeading">${original?"Edit":"Add"} Game</h3><b>${year} Season</b>${button("cancel","×")}</div>
      <div class="smMatch">${match()}</div>${message}
      ${original&&gameIsPostponed(original)?"<p>Changing the date retains scoring history. Started games remain postponed until resumed in Game Center.</p>":""}
      ${row(rows[0],0)}
      ${original?"":`<label class="smDouble"><input type="checkbox" data-double ${rows.length===2?"checked":""}> Doubleheader · schedule a second game</label>
        ${rows.length===2?`<fieldset data-index="1"><label>Game 2 start time<input type="time" data-cell="time" value="${esc(rows[1].time)}"></label><span>Same opponent, date and field</span><div role="alert" class="issue">${esc(rows[1].issue)}</div></fieldset>`:""}`}
      <div data-preview class="smPreview">${publicPreview()}</div>
      <div class="smBottom">${button("cancel","Cancel")}${receipt?button("retry","Retry local verification"):
        (original?"":button("another","Save & Add Another"))+button("save",rows.length===2?"Save 2 Games":"Save Game","",true)}</div></dialog>`;
  }
  function draw(focus){
    if(!panel())return;
    panel().innerHTML=markup();
    const editor=at(".smEditor");
    if(editor){
      editor.oncancel=e=>{e.preventDefault();if(!busy&&discard()){reset();draw()}};
      editor.showModal();
      observeMatchups(editor,observer);
    }
    if(receipt)panel().querySelectorAll("fieldset, [data-action=row], [data-action=venue], [data-action=pair], [data-default], [data-double], [data-action=fields]").forEach(n=>n.disabled=true);
    if(focus)at(focus)?.focus({preventScroll:focus==="[role=status]"});
    if(!mode&&focus==="[role=status]")root.scrollTop=0;
  }
  function begin(g,date="",second=false){
    reset();
    mode="single";
    if(g){
      original=deepClone(g);
      const mins=gameStartMinutes(g);
      rows=[{date:g.date,time:mins===null?"":[Math.floor(mins/60),mins%60].map(n=>String(n).padStart(2,"0")).join(":"),
        opponent:g.opponent,side:lionsSide(g),field:g.location||"__tbd",type:normalizeGameType(g.gameType)}];
    }else rows=[empty()];
    if(second){original=null;rows[0].time="";rows[0].field=venues().includes(rows[0].field)?rows[0].field:"";rows[0].selection=directory().find(f=>f.name===rows[0].field)}
    if(date)rows[0].date=date;
    draw(".smEditor [data-cell=opponent]");
  }
  function validate(){
    if(postponing)return true;
    const input=entered();
    const errors=scheduleEntryIssues(input,year,scopedOptions(),venues(),state.games,original?.id,identity);
    input.forEach((r,i)=>{
      if(r.selection?.id && !directory().some(f=>f.id===r.selection.id && f.updated_at===r.selection.updated_at))
        errors[i]="Field changed. Select an active field again.";
    });
    input.forEach((r,i)=>r.issue=errors[i]);
    if(input.length&&!errors.some(Boolean))return true;
    if(mode==="review")mode="bulk";
    notice=input.length?"Check game "+rows.map((r,i)=>r.issue?i+1:null).filter(Boolean).join(", ")+".":"Enter at least one game.";
    draw("[role=status]");
    return false;
  }
  function prepare(r){
    if(postponing)return {...deepClone(original),status:"postponed",postponedFromStatus:"scheduled",postponedAt:new Date().toISOString()};
    const same=original&&!r.selection&&r.field===(original.location||"__tbd");
    const field=directory().find(f=>f.name===r.field);
    const data={date:r.date,time:r.time,opponent:r.opponent,lionsSide:r.side,gameType:r.type,
      location:same?original.location:field?.name||"",locationAddress:same?original.locationAddress:field?.address||""};
    const g=original?Object.assign(deepClone(original),data):makeUniqueGame({...data,status:"scheduled",awayLineup:[],homeLineup:[]});
    if(!same){
      Object.assign(g,data);
      if(field?.id)g.venueId=field.id;
      else delete g.venueId;
    }
    if(original&&gameIsPostponed(original)&&(original.date!==r.date||original.time!==r.time)&&!started(original)){
      g.resumedFromPostponedAt=new Date().toISOString();
      g.status="scheduled";
    }
    if(!original||original.opponent!==r.opponent||lionsSide(original)!==r.side)syncGameTeams(g,r.side);
    return g;
  }
  const signature=g=>g&&JSON.stringify([g.id,g.date,g.time,g.opponent,g.location,g.locationAddress,g.venueId,g.status,g.gameType,lionsSide(g)]);
  async function save(another){
    if(busy||!isAdminMode()||(!receipt&&!validate()))return;
    if(productionSharedAdminSessionRequired()&&!supabaseAdminEmail){
      notice="An approved admin session is required. Sign in again before saving.";draw("[role=status]");return;
    }
    const host=panel();
    const current=()=>host.isConnected&&isAdminMode();
    busy=true;
    host.inert=true;
    try{
      if(!receipt){
        if(supabaseStorage?.isReady?.()&&supabaseAdminEmail&&navigator.onLine)invalidateSharedWriteBaseline();
        // New games get independent IDs. Keep the shared baseline guard for edits.
        const offlineAdd=!navigator.onLine && !original && Boolean(supabaseAdminEmail) && window.ScorebookDB?.driver && window.ScorebookDB.driver!=="memory";
        if(!offlineAdd && !await ensureFreshSharedBaseline("schedule-game"))throw Error("Unable to refresh shared schedule. Retry after reconnecting.");
        if(navigator.onLine && entered().some(r=>r.selection?.id)){
          await store.load();
          if(!store.writable())throw Error("Unable to verify the selected fields. Refresh fields and retry.");
        }
        if(!current()||!validate())return;
        if(productionSharedAdminSessionRequired()&&!supabaseAdminEmail)throw Error("Admin session expired.");
        if(original&&(!editable(byId(original.id))||JSON.stringify(byId(original.id))!==JSON.stringify(original)))
          throw Error("This game changed. Cancel and reopen it before editing.");
        if(started(original)&&(rows[0].opponent!==original.opponent||rows[0].side!==lionsSide(original)||rows[0].type!==normalizeGameType(original.gameType)))
          throw Error("Keep the teams, side and competition of a started game.");
        if(original && (queuedCompletedGameIds().includes(original.id) ||
            (started(original) && (pendingSharedGameIds.has(original.id) || ["pending","syncing","error"].includes(original.sync?.status)))))
          throw Error("This game has pending scoring work. Review it in Game Center first.");
        const batch=entered().map(prepare);
        if(new Set(batch.map(g=>g.id)).size!==batch.length)throw Error("Duplicate identifier. Please retry.");
        receipt=batch.map(g=>({id:g.id,check:signature(g)}));
        state.games=original?state.games.map(g=>g.id===original.id?batch[0]:g):state.games.concat(batch);
        markSharedGamesDirty(batch.map(g=>g.id));
      }else if(!receipt.every(x=>signature(byId(x.id))===x.check)){
        throw Error("The schedule changed after submission. Check the affected games before continuing.");
      }
      // One existing library save for the entire set. A retry never appends games.
      const reason=original?"save-game-edits":"schedule-game";
      saveStateWithOptions({scheduleIds:receipt.map(x=>x.id),markLiveGamesDirty:false,capturePendingScoring:false});
      await storage.flush?.();
      if(!current())return;
      if(!preview){
        const db=window.ScorebookDB;
        const lib=db&&db.driver!=="memory"?await db.loadLibrary():null;
        if(!current())return;
        const missing=receipt.flatMap((x,i)=>signature(lib?.gamesById?.[x.id])!==x.check?[i+1]:[]);
        if(missing.length)throw Error("Local verification failed for submitted game(s) "+missing.join(", ")+". Others verified. Retry the same IDs. Shared state unverified.");
      }
      const confirmedPostpone=postponing;
      const batch=entered(), first=batch[0], count=batch.length;
      const scheduleIds=receipt.map(x=>x.id);
      scheduleSeasonFilter=year;
      gameFilter=first.type;
      phase=phase&&batch.every(r=>r.type===first.type)?first.type:"";
      query=listedMonth=filter="";month=first.date.slice(5,7);selected=first.date;
      reset();
      render();
      if(!preview){
        if(navigator.onLine)requestSharedSnapshotSync(reason,{scheduleIds});
        else {
          const email=supabaseAdminEmail;
          window.addEventListener("online",()=>{
            if(email && email===supabaseAdminEmail && isAdminMode())requestSharedSnapshotSync(reason,{scheduleIds});
          },{once:true});
        }
      }
      notice=(confirmedPostpone?"Postponed · ":"")+count+" game"+(count===1?"":"s")+(preview?" updated in preview memory only. No shared sync.":navigator.onLine?" verified locally. Shared sync unconfirmed.":" saved locally. Keep this session open until sync after reconnect.");
      if(another){mode="single"; rows=[{...empty(),type:first.type}]}
      draw(another?".smEditor [data-cell=opponent]":"[role=status]");
    }catch(err){
      if(!current())return;
      if(receipt&&mode==="review")mode="bulk";
      notice=receipt?"Already submitted. Do not re-enter. "+err.message:err.message;
      draw("[role=status]");
    }finally{
      busy=false;host.inert=false;
      if(current())at(another&&mode==="single"&&!receipt?".smEditor [data-cell=opponent]":"[role=status]")?.focus();
    }
  }
  function fields(selectNew){
    at(".smEditor")?.close();
    showVenueManager(panel(),store,esc,(saved,changed)=>{
      populateFieldLocationSelects();
      if(selectNew && saved){rows[0].field=saved.name;rows[0].selection=saved;setDirty(true)}
      if(changed)notice=preview?"Fields updated in preview only.":"Fields updated. Existing games unchanged.";
      draw(selectNew?"[data-cell=field]":"[role=status]");
    });
  }
  root.addEventListener("input",ev=>{
    const el=ev.target;
    if(el.matches("[data-search]")&&panel()?.contains(el)){query=el.value;at(".smResults").innerHTML=results(pool());return}
    if(!el.dataset.cell||!panel()?.contains(el)||busy||receipt)return;
    const r=rows[el.closest("fieldset").dataset.index];
    if(el.dataset.cell==="field")r.selection=directory().find(f=>f.name===el.value);
    r[el.dataset.cell]=el.value;r.touched=true;setDirty(true);
    if(mode==="single"){
      if(rows.length===2&&r===rows[0])rows[1]={...r,time:rows[1].time};
      at("[data-preview]").innerHTML=publicPreview();
      if(["opponent","side"].includes(el.dataset.cell)){
        at(".smMatch").innerHTML=match();observeMatchups(at(".smEditor"),observer);
      }
    }else if(mode==="bulk")at(".smSummary div").innerHTML=draftSummary();
  });
  root.addEventListener("change",ev=>{
    const {value,dataset:{scope}}=ev.target;
    if(!panel()?.contains(ev.target)||busy||receipt)return;
    if(ev.target.dataset.default){defaults[ev.target.dataset.default]=value;return}
    if(ev.target.matches("[data-double]")){
      if(ev.target.checked)rows.push({...rows[0],time:""});
      else rows.pop();
      setDirty(true);return draw("[data-double]");
    }
    if(!scope||mode)return;
    if(scope==="listed")listedMonth=value;
    if(scope==="phase")phase=value;
    if(scope==="month")month=value;
    if(scope==="filter")filter=value;
    if(scope==="year"&&!mode){
      year=value;selected=query=listedMonth="";month=initialMonth();phase=filter="";
      root.querySelector(".workspace header span").textContent=year+" Season · Admin";
    }
    draw("[data-scope="+scope+"]");
  });
  root.addEventListener("click",ev=>{
    const b=ev.target.closest("[data-action]");
    const open=at('.smActions [aria-expanded="true"]');
    if(open){
      open.setAttribute("aria-expanded","false");open.nextElementSibling.hidden=true;
      if(open===b)return;
    }
    if(!b||!panel()?.contains(b)||!isAdminMode()||busy)return;
    const {action,ref}=b.dataset;
    const g=byId(ref);
    if(mode==="single"&&at(".smEditor")?.open&&!b.closest(".smEditor"))return;
    if(receipt&&!["retry","cancel"].includes(action))return;
    if(["add","bulk","edit","view","cancel","legacy"].includes(action)&&!discard())return;
    switch(action){
      case "more":
        b.nextElementSibling.hidden=false;
        b.setAttribute("aria-expanded","true");
        b.nextElementSibling.scrollIntoView({block:"nearest"});return;
      case "center":if(g)navigate("center",ref);return;
      case "second":if(editable(g))begin(g,"",true);return;
      case "postpone":{
        if(!g||status(g)!=="Scheduled")return;
        const initial=JSON.stringify(g),box=document.createElement("dialog");
        box.className="smPostpone";box.setAttribute("aria-labelledby","smPostponeTitle");
        box.innerHTML='<h2 id="smPostponeTitle">Postpone game?</h2><p>'+esc(gameMatchupLabel(g))+' · '+esc(g.date)+'</p><p>Existing scoring will be retained. You can reschedule this game later.</p><form method="dialog"><button autofocus value="cancel">Cancel</button> <button class="gold" value="yes">Postpone Game</button></form>';
        panel().append(box);
        box.onclose=()=>{
          box.remove();
          if(box.returnValue!=="yes"||!b.isConnected||busy||!isAdminMode())return;
          if(initial!==JSON.stringify(byId(ref))){notice="Game changed. Review the schedule before postponing.";draw("[role=status]");return}
          begin(g);postponing=true;save(false).finally(()=>{if(!receipt)postponing=false});
        };
        box.showModal();return;
      }
      case "side":
        if(mode!=="single"||started(original))return;
        rows.forEach(r=>r.side=ref);setDirty(true);at("[data-preview]").innerHTML=publicPreview();
        panel().querySelectorAll("[data-action=side]").forEach(el=>el.setAttribute("aria-pressed",String(el===b)));
        at(".smMatch").innerHTML=match();observeMatchups(at(".smEditor"),observer);
        return;
      case "calendar":layout="calendar";if(listedMonth)month=listedMonth;selected="";break;
      case "list":layout="list";break;
      case "count":filter=ref;phase=query=listedMonth="";layout="list";break;
      case "day":selected=ref;break;
      case "today":selected=todayValue();month=selected.slice(5,7);break;
      case "dated":return begin(null,ref);
      case "pair":{
        const source=rows.findLast(r=>r.touched);
        if(!source){notice="Enter the first game before adding its doubleheader partner.";break}
        rows.push({...source,time:"",issue:""});setDirty(true);
        return draw('[data-index="'+(rows.length-1)+'"] [data-cell=time]');
      }
      case "copy":rows.splice(+ref+1,0,{...rows[ref],issue:""});setDirty(true);break;
      case "fields":case "venue":return fields(action==="venue");
      case "add":return begin();
      case "edit":if(editable(g))begin(g);return;
      case "legacy":reset();return legacy(year,phase);
      case "view":if(g){reset();navigate(gameIsFinal(g)?"review":"center",ref,"Box Score")}return;
      case "bulk":reset();mode="bulk";defaults={side:"home",type:phase||"regular",field:""};rows=Array.from({length:3},blankRow);return draw("input");
      case "row":rows.push(blankRow());return draw('[data-index="'+(rows.length-1)+'"] input');
      case "drop":
        if(rows[ref].touched&&!confirm("Remove this game from the draft?"))return;
        rows.splice(Number(ref),1);if(!rows.length)rows.push(empty());break;
      case "cancel":reset();break;
      case "review":if(!validate())return;root.scrollTop=0;mode="review";notice="Review only. No games saved.";break;
      case "back":mode="bulk";notice="";break;
      case "save":case "retry":case "another":return save(action==="another");
      case "prev":case "next":
        month=String((Number(month)+(action==="next"?12:10))%12+1).padStart(2,"0");break;
    }
    draw();
  });
  root.addEventListener("keydown",ev=>{
    if(ev.key!=="Escape")return;
    const open=at('.smActions [aria-expanded="true"]');
    if(!open)return;
    ev.preventDefault();ev.stopPropagation();open.click();open.focus();
  });
  function refresh(){
    if(panel()&&!mode&&!busy&&!panel().querySelector("dialog[open]")&&!panel().contains(document.activeElement))draw();
  }
  return {open,add:()=>begin(),season:()=>year,locked:()=>busy,refresh};
}
