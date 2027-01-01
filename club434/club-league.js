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
