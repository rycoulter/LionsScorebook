// ---- venue-directory.js

let sharedVenueDirectory;
function scheduleDirectory() {
  if (!sharedVenueDirectory) {
    const fixture=location.origin==="http://127.0.0.1:4742" && window.ScorebookSupabase?.environment==="qa" && window.fixtureFields;
    sharedVenueDirectory=createVenueDirectory(fixture);
  }
  return sharedVenueDirectory;
}

function showVenueManager(host, store, escape, onClose) {
  const club=host.closest("#club");
  const panel=document.createElement("dialog");
  panel.className="fm";
  panel.setAttribute("aria-label","Manage Fields");
  panel.innerHTML=`
    <div class="ccHero"><h1 class="fmTitle">Field Management</h1></div>
    <div class="fmBar"><button data-op="close" class="fmLink">‹ Back to Schedule</button>
      <button data-op="add" class="fmPrimary">＋ Add Field</button></div>
    <div class="fmTools">
      <label class="fmSearch"><input type="search" aria-label="Search fields or addresses" placeholder="Search fields or addresses…"></label>
      <div class="fmTabs"><button data-op="active">Active</button><button data-op="archived">Archived</button></div>
      <button data-op="refresh" title="Refresh fields" aria-label="Refresh fields">↻</button>
    </div>
    <p role="status"></p>
    <div class="fmHead"><button data-sort="name">Field name ↕</button><button data-sort="address">Address ↕</button><span>Status</span><span>Actions</span></div>
    <section aria-label="Fields"></section>
    <dialog class="fmEditor" aria-labelledby="fmHeading"><form>
      <div class="fmBar"><h2 id="fmHeading"></h2>
        <button type="button" data-op="cancel" aria-label="Close editor"><span>×</span></button></div>
      <label>Field name<input name="venue" maxlength="160" required></label>
      <label>Address (optional)<input name="address" maxlength="400"></label>
      <p role="alert"></p>
      <div class="fmFoot"><span class="fmState"></span><button type="button" data-op="toggle" class="fmLink"></button>
        <button type="button" data-op="cancel">Cancel</button><button class="fmPrimary">Save Field</button></div>
    </form></dialog>`;
  host.append(panel);
  const q=s=>panel.querySelector(s), editor=q(".fmEditor"), form=q("form"), search=q("input");
  const name=form.elements.venue, address=form.elements.address, error=q("[role=alert]");
  let archived=false, editing=null, saving=false, loading=false, changed=false;
  let sort="name", direction=1;
  const status=f=>f.active!==false?"Active":"Archived";
  function render(message="") {
    const locked=loading || saving || !store.writable();
    const note=loading?"Loading fields…":saving?"Saving field…":[message,store.status()].filter(Boolean).join(" ");
    q("[role=status]").textContent=note;
    if(editor.open) error.textContent=note;
    for(const key of ["active","archived"]) q("[data-op="+key+"]").setAttribute("aria-pressed",String(archived===(key==="archived")));
    const query=search.value.trim().toLowerCase();
    const fields=store.all().filter(f=>(f.active===false)===archived && [f.name,f.address].some(v=>(v||"").toLowerCase().includes(query)));
    fields.sort((a,b)=>direction*(a[sort]||"").localeCompare(b[sort]||""));
    q("section").innerHTML=fields.map(f=>{
      const map=f.address && gameLocationMapUrl({location:f.name,locationAddress:f.address});
      return `<div class="fmRow" data-id="${escape(f.id||"")}">
        <b>${escape(f.name)}</b>
        <div class="fmAddress">${escape(f.address||"—")}${map?`<a href="${escape(map)}" target="_blank" rel="noopener noreferrer">Directions</a>`:""}</div>
        <span class="fmState" data-active="${f.active!==false}">${status(f)}</span>
        <div class="fmActions"><button data-op="edit">Edit</button>
          <button data-op="more" aria-expanded="false" aria-label="More actions for ${escape(f.name)}">•••</button>
          <button data-op="toggle" hidden>${archived?"Restore":"Archive"}</button></div></div>`;
    }).join("") || (loading?"":"<p>No fields in this list.</p>");
    panel.querySelectorAll("section button,[data-op=add],form input,form button:not([data-op=cancel])").forEach(el=>el.disabled=locked);
    panel.querySelectorAll("[data-op=cancel],[data-op=close]").forEach(el=>el.disabled=saving);
    q("[data-op=refresh]").disabled=loading || saving;
  }
  async function reload() {
    loading=true;render();
    await store.load();
    loading=false;render();
  }
  function leave(saved) {
    dispose();
    panel.remove();
    if(host.isConnected) onClose(saved,changed);
  }
  async function submit(previous,changes) {
    if(saving || loading || !isAdminMode()) return;
    saving=true;render();
    try {
      const saved=await store.save(previous,changes);
      changed=true;
      saving=false;
      editor.close();
      if(!previous) return leave(saved);
      render("Field saved.");
    } catch(err) {
      saving=false;render(err.message);
    }
  }
  form.onsubmit=ev=>{
    ev.preventDefault();
    submit(editing,{name:name.value,address:address.value});
  };
  search.oninput=()=>render();
  function collapse(){
    const open=q('[aria-expanded="true"]');
    if(!open)return false;
    open.setAttribute("aria-expanded","false");
    open.nextElementSibling.hidden=true;
    return true;
  }
  panel.onclick=ev=>{
    const btn=ev.target.closest("button");
    const expanded=btn?.getAttribute("aria-expanded")==="true";
    collapse();
    if(!btn || saving)return;
    const {op,sort:key}=btn.dataset;
    if(key){
      direction=key===sort?-direction:1;
      sort=key;
      panel.querySelectorAll("[data-sort]").forEach(el=>el.textContent=el.textContent.slice(0,-1)+(el!==btn?"↕":direction===1?"↑":"↓"));
      return render();
    }
    if(op==="close")return leave();
    if(op==="cancel")return editor.close();
    if(op==="refresh")return reload();
    if(op==="active" || op==="archived"){archived=op==="archived";return render()}
    if(op==="more"){
      btn.setAttribute("aria-expanded",String(!expanded));
      btn.nextElementSibling.hidden=expanded;
      return;
    }
    const id=btn.closest("[data-id]")?.dataset.id;
    const f=editor.open?editing:store.all().find(item=>item.id===id);
    if(op==="add" || (op==="edit" && f)){
      editing=op==="add"?null:f;
      name.value=editing?.name||"";
      address.value=editing?.address||"";
      q("#fmHeading").textContent=editing?"Edit Field":"Add Field";
      const toggle=q("form [data-op=toggle]"), badge=q("form .fmState");
      badge.hidden=toggle.hidden=!editing;
      if(editing){
        badge.dataset.active=String(editing.active);
        badge.textContent=status(editing);
        toggle.textContent=editing.active?"Archive field":"Restore field";
      }
      error.textContent="";
      editor.showModal();
      name.focus({preventScroll:true});
    } else if(op==="toggle" && f && confirm((f.active?"Archive ":"Restore ")+f.name+"? Existing games will keep their saved locations.")){
      submit(f,{active:!f.active});
    }
  };
  panel.onkeydown=ev=>{
    if(ev.key!=="Escape" || editor.open || (ev.target===search && search.value))return;
    ev.preventDefault();
    ev.stopPropagation();
    if(!saving && !collapse())leave();
  };
  function cancel(ev){
    if(ev.target!==club || club.classList.contains("more"))return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if(!saving && !collapse())leave();
  }
  editor.oncancel=ev=>{if(saving)ev.preventDefault()};
  const update=()=>navigator.onLine && !saving?reload():render();
  const observer=new MutationObserver(()=>{if(!panel.isConnected || !club.open)dispose()});
  function dispose(){
    observer.disconnect();
    club.removeEventListener("cancel",cancel,true);
    window.removeEventListener("online",update);
    window.removeEventListener("offline",update);
  }
  observer.observe(club,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
  club.addEventListener("cancel",cancel,true);
  window.addEventListener("online",update);
  window.addEventListener("offline",update);
  panel.show();
  q(".fmTitle").tabIndex=-1;
  q(".fmTitle").focus({preventScroll:true});
  club.scrollTop=0;
  reload();
}

// Read-through cache only. Venue writes never join the game sync queue.
function createVenueDirectory(fixture=null) {
  const config=window.ScorebookSupabase;
  const columns="id,name,address,active,updated_at";
  const clean=s=>s.trim().replace(/\s+/g," ");
  const key=s=>clean(s).toLowerCase();
  const duplicate="Field already exists. Check archived fields or choose a more specific name.";
  let owner, list, pending, warning="", verified=false, legacy=false;
  function scope() {
    const email=isAdminMode() && (fixture?"preview":supabaseAdminEmail);
    return email ? "oakmont.jan15-isolated.venues.v1:"+config.url+":"+email.toLowerCase() : "";
  }
  function read() {
    const id=scope();
    if (id!==owner) {
      owner=id;
      verified=false;
      legacy=false;
      list=null;
      warning="";
      if (id && !fixture) try {
        const records=JSON.parse(localStorage.getItem(id));
        if (Array.isArray(records) && records.every(f=>f?.id && typeof f.name==="string" && typeof f.active==="boolean")) list=records;
      } catch { warning="Field cache unavailable."; }
    }
    return list;
  }
  function remember(id,data) {
    if (!id || id!==scope()) throw Error("Session changed. Reopen Schedule.");
    owner=id;
    list=data;
    legacy=false;
    verified=true;
    warning="";
    if (fixture) fixture.items=data;
    else try { localStorage.setItem(id,JSON.stringify(list)); }
    catch { warning="Unable to cache fields offline."; }
  }
  function table() {
    if (!scope() || !navigator.onLine) throw Error("Connect and sign in as an administrator.");
    return config.getClient().from("venues");
  }
  async function load() {
    read();
    const id=scope();
    if (!id || !navigator.onLine) return;
    if (pending?.id===id) return pending.request;
    if (fixture) {
      remember(id,fixture.items??FIELD_LOCATIONS.map((f,i)=>({...f,id:"sample-"+i,active:true,updated_at:"1"})));
      return;
    }
    const request=(async()=>{
      try {
        const {data,error}=await table().select(columns).order("name");
        if (id!==scope()) return;
        // Only use static names on older installations that have no venues table.
        legacy=error?.code==="PGRST205" || error?.code==="42P01";
        if (error || !data?.length) throw Error();
        remember(id,data);
      } catch {
        if (id===scope()) {verified=false;warning="Directory refresh failed. Check connection and admin access.";}
      }
    })();
    pending={id,request};
    try {await request} finally {if(pending?.request===request)pending=null}
  }
  function all() {
    return read() ?? (legacy || !scope() ? FIELD_LOCATIONS : []);
  }
  function status() {
    const cached=read();
    if (pending && navigator.onLine) return "Loading fields…";
    const reason=!scope()?"Admin sign-in required.":!navigator.onLine?"Offline · changes unavailable.":warning;
    return reason?reason+(cached?" Using last saved fields.":all().length?" Using built-in fields.":" Select Field TBD until a refresh succeeds."):"";
  }
  async function save(previous,changes) {
    const id=scope(), current=read();
    if (!id || !navigator.onLine || !current || !verified || pending) throw Error("Connect and refresh before saving.");
    if (changes.name!==undefined) {
      const name=clean(changes.name);
      if (!name || ["__tbd","field tbd"].includes(key(name))) throw Error("Enter a distinct field name.");
      if (current.some(f=>f.id!==previous?.id && key(f.name)===key(name))) throw Error(duplicate);
      changes={name,address:changes.address.trim()||null};
    }
    let saved;
    if (fixture) {
      if (fixture.fail) throw Error("Preview save failed.");
      saved={id:crypto.randomUUID(),active:true,...previous,...changes,updated_at:new Date().toISOString()};
    } else {
      const query=previous?table().update(changes).eq("id",previous.id).eq("updated_at",previous.updated_at):table().insert(changes);
      const {data,error}=await query.select(columns).maybeSingle();
      if (error?.code==="23505") throw Error(duplicate);
      if (error) throw Error("Save unconfirmed. Refresh before retrying.");
      if (!data) throw Error("Field changed or access expired. Refresh before editing.");
      saved=data;
    }
    const next=[...current.filter(f=>f.id!==saved.id),saved];
    remember(id,fixture?next:next.sort((a,b)=>a.name.localeCompare(b.name)));
    return saved;
  }
  return {load,save,status,all,active:()=>all().filter(f=>f.active!==false),
    writable:()=>Boolean(read() && scope() && verified && navigator.onLine && !pending)};
}

;
// ---- club-schedule.js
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
  const preview = location.origin === "http://127.0.0.1:4742" && window.ScorebookSupabase?.environment === "qa"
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

;
// ---- club-roster.js
// Global roster editor. Season membership is not persisted.
function rosterEntryIssue(p,others,old=null) {
  if(!p.name.trim())return "Enter a player name.";
  if(!p.positions.length)return "Choose at least one position.";
  if(!p.bats || !p.throws)return "Choose bats and throws.";
  if(typeof p.active!=="boolean")return "Choose a status.";
  const n=normalizeRosterIdentityNumber(p.number);
  if(n && n!==normalizeRosterIdentityNumber(old?.number) && !/^\d{1,2}$/.test(n))return "Use 0–99, 00 or leave the number blank.";
  const peer=others.find(x=>x.id!==p.id && x.active && n && normalizeRosterIdentityNumber(x.number)===n);
  if(peer && p.active && !(old?.active && normalizeRosterIdentityNumber(old.number)===n))
    return "Number "+n+" is already active for "+peer.name+".";
  return "";
}

function rosterStamp(list) {
  return JSON.stringify(list.map(p=>[p.id,p.name,String(p.number??""),normalizePositions(p.positions),p.primaryPosition,p.bats,p.throws,p.active!==false]).sort((a,b)=>a[0].localeCompare(b[0])));
}

// Use the existing two roster representations. Never send a games snapshot from this editor.
async function persistClubPlayer(tx,authorized) {
  const api=supabaseStorage, db=window.ScorebookDB;
  const check=()=>{
    if(!authorized() || !navigator.onLine || !tx.email || tx.email!==supabaseAdminEmail || !api?.isReady?.())
      throw Error("Connect and sign in as an approved administrator.");
    if(!db || db.driver==="memory" || sharedSyncPromise || sharedAppStateDirtyInSession)
      throw Error("Durable storage and a synchronized roster are required. Finish pending sync first.");
  };
  check();
  if(!(await api.isAdminEmail(tx.email)).data)throw Error("Administrator access could not be verified.");
  const read=async()=>{
    const [a,b]=await Promise.all([api.fetchAppState(),api.fetchRosterPlayers()]);
    if(a.error||b.error||!a.data?.updated_at||!b.data?.length||b.missingTable||a.data.roster_version!==state.rosterVersion)
      throw Error("Shared roster unavailable or incompatible. Refresh before editing.");
    return {app:a.data,rows:b.data,stamp:rosterStamp(b.data.map(api.rosterPlayerFromRow))};
  };
  const stale=()=>{throw Error("Roster changed. Check shared data and reopen the player before continuing.")};
  const current=()=>[tx.before,tx.after].includes(rosterStamp(state.roster)) &&
    [tx.line,JSON.stringify(tx.lineup)].includes(JSON.stringify(state.lineup));
  const remote=await read();
  check();
  if(!current() || ![tx.before,tx.after].includes(remote.stamp))stale();
  const existing=remote.rows.find(r=>r.id===tx.player.id);
  if(existing && !existing.updated_at)stale();
  const client=api.getClient();
  if(remote.stamp!==tx.after){
    if(JSON.stringify(remote.app.lineup)!==tx.line)stale();
    const row=api.buildRosterPlayerRow(tx.player,tx.index,state.rosterVersion);
    if(!Array.isArray(remote.app.roster))stale();
    if(existing && (!existing.bats || !existing.throws))throw Error("Shared handedness is missing. Verify this identity before editing.");
    const priorCopy=remote.app.roster.filter(p=>p.id!==tx.player.id);
    if(rosterStamp([...priorCopy,tx.player])!==tx.after)stale();
    const {name,jersey_number,positions,primary_position,bats,throws,active}=row;
    const table=client.from("roster_players");
    const query=existing?table.update({name,jersey_number,positions,primary_position,bats,throws,active})
      .eq("team_id","lions").eq("id",existing.id).eq("updated_at",existing.updated_at):table.insert(row);
    tx.sent=true;
    const result=await query.select("id").maybeSingle();
    if(result.error||!result.data)throw Error("Shared player write unconfirmed. Check connection and retry this ID.");
  }
  const latest=await read();
  check();
  if(!current()||latest.stamp!==tx.after)stale();
  const mirror=latest.app;
  if(![tx.line,JSON.stringify(tx.lineup)].includes(JSON.stringify(mirror.lineup)))stale();
  if(rosterStamp(mirror.roster)!==tx.after || JSON.stringify(mirror.lineup)!==JSON.stringify(tx.lineup)){
    if(mirror.updated_at!==remote.app.updated_at)stale();
    const copy=mirror.roster.slice();
    const i=copy.findIndex(p=>p.id===tx.player.id);
    if(i<0)copy.push(tx.player);
    else {
      const {name,number,positions,bats,throws,primaryPosition,active}=tx.player;
      copy[i]={...copy[i],name,number,positions,bats,throws,primaryPosition,active};
    }
    if(rosterStamp(copy)!==tx.after)stale();
    tx.sent=true;
    const result=await client.from("app_state").update({roster:copy,lineup:tx.lineup})
      .eq("id","primary").eq("updated_at",mirror.updated_at).select("id").maybeSingle();
    if(result.error||!result.data)throw Error("Player saved remotely. Lineup mirror unconfirmed. Retry this ID.");
  }
  const verified=await read();
  check();
  if(!current()||verified.stamp!==tx.after||rosterStamp(verified.app.roster)!==tx.after||JSON.stringify(verified.app.lineup)!==JSON.stringify(tx.lineup))stale();
  state.roster=tx.roster.map(p=>p.id===tx.player.id?p:state.roster.find(old=>old.id===p.id)||p);
  state.lineup=tx.lineup;
  storage.saveAppState(state);
  await storage.flush();
  const saved=await db.loadAppState();
  if(!saved?.roster || rosterStamp(saved.roster)!==tx.after || JSON.stringify(saved.lineup)!==JSON.stringify(tx.lineup))
    throw Error("Shared save verified. Local save unconfirmed. Retry this ID.");
  render();
}

function createRosterManager({root,discard,setDirty,legacy}) {
  if(window.OakmontRosterConfig)return seasonalManager({root,setDirty},window.OakmontRosterConfig);
  const host=()=>root.querySelector("#rosterAdmin");
  const q=s=>host()?.querySelector(s);
  const e=x=>escapeHtml(String(x??""));
  const btn=(action,title,id="",gold=false)=>`<button type="button" class="${gold?"gold":""}" data-rm="${action}" data-ref="${e(id)}">${e(title)}</button>`;
  const opts=(values,value)=>[...new Set([...values,value])].map(v=>`<option value="${e(v)}" ${v===value?"selected":""}>${e(v||"Choose")}</option>`).join("");
  const num=p=>String(p.number??"").trim().replace(/^#+/,"").replace(/^--$/,"")||"–";
  const pos=p=>p.positions?.join(" / ")||"–";
  const tag=p=>`<span class="flag ${p.active?"":"off"}">${p.active?"Active":"Inactive"}</span>`;
  const positions=p=>roles(p).filter(v=>v!==(p.primaryPosition||p.positions[0])).map(v=>
    `<button type="button" data-rm="pos" data-ref="${e(v)}" aria-pressed="${p.positions.includes(v)}">${e(v)}</button>`).join("");
  const blank=()=>({id:uuid(),name:"",number:"",positions:[],active:true,bats:"",throws:""});
  const copy=p=>({...deepClone(p),number:String(p.number??"").trim().replace(/^#+/,"").replace(/^--$/,""),positions:normalizePositions(p.positions||[])});
  const years=()=>[...new Set([String(currentLeagueSeason()),...availableScheduleSeasons().map(String),...availableStatsSeasons().map(String),])].sort().reverse();
  const globalYear=()=>String(currentLeagueSeason());
  const history=()=>year!==globalYear();
  const members=()=>history()?rosterData.members(year).players:rosterStatPlayerRows();
  const allowed=()=>!!host()&&root.open&&isAdminMode();
  let year,search,status,editor,original,base,line,busy=false,notice,receipt;
  function clear(){
    editor=original=receipt=null;returningTab=false;notice="";setDirty(false);
  }
  function open(){
    clear();year=globalYear();status="Active";search="";filter="All positions";
    return '<div id="rosterAdmin">'+markup()+'</div>';
  }
  function edit(player,returning=false){
    returningTab=false;
    original=player?deepClone(player):null;
    editor=player?copy(player):blank();
    if(returning)editor.active=true;
    base=rosterStamp(state.roster);line=JSON.stringify(state.lineup);
    receipt=null;setDirty(returning);draw('[name=name]');
  }
  let layout="grid",sort="Jersey number",filter="All positions",returningTab=false;
  const roleList=["P","C","1B","2B","3B","SS","LF","CF","RF","OF","IF","INF","DH","UTL","UT","COACH"];
  const roles=p=>[...new Set([...roleList,...p.positions,p.primaryPosition].filter(Boolean))];
  const hand=p=>(p.bats||"–")+"/"+(p.throws||"–");
  function identity(p){
    return `<div class="identity"><b>${e(num(p))}</b><div><h3>${e(p.name||"New Player")}</h3>
      ${e(pos(p))} · B/T ${e(hand(p))} · ${p.active?"Active":"Inactive"}</div></div>`;
  }
  function form(p,newPlayer){
    const choices=newPlayer?members().filter(x=>!x.active):[];
    const primary=p.primaryPosition||p.positions[0]||"";
    return `${newPlayer?`<div class="rmTabs">${btn("new","New Player","",!returningTab)}${btn("return","Returning Player","",returningTab)}</div>`:""}
      ${returningTab?`<label>Existing inactive player<select name="existing"><option value="">Choose a player</option>${choices.map(x=>`<option value="${e(x.id)}">${e(x.name)} · ${e(num(x))}</option>`).join("")}</select></label>${choices.length?"":"<p>No inactive players available.</p>"}`:
      `<div data-identity>${identity(p)}</div>
      <h3>Player information</h3>
      <div class="inputs"><label class="wide">Player name *<input name="name" autocomplete="off" value="${e(p.name)}"></label>
        <label>Bats *<select name="bats">${opts(["","R","L","S"],p.bats||"")}</select></label>
        <label>Throws *<select name="throws">${opts(["","R","L"],p.throws||"")}</select></label></div>
      <h3>Global roster details</h3>
      <div class="inputs"><label>Jersey number<input name="number" inputmode="numeric" value="${e(p.number)}"></label>
      <label>Primary position *<select name="primaryPosition">${opts(["",...roles(p)],primary)}</select></label>
      <label>Roster status<select name="active">${opts(["Active","Inactive"],p.active?"Active":"Inactive")}</select></label></div>
      <fieldset><legend>Additional positions · select one or more</legend><div data-positions>${positions(p)}</div></fieldset>
      <p>Changes apply globally. Game records stay intact. Name and number changes can affect historical labels.</p>`}`;
  }
  function editorPanel(){
    const adding=!original;
    return `<dialog class="rmEdit" aria-labelledby="rmHeading"><div class="rmTop"><h2 id="rmHeading">${adding?"Add":"Edit"} Player</h2>
      <button data-rm="cancel" aria-label="Close editor">×</button></div>
      ${original?`<small>Existing player · Career records retained</small>`:""}
      <div class="fields" ${receipt?.sent?"inert":""}>${form(editor,adding)}</div>
      <div role="alert" tabindex="-1"></div>
      <div class="actions">${original?btn("toggle",editor.active?"Deactivate globally":"Reactivate globally"):""}${btn("cancel","Cancel")}
      ${returningTab?"":(adding?btn("another","Save & Add Another"):"")+btn("save",receipt?.sent?"Retry same ID":adding?"Save Player":"Save Changes","",true)}</div></dialog>`;
  }
  function list(){
    const all=members(),historic=history();
    const visible=all.filter(p=>(historic||status==="All"||p.active===(status==="Active")) &&
      (historic||filter==="All positions"||p.positions?.includes(filter)) &&
      (historic?p.name:[p.name,num(p),pos(p)].join(" ")).toLowerCase().includes(search.trim().toLowerCase()));
    const jersey=p=>num(p)==="–"?Infinity:Number(num(p));
    visible.sort((a,b)=>(historic||sort==="Player name"?0:jersey(a)-jersey(b))||a.name.localeCompare(b.name));
    const rows=visible.map(p=>{
      const url=deploymentBasePath()+VIEW_ROUTES.roster+"?"+new URLSearchParams({season:year,player:p.id});
      return `<section class="rmPlayer"><div class="rmNumber">${historic?"–":e(num(p))}</div>
        <h3>${e(p.name)}</h3><span>${historic?"–":e(pos(p))}</span>
        <span class="rmBt">${historic?"–":e(hand(p))}</span>
        ${historic?"<span>Recorded</span>":tag(p)}
        <div class="rmActions">${historic?"":btn("edit","Edit",p.id)}
          <a target="_blank" rel="noopener" href="${e(url)}">Profile ↗</a></div></section>`;
    }).join("");
    return `${!visible.length?"<p>No matching players.</p>":`<div class="rmPlayers ${layout}">
      ${layout==="list"?'<div class="rmLabels"><span>No.</span><span>Player</span><span>Positions</span><span>B/T</span><span>Status</span><span>Actions</span></div>':""}${rows}</div>`}
      <p>${visible.length} of ${all.length} players</p>`;
  }
  function markup(){
    const historic=history(),all=members(),active=all.filter(p=>p.active).length;
    const duplicateNumbers=historic?[]:[...new Set(all.filter(p=>p.active&&num(p)!=="–"&&all.some(x=>x.id!==p.id&&x.active&&num(x)===num(p))).map(num))];
    const positions=[...new Set(all.flatMap(x=>x.positions||[]))].sort();
    return `<div class="ccHero"><h1>Roster Management</h1><div class="rmTop">
      <select aria-label="Season" name="year">${opts(years(),year)}</select>
      ${btn("setup","Set Up Season")}${historic?"":btn("add","+ Add Player","",true)}</div></div>
      <div class="rmInfo">${historic?"Recorded participants only · Historical attributes unavailable":"Global roster · Season-specific setup pending approval"}
        <span>${historic?"":`${active} Active &nbsp; | &nbsp; ${all.length-active} Inactive &nbsp; | &nbsp; `}${all.length} Total</span></div>
      <div role="status" tabindex="-1">${e(notice||(publicHistoryStatus!=="ready"?(publicHistoryStatus==="loading"?"Loading shared data · local view":"Shared data unavailable · local view"):""))}</div>
      ${duplicateNumbers.length?`<p>Shared active jersey numbers · ${e(duplicateNumbers.join(", "))}. Check player IDs before changing numbers.</p>`:""}
      <div class="rmTools"><input type="search" aria-label="Search players" placeholder="Name or jersey number…" name="search" value="${e(search)}">
      ${historic?"":`<select aria-label="Player status" name="status">${opts(["Active","Inactive","All"],status)}</select>
        <select aria-label="Position" name="filter">${opts(["All positions",...positions],filter)}</select>
        <select aria-label="Sort by" name="sort">${opts(["Jersey number","Player name"],sort)}</select>`}
      <div class="rmTabs">${btn("grid","▦ Grid","",layout==="grid")}${btn("list","☷ List","",layout==="list")}</div></div>
      <div class="results">${list()}</div>${btn("legacy","Legacy roster editor")}${editor?editorPanel():""}`;
  }
  function draw(focus){
    if(!allowed())return;
    host().innerHTML=markup();
    root.querySelector(".workspace header span").textContent=year+" Season · Admin";
    const dialog=q(".rmEdit");
    if(dialog){
      dialog.oncancel=ev=>{ev.preventDefault();if(!busy&&discard()){clear();draw("[name=search]")}};
      dialog.showModal();
    }
    if(focus)q(focus)?.focus({preventScroll:true});
  }
  function updateCard(){
    q("[data-identity]").innerHTML=identity(editor);
    const toggle=q("[data-rm=toggle]");
    if(toggle)toggle.textContent=editor.active?"Deactivate globally":"Reactivate globally";
  }
  function error(text){
    const out=q('[role=alert]')||q('[role=status]');
    if(out){out.textContent=text;out.focus()}
  }
  function transaction(){
    if(base!==rosterStamp(state.roster)||(line!==JSON.stringify(state.lineup)))throw Error("Roster changed. Reopen this player.");
    const p=copy(editor);
    p.name=p.name.trim();
    if(p.primaryPosition&&!p.positions.includes(p.primaryPosition)&&JSON.stringify(p.positions)!==JSON.stringify(original?.positions))p.primaryPosition=p.positions[0];
    if(!original&&state.roster.some(item=>item.id===p.id))throw Error("Player ID conflict. Reopen Add Player.");
    const pool=state.roster;
    const issue=rosterEntryIssue(p,pool,original);
    if(issue)throw Error(issue);
    const peers=pool.filter(x=>x.id!==p.id);
    const match=peers.find(x=>rosterIdentityKey(p)&&rosterIdentityKey(x)===rosterIdentityKey(p));
    if(match)throw Error("Matching identity: "+match.name+" · "+match.id+". Select this player from the roster or return picker. Identical name and number cannot be safely separated.");
    if(original && playerIdAliasSet(p.id).size>1)throw Error("Shared name and number link multiple records. Review legacy identities before editing.");
    const same=peers.find(x=>x.id!==p.id && normalizeRosterIdentityText(x.name)===normalizeRosterIdentityText(p.name));
    if(same && original?.name!==p.name){
      if(!confirm("Possible match: "+same.name+" · "+same.id+". Cancel to select the existing player. Continue only for a distinct person."))throw Error("Choose the existing player or verify the distinct identity.");
    }
    if(original && original.active!==p.active && !confirm((p.active?"Reactivate ":"Deactivate ")+p.name+" globally for future selection"+"? Existing game history stays intact."))return;

    if(!requireAdminAccess("Admin sign-in required."))throw Error("Admin sign-in required.");
    if(!confirm("Save "+p.name+" to the global roster? This is not a season-only change."))return;
    const roster=state.roster.slice();
    let index=roster.findIndex(x=>x.id===p.id);
    const unchangedPositions=original && JSON.stringify(normalizePositions(original.positions))===JSON.stringify(p.positions);
    const primaryPosition=unchangedPositions||p.positions.includes(p.primaryPosition)?p.primaryPosition:p.positions[0];
    const player=index<0?{...makePlayer(p.id,p.name,p.number||"--",p.positions,p.bats,defaultPlayerGrades(),{throws:p.throws,primaryPosition}),active:p.active}:
      {...roster[index],...p,primaryPosition,number:original && num(original)===num(p)?original.number:p.number||"--"};
    if(index<0)index=roster.length;
    roster[index]=player;
    const lineup=state.lineup.slice();
    if(p.active&&(!original||!original.active)&&!lineup.includes(p.id))lineup.push(p.id);
    if(!p.active && lineup.includes(p.id))lineup.splice(lineup.indexOf(p.id),1);
    if(!lineup.length)throw Error("The legacy lineup must retain at least one player.");
    return {player,index,roster,lineup,line,before:base,after:rosterStamp(roster),email:supabaseAdminEmail};
  }
  async function save(another){
    if(busy||!allowed())return;
    try{
      receipt=receipt?.sent?receipt:transaction();
      if(!receipt)return;
      busy=true;host().inert=true;q("[role=status]").textContent="Saving player…";
      await persistClubPlayer(receipt,allowed);
      if(!allowed())return;
      if(status!=="All")status=receipt.player.active?"Active":"Inactive";
      clear();search="";filter="All positions";notice="Shared roster and local copy verified.";
      if(another)edit();else draw("[role=status]");
    }catch(err){
      if(!allowed())return;
      if(receipt?.sent){
        q(".fields").inert=true;
        q("[data-rm=save]").textContent="Retry same ID";
        for(const control of host().querySelectorAll("[data-rm=toggle],[data-rm=another]"))control.disabled=true;
      }
      q("[role=status]").textContent=receipt?.sent?"Check shared and local status before leaving. Retry uses the same player ID.":"";
      error(err.message);
    }finally{
      busy=false;
      if(host()){
        host().inert=false;
        if(another && !receipt)q("[name=name]")?.focus();
        else if(!editor)q("[role=status]")?.focus();
        else if(q("[role=alert]")?.textContent)q("[role=alert]").focus();
      }
    }
  }
  root.addEventListener("input",ev=>{
    const el=ev.target;
    if(!allowed()||busy||!host().contains(el))return;
    if(el.name==="search"){search=el.value;q(".results").innerHTML=list();return}
    if(!editor || !el.closest(".fields") || el.name==="existing" || receipt?.sent)return;
    if(el.name==="number")el.value=el.value.replace(/^#+/,"");
    if(el.name==="primaryPosition"){
      if(!el.value){el.value=editor.primaryPosition||editor.positions[0]||"";return}
      editor.primaryPosition=el.value;
      editor.positions=[el.value,...editor.positions.filter(v=>v!==el.value)];
      q("[data-positions]").innerHTML=positions(editor);
    }else editor[el.name]=el.name==="active"?el.value==="Active":el.value;
    setDirty(true);updateCard();
  });
  root.addEventListener("change",ev=>{
    const el=ev.target;
    if(!allowed()||busy||!host().contains(el))return;
    if(el.name==="filter"||el.name==="sort"){if(el.name==="sort")sort=el.value;else filter=el.value;q(".results").innerHTML=list()}
    if(el.name==="status"){status=el.value;q(".results").innerHTML=list()}
    if(el.name==="year"){
      if(!discard()){el.value=year;return}
      clear();filter="All positions";year=el.value;search="";status="Active";draw("[name=year]");
    }
    if(el.name==="existing" && el.value){
      if(!discard()){el.value="";return}
      const p=members().find(x=>x.id===el.value);
      if(p)edit(p,true);
    }
  });
  root.addEventListener("click",ev=>{
    const b=ev.target.closest("[data-rm]");
    if(!b||!allowed()||busy||!host().contains(b))return;
    const {rm:k,ref:id}=b.dataset;
    if(["exit","legacy","add","edit","cancel","setup"].includes(k)&&!discard())return;
    switch(k){
      case "grid":case "list":layout=k;draw("[data-rm="+k+"]");return;
      case "new":case "return":
        if(receipt?.sent||!discard())return;
        returningTab=k==="return";editor=blank();setDirty(false);
        return draw(returningTab?"[name=existing]":"[name=name]");
      case "setup":return error("Season Setup is available only in the local preview. Global records are unchanged.");
      case "exit":case "cancel":clear();draw("[name=search]");break;
      case "legacy":clear();legacy();break;
      case "add":if(!history())edit();break;
      case "edit":if(!history())edit(members().find(p=>p.id===id));break;
      case "pos":
        editor.positions=editor.positions.includes(id)?editor.positions.filter(x=>x!==id):[...editor.positions,id];
        if(!editor.primaryPosition && editor.positions.length){
          editor.primaryPosition=editor.positions[0];q("[name=primaryPosition]").value=editor.primaryPosition;
          q("[data-positions]").innerHTML=positions(editor);
        }
        updateCard();
        b.setAttribute("aria-pressed",String(editor.positions.includes(id)));setDirty(true);break;
      case "toggle":
        if(receipt?.sent)return;
        editor.active=!editor.active;
        q("[name=active]").value=editor.active?"Active":"Inactive";
        updateCard();setDirty(true);
        break;
      case "save":case "another":if(!history()&&editor)save(k==="another");break;
    }
  });
  return {open,locked:()=>busy,refresh:()=>{if(allowed()&&!busy&&!editor&&!host().contains(document.activeElement))draw()}};
}

function seasonalManager(options,{client,sourceYear:src,targetYear:dst}){
 if(!Number.isInteger(src)||dst!==src+1)throw Error('Invalid seasons')
 const clone=structuredClone,source=[],earlier=[],unknown=[],withdrawn=new Set(),listeners=new Set()
 const db={src,dst,source,members:[],live:src,rev:0,published:null,receipts:new Map()}
  const check=rows=>{
 const errors=[]
 for(const p of rows){
 if(!p.id||!p.name.trim()||rows.filter(q=>q.id===p.id).length!==1)errors.push([p.id,'Check identity'])
 if(!/^\d{0,2}$/.test(p.no))errors.push([p.id,'Use 0–99, 00 or blank'])
 if(!p.active&&p.eligible)errors.push([p.id,'Inactive player cannot score'])
 if(p.active&&p.no&&rows.some(q=>q.id!==p.id&&q.active&&p.no===q.no))errors.push([p.id,'Duplicate '+p.no+' · '+p.name])
 }
 return errors
 }
 function begin(blank=false){
 const candidates=clone(db.members).map(p=>({...p,locked:true,include:true,origin:'Already included'}))
 for(const p of [...source,...earlier,...unknown])if(!db.members.some(q=>q.id===p.id)){
 const provisional=source.includes(p),include=false
 candidates.push({...clone(p),include,origin:provisional?(p.active?'Provisional':'Inactive'):earlier.includes(p)?'Earlier returner':'Unverified',reviewed:include})
 }
 return {rev:db.rev,rows:candidates}
 }
 const notify=()=>{for(const f of listeners)f()}
 const project=rows=>rows.filter(r=>r.visible).map(({id,name,no,pos,active})=>({id,name,no,pos:[...pos],active}))
 const current=()=>!!db.published&&!withdrawn.size&&JSON.stringify(db.published.rows)===JSON.stringify(project(db.members))
 function diff(){
 const before=db.published?.rows||[],next=project(db.members)
 return [...new Set([...next,...before].map(p=>p.id))].flatMap(id=>{
 const a=before.find(p=>p.id===id),b=next.find(p=>p.id===id)
 if(!a)return [b.name+' · newly listed']
 if(!b)return [a.name+' · now hidden']
 const changed=Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>k==='no'?'jersey '+a.no+' → '+b.no:k==='active'?'status':k==='pos'?'positions':k)
 if(withdrawn.has(id))changed.push('relisting pending')
 return changed.length?[b.name+' · '+changed.join(', ')]:[]
 })
 }

 let busy=false,epoch=0,publicSource=[]
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args)
  if(error)throw Error(error.message==='stale roster'?'Stale roster. Review latest.':'Unable to verify request. Reopen and reconcile before retrying.')
  return data
 }
 const staff=(y,action_name='read',expected=null,operation=null,players=null)=>rpc('roster27_staff',{y,action_name,expected,operation,players})
 async function refresh(){
  const [prev,next]=await Promise.all([staff(src),staff(dst)])
  source.splice(0,source.length,...prev.members)
  earlier.splice(0,earlier.length,...next.earlier.filter(p=>!source.some(x=>x.id===p.id)))
  publicSource=rosterStatPlayerRows().map(p=>({id:p.id,name:p.name,no:String(p.number??''),pos:p.positions||[],active:p.active!==false}))
  db.members=next.members;db.rev=next.rev;db.live=Number(publicSeasonYear());db.unavailable=db.live===dst&&!next.available
  db.published=next.snapshot?{rows:next.snapshot.map(({id,name,no,pos,active})=>({id,name,no,pos,active}))}:null
  withdrawn.clear();next.withdrawn.forEach(id=>withdrawn.add(id));notify()
 }
 async function write(action,rev,id,rows){
  if(busy)throw Error('Save pending')
  busy=true
  const panel=options.root.querySelector("#rosterAdmin");if(panel)panel.inert=true
  try{
   let result
   try{result=await staff(dst,action,rev,id,rows)}
   catch(err){
    if(err.message.startsWith('Stale')||navigator.onLine===false)throw err
    // Recover a lost response by replaying the exact operation, never a new key.
    result=await staff(dst,action,rev,id,rows)
   }
   if(result.rev!==rev+1)throw Error('Reconcile save')
   await refresh()
   window.dispatchEvent(new Event("oakmont-roster-commit"))
  }finally{busy=false;if(panel)panel.inert=false}
 }
 Object.assign(db,{begin,check,current,diff,observe:f=>listeners.add(f),lookup:id=>[...source,...earlier,...db.members].find(p=>p.id===id),
 publicRows:y=>y===src?publicSource:y!==dst||db.unavailable?[]:db.published?.rows.filter(p=>!withdrawn.has(p.id))||[],
 submit:(id,rev,rows)=>write('save',rev,id,rows),publish:rev=>write('publish',rev,crypto.randomUUID(),project(db.members))})
 const ui=seasonalView(options,db)
 return {locked:()=>busy||ui.locked(),refresh:ui.refresh,open(){
  const seq=++epoch
  queueMicrotask(async()=>{
   const node=options.root.querySelector('[data-season-loading]')
   if(!node)return
   try{await refresh();if(seq===epoch&&node.isConnected)node.outerHTML=ui.open()}
   catch{node.textContent='Seasonal roster unavailable. Check access and connectivity.'}
  })
  return '<div id="rosterAdmin" data-season-loading role="status"><input type="hidden" name="year" value="'+src+'">Checking seasonal roster…</div>'
 }}
}

function seasonalView({root,setDirty},db){
 const S=db.src,T=db.dst,clone=structuredClone
 const host=()=>root.querySelector('#rosterAdmin'),q=s=>host()?.querySelector(s)
 const e=s=>escapeHtml(String(s??'')), no=p=>p.no||'–', pos=p=>p.pos.join(' / ')||'–'
 const button=(k,label,gold=false,disabled=false)=>`<button type="button" data-act="${k}" class="${gold?'gold':''}" ${disabled?'disabled':''}>${e(label)}</button>`
 const seasonPlayers=y=>y===S?db.source:db.members
 let modalDirty=false;let page='dash',year=S,tx,filter='',issue='',notice='',layout='grid',edit,previewRev,op,uncertain=false
 const selected=()=>tx.rows.filter(p=>p.include)
 const clean=p=>({id:p.id,name:p.name,no:p.no,pos:p.pos,bats:p.bats||"",throws:p.throws||"",active:p.active,eligible:p.eligible,visible:p.visible})
 const candidates=()=>selected().map(clean)
 const summary=rows=>`${rows.length} total · ${rows.filter(p=>p.eligible).length} eligible · ${rows.filter(p=>p.visible).length} listed · ${rows.filter(p=>!p.active).length} inactive`
 const match=p=>[p.name,p.no,p.id].some(v=>v.toLowerCase().includes(filter.trim().toLowerCase()))
 const search=()=>`<input type="search" id="findMember" aria-label="Search by name, jersey or ID" value="${e(filter)}" placeholder="Name, number or ID…">`
 function head(label,actions=''){
 return `<div class="ccHero"><h1 tabindex="-1">${label}</h1><div class="rmTop">${actions}</div></div><div class="rmInfo"><span>${db.live} public</span>2026 provisional · QA only</div>`
 }
 function cards(rows,staff=false){
 return `<div class="rmPlayers ${layout}">`+rows.filter(match).map(p=>`<section class="rmPlayer" data-id="${p.id}"><div class="rmNumber">${e(no(p))}</div><h3>${e(p.name)}</h3><span>${e(pos(p))}</span><span>${staff?(p.eligible?'Eligible':'Ineligible')+' · '+(p.visible?'Listed':'Hidden'):' '}</span><span class="flag ${p.active?'':'off'}">${p.active?'Active':'Inactive'}</span><div class="rmActions">${staff&&year===T?button('edit:'+p.id,'Edit'):''}</div></section>`).join('')+'</div>'
 }
 const stale=()=>db.published&&!db.current()
 function dashboard(){
 const rows=seasonPlayers(year),has=db.rev>0
 return head('Roster Management',`<select aria-label="Roster season" name="year">${[S,T].map(y=>`<option ${year===y?'selected':''}>${y}</option>`).join('')}</select>`+button('setup',has?'Add to '+T:'Set Up '+T,true))+
 `<div role="status">${e(notice)}</div><div class="banner"><div><b>${year} · ${year===S?(db.live===S?'Current':'Historical'):!has?'Prepared':stale()?'Changes need review':db.current()?'Published snapshot':'Private roster'}</b><span class="sub">${summary(rows)}</span></div><div class="actions">${button('current','View Current Public Roster')}${has?button('preview','Preview '+T+' Roster'):''}</div></div>
 ${stale()?`<div class="alert" role="alert">${db.live===T&&!db.unavailable?'Public values remain as published except withdrawals. Review to update.':'Review and republish before using '+T+'.'}<br>${e(db.diff().join(' · '))}</div>`:''}

 ${rows.length?`<div class="rmTools">${search()}<div class="rmTabs">${button('grid','Grid',layout==='grid')}${button('list','List',layout==='list')}</div></div><div id="results">${cards(rows,true)}</div>`:'<p>Build a private roster from verified members or start blank.</p>'}`
 }
 function publicResults(rows){
 return !rows.length?'<h2>Roster coming soon</h2>':rows.some(match)?cards(rows):'<p role="status">No matching public players</p>'
 }
 function countPublic(rows){
 return rows.length+' listed · '+rows.filter(p=>p.active).length+' publicly active'+(filter.trim()?' · '+rows.filter(match).length+' matches':'')
 }
 function refreshPublic(){
 if(page!=='current'||!q('#publicResults'))return
 const rows=db.publicRows(db.live),results=q('#publicResults')
 const next=document.createElement('div')
 next.innerHTML=publicResults(rows)
 const list=results.querySelector('.rmPlayers'),fresh=next.querySelector('.rmPlayers')
 const focus=document.activeElement
 if(list&&fresh){
 const byId=new Map([...list.children].map(node=>[node.dataset.id,node]))
 const desired=[...fresh.children]
 const ids=new Set(desired.map(n=>n.dataset.id))
 for(const [id,node] of byId)if(!ids.has(id))node.remove()
 desired.forEach((node,i)=>{
 const kept=byId.get(node.dataset.id)
 if(kept&&kept.isEqualNode(node)&&kept===list.children[i])return
 if(kept)kept.remove()
 list.insertBefore(node,list.children[i]||null)
 })
 }else results.replaceChildren(...next.childNodes)
 const summary=q('#publicTotal')
 if(summary.textContent!==countPublic(rows))summary.textContent=countPublic(rows)
 if(results.dataset.year!==String(db.live)){
 results.dataset.year=db.live
 q('.banner b').textContent=db.live+' · Public roster'
 q('.rmInfo span').textContent=''+db.live+' public'
 root.querySelector('.workspace header>span').textContent='Season · '+db.live
 }
 if(focus&&!focus.isConnected&&!document.querySelector('#labDirect[open]'))q('#findMember').focus({preventScroll:true})
 }
 db.observe(refreshPublic)
 function preview(){
 const proposed=page==='preview',rows=proposed?db.members.filter(p=>p.visible):db.publicRows(db.live)
 if(!proposed)return head('Current Public Roster',button('return','Back to staff'))+
 `<div class="banner"><div><b>${db.live} · Public roster</b><span class="sub" id="publicTotal" aria-live="polite">${countPublic(rows)}</span></div></div>
 <div class="rmTools">${search()}<div class="rmTabs">${button('grid','Grid',layout==='grid')}${button('list','List',layout==='list')}</div></div>
 <div id="publicResults" data-year="${db.live}">${publicResults(rows)}</div>`
 return head(proposed?'Preview '+T+' Roster':'Current Public Roster',button('return','Back to staff'))+
 `<div class="banner"><div><b>${proposed?'Proposed · staff only':db.live+' · Public roster'}</b><span class="sub">${rows.length} listed · ${rows.filter(p=>p.active).length} publicly active</span></div>${proposed?button('publish',db.current()?'Snapshot published':'Publish reviewed snapshot',true,db.current()):''}</div>${proposed&&stale()?`<p class="alert">Changes since publication · ${e(db.diff().join(' · '))}</p>`:''}${rows.length?cards(rows):'<h2>Roster coming soon</h2>'}`
 }
 function row(p){
 const review=page==='review',disabled=review||p.locked||!p.include
 const before=db.lookup(p.id)
 const check=(k,text,off)=>`<label><input type="checkbox" data-k="${k}" aria-label="${text} ${e(p.name)}" ${off?'disabled':''} ${p[k]?'checked':''}>${text}</label>`
 const name=`<div><strong>${e(p.name)}</strong><small>${e(p.origin)} · ID ${p.id.slice(0,6)}${before?' · '+e(no(before))+' '+e(pos(before)):''}</small></div>`
 const prev=before?`<small>${before.active?'Active':'Inactive'} · ${before.eligible?'Eligible':'Ineligible'} · ${before.visible?'Listed':'Hidden'}</small>`:''
 const cell=(label,x)=>`<div><span class="mobile">${label}</span>${x}</div>`
 return `<div class="line ${p.include?'':'omitted'}" data-id="${p.id}">
 ${review?name.replace('</div>',prev+'</div>'):`<label><input type="checkbox" data-k="include" aria-label="Select ${e(p.name)}" ${p.locked?'disabled':''} ${p.include?'checked':''}>${name}</label>`}
 ${review?cell('No.',e(no(p)))+cell('Positions',e(pos(p)))+cell('Status',p.active?'Active':'Inactive')+cell('Scoring',p.eligible?'Eligible':'Ineligible')+cell('Public',p.visible?'Listed':'Hidden'):
 cell('No.',`<input data-k="no" aria-label="Number ${e(p.name)}" inputmode="numeric" value="${e(p.no)}" ${disabled?'disabled':''}>`)+
 cell('Positions',button('pos:'+p.id,pos(p),false,disabled))+
 cell('Status',`<select data-k="active" aria-label="Status ${e(p.name)}" ${disabled?'disabled':''}><option>Active</option><option ${p.active?'':'selected'}>Inactive</option></select>`)+check('eligible','Eligible',disabled||!p.active)+check('visible','Listed',disabled)}
 <div class="rowError"></div></div>`
 }
 function lines(){
 const list=page==='review'?selected():tx.rows.filter(match)
 return '<div class="line labels"><span>Player · prior details</span><span>No.</span><span>Positions</span><span>Status</span><span>Scoring</span><span>Public</span></div>'+list.map(row).join('')+(list.length?'':'<p>No matching players</p>')
 }
 function wizard(){
 const review=page==='review',rows=selected(),omitted=tx.rows.filter(p=>!p.include&&db.source.some(q=>q.id===p.id))
 return head(T+' Roster',button('cancel','Cancel setup',false,uncertain))+
 `<div class="steps">${['Build Roster','Review & Confirm'].map((name,i)=>`<div ${+review===i?'class="on" aria-current="step"':''}><i>${i+1}</i>${name}</div>`).join('')}</div>`+
 (review?`<div class="banner"><div><b>${rows.filter(p=>!p.locked&&p.origin!=='New').length} returning · ${rows.filter(p=>p.origin==='New').length} new · ${rows.filter(p=>p.locked).length} already included · ${omitted.length} omitted</b><span class="sub">${summary(rows)}</span><span class="sub">Omitted from ${S}: ${e(omitted.map(p=>p.name).join(', ')||'None')}</span></div></div>`:
 `<div class="rmTools">${search()}${button('visible','Select Visible')}${button('blank','Start blank')}${button('add','+ Add Player',true)}</div>
 <p class="sub">2026 is provisional for QA. No automatic selections. Select Visible adds active non-coaches only. Review others individually. Already included players stay protected. Eligible controls scoring. Listed controls publication.</p>`)+
 `<div class="panel">${lines()}</div><div class="dock"><div role="alert" id="issues"></div><div class="bar">${review?button('back','Back',false,uncertain):''}<b id="count" aria-live="polite"></b>${button('forward',review?uncertain?'Verify save':'Confirm '+T+' Roster':'Review & Confirm',true)}</div></div>`
 }
 function validate(){
 const errors=db.check(candidates())
 for(const el of host().querySelectorAll('.line[data-id]')){
 const msg=errors.find(([id])=>id===el.dataset.id)?.[1]
 el.classList.toggle('invalid',!!msg);el.querySelector('.rowError').textContent=msg||''
 el.querySelector('[data-k=no]')?.setAttribute('aria-invalid',String(!!msg))
 }
 q('#count').textContent=selected().length+' selected'
 q('#issues').innerHTML=issue?e(issue):errors.length?`${errors.length} issues · ${e(errors.slice(0,2).map(x=>x[1]).join(" · "))} ${button('jump','Jump to issue')}`:''
 q('[data-act=forward]').disabled=page==='review'&&!!errors.length||!selected().length||!!tx.rev&&selected().every(p=>p.locked)
 }
 function draw(reset=true){
 if(!host())return
 const wizardOpen=['build','review'].includes(page)
 setDirty(wizardOpen);if(page==='preview')previewRev=db.rev
 host().innerHTML=(wizardOpen?wizard():page==='dash'?dashboard():preview())+'<dialog aria-labelledby="rTitle" id="memberDialog"></dialog>'
 root.querySelector('.workspace header>span').textContent='Season · '+(wizardOpen||page==='preview'?T:page==='current'?db.live:year)
 if(wizardOpen)validate()
 if(reset){root.scrollTop=0;q('h1').focus({preventScroll:true})}
 }
 function navigate(to){filter=notice=issue='';page=to;draw()}
 function ask(title,body,label,yes,cancel=()=>{}){
 const d=q('#memberDialog');d.oncancel=null;d.oninput=null
 d.innerHTML=`<h2 id="rTitle">${title}</h2><p>${e(body)}</p><form method="dialog"><button value="cancel">Go back</button><button class="gold" value="ok">${label}</button></form>`
 d.returnValue='';d.onclose=()=>d.returnValue==='ok'?yes():cancel();d.showModal()
 }
 function focusRow(id,k='include'){
 let control=q(`[data-id="${id}"] [data-k="${k}"]`)||q(`[data-id="${id}"]`)
 if(control?.disabled)control=control.closest(".line");if(control){control.tabIndex=control.matches('input,select')?0:-1;control.focus();control.scrollIntoView({block:'center'})}
 }
 function refreshRows(){q('.panel').innerHTML=lines();validate()}

 function editor(id,kind){
 const individual=kind==='edit',add=kind==='add',d=q('#memberDialog')
 const original=individual?db.members.find(p=>p.id===id):add?null:tx.rows.find(p=>p.id===id)
 const p=clone(original||{id:crypto.randomUUID(),name:'',no:'',pos:[],active:true,eligible:false,visible:false,origin:'New',include:true})
 const revision=db.rev,positions=['P','C','1B','2B','3B','SS','LF','CF','RF','OF','IF','INF','DH','UTL','UT','COACH']
 modalDirty=false;d.onclose=null;d.oninput=()=>modalDirty=true;d.oncancel=ev=>{if(modalDirty&&!confirm('Discard unsaved player edits?'))ev.preventDefault()}
 d.innerHTML=`<h2 id="rTitle">${add?'Add player':individual?'Edit '+T+' membership':'Choose positions'}</h2>
 ${add?'<label>Find existing identity or enter a new name<input id="who" autocomplete="off" maxlength="60"></label><div id="matches"></div>':'<p>'+e(p.name)+' · '+e(p.id.slice(0,6))+'</p>'}
 ${kind==='pos'?'':`<label>Jersey number<input id="num" value="${e(p.no)}" inputmode="numeric"></label>${add?'<div class="hands"><label>Bats<select id="bats"><option value="">Unknown</option><option>R</option><option>L</option><option>S</option></select></label><label>Throws<select id="throws"><option value="">Unknown</option><option>R</option><option>L</option></select></label></div>':''}<div class="switches">${['active','eligible','visible'].map((k,i)=>`<label><input type="checkbox" id="${k}" ${p[k]?'checked':''} ${k==='eligible'&&!p.active?'disabled':''}>${['Active','Eligible for scoring','Listed publicly'][i]}</label>`).join('')}</div>`}
 <fieldset><legend>Positions · first is primary</legend><div data-positions>${positions.map(v=>`<button data-role="${v}" aria-pressed="${p.pos.includes(v)}">${v}</button>`).join('')}</div><output></output></fieldset>
 <div role="alert"></div><div class="actions"><button id="dismiss">Cancel</button>${add?'<button id="another">Save & Add Another</button>':''}<button id="apply" class="gold">${add?'Add to draft':individual?'Save privately':'Apply positions'}</button></div>`
 const el=s=>d.querySelector(s),warn=t=>el('[role=alert]').textContent=t
 const show=()=>el('output').textContent=pos(p)
 show()
 el('#dismiss').onclick=()=>{if(!modalDirty||confirm('Discard unsaved player edits?'))d.close()}
 d.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{
 modalDirty=true;const v=b.dataset.role;p.pos=p.pos.includes(v)?p.pos.filter(x=>x!==v):[...p.pos,v];b.setAttribute('aria-pressed',p.pos.includes(v));show()
 })
 if(add)el('#who').oninput=()=>{
 const v=el('#who').value.trim().toLowerCase()
 const hits=tx.rows.filter(x=>v&&(x.name.toLowerCase().includes(v)||x.id===v))
 el('#matches').innerHTML=hits.map(x=>`<button data-pick="${x.id}">${e(x.name)} · ${x.id.slice(0,6)} · ${e(no(x))} · ${e(pos(x))} · ${x.include?'Included':x.origin}</button>`).join('')+
 (hits.some(x=>x.name.toLowerCase()===v)?'<label><input id="distinct" type="checkbox">I verified this is a different person</label>':'')
 el('#matches').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 const x=tx.rows.find(t=>t.id===b.dataset.pick)
 if(!x.include&&!confirm('Include '+x.name+' ('+x.id+') after reviewing their identity and season status?'))return
 x.include=true;filter='';d.close();draw(false);focusRow(x.id,x.locked?'include':'no')
 })
 }
 if(el('#active'))el('#active').onchange=()=>{
 const on=el('#active').checked
 el('#eligible').disabled=!on
 el('#eligible').checked=on&&confirm('Restore scoring eligibility? Cancel leaves this active player ineligible.')
 }
 if(add)el('#another').onclick=()=>save(true);el('#apply').onclick=()=>save(false);async function save(another){
 if(kind==='pos'){original.pos=p.pos;d.close();refreshRows();focusRow(id,'no');return}
 if(add){
 p.name=el('#who').value.trim();p.bats=el('#bats').value;p.throws=el('#throws').value
 if(!p.name||el('#distinct')&&!el('#distinct').checked)return warn('Choose an identity or confirm a different person.')
 }
 p.no=el('#num').value.trim()
 for(const k of ['active','eligible','visible'])p[k]=el('#'+k).checked
 if(!/^\d{0,2}$/.test(p.no))return warn('Use one or two digits, or leave blank.')
 if(add){tx.rows.unshift(p);filter='';d.close();draw(false);if(another)editor(null,'add');else focusRow(p.id,'no');return}
 const rows=db.members.map(x=>x.id===id?p:x),errors=db.check(rows)
 if(errors.length)return warn(errors.map(x=>x[1]).join(' · '))
 try{await db.submit(crypto.randomUUID(),revision,rows)}catch(error){return warn(error.message)}
 d.close();notice=original.visible&&!p.visible?'Unlisted immediately. Other public profiles are unchanged.':'Private roster updated.';draw()
 }
 d.showModal()
 }
 root.addEventListener('input',ev=>{
 const t=ev.target;if(!host()?.contains(t))return
 if(t.id==='findMember'){
 filter=t.value
 if(page==='current')refreshPublic();else if(page==='build')refreshRows();else q('#results').innerHTML=cards(seasonPlayers(year),true)
 return
 }
 if(t.dataset.k==='no'){
 tx.rows.find(p=>p.id===t.closest('.line').dataset.id).no=t.value.trim();issue='';validate()
 }
 })
 root.addEventListener('change',ev=>{
 const t=ev.target;if(!host()?.contains(t))return
 if(t.name==='year'){year=+t.value;navigate('dash');return}
 const k=t.dataset.k;if(!k||k==='no')return
 const p=tx.rows.find(x=>x.id===t.closest('.line').dataset.id)
 if(p.locked)return
 if(k==='include'&&t.checked&&!['Returning','New'].includes(p.origin)&&!confirm('Review '+p.origin+' · '+p.name+'. Include this identity for '+T+'?')){t.checked=false;return}
 if(k==='active'){
 p.active=t.value==='Active'
 p.eligible=p.active&&confirm('Restore scoring eligibility? Cancel keeps this player active but ineligible.')
 }else p[k]=t.checked
 issue='';refreshRows();focusRow(p.id,k)
 })
 root.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-act]');if(!b||!host()?.contains(b)||!isAdminMode())return
 const [k,id]=b.dataset.act.split(':')
 if(k==='setup'){tx=db.begin();op=crypto.randomUUID();uncertain=false;navigate('build')}
 if(k==='cancel')ask('Cancel setup?','Discard the draft? Existing memberships stay unchanged.','Discard draft',()=>{tx=null;navigate('dash')})
 if(k==='blank')ask('Start blank?','Reset draft additions and edits. Already included players remain.','Start blank',()=>{tx=db.begin(true);navigate('build')})
 if(k==='visible'){for(const p of tx.rows)if(match(p)&&p.origin==='Provisional'&&!p.pos.includes('COACH'))p.include=true;refreshRows()}
 if(k==='jump'){const pair=db.check(candidates())[0];if(!pair)return;filter='';if(q('#findMember'))q('#findMember').value='';refreshRows();focusRow(pair[0],'no')}
 if(k==='back')navigate('build')
 if(k==='forward'){
 if(b.disabled)return
 if(page==='build'){navigate('review');return}
 try{
 if(tx.rows.some(x=>x.locked&&!x.include)||db.check(candidates()).length)throw Error('Review conflicts first.')
 if(uncertain&&!db.receipts.has(op))throw Error('Unknown save. Stop for review.')
 await db.submit(op,tx.rev,candidates());year=T;tx=null;uncertain=false;filter='';page='dash'
 notice='Confirmed privately. No website or dues changes.';draw()
 }catch(err){issue=err.message;uncertain=!!db.receipts.has(op);draw(false)}
 }
 if(['grid','list'].includes(k)){layout=k;draw(false)}
 if(['pos','edit','add'].includes(k))editor(id,k)
 if(['current','preview'].includes(k))navigate(k)
 if(k==='return')navigate('dash')
 if(k==='publish')ask('Publish this snapshot?','Only the reviewed, listed players may appear. The public season will not switch.','Publish snapshot',async()=>{
 try{await db.publish(previewRev);navigate('dash')}catch(error){navigate('dash');q('[role=status]').textContent=error.message}
 })
 })
 return {locked:()=>uncertain&&!!host(),refresh(){},open(){
 page='dash';filter=notice=issue='';tx=null;setDirty(false)
 return '<div id="rosterAdmin">'+dashboard()+'<dialog aria-labelledby="rTitle" id="memberDialog"></dialog></div>'
 }}
}





;
// ---- finance-journal.js
// QA only. Keep this adapter outside the scorebook state, sync queue and offline caches.
window.FinanceJournal=(()=>{
  const cfg=window.ScorebookSupabase;
  const enabled=cfg?.environment==="qa"&&cfg.url==="https://unconfigured.invalid"&&(location.origin==="https://disabled.invalid"&&location.pathname.startsWith("/jan15-isolated/"));
  const cents=value=>{
    const raw=String(value??0);
    if(!/^-?\d{1,9}(\.\d{1,2})?$/.test(raw))throw Error("Use amounts with up to two decimal places.");
    return Math.round(Number(raw)*100);
  };
  const rates=["leagueFees","playoffFees","umpireRate","jerseyPrice"];
  const convert=(charges,fn)=>Object.fromEntries([...rates.map(k=>[k,fn(charges[k])]),
    ["jerseyCount",Number(charges.jerseyCount)],["umpireGames",Number(charges.umpireGames)]]);
  function encode(p){
    return {charges:convert(p.charges,cents),notes:p.notes||"",
      customFees:p.customFees.map(({id,label,amount})=>({id,label,amount:cents(amount)})),
      players:p.players.map(({playerId,name,number,included,adjustment,notes})=>({
        playerId,name,number,included,adjustment:cents(adjustment),notes:notes||""}))};
  }
  function allocate(p){
    const data=encode(p),c=data.charges;
    if(![c.umpireGames,c.jerseyCount].every(x=>Number.isInteger(x)&&x>=0&&x<=10000))throw Error("Check quantities.");
    const budget=c.leagueFees+c.playoffFees+c.umpireRate*c.umpireGames+c.jerseyPrice*c.jerseyCount+
      data.customFees.reduce((n,f)=>n+f.amount,0);
    const ids=p.players.filter(x=>x.included).map(x=>x.playerId).sort();
    const split=new Map(ids.map((key,i)=>[key,Math.floor(budget/ids.length)+Number(i<budget%ids.length)]));
    return p.players.map(player=>({...player,base:(split.get(player.playerId)||0)/100}));
  }
  function decode({season,revision,frozen,plan,activity}){
    const voids=new Map(activity.filter(t=>t.reverses).map(t=>[t.reverses,t]));
    const corrected=new Map(activity.filter(t=>t.replaces).map(t=>[t.replaces,t.request_id]));
    const players=plan.players.map(p=>({...p,adjustment:p.adjustment/100,base:p.base/100,paid:0}));
    const transactions=[];
    for(const t of activity){
      const a=t.payload,owner=players.find(p=>p.playerId===t.player_id),cancel=voids.get(t.request_id);
      const common={id:t.request_id,date:a.date,method:a.method,label:a.label,notes:a.notes,category:a.category,
        playerId:t.player_id,playerName:owner?.name,payee:a.payee,operation:t.action,split:!!(t.dues&&t.cash_extra),
        voided:!!cancel,reason:cancel?.payload.reason,corrected:corrected.get(t.request_id),replaces:t.replaces};
      if(t.reverses){
        transactions.push({...common,date:t.recorded_at.slice(0,10),type:"Reversal",target:t.reverses,label:a.reason,amount:0});
        continue;
      }
      if(t.dues){
        if(!cancel)owner.paid=(cents(owner.paid)+t.dues)/100;
        transactions.push({...common,type:"player-payment",amount:t.dues/100});
      }
      if(t.cash_extra||t.purchase)transactions.push({...common,type:"player-contribution",kind:t.purchase?"purchase":"cash",amount:(t.cash_extra+t.purchase)/100});
      if(t.expense)transactions.push({...common,type:"team-expense",amount:t.expense/100});
    }
    const out={season:String(season),revision,frozen,exact:true,charges:convert(plan.charges,n=>Number(n)/100),
      customFees:plan.customFees.map(f=>({...f,amount:f.amount/100})),notes:plan.notes||"",players,transactions,expensePayments:[]};
    if(allocate(out).some((p,i)=>p.base!==players[i].base))throw Error("Unexpected allocation. Reconcile before editing.");
    return out;
  }
  function blank(season){
    return {season,revision:0,exact:true,charges:defaultFinanceCharges(),notes:"",players:[],transactions:[],expensePayments:[],customFees:[]};
  }
  async function call(name,params={}){
    if(!enabled||!navigator.onLine)throw Error("Connect to QA.");
    const client=cfg.getClient();
    const {data,error}=await client.rpc("finance020_"+name,params).abortSignal(AbortSignal.timeout(18000));
    if(error){
      if(error.code==="42501")throw Error("Administrator session expired.");
      if(error.code==="P0001")throw Error(error.message);
      throw Error("QA did not confirm this operation. Refresh to reconcile.");
    }
    return {plans:data.plans.map(decode),roster:data.roster};
  }
  // A retry reuses the same UUID. A different operation must first refresh the season.
  function session(){
    let pending;
    return {
      async read(){const data=await call("read");pending=null;return data},
      async save(plan,operation,details){
        const request={y:Number(plan.season),expected:plan.revision,operation,details};
        const signature=JSON.stringify(request);
        if(pending&&pending.signature!==signature)throw Error("Refresh to reconcile the previous request before changing it.");
        pending??={signature,token:crypto.randomUUID()};
        try{
          const data=await call("save",{...request,token:pending.token});
          pending=null;return data;
        }catch(error){
          if(!/did not confirm|timeout|abort|network|fetch/i.test(error.message))pending=null;
          throw error;
        }
      }
    };
  }
  return {enabled,cents,allocate,encode,decode,blank,session};
})();

;
// ---- club-finance.js
// Finance V2. Separate exact-cent QA journal and isolated legacy comparison lab.
function financeViewModel(plan){
  const active=plan.transactions.filter(t=>!t.voided&&!t.target);
  const summary=calculateFinancialPlanSummary({...plan,transactions:active});
  if(plan.exact){
    const allocated=window.FinanceJournal.allocate(plan);
    summary.playerRows=summary.playerRows.map((p,i)=>{
      const base=allocated[i].base,owed=Number((base+p.adjustment).toFixed(2));
      const balance=Math.max(0,Number((owed-p.paid).toFixed(2)));
      return {...p,base,owed,balance,status:owed<=0?"No charge":!balance?"Paid":p.paid?"Partial":"Due"};
    });
    for(const [key,field] of [["expectedTotal","owed"],["outstandingTotal","balance"],["paidTotal","paid"],["sharedTotal","base"]])
      summary[key]=summary.playerRows.reduce((n,p)=>n+Math.round(p[field]*100),0)/100;
  }
  const history=[...plan.transactions,...plan.expensePayments.filter(x=>x.amount>0).map(x=>({...x,type:"team-expense",legacy:true}))]
    .sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
  const extras=active.filter(x=>x.type==="player-contribution");
  const sum=rows=>plan.exact?rows.reduce((n,x)=>n+window.FinanceJournal.cents(x.amount),0)/100:rows.reduce((total,x)=>total+financeNumber(x.amount),0);
  const cash=sum(extras.filter(x=>x.kind==="cash")),support=sum(extras.filter(x=>x.kind==="purchase"));
  const unknown=sum(extras.filter(x=>!["cash","purchase"].includes(x.kind)));
  if(plan.exact)summary.expensesPaidTotal=sum(active.filter(t=>t.type==="team-expense"));
  const movement=summary.paidTotal+cash-summary.expensesPaidTotal;
  const net=plan.exact?Number(movement.toFixed(2)):movement;
  const status=r=>r.included&&r.kind==="Exempt"?"Exempt":!r.included?"Excluded":r.status==="Due"?"Unpaid":r.status==="Paid"?"Paid in full":r.status==="No charge"?"No charge":r.status;
  const players=summary.playerRows.map(r=>({...r,display:status(r),review:r.paid-r.owed>.005||(!r.included&&(r.paid>0||r.owed>0))}));
  return {...summary,players,history,net,cash,support,unknown};
}
function financeSafeCell(value){
  const text=String(value??"");
  return financeCsvCell(typeof value==="string"&&/^[\s\uFEFF]*[=+@-]/.test(text)?"'"+text:text);
}
window.createClubFinance=function({root,setDirty,discard,leave,legacy}){
  const demo=location.origin==="http://127.0.0.1:4746"&&typeof window.financeSamples==="function";
  const journal=window.FinanceJournal,live=!demo&&journal?.enabled;
  let api,roster=[],busy=false,replaceId=null,legacyPlans=[];
  const writable=()=>demo||live&&!plan?.frozen;
  const tabs=["Overview","Season Planner","Player Dues","Transactions"],statuses=["Paid in full","Partial","Unpaid","Excluded"];
  const types={"player-payment":"Payment","team-expense":"Expense","player-contribution":"Contribution"};
  const e=x=>escapeHtml(String(x??"")),cash=x=>Number(x).toLocaleString("en-US",{style:"currency",currency:"USD"});
  const id=()=>crypto.randomUUID(),copy=structuredClone;
  const host=()=>root.querySelector("#fin"),q=s=>host()?.querySelector(s);
  const button=(action,label,value="",cls="")=>`<button type="button" class="${cls}" data-fin="${action}" data-value="${e(value)}">${label}</button>`;
  const opt=(k,label,v)=>`<option value="${e(k)}" ${k===v?"selected":""}>${e(label)}</option>`;
  const options=(list,v)=>list.map(k=>opt(k,k,v)).join("");
  const line=(k,v)=>`<div class="fLine"><span>${e(k)}</span><b>${e(v)}</b></div>`;
  const field=(k,label,value="",type="text")=>`<label>${label}<input name="${k}" type="${type}" value="${e(value)}"></label>`;
  const money=(k,label,value="")=>`<label>${label}<input name="${k}" inputmode="decimal" value="${e(value)}"></label>`;
  const select=(k,label,html)=>`<label>${label}<select name="${k}">${html}</select></label>`;
  const metrics=items=>`<div class="fMetrics">${items.map(([label,val,key])=>button(key?"status":"tab",`<span>${label}</span><b>${val}</b>`,key||({"Season budget":1,"Dues collected":2,"Outstanding dues":2}[label]??3))).join("")}</div>`;
  const allowed=()=>isAdminMode()&&(demo||!!(navigator.onLine&&email&&email===supabaseAdminEmail));
  let plans=[],year,tab=0,plan,s,draft,version=0,email="",focus,overlay=null,notice="",dirty=false,edit=false;
  let filter={},samples,baseline,unsubscribe;
  const blocked="This view is read only. Verify QA administrator access and reconnect.";
  const set=(value)=>{dirty=value;setDirty(value||edit)};
  function close(){
    picked.clear();query="";savedDraft=null;api=null;roster=[];legacyPlans=[];replaceId=null;busy=false;root.inert=false;filter={};notice="";version++;unsubscribe?.();unsubscribe=null;plans=[];draft=plan=s=baseline=overlay=focus=null;email="";edit=false;dirty=false;
    root.querySelector("aside")?.removeAttribute("inert");
    if(root.open&&host())setDirty(false);
  }
  async function verify(){
    if(demo)return;
    if(!navigator.onLine||!supabaseAdminEmail)throw Error("Online QA administrator sign-in required.");
    const user=(await supabaseStorage.getClient().auth.getUser()).data.user;
    if(!user?.email||user.email.toLowerCase()!==supabaseAdminEmail.toLowerCase()||!(await supabaseStorage.isAdminEmail(user.email)).data)
      throw Error("Administrator verification failed.");
  }
  function open(){
    tab=0;filter={};grid=true;notice="";year=financePlannerSeason||defaultFinanceSeason();
    queueMicrotask(load);
    return '<div id="fin" aria-live="polite">Loading finance…</div>';
  }
  async function load(){
    const token=++version;
    if(!host())return;
    host().innerHTML="<p>Loading finance…</p>";
    const previousEmail=supabaseAdminEmail;
    try{
      await verify();
      if(token!==version||!host()||previousEmail!==supabaseAdminEmail)return;
      if(live)api=journal.session();
      const shared=live?await api.read():null;
      const result=demo?{data:samples??=window.financeSamples()}:live?{data:shared.plans}:await supabaseStorage.fetchFinancialPlans();
      if(token!==version||!host()||!isAdminMode())return;
      if(result.error||result.missingTable)throw Error("Shared season plans unavailable in QA. No changes made.");
      if(!demo&&(previousEmail!==supabaseAdminEmail||!navigator.onLine))throw Error();
      email=supabaseAdminEmail;
      if(!demo&&!unsubscribe){
        const listener=supabaseStorage.getClient().auth.onAuthStateChange((event,session)=>{
          if(!session||session.user.email?.toLowerCase()!==email.toLowerCase())lock();
        });
        unsubscribe=()=>listener.data.subscription.unsubscribe();
      }
      if(live){
        roster=shared.roster;
        const prior=await storage.financeRecovery?.();
        if(token!==version||!host()||!allowed())return;
        legacyPlans=prior||[];
        notice=legacyPlans.length?"Device snapshots found. Review before entering any prior receipts.":"";
      }
      plans=result.data.map(p=>({...p,charges:normalizeFinanceCharges(p.charges)}));
      if(demo)samples=plans;
      if(plans.some(p=>!/^\d{4}$/.test(p.season)||p.players.some(r=>!r.playerId)||new Set(p.players.map(r=>r.playerId)).size!==p.players.length)){
        plans=[];throw Error("Review season or player IDs before using Finance.");
      }
      if(!live&&!demo&&!plans.some(p=>p.season===year))year=plans[0]?.season||year;
      history.replaceState({...history.state,financeHome:true,financeTab:tab,financeYear:year},"",location.href);
      reset();
    }catch(err){
      if(token===version&&host())host().innerHTML=`<h2>Finance</h2><p>${e(["Shared season plans unavailable in QA. No changes made.","Review season or player IDs before using Finance."].includes(err.message)?err.message:"Connect and sign in as a QA administrator to load finance.")}</p>${button("refresh","Retry")}${live?"":button("legacy","Existing planner")}${button("exit","Clubhouse")}`;
    }
  }
  function lock(){
    if(!demo&&host()){close();leave()}
  }
  window.addEventListener("offline",lock);
  function reset(){
    step=0;picked.clear();query="";plan=plans.find(p=>p.season===year);
    if(!plan&&(live||demo))plan=journal.blank(year);
    draft=plan&&copy(plan);if(demo&&draft){draft.sources??=[];if(savedDraft?.season===year){draft={...draft,...copy(savedDraft),transactions:plan.transactions};draft.players.forEach(p=>p.paid=plan.players.find(r=>r.playerId===p.playerId)?.paid||0);}}baseline=JSON.stringify(plan);s=plan&&financeViewModel(plan);edit=false;set(false);paint();
  }
  const actions=()=>button("payment","Record payment","","gold")+button("contribution","Record contribution")+button("expense","Record expense");
  function paint(){
    if(!host()||!allowed())return;
    const header=root.querySelector(".workspace header > span");
    if(header)header.textContent=year+" Season · Admin";
    const years=[...new Set([...plans.map(p=>p.season),...financeSeasonOptions()])].sort().reverse();
    const dirtyText=dirty?" · Unsaved draft":"";
    host().innerHTML=`<div class="fMain">
      <div class="ccHero"><h1>Finance</h1></div><div class="fHead">
      <select aria-label="Season" name="season">${years.map(y=>opt(y,y+" season",year)).join("")}</select>
      ${tab===1?"":`<div class="fActions">${tab===2?button("payment","Record payment","","gold"):actions()}</div>`}</div>
      <div class="fTabs">${tabs.map((t,i)=>button("tab",t,i,i===tab?"chosen":"")).join("")}</div>
      <div class="fNotice"><span role="status">${demo?"Sample data · Memory only · Reload to reset":live?(plan?.frozen?"QA · Frozen":plan?.revision?"QA · Revision "+plan.revision:"QA · New plan"):"QA · Read only"}${dirtyText} ${e(notice)}</span>
      ${button("refresh","Refresh")}${demo?"":live?(legacyPlans.length?button("recover","Review device copies"):""):button("legacy","Existing planner")}</div>
      ${(live||demo)&&!plan?.revision&&tab!==1?'<article><h3>No saved season plan</h3><p>Review participants and costs before recording activity.</p>'+button("tab","Season planner",1,"gold")+'</article>':plan?[overview,planner,dues,transactions][tab]():"<p>No saved plan for this season.</p>"}
      ${tab===1&&plan?planBar():`<div class="fMobile">${button("payment","Record payment","","gold")}${button("more","More actions ▾")}</div>`}
      </div>`;
  }
  function movement(){
    return line("Dues collected",cash(s.paidTotal))+line("Extra cash",cash(s.cash))+line("Paid expenses",cash(-s.expensesPaidTotal))+
      line("Non-cash support",cash(s.support))+(s.unknown?line("Unclassified · excluded from net",cash(s.unknown)):"");
  }
  const fees=p=>[
    ["leagueFees","League dues","leagueFees"],["umpireFees","Umpires","umpireRate","umpireGames"],
    ["jerseyFees","Jerseys","jerseyPrice","jerseyCount"],["playoffFees","Playoffs","playoffFees"],
    ...p.customFees.map((x,i)=>["custom:"+x.id,x.label,i])
  ].map(([key,label,unit,qty])=>{
    const rate=typeof unit==="number"?financeNumber(p.customFees[unit].amount):financeNumber(p.charges[unit]);
    const count=qty?financeNumber(p.charges[qty]):1;
    return {key,label,unit,qty,rate,count,total:rate*count};
  });
  function allocation(p,summary){
    return fees(p).map(f=>`<div class="fAllocation"><span>${e(f.label)}</span><progress max="${summary.sharedTotal||1}" value="${f.total}"></progress><b>${cash(f.total)}</b></div>`).join("");
  }
  const byStatus=(p,k)=>p.display===k||(k==="Excluded"&&["No charge","Exempt"].includes(p.display));
  const count=k=>s.players.filter(p=>byStatus(p,k)).length;
  function overview(){
    const pct=s.expectedTotal?Math.round(100*s.paidTotal/s.expectedTotal):0;
    return metrics([["Recorded balance",cash(s.net)],["Dues collected",cash(s.paidTotal)],["Outstanding dues",cash(s.outstandingTotal)],["Paid expenses",cash(s.expensesPaidTotal)]])+
    `<div class="fGrid"><article><h3>Dues collection</h3><div class="fProgress"><b class="fBig">${s.expectedTotal?pct+"%":"—"}</b><progress max="100" value="${Math.min(100,pct)}"></progress></div>
    ${line("Collected of expected",cash(s.paidTotal)+" / "+cash(s.expectedTotal))}
    <div class="fCounts">${["Included",...statuses.slice(0,3)].map((v,i)=>`<span><b>${i?count(v):s.includedCount}</b>${v}</span>`).join("")}</div>
    ${s.players.some(p=>p.review)?"<p>Review excluded payments or credits in Player Dues.</p>":""}${button("tab","View player dues →",2,"link")}</article>
    <article><h3>Budget vs actual</h3>${fees(plan).map(f=>`<div class="fAllocation"><span>${e(f.label)}</span><progress max="${f.total||1}" value="${categorySpent(f.key)}"></progress><b>${cash(categorySpent(f.key))} / ${cash(f.total)}</b></div>`).join("")}<p>Covered (including purchases) / projected</p>${line("Paid expenses",cash(s.expensesPaidTotal))}</article>
    
    <article><h3>Recent transactions</h3>${s.history.slice(0,5).map((t,i)=>button("transaction",`<span>${e(t.date||"Undated")}</span><span>${e(who(t))}</span><b>${amount(t)}</b>`,i,"fRecent")).join("")||"No activity."}
    ${button("tab","View all transactions →",3,"link")}</article><article><h3>Season plan</h3>${line("Projected expenses",cash(s.sharedTotal))+line("Assigned dues",cash(s.expectedTotal))+line("Included players",s.includedCount)+line(demo?"Exempt":"No charge",count(demo?"Exempt":"No charge"))+line("Cash contributions",cash(s.cash))}${button("tab","Review plan →",1,"link")}</article></div>`;
  }
  let step=0,grid=true,query="",picked=new Set(),savedDraft=null;
  const steps=["Budget","Funding","Participants","Review Plan"];
  const cents=n=>Math.round(100*Number(n||0));
  const categorySpent=k=>s.history.filter(t=>!t.target&&!t.voided&&t.category===k&&(t.type==="team-expense"||t.kind==="purchase")).reduce((n,t)=>n+cents(t.amount),0)/100;
  function project(){
    const budget=fees(draft).reduce((a,f)=>a+cents(f.rate)*f.count,0);
    const funding=(draft.sources||[]).reduce((n,x)=>n+cents(x.amount),0),target=cents(draft.reserve);
    const people=journal.allocate(draft);
    if(!demo){
      const dues=people.reduce((n,p)=>n+cents(p.base)+cents(p.adjustment),0);
      return {budget,funding,target,dues,total:dues,net:dues-budget,standard:people.find(p=>p.included)?.base??null,people:people.map(p=>cents(p.base)+cents(p.adjustment)),units:people.filter(p=>p.included).length,fixed:0};
    }
    const weights=people.map(p=>!p.included?0:p.kind==="Reduced"?Number(p.percent??50):p.kind==="Standard"||!p.kind?100:0);
    const units=weights.reduce((n,w)=>n+w,0);
    const fixed=people.reduce((n,p)=>n+(p.included&&p.kind==="Custom"?cents(p.fixed):0),0);
    const rate=draft.manual?cents(draft.rate):units?Math.max(0,Math.ceil((budget+target-funding-fixed)*100/units)):0;
    const amounts=people.map((p,i)=>p.included&&p.kind==="Custom"?cents(p.fixed):Math.round(rate*weights[i]/100));
    const dues=amounts.reduce((n,a)=>n+a,0),total=dues+funding;
    return {budget,funding,target,dues,total,net:total-budget,standard:units?rate/100:null,people:amounts,units:units/100,fixed};
  }
  function calculator(){
    const a=project();
    return `<h3>Dues calculator</h3>${demo?button("auto","Calculate dues","",draft.manual?"":"gold")+button("manual","Set dues","",draft.manual?"gold":""):"<p>Equal shares · adjusted individually</p>"}
      <div class="fBig">${a.standard===null?"—":cash(a.standard)}</div>Standard dues ${demo?"":"· first included share"}
      ${line("Projected expenses",cash(a.budget/100))+line("Expected funding",demo?cash(a.funding/100):"Untracked")+line("Reserve target",demo?cash(a.target/100):"Untracked")+line("Paying equivalents",a.units)}
      ${demo?line("Fixed dues",cash(a.fixed/100)):""}${line("Player dues",cash(a.dues/100))+line("Projected funding",cash(a.total/100))+line("Projected reserve",cash(a.net/100))}
      ${line(a.net<a.target?"Shortfall":"Surplus",cash(Math.abs(a.net-a.target)/100))}`;
  }
  const num=(key,val,aria)=>`<input aria-label="${e(aria)}" data-model="${key}" inputmode="decimal" value="${e(val??0)}">`;
  function fundingStep(){
    return `<h3>Funding sources</h3>${demo?`<p>Local projection only · Include carryover once. This does not record cash.</p>
    ${draft.sources.map((f,i)=>`<div class="fSource"><input aria-label="Source" data-source="${i}" value="${e(f.name)}">${num("source:"+i,f.amount,"Expected amount")}${button("dropSource","Remove",i)}</div>`).join("")}
    ${button("addSource","+ Add funding source")}<h4>Reserve target</h4>${num("reserve",draft.reserve,"Reserve target")}`:
    `<p>Expected funding, carryover and reserve targets are available in the isolated planner only. This journal tracks received player contributions separately.</p>${movement()}`}`;
  }
  const arrangements=["Standard","Reduced","Custom","Exempt","Not participating"];
  function participants(){
    const amounts=project().people;
    return `<div class="fLine"><h3>Player participation</h3>${button("sync","Review roster")}</div>
      ${field("lookup","Search players",query,"search")}
      <div class="fLine">${button("pick","Select shown")}${select("bulk","Selected players",opt("","Choose arrangement","")+options(demo?arrangements:["Included","Not participating"],""))}</div>
      ${draft.players.map((p,i)=>`<div class="fPerson" data-row="${i}" ${visible(p)?"":"hidden"}>
      <label><input type="checkbox" data-pick="${i}" ${picked.has(i)?"checked":""}> ${e(p.name)}</label>
      <select aria-label="Arrangement for ${e(p.name)}" data-kind="${i}">${options(demo?arrangements:["Included","Not participating"],p.included?(demo?p.kind||"Standard":"Included"):"Not participating")}</select>
      <span>${!p.included?"":!demo?`Adjustment ${num("adjustment:"+i,p.adjustment,"Signed adjustment")}`:p.kind==="Reduced"?`Percent ${num("percent:"+i,p.percent??50,"Percentage")}`:p.kind==="Custom"?`Fixed ${num("fixed:"+i,p.fixed,"Fixed dues")}`:""}</span>
      <b data-dues="${i}">${cash(amounts[i]/100)}</b></div>`).join("")||"<p>Use Review roster to add participants.</p>"}`;
  }
  const visible=p=>String(p.name+" "+p.number).toLowerCase().includes(query.trim().toLowerCase());
  function reviewStep(){
    const a=project();
    return `<h3>Budget summary</h3>${allocation(draft,{sharedTotal:a.budget/100})}
    <h3>Funding summary</h3>${(draft.sources||[]).map(f=>line(f.name,cash(f.amount))).join("")}${line("Player dues",cash(a.dues/100))}
    <h3>Participant summary</h3>${(demo?arrangements:["Included","Not participating"]).map(k=>line(k,draft.players.filter(p=>(!p.included?"Not participating":demo?p.kind||"Standard":"Included")===k).length)).join("")}
    <label>Planning notes<textarea name="notes">${e(draft.notes)}</textarea></label>`;
  }
  function planner(){
    return `<h3>Season planner</h3><div class="fSteps">${steps.map((t,i)=>button("step",t,i,i===step?"gold":"")).join("")}</div>
    ${demo?"<p>Local planning preview · No shared draft or approval</p>":"<p>Saving a plan changes dues assignments directly. No payments are recorded.</p>"}
    <div class="fGrid fWizard"><article>${[budgetStep,fundingStep,participants,reviewStep][step]()}</article>
    <article>${demo&&draft.manual?`<label>Standard dues ${num("rate",draft.rate,"Standard dues")}</label>`:""}<div class="fCalc">${calculator()}</div></article></div>`;
  }
  function planBar(){
    return `<div class="fSave">${button("discard","Discard")}${step?button("step","Back",step-1):""}${demo?button("localDraft","Save draft"):""}${step<3?button("step","Next · "+steps[step+1],step+1,"gold"):button("savePlan",demo?"Approve sample plan":"Review & save plan","","gold")}</div>`;
  }
  function budgetStep(){return `      <div class="fLine"><h3>Season budget</h3>${button("fee","+ Add fee",-1)}</div>
      <div class="fFee fLabels"><span>Expense</span><span>Unit cost</span><span>Qty</span><span>Total</span></div>
      ${fees(draft).map((f,i)=>`<div class="fFee">${button("fee",e(f.label),i,"link")}
        <input aria-label="${e(f.label)} unit cost" inputmode="decimal" data-rate="${i}" value="${f.rate}">
        ${f.qty?`<input aria-label="${e(f.label)} quantity" inputmode="numeric" data-qty="${i}" value="${f.count}">`:"<span>Fixed</span>"}
        <b>${cash(f.total)}</b><small>${cash(f.rate)} × ${f.count}</small>${typeof f.unit==="number"&&!plan.customFees.some(x=>x.id===draft.customFees[f.unit].id)?button("removeFee","Remove",i):""}</div>`).join("")}
        <div class="fTotal">${line("Planned total",cash(financeViewModel(draft).sharedTotal))}</div>`;}

  const who=t=>t.contributor||t.playerName||t.payee||t.label||"Unspecified";
  const kind=t=>t.type==="player-contribution"?({cash:"Cash contribution",purchase:"Non-cash support"}[t.kind]||"Unclassified"):types[t.type]||t.type;
  const amount=t=>t.target?"Reversal":t.voided?"Voided · "+cash(t.amount):e((t.type==="team-expense"?"−":t.type==="player-payment"||t.kind==="cash"?"+":"")+cash(t.amount));
  const jersey=p=>`<b class="fNumber">${e(String(p.number??"").replace(/^#/,""))}</b>`;
  const status=p=>`<span class="fStatus" data-status="${p.display}">${p.display}${p.review?" · Review":""}</span>`;
  function filters(tx){
    return `<div class="fFilters">${field("search",tx?"Search activity":"Search players",filter.search,"search")}
      ${select("type",tx?"Type":"Status",options(tx?["All",...new Set(s.history.map(kind))]:["All",...statuses],filter.type))}
      ${tx?field("from","From",filter.from,"date")+field("to","Through",filter.to,"date")+button("csv","Export CSV","","fCsv"):
        select("sort","Sort",options(["Name","Balance","Number"],filter.sort))+button("sync","Sync roster")}</div>`;
  }
  function dues(){
    return `<div class="fLine"><h3>Player dues · ${cash(s.paidTotal)} / ${cash(s.expectedTotal)}</h3><div>${button("grid","Grid","",grid?"gold":"")}${button("list","List","",grid?"":"gold")}</div></div>`+metrics(statuses.map(k=>[k==="Excluded"?"Excluded / no charge":k,count(k),k]))+`<article><h3>Player dues</h3>${filters(false)}<div class="fRows">${duesRows()}</div></article>`;
  }
  const matches=x=>String(x).toLowerCase().includes((filter.search||"").toLowerCase().trim());
  function duesRows(){
    const rows=s.players.filter(p=>matches(p.name+" "+p.number)&&(!filter.type||filter.type==="All"||byStatus(p,filter.type)))
      .sort((a,b)=>filter.sort==="Balance"?b.balance-a.balance:filter.sort==="Number"?String(a.number).localeCompare(String(b.number),undefined,{numeric:true}):a.name.localeCompare(b.name));
    if(grid)return `<div class="fCards">${rows.map(p=>`<section>${button("detail",jersey(p)+e(p.name),p.playerId,"fIdentity")}${status(p)}${line("Assigned",cash(p.owed))+line("Paid",cash(p.paid))+line("Balance",cash(p.balance))}${p.balance>.005?button("payment","Record payment",p.playerId,"gold"):button("detail","Payment history",p.playerId)}</section>`).join("")||"No matching players."}</div>`;
    return `<p>${rows.length} of ${s.players.length} players · Filtered balance ${cash(rows.reduce((v,p)=>v+p.balance,0))}</p>
      <div class="fPlayer fLabels"><span>Player</span><span>Team fee</span><span>Paid</span><span class="fWide">Extra</span><span>Balance</span><span>Status</span><span class="fWide">Action</span></div>
      ${rows.map(p=>`<div class="fLedger">${button("detail",`<span>${jersey(p)} ${e(p.name)}</span><span>${cash(p.owed)}</span><span>${cash(p.paid)}</span><span class="fWide">${cash(p.contribution)}</span><b>${cash(p.balance)}</b>${status(p)}<small>Paid ${cash(p.paid)} ${p.contribution?" · Extra "+cash(p.contribution):""}</small>`,p.playerId,"fPlayer")}${p.balance>.005?button("payment","Record payment ›",p.playerId,"fWide link"):button("detail","Details ›",p.playerId,"fWide link")}</div>`).join("")||"No matching players."}`;
  }
  function transactions(){
    return metrics([["Opening balance","Untracked"],["Money in",cash(s.paidTotal+s.cash)],["Money out",cash(s.expensesPaidTotal)],["Recorded balance",cash(s.net)]])+
      `<article><h3>Transaction history</h3><p>Whole season above · Non-cash ${cash(s.support)} · Unclassified ${cash(s.unknown)} · Activity may not reconcile to cumulative payments.</p>
      ${filters(true)}<div class="fRows">${txRows()}</div></article>`;
  }
  function filtered(){
    return s.history.filter(t=>matches([who(t),t.label,t.notes,t.category,t.payee].join(" "))&&(!filter.type||filter.type==="All"||filter.type===kind(t))&&
      (!filter.from||t.date>=filter.from)&&(!filter.to||t.date&&t.date<=filter.to));
  }
  function txRows(){
    const rows=filtered();
    return `<p>${rows.length} of ${s.history.length} records · Export uses shown rows</p>
    <div class="fTx fLabels"><span>Date</span><span>Type</span><span>Player / payee</span><span class="fWide">Description</span><span>Amount</span><span>Method</span></div>
    ${rows.map((t,i)=>(!i||rows[i-1].date!==t.date?`<small class="fDate">${e(t.date||"Undated")}</small>`:"")+button("transaction",`<span>${e(t.date||"Undated")}</span><span>${e(kind(t))}</span><span>${e(who(t))}</span><span class="fWide">${e(t.label)}<small>${e(fees(plan).find(f=>f.key===t.category)?.label||t.category||"")}</small></span><b>${amount(t)}</b><span>${e(t.method||"—")}</span>`,s.history.indexOf(t),"fTx")).join("")||"No matching records."}`;
  }
  async function csv(){
    const token=version;
    try{await verify()}catch{lock();return}
    if(!allowed()||token!==version||!host()||tab!==3)return;
    const rows=[["Season","Date","Type","Player or payee","Category","Amount","Notes","Description","Method","Status","Receipt","Reverses","Replaces","Void reason","Active cash effect"],
      ...filtered().map(t=>[year,t.date,kind(t),who(t),t.category,t.type==="team-expense"?-t.amount:t.amount,t.notes,t.label,t.method,t.voided?"Voided":t.target?"Reversal":"Recorded",t.id,t.target,t.replaces,t.reason,t.voided||t.target?0:t.type==="team-expense"?-t.amount:t.type==="player-payment"||t.kind==="cash"?t.amount:0])];
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(financeSafeCell).join(",")).join("\r\n")],{type:"text/csv"}));
    link.download="finance-"+year+"-filtered.csv";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const get=k=>q(".fSheet [name="+k+"]")?.value||"";
  function sheet(title,body,action="",extra=""){
    if(!overlay)focus=document.activeElement;
    overlay=title;edit=false;set(dirty);
    q(".fOverlay")?.remove();
    q(".fMain").inert=true;root.querySelector("aside").inert=true;
    host().insertAdjacentHTML("beforeend",`<div class="fOverlay"><section class="fSheet" aria-labelledby="finTitle" role="region">
      <div class="fLine"><h3 id="finTitle">${e(title)}</h3>${button("close","Close ×")}</div>
      <div class="fBody">${body}</div><div class="fFoot"><div role="alert"></div>${button("close","Cancel")}${extra}${action}</div></section></div>`);
    q(".fSheet button").focus();
  }
  function dismiss(force=false){
    if(!force&&busy)return false;
    if(!force&&edit&&!confirm("Discard this entry?"))return false;
    q(".fOverlay")?.remove();overlay=null;replaceId=null;edit=false;set(dirty);q(".fMain").inert=false;root.querySelector("aside").inert=false;
    focus?.focus({preventScroll:true});return true;
  }
  const error=text=>q(".fFoot [role=alert]").textContent=text;
  const find=key=>s.players.find(p=>p.playerId===key);
  function detail(p){
    const activity=s.history.filter(t=>t.playerId===p.playerId);
    sheet("Payment history",`<h3>${jersey(p)} ${e(p.name)}</h3>${year} · ${status(p)}
    <p>Outstanding balance</p><b class="fBig">${cash(p.balance)}</b>
    ${line("Base fee",cash(p.base??(p.included?s.sharedPerPlayer:0)))}${line("Adjustment",cash(p.adjustment))}${line("Dues paid",cash(p.paid))}${line("Extra contributions",cash(p.contribution))}
    ${line("Participation",p.included?"Included":"Excluded")}${p.review?line("Credit for review",cash(Math.max(0,p.paid-p.owed))):""}
    ${p.balance>.005?button("payment","Record payment",p.playerId,"gold")+button("full","Mark paid in full",p.playerId):""}${button("contribution","Record contribution",p.playerId)}
    <h4>Activity</h4>${activity.map(t=>button("transaction",e((t.date||"Undated")+" · "+kind(t))+" "+amount(t),s.history.indexOf(t))).join("")||"No recorded activity."}
    <h4>Dues settings</h4>${money("adjustment","Signed adjustment",p.adjustment)}${field("playerNotes","Notes",p.notes)}
    <p>${writable()?"Participation is managed in Season Planner.":blocked}</p>`,writable()?button("adjust","Save changes",p.playerId,"gold"):"");
  }
  const valid=(v,signed=false)=>Number.isFinite(Number(v))&&Math.abs(Number(v))<1e9&&/^-?\d+(\.\d{1,2})?$/.test(v)&&Number.isSafeInteger(Math.round(Number(v)*100))&&(signed||Number(v)>=0);
  function entry(k,pid="",full=false,replacement=null){
    replaceId=replacement;
    const expense=k==="expense",extra=k==="contribution";
    const title="Record "+k+" · "+year;
    sheet(title,`${extra&&demo?select("source","Planned funding source",opt("","Unplanned","")+(plan.sources||[]).map((x,i)=>opt(String(i),x.name,"")).join(""))+field("contributor","Outside contributor · instead of player"):""}${expense?"":select("person",extra?"Contributing player":"Player",opt("","Select player","")+s.players.filter(p=>extra||p.balance>.005).map(p=>opt(p.playerId,p.name+" · "+p.number+" · "+p.playerId.slice(-5),pid)).join(""))}
      ${extra?select("kind","Contribution type",opt("cash","Money received","cash")+opt("purchase","Paid on behalf","cash"))+"<p>Neither kind reduces dues. A purchase is non-cash. Do not enter it again as a team expense.</p>":""}
      ${expense||extra?select("category","Category",opt("other","Other / unplanned","other")+fees(plan).map(f=>opt(f.key,f.label,"")).join("")):""}
      ${expense?field("payee","Payee"):""}${field("date","Date",todayValue().startsWith(year+"-")?todayValue():"","date")}
      ${money("amount","Amount (USD)",full?find(pid).balance.toFixed(2):"")}
      ${k==="payment"?button("use","Use full balance"):""}
      ${select("method","Method",options(demo?["Cash","Venmo","CashApp","Other"]:["Cash","Venmo","Other"]))}
      ${field("label","Description")}${field("memo","Notes / reference (optional)")}
      <div class="fPreview"></div><p>${demo?"Sample only · No actual payments":live?(replaceId?"Replacement for "+replaceId:"QA record only · No payment processing"):blocked}</p>`,
      writable()?button("post","Save "+k,k,"gold"):"",writable()?button("again","Save & add another",k):"");
    q(".fSheet").dataset.entry=k;estimate();
  }
  function estimate(){
    const k=q(".fSheet").dataset.entry,n=Number(get("amount"))||0,p=find(get("person"));
    if(k==="payment"){
      const before=p?.balance||0;
      q(".fPreview").innerHTML=(p?line("Assigned dues",cash(p.owed)):"")+line("Balance before",cash(before))+line("Paid after",cash((p?.paid||0)+Math.min(n,before)))+line("Balance after",cash(Math.max(0,before-n)))+
        (n-before>.005?`<p>Extra ${cash(n-before)} · ${live?"Confirm a linked cash contribution on save.":"Record only the balance, then a separate contribution."}</p>`:"");
      return;
    }
    const category=get("category"),budget=fees(plan).find(f=>f.key===category)?.total||0;
    const covered=s.history.filter(t=>!t.voided&&!t.target&&t.category===category&&(t.type==="team-expense"||t.kind==="purchase")).reduce((v,t)=>v+Number(t.amount),0);
    const cashGift=k==="contribution"&&get("kind")==="cash";
    q("[name=category]").closest("label").hidden=cashGift;
    q(".fPreview").innerHTML=line("Recorded balance after",cash(s.net+(cashGift?n:k==="expense"?-n:0)))+(cashGift?line("Cash received",cash(n)):line("Planned",cash(budget))+line("Paid or covered",cash(covered))+line("Remaining after",cash(budget-covered-n)));
    return !cashGift&&n+covered>budget+.005;
  }
  async function send(operation,details,again=false){
    if(!live||busy||!allowed()||!writable())return;
    const token=version;
    busy=true;root.inert=true;
    const status=overlay?q(".fFoot [role=alert]"):q(".fNotice span");
    status.textContent="Saving to QA…";
    try{
      await verify();
      if(token!==version||!allowed())return;
      const shared=await api.save(plan,operation,details);
      if(token!==version||!host()||!allowed())return;
      if(overlay)dismiss(true);
      plans=shared.plans;roster=shared.roster;
      notice="Saved to QA.";replaceId=null;reset();
      if(again)entry(operation);
    }catch(err){
      if(token!==version)return;
      if(!allowed()||/session expired|verification failed|sign-in required/i.test(err.message)){lock();return}
      status.textContent=err.message+" Draft retained. Check shared activity before retrying.";
    }finally{if(token===version){busy=false;root.inert=false}}
  }
  function commit(next){
    if(live)return send("plan",journal.encode(next));
    if(!demo||!navigator.onLine||JSON.stringify(plan)!==baseline){
      const msg="Offline or stale plan. Changes retained. Reconnect or discard and refresh.";
      if(overlay)error(msg);else alert(msg);return false;
    }
    if(overlay)dismiss(true);
    if(next===draft)savedDraft=null;
    next.revision=(plan.revision||0)+1;
    if(plans.includes(plan))plans[plans.indexOf(plan)]=next;else plans.push(next);notice="Updated in this sample session only.";reset();return true;
  }
  function post(k,again){
    if(!writable()||q(".fSheet")?.dataset.entry!==k)return;
    const date=get("date"),amount=Number(get("amount")),p=find(get("person")),expense=k==="expense";
    if(!["Cash","Venmo","Other",...(demo?["CashApp"]:[])].includes(get("method")))return error("Choose a payment method.");
    if(!date||!date.startsWith(year+"-")||!q("[name=date]").checkValidity())return error("Choose a valid date in "+year+".");
    if(!valid(get("amount"))||amount<=0)return error("Enter a positive amount with up to two decimals.");
    const outside=demo&&k==="contribution"&&get("contributor").trim();
    if(outside&&p)return error("Choose one contributor only.");
    if(!expense&&!p&&!outside)return error("Select a player.");
    if(expense&&!get("payee").trim())return error("Enter a payee.");
    if(s.history.some(t=>!t.voided&&!t.target&&t.date===date&&t.amount===amount&&t.type===(expense?"team-expense":"player-"+k)&&(expense?t.payee===get("payee").trim():outside?t.contributor===outside:t.playerId===p.playerId))&&!confirm("Matching activity already recorded. Confirm a separate receipt?"))return;
    if(!live&&k==="payment"&&(p.balance<=.005||amount>Number(p.balance.toFixed(2))))return error("Enter only the outstanding dues or less.");
    const overBudget=!!estimate();
    if(overBudget&&!confirm("Cost exceeds the plan. Continue without changing the budget?"))return;
    if(live){
      if(k==="payment"&&p.balance<=0)return error("No dues remain.");
      const split=k==="payment"&&amount>p.balance;
      if(split&&!confirm("Save one linked payment of "+cash(p.balance)+" dues and "+cash(amount-p.balance)+" extra cash?"))return;
      return send(k,{date,amount:journal.cents(amount),playerId:p?.playerId,kind:get("kind"),
        category:get("kind")==="cash"?"":get("category"),payee:get("payee").trim(),method:get("method"),
        label:get("label"),notes:get("memo"),split,overBudget,replaces:replaceId},again);
    }
    const next=copy(plan);
    if(k==="payment")next.players.find(r=>r.playerId===p.playerId).paid=Number((p.paid+amount).toFixed(2));
    next.transactions.unshift({id:id(),date,amount,contributor:outside,source:get("source"),type:expense?"team-expense":"player-"+k,playerId:p?.playerId,playerName:p?.name,
      kind:get("kind"),category:get("kind")==="cash"?"":get("category"),payee:get("payee"),method:get("method"),label:get("label"),notes:get("memo")});
    if(commit(next)&&again)entry(k);
  }
  function mark(){
    set(true);q(".fNotice span").textContent="Unsaved draft · "+(demo?"Memory only":live?"QA · Not yet saved":"Review only");
    q(".fCalc").innerHTML=calculator();
    const a=project();
    if(q(".fTotal"))q(".fTotal").innerHTML=line("Planned total",cash(a.budget/100));
    host().querySelectorAll("[data-dues]").forEach(el=>el.textContent=cash(a.people[el.dataset.dues]/100));
  }
  function fee(i){
    const f=fees(draft)[i],custom=!f||typeof f.unit==="number";
    sheet(f?"Edit fee":"Add fee",(custom?field("feeName","Expense name",f?.label):line("Category",f.label))+
      money("rate",f?.qty?"Unit cost":"Fixed amount",f?.rate)+(f?.qty?field("qty","Quantity",f.count):"")+'<div class="fPreview"></div>',
      button("applyFee","Apply to draft",i,"gold"));
    const update=()=>q(".fPreview").innerHTML=line("Line total",cash(financeNumber(get("rate"))*financeNumber(get("qty")||1)));
    q(".fSheet").oninput=update;update();
  }
  function applyFee(i){
    const f=fees(draft)[i],label=get("feeName").trim();
    if(!valid(get("rate"))||f?.qty&&(!/^\d+$/.test(get("qty"))||Number(get("qty"))>10000))return error("Check amount and whole quantity.");
    if(!f||typeof f.unit==="number"){
      if(!label||fees(draft).some((x,j)=>i!==j&&x.label.toLowerCase()===label.toLowerCase()))return error("Use a unique fee name.");
      if(f&&f.label!==label&&s.history.some(t=>t.category===f.key))return error("Preserve the original category for its linked activity.");
      if(f)Object.assign(draft.customFees[f.unit],{label,amount:Number(get("rate"))});
      else draft.customFees.push({id:id(),label,amount:Number(get("rate"))});
    }else{
      draft.charges[f.unit]=Number(get("rate"));if(f.qty)draft.charges[f.qty]=Number(get("qty"));
    }
    dismiss(true);set(true);paint();
  }
  function review(){
    if(demo){
      const a=project();
      if(a.people.some(n=>n>=1e11))return alert("Check projected amounts.");
      journal.allocate(draft).forEach((p,i)=>draft.players[i].adjustment=(a.people[i]-cents(p.base))/100);
    }
    const a=financeViewModel(draft);
    if(live&&legacyPlans.some(x=>String(x.season)===year)&&!plan.revision)return alert("Preserved device plan found. Reconcile before starting this season.");
    if(!a.includedCount||q('[aria-invalid="true"]'))return alert("Check all fees and include at least one player.");
    let unsafe=false;
    const impacts=a.players.map((p,i)=>{
      const old=find(p.playerId)||{balance:0,owed:0};
      if(old.owed===p.owed&&old.included===p.included&&!p.review&&p.owed>=0)return "";
      if(p.owed<0||p.paid-p.owed>.005||!p.included&&(p.paid||p.adjustment))unsafe=true;
      return line(p.name+(p.review?" · Review":""),cash(old.balance)+" → "+cash(p.balance));
    }).join("");
    sheet("Review season plan",line("Budget",cash(s.sharedTotal)+" → "+cash(a.sharedTotal))+line("Share",cash(s.sharedPerPlayer)+" → "+cash(a.sharedPerPlayer))+
      "<h4>Balance changes</h4>"+(impacts||"No balance changes.")+"<p>"+(unsafe?"Resolve credits and excluded payments before saving.":writable()?"No activity will change.":blocked)+"</p>",
      writable()&&!unsafe?button("confirmPlan",demo?"Confirm sample plan":"Confirm season plan","","gold"):"");
  }
  function navigate(next,y=year,push=true){
    if((dirty||edit)&&!discard())return false;
    if(overlay)dismiss(true);
    year=y;tab=next;filter={};notice="";reset();root.scrollTop=0;
    if(push)history.pushState({...history.state,financeTab:tab,financeYear:year},"",location.href);
    return true;
  }
  window.addEventListener("popstate",ev=>{
    if(!host()||!allowed())return;
    if(busy){ev.stopImmediatePropagation();return}
    if(!ev.state?.financeHome&&ev.state?.financeTab===undefined){
      if(discard())leave();
      else{ev.stopImmediatePropagation();history.pushState({financeTab:tab,financeYear:year},"",location.href)}
      return;
    }
    ev.stopImmediatePropagation();
    if(overlay){dismiss();return}
    if(!navigate(ev.state?.financeTab||0,ev.state?.financeYear||year,false))history.pushState({financeTab:tab,financeYear:year},"",location.href);
  },true);
  root.addEventListener("keydown",ev=>{
    if(!host()||ev.key!=="Escape"||(!overlay&&!root.classList.contains("more")))return;
    ev.preventDefault();ev.stopPropagation();
    if(overlay)dismiss();else root.querySelector('[data-do="more"]')?.click();
  },true);
  root.addEventListener("input",ev=>{
    const t=ev.target;
    if(!host()?.contains(t)||!allowed())return;
    if(overlay){edit=true;setDirty(true);if(q(".fSheet").dataset.entry)estimate();return}
    if(tab===1){
      if(t.name==="lookup"){
        query=t.value;
        host().querySelectorAll("[data-row]").forEach(row=>row.hidden=!visible(draft.players[row.dataset.row]));
        picked.clear();host().querySelectorAll("[data-pick]").forEach(x=>x.checked=false);return;
      }
      if(t.dataset.pick!==undefined){const i=+t.dataset.pick;if(t.checked)picked.add(i);else picked.delete(i);return}
      if(t.dataset.source!==undefined&&demo)draft.sources[t.dataset.source].name=t.value;
      else if(t.dataset.model){
        const [key,i]=t.dataset.model.split(":");
        const ok=valid(t.value,key==="adjustment")&&(key!=="percent"||(+t.value>0&&+t.value<100&&Number.isInteger(+t.value)));
        t.setAttribute("aria-invalid",String(!ok));
        if(!ok){set(true);return}
        if(key==="source")draft.sources[i].amount=+t.value;
        else if(i!==undefined)draft.players[i][key]=+t.value;
        else draft[key]=+t.value;
      }
      else if(t.name==="notes")draft.notes=t.value;
      else if(t.dataset.member!==undefined)draft.players[t.dataset.member].included=t.checked;
      else if(t.dataset.qty!==undefined||t.dataset.rate!==undefined){
        const f=fees(draft)[t.dataset.rate??t.dataset.qty],qty=t.dataset.qty!==undefined;
        const ok=valid(t.value)&&(!qty||/^\d+$/.test(t.value)&&Number(t.value)<=10000);t.setAttribute("aria-invalid",String(!ok));
        if(!ok){set(true);q(".fNotice span").textContent="Unsaved · Correct the highlighted fee.";return}
        if(typeof f.unit==="number")draft.customFees[f.unit].amount=Number(t.value);
        else draft.charges[qty?f.qty:f.unit]=Number(t.value);
        const row=fees(draft)[t.dataset.rate??t.dataset.qty];
        t.closest(".fFee").querySelector("b").textContent=cash(row.total);
        t.closest(".fFee").querySelector("small").textContent=cash(row.rate)+" × "+row.count;
      }else return;
      mark();
    }else if(["search","from","to","type","sort"].includes(t.name)){
      filter[t.name]=t.value;q(".fRows").innerHTML=tab===2?duesRows():txRows();
    }
  });
  root.addEventListener("change",ev=>{
    const t=ev.target;
    if(host()?.contains(t)&&allowed()&&tab===1&&!overlay&&(t.name==="bulk"||t.dataset.kind!==undefined)){
      if(!t.value)return;
      const ids=t.name==="bulk"?[...picked]:[+t.dataset.kind];
      if(!ids.length||q('[aria-invalid=true]')){alert("Select players and correct invalid amounts first.");t.value=t.name==="bulk"?"":draft.players[ids[0]].included?(demo?draft.players[ids[0]].kind||"Standard":"Included"):"Not participating";return}
      if(ids.some(i=>draft.players[i].paid>0&&["Not participating","Exempt"].includes(t.value))){
        alert("Preserve existing payments. Review player balances first.");paint();return;
      }
      ids.forEach(i=>{
        const p=draft.players[i];p.included=t.value!=="Not participating";
        if(!p.included)p.adjustment=0;
        if(demo)p.kind=t.value;
      });
      picked.clear();set(true);paint();return;
    }
    if(host()?.contains(ev.target)&&ev.target.name==="season"&&!navigate(tab,ev.target.value))ev.target.value=year;
  });
  let reviewedRoster=null,reviewSeq=0;
  root.addEventListener("click",async ev=>{
    const b=ev.target.closest("[data-fin]");
    if(busy||!b||!host()?.contains(b)||!isAdminMode())return;
    if(live&&plan?.frozen&&["savePlan","confirmPlan","post","again","adjust","void","replace"].includes(b.dataset.fin))return;
    const k=b.dataset.fin,v=b.dataset.value;
    if(k==="exit"){root.querySelector('[data-do="dash"]').click();return}
    if(k==="legacy"&&!live){
      if(!demo&&discard())verify().then(()=>{if(host()&&isAdminMode())legacy(year)}).catch(()=>alert("Sign in as a QA administrator."));
      return;
    }
    if(k==="refresh"){if(discard()){set(false);notice="";load()}return}
    if(!allowed())return;
    if(live&&k==="recover"){
      sheet("Device snapshots","<p>Preserved separately. Do not replay receipts. Compare cumulative dues and review all contributions, dates and expenses before any migration.</p>"+
        legacyPlans.map((p,i)=>line("Copy "+(i+1)+" · "+(p.season||"Unknown"),(p.players?.length||0)+" player rows")).join(""),
        button("downloadLegacy","Export private backup","","gold"));return;
    }
    if(k==="downloadLegacy"&&live&&legacyPlans.length){
      const token=version;
      verify().then(()=>{
        if(!allowed()||token!==version||!host()||!confirm("Download a private financial backup to this device? Store securely."))return;
        const link=document.createElement("a");link.download="finance-recovery.json";
        link.href=URL.createObjectURL(new Blob([JSON.stringify(legacyPlans)],{type:"application/json"}));
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      }).catch(lock);return;
    }
    if(k==="tab"){navigate(+v);return}
    if(!plan)return;
    if(k==="close"){dismiss();return}
    if(k==="grid"||k==="list"){grid=k==="grid";paint();return}
    if(tab===1&&!overlay&&["removeFee","pick","localDraft","step","auto","manual","addSource","dropSource"].includes(k)){
      if(q('[aria-invalid=true]'))return alert("Correct highlighted amounts. Use whole percentages from 1 to 99.");
      if(k==="step"){step=+v;paint();q(".fSteps").scrollIntoView({block:"start"});return}
      if(k==="pick"){host().querySelectorAll("[data-row]:not([hidden]) [data-pick]").forEach(t=>{t.checked=true;picked.add(+t.dataset.pick)});return}
      if(k==="removeFee"){
        const f=fees(draft)[+v];
        if(typeof f.unit!=="number"||plan.customFees.some(x=>x.id===draft.customFees[f.unit].id))return;
        draft.customFees.splice(f.unit,1);
      }else if(!demo)return;
      else if(k==="localDraft"){
        savedDraft=copy(draft);set(false);notice="Local sample draft · Resets on reload";paint();return;
      }else if(k==="addSource")draft.sources.push({name:"",amount:0});
      else if(k==="dropSource")draft.sources.splice(+v,1);
      else {draft.rate??=project().standard??0;draft.manual=k==="manual"}
      set(true);paint();return;
    }
    if(k==="discard"){savedDraft=null;reset();return}
    if(k==="fee"){if(q('[aria-invalid=true]'))return alert("Correct the highlighted fee first.");fee(+v);return}
    if(k==="applyFee"){applyFee(+v);return}
    if(k==="savePlan"){review();return}
    if(k==="confirmPlan"){commit(draft);return}
    if(k==="status"){filter.type=filter.type===v?"All":v;paint();return}
    if(k==="csv"){csv();return}
    if(k==="sync"&&q("[aria-invalid=true]"))return alert("Correct the highlighted fee first.");
    if(k==="sync"&&writable()){
      const token=++reviewSeq,yr=year,editing=draft;
      reviewedRoster=null;
      if(live&&seasonalReaders.managed(yr)){
        let rows;
        try{rows=await seasonalReaders.members(yr,"finance")}catch{return alert("Seasonal roster unavailable. No changes made.")}
        if(token!==reviewSeq||draft!==editing||yr!==year||!writable()||!isAdminMode()||!b.isConnected)return;
        reviewedRoster={yr,editing,rows}
      }
      const additions=(live?(seasonalReaders.managed(year)?reviewedRoster.rows:roster):window.financeSampleCandidates(year)).filter(r=>!draft.players.some(p=>p.playerId===r.playerId));
      sheet("Roster sync","<p>Existing snapshots stay unchanged. "+(live?"Select roster members to add. Set dues inclusion separately in the planner.":"New players start excluded unless checked.")+"</p>"+
        (additions.map((p,i)=>`<label class="fLine">${e(p.number+" "+p.name)} ${live?(p.active?"":"(inactive)")+" · Add "+e(p.playerId.slice(-6)):"· Include"}<input type="checkbox" data-add="${i}"></label>`).join("")||"No new players."),
        additions.length?button("rosterDraft","Add to draft","","gold"):"");
      return;
    }
    if(k==="rosterDraft"&&writable()){
      if(live&&seasonalReaders.managed(year)){
        const review=reviewedRoster
        if(review?.yr!==year||review.editing!==draft)return;
        let latest
        try{latest=await seasonalReaders.members(year,"finance")}catch{return alert("Recheck seasonal roster before adding.")}
        if(!b.isConnected||reviewedRoster!==review||draft!==review.editing||year!==review.yr||!allowed()||!writable())return
        if(JSON.stringify(latest)!==JSON.stringify(review.rows))return alert("Seasonal roster changed. Reopen roster review.")
      }
      const additions=(live?(seasonalReaders.managed(year)?reviewedRoster.rows:roster):window.financeSampleCandidates(year)).filter(r=>!draft.players.some(p=>p.playerId===r.playerId));
      additions.forEach((r,i)=>{
        const checked=q('[data-add="'+i+'"]').checked;
        if(!live||checked)draft.players.push({...r,paid:0,adjustment:0,notes:"",included:!live&&checked});
      });
      dismiss(true);set(true);tab=1;paint();return;
    }
    if(k==="sync"){
      sheet("Roster sync",line("Stored participants",plan.players.length)+"<p>Season membership must be reviewed in an editable QA plan. No records changed.</p>");return;
    }
    if(k==="adjust"){
      const p=find(v),next=copy(plan),row=next.players.find(x=>x.playerId===v);
      if(!valid(get("adjustment"),true)||Math.abs(Number(get("adjustment")))>=1e9)return error("Use a signed amount with up to two decimals.");
      row.adjustment=Number(get("adjustment"));row.notes=get("playerNotes");
      const a=financeViewModel(next).players.find(x=>x.playerId===v);
      if(a.owed<0||a.owed+.005<p.paid||(!row.included&&row.adjustment!==p.adjustment))return error("Review participation and payments first.");
      if(confirm("Change balance from "+cash(p.balance)+" to "+cash(a.balance)+"?"))commit(next);return;
    }
    if(k==="use"){const p=find(get("person"));if(!p)return error("Select a player first.");q("[name=amount]").value=p.balance.toFixed(2);edit=true;setDirty(true);estimate();return}
    if(k==="post"||k==="again"){post(v,k==="again");return}
    if(edit&&!confirm("Discard this entry?"))return;
    if(dirty&&["payment","expense","contribution","more"].includes(k))return alert("Save or discard the plan before recording activity.");
    if((live||demo)&&!plan.revision&&["payment","expense","contribution","more"].includes(k)){
      alert("Review roster participation and save your season plan first.");return;
    }
    if(k==="detail")detail(find(v));
    if(live&&k==="void"){
      const reason=get("reason").trim();
      if(!reason||reason.length>500)return error("Enter a reason up to 500 characters.");
      if(confirm("Reverse the entire receipt including any linked portions? The original stays in history."))send("void",{target:v,reason});
      return;
    }
    if(live&&k==="replace"){
      const t=s.history[+v];entry(t.operation,t.playerId,false,t.id);return;
    }
    if(k==="transaction"){
      const t=s.history[+v];
      sheet("Transaction details",line("Date",t.date||"Undated")+line("Type",kind(t))+line("Player / payee",who(t))+
        line("Amount",amount(t))+line("Category",fees(plan).find(f=>f.key===t.category)?.label||t.category||"—")+
        (t.source?line("Funding source",plan.sources?.[t.source]?.name||"Unlinked"):"")+line("Method",t.method||"—")+line("Description",t.label||"—")+line("Notes",t.notes||"—")+line("Status",t.target?"Reversal":t.voided?"Voided":t.legacy?"Legacy":"Recorded")+
        (live?line("Receipt",t.id)+(t.split?"<p>Linked dues and extra cash · Both portions reverse together.</p>":"")+
         (t.reason?line("Void reason",t.reason):"")+(t.target?line("Reverses",t.target):"")+
         (t.replaces?line("Replaces",t.replaces):"")+(t.corrected?line("Replacement",t.corrected):"")+
         (writable()&&!t.target&&!t.voided?field("reason","Reason for void"):""):"<p>Corrections available in authenticated QA only.</p>"),
         live&&writable()&&!t.target&&!t.corrected?(t.voided?button("replace","Record replacement",v,"gold"):button("void","Void whole receipt",t.id)):"");
    }
    if(k==="more")sheet("More actions",button("contribution","Record contribution")+button("expense","Record expense"));
    if(["full","payment","expense","contribution"].includes(k))entry(k==="full"?"payment":k,v,k==="full");
  });
  return {open,close,busy:()=>busy,escape:()=>{if(!overlay)return false;dismiss();return true}};
};

;
// ---- content-publishing.js
if(privateDesk){
 window.ContentPublishing=Object.freeze({
  news:[],media:[],pick:()=>null,invalidate:async()=>{},
  async rpc(method,params){
   if(!['save','read'].includes(method)||params.k!=='news')throw Error('Unsupported operation')
   const res=await pressRequest('/private/editor/'+method,{method:'POST',cache:'no-store',redirect:'error',credentials:'same-origin',
    headers:{'Content-Type':'application/json','X-Editorial':'press-box'},body:JSON.stringify(params)})
   if(res.status===409)throw Error('Changes were not saved. Check the latest story and cover approval before trying again.')
   if(res.status===403)lockEditor()
   if(!res.ok)throw Error('Save or read unconfirmed. Reopen before trying again.')
   return res.json()
  }
 })
}


;
// ---- content-images.js
// QA only. The loopback processor validates the staff session independently.
window.contentImages=(()=>{
  const journal=window.ContentPublishing;
  if(!journal)return;
  const esc=v=>escapeHtml(String(v??""));
  const url=(id,variant="display")=>window.photoShelf?.url(id)||legacyUrl(id,variant);
  const legacyUrl=(id,variant)=>/^[a-f0-9-]{36}$/.test(id)?
    "https://unconfigured.invalid/storage/v1/object/public/editorial-public-021/"+id+"/"+variant+".webp":"";
  const image=(a,size="thumb")=>`<img loading="lazy" src="${url(a.id,size)}" alt="${esc(a.alt)}">`;
  const button=(action,text,id="")=>`<button type="button" data-image="${action}" data-id="${esc(id)}">${text}</button>`;
  const field=(key,label,v="",type="text",required=true)=>`<label>${label}<input name="${key}" type="${type}" value="${esc(v)}" ${required?"required":""}></label>`;
  async function open(host,authorize,pick){
    const d=document.createElement("dialog");
    d.className="cmPreview cmLibrary";d.setAttribute("aria-label","Photo library");
    host.append(d);
    let library,working=false,dirty=false,blob,album,seen;
    const q=s=>d.querySelector(s),message=t=>q("[role=status]").textContent=t;
    function cancel(){
      if(working||dirty&&!confirm("Discard these unsaved photo details?"))return;
      d.close();
    }
    d.oncancel=ev=>{ev.preventDefault();cancel()};
    d.onclose=()=>{if(blob)URL.revokeObjectURL(blob);d.remove()};
    d.oninput=()=>dirty=true;
    d.innerHTML=button("close","Close ×")+'<p role="status">Loading photos…</p><section></section>';
    d.showModal();
    const body=q("section");
    function show(){
      dirty=false;seen=null;album=null;
      if(blob)URL.revokeObjectURL(blob);
      body.innerHTML=`<h3>Photo library · ${library.assets.length} / 10</h3>
        <p>Existing artwork is retained. Use Media Management for new uploads.</p>${button("album","New gallery")}${button("manifest","Export references")}
        <div class="cmPhotos">${library.assets.map(a=>`<section>${a.approved?image(a):"<p>Private staging</p>"}<p>${esc(a.alt)}</p>
         ${a.approved?(pick?button("pick","Use cover",a.id):"Approved"):"Private · Processing unavailable"}</section>`).join("")}</div>
        <h3>Galleries</h3>${library.albums.map(l=>button("album",esc(l.title)+" · "+l.season+(l.published?" · Public":" · Private"),l.id)).join("")||"No galleries yet."}`;
    }
    const load=async()=>{library=await journal.rpc("library");if(d.isConnected)show()};
    async function fileRequest(){throw Error("Existing artwork is retained. Use Media Management for new uploads.")}
    async function run(operation){
      if(working)return;
      working=true;body.inert=true;message("Checking access…");
      try{
        await authorize();
        if(!d.isConnected)return;
        message("Working…");await operation();message("");
      }catch(err){message(err.message)}
      finally{working=false;body.inert=false}
    }
    d.onclick=async ev=>{
      const b=ev.target.closest("[data-image]");
      if(!b||working)return;
      const {image:action,id}=b.dataset;
      if(action==="close")return cancel();
      if(action==="list"){if(!dirty||confirm("Discard changes?"))show();return}
      if(action==="pick"){pick(id);return d.close()}
      const back=button("list","Back to library");
      if(["stage","upload","review","approve","discard"].includes(action))return message("Existing artwork is retained. Use Media Management for new uploads.");
      if(action==="album"){
        album=library.albums.find(x=>x.id===id)||{id:crypto.randomUUID(),revision:0,images:[],season:currentLeagueSeason()};
        body.innerHTML=`<h3>Gallery details</h3><form>${field("title","Gallery title",album.title)}${field("season","Season",album.season,"number")}
        <p>Enter a unique position for each photo to include. Leave others blank. The first image is the gallery cover.</p>
        <div class="cmPhotos">${library.assets.filter(a=>a.approved).map(a=>'<section>'+image(a)+field(a.id,a.alt,album.images.indexOf(a.id)+1||"","number",false)+'</section>').join("")}</div>
        ${button("private",album.published?"Unpublish gallery":"Save privately")}${button("public","Publish gallery")}${back}</form>`;
        q("form").onsubmit=e=>e.preventDefault();return;
      }
      if(q("form")&&!q("form").reportValidity())return;
      await run(async()=>{
        if(action==="manifest"){
          const snapshot=await journal.rpc("library");
          if(!d.isConnected)return;
          const link=document.createElement("a");
          link.download="qa-photo-references.json";
          link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:"application/json"}));
          link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
          return;
        }
        if(action==="review"){
          const a=library.assets.find(x=>x.id===id);
          const data=await (await fileRequest("review",id)).blob();
          if(!d.isConnected)return;
          blob=URL.createObjectURL(data);seen=id;
          body.innerHTML=`<h3>Private preview</h3><img src="${blob}" alt="${esc(a.alt)}"><p>${esc(a.alt)} · ${a.width} × ${a.height}</p>
          <p>${esc(a.caption)}</p><p>Rights · ${esc(a.rights)}</p>${button("approve","Approve public image",id)}${button("discard","Discard staged copy",id)}${back}`;
          return;
        }
        if(action==="upload"){
          const {photo,...info}=Object.fromEntries(new FormData(q("form")));
          if(photo.size>8000000)throw Error("Maximum upload is 8 MB.");
          await fileRequest("stage","",info,photo);
        }else if(action==="approve"||action==="discard"){
          if(seen!==id||!confirm(action==="approve"?"Make these derivatives permanently public? Hiding a gallery will not revoke image links.":"Remove this private staged copy? Keep your original file."))return;
          await fileRequest(action,id);
        }else if(action==="private"||action==="public"){
          const form=new FormData(q("form"));
          const order=library.assets.filter(a=>a.approved&&form.get(a.id)).map(a=>[a.id,Number(form.get(a.id))]).sort((a,b)=>a[1]-b[1]);
          if(!order.length||order.some((x,i)=>x[1]<1||x[1]===order[i-1]?.[1]))throw Error("Assign distinct positive positions.");
          if(!confirm(action==="public"?"Publish this gallery?":"Keep this gallery private? Linked article covers remain public."))return;
          await journal.rpc("album",{a:album.id,expected:album.revision,label:form.get("title"),y:Number(form.get("season")),visible:action==="public",images:order.map(x=>x[0])});
        }
        await load();if(action==="public"||action==="private")await journal.invalidate();
      });
    };
    await run(load);
  }
  let stamp=0;
  async function galleries(){
    const n=++stamp;
    const el=document.querySelector("#publicMedia .mt-gallery");
    if(!el)return;
    el.replaceChildren();
    if(!navigator.onLine)return;
    try{
      const list=await journal.rpc("galleries");
      if(n!==stamp)return;
      const year=document.querySelector("#publicMedia .mt-head select")?.value;
      el.innerHTML=list.filter(l=>!year||String(l.season)===year).map(l=>`<h2>${esc(l.title)} · ${l.season}</h2><div class="mt-grid">
       ${l.images.map(a=>`<figure><a href="${url(a.id)}" target="_blank" rel="noopener">${image(a)}</a><figcaption>${esc(a.caption)}</figcaption></figure>`).join("")}</div>`).join("");
    }catch{el.replaceChildren()}
  }
  return {open,galleries,url};
})();

;
// ---- library.js
(()=>{
const e=x=>escapeHtml(String(x??"")), btn=(cmd,label,c="")=>`<button type="button" class="${c}" data-mm="${cmd}">${label}</button>`;
const base="https://www.oakmontlions.com/media/"
const photos=[],albums=[],previews=Object.create(null)
let pending=[],epoch=0,feed=0,seasons=[],games=[],index=new Map()
function choices(lib){
 const rows=state.games.filter(g=>g.id&&g.date)
 const yr=String(publicSeasonYear())
 seasons=[...new Set([yr,...rows.map(g=>g.date.slice(0,4)),...lib.photos.map(p=>String(p.season)),...lib.albums.map(a=>String(a.working.season))])]
 index=new Map()
 for(const g of rows){
 const stem=g.date+" · "+g.opponent+(g.time?" · "+g.time:"")
 let name=stem,i=1
 while(index.has(name))name=stem+" · "+(++i)
 index.set(name,g.id)
 }
 for(const p of [...lib.photos,...lib.albums.map(a=>a.working)])if(p.game&&![...index.values()].includes(p.game))index.set(p.season+" · Unavailable game "+p.game,p.game)
 games=["Season only",...index.keys()]
}
const byYear=y=>games.filter((g,i)=>!i||g.startsWith(String(y)))
const toGame=name=>index.get(name)||null
const label=id=>[...index.keys()].find(n=>index.get(n)===id)||games[0]
function check(n){if(n!==epoch||!isAdminMode())throw Error("Reopen with a staff session.")}
async function send(path,opt){
 if(!privateDesk||!window.editorVerified)throw Error()
 await editorSession()
 return pressRequest("/media/"+path,{...opt,credentials:"same-origin",cache:"no-store",redirect:"error"})
}
function clear(){
 epoch++;pending=[]
 for(const url of Object.values(previews))URL.revokeObjectURL(url)
 for(const id of Object.keys(previews))delete previews[id]
 photos.length=albums.length=0
}
addEventListener("pagehide",clear)
const gallerySnapshots=new WeakMap()
// Keep only a public locator and return position in the Media history entry.
function albumKey(a){
 return JSON.stringify([a.season,a.id||a.images[0].id])
}
function resetPublic(root){
 delete root.dataset.album
 gallerySnapshots.delete(root)
 root.querySelector("dialog[open]")?.close()
 root.replaceChildren()
}
window.photoShelf={load:reload,clear,url:id=>previews[id],async public(root,year){
 const n=++feed
 function unavailable(){
   resetPublic(root)
   root.textContent="Photo galleries unavailable."
   if(history.state?.mediaAlbum||history.state?.mediaReturn){
     history.replaceState({...history.state,mediaAlbum:null,mediaReturn:null},"")
     const heading=document.querySelector("#publicMedia h1")
     heading.tabIndex=-1
     heading.focus()
   }
 }
 if(!navigator.onLine)return unavailable()
 try{
 const rows=window.launchAlbums
 if(!Array.isArray(rows))throw Error()
 if(n!==feed||!root.isConnected)return
 const published=rows.filter(a=>!year||year==="all"||String(a.season)===String(year))
   .map(a=>({...a,images:a.images.filter(p=>/^[a-f0-9-]{36}$/.test(p.id))}))
   .filter(a=>a.images.length)
 // A late history refresh must not reset an open gallery or reload its images.
 const snapshot=JSON.stringify(published)
 const key=history.state?.mediaAlbum
 const selected=key ? published.findIndex(a=>albumKey(a)===key) : -1
 const back=history.state?.mediaReturn
 if(key && selected<0)history.replaceState({...history.state,mediaAlbum:null},"")
 if(!back && selected===Number(root.dataset.album??-1) && gallerySnapshots.get(root)===snapshot&&root.querySelector(".pg-meta")){
   root.querySelectorAll(".pg-meta").forEach((el,i)=>{
     el.innerHTML=metadata(published[Number(root.dataset.album??i)])
   })
   return
 }
 resetPublic(root)
 gallerySnapshots.set(root,snapshot)
 if(selected>=0)return renderAlbum(root,published,selected)
 if(published.length)renderCollections(root,published)
 else root.textContent="No photo galleries for this selection."
 if(back||key){
   history.replaceState({...history.state,mediaReturn:null},"")
   const index=published.findIndex(a=>albumKey(a)===back?.key)
   const card=root.querySelectorAll(".pg-card")[index]
   const heading=document.querySelector("#publicMedia h1")
   heading.tabIndex=-1
   const target=card||heading
   target.focus({preventScroll:true})
   window.scrollTo({top:card?back.top:0,behavior:"instant"})
 }
 }catch{if(n===feed)unavailable()}
}}

// Published snapshots only. Never consult the staff library for public captions or photos.
function description(value){
 const text=String(value||"").trim()
 return /\.(?:jpe?g|png|webp|heic|heif|avif|gif|tiff?|bmp|dng)(?:[?#].*)?$/i.test(text)
   || /^(?:IMG|DSC[NF]?|PXL|PHOTO|DCIM|MVIMG)[_ -]*\d[\w.-]*$/i.test(text) ? "" : text
}
function picture(p,large=false,eager=false){
 const alt=description(p.alt)||description(p.caption)
 return '<img '+(large||eager?'':'loading="lazy" ')+'decoding="async" src="'+(p.stream===true?lionsBase+'club434-media/public/'+p.id+'/'+(large?'display':'thumb'):'/r15/features/'+p.art+'.webp')+'" alt="'+e(alt)+'">'
}
function metadata(a){
 const game=a.game&&state.games.find(g=>g.id===a.game)
 const count=a.images.length
 return e([a.season,game?.opponent&&"vs "+game.opponent,count+" photo"+(count===1?"":"s")].filter(Boolean).join(" · "))
}
function watchThumbnails(root){
 for(const img of root.querySelectorAll(".pg-frame img")){
   const frame=img.parentElement
   const note=document.createElement("span")
   note.className="pg-note"
   note.textContent="Loading photo…"
   frame.append(note)
   const ready=()=>{note.remove()}
   const failed=()=>{
     note.textContent="Photo unavailable"
     img.hidden=true
   }
   img.onload=ready
   img.onerror=failed
   if(img.complete)img.naturalWidth?ready():failed()
 }
}
function renderCollections(root,rows){
 delete root.dataset.album
 root.innerHTML='<h2>Photo galleries</h2><div class="pg-cards">'+rows.map((a,i)=>{
   const cover=a.images.find(p=>p.id===a.cover)||a.images[0]
   return '<button class="pg-card" type="button"><span class="pg-frame">'+picture(cover,false,i<3)+'</span>'+
     '<span class="pg-copy"><span class="pg-meta">'+metadata(a)+'</span><strong>'+e(a.title)+'</strong>'+
     '<span class="pg-link">View gallery <span aria-hidden="true">→</span></span></span></button>'
 }).join("")+'</div>'
 watchThumbnails(root)
 root.querySelectorAll(".pg-card").forEach((button,i)=>{
   button.onclick=()=>{
       const key=albumKey(rows[i])
       history.replaceState({...history.state,mediaReturn:{key,top:window.scrollY}},"")
       history.pushState({...history.state,mediaReturn:null,mediaAlbum:key},"")
       renderAlbum(root,rows,i)
     }
 })
}
function renderAlbum(root,rows,i){
 root.dataset.album=i
 const a=rows[i]
 root.innerHTML='<button type="button" class="pg-back">← Back to Media</button><h2 tabindex="-1">'+e(a.title)+'</h2>'+
  '<p class="pg-meta">'+metadata(a)+'</p><div class="pg-grid pg-size-'+Math.min(4,a.images.length)+'">'+
  a.images.map((p,j)=>'<button type="button" class="pg-frame" aria-haspopup="dialog" aria-label="Open photo '+(j+1)+' of '+a.images.length+
    e(description(p.alt)||description(p.caption)?": "+(description(p.alt)||description(p.caption)):"")+'">'+picture(p)+'</button>').join("")+'</div>'
 root.querySelector(".pg-back").onclick=()=>history.back()
 watchThumbnails(root)
 root.querySelectorAll(".pg-frame").forEach((tile,j)=>tile.onclick=()=>viewPhoto(root,a,j))
 root.querySelector("h2").focus({preventScroll:true})
 window.scrollTo({top:0,behavior:"instant"})
}
function viewPhoto(root,album,index){
 const dialog=document.createElement("dialog")
 dialog.className="pg-view"
 dialog.setAttribute("aria-label",album.title)
 dialog.innerHTML='<div class="pg-bar"><strong>'+e(album.title)+'</strong><button autofocus type="button" aria-label="Close photo">Close ×</button></div>'+
  '<div class="pg-stage"></div><div class="pg-nav"><button type="button" aria-label="Previous photo">←</button>'+
  '<span aria-live="polite" aria-atomic="true"></span><button type="button" aria-label="Next photo">→</button></div>'
 const [close,prev,next]=dialog.querySelectorAll("button")
 const stage=dialog.querySelector(".pg-stage"),info=dialog.querySelector(".pg-nav span")
 const total=album.images.length
 function show(delta){
   index=(index+delta+total)%total
   const p=album.images[index],caption=description(p.caption),credit=String(p.credit||"").trim()
   stage.innerHTML=picture(p,true)
   const img=stage.firstChild
   img.onerror=()=>{if(stage.firstChild===img)stage.textContent="Photo unavailable"}
   info.innerHTML='<b>'+(index+1)+' / '+total+'</b>'+(caption?'<span>'+e(caption)+'</span>':'')+
     (credit?'<small>Photo by '+e(credit)+'</small>':'')
   info.scrollTop=0
 }
 close.onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 prev.hidden=next.hidden=total===1
 prev.onclick=()=>show(-1)
 next.onclick=()=>show(1)
 dialog.onkeydown=ev=>{
   if(total===1||ev.altKey||ev.ctrlKey||ev.metaKey)return
   if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){
     ev.preventDefault()
     show(ev.key==="ArrowLeft"?-1:1)
   }
 }
 let start
 stage.ontouchstart=ev=>{start=ev.touches.length===1?ev.touches[0]:null}
 stage.ontouchcancel=()=>{start=null}
 stage.ontouchend=ev=>{
   if(!start||total===1)return
   const end=ev.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY
   start=null
   if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)show(dx<0?1:-1)
 }
 root.append(dialog)
 show(0)
 dialog.showModal()
}
async function api(op,data){
 const r=await send(op,{method:"POST",cache:"no-store",headers:{"Content-Type":data instanceof Blob?"image/png":"application/json"},body:data instanceof Blob?data:JSON.stringify(data||{})})
 if(!r.ok)throw Error(r.status===409?"Conflict, duplicate or pilot full. Reload to review.":r.status===422?"Invalid image or derivative too large.":"Media request failed. Check status before retry.")
 return r.json()
}
async function reload(){
 const generation=epoch,lib=await api("library");check(generation);choices(lib);pending=lib.pending
 const items=await Promise.all(lib.photos.map(async p=>{
 if(!previews[p.id]){
 const r=await send("private/"+p.id+"/display",{headers:{},cache:"no-store"})
 if(!r.ok)throw Error("Private preview unavailable")
 const bytes=await r.blob();check(generation);previews[p.id]=URL.createObjectURL(bytes)
 }
 return {...p,season:String(p.season),game:label(p.game)}
 }))
 check(generation);for(const id of Object.keys(previews))if(!items.some(p=>p.id===id)){URL.revokeObjectURL(previews[id]);delete previews[id]}photos.splice(0,photos.length,...items)
 const adapt=w=>({...w,season:String(w.season),game:label(w.game)})
 albums.splice(0,albums.length,...lib.albums.map(a=>({...adapt(a.working),id:a.id,rev:a.rev,live:a.live&&adapt(a.live),pending:a.live&&JSON.stringify({...a.live,images:undefined})!==JSON.stringify(a.working)})))
}
async function persist(route,data,d){
 try{await api(route,data);await reload();d.close();refresh()}catch(err){alert(err.message)}
}
function sourceDimensions(a,type){
 const v=new DataView(a.buffer),u16=i=>v.getUint16(i,true),u24=i=>u16(i)+65536*a[i+2]
 if(type==="image/png")return [v.getUint32(16),v.getUint32(20)]
 if(type==="image/webp"){
 const code=String.fromCharCode(...a.slice(12,16))
 if(code==="VP8X"&&!(a[20]&2))return [1+u24(24),1+u24(27)]
 if(code==="VP8 ")return [u16(26)&16383,u16(28)&16383]
 if(code==="VP8L")return [1+(u16(21)&16383),1+((v.getUint32(21,true)>>>14)&16383)]
 }
 if(type==="image/jpeg"){
 let i=2
 while(i+9<=a.length&&a[i]===255){
 while(a[i]===255)i++
 const marker=a[i++],length=v.getUint16(i)
 if([192,193,194].includes(marker))return [v.getUint16(i+5),v.getUint16(i+3)]
 if(length<2||marker===218)break
 i+=length
 }
 }
 throw Error("Unsupported image header. Export as still JPEG or PNG.")
}
async function normalize(f){
 if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8000000||!f.size)throw Error("Use JPEG, PNG or WebP under 8 MB. Export HEIC/HEIF as JPEG.")
 const input=new Uint8Array(await f.arrayBuffer()),sig=String.fromCharCode(...input.slice(0,12))
 if(!(f.type==="image/jpeg"&&input[0]===255&&input[1]===216&&input[2]===255||f.type==="image/png"&&sig.slice(1,4)==="PNG"||f.type==="image/webp"&&sig.startsWith("RIFF")&&sig.endsWith("WEBP")))throw Error("File type mismatch")
 const text=new TextDecoder("latin1").decode(input)
 if(f.type==="image/png"&&text.includes("acTL")||f.type==="image/webp"&&text.includes("ANIM"))throw Error("Animated images are unsupported")
 const [w,h]=sourceDimensions(input,f.type)
 if(!w||!h||w*h>32000000)throw Error("Invalid image or more than 32 megapixels")
 const b=await createImageBitmap(f,{imageOrientation:"from-image"})
 try{
 if(b.width*b.height>32000000)throw Error("Image exceeds 32 megapixels")
 const c=document.createElement("canvas"),scale=Math.min(1,1600/Math.max(b.width,b.height))
 c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale))
 const ctx=c.getContext("2d",{colorSpace:"srgb"})
 ctx.imageSmoothingQuality="high"
 ctx.drawImage(b,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"))
 if(!blob||blob.size>16000000)throw Error("Normalized image exceeds 16 MB. Resize and retry.")
 return blob
 }finally{b.close()}
}
const photo=id=>photos.find(p=>p.id===id);
const refs=id=>[...new Set(photo(id).refs.filter(r=>r.slot!=="history").map(r=>r.source==="news"?"Article · "+(r.owner_id):"Gallery · "+albums.find(x=>x.id===r.owner_id)?.title))];
const visible=id=>photo(id).refs.some(r=>r.slot==="live");
const tag=live=>`<span class="flag ${live?"live":""}">${live?"Published":"Draft"}</span>`;
const img=id=>`<img src="${e(previews[id])}" alt="${e(photo(id)?.alt)}">`;
const select=(key,label,opts,v)=>`<select aria-label="${label}" name="${key}">${opts.map(x=>`<option ${x===v?"selected":""}>${e(x)}</option>`).join("")}</select>`;
const input=(name,label,value,required="")=>`<label>${label}<input name="${name}" ${required} maxlength="${name==="credit"?160:250}" value="${e(value)}"></label>`;
const association=x=>`<div class="pair"><label>Season${select("yr","Season",seasons,x.season)}</label><label>Game${select("gm","Game",byYear(x.season),x.game)}</label></div>`;
let tab=location.search.includes("gallery")?"Galleries":"Photo Library",host;
window.addEventListener("beforeunload",event=>{
 if([...document.querySelectorAll(".modalMedia[open]")].some(d=>d.unsaved?.())){event.preventDefault();event.returnValue=true}
});
function modal(parent,title,body){
 const d=document.createElement("dialog");d.className="mm modalMedia";parent.append(d);
 d.setAttribute("aria-label",title);
 d.innerHTML=`<header><h2>${e(title)}</h2>${btn("close","Close ×")}</header><div class="inside">${body}</div>`;
 d.onclose=()=>d.remove();d.oninput=ev=>ev.stopPropagation();
 d.onchange=ev=>{if(ev.target.name==="yr")d.querySelector("[name=gm]").outerHTML=select("gm","Game",byYear(ev.target.value),games[0])};
 const dismiss=ev=>{
   ev.preventDefault();ev.stopPropagation();
   if(!d.unsaved?.()||confirm("Discard unsaved changes or stop unfinished uploads?"))d.close()
 };
 d.oncancel=dismiss;
 d.querySelector("header button").onclick=dismiss;
 d.showModal();return d
}
const action=(el,fn)=>el.onclick=ev=>{const cmd=ev.target.closest("[data-mm]")?.dataset.mm;if(cmd&&cmd!=="close"){ev.stopPropagation();fn(...cmd.split(":"))}};
function grid(root,pick){
 const gallery=!pick&&tab==="Galleries";
 root.innerHTML=`<div class="filters"><input type="search" aria-label="Search library" placeholder="Search ${gallery?"galleries":"photos, credits or games"}…">${select("years","Filter season",["All seasons",...seasons])}${select("vis","Visibility",["All statuses","Published","Draft"])}</div><div class="result" aria-live="polite"></div><div class="tiles"></div>`;
 function update(){
 const [needle,y,v]=Array.from(root.querySelectorAll("input,select"),x=>x.value);
 const rows=(gallery?albums:photos).filter(x=>(y==="All seasons"||y===x.season)&&(v==="All statuses"||(v==="Published")===!!(gallery?x.live:visible(x.id)))&&[x.caption,x.title,x.credit,x.alt,x.game].join(" ").toLowerCase().includes(needle.toLowerCase()));
 root.querySelector(".result").textContent=rows.length+" "+(gallery?"galleries":"photos")+(rows.length?"":" · Try a different search or filter");
 root.querySelector(".tiles").innerHTML=rows.map(x=>btn("item:"+x.id,`<span class="frame">${img(gallery?x.cover:x.id)}${tag(gallery?x.live:visible(x.id))}</span><strong>${e(x.title||x.caption)}</strong><small>${x.season} · ${gallery?x.ids.length+" photos"+(x.pending?" · Draft edits":""):e(x.game)}</small>`,"tile")).join("");
 }
 root.oninput=ev=>{ev.stopPropagation();update()};update();
 action(root,(_,id)=>pick?pick(id):gallery?builder(albums.find(a=>a.id===id)):details(photo(id)))
}
window.photoShelf.saveGraphic=async(blob,id,title,date,gameId,valid)=>{
 const generation=epoch;
 const guard=()=>{check(generation);if(!valid())throw Error("Reopen the draft.")};
 const season=Number(date.slice(0,4));
 if(!season||!seasons.includes(String(season))||(gameId&&!state.games.some(g=>g.id===gameId&&g.date?.startsWith(season+"-"))))throw Error("Check the article date.");
 const png=await normalize(blob);
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await png.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
 const caption=title.slice(0,250);
 guard();
 const receipt=await api("reserve",{id,sha,sourceBytes:blob.size,normalizedBytes:png.size,caption,alt:caption,season,game:gameId||null});
 guard();
 if(!receipt.done)await api("upload/"+id,png);
 guard();
 if(!(await api("status/"+id)).done)throw Error("Save not confirmed.");
 guard();await reload();guard();
 if(!photo(id)||!previews[id])throw Error("Check the saved image in the library.");
 return id;
};
window.mediaPicker=(parent,pick,legacy,article)=>{
 const d=modal(parent,"Choose article cover",'<p>A draft image becomes visible when the article is published.</p><button type="button" class="old-art">Existing artwork</button><section></section>');
 if(article){
   const intro=d.querySelector(".inside p");
   intro.textContent="Private draft · "+article.context;
   const create=document.createElement("button");
   create.type="button";create.className="cmGold";create.textContent="Create in Creative Studio →";
   create.onclick=()=>{d.close();article.create()};
   intro.after(create);
 }
 d.querySelector(".old-art").onclick=()=>{d.close();legacy(pick)};
 grid(d.querySelector("section"),id=>{d.close();pick(id)})
};
window.renderMedia=el=>{
 host=el;
 host.innerHTML=`<div class="ccHero"><h1>Media Management</h1></div><section class="mm"><div class="note">10-photo pilot</div><div class="tools"><nav>${["Photo Library","Galleries","Videos"].map(t=>btn("tab:"+t,t,t===tab?"active":"")).join("")}</nav>${btn("add",tab==="Galleries"?"+ New gallery":"+ Upload photos","cmGold")}</div><section class="library"></section></section>`;
 action(el.querySelector(".tools"),(k,t)=>{
 if(k==="add")return tab==="Galleries"?builder():upload();
 if(t==="Videos"){window.openVideoTab=true;document.querySelector("#clubMenu [data-do=highlights]").click();return}
 tab=t;refresh()
 });grid(el.querySelector(".library"))
};
function refresh(){if(host.isConnected&&host.querySelector(".library"))renderMedia(host)}
function details(p){
 const used=refs(p.id);
 const d=modal(host,"Photo details",`<div class="split"><section>${img(p.id)}<p>${tag(visible(p.id))}</p><h3>Used in · ${used.length}</h3>${used.map(u=>"<p>"+e(u)+"</p>").join("")||"No references"}${used.length?"<p>Remove all article and gallery references before archiving.</p>":""}</section><form>${input("caption","Caption",p.caption,"required")}${input("alt","Alt text",p.alt,"required")}${input("credit","Photo credit (optional, 160 characters)",p.credit)}${association(p)}<footer><button type="button" data-mm="delete" ${used.length?"disabled":""}>Archive</button><button class="cmGold">Save changes</button></footer></form></div>`);
 const f=d.querySelector("form");
 const initial=JSON.stringify([...new FormData(f)]);
 d.unsaved=()=>initial!==JSON.stringify([...new FormData(f)]);
 f.onsubmit=ev=>{ev.preventDefault();if(!f.caption.value.trim()||!f.alt.value.trim())return alert("Enter caption and alt text.");persist("edit",{id:p.id,rev:p.rev,caption:f.caption.value.trim(),alt:f.alt.value.trim(),credit:f.credit.value,season:+f.yr.value,game:toGame(f.gm.value)},d)};
 action(d,()=>{if(!refs(p.id).length&&confirm("Archive this photo?")){persist("edit",{id:p.id,rev:p.rev,archive:true},d)}})
}
function builder(old){
 const a=structuredClone(old||{id:crypto.randomUUID(),title:"",season:seasons[0],game:games[0],ids:[]});
 const d=modal(host,old?"Edit gallery":"New gallery",`<div class="split"><section>${input("album","Gallery title",a.title)}${association(a)}<h3>Selected photos</h3><p>Choose a featured image and arrange the order.</p><div class="order"></div></section><section><h3>Photo library</h3><div class="browse"></div><div class="choose"></div><div class="pages"></div></section></div><div class="manage">${a.live?btn("hide","Unpublish"):""}</div><footer>${btn("preview","Preview")}${btn("draft","Save draft")}${btn("publish","Publish gallery","cmGold")}</footer>`);
 d.classList.add("builder");
 d.append(d.querySelector("footer"));
 const q=s=>d.querySelector(s);
 const snapshot=()=>JSON.stringify([q("[name=album]").value,q("[name=yr]").value,q("[name=gm]").value,a.ids,a.cover]);
 const initial=snapshot();d.unsaved=()=>snapshot()!==initial;
 const controls=q(".browse"), size=12;
 const year=q("[name=yr]");
 let page=0;
 controls.innerHTML='<input type="search" aria-label="Search available photos" placeholder="Search photos or credits…">'+
   '<div class="scope">'+select("availableYear","Available season",["All seasons",...seasons],year.value)+
   select("availableGame","Available game",["All games",...games],"All games")+'</div>'+
   btn("all","Full library")+btn("match","Match gallery")+'<p aria-live="polite"></p>';
 const filterYear=q("[name=availableYear]"),filterGame=q("[name=availableGame]"),search=controls.querySelector("input");
 function scope(all){
   filterYear.value=all?"All seasons":year.value;
   const current=q("[name=gm]").value;
   filterGame.value=all||current===games[0]?"All games":current;
   search.value="";page=0;available()
 }
 function available(){
   const term=search.value.toLowerCase().trim();
   const matches=photos.filter(p=>(filterYear.value==="All seasons"||filterYear.value===p.season)
     &&(filterGame.value==="All games"||filterGame.value===p.game)
     &&[p.caption,p.credit,p.alt,p.game].join(" ").toLowerCase().includes(term));
   const start=page*size,end=Math.min(start+size,matches.length);
   controls.querySelector("p").textContent=matches.length?(start+1)+"–"+end+" of "+matches.length+" photos · "+a.ids.length+" selected":"No matches · Try Full library";
   q(".choose").innerHTML=matches.slice(start,end).map(p=>btn("toggle:"+p.id,img(p.id)+e(p.caption),a.ids.includes(p.id)?"chosen":"")).join("");
   q(".choose").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.classList.contains("chosen")));
   q(".pages").innerHTML=(page?btn("prev","Previous"):"")+(end<matches.length?btn("next","Next photos"):"")
 }
 controls.oninput=ev=>{ev.stopPropagation();page=0;available()};
 d.addEventListener("change",ev=>{if(["yr","gm"].includes(ev.target.name))scope(false)});
 scope(false);
 function render(){
 available();
 q(".order").innerHTML=a.ids.map((id,i)=>`<div>${img(id)}${btn("star:"+id,id===a.cover?"★ Featured":"☆ Feature",id===a.cover?"chosen":"")}${i?btn("up:"+i,"↑ Move"):""}${btn("toggle:"+id,"Remove")}</div>`).join("")||"Select photos from the library."
 }
 render();
 action(d,(k,id)=>{
 if(k==="match"||k==="all")return scope(k==="all");
 if(k==="prev"||k==="next"){
   page+=k==="next"?1:-1;available();
   search.focus({preventScroll:true});controls.scrollIntoView({block:"start"});return
 }
 if(k==="toggle"){a.ids=a.ids.includes(id)?a.ids.filter(x=>x!==id):a.ids.concat(id);if(!a.ids.includes(a.cover))a.cover=a.ids[0];return render()}
 if(k==="star"){a.cover=id;return render()}
 if(k==="up"){a.ids.splice(id-1,0,...a.ids.splice(+id,1));return render()}
 if(k==="hide"){if(!confirm("Unpublish and discard unsaved changes?"))return;Object.assign(a,old)}else{
 a.title=q("[name=album]").value.trim();a.season=q("[name=yr]").value;a.game=q("[name=gm]").value;
 if(!a.title||!a.ids.length)return alert("Add a gallery title and at least one photo.");
 if(k==="preview")return modal(host,a.title,`<p>Public preview · ${e(a.season)} · ${e(a.game)}</p>${img(a.cover)}<div class="choose">${a.ids.map(i=>"<figure>"+img(i)+e(photo(i).caption)+"</figure>").join("")}</div>`);
 if(k==="publish"&&!confirm("Publish to the public Media Center?"))return
 }
 persist("gallery",{id:a.id,rev:a.rev||0,mode:k,work:{ids:a.ids,cover:a.cover,season:+a.season,game:toGame(a.game),title:a.title}},d)
 })
}
function upload(){
 const d=modal(host,"Upload photos",`<p>${pending.length?pending.length+" pending · Reselect the original files to resume. ":""}10 total including reservations. Select up to 50 still images.</p>${association({season:seasons[0]})}<div class="drop"><input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Choose photos"><p>JPEG, PNG or WebP · Up to 8 MB each. Export HEIC/HEIF as JPEG first.</p></div><div class="queue" aria-live="polite"></div><footer>${btn("run","Upload","cmGold")}</footer>`);
 const jobs=[],q=s=>d.querySelector(s);let busy=false;
 d.unsaved=()=>jobs.some(j=>j.step<4);
 const draw=()=>{
 q(".queue").innerHTML=jobs.map((j,i)=>`<div><strong>${e(j.name)}</strong> · ${e(j.state)}<progress max="4" value="${j.step}"></progress>${!busy&&j.step<4?btn("remove:"+i,"Remove"):""}</div>`).join("");
 d.querySelectorAll("select,input,[data-mm]:not([data-mm=close])").forEach(el=>el.disabled=busy);
 q("[data-mm=run]").disabled=busy||!jobs.some(j=>j.step<4)
 };
 function add(files){
 if(jobs.length+files.length>50)return alert("Select up to 50 files.");
 for(const f of files)jobs.push({file:f,name:f.name||photo(f).caption,state:"Queued",step:0});
 draw()
 }
 q("[type=file]").onchange=ev=>{add([...ev.target.files]);ev.target.value=""};draw();
 action(d,async(k,i)=>{
 if(k==="remove"){jobs.splice(i,1);return draw()}
 busy=true;
 for(const j of jobs.filter(x=>x.step<4)){
 try{
 j.step=1;j.state="Normalizing";draw()
 const blob=await normalize(j.file)
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("")
 const interrupted=pending.find(x=>x.sha===sha)
 if(interrupted&&!j.op){
 if(!confirm("Resume the pending upload with its original caption and associations?"))throw Error("Pending upload retained")
 j.op=interrupted
 }
 j.op??={id:crypto.randomUUID(),sha,sourceBytes:j.file.size,normalizedBytes:blob.size,caption:j.name.slice(0,250),alt:j.name.slice(0,250),season:+q("[name=yr]").value,game:toGame(q("[name=gm]").value)}
 if(!d.open)return
 const prior=await api("reserve",j.op)
 j.step=2;j.state="Processing";draw()
 if(!prior.done)await api("upload/"+j.op.id,blob)
 j.step=3;j.state="Checking receipt";draw()
 if(!(await api("status/"+j.op.id)).done)throw Error("Pending")
 await reload()
 j.step=4;j.state="Private draft added";draw()
 }catch(err){j.state=err.message;j.step=0;draw()}
 if(!d.open)return
 }
 busy=false;draw()
 });
 d.addEventListener("close",refresh)
}
})();






;
// ---- club-content.js
// 021. Existing public-only QA tables. No draft store or offline queue.
function contentVideoId(input){
  const value=String(input||"").trim(),valid=/^[\w-]{11}$/;
  if(valid.test(value))return value;
  if(/^v=[\w-]{11}$/.test(value))return value.slice(2);
  if(/^(embed|shorts|live)\/[\w-]{11}$/.test(value))return value.split("/")[1];
  try{
    const url=new URL(/^https?:\/\//i.test(value)?value:"https://"+value);
    if(url.username||url.password||url.port||!/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(url.hostname))return "";
    const id=youtubeVideoIdFromUrl(url.href);
    return valid.test(id)?id:"";
  }catch{return ""}
}
function contentPatch(media,row,old){
  const data=media?supabaseStorage.buildHighlightRow(row):supabaseStorage.buildNewsArticleRow(row);
  // The legacy news upsert would clear image_data_url. Never submit artwork columns here.
  const fields=media?["title","description","game_id","youtube_url","youtube_video_id","inning","play_type","player_ids"]:
    ["title","summary","category","article_date","game_id","body_html"];
  const patch={};
  for(const k of fields){
    const value=k==="body_html"?row.bodyHtml:data[k];
    if(!old||JSON.stringify(value)!==JSON.stringify(old[k]))patch[k]=value;
  }
  if(media&&(!old||row.tagsChanged)){
    patch.metadata={...old?.metadata,updated_from:"scorebook-app",categories:data.categories,category:data.category};
  }
  if(!old)patch.id=row.id;
  return patch;
}
window.createClubContent=function({root,setDirty,discard,legacy,leave}){
  const lab=location.origin==="http://127.0.0.1:4747"&&window.contentSample;
  const cfg=window.ScorebookSupabase;
  if(!window.ContentPublishing)return;
  const e=v=>escapeHtml(String(v??"")),mark="assets/branding/2027/lions-head.svg";
  const host=()=>root.querySelector("#editorial"),q=s=>host()?.querySelector(s);
  const btn=(k,label,id="",cls="")=>`<button type="button" class="${cls}" data-cmd="${k}" data-key="${e(id)}">${label}</button>`;
  const option=(k,label,value)=>`<option value="${e(k)}" ${k===value?"selected":""}>${e(label)}</option>`;
  const select=(key,items,v)=>`<select name="${key}">${items.map(x=>option(x,x,v)).join("")}</select>`;
  const input=(key,label,v="",type="text")=>`<label>${label}<input name="${key}" type="${type}" value="${e(v)}"></label>`;
  const area=(key,label,v)=>`<label>${label}<textarea rows="3" name="${key}">${e(v)}</textarea></label>`;
  const game=id=>state.games.find(g=>g.id===id);
  let media,raw,rows,editing,year,query,category,busy=false,dirty=false,epoch=0,scroll,identity,subscription;
  const date=r=>media?game(r.gameId)?.date:r.date;
  const season=r=>date(r)?.slice(0,4)||"Undated";
  const tags=r=>(r.categories||[]).map(highlightCategoryLabel).join(", ");
  const meta=r=>`<span class="cmMeta">${e(media?tags(r)||"YouTube":r.category)} · ${media?"Game":"Article"} date · ${e(date(r)||"Undated")}</span>`;
  const journal=window.ContentPublishing,photos=window.contentImages;
  const kind=()=>media?"media":"news";
  let entries=[],visibility="";
  const entry=id=>entries.find(x=>x.id===id);
  function unpack(data){
    entries=data;
    return entries.map(x=>x.record);
  }
  const status=r=>journal?(entry(r.id).visibility+(entry(r.id).draft&&entry(r.id).visibility==="published"?" · draft edits":"")+(entry(r.id).pin?" · featured "+entry(r.id).pin:"")):media&&!gameIsFinalSafe(r.gameId)?"Check game":"Published";
  const gameIsFinalSafe=id=>!!game(id)&&gameIsFinal(game(id));
  const video=r=>contentVideoId(r.youtubeVideoId)||contentVideoId(r.youtubeUrl);
  function art(r){
    const src=r.coverId&&photos?photos.url(r.coverId):media?(video(r)?youtubeThumbnailUrl(video(r)):""):safeNewsImageReference(r.imageUrl)||validNewsImageDataUrl(r.imageDataUrl)||safeNewsImageReference(r.thumbnailUrl);
    return `<img loading="lazy" alt="" src="${e(src||mark)}">`;
  }
  const msg=text=>{if(q("[role=status]"))q("[role=status]").textContent=text};
  function close(){
    window.photoShelf.clear();
    q(".cmLibrary")?.close();
    entries=[];visibility="";epoch++;subscription?.unsubscribe();subscription=null;
    q("dialog")?.remove();editing=rows=raw=null;busy=dirty=false;identity="";
  }
  function expire(){if(host()){close();leave()}}
  async function authorize(){
    if(!navigator.onLine)throw Error("Offline. Reconnect before saving.");
    if(!isAdminMode())throw Error("Administrator access required.");
    if(lab)return;
    const user=(await supabaseStorage.getClient().auth.getUser()).data.user;
    if(!user?.email||user.email.toLowerCase()!==identity||supabaseAdminEmail.toLowerCase()!==identity||
       !(await supabaseStorage.isAdminEmail(user.email)).data)throw Error("Verify your administrator sign-in.");
  }
  function open(page,key){
    media=page==="highlights";window.videoMode=media&&!!window.openVideoTab;window.openVideoTab=false;year=query=category="";scroll=0;
    identity=String(supabaseAdminEmail||"").toLowerCase();
    const token=++epoch;
    queueMicrotask(()=>load(token,key));
    return '<div id="editorial"><p role="status">Loading content…</p></div>';
  }
  async function load(token,key){
    try{
      await authorize();
      if(token!==epoch)return;
      if(!media&&!journal)throw Error("Publishing service unavailable. Reopen Lions Press Box.");
      if(!lab)subscription=supabaseStorage.getClient().auth.onAuthStateChange((_,s)=>{
        if(token===epoch&&(!s||s.user.email?.toLowerCase()!==identity))expire();
      }).data.subscription;
      const result=journal?{data:await journal.rpc("read",{k:kind()})}:lab?{data:lab.read(media)}:await (media?supabaseStorage.fetchHighlights():supabaseStorage.fetchNewsArticles({includeLegacyImageData:true}));
      if(token!==epoch||!host())return;
      if(result.error||result.missingTable)throw Error("Shared content unavailable. Reopen after reconnecting.");
      raw=journal?unpack(result.data):result.data;
      if(!key && media && !window.videoMode || !media){
        try{await window.photoShelf.load()}catch{if(media && token===epoch){window.videoMode=true;alert("Photos unavailable. Reconnect and reopen Media to try again.")}}
        if(token!==epoch||!host())return;
      }
      if(key&&media)window.videoMode=true;
      project();
      list();
      if(entry(key)?.visibility!=="archived"&&key&&rows.some(r=>r.id===key))edit(key);
    }catch(err){if(token===epoch)msg(err.message)}
  }
  function project(){
    rows=raw.map(x=>media?(x.game_id?supabaseStorage.highlightFromRow(x):{...supabaseStorage.highlightFromRow({...x,game_id:"unlinked"}),gameId:""}):{...supabaseStorage.newsArticleFromRow(x),category:x.category||"",coverId:x.cover_id})
      .sort(media?sortHighlightsNewestFirst:sortNewsArticlesNewestFirst);
  }
  function head(title,actions){
    return `<div class="cmHead"><h1>${title}</h1>${actions}</div><p role="status"></p>${lab?"<p>Design preview · Sample data · External playback disabled</p>":""}`;
  }
  function list(note="",focus=""){
    editing=null;setDirty(dirty=false);if(media&&!window.videoMode)return window.renderMedia(host());
    if(!media&&journal){dashboard();msg(note)}else{
    const years=[...new Set(rows.map(season))].sort().reverse();
    if(!years.includes(year))year="";
    const selector=`<select aria-label="Season" name="season">${option("","All seasons",year)+years.map(y=>option(y,y,year)).join("")}</select>`;
    host().innerHTML=head(media?"Media Management":"News Management",selector+(media&&photos?btn("photos","Photos & galleries"):"")+btn("new",media?"+ Add media":"+ New article","","cmGold"))+
      `<div class="cmTools"><b>${media?"Videos":"All articles"} <span id="cmCount"></span></b>
      ${media?'<select aria-label="Category" name="filter">'+HIGHLIGHT_FILTERS.map(t=>option(t.value==="all"?"":t.value,t.value==="all"?"All categories":t.label,category)).join("")+'</select>':""}
      ${journal?'<select name="visibility" aria-label="Status">'+option("","All states",visibility)+["published","draft","archived"].map(x=>option(x,x,visibility)).join("")+'</select>':""}
      <input type="search" aria-label="Search content" name="search" placeholder="Search ${media?"videos":"articles"}…" value="${e(query)}"></div>
      <div class="cmLayout ${media?"cmMedia":""}"><div class="cmResults"></div><div class="cmSide"></div></div>`+
      btn("legacy",media?"Existing highlight tools":"Season stories & existing news tools");
    results();msg(note);
    }
    root.scrollTop=scroll;
    if(focus)[...host().querySelectorAll('[data-cmd="edit"]')].find(b=>b.dataset.key===focus)?.focus({preventScroll:true});
  }
  function results(){
    const matches=rows.filter(r=>(!visibility||entry(r.id).visibility===visibility||visibility==="draft"&&entry(r.id).draft&&entry(r.id).visibility!=="archived")&&(!year||season(r)===year)&&(!category||r.categories.includes(category))&&
      [r.title,r.summary,r.category,r.description,tags(r)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
    q("#cmCount").textContent=matches.length;
    q(".cmResults").innerHTML=matches.map(r=>`<div class="cmRow">
      <div class="cmArt">${art(r)}${media&&video(r)?btn("watch","▶ Watch",r.id):""}</div>
      <div><h2>${e(r.title||"Untitled")}</h2><p>${e((r.summary||r.description||"").slice(0,150))}</p>${meta(r)}</div>
      <div class="cmEnd"><span>${status(r)}</span>${entry(r.id)?.visibility==="archived"?btn("restore","Restore to draft",r.id):btn("edit","Edit",r.id)}</div></div>`).join("")||
      (rows.length?"No matching results.":"No saved content yet.");
  }
  function games(r){
    const selectedYear=media?year:r.date?.slice(0,4)||r.listYear;
    const all=(media?completedGamesForHighlights():[...state.games].sort(sortGamesNewestFirst))
      .filter(g=>!selectedYear||selectedYear==="Undated"||g.date?.startsWith(selectedYear)||g.id===r.gameId);
    const missing=r.gameId&&!all.some(g=>g.id===r.gameId);
    return `<label>${media?"Completed game":"Linked game (optional)"}<select name="gameId">${option("",media?"Choose game":"None",r.gameId)}
    ${missing?option(r.gameId,"Existing link · "+r.gameId,r.gameId):""}
    ${all.map((g,i)=>option(g.id,[g.date,gameMatchupLabel(g),g.time,all.some(h=>h.id!==g.id&&h.date===g.date&&h.opponent===g.opponent)?"ID "+g.id:""].filter(Boolean).join(" · "),r.gameId)).join("")}</select></label>`;
  }
  function edit(id){
    if(!editing)scroll=root.scrollTop;
    const old=rows.find(r=>r.id===id);
    const r=old||{id:createId(media?"highlight":"news"),date:todayValue(),category:"Team News",categories:DEFAULT_HIGHLIGHT_CATEGORIES,playerIds:[]};
    if(!old&&!media&&/^\d{4}$/.test(year)&&!r.date.startsWith(year))r.date="";
    if(!old&&!media&&/^\d{4}$/.test(year))r.listYear=year;
    editing={r,old:raw.find(x=>x.id===id),changed:new Set()};
    const live=entry(id)?.visibility==="published";
    const lifecycle=journal&&old?'<div class="cmBar">'+(live?btn("unpublish","Unpublish")+btn(entry(id).pin?"clear":"feature",entry(id).pin?"Clear feature":"Feature for season"):"")+btn("archive","Archive")+"</div>":"";
    const save=(journal?btn("draft","Save draft"):"")+btn("save",(journal?live:old)?"Save published changes":"Publish","","cmGold");
    const info=lab?"<p>Sample data only. Reload to reset changes.</p>":"<p>Drafts are private. Publishing updates the website immediately.</p>";
    if(media){
      const players=state.roster.filter(p=>p.active!==false||r.playerIds.includes(p.id));
      const ids=[...new Set([...players.map(p=>p.id),...r.playerIds])];
      q(".cmLayout").classList.add("cmOpen");
      q(".cmSide").innerHTML=`<div class="cmPanel"><h3>${old?"Media details":"Add media"}</h3>
        ${old?art(r):""}${input("title","Title",r.title)}${input("youtubeUrl","YouTube URL or ID",r.youtubeUrl||r.youtubeVideoId)}
        ${btn("play","Open on YouTube")}${games(r)}${area("description","Description",r.description)}
        <fieldset><legend>Categories</legend>${HIGHLIGHT_FILTERS.slice(1).map(t=>`<label><input type="checkbox" name="tags" value="${t.value}" ${r.categories.includes(t.value)?"checked":""}>${e(t.label)}</label>`).join("")}</fieldset>
        ${input("inning","Inning",r.inning)}${input("playType","Play type",r.playType)}
        <label>Players<select name="players" multiple>${ids.map(k=>option(k,players.find(p=>p.id===k)?.name||k,r.playerIds.includes(k)?k:"")).join("")}</select></label>
        ${info}${lifecycle}<p role="alert"></p>${save}${btn("back","Cancel")}</div>`;
    }else{
      studio(r,old,live,lifecycle);
    }
    root.scrollTop=0;
    q('[name="title"]').focus();
  }
  function change(key){if(!media&&q(".pbActions [data-cmd=save]"))q(".pbActions [data-cmd=save]").outerHTML=btn("review","Review & publish","","cmGold");editing.changed.add(key);setDirty(dirty=true)}
  const field=k=>q('[name="'+k+'"]');
  function read(preview=false){
    const {r,changed}=editing;
    const value=k=>field(k).value.trim();
    function requireValue(k,ok,message){
      if(!ok){if(!media)showPane(["title","summary"].includes(k)?"Write":"Details");field(k).focus();field(k).setCustomValidity(message);field(k).reportValidity();throw Error(message)}
    }
    const row={...r,title:value("title"),gameId:value("gameId")};
    if(!preview)requireValue("title",row.title,"Enter a title.");
    if(media){
      row.youtubeUrl=value("youtubeUrl");row.youtubeVideoId=contentVideoId(row.youtubeUrl);
      if(!preview||row.youtubeUrl)requireValue("youtubeUrl",row.youtubeVideoId,"Enter a YouTube link or 11-character video ID.");
      if(row.youtubeUrl&&row.youtubeUrl===row.youtubeVideoId)row.youtubeUrl="https://www.youtube.com/watch?v="+row.youtubeVideoId;
      if(!preview)requireValue("gameId",gameIsFinalSafe(row.gameId),"Choose a completed game.");
      row.categories=[...host().querySelectorAll('[name=tags]:checked')].map(x=>x.value);
      row.tagsChanged=changed.has("tags");
      row.category=row.categories[0]||"";
      row.playerIds=[...field("players").selectedOptions].map(o=>o.value);
      for(const k of ["description","inning","playType"])row[k]=value(k);
    }else{
      row.category=value("category");row.summary=value("summary");row.date=value("date");
      if(!preview&&(!editing.old||editing.old.summary||journal&&!entry(r.id)?.published&&!editing.old.created_at))requireValue("summary",row.summary,"Enter an excerpt.");
      if(!preview&&!editing.old&&r.listYear)requireValue("date",row.date,"Set an article date for this season.");
      if(!preview&&row.gameId&&row.date&&game(row.gameId)?.date&&
        (!editing.old||changed.has("date")||changed.has("gameId")))
        requireValue("gameId",game(row.gameId).date.slice(0,4)===row.date.slice(0,4),"Choose a game in the article year.");
      row.bodyHtml=sanitizeNewsBodyHtml(q(".cmBody").innerHTML);
    }
    return row;
  }
  let layout="Grid",pane="Write",device="Desktop",choice,manual,featureYear,needle;
  const controls=(cmd,values,active)=>`<div class="pbSwitch">${values.map(v=>btn(cmd,v,v,v===active?"cmGold":"")).join("")}</div>`;
  const years=()=>[...new Set([...availableScheduleSeasons(),...rows.map(season),...entries.map(x=>x.published?.article_date?.slice(0,4))].filter(Boolean))].sort().reverse();
  const optionsFor=(value)=>years().map(y=>option(y,y,value)).join("");
  function published(){
    return normalizeNewsArticles(entries.filter(x=>x.visibility==="published"&&x.published).map(x=>supabaseStorage.newsArticleFromRow(x.published)),state.games);
  }
  const chosenYear=()=>/^\d{4}$/.test(year)?year:String(currentLeagueSeason());
  const eligible=y=>published().filter(r=>entry(r.id).published.article_date?.slice(0,4)===y);
  const pinned=y=>eligible(y).find(r=>entry(r.id).pin===Number(y));
  const latest=y=>published().find(r=>season(r)===y)||published()[0];
  function featurePanel(){
    const y=chosenYear(),pin=pinned(y),r=pin||latest(y);
    return `<section class="cmPanel pbFeature"><h3>Homepage Feature · ${e(y)}</h3>
      ${r?`${art(r)}<div><small>${pin?"Manual":"Automatic · Latest published"}${season(r)!==y?" · Previous coverage":""}</small>
      <h2>${e(r.title)}</h2><p>${e(r.summary)}</p></div>`:"<p>No published stories available.</p>"}
      <div class="cmBar">${btn("choose","Change featured article")}${r?btn("choose","Preview ›"):""}</div></section>`;
  }
  function featureDialog(){
    const dialog=document.createElement("dialog");
    dialog.className="pbDialog";dialog.setAttribute("aria-label","Homepage Feature");
    host().append(dialog);dialog.onclose=()=>dialog.remove();
    featureYear=chosenYear();device="Desktop";resetFeature();dialog.showModal();
  }
  function resetFeature(){
    choice=pinned(featureYear)?.id||"";manual=!!choice;needle="";paintFeature();
  }
  function paintFeature(){
    const dialog=q(".pbDialog");
    dialog.innerHTML=`<div class="pbBar"><h2>Homepage Feature</h2><select aria-label="Feature season" name="featureYear">${optionsFor(featureYear)}</select>${btn("dismiss","Close ×")}</div>
      <div class="pbSplit"><section><h3>Feature mode</h3>${controls("mode",["Automatic","Manual"],manual?"Manual":"Automatic")}
      <p>${manual?"Choose a published article dated in this season.":"Latest eligible published article. Other coverage is used if the season is empty."}</p>
      ${manual?`<input type="search" name="needle" aria-label="Search published articles" placeholder="Search published articles…" value="${e(needle)}"><div class="pbOptions"></div>`:""}</section>
      <section><h3>Homepage preview</h3>${controls("device",["Desktop","Mobile"],device)}<div class="pbHome"></div></section></div>
      <div class="pbBar"><span role="alert"></span>${btn("dismiss","Cancel")}${btn("applyFeature","Save feature","","cmGold")}</div>`;
    featureResults();
  }
  function featureResults(){
    const items=eligible(featureYear);
    if(manual)q(".pbOptions").innerHTML=items.filter(r=>r.title.toLowerCase().includes(needle.toLowerCase())).map(r=>btn("pickStory",art(r)+`<span>${e(r.title)}<small>${e(r.date)}</small></span>`,r.id,choice===r.id?"pbPicked":"")).join("")||"<p>No eligible matches.</p>";
    const r=manual?items.find(x=>x.id===choice):latest(featureYear);
    const preview=q(".pbHome");
    preview.classList.toggle("phone",device==="Mobile");
    preview.innerHTML=r?offseasonStoryCard(r):"<p>No article selected.</p>";
    preview.inert=true;
    const old=pinned(featureYear);
    q("[data-cmd=applyFeature]").disabled=manual?!r||old?.id===choice:!old;
  }
  function dashboard(){
    const crumb=root.querySelector(".workspace header > span");if(crumb)crumb.textContent=(year||"All seasons")+" · Admin";
    const scoped=rows.filter(r=>!year||season(r)===year);
    const cats=[...new Set(rows.map(r=>r.category).filter(Boolean))];
    host().innerHTML=`<div class="ccHero"><h1>Lions Press Box</h1><select aria-label="Season" name="season">${option("","All seasons",year)+optionsFor(year)}</select>
    <button type="button" disabled>AI Writer — Coming Later</button>${btn("new","+ New article","","cmGold")}</div>
    ${lab?"<p>Disposable sample data · Reload to reset</p>":""}<p role="status"></p>
    <div class="pbBar pbTools">${["","published","draft","archived"].map(k=>btn("visibility",(k||"All articles")+" "+scoped.filter(r=>!k||entry(r.id).visibility===k).length,k,visibility===k?"pbActive":"")).join("")}
    <input type="search" name="search" aria-label="Search articles" value="${e(query)}" placeholder="Search articles…">
    <select name="filter" aria-label="Category">${option("","All categories",category)+cats.map(c=>option(c,c,category)).join("")}</select>${controls("layout",["Grid","List"],layout)}</div>
    <div class="pbDesk"><div class="cmResults"></div>${featurePanel()}</div>${btn("legacy","Season stories & existing news tools")}`;
    articles();
  }
  function articles(){
    const matches=rows.filter(r=>(!year||season(r)===year)&&(!visibility||entry(r.id).visibility===visibility)&&(!category||category===r.category)&&
      [r.title,r.summary,r.category].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
    q(".cmResults").innerHTML=`<div class="pb${layout}">${matches.map(r=>{
      const state=entry(r.id).visibility;
      return `<article>${art(r)}<div><h2>${e(r.title||"Untitled")}</h2><p>${e(r.summary)}</p></div>
      <small>${e(r.category)} · ${e(r.date||"Undated")}</small><span class="pbBadge ${state}">${e(status(r))}</span>
      ${state==="archived"?btn("restore","Restore",r.id):btn("edit","Edit",r.id)}</article>`;
    }).join("")||"<p>"+(rows.length?"No matching articles.":"No saved articles yet.")+"</p>"}</div>`;
  }
  function studio(r,old,live,lifecycle){
    pane="Write";device="Desktop";
    const categories=[...new Set([r.category,"Team News","Game Recap","Player News","Game Preview",...rows.map(x=>x.category)].filter(Boolean))];
    host().innerHTML=`<div class="pbBar">${btn("back","← Library")}<h2>${old?"Edit":"New"} Article</h2><span class="pbBadge ${live?"published":""}">${old?e(status(r)):"Unsaved"}</span></div>
      ${lab?"<p>Disposable sample · Changes reset on refresh.</p>":""}
      ${live?"<p class='pbWarning'>This article is published. Saving a draft leaves the public version unchanged. Confirming publication replaces it.</p>":""}
      <div class="pbTabs">${controls("pane",["Write","Details","Preview"],pane)}</div>
      <div class="pbStudio" data-pane="Write">
      <section class="pbPaper">${input("title","Headline",r.title)}${area("summary","Summary",r.summary)}
      <div class="pbBar">Article body ${["Bold","Italic","Bullets","Numbered"].map((v,i)=>btn("format",v,["strong","em","ul","ol"][i])).join("")}</div>
      <div class="cmBody" role="textbox" aria-label="Article body" aria-multiline="true" contenteditable="true">${sanitizeNewsBodyHtml(r.bodyHtml)}</div>
      <small class="pbCount"></small></section>
      <section class="cmPanel pbDetails"><h3>Publishing details</h3><p class="pbSeason"></p><label>Category${select("category",categories,r.category)}</label>
      ${input("date","Article date",r.date,"date")}${games(r)}<h3>Featured image</h3><div class="cmCover">${art(r)}</div>
      ${photos?btn("photos","Choose cover")+'<button type="button" data-cmd="undoCover" hidden>Undo cover change</button><p class="pbCoverNote" aria-live="polite">Only this private draft will change.</p>':"<p>Image library unavailable. Existing artwork retained.</p>"}${lifecycle}</section>
      <section class="cmPanel pbPreview"><div class="pbBar">${btn("pane","Details","Details")}${controls("device",["Desktop","Mobile"],device)}</div><div class="pbRead"></div></section></div>
      <div class="pbBar pbActions"><span role="status"></span>${btn("back","Cancel")}${btn("draft","Save draft")}${btn("pane","Preview","Preview","pbDesktop")}${btn("review",live?"Review changes":"Review & publish","","cmGold")}</div>`;
    counts();
  }
  function pickCover(token){
    const draft=editing,trigger=q('[data-cmd="photos"]'),container=host();
    const title=field("title").value.trim(),date=field("date").value,gameId=field("gameId").value;
    const category=field("category").value,gameLabel=field("gameId").selectedOptions[0]?.textContent;
    const context=[title||"Untitled article",category,date,gameId&&gameLabel].filter(Boolean).join(" · ");
    const current=()=>token===epoch&&draft===editing&&!!draft&&trigger.isConnected&&isAdminMode()&&
      identity===String(supabaseAdminEmail||"").toLowerCase()&&field("category").value===category&&field("gameId").value===gameId&&field("date").value===date&&field("title").value.trim()===title;
    const feedback=text=>{if(current()){q(".pbCoverNote").textContent=text;trigger.focus({preventScroll:true})}};
    async function review({id,blob,valid=current,source}){
      if(!current()||!valid())return;
      const url=blob?URL.createObjectURL(blob):photos.url(id);
      if(!url)return feedback("Image unavailable. Choose another cover.");
      const dialog=document.createElement("dialog");
      dialog.className="pbCoverReview";dialog.setAttribute("aria-label","Review cover");
      dialog.innerHTML=`<small>Private draft</small><h2>Review cover</h2><p>${e(context)}</p>
        <div class="pbCrops"><figure>Article · 3:2<img alt="Article preview"></figure><figure>News grid · 5:2<img alt="News grid preview"></figure></div>
        <p>${blob?"Saves a private image to the library. ":""}The full image fits inside each frame. Only this draft’s cover changes. Save the article separately to keep the change.</p>
        <p role="status"></p><footer><button type="button">Back</button><button type="button">Cancel</button><button type="button" disabled>${blob?"Save & Attach to Article":"Use cover"}</button></footer>`;
      const imgs=[...dialog.querySelectorAll("img")],status=dialog.querySelector('[role=status]');
      const [backButton,cancel,apply]=dialog.querySelectorAll("button");
      const op=crypto.randomUUID();
      let saving=false;
      const safe=()=>current()&&valid()&&dialog.open;
      const watch=setInterval(()=>{if(dialog.open&&!safe()){dialog.close();if(current())feedback("Review closed. Check the library and reopen the cover.")}},250);
      dialog.oncancel=ev=>{ev.preventDefault();if(!saving)cancel.click()};
      dialog.onclose=()=>{clearInterval(watch);if(blob)URL.revokeObjectURL(url);dialog.remove()};
      backButton.onclick=()=>{dialog.close();if(!source&&current())trigger.click()};
      cancel.onclick=()=>{dialog.close();source?.close();feedback("Current cover kept.")};
      apply.onclick=async()=>{
        if(saving||!safe())return;
        saving=true;for(const b of [backButton,cancel,apply])b.disabled=true;
        status.textContent="Checking access…";
        try{
          await authorize();if(!safe())return;
          if(blob){
            status.textContent="Saving private image…";
            id=await window.photoShelf.saveGraphic(blob,op,title||"Article cover",date,gameId,safe);
          }
          if(!safe())return;
          (draft.covers??=[]).push({cover:draft.cover,changed:draft.changed.has("cover_id")});
          draft.cover=id;change("cover_id");q(".cmCover").innerHTML=art({coverId:id});
          q("[data-cmd=undoCover]").hidden=false;
          dialog.close();source?.close();feedback("Cover updated · Unsaved draft only");
        }catch(err){
          status.textContent=err.message+" Cover unchanged. Check the library before starting a new upload.";
        }finally{saving=false;for(const b of [backButton,cancel,apply])b.disabled=false}
      };
      document.body.append(dialog);dialog.showModal();
      try{await Promise.all(imgs.map(img=>{img.src=url;return img.decode()}));if(safe())apply.disabled=false}
      catch{status.textContent="Cannot preview this image. Go back to choose another."}
    }
    async function create(){
      try{
        const {studio}=await import("./core/studio.js?v=ol40062031");
        await authorize();
        if(current())await studio({title,gameId,context,current,review});
      }catch{feedback("Studio unavailable. Check your staff session and retry.")}
    }
    window.mediaPicker(container,id=>review({id}),pick=>photos.open(container,authorize,pick),{context,create});
  }

  function counts(){
    q(".pbCount").textContent=`Headline ${field("title").value.length} · Summary ${field("summary").value.length} · Body ${q(".cmBody").textContent.length} characters`;
    q(".pbSeason").textContent="Season · "+(field("date").value.slice(0,4)||"Set by article date");
  }
  function showPane(next){
    pane=next;q(".pbStudio").dataset.pane=pane;
    q(".pbTabs").innerHTML=controls("pane",["Write","Details","Preview"],pane);
    if(pane==="Preview")renderCopy();
  }
  function renderCopy(){
    const r=read(true),dest=q(".pbRead");
    // A private object URL belongs only to the current editor, never the public reader.
    const cover=editing.cover||r.coverId;
    const privateUrl=cover && photos?.url(cover);
    const tpl=document.createElement("template");
    tpl.innerHTML=publicNews.reader(r.id,[r]);
    const article=tpl.content.querySelector("article");
    if(privateUrl){
      const frame=article.querySelector(".tn-art"),image=frame.querySelector("img");
      frame.classList.remove("tn-fallback");
      image.removeAttribute("data-backup");
      image.src=privateUrl;
      image.alt=r.title||"Draft cover";
    }
    article.querySelector(".tn-paper").insertAdjacentHTML("afterbegin",`<small>${e(r.category)}</small>`);
    if(r.summary&&r.bodyHtml)article.querySelector(".tn-body").insertAdjacentHTML("beforebegin",`<p>${e(r.summary)}</p>`);
    dest.classList.toggle("phone",device==="Mobile");dest.replaceChildren(article);
  }
  async function write(op,id,patch,token){
    await authorize();
    if(token!==epoch)return;
    const data=await journal.rpc("save",{k:kind(),item:id,expected:entry(id)?.revision||0,op,patch});
    if(token!==epoch||!isAdminMode())return;
    raw=unpack(data);project();visibility="";
    list(lab?"Sample only · Resets on reload.":op==="draft"?"Private draft saved.":op==="restore"?"Restored to draft.":"Saved.",id);
    if(!lab&&op!=="draft"){await journal.invalidate();requestSupabaseRefresh("editorial",{force:true,skipWhenHidden:false})}
  }
  async function persist(r,token,op){
    const {old,changed}=editing;
    const patch=contentPatch(media,r,old);
    // 021B takes the stable identity as item, outside the permitted article fields.
    if(journal&&!media)delete patch.id;
    if(photos&&!media&&changed.has("cover_id"))patch.cover_id=editing.cover;
    if(old){
      const keys={body_html:"body",game_id:"gameId",article_date:"date",player_ids:"players",play_type:"playType",youtube_url:"youtubeUrl",youtube_video_id:"youtubeUrl",metadata:"tags"};
      for(const k in patch)if(!changed.has(keys[k]||k))delete patch[k];
      if(!Object.keys(patch).length&&(!journal||op==="draft"||entry(r.id).visibility==="published"&&!entry(r.id).draft))throw Error("No changes to save.");
      if("body_html" in patch&&sanitizeNewsBodyHtml(old.body_html)!==old.body_html.trim()&&
        !confirm("This article has older formatting. Saving this body will retain only the formatting shown in Preview. Continue?"))return;
    }
    if(media&&(!old||changed.has("youtubeUrl"))&&rows.some(x=>x.id!==r.id&&video(x)===r.youtubeVideoId)&&
      !confirm("Another record uses this video. Keep both entries?"))return;
    if(journal&&op==="draft")return write("draft",r.id,patch,token);
    if(!confirm(lab?"Publish in the sample session only?":old?"Update the public site now?":"Publish publicly now?"))return;
    await authorize();
    if(epoch!==token)return;
    if(journal)return write("publish",r.id,patch,token);
    let saved;
    if(lab)saved=await lab.write(media,patch,old);
    else{
      const table=supabaseStorage.getClient().from(media?"game_highlights":"news_articles");
      const request=old?table.update(patch).eq("id",old.id).eq("updated_at",old.updated_at):table.insert(patch);
      const result=await request.select("*").single().abortSignal(AbortSignal.timeout(18000));
      if(result.error||result.data?.id!==r.id)throw Error("Save unconfirmed. Check the shared list before retrying. The record may have changed.");
      saved=result.data;
    }
    if(epoch!==token||!isAdminMode())return;
    if(!lab&&String(supabaseAdminEmail||"").toLowerCase()!==identity){expire();return}
    raw=[saved,...raw.filter(x=>x.id!==saved.id)];project();
    const key=media?"highlights":"newsArticles";
    state[key]=[rows.find(x=>x.id===r.id),...(state[key]||[]).filter(x=>x.id!==r.id)].sort(media?sortHighlightsNewestFirst:sortNewsArticlesNewestFirst);
    list(lab?"Updated sample only.":"Published changes saved.",r.id);
    if(!lab){
      saveState({markLiveGamesDirty:false,capturePendingScoring:false});
      render();
      requestSupabaseRefresh(media?"highlight-save":"news-save",{force:true,skipWhenHidden:false,invalidateBaseline:false});
    }
  }
  function back(){
    if(!discard())return;
    list("",editing.r.id);
    if(!q(":focus"))q("[data-cmd=new]").focus({preventScroll:true});
  }
  function format(tag){
    const sel=getSelection(),body=q(".cmBody");
    if(!sel.rangeCount||!body.contains(sel.anchorNode)||!body.contains(sel.focusNode)||sel.isCollapsed)return msg("Select text to format.");
    const range=sel.getRangeAt(0),node=document.createElement(tag);
    if(tag==="ul"||tag==="ol"){
      const lines=sel.toString().split(/\n+/);
      range.deleteContents();
      for(const text of lines){const item=document.createElement("li");item.textContent=text;node.append(item)}
    }else node.append(range.extractContents());
    range.insertNode(node);range.selectNodeContents(node);sel.removeAllRanges();sel.addRange(range);
    change("body");counts();if(pane==="Preview")renderCopy();msg("");
  }
  root.addEventListener("mousedown",ev=>{if(ev.target.closest('#editorial [data-cmd=format]'))ev.preventDefault()});
  root.addEventListener("paste",ev=>{
    if(!ev.target.closest("#editorial .cmBody"))return;
    ev.preventDefault();
    const sel=getSelection();
    if(!sel.rangeCount||!q(".cmBody").contains(sel.getRangeAt(0).commonAncestorContainer))return;
    const range=sel.getRangeAt(0),fragment=document.createDocumentFragment();
    const text=ev.clipboardData.getData("text/plain");
    if(!text)return;
    for(const line of text.split(/\r?\n/)){
      if(fragment.childNodes.length)fragment.append(document.createElement("br"));
      fragment.append(document.createTextNode(line));
    }
    const last=fragment.lastChild;
    range.deleteContents();range.insertNode(fragment);sel.collapse(last,last.length);change("body");counts();if(pane==="Preview")renderCopy();
  });
  root.addEventListener("drop",ev=>{if(ev.target.closest("#editorial .cmBody"))ev.preventDefault()});
  root.addEventListener("error",ev=>{
    if(ev.target.matches?.("#editorial img")&&ev.target.getAttribute("src")!==mark){
      ev.target.src=mark;ev.target.alt="Image unavailable";
    }
  },true);
  root.addEventListener("input",ev=>{
    if(!ev.target.closest("#editorial")||ev.target.closest(".cmLibrary"))return;
    const {name,value}=ev.target;
    if(!media&&name==="featureYear"){featureYear=value;resetFeature();return}
    if(!media&&name==="needle"){needle=value;featureResults();return}
    if(!media&&name==="season"){year=value;dashboard();return}
    if(!media&&name==="search"){query=value;articles();return}
    if(!media&&name==="filter"){category=value;articles();return}
    if(name==="visibility"){visibility=value;results()}
    else if(name==="search"){query=value;results()}
    else if(name==="season"){year=value;results()}
    else if(name==="filter"){category=value;results()}
    else if(editing){
      ev.target.setCustomValidity?.("");change(name||"body");
      if(name==="gameId"&&!media&&!editing.old&&!editing.changed.has("date")&&game(value)?.date){
        field("date").value=game(value).date;
      }
      if(name==="date"&&!media){
        const selected=field("gameId").value;
        field("gameId").parentElement.outerHTML=games({date:value,gameId:selected});
      }
      if(!media){counts();if(pane==="Preview")renderCopy()}
    }
  });
  root.addEventListener("click",async ev=>{
    const b=ev.target.closest("#editorial [data-cmd]");
    if(!b||busy||!isAdminMode())return;
    const {cmd,key}=b.dataset,token=epoch;
    if(!media){
      if(cmd==="layout"){layout=key;dashboard();return}
      if(cmd==="visibility"){visibility=key;dashboard();return}
      if(cmd==="choose"){featureDialog();return}
      if(cmd==="mode"){manual=key==="Manual";paintFeature();return}
      if(cmd==="pickStory"){choice=key;featureResults();return}
      if(cmd==="device"){device=key;if(editing){q(".pbPreview .pbSwitch").outerHTML=controls("device",["Desktop","Mobile"],device);renderCopy()}else paintFeature();return}
      if(cmd==="pane"){showPane(key);q(".pbStudio").scrollIntoView({block:"nearest"});return}
    }
    if(cmd==="undoCover"&&!media&&editing?.covers?.length){
      const prior=editing.covers.pop();
      editing.cover=prior.cover;
      if(!prior.changed)editing.changed.delete("cover_id");
      q(".cmCover").innerHTML=art(prior.cover?{coverId:prior.cover}:editing.r);
      b.hidden=!editing.covers.length;q(".pbCoverNote").textContent="Previous cover restored.";
      q('[data-cmd="photos"]').focus({preventScroll:true});return;
    }
    if(cmd==="photos"){
      const original=editing;
      if(media&&editing&&!discard())return;
      if(media&&editing)editing=null;
      try{await authorize();await window.photoShelf.load()}catch{return alert("Photo library unavailable. Check your staff session and reconnect.")}
      if(media){window.videoMode=false;return list()}
      if(token===epoch&&original&&original===editing)pickCover(token);
      return;
    }
    if(cmd==="dismiss")return q("dialog").close();
    if(cmd==="format")return format(key);
    if(cmd==="back")return back();
    if(cmd==="legacy"){if(discard())legacy(media?"highlights":"newsEditor");return}
    if(cmd==="new"||cmd==="edit"){if(discard()){setDirty(dirty=false);edit(key)}return}
    const feedback=text=>{if(q("[role=alert]"))q("[role=alert]").textContent=text;else msg(text)};
    try{
      if(!media&&cmd==="applyFeature"){
        const target=manual?eligible(featureYear).find(r=>r.id===choice):pinned(featureYear);
        if(!target||!confirm(lab?"Change sample feature only?":"Change the public homepage feature for "+featureYear+"?"))return;
        busy=true;q(".pbDialog").inert=true;
        await write(manual?"feature":"clear",target.id,{},token);return;
      }
      if(!media&&cmd==="review"){
        read();showPane("Preview");
        q(".pbPreview").scrollIntoView({block:"start"});
        q(".pbActions [data-cmd=review]").outerHTML=btn("save","Confirm publication","","cmGold");
        msg("Check the preview before publishing.");return;
      }
      if(cmd==="watch"||cmd==="play"){
        const id=cmd==="watch"?video(rows.find(x=>x.id===key)):contentVideoId(field("youtubeUrl").value);
        if(!id||!navigator.onLine||lab)return feedback(lab?"Sample mode blocks external playback.":"Check the YouTube link and connection.");
        window.open("https://www.youtube.com/watch?v="+id,"_blank","noopener,noreferrer");return;
      }
      if(journal&&["restore","unpublish","archive","feature","clear"].includes(cmd)){
        if(!discard()||!confirm(({restore:"Restore privately for review?",archive:"Archive this item? Public links and features will stop working.",unpublish:"Hide from the website? Public links and features will stop working.",feature:"Replace the feature for the published season? Draft changes stay private.",clear:"Return to automatic feature selection?"})[cmd]))return;
        busy=true;host().inert=true;await write(cmd,key||editing.r.id,{},token);return;
      }
      const r=read(cmd==="draft");
      if(!media&&!r.title){showPane("Write");field("title").focus();throw Error("Enter a headline.");}
      busy=true;b.disabled=true;feedback(cmd==="save"?"Saving…":"Checking access…");
      host().inert=true;
      await persist(r,token,cmd);
    }catch(err){if(token===epoch)feedback(err.message||"Save unconfirmed. Check the shared list.")}
    finally{if(token===epoch&&host()){busy=false;if(q(".pbDialog"))q(".pbDialog").inert=false;b.disabled=false;host().inert=false}}
  });
  return {open,close,busy:()=>busy,escape(){if(q(".pbDialog[open]")){q(".pbDialog").close();return true}if(!editing)return false;back();return true}};
};


;
// ---- season-control.js
// Public projection only. Never store the privileged preparation payload.
const seasonControl = (() => {
  const env = window.ScorebookSupabase;
  const enabled = false;
  const key = "oakmont.jan15-isolated.022."+env?.url;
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
  const rehearsalKey="oakmont.jan15-isolated.homeRehearsal.v1";
  const qaRoot="https://disabled.invalid/jan15-isolated/";
  let opted=enabled && self===top && location.origin+location.pathname===qaRoot &&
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
        const {create}=await import("./features/view.js?v=build-419");
        if(!valid())return;
        actor=who;listener=new AbortController();
        ui=create(valid,listener.signal,rehearsalKey,()=>stopRehearsal(true));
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
      stopRehearsal();note.textContent=err.code==="42501"?"Administrator authorization required.":"Shared settings unavailable. "+(snapshot?"Last known public default · "+snapshot.current.yr+" · "+phase[snapshot.current.phase]:"No verified configuration.");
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
      ${!n?button("prepare",titles.prepare,true):action==="activate"?button("activate","Review "+year+" activation →"):"Complete the current season before activation."}</article>
      <article class="seasonCard"><h3 class="settings22">Season settings</h3><form></form></article></div>
      <article class="seasonCard"><small>Season lifecycle</small><h2>${y} · ${phase[c.phase]}</h2><p>Opening Day · ${displayDate(c)}</p>
      <p>Dates never trigger changes. Completing a season returns Home to the recap and cannot be undone.</p>
      ${action&&action!=="activate"?button(action,titles[action],true):""} ${button("preview","Preview public defaults")}</article>${pages}</div>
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
    if(page==="season")return '<section class="sc22 season11"><div role="status" aria-live="polite">Checking QA…</div><div class="body22"></div></section>';
    return '<section class="sc22"><a class="qa-preview-link" href="https://disabled.invalid/jan15-isolated/?qaSeason=regular" target="_blank" rel="noopener">Preview homepage ↗</a><div role="status">Loading QA status…</div><div class="body22"></div></section>';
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
 if(location.origin!=='https://disabled.invalid'||!location.pathname.startsWith('/jan15-isolated/')||
    env?.environment!=='qa'||env.url!=='https://unconfigured.invalid'||window!==top)return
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

 const key='oakmont.jan15-isolated.rehearsal.date.v1'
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
   const id='oakmont.jan15-isolated.identity.v1.'+p.start+'.'+p.end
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




;
// ---- league-branding.js
// Pure directory and artwork helpers. The registry remains the sole published source.
const leagueBranding = (() => {
  const hex = s => /^#?[\da-f]{6}$/i.test(s.trim()) ? "#"+s.trim().replace("#","").toUpperCase() : "";
  const neutral="#17263D";
  const colors=["primary","secondary","atmosphere"];
  function directory(registry,year){
    return registry.directoryEntries().map(({id,aliases})=>{
      const b=registry.teamBrand(id,"opponent",year);
      return {id,name:b.name,short:b.shortName,code:b.abbreviation,alias:b.name,aliases,
        primary:b.primary||neutral,secondary:b.secondary||"#F4F1EA",atmosphere:b.atmosphere,
        review:!b.primary,repo:b.logo,source:"repo",archived:false,version:0};
    });
  }
  function validate(d,teams,normalize){
    if(!d.name.trim()||!d.short.trim()||!d.code.trim())return "Enter a full name, display name and abbreviation.";
    if(!/^[a-z0-9]{1,6}$/i.test(d.code))return "Use 1–6 letters or digits for the abbreviation.";
    const keys=[d.name,d.short,d.code,d.alias].filter(s=>s.trim()).map(normalize);
    if(keys.some(k=>!k))return "Use recognizable names and aliases.";
    for(const t of teams){
      if(t.id===d.id)continue;
      if([t.id,t.name,t.short,t.code,t.alias,...t.aliases].some(x=>keys.includes(normalize(x))))
        return "Name, alias or code conflicts with "+t.name+". Resolve the mapping before saving.";
    }
    if(colors.some(k=>!hex(d[k])))return "Correct the highlighted six-digit colors.";
    return "";
  }
  function palette(data){
    const bins=new Map();
    for(let i=0;i<data.length;i+=4){
      if(data[i+3]<204)continue;
      const rgb=[data[i],data[i+1],data[i+2]],max=Math.max(...rgb),min=Math.min(...rgb);
      const key=rgb.map(v=>v>>4).join(",");
      if(!bins.has(key))bins.set(key,{sum:[0,0,0],n:0,weight:0});
      const bin=bins.get(key);
      bin.n++;bin.weight+=(max<36||min>222 ? .09 : 1)*(1+(max-min)/170);
      rgb.forEach((v,j)=>bin.sum[j]+=v);
    }
    if(!bins.size)throw Error("No opaque pixels to sample. Enter colors manually.");
    const list=[...bins.values()].sort((a,b)=>b.weight-a.weight).map(b=>b.sum.map(v=>v/b.n));
    const main=list[0],light=main[0]*.21+main[1]*.72+main[2]*.07;
    const chroma=a=>a.map(x=>x-Math.min(...a));
    const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
    const second=list.find(c=>distance(chroma(main),chroma(c))>100 && distance(main,c)>90)
      ||list.find(c=>distance(c,main)>155 && Math.max(...chroma(c))<36);
    const format=a=>"#"+a.map(v=>Math.round(v).toString(16).padStart(2,"0")).join("").toUpperCase();
    const strength=Math.min(.84,155/Math.max(...main,1));
    return {primary:format(main),secondary:second?format(second):light>145?neutral:"#F4F1EA",
      atmosphere:format(main.map((v,i)=>v*strength+[23,38,61][i]*(1-strength)))};
  }
  function sample(image,size=112){
    const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    const ratio=size/Math.max(image.naturalWidth,image.naturalHeight);
    ctx.drawImage(image,0,0,image.naturalWidth*ratio,image.naturalHeight*ratio);
    return ctx.getImageData(0,0,size,size).data;
  }
  function dimensions(bytes,type){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const text=(start,len)=>String.fromCharCode(...bytes.slice(start,start+len));
    const u32=(i,little=false)=>view.getUint32(i,little);
    const bad=()=>{throw Error("Invalid or unsupported file. Choose a static PNG or WebP.");};
    let w,h;
    if(bytes.length<30)bad();
    if(type==="image/png" && text(0,8)==="\x89PNG\r\n\x1a\n" && u32(8)===13 && text(12,4)==="IHDR"){
      w=u32(16);h=u32(20);
      let i=8;
      while(i+12<=bytes.length){
        const kind=text(i+4,4);
        if(kind==="acTL")bad();
        const end=i+8+u32(i);
        if(end+4>bytes.length)bad();
        let crc=-1;
        for(let j=i+4;j<end;j++){
          crc^=bytes[j];
          for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
        }
        if((~crc>>>0)!==u32(end))bad();
        i=end+4;
        if(kind==="IEND")break;
      }
      if(i!==bytes.length||text(i-8,4)!=="IEND")bad();
    }else if(type==="image/webp"&&text(0,4)==="RIFF"&&text(8,4)==="WEBP"&&u32(4,true)+8===bytes.length){
      let i=12;
      while(i+8<=bytes.length){
        const n=u32(i+4,true),kind=text(i,4);
        if(kind==="ANIM"||kind==="ANMF"||i+8+n>bytes.length)bad();
        let x,y;
        if(kind==="VP8X"&&n===10){
          if(bytes[i+8]&2)bad();
          x=1+(u32(i+12,true)&0xffffff);y=1+(u32(i+14,true)>>>8);
        }else if(kind==="VP8L"&&n>=5&&bytes[i+8]===47){
          const bits=u32(i+9,true);x=1+(bits&16383);y=1+((bits>>>14)&16383);
        }else if(kind==="VP8 "&&n>=10){
          x=view.getUint16(i+14,true)&16383;y=view.getUint16(i+16,true)&16383;
        }else if(kind!=="ALPH"&&kind!=="ICCP"&&kind!=="EXIF"&&kind!=="XMP ")bad();
        if(x!==undefined){if(w!==undefined&&(x!==w||y!==h))bad();w=x;h=y}
        i+=8+n+n%2;
      }
      if(i!==bytes.length)bad();
    }else bad();
    if(!w||!h||w>2048||h>2048)throw Error("Choose artwork up to 2048 × 2048 pixels.");
    return [w,h];
  }
  async function validateFile(file){
    if(!file?.size||file.size>500000)throw Error("Choose a nonempty file up to 500,000 bytes.");
    if(!((file.type==="image/png"&&/\.png$/i.test(file.name))||(file.type==="image/webp"&&/\.webp$/i.test(file.name))))
      throw Error("Only PNG and WebP files are allowed.");
    const [w,h]=dimensions(new Uint8Array(await file.arrayBuffer()),file.type);
    const image=new Image(),url=URL.createObjectURL(file);
    try{
      image.src=url;await image.decode();
      if(w!==image.naturalWidth||h!==image.naturalHeight)throw Error("Invalid dimensions.");
      const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,w,h).data;
      let clear=false,visible=false;
      for(let i=3;i<data.length;i+=4){if(data[i]<32)clear=true;if(data[i]>100)visible=true}
      if(!clear||!visible)throw Error("Use a visible mark with a transparent background.");
    }finally{URL.revokeObjectURL(url)}
  }
  return {hex,neutral,colors,directory,validate,palette,sample,dimensions,validateFile};
})();

;
// ---- league-directory.js
// Loaded only by the isolated QA host. The bundled resolver remains authoritative for other years.
window.LeagueDirectory=(()=>{
  const config=window.ScorebookSupabase,qa="https://unconfigured.invalid";
  if(!(location.origin==="https://disabled.invalid"&&location.pathname.startsWith("/jan15-isolated/"))||config?.environment!=="qa"||config.url!==qa)return null;
  const client=config.getClient(),registry=window.MatchupImages,original=registry.teamBrand;
  const key="oakmont.jan15-isolated.league019:2027:v1";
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
    if(!client||!navigator.onLine)throw Error("Connect to QA and sign in.");
    const {data,error}=await client.rpc("league019_"+name,body);
    if(error)throw Error(error.code==="P0001"?error.message:"QA request failed. Check your admin session and connection.");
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
    if(file)throw Error("Uploads unavailable on hosted QA. Existing images are retained.");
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

;
// ---- club-league.js
// Disposable --league harness or the explicitly gated QA directory.
window.createLeaguePreview=function({root,discard,setDirty}){
  const store=window.LeagueDirectory;
  let saving=false;
  const registry=window.MatchupImages, tools=leagueBranding, year="2027";
  const snapshot=window.ScorebookLeagueStandingsCache;
  const sourceYear=String(snapshot?.season||"");
  const oak="oakmont-lions";
  const teams=tools.directory(registry,year);
  const find=id=>teams.find(t=>t.id===id);
  const evidence=new Map(), catalog=new Map(), files=new Map(), alignments=new Map();
  for(const t of teams){
    const external=window.ScorebookNabaRostersCache?.teams?.find(x=>x.teamKey===t.id);
    if(external)t.aliases.push(external.teamCode,external.nabaKey,external.teamName);
    t.mapped=!!external;
    const brand=(store?.original||registry.teamBrand)(t.id,"opponent",year);
    if(t.id!==oak)for(const path of brand.sources)catalog.set(path,brand);
  }
  for(const row of snapshot?.rows||[]){
    const id=registry.teamBrand(row.teamName,"opponent",sourceYear).id;
    if(id&&snapshot.division==="AA"){
      evidence.set(id,"AA");
      find(id)?.aliases.push(row.teamName,row.teamCode,row.id);
    }
  }
  const opponents=()=>teams.filter(t=>t.id!==oak);
  const host=()=>root.querySelector("#leagueAdmin"),q=s=>host()?.querySelector(s);
  const e=v=>escapeHtml(String(v??""));
  const observer=createMatchupObserver();
  const button=(k,label,primary=false,disabled=false)=>`<button type="button" data-lg="${k}" class="${primary?"gold":""}" ${disabled?"disabled":""}>${e(label)}</button>`;
  const option=(val,text,current)=>`<option value="${e(val)}" ${val===current?"selected":""}>${e(text)}</option>`;
  const swatches=t=>tools.colors.map(k=>`<i title="${e(t[k])}" style="background:${tools.hex(t[k])||tools.neutral}"></i>`).join("");
  const titles={primary:"Primary",secondary:"Secondary",atmosphere:"Matchup background"};
  const urls=new Map();
  function url(file){
    if(!urls.has(file))urls.set(file,URL.createObjectURL(file));
    return urls.get(file);
  }
  function release(){
    for(const resource of urls.values())URL.revokeObjectURL(resource);
    urls.clear();
  }
  let draft,base,selected,tab,season,assignment,initial,revision=0,atRevision,dirty=false;
  let search="",filter="Active",suggested=null,generation=0,checking=false,mode="Away",file=null,failed=false;
  function brand(t,local=files.get(t.id)){
    const original=(store?.original||registry.teamBrand)(t.id,"opponent",year);
    const art=t.source==="repo"?catalog.get(t.repo):null;
    const remote=t.source==="upload"&&store?.objectUrl(t.id,t.objectKey);
    const sources=art?art.sources.slice(art.sources.indexOf(t.repo)):local&&t.source==="upload"?[url(local),...original.sources]:remote?[remote,...original.sources]:[];
    return {...original,id:t.id,name:t.name||"Opponent",shortName:t.short||"Opponent",
      abbreviation:/^[a-z0-9]{1,6}$/i.test(t.code)?t.code.toUpperCase():"OPP",
      sources,logo:sources[0]||"",legacy:art?.legacy||"",facing:art?.facing,
      opticalScale:art?.opticalScale,opticalShiftY:art?.opticalShiftY,
      atmosphere:sources.length&&tools.hex(t.atmosphere)||tools.neutral};
  }
  const mark=b=>`<span class="lgMark" role="img" aria-label="${e(b.name)}">${registry.logoMarkup(b)}</span>`;
  function matchup(){
    const final=view==="Score Card";
    const game={date:year+"-01-01",opponent:draft.name,lionsSide:mode==="Away"?"away":"home",
      status:final?"completed":"scheduled",score:final?{lions:3,opponent:2}:null};
    return renderHeadToHead(game,{variant:"compact",statusLabel:final?"Final · Sample":"Next game · Sample",previewRival:brand(draft,file)});
  }
  function changed(value=true){
    dirty=value;setDirty(value);
    if(q(".lgState"))q(".lgState").textContent=value?"Unsaved changes":"";
  }
  function message(s="",bad=false){
    const out=q(".lgMsg");
    if(out){out.textContent=s;out.classList.toggle("bad",bad)}
  }
  function invalidate(){generation++;suggested=null;checking=false;failed=false}
  function choose(t){
    invalidate();selected=t?.id||"";
    base=t||{id:uuid(),name:"",short:"",alias:"",aliases:[],code:"",repo:"",source:"repo",
      primary:tools.neutral,secondary:"#F4F1EA",atmosphere:tools.neutral,review:true,archived:false,version:0};
    draft=structuredClone(base);file=files.get(base.id)||null;atRevision=revision;changed(false);
  }
  function loadSeason(y){
    season=y;review=false;
    initial=new Map(y===sourceYear?evidence:alignments.get(y));
    assignment=new Map(initial);atRevision=revision;changed(false);
  }
  function close(){
    invalidate();observer?.disconnect();release();file=null;draft=null;
  }
  function hydrate(doc){
    revision=doc.revision;
    const order=registry.brandIds;
    const items=doc.teams.map(t=>({...t,primary:t.primary||tools.neutral,secondary:t.secondary||"#F4F1EA",
      review:!t.primary||!t.secondary,alias:t.alias||"",aliases:t.aliases||[],source:t.objectKey?"upload":"repo"}));
    teams.splice(0,teams.length,...items.sort((a,b)=>(order.indexOf(a.id)+1||999)-(order.indexOf(b.id)+1||999)));
    evidence.clear();alignments.clear();
    for(const row of doc.alignment){
      const y=String(row.season);
      if(!alignments.has(y))alignments.set(y,new Map());
      (y===sourceYear?evidence:alignments.get(y)).set(row.team,row.division);
    }
  }
  function open(){
    if(!store)return ready();
    const token=++generation;
    store.read().then(doc=>{
      if(token!==generation||!host()||!isAdminMode())return;
      hydrate(doc);host().outerHTML=ready();observeMatchups(host(),observer);
    }).catch(()=>{if(token===generation&&host())host().textContent="QA directory unavailable. Reconnect, sign in as an administrator and reopen League & Opponents."});
    return '<div id="leagueAdmin" role="status">Loading QA directory…</div>';
  }
  function ready(){
    if(!teams.length)return '<p role="alert">Directory unavailable. Reload the local preview.</p>';
    tab="directory";branding=mapping="All";layout="Grid";season=year;filter="Active";search="";choose(opponents()[0]);
    return '<div id="leagueAdmin">'+markup()+'</div>';
  }
  let layout="Grid",branding="All",mapping="All",view="Matchup Card",review=false;
  const choices=["AA","Other","Unassigned"];
  const label=k=>k==="AA"?"AA Division":k==="Other"?"Outside AA":k;
  const division=t=>assignment.get(t.id)||"Unassigned";
  const status=t=>`<span class="pill ${t.archived?"muted":"ok"}">${t.archived?"Archived":"Active"}</span>`;
  const mapped=t=>`<span class="pill ${t.mapped?"":"warn"}">${t.mapped?"Mapped":"Review"}</span>`;
  const switcher=(k,items,current)=>`<div class="lgTabs">${items.map(x=>`<button type="button" data-lg="${k}" data-value="${x}" aria-pressed="${x===current}" class="${x===current?"gold":""}">${x}</button>`).join("")}</div>`;
  const select=(k,title,items,current)=>`<select name="${k}" aria-label="${title}">${items.map(x=>option(x,title+" · "+x,current)).join("")}</select>`;
  function rows(){
    const result=opponents().filter(t=>(filter==="All"||t.archived===(filter==="Archived"))&&
      (branding==="All"||!!brand(t).logo===(branding==="Logo"))&&(mapping==="All"||!!t.mapped===(mapping==="Mapped"))&&
      [t.name,t.short,t.code,t.alias,...t.aliases].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
    if(!result.length)return "<p>No matching opponents.</p>";
    return (layout==="List"?'<div class="lgHead"><span>Logo</span><span>Team</span><span>Abbr</span><span>Colors</span><span>Directory</span><span>League</span><span>Artwork</span><span>Action</span></div>':"")+result.map(t=>{
      const b=brand(t);
      return `<article style="--tint:${b.logo?b.atmosphere:tools.neutral}">
        ${mark(b)}<div><h3>${e(t.short)}</h3><small>${e(t.name)}</small></div>
        <small>${e(t.code)}</small><div>${swatches(t)}</div>${status(t)}${mapped(t)}<small>${b.logo?"Logo":"Initials"}</small>
        <button type="button" class="gold" data-lg="select" data-id="${e(t.id)}" aria-label="Manage ${e(t.name)}">Manage Team</button></article>`;
    }).join("");
  }
  function directory(){
    const all=opponents(),archived=all.filter(t=>t.archived).length;
    return `<div class="lgFlex"><strong>${all.length-archived} Active · ${archived} Archived · ${all.filter(t=>!t.mapped).length} need mapping review</strong>${button("add","+ Add Opponent",true)}</div>
    <div class="lgFilters"><input type="search" name="lookup" aria-label="Find an opponent" placeholder="Find an opponent…" value="${e(search)}">
    ${select("filter","Directory",["Active","Archived","All"],filter)}${select("branding","Branding",["All","Logo","Initials"],branding)}${select("mapping","Mapping",["All","Mapped","Review"],mapping)}${switcher("layout",["Grid","List"],layout)}</div>
    <div class="lgRows ${layout}">${rows()}</div>`;
  }
  function live(){
    const b=brand(draft);
    return `<h3>Branding Live Preview</h3>${switcher("view",["Matchup Card","Score Card","Team Identity"],view)}
    <div class="lgPreview">${view==="Team Identity"?`<div class="lgFlex">${mark(b)}<div><h3>${e(b.shortName)}</h3><small>${e(b.name)} · ${e(b.abbreviation)}</small>${swatches(draft)}</div></div>`:matchup()}</div>
    <div class="lgFlex">Lions venue ${switcher("mode",["Away","Home"],mode)}</div>
    <small>Illustrative only · No game data</small>
    <div class="lgSample">${mark(registry.teamBrand(oak))} Lions <b>3 – 2</b> ${mark(b)} ${e(b.shortName)}</div>
    <div class="lgFlex">${mark(b)}<strong>${e(b.shortName)}</strong>${e(b.abbreviation)}</div>`;
  }
  function editor(){
    const input=(k,title,max)=>`<label>${title}<input name="${k}" maxlength="${max}" value="${e(draft[k])}"></label>`;
    return `<div class="lgFlex">${button("back","← Directory")}<h2>${selected?"Edit":"Add"} Opponent</h2></div>
    <div class="lgEdit"><div><h3>Team Identity</h3>
    ${input("name","Full team name",120)}
    <div class="lgFields">${input("short","Display name",40)}${input("code","Abbreviation",6)}<div>Status<br>${status(draft)}</div></div>
    <h3>Team Branding</h3>
    <div class="lgArt"><div class="lgLogo">${mark(brand(draft))}</div><div>
    <label>Repository asset<select name="asset">${draft.objectKey?option("@existing","Keep current stored logo",draft.source==="upload"?"@existing":""):""}${option("","Initials only",draft.source==="repo"?draft.repo:null)}
    ${[...catalog].map(([path,b])=>option(path,b.shortName+" · "+path.split("/").pop(),draft.source==="repo"?draft.repo:null)).join("")}</select></label>
    <div class="lgFields">${tools.colors.map(k=>`<div><label for="lg-${k}">${titles[k]}</label><div class="lgPair">
    <input type="color" aria-label="${titles[k]} picker" data-picker="${k}" value="${tools.hex(draft[k])||base[k]}">
    <input id="lg-${k}" data-hex="${k}" aria-describedby="err-${k}" value="${e(draft[k])}" spellcheck="false"></div><small id="err-${k}"></small></div>`).join("")}</div>
    </div></div><div class="lgFlex">${button("suggest","Suggest colors from logo")}${button("restore","Restore saved colors")}</div>
    <div class="lgProposal" role="status"></div>
    <h3>League Mapping</h3><div class="lgFlex">${input("alias","NABA source name / alias",120)}<div>Mapping status<br>${mapped(draft)}</div></div>
    <small>Aliases do not confirm NABA membership.</small></div>
    <div class="lgLive">${live()}</div></div>
    <div class="lgActions">${selected?button("archive",draft.archived?"Restore":"Archive"):""}${button("cancel","Cancel")}${button("save",selected?"Save Changes":"Save Opponent",true)}</div>`;
  }
  const seasons=()=>[...seededLeagueSeasonSet([...availableScheduleSeasons(),sourceYear])].sort().reverse();
  const editable=()=>season===year&&season!==sourceYear;
  const prior=()=>String(Number(season)-1);
  const previous=()=>prior()===sourceYear?evidence:alignments.get(prior());
  function alignment(){
    const group=k=>teams.filter(t=>division(t)===k);
    const count=k=>group(k).length;
    const changes=teams.filter(t=>division(t)!==(initial.get(t.id)||"Unassigned"));
    const line=t=>`<div class="lgLine">${mark(t.id===oak?registry.teamBrand(oak):brand(t))}<div><strong>${e(t.short)}</strong><small>${e(t.name)}${t.archived?" · Archived":""}</small></div>
      ${editable()&&!t.archived&&t.id!==oak?`<select data-team="${e(t.id)}" aria-label="Move ${e(t.name)}">${option("","Move…","")}${choices.filter(k=>k!==division(t)).map(k=>option(k,label(k))).join("")}</select>`:"Locked"}</div>`;
    return `<div class="lgFlex"><label>Season <select name="year">${seasons().map(y=>option(y,y,season)).join("")}</select></label>
    ${editable()?`<span class="pill warn">Scheduling draft</span>${button("copy","Copy "+prior()+" Alignment",false,!previous()?.size||review)}`:"Read only"}</div>
    <p>Unassigned means no placement recorded. ${editable()?"Moves stay local until saved. Saving changes scheduling priority only.":"Showing recorded assignments."} No official NABA placement is implied.</p>
    <div class="lgCounts">${[...choices,"Total teams"].map(k=>`<div>${label(k)}<b>${choices.includes(k)?count(k):teams.length}</b></div>`).join("")}</div>
    ${review?`<section class="lgReview"><h3>Alignment Review · ${season}</h3>${changes.map(t=>`<div class="lgFlex"><strong>${e(t.name)}</strong>${label(initial.get(t.id)||"Unassigned")} → ${label(division(t))}</div>`).join("")||"<p>No changes to review.</p>"}</section>`:
    `<div class="lgBoard">${choices.map(k=>`<section><h3>${label(k)} · ${count(k)}</h3>${group(k).map(line).join("")||"<p>No teams</p>"}</section>`).join("")}</div>`}
    ${editable()?`<div class="lgActions"><strong>${count("Unassigned")} unassigned</strong>${button("discard","Discard")}${review?button("revise","Back")+button("align","Save Scheduling Alignment",true,!changes.length):button("review","Review Alignment",true)}</div>`:""}`;
  }
  function markup(){
    return `<div class="ccHero"><h1>League &amp; Opponents</h1></div>
    <div class="lgFlex"><div class="lgTabs">${button("directory","Opponent Directory",tab!=="alignment")}${button("alignment","Season Alignment",tab==="alignment")}</div>
    <small class="lgNetwork">${navigator.onLine?(store?"QA · 2027 branding":"Local preview"):"Offline · Save unavailable"}</small></div>
    <div class="lgState" role="status">${dirty?"Unsaved changes":""}</div>
    ${tab==="directory"?directory():tab==="edit"?editor():alignment()}<div class="lgMsg" role="status"></div>`;
  }
  function refresh(){
    observer?.disconnect();release();host().innerHTML=markup();
    observeMatchups(host(),observer);
  }
  function preview(){
    observer?.disconnect();
    q(".lgLive").innerHTML=live();
    q(".lgLogo").innerHTML=mark(brand(draft));
    observeMatchups(host(),observer);
  }
  function updateColor(k,value){
    const valid=tools.hex(value);
    draft[k]=valid||value;
    if(valid)q('[data-picker="'+k+'"]').value=valid;
    q("#lg-"+k).setAttribute("aria-invalid",String(!valid));
    q("#err-"+k).textContent=valid?"":"Use #RRGGBB";
    changed();
  }
  async function suggest(){
    const src=brand(draft,file).logo,token=++generation;
    suggested=null;
    const out=q(".lgProposal");
    out.textContent="Sampling locally…";
    try{
      if(!src||failed||checking)throw Error();
      const img=new Image();img.src=src;await img.decode();
      if(token!==generation)return;
      suggested=tools.palette(tools.sample(img));
      out.innerHTML=tools.colors.map(k=>`<span><i style="background:${suggested[k]}"></i>${titles[k]} ${suggested[k]}</span>`).join("")+button("apply","Apply Suggested Colors");
    }catch{if(token===generation)out.textContent="Cannot sample this logo. Enter colors manually."}
  }

  const active=ev=>host()?.contains(ev.target)&&isAdminMode();
  root.addEventListener("input",ev=>{
    if(!active(ev))return;
    const t=ev.target,k=t.dataset.picker||t.dataset.hex;
    if(t.name==="lookup"){search=t.value;q(".lgRows").innerHTML=rows();return}
    if(k){
      updateColor(k,t.value);
      if(t.dataset.picker)q("#lg-"+k).value=draft[k];
      preview();
    }else if(["name","short","alias","code"].includes(t.name)){
      draft[t.name]=t.value;changed();preview();
    }
    message();
  });
  root.addEventListener("change",ev=>{
    if(!active(ev))return;
    const t=ev.target,v=t.value;
    if(t.dataset.hex&&tools.hex(v))t.value=tools.hex(v);
    if(t.name==="filter"){filter=v;q(".lgRows").innerHTML=rows()}
    if(t.name==="branding"||t.name==="mapping"){
      if(t.name==="branding")branding=v;else mapping=v;q(".lgRows").innerHTML=rows();
    }
    if(t.name==="asset"){
      invalidate();draft.source=v==="@existing"?"upload":"repo";draft.repo=v==="@existing"?"":v;
      q(".lgProposal").textContent="";preview();changed();
    }
    if(t.name==="year"){
      if(!discard()){t.value=season;return}
      loadSeason(v);refresh();
    }
    if(t.dataset.team&&editable()){
      if(!choices.includes(v)||t.dataset.team===oak||!find(t.dataset.team)||find(t.dataset.team).archived)return;assignment.set(t.dataset.team,v);changed();
      refresh();
    }
  });
  async function persist(action,payload,logo){
    const view=host();
    saving=true;view.inert=true;message(logo?"Verifying and uploading logo…":"Saving to QA…");
    try{
      const doc=await store.save(atRevision,action,payload,logo);
      if(host()!==view||!isAdminMode())return;
      hydrate(doc);
      if(action==="align")loadSeason(season);else {choose(find(payload.id));tab="directory";filter=base.archived?"Archived":"Active";search="";branding=mapping="All";}
      refresh();host().scrollIntoView();message("Saved to QA.");
    }catch(error){
      if(host()===view)message(error.message+" Draft retained. Reopen to check shared status.",true);
    }finally{saving=false;view.inert=false}
  }
  function save(k){
    if(k==="save"&&selected&&!dirty)return message("No changes to save.");
    if(!navigator.onLine)return message("Offline. Reconnect to save. Draft retained.",true);
    if(atRevision!==revision)return message("Data changed. Discard and reopen.",true);
    if(k==="align"){
      if(!review||!editable()||!seasons().includes(season))return;
      for(const [id,val] of assignment){
        if(!find(id)||!["AA","Other","Unassigned"].includes(val)||
          ((find(id).archived||id===oak)&&initial.get(id)!==val))return message("Check assignments.",true);
      }
      if(store)return persist("align",{season,changes:Object.fromEntries([...assignment].filter(([id,v])=>initial.get(id)!==v))});
      alignments.set(season,new Map(assignment));revision++;loadSeason(season);
    }else if(k==="archive"){
      if(!selected||!discard()||!confirm((base.archived?"Restore ":"Archive ")+base.name+" for future selection? Games, stats, assignments and official standings stay unchanged."))return;
      if(store)return persist("archive",{id:base.id,archived:!base.archived});
      base.archived=!base.archived;revision++;choose(base);
    }else{
      const error=tools.validate(draft,teams,registry.normalizeOpponentName);
      if(error)return message(error,true);
      if(checking||failed||draft.source==="upload"&&!file&&!draft.objectKey)return message("Select a valid logo first.",true);
      if(draft.source==="repo"&&draft.repo&&!catalog.has(draft.repo))return message("Unknown asset.",true);
      if(store){
        const {id,name,short,code,alias,primary,secondary,atmosphere}=draft;
        const repo=draft.source==="repo";
        return persist("save",{id,existing:!!selected,name,short,code:code.toUpperCase(),alias,
          primary:base.review&&primary===tools.neutral?null:primary,
          secondary:base.review&&secondary==="#F4F1EA"?null:secondary,atmosphere,repo:repo?draft.repo:null,objectKey:repo?null:draft.objectKey||null},repo?null:file);
      }
      if(selected)draft.aliases=[...new Set([...draft.aliases,base.name,base.short,base.code,base.alias])];
      for(const field of ["name","short","alias"])draft[field]=draft[field].trim();
      draft.code=draft.code.toUpperCase();draft.version++;
      if(draft.source==="upload")files.set(draft.id,file);else files.delete(draft.id);
      if(selected)Object.assign(base,draft);else teams.push(draft);
      revision++;choose(find(draft.id));
    }
    refresh();message("Saved in preview only · Resets on reload.");
  }
  root.addEventListener("click",ev=>{
    const t=ev.target.closest("[data-lg]");
    if(!t||!active(ev))return;
    const k=t.dataset.lg;
    message();
    if(saving)return;
    if(k==="archive")return save(k);
    if(k==="save"||k==="align"){
      if(checking)return message("Checking artwork. Wait for validation.",true);
      const rev=revision,view=host();
      view.inert=true;message(store?"Saving to QA…":"Saving preview…");
      requestAnimationFrame(()=>{
        view.inert=false;
        if(host()===view&&isAdminMode()&&rev===revision)save(k);
      });
      return;
    }
    if(k==="layout"){layout=t.dataset.value;refresh();return}
    if(k==="mode"||k==="view"){
      if(k==="mode")mode=t.dataset.value;else view=t.dataset.value;
      preview();q('[data-lg="'+k+'"][aria-pressed=true]').focus({preventScroll:true});return;
    }
    if(k==="review"||k==="revise"){review=k==="review";refresh();host().scrollIntoView();return}
    if(k==="suggest")return suggest();
    if(k==="apply"||k==="restore"){
      const palette=k==="apply"?suggested:base;
      if(!palette)return;
      for(const field of tools.colors){updateColor(field,palette[field]);q("#lg-"+field).value=draft[field]}
      preview();return;
    }

    if(k==="copy"&&editable()&&previous()?.size){
      const adds=[],keep=[];
      for(const [id,val] of previous()){
        if(id===oak||!find(id)||find(id).archived||val==="Unassigned")continue;
        if(assignment.has(id))keep.push(find(id).short+" stays "+assignment.get(id)+" (prior "+val+")");
        else adds.push([id,val]);
      }
      const diff="Add: "+(adds.map(([id,v])=>find(id).short+" → "+v).join(", ")||"none")+". Keep: "+(keep.join(", ")||"none");
      if(confirm("Copy "+prior()+" → "+season+" as draft only? "+diff)&&adds.length){
        for(const [id,v] of adds)assignment.set(id,v);
        changed();refresh();message(diff);
      }
      return;
    }
    if(k===tab||!discard())return;
    invalidate();review=false;
    if(k==="alignment"||k==="discard"){file=null;draft=null;tab="alignment";loadSeason(season)}
    else if(k==="add"||k==="select"){tab="edit";view="Matchup Card";mode="Away";choose(k==="add"?null:find(t.dataset.id))}
    else{tab="directory";changed(false)}
    refresh();host().scrollIntoView();
    if(tab==="edit")q('[name="name"]').focus({preventScroll:true});
  });
  root.addEventListener("error",ev=>{
    if(host()?.contains(ev.target)&&ev.target.matches("img.team-mark"))registry.fallbackLogo(ev.target);
  },true);

  for(const k of ["online","offline"])window.addEventListener(k,()=>{
    if(host())q(".lgNetwork").textContent=navigator.onLine?(store?"Online":"No shared writes"):"Offline · Save unavailable";
  });
  return {open,close,locked:()=>saving};
};
if(location.origin==="http://127.0.0.1:4744")window.addEventListener("load",async()=>{
  await window.ScorebookStorage?.ready;
  if(isAdminMode()){clubhouse.enter();document.querySelector('#club [data-do="standings"]')?.click()}
});

;
// ---- club-score.js
// Only an explicitly committed final enters the game queue.
function scoreDraftModel(){
  const keys=["lions","opponent"];
  function create(){
    const row=()=>({score:"",runs:Array(7).fill(""),hits:"",errors:""});
    return {lions:row(),opponent:row(),innings:""};
  }
  const number=(raw,max=99)=>typeof raw==="string"&&/^(0|[1-9]\d*)$/.test(raw)&&Number(raw)<=max;
  function analyze(data,home){
    const away=keys.find(k=>k!==home), count=data.lions.runs.length;
    const invalid=[], totals={}, complete={};
    if(data.innings!==""&&(!number(data.innings)||Number(data.innings)!==count))invalid.push("innings");
    const result=keys.every(k=>number(data[k].score));
    for(const k of keys){
      const row=data[k];
      for(const field of ["score","hits","errors"]){
        if(row[field]!==""&&!number(row[field],field==="score"?99:999))invalid.push(k+"."+field);
      }
      let sum=0,seen=false;
      complete[k]=true;
      row.runs.forEach((v,i)=>{
        if(v===""){complete[k]=false;return}
        if(v==="X"&&k===home&&i===count-1&&(!data.innings||Number(data.innings)===count)&&result&&Number(row.score)>Number(data[away].score))return;
        if(!number(v)){invalid.push(k+"."+i);complete[k]=false;return}
        seen=true;sum+=Number(v);
      });
      totals[k]=seen||complete[k]?sum:null;
    }
    const full=Number(data.innings)===count&&keys.every(k=>complete[k]);
    const mismatch=result&&keys.every(k=>complete[k])&&keys.some(k=>totals[k]!==Number(data[k].score));
    const outcome=!result?"":data.lions.score===data.opponent.score?"Tie":Number(data.lions.score)>Number(data.opponent.score)?"Lions win":"Lions loss";
    return {invalid,totals,full,mismatch,result,outcome};
  }
  function resize(data,n){
    if(!Number.isInteger(n)||n<1||n>99)return false;
    if(keys.some(k=>data[k].runs.slice(n).some(v=>v!=="")))return false;
    for(const k of keys)while(data[k].runs.length<n)data[k].runs.push("");
    for(const k of keys)data[k].runs.length=n;
    return true;
  }
  function eligible(g){
    if(g?.id&&gameIsFinal(g)&&!g.cancelledAt&&!g.canceledAt)
      return g.manualRecord?.version===1||(!g.manualRecord&&![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(m=>Object.keys(m||{}).length));
    return !!g?.id&&["scheduled","rescheduled","active"].includes(g.status)&&!gameIsFinal(g)&&!gameIsPostponed(g)&&
      !g.cancelledAt&&!g.canceledAt&&!g.events?.length&&!g.atBat?.pitches?.length&&!g.currentPlateAppearanceId&&
      !g.pendingScoring&&!g.score?.lions&&!g.score?.opponent&&
      ![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(map=>Object.keys(map||{}).length);
  }
  // Local-only envelope. Never attach a proposal to a syncable game.
  function validate(d,home){
    if(!keys.includes(home)||!d||typeof d.innings!=="string")return false;
    if(!keys.every(k=>Array.isArray(d[k]?.runs)&&d[k].runs.length>0&&d[k].runs.length<=99&&
      d[k].runs.length===d.lions.runs.length&&[d[k].score,d[k].hits,d[k].errors,...d[k].runs].every(v=>typeof v==="string")))return false;
    return !analyze(d,home).invalid.length;
  }
  function encode(d,id,home){
    if(!id||!validate(d,home))throw Error("Invalid line");
    const value=v=>v===""?null:Number(v);
    const rows={};
    for(const k of keys){
      const r=d[k];
      rows[k]={score:value(r.score),hits:value(r.hits),errors:value(r.errors),
        halves:r.runs.map(v=>v===""?{state:"unknown"}:v==="X"?{state:"skipped"}:{state:"played",runs:Number(v)})};
    }
    return {version:2,gameId:id,home,confirmedInnings:value(d.innings),rows};
  }
  function decode(record,id,home){
    if(record==null)return create();
    if(record.version===1&&validate(record.data,home)){
      // An explicit 376 length can coexist with partial halves.
      return structuredClone(record.data);
    }
    const line=record.line;
    if(![2,3].includes(record.version)||line?.version!==2||line.gameId!==id||line.home!==home)throw Error("Incompatible line");
    const text=n=>{if(n===null)return "";if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid number");return String(n)};
    const d={innings:text(line.confirmedInnings)};
    for(const k of keys){
      const r=line.rows[k];
      d[k]={score:text(r.score),hits:text(r.hits),errors:text(r.errors),runs:r.halves.map(h=>{
        if(h.state==="played"&&h.runs!=null)return text(h.runs);
        if(h.runs===undefined&&(h.state==="skipped"||h.state==="unknown"))return h.state==="unknown"?"":"X";
        throw Error("Invalid half");
      })};
    }
    if(!validate(d,home))throw Error("Invalid line");
    return d;
  }
  function canConfirm(d,home){
    const a=analyze({...d,innings:String(d.lions.runs.length)},home);
    return a.full&&!a.invalid.length;
  }
  return {keys,create,number,analyze,resize,eligible,encode,decode,canConfirm};
}

// Pure, opt-in readers for isolated compatibility tests. No draft lookup or live binding.
function scoreLineProjection(game,line){
  const model=scoreDraftModel(),home=lionsSide(game)==="home"?"lions":"opponent";
  const d=model.decode({version:2,line},game.id,home);
  const rows=boxScoreTeams(game).map(t=>{
    const r=d[t.key];
    return {...t,cells:r.runs.map(v=>v||"—"),runs:gameIsFinal(game)?game.score?.[t.key]??"—":"—",hits:r.hits||"—",errors:r.errors||"—"};
  });
  return {innings:d.lions.runs.map((_,i)=>i+1),rows,confirmed:d.innings};
}

function scoreDraftStore(){
  // Read, compare and mutate in one transaction. Random revisions prevent ABA after discard.
  return (key,authorized,expected,proposal)=>new Promise((resolve,reject)=>{
    const request=indexedDB.open("oakmont.jan15-isolated.manualDrafts",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("drafts");
    let stopped=false;
    request.onerror=request.onblocked=()=>{stopped=true;reject(Error("storage"))};
    request.onsuccess=()=>{
      if(stopped){request.result.close();return}
      const db=request.result,write=expected!==undefined;
      const tx=db.transaction("drafts",write?"readwrite":"readonly"),store=tx.objectStore("drafts");
      let row,reason="storage";
      tx.oncomplete=()=>resolve(row);
      tx.onabort=()=>reject(Error(reason));
      const get=store.get(key);
      get.onsuccess=()=>{
        if(!authorized()){reason="access";tx.abort();return}
        row=get.result;
        if(!write)return;
        if((row?.revision??null)!==expected){reason="conflict";tx.abort();return}
        if(proposal===null){store.delete(key);row=null;return}
        const now=Date.now();
        if(!proposal.line||proposal.line.version!==2||proposal.line.gameId!==key.at(-1)){reason="format";tx.abort();return}
        row={...proposal,version:3,revision:crypto.randomUUID(),created:row?.created||now,updated:now};
        store.put(row,key);
      };
      db.close();
    };
  });
}

// Only committed facts go into game_data. The original events remain intact.
function applyManualRecord(game, record) {
  const next=deepClone(game);
  next.manualRecord=structuredClone(record);
  next.score={...next.score};
  next.boxScoreLineEdits={};
  for(const [k,row] of Object.entries(record.line.rows)){
    next.score[k]=row.score;
    const line={runs:row.score,runsByInning:{}};
    for(const field of ["hits","errors"])if(row[field]!=null)line[field]=row[field];
    row.halves.forEach((h,i)=>{if(h.state==="played")line.runsByInning[i+1]=h.runs});
    next.boxScoreLineEdits[k]=line;
  }
  syncScoreBySide(next);
  next.hittingStatEdits={};
  next.pitchingStatEdits={};
  for(const kind of ["bat","pitch"])for(const r of record.stats.lions[kind]){
    const stats={};
    for(const [k,v] of Object.entries(r.values)){
      if(v===""||["position","ip","decision"].includes(k))continue;
      stats[k]=Number(v);
    }
    const entry={gameId:next.id,playerId:r.id,updatedAt:record.updatedAt,manualAppearance:true,stats};
    if(kind==="pitch"){
      if(r.outs!=null)stats.outs=r.outs;
      if(r.values.decision==="SV")stats.sv=1;
      if(["W","L"].includes(r.values.decision))stats.decision=r.values.decision==="W"?"win":"loss";
      next.pitchingStatEdits[r.id]=entry;
    }else{
      entry.position=r.values.position||"";
      entry.sprays=r.points.map((p,i)=>({...p,order:i+1}));
      next.hittingStatEdits[r.id]=entry;
    }
  }
  next.status="completed";
  next.completedAt ||= record.updatedAt;
  next.scoringSource="manual";
  return next;
}

function manualConflict(g){
  if(!g?.manualRecord)return false;
  const job=state.completedGameSyncQueue?.find(j=>j.gameId===g.id);
  return !!job&&[job.lastError,g.sync?.lastError].some(x=>/Game version changed|Game unavailable\. Review the schedule/.test(x||""));
}
function manualSaveStatus(g){
  if(manualConflict(g))return "Version conflict · Review both versions";
  if(!g?.manualRecord)return "Device only";
  if(queuedCompletedGameIds().includes(g.id)||g.sync?.status!=="synced")
    return g.sync?.lastError?"Sync failed · Retry":"Saved locally · Sync pending";
  return "Saved · Shared game verified";
}

window.createScoreWorkspace=({root,dirty,back})=>{
  const env=window.ScorebookSupabase;
  if(env?.environment!=="qa"||env.url!=="https://unconfigured.invalid")return null;
  const model=scoreDraftModel(),store=scoreDraftStore();
  const e=v=>escapeHtml(String(v??""));
  const selected=id=>state.games.find(g=>g.id===id);
  let identity,checking,epoch=0,active=null,expiry,listener;
  const trusted=user=>user&&identity===user&&Date.now()<user.until&&isAdminMode()&&supabaseAdminEmail===user.email;
  function lock(){
    epoch++;identity=checking=null;clearTimeout(expiry);
    if(active){active.host.innerHTML='<button data-do="manualBack">Back to Game Center</button><p>Draft locked. Reopen after staff verification.</p>';active=null;dirty(false)}
    root.querySelectorAll("[data-manual]").forEach(b=>b.remove());
  }
  async function verify(){
    const email=supabaseAdminEmail;
    if(!isAdminMode()||!email)throw Error("access");
    if(!navigator.onLine){if(trusted(identity))return identity;throw Error("access")}
    if(checking)return checking;
    const client=env.getClient(),stamp=epoch;
    if(!listener)listener=client.auth.onAuthStateChange((event,session)=>{
      if(event==="SIGNED_OUT"||identity&&identity.uid!==session?.user?.id)lock();
    });
    checking=(async()=>{
      const {data,error}=await client.auth.getUser();
      const session=(await client.auth.getSession()).data?.session;
      const uid=data?.user?.id,until=session?.expires_at*1000;
      const approved=await supabaseStorage.isAdminEmail(email);
      if(error||!uid||uid!==session?.user?.id||data.user.email?.toLowerCase()!==email.toLowerCase()||
         !(until>Date.now())||approved.error||!approved.data||stamp!==epoch||!isAdminMode()||email!==supabaseAdminEmail){
        if(epoch===stamp)lock();throw Error("access");
      }
      if(!identity||identity.uid!==uid)identity={uid,email};
      identity.until=until;clearTimeout(expiry);expiry=setTimeout(lock,until-Date.now());
      return identity;
    })();
    try{return await checking}finally{if(stamp===epoch)checking=null}
  }
  const keyFor=(user,id)=>[env.url,location.pathname.split("/")[1],user.uid,id];
  async function digest(g){
    const bytes=new TextEncoder().encode(seasonControl.canonical(g));
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
  }
  async function badge(button,id){
    if(!button)return;
    try{
      const user=await verify();
      const row=await store(keyFor(user,id),()=>trusted(user));
      if(!button.isConnected||!trusted(user))return;
      const game=selected(id);
      if(game?.manualRecord){
        button.hidden=false;
        button.textContent=(row?.pending?"Review Changes":"Edit Game Record")+" · "+manualSaveStatus(game);
        return;
      }
      if(row){
        button.hidden=false;
        const f=row.final;
        if(!model.eligible(selected(id))||row.base!==await digest(selected(id))){
          button.textContent="Review local conflict";return;
        }
        button.textContent=f?"Device final "+f.line.rows.lions.score+"–"+f.line.rows.opponent.score+" · "+(row.pending?"Review Changes":f.stats.lions.bat.length||f.stats.lions.pitch.length?"Edit Game Record":"Complete Game Stats"):"Continue Scoring"}
    }catch{/* No private hint without a verified account. */}
  }
  function close(){active=null}
  function check(){if(identity&&!trusted(identity))lock()}
  async function open(host,id,number,fromReview=false){
    const view={host,id,busy:false};active=view;
    const valid=()=>active===view&&host.isConnected;
    const q=s=>host.querySelector(s);
    const nav='<button type="button" data-do="manualBack">‹ Back to '+(fromReview?'Game Review':'Game Center')+'</button>';
    host.innerHTML=nav+"<p role=status>Checking staff access…</p>";
    let user,saved,base,data,openedVersion,archives=[];
    try{
      user=await verify();
      if(!valid()||!trusted(user))return;
      saved=await store(keyFor(user,id),()=>valid()&&trusted(user));
      archives=saved?.archives||[];
      openedVersion=completedRowVersions.get(id);
      base=await digest(selected(id));
    }catch(error){
      if(valid())host.innerHTML=nav+"<p>"+(error.message==="access"?"Sign in online as approved staff before opening drafts.":"Device storage unavailable. Reopen after checking access.")+"</p>";
      return;
    }
    if(!valid()||!trusted(user))return;
    const game=selected(id);
    if(!game){host.innerHTML=nav+"<p>Game unavailable.</p>";return}
    const gameYear=String(game.date||'').slice(0,4)
    let scoped=null,missingRoster=false
    if(seasonalReaders.managed(gameYear)){
      try{scoped=await seasonalReaders.members(gameYear,'score')}catch{scoped=[];missingRoster=true}
      if(!valid()||!trusted(user))return
    }
    const home=lionsSide(game)==="home"?"lions":"opponent",away=home==="lions"?"opponent":"lions";
    const brand={lions:MatchupImages.displayBrand("Oakmont Lions","lions"),opponent:MatchupImages.displayBrand(game.opponent,"opponent")};
    const name=k=>e(brand[k].shortName);
    const side=k=>home===k?"Home":"Away";
    let deviceRevision=saved?.revision??null;
    const shared=game.manualRecord;
    if(shared&&(!saved||(!saved.pending&&saved.final?.commitId!==shared.commitId))){
      saved={version:3,base,line:shared.line,stats:shared.stats,final:shared,updated:Date.parse(shared.updatedAt)};
    }
    if(shared&&saved?.final?.commitId===shared.commitId)saved.base=base;
    try{
      data=model.decode(saved,id,home);
      if(!saved&&gameIsFinal(game)){
        for(const k of model.keys)data[k].score=String(game.score?.[k]??"");
      }
      if(saved?.version===3){
        if(saved.final)model.decode({version:2,line:saved.final.line},id,home);
        for(const s of [saved.stats,...(saved.final?[saved.final.stats]:[])])
          for(const k of model.keys)for(const group of ["bat","pitch"])
            if(!Array.isArray(s[k][group])||!s[k][group].every(r=>r.id&&r.values&&Array.isArray(r.points)))throw Error("Invalid stats");
      }
    }
    catch{host.innerHTML=nav+"<p>Incompatible draft. Original preserved.</p>";return}
    let stale=!!(saved&&saved.base!==base)||!model.eligible(game),changed=false;
    const team=k=>`<div class="sgTeam">${MatchupImages.logoMarkup(brand[k],k==="lions"?"left":"right")}<b>${name(k)}</b><small>${side(k)}</small></div>`;
    const input=(k,field,value)=>`<input type="text" autocomplete="off" inputmode="numeric" placeholder="—" data-cell="${k}.${field}" aria-label="${name(k)} ${side(k)} ${Number.isInteger(field)?"inning "+(field+1):field}" value="${e(value)}">`;
    // Score provenance is private draft state. Every established final starts locked.
    const established=()=>!!saved?.final||gameIsFinal(game);
    data.follow=Object.fromEntries(model.keys.map(k=>[k,!established()&&
      (saved?.follow?.[k]??(data[k].score===""))]));
    function lineTotals(skipLast=false){
      const totals={};
      for(const k of model.keys){
        const cells=k===home&&skipLast?data[k].runs.slice(0,-1):data[k].runs;
        if(!cells.every(v=>model.number(v)))return null;
        totals[k]=cells.reduce((n,v)=>n+Number(v),0);
      }
      return totals;
    }
    function xReason(){
      const last=data[home].runs.at(-1);
      if(last&&last!=="X")return "Clear the final home half first. Keep played walk-off runs.";
      const totals=lineTotals(true);
      if(totals&&totals[home]<=totals[away])return "X requires a home lead after the last away half.";
      if(model.keys.every(k=>model.number(data[k].score))&&
        Number(data[home].score)<=Number(data[away].score)&&
        (!totals||model.keys.every(k=>!data.follow[k])))return "X requires a home win.";
      return totals||model.keys.every(k=>model.number(data[k].score))?"":"Enter all other halves or a winning home result before X.";
    }
    function reconcileLine(){
      const skipped=data[home].runs.at(-1)==="X";
      const totals=lineTotals(skipped);
      if(!totals||skipped&&totals[home]<=totals[away]||model.keys.some(k=>totals[k]>99))return;
      for(const k of model.keys){
        if(!established()&&data.follow[k]){
          data[k].score=String(totals[k]);
          q('[data-cell="'+k+'.score"]').value=data[k].score;
        }
      }
      if(model.canConfirm(data,home))data.innings=String(data.lions.runs.length);
    }

    const scoreField=k=>`<label class="sgScore">${name(k)} · ${side(k)}${input(k,"score",data[k].score)}</label>`;
    host.innerHTML=`<div class="ccHero sgTop"><h1>Game Review</h1><span class="sgState"></span></div>${nav}
      <div class="sgAlert" role="alert"></div>
      <div id="sgHead"></div><div class="sgBody"><div>
      <article id="sgResult" tabindex="-1"><h3>Game result</h3>
      <div class="sgMeta"><span>Game status<b>${e(game.status==="scheduled"?"Scheduled":gameStatusLabel(game))}</b></span>
      <span>Date<b>${e(formatGameDateWithYear(game.date))} ${e(number)}</b></span><span>Venue<b>${e(scheduleVenue(game))}</b></span></div>
      <div class="sgHero gd-match" style="${matchupTints(brand.lions,brand.opponent)}"><div class="gd-cloud"></div><div class="gd-cloud gd-rival"></div>
      ${team("lions")}<div class="sgPair">${scoreField("lions")}<span>–</span>${scoreField("opponent")}</div>${team("opponent")}
      <output id="sgOutcome"></output></div></article>
      <article id="sgLine" tabindex="-1"><h3>Line score <small>(optional)</small></h3>
      <div class="sgScroll" tabindex="0" role="region" aria-label="Line score by inning"></div>
      <p id="sgTotals" role="status"></p>
      <div class="sgTools"><button data-delta="1">Add Inning</button><button data-delta="-1">Remove Last Inning</button>
      <button id="sgX" aria-describedby="sgWhy">Home did not bat · X</button></div>
      <p id="sgWhy"></p><p id="sgLength" role="status"></p>
      <p>— Unknown &nbsp; · &nbsp; 0 Confirmed zero &nbsp; · &nbsp; X Last home half not played</p></article></div>
      <div><article><h3>Entry status</h3><p>Game result <b id="sgRS"></b></p><p>Line score <b id="sgLS"></b></p></article>
      <article><h3>Save &amp; sync</h3><p>Drafts stay private. Save a final to update this game. Blank stats use available live values. Zero overrides them.</p>

      </article></div></div>
      <article id="sgStats"></article>
      <div class="sgBar"><div class="vStatus"><span id="sgNotice" role="status"></span><small id="sgLocal"></small></div>
      <button hidden id="sgCompare">Compare versions</button><button hidden id="sgArchive">View retained edits</button><button id="sgRetry">Retry game save</button><button id="sgReload">Reload draft</button>
      <button id="sgDiscard">Discard draft</button><button id="sgSave">Save Draft</button>
      <button id="vReview" class="gold">Review game →</button><button id="sgCommit">Save Final Score &amp; Continue</button>
      <button id="sgReturn">Save Final Score &amp; Return</button>
      </div>`;
    const notice=q("#sgNotice"),alertBox=q(".sgAlert");

    const stats=structuredClone(saved?.stats??{lions:{bat:[],pitch:[]},opponent:{bat:[],pitch:[]}});
    let section="bat",sideKey="lions",all=false;
    const kinds=["bat","pitch"];
    const rows=()=>stats[sideKey][section==="spray"?"bat":section];
    const fields={bat:[{key:"position",label:"POS"},...bulkHittingStatFields],pitch:bulkPitchingStatFields};
    const results=["1B","2B","3B","HR","GO","FO","LO","SAC","ROE","FC","OUT"];
    const opt=(v,label,selected)=>`<option value="${e(v)}" ${v===selected?"selected":""}>${e(label)}</option>`;
    const present=v=>v!=null&&v!=="";
    const outs=v=>!present(v)?null:/^\d{1,2}(?:\.[012])?$/.test(v)?parsePitchingOuts(v):NaN;
    function issues(){
      const bad=[],review=[],notes=[],pitchProblems=[],pitchFlags=new Map();
      for(const k of model.keys){
        const {bat,pitch}=stats[k];
        for(const kind of kinds)for(const r of stats[k][kind]){
          const s=r.values;
          for(const {key,label} of fields[kind]){
            if(!present(s[key])||["position","decision"].includes(key))continue;
            if(key==="ip"?!Number.isFinite(outs(s.ip)):!model.number(s[key],999)){
              bad.push(r.name+" · invalid "+label);
              if(kind==="pitch"&&k===sideKey)pitchProblems.push(r.name+" · "+(key==="ip"?"IP must end in .0, .1 or .2.":"Invalid "+label));
            }
          }
          if(kind==="pitch"){
            const flag=(key,reason)=>{
              const message=r.name+" · "+reason;
              review.push(message);
              if(k!==sideKey)return;
              pitchProblems.push(message);
              if(!pitchFlags.has(r))pitchFlags.set(r,new Set());
              pitchFlags.get(r).add(key);
            };
            r.outs=outs(s.ip);
            if(+s.earnedRuns>+s.runs&&present(s.runs))flag("earnedRuns","ER exceeds R");
            if(+s.sv>1||+s.sv>0&&["W","L"].includes(s.decision)||s.decision==="SV"&&s.sv==="0")flag("sv","conflicting save decision");
            if(r.outs!=null&&+s.k>r.outs)notes.push(r.name+" · K exceeds outs. Check uncaught third strikes.");
            if(+s.hr>+s.h&&present(s.h))flag("hr","HR exceeds H");
            if(present(s.pitches)&&Number(s.balls||0)+Number(s.strikes||0)>+s.pitches)flag("pitches","check pitch count");
          }else{
            const coverage=contacts(r);
            if(coverage.conflict)review.push(r.name+" · H + K + GO + FO + LO + ROE + FC ("+coverage.used+") exceeds AB ("+s.ab+"). Check outcomes. SAC is separate.");
            if(coverage.extra)notes.push(r.name+" · unmatched spray markers, check chart");
            if(parts.some(k=>present(s[k]))){
              if(present(s.h)&&+s.h!==+breakdown(s))notes.push(r.name+" · H "+s.h+" vs hit breakdown "+breakdown(s));
              if(parts.some(k=>!present(s[k])))notes.push(r.name+" · Partial hit breakdown");
            }

            if(present(s.ab)&&Number(s.h||0)+Number(s.k||0)>+s.ab)review.push(r.name+" · check AB against hits and K");
            if(present(s.h)&&["singles","doubles","triples","hr"].reduce((n,f)=>n+Number(s[f]||0),0)>+s.h)review.push(r.name+" · check hit breakdown");
            const hits=r.points.filter(p=>results.slice(0,4).includes(p.result)).length;
            if(present(s.h)&&hits!==+s.h)notes.push(r.name+" · "+hits+" of "+s.h+" hits plotted (optional)");
          }
        }
        const priorChecks=review.length;
        for(const decision of ["W","L","SV"]){
          const count=pitch.filter(r=>r.values.decision===decision||decision==="SV"&&+r.values.sv>0).length;
          const margin=Number(data[k].score)-Number(data[model.keys.find(x=>x!==k)].score);
          if(count>1||count&&model.analyze(data,home).result&&(decision==="L"?margin>=0:margin<=0))review.push(k+" · check "+decision+" decision");
        }
        if(k===sideKey)pitchProblems.push(...review.slice(priorChecks));
        if(pitch.length&&data.innings&&pitch.every(r=>r.outs!=null)){
          const expected=3*(Number(data.innings)-(k===away&&data[home].runs.at(-1)==="X"?1:0));
          if(pitch.reduce((n,r)=>n+r.outs,0)!==expected)notes.push(k+" · verify defensive outs, including walk-offs");
        }
        if(bat.length&&present(data[k].score)&&bat.every(r=>present(r.values.runs))&&bat.reduce((n,r)=>n+Number(r.values.runs),0)!==+data[k].score)notes.push(k+" · batting runs differ from result");
      }
      return {bad,review,notes,pitchProblems,pitchFlags};
    }
    // Carry a starter separately. Reopened results need a fresh credit decision.
    if(saved?.final&&!gameIsFinal(game)){
      for(const team of model.keys){
        const proof=stats[team].pitchCredit;
        if(proof){delete proof.confirmed;delete proof.withheld}
      }
    }
    function credit(k){
      const team=stats[k],proof=team.pitchCredit;
      const result=pitchingCredit(data,home,k,team.pitch,proof,model.analyze(data,home),stats[k==="lions"?"opponent":"lions"].bat);
      if(!proof)return result;
      if(result.blocked)proof.recheckSHO=true;
      if(proof){
        if(!result.starter)delete proof.starter;
        if(!result.confirmed)delete proof.confirmed;
        if(proof.withheld!==result.signature)delete proof.withheld;
      }
      for(const row of team.pitch){
        const v=row.values;
        delete v.gs;delete v.cg;delete v.sho;
        if(result.starter)v.gs=row===result.starter?"1":"0";
        if(result.confirmed){
          v.cg="1";
          if(result.shutout||Number(v.runs)>0&&v.runs!=="")v.sho=result.shutout?"1":"0";
        }
      }
      return result;
    }
    function showCredit(teams,problems){
      if(section==="review"){
        q("#pitchSummary").innerHTML=model.keys.map((k,i)=>`<div class="pcBox"><strong>${name(k)} · ${e(teams[i].starter?.name||"No starter")}</strong>
          <p>${e(teams[i].message)}</p><button data-edit-pitch="${k}">Edit pitching · ${name(k)}</button></div>`).join("");
      }else if(section==="pitch"){
        const r=teams[model.keys.indexOf(sideKey)],team=stats[sideKey];
        q("#pcStarter").textContent="Starter · "+(r.starter?.name||"Not selected");
        const score=k=>(k==="lions"?"Oakmont":game.opponent)+" "+(present(data[k].score)?data[k].score:"—");
        q("#pcContext").textContent=(data.innings?data.innings+" innings":"Length unconfirmed")+" · "+model.keys.map(score).join(", ");
        // This comparison is for display only. Verified outs come only from the scorer.
        const values=team.pitch.map(row=>outs(row.values.ip));
        const complete=values.length>0&&values.every(Number.isFinite);
        const n=complete?values.reduce((a,b)=>a+b,0):null,match=complete&&n>0&&String(n)===team.pitchCredit?.outs;
        const badge=q("#pcMatch");
        badge.classList.toggle("matched",match);
        badge.textContent=match?"✓ "+n+" outs match":complete?n+" outs entered":"IP incomplete";
        const [title,...detail]=r.message.split(" · ");
        const check=problems.length>0;
        const status=q("#creditStatus");
        const heading=check?"Check pitching entries":detail.length?title:"Review pitching credits";
        const reason=check?problems.join(" "):detail.length?detail.join(" · "):title;
        status.innerHTML=`<b>${e(heading)}</b><div>${e(reason)}</div>`;
        const yes=q("#confirmPitch");
        yes.hidden=check||!r.can||(r.confirmed&&!r.recheck);
        yes.textContent=r.recheck?"Reconfirm shutout":"Confirm credit";
        q("#holdPitch").hidden=!r.can||check&&!r.confirmed;
        q("#holdPitch").textContent=r.confirmed?"Withdraw credit":"Withhold";
      }
    }
    function chooseCredit(t,d){
      const team=stats[sideKey],proof=team.pitchCredit??={};
      if(d.starter!==undefined){
        const row=team.pitch[Number(d.starter)];
        proof.starter=proof.starter===row.id?null:row.id;
        renderStats();update(true);
        q('[data-starter="'+d.starter+'"]').focus({preventScroll:true});
      }else{
        const c=credit(sideKey);
        if(!c.can)return;
        delete proof.confirmed;delete proof.withheld;
        if(t.id==="confirmPitch"&&!c.blocked)delete proof.recheckSHO;
        proof[t.id==="confirmPitch"?"confirmed":"withheld"]=c.signature;
        update(true);q("#creditStatus").focus({preventScroll:true});
      }
    }

    const parts=["singles","doubles","triples","hr"];
    const options=()=>sideKey==="lions"?(scoped??rosterStatPlayerRows()).filter(p=>p.active!==false&&!rows().some(r=>r.id===p.id)):[];
    const jersey=p=>p.number??p.jerseyNumber??"";
    const canEdit=()=>valid()&&trusted(user)&&!view.busy&&!stale;
    let lastMove,drag,focusGrid=fromReview,primary="result";
    function breakdown(s){
      const values=parts.map(k=>s[k]).filter(present);
      return values.length&&values.every(v=>model.number(String(v),999))?String(values.reduce((a,b)=>a+Number(b),0)):"";
    }
    function automatic(r){
      if(r.hitMode)return r.hitMode==="auto"&&String(r.values.h??"")===breakdown(r.values);
      return !present(r.values.h)&&!parts.some(k=>present(r.values[k]))&&
        !(sideKey==="lions"&&game.events?.some(ev=>ev.scope!=="defense"&&playerIdMatches(playerIdAliasSet(r.id),ev.playerId)));
    }
    function contacts(r){
      const s=r.values,slots=[],n=k=>model.number(String(s[k]),999)?Number(s[k]):0;
      function add(type,count){for(let i=0;i<count;i++)slots.push({type,index:-1})}
      parts.forEach((k,i)=>add(results[i],n(k)));
      const hits=Math.max(slots.length,n("h"));
      add("Hit?",hits-slots.length);
      for(const k of ["go","fo","lo","roe","fc"])add(k.toUpperCase(),n(k));
      // DP can describe another outcome. SAC is outside AB.
      const used=slots.length+n("k");
      const conflict=present(s.ab)&&model.number(String(s.ab),999)&&used>n("ab");
      if(conflict)return {slots:[],count:0,extra:r.points.length,conflict:true,used};
      if(present(s.ab)&&present(s.h))add("Out?",n("ab")-used);
      add("SAC",n("sac"));
      r.points.forEach((p,index)=>{
        const free=t=>slots.find(x=>x.index<0&&x.type===t);
        const slot=free(p.result)||free(results.slice(0,4).includes(p.result)?"Hit?":["OUT","GO","FO","LO"].includes(p.result)?"Out?":"");
        if(slot)slot.index=index;
      });
      const count=slots.filter(x=>x.index>=0).length;
      return {slots,count,extra:r.points.length-count};
    }
    function paintChartProgress(){
      const total=q("[data-chart-sum]");
      if(!total)return;
      let placed=0,expected=0,flagged=0;
      const list=rows();
      for(const b of host.querySelectorAll("[data-chart]")){
        const r=list[+b.dataset.chart],{slots,count,extra,conflict}=contacts(r);
        const n=slots.length;
        placed+=count;expected+=n;
        if(conflict||extra)flagged++;
        const state=conflict||extra?"check":!n?"open":count===n?"complete":count?"partial":"waiting";
        const label=conflict?"Check AB":extra?"Check":n?count+" / "+n:"Open";
        const hint=conflict?"At-bat outcomes exceed AB. Check hits, K, GO, FO, LO, ROE and FC.":
          extra?extra+" unmatched. "+count+" of "+n+" placed":n?count+" of "+n+" placed":"No suggested contacts";
        b.closest("tr").classList.toggle("vConflict",!!conflict);
        b.dataset.coverage=state;
        b.textContent=label;
        b.title=r.name+" · "+hint+" · Alt S";
        b.setAttribute("aria-label",r.name+" spray chart, "+hint);
      }
      total.textContent=list.length?placed+" / "+expected:"—";
      total.title=placed+" matched of "+expected+" suggested contacts"+(flagged?" · "+flagged+" rows need review":"");
    }
    function focusCell(i,key){
      const el=q(`[data-row="${i}"][data-stat="${key}"]`);
      el?.focus();el?.select?.();
    }
    function popup(html,anchor){
      const dialog=document.createElement("dialog");
      dialog.className="vDialog";dialog.innerHTML=html;host.append(dialog);
      dialog.onclose=()=>dialog.remove();
      dialog.onclick=ev=>{
        ev.stopPropagation();
        if(ev.target===dialog||ev.target.closest("[data-close]"))dialog.close();
      };
      dialog.oncancel=ev=>ev.stopPropagation();
      dialog.showModal();
      if(anchor){
        dialog.classList.add("vOrder");
        const b=anchor.getBoundingClientRect();
        dialog.style.cssText=`margin:0;left:${Math.max(4,Math.min(innerWidth-dialog.offsetWidth-5,b.right+165))}px;top:${Math.max(4,Math.min(innerHeight-dialog.offsetHeight-6,b.top))}px`;
      }
      return dialog;
    }
    function build(){
      const pool=options(),selected=[];
      const box=popup(`<section><h3>${section==="bat"?"Build lineup":"Add pitchers"}</h3>Pick in appearance order. Existing rows stay in place.
        <input placeholder="Find by name or number" aria-label="Find player">
        <div class="vPool">${pool.map((p,i)=>`<label><input type="checkbox" value="${i}"><b>${e(jersey(p))}</b> ${e(p.name)} <output></output></label>`).join("")||"No eligible players left"}</div>
        <button data-close>Cancel</button> <button class="gold" disabled>Add selected</button></section>`);
      const add=box.querySelector(".gold");
      box.oninput=({target:t})=>{
        if(t.type==="checkbox"){
          const p=pool[+t.value];
          if(t.checked)selected.push(p);else selected.splice(selected.indexOf(p),1);
          box.querySelectorAll("output").forEach((o,i)=>o.textContent=selected.indexOf(pool[i])+1||"");
          add.disabled=!selected.length;add.textContent="Add selected ("+selected.length+")";
        }else box.querySelectorAll("label").forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(t.value.toLowerCase()));
      };
      add.onclick=()=>{
        if(!canEdit())return;
        const first=rows().length;
        for(const p of selected)rows().push({id:p.id,name:p.name,number:jersey(p),values:{},points:[]});
        box.close();lastMove=null;renderStats();update(true);focusCell(first,section==="bat"?"ab":"ip");
      };
    }
    function move(i,j,reverse=false){
      const list=rows();
      if(!canEdit()||!list[i]||!list[j]||i===j)return;
      lastMove=reverse?null:{list,i:j,j:i};
      list.splice(j,0,list.splice(i,1)[0]);
      renderStats();update(true);q(`[data-order="${j}"]`).focus();
    }
    function order(i,anchor){
      const list=rows();
      const box=popup(`<section><button data-close style="float:right">×</button><h3>${e(list[i].name)}</h3>Move to ${section==="bat"?"batting":"pitching"} spot
        <div class="vSpots">${list.map((r,j)=>`<button data-to="${j}" class="${i===j?"gold":""}">${j+1}</button>`).join("")}</div>
        <button data-to="${i-1}" ${i?"":"disabled"}>↑ Move up</button> <button data-to="${i+1}" ${i===list.length-1?"disabled":""}>↓ Move down</button>
        <p>Stats and markers stay with the player.</p><button data-remove>Remove row</button></section>`,anchor);
      box.querySelectorAll("[data-to]").forEach(b=>b.onclick=()=>{box.close();move(i,+b.dataset.to)});
      box.querySelector("[data-remove]").onclick=()=>{
        if(!canEdit()||!confirm("Remove this appearance and any associated marks?"))return;
        list.splice(i,1);lastMove=null;box.close();renderStats();update(true);
      };
    }
    function stopDrag(){
      if(!drag)return;
      cancelAnimationFrame(drag.frame);drag=null;
      host.querySelectorAll(".vTarget").forEach(t=>t.classList.remove("vTarget"));
    }
    host.onpointerdown=ev=>{
      const grip=ev.target.closest("[data-grip]");
      if(!grip||!canEdit()||!ev.isPrimary||ev.button!==0)return;
      ev.preventDefault();grip.setPointerCapture(ev.pointerId);
      const pane=q(".vSheet"),i=+grip.dataset.grip;
      drag={i,j:i,y:ev.clientY};
      const tick=()=>{
        if(!drag||!pane.isConnected)return;
        const b=pane.getBoundingClientRect(),y=drag.y;
        pane.scrollTop+=y<b.top+85?-9:y>b.bottom-65?9:0;
        let best=Infinity;
        pane.querySelectorAll("tbody tr").forEach((tr,j)=>{
          const rect=tr.getBoundingClientRect(),distance=Math.abs(y-rect.top-rect.height/2);
          if(distance<best){best=distance;drag.j=j}
          tr.classList.remove("vTarget");
        });
        pane.querySelectorAll("tbody tr")[drag.j].classList.add("vTarget");
        drag.frame=requestAnimationFrame(tick);
      };
      grip.onpointermove=e=>{if(drag)drag.y=e.clientY};
      grip.onlostpointercapture=grip.onpointercancel=stopDrag;
      grip.onpointerup=e=>{
        if(!drag)return;
        const j=drag.j;stopDrag();
        if(e.clientX>=0&&e.clientX<innerWidth&&e.clientY>=0&&e.clientY<innerHeight)move(i,j);
      };
      tick();
    };
    function highlightStat({target:t}){
      t.closest(".vSheet").querySelectorAll("th[data-key]").forEach(th=>th.classList.toggle("lit",th.dataset.key===t.dataset.stat));
    }
    host.onkeydown=ev=>{
      if(ev.key==="Escape"&&drag){ev.preventDefault();stopDrag();return}
      if(!canEdit()||!ev.target.closest(".vSheet tbody"))return;
      const t=ev.target,i=+t.closest("tr").dataset.index;
      if(ev.altKey&&["ArrowUp","ArrowDown"].includes(ev.key)){
        ev.preventDefault();move(i,i+(ev.key==="ArrowDown"?1:-1));
      }else if(ev.altKey&&ev.key.toLowerCase()==="s"&&section==="bat"){
        ev.preventDefault();openChart(i);
      }else if(ev.key==="Enter"&&t.dataset.stat){
        ev.preventDefault();ev.stopPropagation();focusCell(i+(ev.shiftKey?-1:1),t.dataset.stat);
      }else if(ev.key==="Tab"&&t.dataset.stat){
        const cells=Array.from(q(".vSheet").querySelectorAll("[data-stat]")),next=cells[cells.indexOf(t)+(ev.shiftKey?-1:1)];
        if(next){ev.preventDefault();next.focus();next.select?.()}
      }
    };


    function openChart(i,navOrigin=false){
      const r=rows()[i];
      if(!r)return;
      const next=rows()[i+1],names={"1B":"Single","2B":"Double","3B":"Triple",HR:"Home run",GO:"Groundout",FO:"Flyout",LO:"Lineout",SAC:"Sacrifice",ROE:"Reached on error",FC:"Fielder’s choice",OUT:"Out","Hit?":"Hit","Out?":"Out"};
      const icons={close:"M6 6l12 12M18 6L6 18",add:"M12 4v16M4 12h16",undo:"M8 4L3 9l5 5M4 9h10a7 7 0 0 1 0 14",remove:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",yes:"M4 12l5 5L20 6",right:"M4 12h16m-6-6 6 6-6 6",edit:"M4 15L16 3l5 5-12 12-6 1zM13 6l5 5"};
      const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
      const tone=code=>results.slice(0,4).includes(code)?"vHit":"vOut";
      const box=popup(`<section>
        <div class="scHead">
          ${present(jersey(r))?`<span class="scNumber">${e(jersey(r))}</span>`:""}
          <div class="scPlayer"><span>Spray chart</span><strong id="scName">${e(r.name)}</strong></div>
          <div class="scStats">${["ab","runs","h","rbi","bb","k"].map(k=>`<span>${k}<b>${present(r.values[k])?e(r.values[k]):"—"}</b></span>`).join("")}</div>
          <button data-close aria-label="Cancel and close">${icon("close")}</button>
        </div>
        <div class="scBody">
          <div>
            <div class="scHeading" aria-live="polite"><div class="scRow"><strong id="scTask"></strong><span id="scSuggested">Suggested</span></div><div id="scHint"></div></div>
            <div class="scBoard"><div id="manualField" role="group" tabindex="0" aria-label="Spray field. Arrow keys aim, Shift moves faster. Enter or Space places a marker." aria-describedby="scHint"></div></div>
          </div>
          <div class="scSide">
            <div class="scHeading"><div class="scRow"><strong>From batting</strong><span id="scCount" aria-live="polite"></span></div><div class="scMeter"><div></div></div></div>
            <div class="vSlots"></div><div id="scNote" role="status"></div>
            <div class="scControls">
              <div class="scInputs">
                <label>Result<select id="outcome">${["",...results].map(v=>opt(v,v==="OUT"?"Out · unclassified":v?names[v]+" · "+v:"Choose result","")).join("")}</select></label>
                <label>Inning<select id="markInning"><option value="">Unknown</option>${data.lions.runs.map((_,j)=>opt(j+1,j+1)).join("")}</select></label>
              </div>
              <div class="scTools">
                <button id="newPoint">${icon("add")}New marker</button>
                <button id="undoPoint">${icon("undo")}Undo</button>
                <button id="deletePoint">${icon("remove")}Remove</button>
              </div>
            </div>
          </div>
        </div>
        <div class="scFoot"><button data-close>Cancel</button><span>${next?"Next up · "+e(next.name):""}</span>
          <button id="vReturn">Save &amp; return</button>
          <button class="gold" id="vNext" ${next?"":"disabled"}>${next?"Save &amp; next batter"+icon("right"):"End of lineup"}</button>
        </div>
      </section>`);
      box.classList.add("vChart");
      box.setAttribute("aria-label","Spray chart for "+r.name);
      const get=s=>box.querySelector(s),field=get("#manualField"),result=get("#outcome"),inning=get("#markInning");
      let points=structuredClone(r.points),previous,index=-1,choice,aim,conflict,slots,returnRow=i;
      // Keep the modal transactional. Only the two save actions change the batting row's marker list.
      box.addEventListener("close",()=>{
        if(!canEdit()||host.querySelector('dialog[open]'))return;
        if(document.activeElement!==document.body&&!host.contains(document.activeElement))return;
        const trigger=navOrigin&&returnRow===i&&q('[data-section="spray"]');
        if(trigger)trigger.focus();else focusCell(returnRow,"ab");
      });
      function cursor(){
        const c=get(".scCursor");
        c.style.left=aim.x+"%";c.style.top=aim.y+"%";
      }
      function draw(){
        const info=contacts({...r,points}),{count,extra}=info,p=points[index];
        slots=info.slots;
        conflict=!!info.conflict;
        const adding=choice===-1,active=p?-1:choice??slots.findIndex(x=>x.index<0),type=slots[active]?.type;
        const suggested=type==="Out?",code=suggested?"OUT":type;
        result.value=p?.result??(results.includes(code)?code:"");
        inning.value=p?.inning??"";
        get("#scTask").textContent=p?"Edit marker "+(index+1):conflict?"Check batting":adding?"New marker":
          suggested?"Place the out":type?"Place "+names[type]:slots.length?"All contacts placed":"No suggested contacts";
        get("#scSuggested").hidden=!suggested;
        get("#scCount").textContent=conflict?"Check AB":slots.length?count+" of "+slots.length+" placed":"No suggestions";
        get(".scMeter div").style.width=(slots.length?100*count/slots.length:0)+"%";
        get("#scHint").textContent=p?"Click the field to move this marker, or change its details.":
          conflict?"Outcomes exceed at-bats. Review AB before plotting.":suggested?"Click the field to confirm the out. Out type is optional.":
          adding||type==="Hit?"?"Choose a result, then click the field.":type?"Click the field to mark the ball’s location.":
          points.length?"Select a marker to edit it, or use New marker.":"Use New marker to add a contact manually.";
        aim={x:p?.x??50,y:p?.y??47};
        field.innerHTML=points.map((s,j)=>`<button data-mark="${j}" class="${tone(s.result)}" aria-pressed="${j===index}" aria-label="Edit marker ${j+1}, ${e(names[s.result]||s.result)}" style="left:${Number(s.x)}%;top:${Number(s.y)}%">${j+1}</button>`).join("")+'<i class="scCursor"></i>';
        cursor();
        const matched=new Set(slots.map(x=>x.index));
        let pending=points.length;
        function card(j,k,n){
          const done=j>=0,current=done?j===index:n===active,key=done?points[j].result:k;
          const status=done?(current?icon("edit")+"Editing":icon("yes")+"Placed"):current?"Place next":"Waiting";
          return `<button ${n==null?'data-extra="'+j+'"':'data-slot="'+n+'"'} aria-current="${current}">
            <b class="${done?tone(key):"scWait"}">${done?j+1:++pending}</b>${e(names[key]||key)}
            ${key==="OUT"||!results.includes(key)?"":"<small>"+e(key)+"</small>"}<span>${status}</span></button>`;
        }
        const list=get(".vSlots");
        list.innerHTML=slots.map((x,n)=>card(x.index,x.type,n)).join("")+points.map((s,j)=>matched.has(j)?"":card(j,s.result)).join("");
        const selected=list.querySelector('[aria-current="true"]');
        if(selected)list.scrollTop=selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2;
        get("#scNote").textContent=extra?extra+" unmatched · Check against batting.":"";
        get("#deletePoint").disabled=!p;
        get("#undoPoint").disabled=!previous;
        get("#newPoint").disabled=conflict;
        result.disabled=inning.disabled=conflict&&!p;
      }
      function choose(j=-1,n){
        index=j;choice=n;draw();
      }
      function edit(fn){
        previous=structuredClone(points);fn();choose();
      }
      const clamp=n=>Math.min(96,Math.max(4,Math.round(n)));
      function place(x,y){
        if(!canEdit()||conflict&&index<0)return;
        if(!result.value)return result.focus();
        const target=index<0?points.length:index;
        edit(()=>points[target]={...points[target],result:result.value,inning:Number(inning.value)||null,x:clamp(x),y:clamp(y)});
      }
      field.onkeydown=ev=>{
        if(ev.target!==field)return;
        const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[ev.key];
        if(move){
          ev.preventDefault();
          const step=ev.shiftKey?5:1;
          aim={x:clamp(aim.x+move[0]*step),y:clamp(aim.y+move[1]*step)};cursor();
        }else if(ev.key==="Enter"||ev.key===" "){
          ev.preventDefault();if(!ev.repeat)place(aim.x,aim.y);
        }
      };
      get("section").onclick=ev=>{
        if(!canEdit())return;
        if(ev.target===field){
          const b=field.getBoundingClientRect();
          return place(100*(ev.clientX-b.left)/b.width,100*(ev.clientY-b.top)/b.height);
        }
        const t=ev.target.closest("button");
        if(!t)return;
        const {slot,mark,extra}=t.dataset;
        if(slot!=null||mark!=null||extra!=null){
          if(slot!=null)choose(slots[+slot].index,+slot);
          else choose(Number(mark??extra));
          field.focus({preventScroll:true});
        }else if(t.id==="newPoint"){
          choose(-1,-1);result.focus();
        }else if(t.id==="deletePoint"&&index>=0){
          edit(()=>points.splice(index,1));field.focus();
        }else if(t.id==="undoPoint"&&previous){
          points=previous;previous=null;choose();field.focus();
        }else if(t.id==="vReturn"||t.id==="vNext"&&next){
          const diff=JSON.stringify(points)!==JSON.stringify(r.points);
          returnRow=i+Number(t.id==="vNext");
          r.points=points;box.close();update(diff);focusCell(returnRow,"ab");
        }
      };
      result.onchange=()=>{
        if(!canEdit())return;
        if(index>=0){
          if(result.value)edit(()=>points[index].result=result.value);
          else result.value=points[index].result;
        }else{
          get("#scSuggested").hidden=true;
          get("#scTask").textContent=result.value?"Place "+names[result.value]:"New marker";
          get("#scHint").textContent=result.value?"Click the field to place this marker.":"Choose a result, then click the field.";
        }
      };
      inning.onchange=()=>{if(index>=0&&canEdit())edit(()=>points[index].inning=Number(inning.value)||null)};
      draw();
    }
    const positions=["","P","C","1B","2B","3B","SS","LF","CF","RF","DH","EH","PH","PR"];
    function positionSelect(r,i){
      const value=r.values.position??"";
      const choices=positions.includes(value)?positions:[...positions,value];
      return `<select data-row="${i}" data-stat="position" aria-label="${e(r.name)} POS" title="${e(value||"Position")}">${choices.map(v=>opt(v,v||"—",value)).join("")}<option data-multiple>Multiple…</option></select>`;
    }
    function multiPosition(row,t){
      t.value=row.values.position??"";
      const selected=t.value?t.value.split("/"):[],options=[...new Set([...positions.slice(1),...selected])];
      const dialog=popup(`<section><h3>Positions · ${e(row.name)}</h3>
        <p>Select in appearance order.</p><div class="vPositions">${options.map((v,i)=>`<label><input type="checkbox" value="${i}" ${selected.includes(v)?"checked":""}> ${e(v)}</label>`).join("")}</div>
        <output></output><button data-close>Cancel</button> <button class="gold">Apply positions</button></section>`);
      const show=()=>dialog.querySelector("output").textContent=selected.join("/")||"—";
      show();
      dialog.oninput=({target:b})=>{
        const value=options[+b.value];
        if(b.checked)selected.push(value);else selected.splice(selected.indexOf(value),1);
        show();
      };
      dialog.querySelector(".gold").onclick=()=>{
        if(!canEdit())return;
        row.values.position=selected.join("/");
        dialog.close();renderStats();update(true);focusCell(+t.dataset.row,"position");
      };
    }

    function sheet(list){
      const bat=section==="bat";
      const groups=bat?{"Batting line":"ab runs h rbi","Hit breakdown":"singles doubles triples hr","Plate outcomes":"bb k hbp sac","Bases & defense":"sb cs errors"}:
        {"Pitching line":"ip h runs earnedRuns bb k","Batters":"hr hbp batters","Pitch count":"pitches strikes balls","Result":"decision sv"};
      const keys=Object.values(groups).join(" ").split(" ");
      const extra=fields[section].filter(f=>!keys.includes(f.key)&&f.key!=="position");
      if(all&&bat)groups.Other=extra.map(f=>f.key).join(" ");
      const cols=Object.values(groups).join(" ").split(" ").map(k=>fields[section].find(f=>f.key===k));
      const cell=(r,i,{key,label})=>{
        const attr=`data-row="${i}" data-stat="${key}" aria-label="${e(r.name)} ${label}"`;
        return `<td>${key==="decision"?`<select ${attr}>${["","W","L","SV"].map(v=>opt(v,v||"—",r.values[key])).join("")}</select>`:
          `<input ${attr} inputmode="${key==="ip"?"decimal":"numeric"}" value="${e(r.values[key]??"")}" placeholder="—">`}</td>`;
      };
      return `<div class="sgTools vStatTools"><h3>${bat?"Batting":"Pitching"} stats</h3>
        <select id="sgSide" aria-label="Team">${model.keys.map(k=>opt(k,nameText(k),sideKey)).join("")}</select>
        <span>${list.length} appearance${list.length===1?"":"s"}</span>
        <button id="allStats">${bat?(all?"Collapse details":"Show all fields"):(all?"Hide credits":"Show credits")}</button>
        ${sideKey==="lions"?`<button class="gold" id="vBuild">＋ ${bat?"Build lineup":"Add pitchers"}</button>`:'<input id="guest" placeholder="Opponent name (optional)"><button id="addRow">Add appearance</button>'}
        ${lastMove?.list===list?'<button id="vUndo">Undo move</button>':""}</div>
        ${missingRoster&&sideKey==="lions"?"Roster unavailable. Recorded entries remain editable.":""}
        <div class="sgScroll vSheet ${bat?"vBat":"vPitch"}">
        <table style="--stat-count:${cols.length}" aria-label="${bat?"Batting":"Pitching"} entry">
        <colgroup><col class="vIdentity">${cols.map(f=>f.key==="decision"?'<col class="vDecision">':"<col>").join("")}${bat?'<col class="vSpray">':""}</colgroup>
        <thead><tr><th>${bat?"Lineup":"Pitchers"}</th>${Object.entries(groups).map(([g,k])=>`<th colspan="${k.split(" ").length}">${g}</th>`).join("")}${bat?'<th class="vSpray" rowspan="2">Spray chart</th>':""}</tr>
        <tr><th><div class="vLabels"><span>Order</span><span>Player</span><span>${bat?"POS":"Starter"}</span></div></th>${cols.map(f=>`<th data-key="${f.key}">${f.label}</th>`).join("")}</tr></thead>
        <tbody>${list.map((r,i)=>`<tr data-index="${i}"><th><div class="vPlayer"><span data-grip="${i}">⠿</span><button data-order="${i}" aria-label="Move ${e(r.name)}">${i+1}</button>
          <b>${e(jersey(r))}</b><span title="${e(r.name)}">${e(r.name)}</span>
          ${bat?positionSelect(r,i):
          `<button data-starter="${i}" aria-pressed="${stats[sideKey].pitchCredit?.starter===r.id}">Starter</button>`}</div>
          ${!bat&&all?`<small data-credit="${i}"></small>`:""}</th>
          ${cols.map(f=>cell(r,i,f)).join("")}${bat?`<td><button data-chart="${i}"></button></td>`:""}</tr>`).join("")}</tbody>
        <tfoot><tr><th>Team totals</th>${cols.map(f=>`<td data-sum="${f.key}"></td>`).join("")}${bat?"<td data-chart-sum></td>":""}</tr></tfoot></table></div>
        <div class="vKeys">
          <span><kbd>Tab</kbd> Next stat</span><span><kbd>Enter</kbd> Next ${bat?"batter":"pitcher"}</span>
          ${bat?"<span><kbd>Alt S</kbd> Spray chart</span>":""}<span><kbd>Alt ↑ ↓</kbd> Move ${bat?"batter":"pitcher"}</span>
          <span><b>—</b> Unknown or live fallback</span><span><b>0</b> Confirmed zero</span>
        </div>
        ${bat?"<p>Select an order number to move a player.</p>":""}
        ${sideKey==="opponent"?"<p>Opponent entries replace that live section.</p>":""}`;
    }

    function renderStats(){
      host.classList.toggle("vFocus",focusGrid);
      const header=`<div class="vBanner" style="${matchupTints(brand.lions,brand.opponent)}">${[away,home].map(k=>`<div>${MatchupImages.logoMarkup(brand[k],k==="lions"?"left":"right")}<span>${side(k)} · ${name(k)}</span><b data-score="${k}"></b></div>`).join("")}</div><div class="vTabs">
        <button data-section="result">Game result</button><button data-section="line">Line score</button>
        ${["bat","pitch","spray","review"].map((v,i)=>`<button data-section="${v}" aria-pressed="${focusGrid&&section===v}">${["Batting","Pitching","Spray chart","Review game"][i]}</button>`).join("")}</div>`;
      let body=section==="review"?"":sheet(rows());

      if(section==="pitch")body+=`<div class="pcBox vCredits">
        <div><strong>Pitching credits</strong><div id="pcStarter"></div><div id="pcContext"></div></div>
        <div>
          <label for="verifiedOuts">Verified defensive outs</label>
          <div class="vProof">
            <input id="verifiedOuts" inputmode="numeric" maxlength="3" placeholder="—" value="${e(stats[sideKey].pitchCredit?.outs??"")}" aria-describedby="pcMatch">
            <span id="pcMatch"></span>
          </div>
        </div>
        <div>
          <div id="creditStatus" tabindex="-1" role="status"></div>
          <button id="confirmPitch" class="gold" hidden>Confirm credit</button>
          <button id="holdPitch" hidden>Withhold</button>
        </div>
      </div>
      <p class="vIPHint">IP uses baseball notation · 4.2 = 14 outs. Select Starter again to clear. Include appearances with zero outs.</p>`;
      if(section==="review")body+='<div id="pitchSummary"></div>';
      q("#sgHead").innerHTML=header;
      for(const tab of q("#sgHead").querySelectorAll("[data-section]"))
        tab.setAttribute("aria-pressed",String(tab.dataset.section===(focusGrid?section:primary)));
      q("#sgStats").innerHTML=body+'<div id="sgReview"></div>';
      q(".vSheet")?.addEventListener("focusin",highlightStat);
      q("#verifiedOuts")?.addEventListener("focus",ev=>ev.target.select());
    }
    function nameText(k){return k==="lions"?"Oakmont":game.opponent+" (optional)"}
    const creditDetails=team=>{
      const proof=team.pitchCredit||{};
      const starter=team.pitch.find(r=>r.id===proof.starter)?.name||"—";
      return "Starter "+starter+", outs "+(proof.outs??"—")+", "+(proof.confirmed?"confirmed":proof.withheld?"withheld":proof.recheckSHO?"review shutout":"unconfirmed");
    };
    const describe=o=>Object.entries(o||{}).filter(([,v])=>v!==""&&v!=null).map(([k,v])=>k+" "+(typeof v==="object"?JSON.stringify(v):v)).join(", ")||"—";
    const marks=ps=>ps.map(p=>p.result+" @ "+p.x+"%, "+p.y+"%"+(p.inning?" (inning "+p.inning+")":"")).join("; ")||"—";
    const lineValues=r=>[r.score,r.hits,r.errors,...r.runs];
    function summarize(){
      const teams=model.keys.map(credit);
      const {bad,review,notes,pitchProblems,pitchFlags}=issues();
      showCredit(teams,pitchProblems);
      host.querySelectorAll("[data-sum]").forEach(td=>{
        const k=td.dataset.sum,values=rows().map(r=>r.values[k]).filter(present);
        const n=values.reduce((s,v)=>s+(k==="ip"?outs(v):Number(v)),0);
        const incomplete=section==="pitch"&&values.length<rows().length;
        const unknown=incomplete||!values.length||!Number.isFinite(n)||k==="position";
        td.textContent=k==="decision"?"":unknown?"—":k==="ip"?Math.floor(n/3)+"."+n%3:n;
        td.dataset.partial=String(values.length<rows().length||k==="h"&&section==="bat"&&rows().some(r=>automatic(r)&&parts.some(key=>!present(r.values[key]))));
      });
      const summary=model.keys.map(k=>nameText(k)+" · "+stats[k].bat.length+" batters · "+stats[k].pitch.length+" pitchers").join(" / ");
      const changes=[];
      if(saved?.final){
        const old=saved.final;
        if((old.line.confirmedInnings??"").toString()!==data.innings)changes.push("Game length "+(old.line.confirmedInnings??"—")+" → "+(data.innings||"—"));
        for(const k of model.keys){
          const before=lineValues(model.decode({version:2,line:old.line},id,home)[k]),after=lineValues(data[k]);
          for(let i=0;i<Math.max(before.length,after.length);i++)
            if(before[i]!==after[i])changes.push(nameText(k)+" "+(["Runs","Hits","Errors"][i]||"Inning "+(i-2))+" "+(before[i]||"—")+" → "+(after[i]||"—"));
          for(const kind of kinds){
            const prior=old.stats[k][kind];
            if(kind==="pitch"&&JSON.stringify(stats[k].pitchCredit)!==JSON.stringify(old.stats[k].pitchCredit))changes.push(nameText(k)+" · pitching credits "+creditDetails(old.stats[k])+" → "+creditDetails(stats[k]));
            for(const [i,r] of stats[k][kind].entries()){
              const prev=prior.find(x=>x.id===r.id);
              if(!prev||prior[i]?.id!==r.id)changes.push(nameText(k)+" "+r.name+" "+kind+" order "+(prev?prior.indexOf(prev)+1:"New")+" → "+(i+1));
              if(kind==="bat"&&prev&&automatic(prev)!==automatic(r))changes.push(r.name+" H "+(automatic(r)?"Manual → Automatic":"Automatic → Manual"));
              for(const f of fields[kind])if((prev?.values[f.key]??"")!==(r.values[f.key]??""))changes.push(r.name+" "+f.label+" "+(prev?.values[f.key]||"—")+" → "+(r.values[f.key]||"—"));

              if(kind==="bat"&&JSON.stringify(prev?.points||[])!==JSON.stringify(r.points))changes.push(r.name+" spray "+marks(prev?.points||[])+" → "+marks(r.points));
            }
            for(const r of prior)if(!stats[k][kind].some(x=>x.id===r.id))changes.push(nameText(k)+" "+r.name+" "+kind+" removed "+describe(r.values)+" "+marks(r.points));
          }
        }
      }
      q("#sgReview").textContent=[summary,...bad,...review,...notes,changes.length?"Changes · "+changes.join(", "):"",section==="review"?data.lions.score+"–"+data.opponent.score+" · "+q("#sgOutcome").textContent+" · "+q("#sgTotals").textContent:""].filter(Boolean).join("\n");
      return {bad,review,changes,pitchFlags};
    }
    function statsAction(ev){
      const t=ev.target.closest("button")||ev.target,d=t.dataset;
      const list=rows();
      let edited=false;
      if(d.editPitch){focusGrid=true;sideKey=d.editPitch;section="pitch";renderStats();update();q("#sgSide").focus();return}
      if(d.starter!==undefined||t.id==="confirmPitch"||t.id==="holdPitch")return chooseCredit(t,d);
      if(d.section){
        if(d.section==="spray"){
          if(!stats[sideKey].bat.length)return window.alert("Add a batter first.");
          focusGrid=true;section="bat";renderStats();update();openChart(0,true);return;
        }
        focusGrid=!["line","result"].includes(d.section);
        if(focusGrid)section=d.section;else primary=d.section;
        renderStats();update();
        q('[data-section="'+d.section+'"]').focus({preventScroll:true});
        q(".sgTop").scrollIntoView({block:"start"});
        return;
      }
      if(t.id==="vBuild")return build();
      if(t.id==="vUndo")return move(lastMove.i,lastMove.j,true);
      if(d.order!=null)return order(+d.order,t);
      if(d.chart!=null)return openChart(+d.chart);
      if(t.id==="allStats")all=!all;
      else if(t.id==="addRow"&&sideKey==="opponent"){
        list.push({id:crypto.randomUUID(),name:q("#guest").value.trim()||"Opponent "+(list.length+1),values:{},points:[]});edited=true;
      }else return;
      renderStats();update(edited);
    }

    function line(){
      const cols=data.lions.runs.map((_,i)=>"<th>"+(i+1)+"</th>").join("");
      q(".sgScroll").innerHTML=`<table><thead><tr><th>Team</th>${cols}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>
        ${[away,home].map(k=>`<tr><th scope="row">${name(k)}<small>${side(k)}</small></th>${data[k].runs.map((v,i)=>"<td>"+input(k,i,v)+"</td>").join("")}<td id="sg-${k}"></td><td>${input(k,"hits",data[k].hits)}</td><td>${input(k,"errors",data[k].errors)}</td></tr>`).join("")}</tbody></table>`;
    }
    function update(edit=false){
      if(edit){changed=true;dirty(true);notice.textContent="Unsaved changes"}
      const a=model.analyze(data,home);
      const last=data[home].runs.at(-1),skipped=last==="X";
      const why=xReason();
      q("#sgX").disabled=stale||!!why&&!skipped;
      q("#sgX").textContent=skipped?"Undo X":"Home did not bat · X";
      q("#sgWhy").textContent=skipped?"Last home half marked unplayed.":why;
      q("#sgLength").textContent=data.innings?data.innings+" innings · "+(a.full?"All halves recorded":"Partial line"):
        "Length stays unconfirmed until all halves are recorded.";
      if(skipped&&why)q("#sgWhy").textContent=why;
      q(".sgState").textContent=stale?"Review required":changed?"Unsaved draft":saved?"Saved device draft":"Not entered";
      q("#sgOutcome").textContent=a.outcome||"Enter both scores";
      q("#sgOutcome").dataset.result=a.outcome;
      q("#sgRS").textContent=a.result?"Entered":model.keys.some(k=>data[k].score!=="")?"Partial":"Not entered";
      q("#sgLS").textContent=a.mismatch?"Needs attention":a.full?"Entered":model.keys.some(k=>data[k].runs.some(v=>v!=="")||data[k].hits||data[k].errors)?"Partial":"Not entered";
      q("#sgReload").hidden=!saved&&!stale;
      q('[data-delta="-1"]').disabled=stale||data.lions.runs.length<=1;
      q('[data-delta="1"]').disabled=stale||data.lions.runs.length>=99;
      for(const k of model.keys)q("#sg-"+k).textContent=a.totals[k]??"—";
      q("#sgTotals").textContent=a.invalid.length?"Check highlighted entries. Use whole numbers or leave blank.":
        a.mismatch?"Mismatch · Proposed "+data.lions.score+"–"+data.opponent.score+" vs line "+a.totals.lions+"–"+a.totals.opponent+". Review both sections. Scores unchanged.":
        !a.full?model.canConfirm(data,home)?"All halves entered.":"R shows known subtotals only.":a.result?"Run totals match the proposal.":"Enter a result to compare totals.";
      host.querySelectorAll("[data-cell]").forEach(el=>el.setAttribute("aria-invalid",String(a.invalid.includes(el.dataset.cell))));
      q("#sgSave").disabled=stale||!changed||!!a.invalid.length||view.busy;
      const report=summarize();
      for(const k of model.keys)q(`[data-score="${k}"]`).textContent=data[k].score||"—";
      paintChartProgress();
      host.querySelectorAll("[data-credit]").forEach(b=>{
        const v=rows()[+b.dataset.credit].values;
        b.innerHTML=["gs","cg","sho"].map(k=>k.toUpperCase()+" <b>"+e(v[k]??"—")+"</b>").join("　");
      });
      host.querySelectorAll("input[data-stat]").forEach(t=>{
        t.classList.toggle("zero",t.value==="0");
        const invalid=!!t.value&&!(t.dataset.stat==="ip"?Number.isFinite(outs(t.value)):model.number(t.value,999));
        const flagged=report.pitchFlags.get(rows()[+t.dataset.row])?.has(t.dataset.stat);
        t.setAttribute("aria-invalid",String(!!flagged||invalid));
      });

      const f=saved?.final?.line.rows;
      const local=selected(id);
      q("#sgLocal").textContent=changed?"Unsaved edits · No confirmation for these changes":(f?"Final "+f.lions.score+"–"+f.opponent.score+(saved.pending?" · Draft changes":"")+" · ":"")+manualSaveStatus(local);
      const conflict=manualConflict(local);
      q("#sgRetry").hidden=conflict||!queuedCompletedGameIds().includes(id);
      q("#sgCompare").hidden=!conflict;
      q("#sgArchive").hidden=!archives.length;
      const entering=focusGrid&&section!=="review";
      q("#vReview").hidden=!entering;
      q("#sgReturn").hidden=entering;
      q("#sgCommit").classList.toggle("gold",!entering);
      if(stale||notice.textContent.startsWith("Save not confirmed")){
        q("#sgLocal").textContent=stale?"Conflict · Save not confirmed. Reload before continuing.":"Keep this view open. Retry Save Draft.";
        q(".sgState").textContent=stale?"Conflict":"Save not confirmed";
      }else if(saved?.pending&&!changed)q("#sgLocal").textContent="Device draft · Not submitted";
      if(stale)notice.textContent="Game or draft changed. Your edits have not been confirmed.";
      q("#sgRetry").disabled=changed||stale;
      q("#sgDiscard").hidden=!saved||!!f;
      q("#sgSave").disabled||=!!report.bad.length;
      q("#sgCommit").textContent=f?"Save Game Record":"Save Final Score & Continue";
      q("#sgReturn").textContent=f?"Save Record & Return":"Save Final Score & Return";
      q("#sgCommit").disabled=q("#sgReturn").disabled=stale||view.busy||!a.result||!!a.invalid.length||a.mismatch||!!report.bad.length||!!report.review.length;
      if(conflict){
        for(const key of ["sgCommit","sgReturn","sgSave"])q("#"+key).disabled=true;
        host.querySelectorAll(".sgBody input,.sgBody select,.sgBody textarea,.sgBody button:not([data-section])").forEach(el=>el.disabled=true);
        q("#sgHead").querySelectorAll("input,select,[data-delta]").forEach(el=>el.disabled=true);
      }
      if(f&&!stale&&!notice.textContent.startsWith("Save not confirmed"))q(".sgState").textContent=changed?"Unsaved changes":saved.pending?"Draft over device final":manualSaveStatus(local);
      if(a.result&&!a.full&&!model.canConfirm(data,home)&&!a.invalid.length)
        q("#sgTotals").textContent="Partial line · Lions "+(a.totals.lions??"—")+" of "+data.lions.score+" · Opponent "+(a.totals.opponent??"—")+" of "+data.opponent.score+". Subtotals never replace the result.";
      if(stale){
        alertBox.textContent="Game or draft changed. Your proposal has not been applied. Review Game Center or reload the device draft.";
        host.querySelectorAll("input,select,[data-delta],#sgX").forEach(el=>el.disabled=true);
      }
    }
    function size(n){
      if(model.keys.some(k=>stats[k].bat.some(r=>r.points.some(p=>p.inning>n)))||!model.resize(data,n)){
        q("#sgLength").textContent="Review and clear the last inning before removing it. Entered values are protected.";
        return false;
      }
      line();return true;
    }
    async function compareVersions(historyOnly){
      if(!trusted(user)||view.busy||!valid())return;
      const local=selected(id),commit=local?.manualRecord?.commitId;
      const safe=()=>valid()&&trusted(user)&&selected(id)?.manualRecord?.commitId===commit;
      const held=()=>safe()&&manualConflict(selected(id))&&!activeCompletedGameSyncs.has(id)&&
        state.completedGameSyncQueue.some(j=>j.gameId===id&&j.owner===user.email);
      const read=async()=>{
        if(!navigator.onLine||await verify()!==user||!held())throw Error("comparison");
        const {data:r,error}=await readManualGameForComparison(id);
        if(error||!held()||r?.id!==id||!r.updated_at||!r.is_final||r.status!=="completed"||
           r.game_data?.id!==id||!r.game_data.manualRecord?.commitId||!model.eligible(r.game_data)||
           r.game_data.date!==local.date||r.game_data.opponent!==local.opponent||lionsSide(r.game_data)!==lionsSide(local))throw Error("comparison");
        return r;
      };
      const render=(target,m)=>{
        const add=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;target.append(el)};
        for(const side of model.keys){
          const line=model.decode({version:2,line:m.line},id,home)[side];
          add("h4",(side==="lions"?"Lions":"Opponent")+" · "+line.score+" runs");
          add("p",line.runs.map(n=>n===""?"—":n).join(" / ")+" · H "+(line.hits||"—")+" · E "+(line.errors||"—"));
          for(const group of ["bat","pitch"])for(const row of m.stats[side][group]){
            add("strong",(row.name||"Unassigned")+" · "+(group==="bat"?"Batting":"Pitching"));
            add("p",Object.entries(row.values).map(([k,v])=>k.toUpperCase()+" "+(v===""||v==null?"—":v)).join(" · ")+(group==="bat"?" · Spray markers "+row.points.length:""));
          }
        }
      };
      view.busy=true;
      let box;
      try{
        const latest=historyOnly?null:await read();
        if(!safe())return;
        box=document.createElement("dialog");box.className="vDialog";box.id="sgVersions";
        box.setAttribute("aria-labelledby","sgVersionsTitle");
        box.innerHTML='<section><h2 id="sgVersionsTitle"></h2><p></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px;overflow-wrap:anywhere"></div><form method="dialog"><button value="cancel" autofocus>Close</button></form></section>';
        const col=(title,m)=>{const el=document.createElement("article");el.innerHTML="<h3></h3>";el.firstChild.textContent=title;render(el,m);box.querySelector("div").append(el)};
        box.querySelector("h2").textContent=historyOnly?"Retained edits":"Shared game changed";
        box.querySelector("p").textContent=historyOnly?"Device copies only. Re-enter any changes you still need.":"Keep your edits for reference and start from the latest shared game. Nothing will be uploaded. Re-enter only the corrections still needed.";
        if(historyOnly)for(const item of archives)col("Device · "+new Date(item.updatedAt).toLocaleString(),item);
        else{
          col("On this device",local.manualRecord);col("Shared game",latest.game_data.manualRecord);
          box.querySelector("form").insertAdjacentHTML("beforeend",' <button class="gold" value="latest">Keep edits &amp; load shared game</button>');
        }
        host.append(box);
        const use=await new Promise(resolve=>{box.onclose=()=>resolve(box.returnValue==="latest");box.showModal()});
        if(!use||historyOnly||!held())return;
        const check=await read();
        if(check.updated_at!==latest.updated_at||await digest(check.game_data)!==await digest(latest.game_data)||
          await digest(selected(id))!==base||!held()||completedRowVersions.get(id)!==openedVersion)throw Error("comparison");
        const current=normalizeGame(structuredClone(check.game_data)),final=current.manualRecord;
        model.decode({version:2,line:final.line},id,home);
        const nextBase=await digest(current);
        if(!held()||saved?.final?.commitId!==commit||!deviceRevision)throw Error("comparison");
        const key=keyFor(user,id),copy=await store(key,held,deviceRevision,{base:nextBase,final,line:final.line,stats:final.stats,pending:false,archives:[local.manualRecord,...archives]});
        if(!held()||copy.archives[0].commitId!==commit)throw Error("comparison");
        state.games[state.games.findIndex(g=>g.id===id)]=current;
        markGameSyncSucceeded(current);dequeueCompletedGameSync(id);pendingSharedGameIds.delete(id);
        completedRowVersions.set(id,check.updated_at);
        saveStateWithOptions({markLiveGamesDirty:false});await storage.flush?.();
        if(valid()&&trusted(user)){dirty(false);await open(host,id,number,fromReview)}
      }catch{
        if(valid()&&trusted(user))notice.textContent="Could not confirm the latest shared game. Check the device copy and compare again. No upload made.";
      }finally{box?.remove();view.busy=false;if(valid()&&trusted(user))update()}
    }



    async function saveNotice(){
      const game=selected(id),commitId=game?.manualRecord?.commitId;
      if(manualConflict(game))return "Shared game changed. Your correction was not applied. Compare versions before editing.";
      if(!game?.sync?.lastError||!queuedCompletedGameIds().includes(id))return manualSaveStatus(game);
      try{
        const row=await store(keyFor(user,id),()=>valid()&&trusted(user));
        if(commitId&&row?.final?.commitId===commitId&&row.revision===deviceRevision&&selected(id)?.manualRecord?.commitId===commitId)
          return queuedCompletedGameIds().includes(id)?"Saved on this device. We couldn't sync this game. Your changes are safe. Retry when ready.":manualSaveStatus(selected(id));
      }catch{}
      return "Sync failed. Keep this screen open and check the device draft before retrying.";
    }
    async function write(remove,commit=false,leave=false){
      if(remove&&saved?.final)return;
      const report=summarize(),a=model.analyze(data,home);
      if(!remove&&report.bad.length)return;
      if(commit&&(a.invalid.length||a.mismatch))return;
      if(commit){
        if(!a.result||report.review.length)return;
        const old=saved?.final?.line.rows||(gameIsFinal(game)?{lions:{score:game.score.lions},opponent:{score:game.score.opponent}}:null);
        if(old){
          const changes=report.changes.slice();
          if(+data.lions.score!==+old.lions.score||+data.opponent.score!==+old.opponent.score)
            changes.unshift("Final "+old.lions.score+"–"+old.opponent.score+" → "+data.lions.score+"–"+data.opponent.score);
          if(changes.length){
            const box=document.createElement("dialog");
            box.className="vDialog";box.id="sgCorrection";box.setAttribute("aria-labelledby","sgCorrectionTitle");
            box.innerHTML='<section><h2 id="sgCorrectionTitle">Review corrections</h2><ul></ul><form method="dialog"><button value="cancel" autofocus>Cancel</button> <button class="gold" value="save">Save Corrections</button></form></section>';
            for(const text of changes){const li=document.createElement("li");li.textContent=text;box.querySelector("ul").append(li)}
            host.append(box);
            const accepted=await new Promise(resolve=>{
              box.onclose=()=>resolve(box.returnValue==="save");
              box.showModal();
            });
            box.remove();
            if(!accepted||!valid()||!trusted(user))return;
          }
        }
      }
      if(view.busy||!trusted(user)||!valid())return;
      if(remove&&!confirm("Discard this device draft and unsaved edits?"))return;
      if(!remove&&(stale||model.analyze(data,home).invalid.length))return;
      view.busy=true;host.inert=true;
      const expected=deviceRevision;
      try{
        if(await verify()!==user||!valid())return;
        const current=selected(id);
        if(!remove&&(manualConflict(current)||!model.eligible(current)||await digest(current)!==base||openedVersion!==completedRowVersions.get(id))){stale=true;return}
        const key=keyFor(user,id),can=()=>trusted(user)&&valid();
        const line=remove?null:model.encode(data,id,home);
        const final=commit?{version:1,commitId:crypto.randomUUID(),updatedAt:new Date().toISOString(),
          line,stats:structuredClone(stats),lineStatus:a.full?"confirmed":"partial"}:saved?.final;
        const result=await store(key,can,expected,remove?null:{base,line,stats,final,archives,pending:!commit,follow:commit?undefined:data.follow});
        const read=await store(key,can);
        if(!can())return;
        if(read?.revision!==result?.revision)throw Error("conflict");
        deviceRevision=read?.revision??null;
        saved=read;changed=false;dirty(false);
        if(commit){
          if(await digest(selected(id))!==base||openedVersion!==completedRowVersions.get(id)||!can()){stale=true;return}
          const next=applyManualRecord(selected(id),final);
          state.games[state.games.findIndex(g=>g.id===id)]=next;
          markSharedGamesDirty(id);markGameSyncPending(next);
          queueCompletedGameSync(id);
          saveStateWithOptions({markLiveGamesDirty:false});
          base=await digest(selected(id));
          await storage.flush?.();
          if(can()&&navigator.onLine)await processCompletedGameSyncQueue("manual-record",id);
          if(!can())return;
          if(selected(id)?.manualRecord?.commitId!==final.commitId){stale=true;return}
          openedVersion=completedRowVersions.get(id);
          base=await digest(selected(id));
        }
        if(remove||(leave&&!queuedCompletedGameIds().includes(id))){view.busy=false;back();return}
        if(commit){
          if(!queuedCompletedGameIds().includes(id))section="bat";
          renderStats();
          q(queuedCompletedGameIds().includes(id)?"#sgNotice":"#sgStats").scrollIntoView({block:"start"});
        }
        notice.textContent=commit?await saveNotice():"Saved on this device · "+new Date(saved.updated).toLocaleTimeString();
      }catch(err){
        if(err.message==="conflict")stale=true;
        notice.textContent="Save not confirmed. Keep this view open and check access or device storage.";
      }finally{view.busy=false;host.inert=false;if(valid())update()}
    }
    line();renderStats();update();
    if(!stale)notice.textContent=queuedCompletedGameIds().includes(id)?manualSaveStatus(selected(id)):saved?"Restored record · "+new Date(saved.updated).toLocaleString():"No draft saved";
    host.oninput=({target:t})=>{
      if(!trusted(user)||stale)return;
      if(t.id==="verifiedOuts"){
        (stats[sideKey].pitchCredit??={}).outs=t.value;update(true);return;
      }
      if(t.dataset.stat){
                const row=rows()[+t.dataset.row],key=t.dataset.stat;
        if(key==="position"){
          if(t.selectedOptions[0]?.hasAttribute("data-multiple"))return multiPosition(row,t);
          t.title=t.value||"Position";
        }
        const derive=section==="bat"&&parts.includes(key)&&automatic(row);
        row.values[key]=t.value;
        if(derive||(section==="bat"&&key==="h"&&!t.value)){
          row.hitMode="auto";
          row.values.h=breakdown(row.values);
          q('[data-stat="h"][data-row="'+t.dataset.row+'"]').value=row.values.h;
          if(key==="h"&&t.value)t.select();
        }else if(section==="bat"&&key==="h")row.hitMode="manual";

        update(true);return;
      }
      if(t.id==="sgSide"){
        sideKey=t.value;
        renderStats();update();return;
      }
      if(!t.dataset.cell)return;
      const [k,f]=t.dataset.cell.split(".");
      if(/^\d+$/.test(f))data[k].runs[f]=t.value;
      else data[k][f]=t.value;
      if(f==="score")data.follow[k]=!established()&&t.value==="";
      if(/^\d+$/.test(f)||f==="score")reconcileLine();

      update(true);
    };
    host.onclick=async ev=>{
      if(ev.target.closest("#sgStats,#sgHead")&&!stale&&trusted(user)&&!view.busy)return statsAction(ev);
      const b=ev.target.closest("button");
      if(!b||b.dataset.do||!trusted(user)||view.busy)return;
      const {delta}=b.dataset;
      if(b.id==="sgCompare"||b.id==="sgArchive")return compareVersions(b.id==="sgArchive");
      if(b.id==="sgRetry"){
        if(manualConflict(selected(id)))return;
        view.busy=true;host.inert=true;
        try{
          const queued=selected(id)?.manualRecord?.commitId;
          await syncCompletedGame(id);
          if(queued&&queued===selected(id)?.manualRecord?.commitId&&!queuedCompletedGameIds().includes(id)&&await digest(selected(id))===base)
            openedVersion=completedRowVersions.get(id);
          notice.textContent=await saveNotice()
        }
        finally{host.inert=false;view.busy=false;if(valid())update()}
        return;
      }
      if(b.id==="vReview"){q('[data-section="review"]').click();return}
      if(b.id==="sgDiscard")return write(true);
      if(b.id==="sgReload"){
        if(!changed||confirm("Discard unsaved edits and reload the device draft?")){dirty(false);open(host,id,number)}
        return;
      }
      if(stale)return;
      if(b.id==="sgCommit"||b.id==="sgReturn")return write(false,true,b.id==="sgReturn");
      if(b.id==="sgSave")return write(false);
      if(delta){
        const n=data.lions.runs.length+Number(delta);
        if(data[home].runs.at(-1)==="X"){q("#sgLength").textContent="Undo X before changing innings.";return}
        if(!size(n))return;

        q(".sgScroll").scrollLeft=q(".sgScroll").scrollWidth;
      }else if(b.id==="sgX"){
        const cells=data[home].runs;
        if(cells.at(-1)!==""&&cells.at(-1)!=="X"){notice.textContent="Clear the last home run cell before marking X.";return}
        cells[cells.length-1]=cells.at(-1)==="X"?"":"X";line();q('[data-cell="'+home+"."+(cells.length-1)+'"]').scrollIntoView({block:"nearest",inline:"nearest"});
      }else return;
      if(delta)data.innings="";
      reconcileLine();
      update(true);
    };
    q(fromReview?"[data-section=bat]":"#sgResult").focus({preventScroll:true});
  }
  return {open,close,check,badge,eligible:model.eligible,busy:()=>!!active?.busy};
};


// Optional scoring evidence. A scheduled inning count is never proof of outs.
function pitchingCredit(data,home,k,pitch,proof,analysis,batters=[]){
 const other=k==="lions"?"opponent":"lions",offense=data[other],last=offense.runs.at(-1);
 const starter=pitch.find(r=>r.id===proof?.starter);
 const number=v=>typeof v==="string"&&/^(0|[1-9]\d{0,2})$/.test(v);
 const outs=v=>typeof v==="string"&&/^\d{1,2}(?:\.[012])?$/.test(v)?3*parseInt(v,10)+Number(v.split(".")[1]||0):null;
 const totals=pitch.map(r=>outs(r.values.ip));
 const actual=Number(proof?.outs),max=offense.runs.length*3;
 const walkoff=other===home&&Number(offense.score)>Number(data[k].score)&&Number(offense.score)-Number(last)<=Number(data[k].score);
 const low=last==="X"||walkoff?max-3:max,high=last==="X"?max-3:walkoff?max-1:max;
 const signature=JSON.stringify([home,data.innings,data.lions.score,data.opponent.score,data.lions.runs,data.opponent.runs,proof?.outs,proof?.starter,pitch.map(r=>[r.id,r.values.ip,r.values.runs,r.values.earnedRuns,r.values.decision,r.values.sv])]);
 const result={starter,signature};
 const hold=message=>({...result,message});
 if(!starter)return hold("Starter unknown · Select a verified starter beside a pitcher.");
 if(!analysis.full||analysis.invalid.length||analysis.mismatch||(!analysis.result&&analysis.totals[other]!==Number(offense.score)&&number(offense.score)))return hold("Confirm game length and matching inning totals before awarding credit.");
 if(!number(proof.outs)||actual<1)return hold("Enter verified defensive outs and check every pitching appearance.");
 if(actual<low||actual>high)return hold("Check defensive outs against the final half inning and score.");
 if(totals.includes(null)||totals.reduce((a,b)=>a+b,0)!==actual)return hold("Outs don’t match · Check every pitching line against verified outs.");
 // A scoreless line cannot coexist with positive run-producing evidence.
 const zero=analysis.result&&+offense.score===0;
 const conflicts=[];
 if(zero){
   if(pitch.some(r=>+r.values.hr>0))conflicts.push("HR allowed");
   if(batters.some(r=>+r.values.runs>0))conflicts.push("opposing batter R");
   if(batters.some(r=>+r.values.hr>0||r.points?.some(p=>p.result==="HR")))conflicts.push("opposing batter HR");
   if(batters.some(r=>+r.values.rbi>0))conflicts.push("opposing RBI");
 }
 const reason=conflicts.length?"Shutout withheld · "+conflicts.join(", ")+" conflicts with zero runs. Review the scoring lines.":"";
 if(pitch.length!==1&&reason)return hold(reason);
 if(pitch.length!==1)return hold(analysis.result&&+offense.score===0?"Team shutout only · Multiple pitchers appeared.":"Multiple pitchers · No individual complete game.");
 const v=starter.values;
 if(number(offense.score)&&[v.runs,v.earnedRuns].some(n=>n!==""&&n!=null&&(!number(n)||+n>+offense.score))||
    number(offense.score)&&number(v.runs)&&+v.runs!==+offense.score||v.decision==="SV"||+v.sv>0||
    v.decision==="W"&&+data[k].score<=+offense.score||v.decision==="L"&&+data[k].score>=+offense.score)
   return hold("Pitching line conflicts with the result. Review before confirming.");
 const shutout=!reason&&analysis.result&&+offense.score===0&&v.runs==="0"&&v.earnedRuns==="0";
 const confirmed=proof.confirmed===signature;
 if(reason)return {...result,confirmed,can:true,blocked:true,title:"Complete game",
   message:(confirmed?"Confirmed":"Suggested")+" · Complete game. "+reason};
 if(shutout&&confirmed&&proof.recheckSHO)return {...result,confirmed,can:true,recheck:true,title:"Individual shutout",
   message:"Confirmed · Complete game. Reconfirm individual shutout after correction."};
 const title=shutout?"Complete game + individual shutout":"Complete game";
 return {...result,can:true,confirmed,shutout,title,message:(confirmed?"Confirmed · ":proof.withheld===signature?"Withheld · ":"Suggested · ")+title+
  (!analysis.result?" · Verify scores before awarding a shutout.":!shutout&&+offense.score===0?" · Verify R and ER as zero for a shutout.":"")};
}


;
// ---- clubhouse.js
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
  // This browser remembers a navigation shortcut only. Staff access always requires fresh verification.
  const staffShortcut=()=>{try{return !editorRoute&&localStorage.getItem('oakmont.club.link')==='1'}catch{return false}}
  function syncShortcut(){
    if(editorRoute)return
    const show=staffShortcut()
    entries.forEach(button=>button.hidden=!show)
    document.querySelectorAll('[data-v8-staff]').forEach(button=>button.hidden=show)
  }
  addEventListener('storage',ev=>{if(!ev.key||ev.key==='oakmont.club.link')syncShortcut()})
  addEventListener('pageshow',syncShortcut)
  addEventListener('focus',syncShortcut)
  syncShortcut()
  document.body.append(root);
  const labels = {dash:"Command Center",center:"Game Center",review:"Game Review",games:"Schedule",roster:"Roster",standings:"League Management",finance:"Finance",newsEditor:"Lions Press Box",highlights:"Media",...(seasonControl.enabled?{season:"Season Control"}:{account:"Account"}),sync:"Data & Sync",public:"View public website",logout:"Sign out"};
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
      <div class="columns"><article><h3>Recent content</h3><div class="ccItems">Content unavailable</div></article>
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
  const league=(location.origin==="http://127.0.0.1:4744" || window.LeagueDirectory) && window.ScorebookSupabase?.environment==="qa" &&
    window.createLeaguePreview?.({root,discard:()=>discard(),setDirty:value=>dirty=value});
  if(league)labels.standings="League & Opponents";
  const finance=window.ScorebookSupabase?.environment==="qa" && window.createClubFinance?.({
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
  function show(dest=page,game=id,section=tab){ if(privateDesk)dest="newsEditor";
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
      <button type="button" class="ccClose" data-do="more">Close menu ×</button><button type="button" data-do="backDesk">Back to Clubhouse</button>
      ${Object.keys(labels).filter(x=>x==="newsEditor").map(k=>(groups[k]?`<small>${groups[k]}</small>`:"")+btn(k,labels[k],"",page===k)+(k==="highlights"&&isAdminMode()&&accessMode==="admin"&&supabaseAdminEmail?(milestones.available()?'<button type="button" id="milestoneEntry" data-do="milestones">Milestone Watch</button>':'')+(milestones.available()?btn("readBadges","Career badges · Read only")+btn("championship","Trophy Case · Championships")+btn("practiceTrophy","QA · Trophy Case"):"")+'<button type="button" id="creativeEntry" data-do="creative">Creative Studio</button>':"")).join("")}</aside>
      <section class="workspace"><header><button type="button" class="ccMenu" data-do="more" aria-controls="clubMenu" aria-label="Clubhouse menu" aria-expanded="false">☰</button><img class="ccMenu" width="34" height="34" alt="" style="object-fit:contain" src="assets/branding/2027/lions-head.svg"><b>Clubhouse<em class="ccCrumb"> / ${labels[page]}</em></b> <span>${e(page==="dash"?publicSeasonYear():currentLeagueSeason())} Season · Admin</span></header><h1 ${page==="center"||page==="dash"||controlPage()||isContent(page)||page==="roster"||finance&&page==="finance"||league&&page==="standings"?"hidden":""}>${page==="games"?"Schedule Management":labels[page]}</h1>${content()}</section>
`;
    if(page==="center")paintCenter();
    if(controlPage())q(".workspace header > span").textContent="QA · Admin";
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
  root.oncancel=ev=>{ev.preventDefault();if(root.classList.contains("more"))q('[data-do="more"]').click();else if(q("#sg"))backToCenter();else if(page==="center"&&gc.detail&&matchMedia("(max-width:729px)").matches)q('[data-do="gcBack"]').click();else if(isContent(page)&&editorial.escape())return;else if(finance&&page==="finance"&&finance.escape())return;else if(discard()){leave();if(PUBLIC_READ_VIEWS.has(currentView)){api.publicView=true;render();switchView(currentView)}}};
  window.addEventListener("beforeunload",ev=>{if(dirty){ev.preventDefault();ev.returnValue=""}});
  root.onclick=async ev=>{
    const b=ev.target.closest("[data-do]");
    if(!b||!isAdminMode())return;
    const k=b.dataset.do, key=b.dataset.id;
    if(k==='backDesk'){if(!root.querySelector('#editorial')?.inert&&discard())location.assign('/staff.html');return}
    if(k==="championship"&&milestones.canPractice()){
      const actor=supabaseAdminEmail
      const valid=()=>root.open&&isAdminMode()&&accessMode==='admin'&&!!actor&&actor===supabaseAdminEmail&&milestones.canPractice()
      if(valid())return window.openTitleReview(b,valid)
      return
    }
    if(k==="readBadges"&&milestones.canPractice()){
      const actor=supabaseAdminEmail
      const active=()=>root.open&&accessMode==="admin"&&isAdminMode()&&supabaseAdminEmail===actor&&milestones.canPractice()
      try{
        if(!document.getElementById("tcPreviewStyle"))await new Promise((resolve,reject)=>{
          const css=document.createElement("link")
          css.id="tcPreviewStyle";css.rel="stylesheet";css.href="case/preview.css"
          css.onload=resolve;css.onerror=()=>{css.remove();reject(Error())};document.head.append(css)
        })
        const preview=await import("./case/read.js")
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
        const {studio}=await import("./core/studio.js?v=ol40062031");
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
    if(k==="public"){api.publicView=true;if(seasonControl.enabled)applyPublicSeason();switchView("home");render();return}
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
      syncShortcut();
    },
    enter(){
      if(api.publicView){api.publicView=false;render();switchView(currentView)}
      if(!isAdminMode())return;
      if(currentView==="scorebook"&&page==="review"&&scorebookGameId===id)show("review",id);
      else show("dash","");
    }
  };
  entries.forEach(button=>button.onclick=()=>{
    if(!editorRoute){location.assign('/staff.html#clubhouse');return}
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

