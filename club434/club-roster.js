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
  throw Error("Seasonal roster unavailable. Reopen Clubhouse.");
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
  if(action!=='save')throw Error('Private roster saves only.')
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
 let modalDirty=false;let page='dash',year=T,tx,filter='',issue='',notice='',layout='grid',edit,previewRev,op,uncertain=false
 const selected=()=>tx.rows.filter(p=>p.include)
 const clean=p=>({id:p.id,name:p.name,no:p.no,pos:p.pos,bats:p.bats||"",throws:p.throws||"",active:p.active,eligible:p.eligible,visible:p.visible})
 const candidates=()=>selected().map(clean)
 const summary=rows=>`${rows.length} total · ${rows.filter(p=>p.eligible).length} eligible · ${rows.filter(p=>p.visible).length} listed · ${rows.filter(p=>!p.active).length} inactive`
 const match=p=>[p.name,p.no,p.id].some(v=>v.toLowerCase().includes(filter.trim().toLowerCase()))
 const search=()=>`<input type="search" id="findMember" aria-label="Search by name, jersey or ID" value="${e(filter)}" placeholder="Name, number or ID…">`
 function head(label,actions=''){
 return `<div class="ccHero"><h1 tabindex="-1">${label}</h1><div class="rmTop">${actions}</div></div><div class="rmInfo"><span>${db.live} public</span>Private setup · 2027</div>`
 }
 function cards(rows,staff=false){
 return `<div class="rmPlayers ${layout}">`+rows.filter(match).map(p=>`<section class="rmPlayer" data-id="${p.id}"><div class="rmNumber">${e(no(p))}</div><h3>${e(p.name)}</h3><span>${e(pos(p))}</span><span>${staff?(p.eligible?'Eligible':'Ineligible')+' · '+(p.visible?'Listed':'Hidden'):' '}</span><span class="flag ${p.active?'':'off'}">${p.active?'Active':'Inactive'}</span><div class="rmActions">${staff&&year===T?button('edit:'+p.id,'Edit'):''}</div></section>`).join('')+'</div>'
 }
 const stale=()=>db.published&&!db.current()
 function dashboard(){
 const rows=seasonPlayers(year),has=db.rev>0
 return head('Roster Management',`<select aria-label="Roster season" name="year">${[S,T].map(y=>`<option ${year===y?'selected':''}>${y}</option>`).join('')}</select>`)+
 `<div role="status">${e(notice)}</div><div class="banner"><div><b>${year} · ${year===S?(db.live===S?'Current':'Historical'):!has?'Prepared':stale()?'Changes need review':db.current()?'Published snapshot':'Private roster'}</b><span class="sub">${summary(rows)}</span></div><div class="actions">${button('current','View Current Public Roster')}${has?button('preview','Preview '+T+' Roster'):''}</div></div>
 <div class="start27"><div><strong>Build your ${T} roster</strong><p>Choose returning players or add new teammates. Review the group before saving. Your 2026 roster stays intact.</p></div>
<div class="startActions">${button('setup','Choose returners')}${button('startNew','+ Add new player',true)}</div></div>
${stale()?`<div class="alert" role="alert">${db.live===T&&!db.unavailable?'Public values remain as published except withdrawals. Review to update.':'Review and republish before using '+T+'.'}<br>${e(db.diff().join(' · '))}</div>`:''}

 ${rows.length?`<div class="rmTools">${search()}<div class="rmTabs">${button('grid','Grid',layout==='grid')}${button('list','List',layout==='list')}</div></div><div id="results">${cards(rows,true)}</div>`:'<p>No players saved for 2027 yet.</p>'}`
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
 `<div class="banner"><div><b>${proposed?'Proposed · staff only':db.live+' · Public roster'}</b><span class="sub">${rows.length} listed · ${rows.filter(p=>p.active).length} publicly active</span></div>${proposed?'<small>Staff preview only · Publishing is off</small>':''}</div>${proposed&&stale()?`<p class="alert">Changes since publication · ${e(db.diff().join(' · '))}</p>`:''}${rows.length?cards(rows):'<h2>Roster coming soon</h2>'}`
 }
 function row(p){
 const review=page==='review',disabled=review||p.locked||!p.include
 const before=db.lookup(p.id)
 const check=(k,text,off)=>`<label><input type="checkbox" data-k="${k}" aria-label="${text} ${e(p.name)}" ${off?'disabled':''} ${p[k]?'checked':''}>${text}</label>`
 const name=`<div><strong>${e(p.name)}</strong><small>${e(p.origin==='Provisional'?'2026 active':p.origin)} · ID ${p.id.slice(0,6)}${before?' · '+e(no(before))+' '+e(pos(before)):''}</small></div>`
 const prev=before?`<small>${before.active?'Active':'Inactive'} · ${before.eligible?'Eligible':'Ineligible'} · ${before.visible?'Listed':'Hidden'}</small>`:''
 const cell=(label,x)=>`<div><span class="mobile">${label}</span>${x}</div>`
 return `<div class="line ${p.include?'':'omitted'}" data-id="${p.id}">
 ${review?name.replace('</div>',prev+'</div>'):`<label><input type="checkbox" data-k="include" aria-label="Select ${e(p.name)}" ${p.locked?'disabled':''} ${p.include?'checked':''}>${name}</label>`}
 ${review?cell('No.',e(no(p)))+cell('Positions',e(pos(p)))+cell('Status',p.active?'Active':'Inactive')+cell('Scoring',p.eligible?'Eligible':'Ineligible')+cell('Public',p.visible?'Listed':'Hidden'):
 cell('No.',`<input data-k="no" aria-label="Number ${e(p.name)}" inputmode="numeric" value="${e(p.no)}" ${disabled?'disabled':''}>`)+
 cell('Positions',button('pos:'+p.id,pos(p),false,disabled))+
 cell('Status',`<select data-k="active" aria-label="Status ${e(p.name)}" ${disabled?'disabled':''}><option>Active</option><option ${p.active?'':'selected'}>Inactive</option></select>`)+check('eligible','Eligible',disabled||!p.active)+check('visible','Preview',disabled||!p.active)}
 ${!review&&p.origin==='New'&&!p.locked?button('revise:'+p.id,'Edit draft'):''}<div class="rowError"></div></div>`
 }
 function lines(){
 const list=page==='review'?selected():tx.rows.filter(match)
 return '<div class="line labels"><span>Player · prior details</span><span>No.</span><span>Positions</span><span>Status</span><span>Scoring</span><span>Public</span></div>'+list.map(row).join('')+(list.length?'':'<p>No matching players</p>')
 }
 function wizard(){
 const review=page==='review',rows=selected(),omitted=tx.rows.filter(p=>!p.include&&db.source.some(q=>q.id===p.id))
 return head(T+' Roster',button('cancel','Cancel setup',false,uncertain))+
 `<div class="steps">${['Build Roster','Review & Confirm'].map((name,i)=>`<div ${+review===i?'class="on" aria-current="step"':''}><i>${i+1}</i>${name}</div>`).join('')}</div>`+
 (review?`<div class="banner"><div><b>${rows.filter(p=>!p.locked&&p.origin!=='New').length} returning · ${rows.filter(p=>p.origin==='New').length} new · ${rows.filter(p=>p.locked).length} already included · ${omitted.length} omitted</b><span class="sub">${summary(rows)}</span><span class="sub">New Finance entries start with dues off. Existing payments stay intact. Nothing is published.</span><span class="sub">Omitted from ${S}: ${e(omitted.map(p=>p.name).join(', ')||'None')}</span></div></div>`:
 `<div class="rmTools">${search()}${button('visible','Select active matches')}${button('blank','Start blank')}${button('add','+ Add Player',true)}</div>
 <p class="sub">Check returners below. Bulk selection skips coaches and inactive players. Existing 2027 members stay selected. Scoring is optional. Listing affects the private preview only.</p>`)+
 `<div class="panel">${lines()}</div><div class="dock"><div role="alert" id="issues"></div><div class="bar">${review?button('back','Back',false,uncertain):''}<b id="count" aria-live="polite"></b>${button('forward',review?uncertain?'Verify save':'Save private '+T+' roster':'Review & Confirm',true)}</div></div>`
 }
 function validate(){
 const errors=db.check(candidates())
 for(const el of host().querySelectorAll('.line[data-id]')){
 const msg=errors.find(([id])=>id===el.dataset.id)?.[1]
 el.classList.toggle('invalid',!!msg);el.querySelector('.rowError').textContent=msg||''
 el.querySelector('[data-k=no]')?.setAttribute('aria-invalid',String(!!msg))
 }
 q('#count').textContent=selected().length+' selected · '+selected().filter(x=>x.origin==='New').length+' new'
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
 const individual=kind==='edit',add=kind==='add'||kind==='revise',d=q('#memberDialog')
 const original=individual?db.members.find(p=>p.id===id):kind==="add"?null:tx.rows.find(p=>p.id===id)
 const p=clone(original||{id:crypto.randomUUID(),name:'',no:'',pos:[],active:true,eligible:false,visible:false,origin:'New',include:true})
 const revision=db.rev,positions=['P','C','1B','2B','3B','SS','LF','CF','RF','OF','IF','INF','DH','UTL','UT','COACH']
 modalDirty=false;d.onclose=null;d.oninput=()=>modalDirty=true;d.oncancel=ev=>{if(modalDirty&&!confirm('Discard unsaved player edits?'))ev.preventDefault()}
 d.innerHTML=`<h2 id="rTitle">${add?'New player · '+T:individual?'Edit '+T+' membership':'Choose positions'}</h2>
 ${add?'<label>Player name<input id="who" value="${e(p.name)}" autocomplete="off" maxlength="60"></label><div id="matches"></div>':'<p>'+e(p.name)+' · '+e(p.id.slice(0,6))+'</p>'}
 ${kind==='pos'?'':`<label>Jersey number<input id="num" value="${e(p.no)}" inputmode="numeric"></label>${add?'<div class="hands"><label>Bats<select id="bats"><option value="">Unknown</option><option>R</option><option>L</option><option>S</option></select></label><label>Throws<select id="throws"><option value="">Unknown</option><option>R</option><option>L</option></select></label></div>':''}<div class="switches">${['active','eligible','visible'].map((k,i)=>`<label><input type="checkbox" id="${k}" ${k==="visible"&&!p.active?"disabled":""} ${p[k]?'checked':''} ${k==='eligible'&&!p.active?'disabled':''}>${['Active','Eligible for scoring','Include in preview'][i]}</label>`).join('')}</div>`}
 <fieldset><legend>Positions · first is primary</legend><div data-positions>${positions.map(v=>`<button data-role="${v}" aria-pressed="${p.pos.includes(v)}">${v}</button>`).join('')}</div><output></output></fieldset>
 <div role="alert"></div><div class="actions"><button id="dismiss">Cancel</button>${add?'<button id="another">Add & enter another</button>':''}<button id="apply" class="gold">${add?'Add to roster draft':individual?'Save privately':'Apply positions'}</button></div>`
 const el=s=>d.querySelector(s),warn=t=>el('[role=alert]').textContent=t
 const show=()=>el('output').textContent=pos(p)
 show()
 el('#dismiss').onclick=()=>{if(!modalDirty||confirm('Discard unsaved player edits?'))d.close()}
 d.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{
 modalDirty=true;const v=b.dataset.role;p.pos=p.pos.includes(v)?p.pos.filter(x=>x!==v):[...p.pos,v];b.setAttribute('aria-pressed',p.pos.includes(v));show()
 })
 if(add)el('#who').oninput=()=>{
 const v=el('#who').value.trim().toLowerCase()
 const hits=tx.rows.filter(x=>x.id!==p.id&&v&&(x.name.toLowerCase().includes(v)||x.id===v))
 el('#matches').innerHTML=hits.map(x=>`<button data-pick="${x.id}">${e(x.name)} · ${x.id.slice(0,6)} · ${e(no(x))} · ${e(pos(x))} · ${x.include?'Included':x.origin}</button>`).join('')+
 (hits.some(x=>x.name.toLowerCase()===v)?'<p>This name is on file. Choose the player above to use their existing record.</p>':'')
 el('#matches').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 const x=tx.rows.find(t=>t.id===b.dataset.pick)
 if(original)return warn('Cancel this edit and select the existing player in the list.');if(!x.include&&!confirm('Include '+x.name+' ('+x.id+') after reviewing their identity and season status?'))return
 x.include=true;filter='';d.close();draw(false);focusRow(x.id,x.locked?'include':'no')
 })
 }
 if(el('#active'))el('#active').onchange=()=>{
 const on=el('#active').checked
 if(!on&&individual&&original.visible&&el('#visible').checked){
   el('#active').checked=true
   return warn('To keep this listing, leave Active checked and turn off scoring. To deactivate, first clear Include in preview.')
 }
 el('#visible').disabled=!on;if(!on)el('#visible').checked=false;el('#eligible').disabled=!on
 el('#eligible').checked=on&&confirm('Restore scoring eligibility? Cancel leaves this active player ineligible.')
 }
 if(add)el('#another').onclick=()=>save(true);el('#apply').onclick=()=>save(false);async function save(another){
 if(kind==='pos'){original.pos=p.pos;d.close();refreshRows();focusRow(id,'no');return}
 if(add){
 p.name=el('#who').value.trim();p.bats=el('#bats').value;p.throws=el('#throws').value
 if(!p.name)return warn('Enter a player name.')
 if(tx.rows.some(x=>x.name.trim().toLowerCase()===p.name.toLowerCase()&&x.id!==p.id))return warn('This name already exists. Choose the matching player above or use a unique full name.')
 }
 p.no=el('#num').value.trim()
 for(const k of ['active','eligible','visible'])p[k]=el('#'+k).checked
 if(!/^\d{0,2}$/.test(p.no))return warn('Use one or two digits, or leave blank.')
 if(add){if(p.active&&p.no&&selected().some(x=>x.active&&x.no===p.no&&x.id!==p.id))return warn('Jersey '+p.no+' is already taken. Choose another number or leave it blank.')
 if(original)Object.assign(original,p);else tx.rows.unshift(p);filter='';d.close();draw(false);if(another)editor(null,'add');else focusRow(p.id,'no');return}
 const rows=db.members.map(x=>x.id===id?p:x),errors=db.check(rows)
 if(errors.length)return warn(errors.map(x=>x[1]).join(' · '))
 if(original.visible&&!p.visible&&!confirm('Remove this player from the 2027 listing now?'))return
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
 if(k==='include'&&t.checked&&(!['Returning','New','Provisional'].includes(p.origin)||p.pos.includes('COACH'))&&!confirm('Review '+p.origin+' · '+p.name+'. Include this identity for '+T+'?')){t.checked=false;return}
 if(k==='active'){
 p.active=t.value==='Active'
 if(!p.active)p.visible=false;p.eligible=p.active&&confirm('Restore scoring eligibility? Cancel keeps this player active but ineligible.')
 }else p[k]=t.checked
 issue='';refreshRows();focusRow(p.id,k)
 })
 root.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-act]');if(!b||!host()?.contains(b)||!isAdminMode())return
 const [k,id]=b.dataset.act.split(':')
 if(k==='setup'||k==='startNew'){tx=db.begin();op=crypto.randomUUID();uncertain=false;navigate('build');if(k==='startNew')editor(null,'add')}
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
 notice='Private 2027 roster saved. New Finance entries have dues turned off.';draw()
 }catch(err){issue=err.message;uncertain=!!db.receipts.has(op);draw(false)}
 }
 if(['grid','list'].includes(k)){layout=k;draw(false)}
 if(['pos','edit','add','revise'].includes(k))editor(id,k)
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




