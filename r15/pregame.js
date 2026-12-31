function priorInnings(g){
 if(g.manualRecord||g.confirmedLineFrames!==7||g.confirmedUnplayed||!g.boxScoreLineEdits)return null
 const lines={}
 for(const k of ['lions','opponent']){
  const vals=Array.from({length:7},(_,j)=>g.boxScoreLineEdits[k]?.runsByInning?.[j+1])
  if(!vals.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99)||vals.reduce((a,b)=>a+b,0)!==g.score[k])return null
  lines[k]=vals
 }
 return lines
}

// Public Schedule subview. No staff queries, persistence or publication.
const pregame = (() => {
  const e = value => escapeHtml(String(value ?? ""));
  // Preserve missingness lost in normalizeGame without adding fields to game records.
  const unknownScores=new WeakSet();
  function noteScoreSource(raw,normalized){
    if(!gameIsFinal(normalized))return;
    const s=raw.score,away=normalized.lionsSide==="away";
    if(unknownScores.has(raw)||[s?.lions??s?.[away?"away":"home"],s?.opponent??s?.[away?"home":"away"]]
      .some(v=>v==null||String(v).trim()===""))unknownScores.add(normalized);
  }
  const visible = g => g?.id && !g.private && !g.isPrivate && g.visibility !== "private" && g.published !== false;
  const eligible = g => visible(g) && ["scheduled","rescheduled"].includes(g.status) && scheduleState(g)==="upcoming";
  const phase = g => gameIsPostseason(g) ? "postseason" : "regular";
  const year = g => g.date.slice(0,4);
  const allowed = g => eligible(g) && state.games.filter(x=>x.id===g.id).length===1;
  let expiryTimer;
  let category="Overview",current="",tab="Overview";

  function open(g,button) {
    if(isAdminMode())return false;
    if(!visible(g))return true;
    if(!allowed(g))return false;
    const origin=currentView;
    if(origin==="games") saveScheduleRoute();
    const list=origin==="games" ? scheduleList : {};
    const back={id:g.id,origin,y:scrollY,index:[...button.closest("[data-lions-v8]").querySelectorAll("[data-gd-details]")].indexOf(button),
      list:{...list},choice:phoneChoices.get(list.scope),date:selectedScheduleDate};
    // Pages' 404 redirect drops history.state on a cross-document Back.
    // Keep just public browsing coordinates on the originating entry until return.
    const source=new URL(location.href);
    const choice=back.choice||list;
    source.searchParams.set("pgFrom",JSON.stringify([g.id,back.index,Math.round(scrollY),choice.status,choice.month,choice.view,choice.layout,back.date]));
    history.replaceState(history.state,"",source);
    const url=new URL(deploymentBasePath()+VIEW_ROUTES.games,location.origin);
    url.searchParams.set("season",year(g));
    url.searchParams.set("competition",phase(g));
    url.searchParams.set("pregame",g.id);
    history.pushState({view:"games",pgOrigin:origin},"",url);
    restoreScheduleRoute("games");
    current="";
    switchView("games",{updateRoute:false});
    scrollTo(0,0);
    document.querySelector(".pg h1")?.focus({preventScroll:true});
    return true;
  }
  function restore(view){
    if(view!=="games")return;
    const saved=coordinates();
    if(!saved)return;
    const [, , ,status,month,layoutView,layout,date]=saved;
    const scope=scheduleSeasonFilter+gameFilter;
    const filters={status:["upcoming","completed"].includes(status)?status:"all",month:/^\d{4}-\d{2}$/.test(month)?month:""};
    if(layoutView)phoneChoices.set(scope,{...filters,view:layoutView==="full"?"full":"center",layout:layout==="calendar"?"calendar":"list"});
    else Object.assign(scheduleList,{scope,...filters});
    selectedScheduleDate=/^\d{4}-\d{2}-\d{2}$/.test(date)?date:"";
  }
  function coordinates(){
    try{
      const a=JSON.parse(new URLSearchParams(location.search).get("pgFrom"));
      if(Array.isArray(a)&&typeof a[0]==="string"&&Number.isInteger(a[1])&&Number.isInteger(a[2]))return a;
    }catch{}
    return null;
  }
  function refocus(root,view){
    if(routeViewFromLocation()!==view)return;
    const saved=coordinates();
    if(!saved)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(routeViewFromLocation()!==view||!coordinates())return;
      const buttons=[...root.querySelectorAll("[data-gd-details]")];
      const [id,index,y]=saved;
      const b=buttons[index]?.dataset.gdDetails===id?buttons[index]:buttons.find(x=>x.dataset.gdDetails===id);
      if(!b)return;
      const url=new URL(location.href);
      url.searchParams.delete("pgFrom");
      history.replaceState(history.state,"",url);
      b.focus({preventScroll:true});
      scrollTo(0,y);
    }));
  }
  function leave(){
    const url=new URL(location.href);
    url.searchParams.delete("pregame");
    history.pushState({view:"games"},"",url);
  }
  window.addEventListener("popstate",()=>{
    if(routeViewFromLocation()==="home"&&coordinates())refocus(document.getElementById("gameDayHome"),"home");
  });
  const record = list => {
    const {wins,losses,ties}=seasonRecord(list);
    return [wins,losses,...(ties?[ties]:[])].join("–");
  };
  function localTeam(list){
    if(!list.length)return null;
    const {wins,ties}=seasonRecord(list);
    const avg=k=>(list.reduce((s,x)=>s+Number(x.score[k]),0)/list.length).toFixed(2);
    return {record:record(list),n:list.length,through:list[0].date,last:record(list.slice(0,10)),
      raw:[(wins+(ties||0)/2)/list.length,...["lions","opponent"].map(k=>list.reduce((s,x)=>s+Number(x.score[k]),0)/list.length)],
      values:[((wins+(ties||0)/2)/list.length).toFixed(3).replace(/^0\./,"."),avg("lions"),avg("opponent")]};
  }
  // No player publication. Only prevalidated team summaries can be staged locally.
  function supplemental(game){ return {team:null}; }
  function model(g,games,fixture){
    const today=fixture?"2027-06-11":todayValue();
    const oak=MatchupImages.teamBrand("Oakmont Lions","lions",year(g));
    const rival=MatchupImages.teamBrand(g.opponent,"opponent",year(g));
    if(!fixture)return overview(g,games,oak,rival,today);
    const prior=games.filter(x=>x.date<g.date && x.date<=today && !x.private && !x.isPrivate &&
      x.visibility!=="private" && x.published!==false && !x.canceledAt && !x.cancelledAt);
    const ids=new Set(),duplicates=new Set();
    for(const x of prior){if(ids.has(x.id))duplicates.add(x.id);ids.add(x.id)}
    const confirmed=x=>x.id&&!duplicates.has(x.id)&&!unknownScores.has(x)&&hasFinalScore(x);
    const finals=prior.filter(confirmed).sort(scheduleStartOrder).reverse();
    const complete=prior.every(x=>confirmed(x)||["postponed","canceled"].includes(scheduleState(x)));
    const local=complete?localTeam(finals):null;
    const meetings=finals.filter(x=>rival.id && MatchupImages.teamBrand(x.opponent).id===rival.id);
    const story=!fixture && globalThis.ContentPublishing?.news?.find(x=>x.gameId===g.id && x.id && x.title && x.visibility!=="private" &&
      x.category==="Game Preview" && !x.private && !x.draft && x.published!==false && (!x.status||x.status==="published"));
    const extra=fixture||supplemental(g);
    const saved=fixture?.snapshot||globalThis.pregameSummaries?.[g.id],now=fixture?Date.parse("2027-06-11T17:00Z"):Date.now();
    const revision=JSON.stringify(finals.map(x=>[x.id,x.date,x.opponent,x.score.lions,x.score.opponent]));
    const ready=local && saved && saved.id===g.id && saved.rival===rival.id && saved.season===year(g) &&
      saved.phase==="regular" && phase(g)==="regular" && saved.date===g.date && saved.time===g.time &&
      Number.isFinite(saved.issued) && Number.isFinite(saved.pitch) && saved.issued<=now && now<saved.pitch && saved.localRevision===revision &&
      !games.some(x=>x.id!==g.id && x.date===g.date && visible(x) && !["postponed","canceled"].includes(scheduleState(x)) &&
       (gameStartMinutes(x)==null || gameStartMinutes(g)==null || scheduleStartOrder(x,g)<=0));
    function read(club,k){
      const x=ready && saved.clubs?.[club.id]?.[k],len=k==="Overview"?3:4;
      if(!x||!Array.isArray(x.raw)||!Array.isArray(x.values)||x.club!==club.id||x.season!==year(g)||x.phase!=="regular"||!x.complete||!(now<x.expires)||
        !Number.isInteger(x.n)||x.n<1||!/^\d{4}-\d{2}-\d{2}$/.test(x.through)||x.through.slice(0,4)!==year(g)||
        x.through>=g.date||x.through>today||x.values?.length!==len||x.raw?.length!==len||
        !x.raw.every(v=>Number.isFinite(v)&&v>=0)||!x.values.every(v=>typeof v==="string"&&/^\d*\.?\d+$/.test(v))||
        (k==="Overview"&&(!x.last||!x.record))||
        (club===oak && (x.n!==local.n||x.through!==local.through)))return null;
      return x
    }
    const pairs={};
    for(const k of ["Batting","Pitching"]){
      const a=read(oak,k),b=read(rival,k);
      if(a&&b)pairs[k]=[a,b]
    }
    const valid=(x,club)=>x && club.id && x.club===club.id && x.season===year(g) && x.phase===phase(g) &&
      x.complete===true && x.through>=year(g)+"-01-01" && x.through<g.date && x.through<=today &&
      (!finals.length || x.through>=finals[0].date);
    const other=read(rival,"Overview") || (local && valid(extra.team,rival)?extra.team:null);
    if(other)pairs.Overview=[local,other];
    // No opener flag in 399. Only an explicit schedule designation can opt in.
    const opener=g.seasonOpener===true && phase(g)==="regular" &&
      !games.some(x=>x.id!==g.id && visible(x) && year(x)===year(g) && phase(x)==="regular" &&
        !["postponed","canceled"].includes(scheduleState(x)) &&
        (x.seasonOpener===true || scheduleStartOrder(x,g)<=0 ||
          (x.date===g.date && gameStartMinutes(x)==null)));
    return {g,oak,rival,local,other,meetings,finals,story,opener,pairs};
  }
  const eyebrow=text=>`<div class="v8-eyebrow">${e(text)}</div>`;
  const line=(label,value)=>`<div class="pg-line"><span>${e(label)}</span><strong>${e(value)}</strong></div>`;
  const panel=(title,body,label="")=>`<section class="pg-panel">${label?eyebrow(label):""}<h2>${e(title)}</h2>${body}</section>`;
  const mark=brand=>{
    // Keep historical matchup identity and statistics. Use the same published mark as Clubhouse.
    if(brand.id==="biscuitvilletownsquare-bandidos"){
      return MatchupImages.logoMarkup(MatchupImages.displayBrand(brand.id,"opponent"),"right");
    }
    return brand.logo?MatchupImages.logoMarkup(brand):"";
  };
  function hero({g,oak,rival,local,other,opener},demoOnly=false){
    const side=g.neutralSite||g.site==="neutral"?"Neutral site":lionsSide(g)==="away"?"Away":"Home";
    const time=formatGameTimeDisplay(g.time);
    const address=demoOnly?"":gameLocationAddress(g);
    const field=demoOnly?g.location:scheduleVenue(g);
    const map=address && (g.venueId || fieldLocationByName(field)?.address===address) ? gameLocationMapUrl(g):"";
    const info=panel(field,(address?line("Location",address):"")+line("First pitch",time?time+" ET":"TBA")+
      line(side==="Neutral site"?"Site":"Home team",side==="Neutral site"?side:side==="Away"?rival.name:oak.name)+
      (Number.isInteger(g.scheduledInnings)&&g.scheduledInnings>0?line("Scheduled",g.scheduledInnings+" innings"):"")+
      (map?`<a target="_blank" rel="noopener" href="${e(map)}">Get directions ↗</a>`:"")+
      (demoOnly?"":renderScheduleWeatherInlineItem(g)),"Game information");
    return `<div class="pg-grid"><section class="gd-match" style="${matchupTints(oak,rival)}">
      <div aria-hidden="true" class="gd-cloud"></div><div aria-hidden="true" class="gd-cloud gd-rival"></div><div class="gd-shade"></div>
      <div class="gd-status">${opener?"Season opener":"Pregame"}</div><div class="gd-teams">
      <div class="gd-mark">${mark(oak)}</div><div class="gd-center">${side==="Away"?"@":"VS"}</div><div class="gd-mark">${mark(rival)}</div>
      <h2>${e(oak.shortName)}</h2><h2>${e(rival.shortName)}</h2><small>${e(local?.record)}</small><small>${e(other?.record)}</small></div>
      <div class="gd-meta"><h1 tabindex="-1">${e(formatGameDateDisplay(g.date))} · ${e(time||"TBA")}</h1><p>${e(side)} · ${e(field)}</p></div></section>${info}</div>`;
  }
  const groups={
    Overview:["Win percentage","Runs per game","Runs allowed per game","Last 10"],
    Batting:["Batting average","On-base percentage","Slugging","OPS"],
    Pitching:["ERA","WHIP","Strikeouts","Walks allowed"]
  };
  function tape({g,local,rival,oak,pairs}){
    if(!local)return "";
    const keys=Object.keys(groups).filter(k=>pairs[k]);
    if(!keys.includes(category))category=keys[0]||"Overview";
    const cutoff=date=>new Date(date+"T00:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
    const [a,b]=pairs[category]||[local];
    const sample=(id,x)=>`<span>${id} through <span>${cutoff(x.through)}</span> · <span>${x.n} ${x.n===1?"game":"games"}</span></span>`;
    const code=e(rival.abbreviation||rival.shortName);
    const note=`<small class="pg-samples"><span>${year(g)} ${e(gameTypeLabel(g))}</span>${sample("OAK",a)}${b?sample(code,b):""}</small>`;
    if(!b)return panel("Lions at a glance",line("Record",a.record)+groups.Overview.slice(0,3).map((l,i)=>line(l,a.values[i])).join("")+note,"Oakmont · "+year(g));
    // Reserve space for the integral and fractional parts without padding the text.
    const figure=value=>{
      const match=/^(\d*)(\.\d+)$/.exec(value);
      return match?`<b class="pg-decimal" style="--lead:${Math.max(0,2-match[1].length)}ch;--trail:${Math.max(0,4-match[2].length)}ch">${e(value)}</b>`:`<b>${e(value)}</b>`;
    };
    const metrics=groups[category].map((label,i)=>{
      const values=i===3&&category==="Overview"?[a.last,b.last]:[a.values[i],b.values[i]];
      const row=`<div class="pg-row">${figure(values[0])}<span>${label}</span>${figure(values[1])}</div>`;
      if(label==="Last 10")return `<div class="pg-stat">${row}</div>`;
      const raw=[a,b].map(x=>x.raw?.[i]??Number(x.values[i])),total=raw[0]+raw[1];
      return `<div class="pg-stat pg-metric">${row}<div class="pg-track" aria-hidden="true">${raw.map(n=>`<i style="--bar:${total?100*n/total:0}%"></i>`).join("")}</div></div>`
    }).join("");
    return `<section class="pg-panel pg-tape" style="--opp:${e(rival.atmosphere||"#72b4ed")}">
      <div class="pg-row"><h2>Tale of the tape</h2><b class="pg-key">${mark(oak)} OAK ${mark(rival)} ${code}</b></div>
      <div class="pg-categories" role="group" aria-label="Team statistics categories">${keys.map(k=>`<button type="button" data-metric="${k}" aria-pressed="${category===k}">${k}</button>`).join("")}</div>
      ${metrics}${note}</section>`;
  }


  // The public board uses only the selected competition and public Oakmont finals.
  function overview(g,games,oak,rival,today){
    const scoped=games.filter(x=>visible(x)&&year(x)===year(g)&&phase(x)===phase(g)&&
      !x.canceledAt&&!x.cancelledAt&&!gameIsPostponed(x)&&!["postponed","canceled","cancelled"].includes(x.status));
    const [hours,minutes]=new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format().split(":").map(Number);
    const sameDay=(a,b)=>a.date===b.date;
    const uncertain=(a,b)=>sameDay(a,b)&&(gameStartMinutes(a)==null||gameStartMinutes(b)==null||!scheduleStartOrder(a,b));
    const others=scoped.filter(x=>x.id!==g.id);
    const prior=others.filter(x=>x.date<=today&&x.date<=g.date&&(!sameDay(x,g)||scheduleStartOrder(x,g)<0||uncertain(x,g)));
    const verified=x=>!["active","live","in_progress","reopened","scheduled","rescheduled"].includes(x.status)&&!x.reopened&&!x.unconfirmed&&x.confirmed!==false&&!x.disputedAt&&!unknownScores.has(x)&&hasFinalScore(x)&&!x.disputed&&!x.scoreDisputed&&!x.dispute&&
      state.games.filter(y=>y.id===x.id).length===1&&(!sameDay(x,g)||!uncertain(x,g))&&
      !prior.some(y=>x!==y&&uncertain(x,y))&&(x.date!==today||
        (gameStartMinutes(x)!=null&&gameStartMinutes(x)<hours*60+minutes));
    const complete=prior.every(verified);
    const finals=prior.filter(verified).sort(scheduleStartOrder).reverse().map(x=>({
      ...x,score:{lions:Number(x.score.lions),opponent:Number(x.score.opponent)}
    }));
    const meetings=finals.filter(x=>rival.id&&brand(x).id===rival.id);
    const story=globalThis.ContentPublishing?.news?.find(x=>x?.id&&x.gameId===g.id&&x.category==="Game Preview"&&
      x.title?.trim()&&x.bodyHtml?.trim()&&!x.private&&!x.isPrivate&&!x.draft&&!x.withdrawn&&!x.withdrawnAt&&
      x.published!==false&&(!x.visibility||["public","published"].includes(x.visibility))&&(!x.status||x.status==="published"));
    const opener=g.seasonOpener===true&&phase(g)==="regular"&&!others.some(x=>x.seasonOpener===true||uncertain(x,g)||scheduleStartOrder(x,g)<=0);
    return {g,oak,rival,finals,meetings,story,opener,complete,local:complete&&finals.length?{record:record(finals)}:null};
  }
  const brand=x=>MatchupImages.teamBrand(x.opponent,"opponent",year(x));
  const outcome=x=>+x.score.lions===+x.score.opponent?"T":+x.score.lions>+x.score.opponent?"W":"L";
  const score=x=>x.score.lions+"–"+x.score.opponent;
  const day=(date,long=false)=>new Date(date+"T12:00Z").toLocaleDateString("en-US",{month:long?"long":"short",day:"numeric",timeZone:"UTC"});

  const card=(kind,html)=>`<section class="card ${kind}">${html}</section>`;
  const go=(text,t="Overview")=>`<button class="action" data-tab="${t}">${text} →</button>`;
  function form(list,solo){
    const window=list.slice(0,10).reverse(),last=window.at(-1),end=outcome(last);
    let n=1;
    while(n<window.length&&outcome(window.at(-1-n))===end)n++;
    const number=["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten"][n];
    const title=n===1?{W:"Win last time out",T:"Tie last time out",L:"Loss last time out"}[end]:
      number+" straight "+{W:"wins",L:"losses",T:"ties"}[end];
    const sum=k=>window.reduce((a,x)=>a+Number(x.score[k]),0);
    const buttons=window.map(x=>{
      const detail=day(x.date)+" vs. "+brand(x).shortName+" · "+{W:"Win",T:"Tie",L:"Loss"}[outcome(x)]+" "+score(x)+(x===last?" · Latest":"");
      return `<button class="${outcome(x)}" data-result="${e(detail)}" aria-label="${e(detail)}" aria-pressed="${x===last}">${outcome(x)}</button>`;
    }).join("");
    const figures=[[record(window),"Record"],[sum("lions"),"Runs scored"],[sum("opponent"),"Allowed"]];
    return card("form"+(solo?" standalone":""),`<div class="formgrid"><div><small>Lions form · Last ${window.length}</small><h2>${title}</h2>
      <div class="marks">${buttons}</div><div class="result" aria-live="polite">${day(last.date)} vs. ${e(brand(last).shortName)} · ${{W:"Win",T:"Tie",L:"Loss"}[end]} ${score(last)} · Latest</div></div>
      <div class="figures">${figures.map(([v,label])=>`<div><div class="num">${v}</div><small>${label}</small></div>`).join("")}</div></div>`);
  }
  function body({g,story:s,meetings,finals,complete,opener,oak,rival}){
    const tabs=["Overview",...(s?["Preview"]:[]),...(meetings.length?["History"]:[]),"Ballpark"];
    if(!tabs.includes(tab))tab="Overview";
    const field=scheduleVenue(g),address=gameLocationAddress(g),time=formatGameTimeDisplay(g.time);
    const map=address&&(g.venueId||fieldLocationByName(field)?.address===address)?gameLocationMapUrl(g):"";
    const guide=()=>card("park",`<svg viewBox="0 0 200 200" class=map aria-hidden=true><path d="M100 185 L4 87 Q100 -31 196 87Z" fill="#315967" stroke="#76959c"/><path d="M100 174 L37 111 Q100 38 163 111Z" fill="#bb9153"/><path d="M100 164 L55 119 L100 74 L145 119Z" stroke="#fff" fill="#1f454d"/><circle cx="100" cy="119" r="9" fill="#bb9153"/><path d="M100 164 L15 79 M100 164 L185 79" stroke="#fff"/></svg><small>Ballpark guide</small><h2>${e(field)}</h2><p>${e(address||"Address to be announced")}</p>
      ${map?`<a class="gold" href="${e(map)}" target="_blank" rel="noopener">Open directions ↗</a>`:""}
      ${address?'<button data-pg="copy">Copy address</button><p role="status"></p>':""}`);
    const layout=(a,b)=>`<div class="pg-grid">${a}${b}</div>`;
    const story=full=>card(full?"article":"story",`<small>Game preview${s.date&&/^\d{4}-\d\d-\d\d$/.test(s.date)?" / "+day(s.date,true)+(full?", "+year(s):""):""}</small><h2>${e(s.title)}</h2>${full?sanitizeNewsBodyHtml(s.bodyHtml)+go("Back to overview"):`<p>${e(s.summary||"")}</p><button class="gold" data-tab="Preview">Read preview →</button>`}`);
    const location=g.neutralSite||g.site==="neutral"?"at a neutral site":lionsSide(g)==="away"?"on the road":"at home";
    const opening=()=>card("story",`<small>Opening day · ${day(g.date,true)}</small><h2>The Lions open ${location}</h2><p>Oakmont faces ${e(rival.name)} to start the ${year(g)} regular season at ${e(field)}${time?" · "+e(time)+" ET":""}.</p>${go("Plan your visit","Ballpark")}`);
    const showForm=complete&&finals.length;
    const hasSeries=meetings.length>0;
    const first=complete&&!hasSeries&&finals.length&&publicHistoryStatus==="ready"&&rival.id&&finals.every(x=>brand(x).id);
    const neutral=x=>x.neutralSite||x.site==="neutral";
    const venue=x=>neutral(x)?"Neutral":x.lionsSide==="home"?"Home":x.lionsSide==="away"?"Away":"";
    const latest=meetings[0],last=finals[0];
    const sum=(xs,k)=>xs.reduce((n,x)=>n+x.score[k],0);
    let streak=0;
    if(showForm)while(streak<finals.length&&outcome(finals[streak])===outcome(last))streak++;
    const matchup=()=>{
      const n=meetings.length+1;
      const title=hasSeries&&complete?"Game "+(["","","two","three","four","five","six"][n]||n):first?"First meeting":e(rival.shortName);
      const series=complete&&hasSeries?(seasonRecord(meetings).wins===seasonRecord(meetings).losses?"Tied ":"Oakmont ")+record(meetings):first?"No games yet":"";
      return card("matchup",`<small>Matchup</small><h3>${title}</h3>
        ${series?line("Season series",series):""}
        ${streak?line("Oakmont streak",outcome(last)+streak):""}
        ${hasSeries&&complete?line("Last meeting",day(latest.date)+" · "+outcome(latest)+" "+score(latest)):""}
        ${hasSeries?go("Matchup history","History"):go("Plan your visit","Ballpark")}`);
    };
    function nextGame(){
      const chase=streak&&outcome(last)==="W"&&streak>=2;
      const number=["","","","three","four","five","six","seven","eight","nine","ten"][streak+1]||streak+1;
      const title=chase?"Oakmont goes for "+number+" straight":"Lions "+(location==="at home"?"host ":location==="on the road"?"visit ":"face ")+e(rival.shortName);
      const context=showForm?`Oakmont enters after a ${score(last)} ${{W:"win",L:"loss",T:"tie"}[outcome(last)]} against ${e(brand(last).shortName)}.${finals.length>=3?" The Lions scored "+sum(finals.slice(0,3),"lions")+" runs in their last three games.":""}`:
        `${day(g.date,true)} · ${e(field)}${time?" · "+e(time)+" ET":""}`;
      return card("story upcoming",`<small>On deck</small><h2>${title}</h2><p>${context}</p>`);
    }
    function breakdown(x){
      const unavailable='<p class="dim">Inning details unavailable.</p>';
      const verified=inningView.line(x)||priorInnings(x)
      if(verified){
        const keys=x.lionsSide==='home'?['opponent','lions']:['lions','opponent']
        const cells=keys.map(k=>'<tr><th scope="row">'+(k==='lions'?'Lions':e(rival.shortName))+'</th>'+
          verified[k].map(v=>v==='X'?'<td aria-label="X, home team did not bat">X</td>':'<td>'+v+'</td>').join('')+
          '<td>'+x.score[k]+'</td></tr>').join('')
        return '<div class="innings" role="region" aria-label="Inning totals" tabindex="0"><table><thead><tr>'+
          ['Team',1,2,3,4,5,6,7,'R'].map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+cells+
          '</tbody></table></div>'+(keys.some(k=>verified[k].includes('X'))?'<p class="dim">X · Home team did not bat</p>':'')
      }
      const raw=x.manualRecord?.line;
      if(x.manualRecord?.version!==1||!raw||typeof scoreDraftModel!=="function")return unavailable;
      try{
        const model=scoreDraftModel(),home=lionsSide(x)==="away"?"opponent":"lions",away=home==="lions"?"opponent":"lions";
        const data=model.decode({version:2,line:raw},x.id,home);
        const check=model.analyze(data,home);
        if(!check.full||check.invalid.length||check.mismatch||!check.result)return unavailable;
        const keys=[away,home];
        if(keys.some(k=>Number(data[k].score)!==x.score[k]))return unavailable;
        const late=data.lions.runs.findLastIndex(v=>Number(v)>0);
        let context="";
        if(late>0){
          const through=(k,n)=>data[k].runs.slice(0,n).reduce((total,v)=>total+Number(v),0);
          const a=through("lions",late),b=through("opponent",late+Number(home==="lions"));
          const runs=Number(data.lions.runs[late]);
          const position=a===b?"was tied":a>b?"led":"trailed";
          context=`<p class="dim">Oakmont ${position} ${a}–${b} entering the ${home==="lions"?"bottom":"top"} of inning ${late+1}, then scored ${runs} ${runs===1?"run":"runs"}.</p>`;
        }
        const rows=keys.map(k=>{
          const d=data[k];
          return `<tr><th scope="row">${k==="lions"?"Lions":e(rival.shortName)}</th>${[...d.runs,d.score,d.hits||"—",d.errors||"—"].map(v=>`<td>${e(v)}</td>`).join("")}</tr>`;
        }).join("");
        return `<div class="innings" role="region" aria-label="Inning totals" tabindex="0"><table><thead><tr><th>Team</th>${[...data.lions.runs.map((_,i)=>i+1),"R","H","E"].map(v=>`<th scope="col">${v}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>${context}`;
      }catch{return unavailable}
    }
    const previous=()=>card("previous",`<small>${year(g)} ${e(gameTypeLabel(g))}</small><h2>Previous meetings</h2>`+
      meetings.map((x,i)=>`<details data-meeting="${e(x.id)}" ${i?"":"open"}><summary>${day(x.date)}${venue(x)?" · "+venue(x):""}<strong><em class="${outcome(x)}">${outcome(x)}</em> ${score(x)}</strong></summary>${breakdown(x)}</details>`).join(""));
    function head(){
      const split=side=>meetings.filter(x=>venue(x)===side);
      return card("head",`<small>Head to head</small>${complete?`<div class="duo">${mark(oak)}<span class="num">${record(meetings)}</span>${mark(rival)}</div>
        ${line("Lions runs",sum(meetings,"lions"))}${line(rival.shortName+" runs",sum(meetings,"opponent"))}
        ${["Home","Away","Neutral"].filter(side=>split(side).length).map(side=>line({Home:"Oakmont at home",Away:"Oakmont away",Neutral:"Neutral site"}[side],record(split(side)))).join("")}`:'<p>Verified meetings only. Series totals unavailable.</p>'}${go("Back to overview")}`);
    }
    let content;
    if(tab==="Preview")content=layout(story(true),matchup());
    else if(tab==="History")content=layout(previous(),head());
    else if(tab==="Ballpark")content=layout(guide(),card("visit","<h3>Game day</h3>"+line("Date",formatGameDateWithYear(g.date))+line("Time",time?time+" ET":"TBA")+line("Matchup","Lions vs. "+rival.shortName)+go("Back to overview")));
    else if(opener)content=layout(s?story(false):opening(),guide());
    else if(s||hasSeries)content=layout(s?story(false):nextGame(),matchup())+(showForm?form(finals,false):"");
    else if(showForm)content=layout(form(finals,true),matchup());
    else content=layout(nextGame(),guide());
    const caption=opener?"Opening day":complete&&finals.length?"Oakmont results through "+day(finals[0].date,true):"";
    if(caption)content+=`<p class="pg-caption">${caption} · ${year(g)} ${e(gameTypeLabel(g))}</p>`;
    return `<nav class="pg-tabs" aria-label="Game details">${tabs.map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}">${t}</button>`).join("")}</nav><div class="adaptive">${content}</div>`;
  }

  // QA demonstration only. Never populate state.games, news, player records or the normal cache.
  function demo(root,p){
    if(location.origin!=="https://disabled.invalid" ||
       location.pathname!=="/jan15-isolated/schedule" || isAdminMode() ||
       p.get("pregame")!=="qa-opponents" || p.get("qaOpponent")!=="sample")return false;
    const samples=[{"key":"pittsburgh-d2","teamName":"Pittsburgh D2","name":"D2","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"pittsburgh-d2","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"pittsburgh-d2":{"Overview":{"club":"pittsburgh-d2","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","4.56","4.11"],"raw":[0.556,4.555555555555555,4.111111111111111],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"pittsburgh-d2","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".301",".401",".421",".822"],"raw":[0.301,0.401,0.421,0.822],"n":9},"Pitching":{"club":"pittsburgh-d2","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.21","1.31","60","22"],"raw":[3.21,1.31,60,22],"n":9}}}}},{"key":"biscuitvilletownsquare-bandidos","teamName":"BiscuitvilleTownSquare Bandidos","name":"Bandidos","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"biscuitvilletownsquare-bandidos","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"biscuitvilletownsquare-bandidos":{"Overview":{"club":"biscuitvilletownsquare-bandidos","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","4.67","4.22"],"raw":[0.556,4.666666666666667,4.222222222222222],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"biscuitvilletownsquare-bandidos","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".302",".402",".422",".824"],"raw":[0.302,0.402,0.422,0.824],"n":9},"Pitching":{"club":"biscuitvilletownsquare-bandidos","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.22","1.32","61","23"],"raw":[3.22,1.32,61,23],"n":9}}}}},{"key":"south-hills-devils","teamName":"South Hills Devils","name":"Devils","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"south-hills-devils","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"south-hills-devils":{"Overview":{"club":"south-hills-devils","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","4.78","4.33"],"raw":[0.556,4.777777777777778,4.333333333333333],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"south-hills-devils","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".303",".403",".423",".826"],"raw":[0.303,0.403,0.423,0.826],"n":9},"Pitching":{"club":"south-hills-devils","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.23","1.33","62","24"],"raw":[3.23,1.33,62,24],"n":9}}}}},{"key":"south-oakland-ducks","teamName":"South Oakland Ducks","name":"Ducks","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"south-oakland-ducks","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"south-oakland-ducks":{"Overview":{"club":"south-oakland-ducks","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","4.89","4.44"],"raw":[0.556,4.888888888888889,4.444444444444445],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"south-oakland-ducks","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".304",".404",".424",".828"],"raw":[0.304,0.404,0.424,0.828],"n":9},"Pitching":{"club":"south-oakland-ducks","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.24","1.34","63","25"],"raw":[3.24,1.34,63,25],"n":9}}}}},{"key":"south-side-eagles","teamName":"South Side Eagles","name":"Eagles","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"south-side-eagles","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"south-side-eagles":{"Overview":{"club":"south-side-eagles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","5.00","4.56"],"raw":[0.556,5,4.555555555555555],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"south-side-eagles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".305",".405",".425",".830"],"raw":[0.305,0.405,0.425,0.83],"n":9},"Pitching":{"club":"south-side-eagles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.25","1.35","64","26"],"raw":[3.25,1.35,64,26],"n":9}}}}},{"key":"bauerstown-turtles","teamName":"Bauerstown Turtles","name":"Turtles","snapshot":{"id":"first","season":"2027","date":"2027-06-12","time":"18:30","rival":"bauerstown-turtles","phase":"regular","pitch":1812839400000,"issued":1812733200000,"localRevision":"[[\"r9\",\"2027-06-10\",\"Devils\",10,7],[\"r8\",\"2027-06-09\",\"Devils\",6,2],[\"r7\",\"2027-06-08\",\"Devils\",6,2],[\"r6\",\"2027-06-07\",\"Devils\",6,2],[\"r5\",\"2027-06-06\",\"Pittsburgh D2\",6,2],[\"r4\",\"2027-06-05\",\"Devils\",6,2],[\"r3\",\"2027-06-04\",\"Devils\",6,2],[\"r2\",\"2027-06-03\",\"Devils\",6,2],[\"r1\",\"2027-06-02\",\"Devils\",2,5],[\"r0\",\"2027-06-01\",\"Pittsburgh D2\",2,5]]","clubs":{"oakmont-lions":{"Overview":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".800","4.00","3.60"],"raw":[0.8,4,3.6],"n":10,"record":"8\u20132","last":"8\u20132"},"Batting":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":[".300",".400",".420",".820"],"raw":[0.3,0.4,0.42,0.82],"n":10},"Pitching":{"club":"oakmont-lions","season":"2027","phase":"regular","complete":true,"through":"2027-06-10","expires":1812819600000,"values":["3.20","1.30","59","21"],"raw":[3.2,1.3,59,21],"n":10}},"bauerstown-turtles":{"Overview":{"club":"bauerstown-turtles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".556","5.11","4.67"],"raw":[0.556,5.111111111111111,4.666666666666667],"n":9,"record":"5\u20134","last":"5\u20134"},"Batting":{"club":"bauerstown-turtles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":[".306",".406",".426",".832"],"raw":[0.306,0.406,0.426,0.832],"n":9},"Pitching":{"club":"bauerstown-turtles","season":"2027","phase":"regular","complete":true,"through":"2027-06-11","expires":1812819600000,"values":["3.26","1.36","65","27"],"raw":[3.26,1.36,65,27],"n":9}}}}}];
    const selected=samples.find(s=>s.key===p.get("club"))||samples[0];
    const {snapshot,teamName}=selected;
    const g={id:"first",date:snapshot.date,time:snapshot.time,status:"scheduled",opponent:teamName,
      location:"Riverside Park",lionsSide:"home",scheduledInnings:7};
    const games=JSON.parse(snapshot.localRevision).map(([id,date,opponent,lions,against])=>({
      id,date,opponent,lionsSide:"home",status:"completed",score:{lions,opponent:against}
    }));
    clearTimeout(expiryTimer);
    if(current!=="demo:"+selected.key){category="Overview";current="demo:"+selected.key}
    const m=model(g,games,{snapshot});
    const prefix="./schedule?pregame=qa-opponents&qaOpponent=sample&season=2027&competition=regular&club=";
    root.innerHTML=`<div class="v8-wrap pg"><section class="pg-panel pg-demo">
      <strong>QA preview · Synthetic data · June 11, 2027</strong>
      <a href="./schedule">Exit preview</a>
      <nav aria-label="Sample opponents">${samples.map(s=>`<a href="${prefix}${e(s.key)}" ${s===selected?'aria-current="page"':""}>${e(s.name)}</a>`).join("")}</nav></section>
      ${hero(m,true)}<div class="pg-body"></div></div>`;
    const page=root.firstElementChild,body=page.querySelector(".pg-body");
    const paint=()=>{body.innerHTML=tape(m)};
    paint();
    page.onclick=ev=>{
      const button=ev.target.closest("button");
      if(!button)return;
      const {metric}=button.dataset;
      if(metric)category=metric;
      else return;
      paint();body.querySelector('[data-metric][aria-pressed=true]')?.focus({preventScroll:true})
    };
    observeMatchups(root,scheduleObserver);
    return true;
  }

  function mount(root,games){
    const p=new URLSearchParams(location.search);
    if(routeViewFromLocation()!=="games"||!p.has("pregame"))return false;
    if(demo(root,p))return true;
    const g=games.find(x=>x.id===p.get("pregame"));
    if(!allowed(g)||year(g)!==p.get("season")||phase(g)!==p.get("competition"))return false;
    if(current!==g.id){category="Overview";current=g.id;tab="Overview"}
    const m=model(g,games);
    clearTimeout(expiryTimer);
    const focused=root.querySelector(".pg-body :focus");
    root.innerHTML=`<div class="v8-wrap pg"><div class="pg-actions">${history.state?.pgOrigin?'<button data-pg="back">← Back</button>':""}<button data-pg="schedule">View schedule</button>${highlightCountForGame(g.id)?'<button data-pg="clips">Highlights</button>':""}</div>${hero(m)}<div class="pg-body">${body(m)}</div></div>`;
    const page=root.firstElementChild;
    page.onclick=ev=>{
      const b=ev.target.closest("button");
      if(!b)return;
      const {pg,tab:t}=b.dataset;
      if(pg==="back")return history.back();
      if(pg==="schedule"){leave();renderGames();scrollTo(0,0);return}
      if(pg==="clips")return openGameHighlights(g.id);
      if(pg==="copy"){
        const address=gameLocationAddress(g),status=b.nextElementSibling;
        (async()=>{
          try{await navigator.clipboard.writeText(address);status.textContent="Address copied"}
          catch{status.textContent="Copy manually: "+address}
        })();
        return;
      }
      if(b.dataset.result){
        page.querySelectorAll("[data-result]").forEach(el=>el.setAttribute("aria-pressed",el===b));
        page.querySelector(".result").textContent=b.dataset.result;
        return;
      }
      if(t)tab=t;
      else return;
      page.querySelector(".pg-body").innerHTML=body(m);
      page.querySelector("[data-tab][aria-pressed=true]")?.focus({preventScroll:true});
      if(!b.closest(".pg-tabs"))page.querySelector(".pg-tabs").scrollIntoView({block:"start"});
    };
    if(focused)page.querySelector(".pg-tabs [aria-pressed=true]")?.focus({preventScroll:true});
    observeMatchups(root,scheduleObserver);
    hydrateHomeWeather([g]);
    return true;
  }
  return {open,mount,restore,leave,noteScoreSource,visible,refocus};
})();

