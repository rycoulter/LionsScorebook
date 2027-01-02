// Player presentation consumes the same rows and formatting as public analytics.
const playerProfile = (() => {
  const esc=value=>escapeHtml(String(value??""));
  const bannerKeys=["avg","obp","slg","ops","h","rbi"];
  const battingKeys="gp pa ab h runs singles doubles triples hr rbi bb k hbp sb tb avg obp slg ops".split(" ");
  const pitchingKeys="gp wins losses outs era whip k bb".split(" ");
  const labels={gp:"Games",pa:"Plate appearances",ab:"At-bats",h:"Hits",runs:"Runs",singles:"Singles",
    doubles:"Doubles",triples:"Triples",hr:"Home runs",rbi:"RBI",bb:"Walks",k:"Strikeouts",
    hbp:"Hit by pitch",sb:"Stolen bases",tb:"Total bases",avg:"Batting average",obp:"On-base percentage",
    slg:"Slugging",ops:"OPS"};
  const fmt=(row,key)=>row.pit?publicPitching.formatted(row,key):publicBatting.formatted(row,key);
  const label=(pitch,key)=>(pitch?publicPitching:publicBatting).columns[key][0];
  const metrics=(row,keys)=>keys.map(key=>`<div><strong>${fmt(row,key)}</strong><span>${row.pit&&key==="gp"?"APP":label(row.pit,key)}</span></div>`).join("");
  const armLabels={gp:"Appearances",gs:"Starts",wins:"Wins",losses:"Losses",cg:"Complete games",
    sho:"Shutouts",sv:"Saves",outs:"Innings pitched",batters:"Batters faced",h:"Hits allowed",
    runs:"Runs allowed",earnedRuns:"Earned runs",hr:"Home runs allowed",bb:"Walks",k:"Strikeouts",
    hbp:"Hit batters",opp:"Opponent average",era:"ERA",whip:"WHIP"};
  function performance(row){
    if(!row.gp)return '<p>No recorded performance in this selection.</p>';
    const keys=row.pit?Object.keys(armLabels):battingKeys;
    const names=row.pit?armLabels:labels;
    return `<div class="rp-quick">${metrics(row,row.pit?["gp","outs","h","earnedRuns","k","bb"]:["gp","ab","h","runs","rbi","k"])}</div>
      <dl class="rp-lines">${keys.map(key=>`<div><dt>${names[key]}</dt><dd>${fmt(row,key)}</dd></div>`).join("")}</dl>`;
  }
  function matchup(game){
    const brand=window.MatchupImages.displayBrand(game.opponent,"opponent");
    return `<b>${esc(formatArchiveDate(game.date))}</b><small>${brand.logo?window.MatchupImages.logoMarkup(brand):""}${esc(statsGameLogOpponent(game))}</small>`;
  }
  function recent(rows){
    return rows.slice(0,5).map(({game,batting,pitching})=>{
      const bat=[],arm=[];
      if(batting.gp){
        const ab=fmt(batting,"ab"),hits=fmt(batting,"h");
        if(ab!=="—" || hits!=="—")bat.push(hits+" for "+ab);
        for(const [key,name] of Object.entries({doubles:"2B",triples:"3B",hr:"HR",rbi:"RBI",runs:"R",bb:"BB",hbp:"HBP",sb:"SB",sac:"SAC",cs:"CS"})){
          const n=fmt(batting,key);
          if(Number(n)>0)bat.push(n+" "+name);
        }
      }
      if(pitching.gp)for(const [key,name] of Object.entries({outs:"IP",h:"H",earnedRuns:"ER",k:"K"}))
        arm.push(fmt(pitching,key)+" "+name);
      const line=(name,items)=>`<span class="rp-result-line"><b>${name}</b> ${items.join(" · ")||"—"}</span>`;
      return `<button data-box="${esc(game.id)}"><span class="rp-game-head"><span>${matchup(game)}</span>
        <strong>${esc(statsGameLogResult(game).label)}</strong></span>
        ${batting.gp > 0 ? line("Batting",bat):""}${pitching.gp?line("Pitching",arm):""}</button>`;
    }).join("") || "<p>No recorded performances in this selection.</p>";
  }
  function table(rows,pitch,career,quick=false){
    const keys=pitch ? (quick?["outs","era","k"]:pitchingKeys.filter(k=>career || k!=="gp")) :
      (quick?["ab","h","rbi"]:career?"gp avg obp slg ops h doubles triples hr rbi sb".split(" "):"ab runs h doubles triples hr rbi bb k".split(" "));
    if(!rows.length)return "<p>No recorded lines in this selection.</p>";
    const body=rows.map(({game,season,batting,pitching})=>{
      const first=career?(season?`<button data-year="${esc(season)}">${esc(season)}</button>`:"Loaded totals"):
        `<button data-box="${esc(game.id)}">${matchup(game)}</button>`;
      return `<tr><th scope="row">${first}</th>${keys.map(k=>`<td>${fmt(pitch?pitching:batting,k)}</td>`).join("")}
        ${career?"":`<td><button data-box="${esc(game.id)}">Box score ↗</button></td>`}</tr>`;
    }).join("");
    return `<div class="rp-scroll" tabindex="0" role="region" aria-label="${career?"Career history":"Game log"}"><table>
      <thead><tr><th>${career?"Season":"Game"}</th>${keys.map(k=>`<th>${label(pitch,k)}</th>`).join("")}
      ${career?"":"<th>Details</th>"}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // The public client sends no staff session or private roster data.
  let stopProfile=()=>{};
  function historyPanel(view,player,scope){
    if(view?.player!==player.id || view.year!==2027 || !["publicApproved","current","verified","active","listed","published"].every(k=>view[k]===true) ||
       view.withdrawn!==false || view.held!==false || view.availability!=="ready" || !Array.isArray(view.nabaPast))return "";
    const groups=[],seen=new Set();
    const cols={Batting:"G PA AB R H 2B 3B HR RBI HBP BB SO SacB SacF SB CS AVG OBP SLG OPS",
      Pitching:"G GS CG SHO W L SV SVO INN BF H R ER HR HBP BB IBB SO BK PC WHIP OBA ERA"};
    for(const row of view.nabaPast){
      if(!row || !Number.isInteger(row.year)||row.year<2019||row.year>2025||!Object.hasOwn(cols,row.kind)||
         !["regular","playoffs"].includes(row.phase)||!row.values||typeof row.values!=="object")return "";
      const id=[row.kind,row.phase,row.year].join("/");
      if(seen.has(id)||Object.entries(row.values).some(([k,v])=>!cols[row.kind].split(" ").includes(k)||typeof v!=="string"||!/^\d{0,4}(?:\.\d{1,3})?$/.test(v)||!v))return "";
      seen.add(id);
    }
    for(const phase of ["regular","playoffs"]){
      if(scope!=="all"&&scope!==(phase==="regular"?"regular":"postseason"))continue;
      for(const kind of Object.keys(cols)){
        const rows=view.nabaPast.filter(r=>r.phase===phase&&r.kind===kind).sort((a,b)=>b.year-a.year);
        if(!rows.length)continue;
        const title=kind+" · "+(phase==="regular"?"Regular season":"Playoffs");
        const keys=cols[kind].split(" ").filter(k=>rows.some(r=>Object.hasOwn(r.values,k)));
        groups.push('<h3>'+title+'</h3><div class="rp-scroll" tabindex="0" role="region" aria-label="NABA '+title+'"><table><thead><tr><th>Year</th>'+
          keys.map(k=>'<th>'+(k==="INN"?"IP":k)+'</th>').join("")+'</tr></thead><tbody>'+
          rows.map(r=>'<tr><th scope="row">'+r.year+'</th>'+keys.map(k=>'<td>'+esc(r.values[k]??"—")+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>');
      }
    }
    return groups.length?'<div class="rp-past"><p>Pittsburgh NABA · Before 2026</p>'+groups.join("")+
      '<p>Available seasons only. '+(view.nabaPast.some(r=>r.year===2019)&&scope!=="postseason"?"2019 batting is partial. ":"")+'A dash means the league did not report that stat.</p></div>':"";
  }

  function connectProfile(host,player,season,scope){
    stopProfile();
    const api=typeof lionsBase==="string"?lionsBase:"";
    if(window.LionsCareerAccess?.profiles!==true||location.origin!=="https://www.oakmontlions.com"||
      api!=="https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/"||
      season!=="2027"||!seasonalReaders.managed(season)||player.active!==true)return;
    const anchor=host.querySelector(".rp-content"), hero=host.querySelector(".rp-player");
    let stale=false, serial=0, last="", timer, request, expiry;
    const current=()=>window.LionsCareerAccess?.profiles===true&&!stale&&anchor.isConnected&&host.contains(anchor)&&hero.dataset.id===String(player.id)&&
      !document.hidden&&currentView==="roster"&&!isAdminMode()&&seasonalReaders.players(season).some(p=>p.id===player.id&&p.active===true);
    const panel=host.querySelector(".rp-career"),base=panel.querySelector(".rp-data");
    let past="";
    function setPast(value){
      if(value===past)return;
      panel.querySelector(".rp-past")?.remove();
      if(value)panel.insertAdjacentHTML("beforeend",value);
      base.hidden=!!value&&!base.querySelector("table");
      past=value;
    }
    function hide(){
      setPast("");
      clearTimeout(timer);clearTimeout(expiry);request?.abort();serial++;
      if(host.contains(anchor)){
        const section=host.querySelector(".ms");
        const restore=section?.contains(document.activeElement);
        if(section?.querySelector("dialog[open]"))hero.querySelector("h1")?.focus({preventScroll:true});section?.remove();
        if(restore&&hero.isConnected)hero.querySelector("h1")?.focus({preventScroll:true});
      }
      last="";
    }
    async function refresh(){
      clearTimeout(timer);
      if(!current()||!navigator.onLine){hide();return}
      request?.abort();
      const controller=request=new AbortController(),n=++serial;
      const timeout=setTimeout(()=>controller.abort(),5000);
      try{
        const response=await fetch(lionsCareerRpc.url,{
          method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal,
          headers:{apikey:lionsCareerRpc.key,"Content-Type":"application/json"},
          body:JSON.stringify({y:2027,player_key:player.id})
        });
        if(!response.ok)throw Error();
        const view=await response.json();
        if(serial!==n||!current())return;
        const cleared=view?.held===false&&["ready","pending","unavailable","unknown"].includes(view.availability);
        setPast(historyPanel(view,player,scope));
        const markup=cleared&&Object.keys(view.medals||{}).length?careerSection(player,season,view):"";
        if(markup!==last){
          const section=host.querySelector(".ms"),opened=section?.querySelector("#cm-toggle")?.getAttribute("aria-expanded");
          const caseOpen=section?.querySelector(".career-case")?.open;
          const focused=section?.contains(document.activeElement)?document.activeElement.id:"";
          if(section?.querySelector("dialog[open]"))hero.querySelector("h1")?.focus({preventScroll:true});section?.remove();
          if(markup){
            (host.querySelector(".rp-coverage") || anchor).insertAdjacentHTML("afterend",markup);
            bindCareer(s=>host.querySelector(s));
            const toggle=host.querySelector("#cm-toggle");
            if(caseOpen&&host.querySelector(".career-case"))host.querySelector(".career-case").open=true;
            if(opened && toggle.getAttribute("aria-expanded")!==opened)toggle.click();
          }
          if(focused)(host.querySelector(".ms #"+focused)||host.querySelector("#cm-toggle")||hero.querySelector("h1"))?.focus({preventScroll:true});
          last=markup;
        }
        clearTimeout(expiry);
        expiry=setTimeout(hide,31000);
      }catch{if(n===serial)hide()}
      finally{
        clearTimeout(timeout);
        if(controller===request&&current()&&navigator.onLine)timer=setTimeout(refresh,20000);
      }
    }
    function check(){hide();if(current())refresh()}
    // The roster can replace the whole profile before this reader sees offline.
    const root=host.closest("#publicRoster");
    let lastFocus=null;
    const remember=e=>{
      const old=e.target;
      lastFocus=null;
      if(!host.contains(old))return;
      const inside=!!old.closest(".ms");
      const controls="button,select,input,a[href],summary";
      const index=[...host.querySelectorAll(controls)].filter(t=>!t.closest(".ms")).indexOf(old);
      if(inside||index>=0)lastFocus={inside,index,controls,tag:old.tagName,href:location.href};
    };
    document.addEventListener("focusin",remember,true);
    function resumeFocus(){
      document.removeEventListener("focusin",remember,true);
      if(!root||!lastFocus||host.isConnected||!root.isConnected)return;
      const {inside,index,controls,tag,href}=lastFocus;
      const wait=new MutationObserver(restore);
      const timer=setTimeout(finish,5000);
      function finish(){wait.disconnect();clearTimeout(timer)}
      function restore(){
        if(location.href!==href||currentView!=="roster"||document.activeElement!==document.body)return finish();
        const header=root.querySelector(".rp-player");
        if(header){
          finish();
          if(header.dataset.id!==String(player.id))return;
          const next=inside?header.querySelector("h1"):[...root.querySelectorAll(controls)].filter(t=>!t.closest(".ms"))[index];
          if(next&&(inside||next.tagName===tag))next.focus({preventScroll:true});
        }else if(root.querySelector('[role="status"]')){
          finish();
          if(inside){
            const message=root.querySelector('[role="status"]');
            message.tabIndex=-1;
            message.focus({preventScroll:true});
          }
        }
      }
      wait.observe(root,{childList:true,subtree:true});
      restore();
    }

    const events=[[window,"offline"],[window,"online"],[window,"pagehide"],[window,"oakmont-roster-commit"],[document,"visibilitychange"]];
    const sync=e=>e.type==="offline"||e.type==="pagehide"||e.type==="oakmont-roster-commit"?hide():check();
    events.forEach(([t,k])=>t.addEventListener(k,sync));
    const observer=new MutationObserver(()=>{if(!anchor.isConnected||!host.contains(anchor))dispose()});
    observer.observe(document.body,{childList:true,subtree:true});
    function dispose(){
      stale=true;observer.disconnect();hide();resumeFocus();
      events.forEach(([t,k])=>t.removeEventListener(k,sync));
      if(stopProfile===dispose)stopProfile=()=>{};
    }
    stopProfile=dispose;
    refresh();
  }

  function careerSection(player,season,publicProgress){
    if(!seasonalReaders.managed(season)||!player.active)return "";
    const view=publicProgress;
    if(!view || view.player!==player.id || String(view.year)!==season ||
       view.publicApproved!==true || view.current!==true || view.verified!==true ||
       view.active!==true || view.listed!==true || view.published!==true || view.withdrawn!==false)return "";
    const valid=row=>row && row.player===player.id && row.revision===view.revision &&
      row.publicApproved===true && row.verified===true && row.held===false;
    if(!Number.isSafeInteger(view.revision)||view.revision<1||!Array.isArray(view.targets)||!Array.isArray(view.history))return "";
    if(view.held!=null && view.held!==false)return "";
    // D10 supplies ranked, qualifying public results. Validate display fields only.
    const text=s=>typeof s==="string" && !!s.trim() && !/^(null|undefined|unknown|NaN)$/i.test(s.trim());
    const decimal=n=>typeof n==="number" || (typeof n==="string" && /^\d+(?:\.\d+)?$/.test(n));
    const completeTarget=row=>{
      if(!valid(row)||![row.label,row.goalLabel,row.summary,row.remaining].every(text))return false;
      if(!decimal(row.pct)||!decimal(row.n)||Number(row.pct)<75||Number(row.pct)>=100||
         !Number.isFinite(Number(row.n))||Number(row.n)<=0)return false;
      const innings=row.label==="Innings pitched";
      if(innings?!/^\d+(?:\.[012])?$/.test(row.n):!Number.isSafeInteger(Number(row.n)))return false;
      if(!(innings?/^[1-9]\d* IP$/:/^[1-9]\d*$/).test(row.goalLabel))return false;
      return Number(row.n)<Number.parseInt(row.goalLabel,10);
    };
    // Collapse exact repeats, and withhold conflicting copies of the same milestone.
    const unique=(rows,key,fields)=>{
      const found=new Map();
      for(const row of rows){
        const id=key(row).trim().toLowerCase(), prior=found.get(id);
        if(!found.has(id))found.set(id,row);
        else if(prior && fields.some(field=>prior[field]!==row[field]))found.set(id,null);
      }
      return [...found.values()].filter(Boolean);
    };
    // A public status is independent of the number of displayable rows.
    const notices=new Map([
      ["Career totals are being updated.","pending"],
      ["Career totals are being updated. Check back after the latest result is confirmed.","pending"],
      ["Updated results are awaiting verification. Only previously confirmed milestones appear here.","pending"],
      ["Verified career records are unavailable for this profile.","unavailable"],
      ["No verified career totals yet. Progress appears after regular-season results are confirmed.","unknown"]
    ]);
    // Copy may restrict a result, but cannot reopen an unavailable or invalid view.
    const availability=Object.hasOwn(view,"availability")?view.availability:"ready";
    if(!["ready","pending","unavailable","unknown"].includes(availability))return "";
    const restricted=availability==="unavailable" || availability==="unknown";
    const status=restricted?availability:(notices.get(view.notice)??availability);
    if(status==="ready" && view.notice && !["Updated after a scoring correction.",
      "Some career totals are incomplete. Only verified categories are shown.",
      "No current targets within reach. Progress appears at 75% of the next career mark."].includes(view.notice))return "";
    const targets=status==="ready"?unique(view.targets.filter(completeTarget),x=>x.label,
      ["n","pct","goalLabel","remaining","summary"]).slice(0,2):[];
    const history=["unavailable","unknown"].includes(status)?[]:unique(view.history.filter(row=>valid(row)&&
      [row.goal,row.date,row.opponent].every(text)),x=>x.goal,["date","opponent"]);
    const pending=status==="pending", unavailable=status==="unavailable", unknown=status==="unknown";
    if(!targets.length&&!history.length&&status==="ready"&&
       (view.targets.length||view.history.length))return "";
    const earned=Object.keys(view.medals||{}).length;
    const summary=unknown?"No verified totals yet":pending?"Career totals are being updated":unavailable?"Career records unavailable":
      targets.length?targets.map(x=>esc(x.summary)).join(" · "):
      history.length?"History available · "+history.length+" verified":earned?earned+" career "+(earned===1?"achievement":"achievements"):"No current targets";
    const notice=unknown?"No verified career totals yet. Progress appears after regular-season results are confirmed.":
      pending?"Career totals are being updated. Check back after the latest result is confirmed.":
      unavailable?"Verified career records are unavailable for this profile.":
      !targets.length&&!history.length&&earned?"Verified regular-season milestones through 2026.":
      !targets.length&&!history.length?"No current targets within reach. Progress appears at 75% of the next career mark.":
      view.notice==="Updated after a scoring correction."?view.notice:
      view.notice==="Some career totals are incomplete. Only verified categories are shown."?view.notice:"";
    const cards=targets.map(x=>{
      const pct=Number(x.pct);
      return `<div class="track"><div class="split"><div class="tall">${esc(x.label)}</div>
        <strong>${esc(x.n)} <span>/ ${esc(x.goalLabel)}</span></strong></div>
        <div class="rail" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="split under"><span>${esc(x.remaining)}</span><span class="muted">${pct}%</span></div></div>`;
    }).join("");
    return `<section class="ms" aria-labelledby="cm-caption">
      <h2><button type="button" id="cm-toggle" aria-expanded="${!!cards||!!earned}" aria-controls="cm-panel" aria-labelledby="cm-caption" aria-describedby="cm-sub">
      <span><span id="cm-caption">Career Milestones</span><span id="cm-sub" data-summary="${summary}">${cards?"Regular season · Partial records since 2019":summary}</span></span>
      <span class="chev" aria-hidden="true"></span></button></h2>
      <div id="cm-panel" ${cards||earned?"":"hidden"}>
      ${notice?'<div class="msg">'+esc(notice)+'</div>':""}
      ${cards?'<div class="tracks">'+cards+'</div>':""}
      ${window.LionsTrophy?.markup(view)||""}
      <div class="msfoot"><div class="note">Records begin in 2019 (partial). Pitching starts in 2020. Season filters don’t affect career totals.</div>
      ${history.length?'<button type="button" id="cm-expand" aria-expanded="false" aria-controls="cm-more">History ('+history.length+') +</button>':""}</div>
      <div id="cm-more" class="history" hidden><h3>Verified milestones</h3>
      ${history.map(x=>`<div class="record"><div><b>${esc(x.goal)}</b><small>${esc(x.opponent)}</small></div><time>${esc(x.date)}</time></div>`).join("")}</div></div></section>`;
  }
  function bindCareer(find){
    const toggle=find("#cm-toggle"), sub=find("#cm-sub"), more=find("#cm-expand");
    if(!toggle)return;
    window.LionsTrophy?.bind(find("#cm-panel"));
    function bind(button,panel,update){
      button.addEventListener("click",()=>{
        panel.hidden=!panel.hidden;
        button.setAttribute("aria-expanded",String(!panel.hidden));
        update(!panel.hidden);
      });
    }
    bind(toggle,find("#cm-panel"),open=>{sub.textContent=open?"Regular season · Partial records since 2019":sub.dataset.summary});
    if(more){
      const label=more.textContent;
      bind(more,find("#cm-more"),open=>{more.textContent=open?"Hide history −":label});
    }
  }
  function mount(host,player,season,mode,scope,{select,option,yearSelect,digits,group,back,open,publicProgress=null}){
    const {selected,history,games,career}=rosterData.profile(player,season,scope);
    const {batting,pitching}=selected;
    const hasBat=batting.gp>0;
    const arms=pitching.gp>0;
    const peers=rosterData.members(season).players;
    if(!peers.some(p=>p.id===player.id))peers.push(player);
    peers.sort((a,b)=>rosterData.compare(a,b,"number"));
    const [first,last]=rosterDisplayNameParts(player.name);
    const scopes={all:"All games",regular:"Regular season",postseason:"Postseason"};
    const attrs=rosterData.attributes(player);
    const num=rosterData.number(player);
    const historical=season!==String(publicSeasonYear());
    const banner=(name,values)=>`<div class="rp-banner"><div>${esc(season)} ${name}<small>${scopes[scope]}</small></div>${values}</div>`;
    const headline=(hasBat?banner("Batting",metrics(batting,bannerKeys)):"")+
      (arms?banner("Pitching",metrics(pitching,["gp","outs","era","whip","k","bb"])):"");
    const logPanel=(type,title)=>`<section class="rp-paper rp-${type}"><div class="rp-heading"><h2>${title}</h2>
      <button data-expand="${type}">${type==="log"?"View full log":"Expand"} ↗</button></div>
      <div class="rp-table-tools"></div><div class="rp-data"></div></section>`;
    host.innerHTML=`<div class="rp-nav"><button data-back>← Back to Roster</button>
      ${select("player","Player",peers.map(p=>option(p.id,[rosterData.number(p),p.name].filter(Boolean).join(" — "),player.id)).join(""))}
      ${yearSelect(season)}
      ${select("scope","Scope",Object.entries(scopes).map(([id,name])=>option(id,name,scope)).join(""))}</div>
      <header class="rp-hero rp-player" data-id="${esc(player.id)}" data-mode="${mode}">
        ${digits(player)}<div><h1 tabindex="-1">${num?`<span class="rp-sr">#${esc(num)} </span>`:""}${last?`<span>${esc(first)} </span>`:""}${esc(last||first)}</h1>
        ${attrs?`<small>${esc(attrs)}</small>`:""}${historical?'<small>Current roster details</small>':""}</div></header>
      ${headline || banner("Season",'<p role="status">No recorded performance in this selection.</p>')}
      <div class="rp-content">
        <section class="rp-paper rp-season"><div class="rp-heading"><h2>Season Performance</h2>
        ${hasBat||arms?'<button data-all aria-expanded="false">View all stats</button>':""}</div>
        ${hasBat&&arms?group("performance",{batting:"Batting",pitching:"Pitching"},"batting"):""}
        <div class="rp-detail" aria-live="polite">${performance(hasBat?batting:pitching)}</div></section>
        <section class="rp-paper rp-spray"></section>
        <section class="rp-paper"><h2>Recent Performances</h2><div class="rp-recent">${recent(games)}</div></section>
        ${logPanel("log","Game Log")}${logPanel("career","Career History")}
      </div><p class="rp-coverage">History covers loaded games in the selected scope. A dash indicates an unavailable value.</p>
      ${careerSection(player,season,publicProgress)}
      <dialog class="rp-modal" aria-labelledby="rp-modal-title"><div class="rp-heading"><h2 id="rp-modal-title"></h2><button data-close>Close</button></div><div class="rp-dialog-data"></div></dialog>`;
    if(Array.isArray(window.launchRoster)&&season==='2026'&&state.games.some(g=>g.publicDetailsHeld)){
      const hero=host.querySelector('.rp-hero')
      while(hero.nextElementSibling)hero.nextElementSibling.remove()
      hero.insertAdjacentHTML('afterend',banner('Season','<p role="status">2026 player stats are awaiting verification.</p>')+
        '<div class="rp-content">'+['Season Performance','Spray Chart','Recent Performances','Game Log','Career History'].map(title=>
        '<section class="rp-paper"><h2>'+title+'</h2><p>'+(title==='Career History'?'Career records are awaiting verification.':'Unavailable pending verification.')+'</p></section>').join('')+'</div>')
      host.onchange=e=>{
        const key=e.target.dataset.rp,value=e.target.value
        if(key)open(key==='player'?value:player.id,key==='season'?value:season,mode,key==='scope'?value:scope)
      }
      host.onclick=e=>{if(e.target.closest('[data-back]'))back()}
      return ()=>{}
    }
    const find=s=>host.querySelector(s);
    bindCareer(find);
    if(publicProgress===null)connectProfile(host,player,season,scope);
    publicSpray.mount(find(".rp-spray"),{id:player.id,season,scope});
    const modal=find(".rp-modal");
    const tables={};
    for(const type of ["log","career"]){
      const years=type==="career";
      const lines=years?history:games;
      const panel=find(".rp-"+type);
      const disciplines=["batting","pitching"].filter(key=>lines.some(row=>row[key].gp));
      let key=disciplines.includes(mode==="pitching"?"pitching":"batting")?
        (mode==="pitching"?"pitching":"batting"):disciplines[0]||"batting";
      let quick=true;
      function renderTable(full=false){
        const rows=lines.filter(r=>r[key].gp);
        if(years && rows.length && career)rows.push(career);
        return table(full||years?rows:rows.slice(0,5),key==="pitching",years,!full&&!years&&quick&&matchMedia("(max-width:700px)").matches);
      }
      const controls=panel.querySelector(".rp-table-tools");
      function refresh(){
        controls.innerHTML=(disciplines.length>1?group("discipline",{batting:"Batting",pitching:"Pitching"},key):"")+
          (!years&&lines.length?group("columns",{quick:"Quick",full:"Full"},quick?"quick":"full"):"");
        panel.querySelector(".rp-data").innerHTML=renderTable();
        panel.querySelector("[data-expand]").hidden=!lines.length;
      }
      controls.onclick=e=>{
        const b=e.target.closest("[data-set]");
        if(!b)return;
        if(b.dataset.set==="discipline")key=b.value;
        else quick=b.value==="quick";
        refresh();
        controls.querySelector('[value="'+b.value+'"]').focus({preventScroll:true});
      };
      refresh();
      tables[type]={renderTable,refresh};
    }
    host.onchange=e=>{
      const key=e.target.dataset.rp;
      if(!key)return;
      const value=e.target.value;
      open(key==="player"?value:player.id,key==="season"?value:season,mode,key==="scope"?value:scope);
    };
    host.onclick=e=>{
      const button=e.target.closest("button");
      if(!button || button.closest(".sf")) return;
      const {box,year,expand}=button.dataset;
      if(box || year || button.hasAttribute("data-close")) modal.close();
      if(box)openBoxScore(box);
      if(year)open(player.id,year,mode,scope);
      if(button.hasAttribute("data-back"))back();
      if(button.dataset.set==="performance"){
        for(const choice of host.querySelectorAll('[data-set="performance"]'))
          choice.setAttribute("aria-pressed",choice===button);
        find(".rp-detail").innerHTML=performance(button.value==="pitching"?pitching:batting);
      }
      if(button.hasAttribute("data-all")){
        const show=find(".rp-season").classList.toggle("rp-show");
        button.setAttribute("aria-expanded",show);
        button.textContent=show?"Show less":"View all stats";
      }
      if(expand){
        find("#rp-modal-title").textContent=expand==="log"?"Game log":"Career history";
        find(".rp-dialog-data").innerHTML=tables[expand].renderTable(true);
        modal.showModal();
      }
    };
    return tables.log.refresh;
  }
  return {mount};
})();
