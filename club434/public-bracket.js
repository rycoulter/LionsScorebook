// Read the application's resolved slots. No seeding or result propagation here.
const publicBracket = (() => {
  const root=document.getElementById("publicBracket");
  const esc=value=>escapeHtml(String(value??""));
  const find=s=>root.querySelector(s);
  let season="",section="",round=0,groups=[],series,slots=[];
  const code=m=>m.matchupCode || m.label || "";
  const brand=name=>window.MatchupImages.displayBrand(name,/^lions$/i.test(name)?"lions":"opponent");
  const mark=name=>bracketPlaceholderTeam(name)?"":`<span class="pb-mark">${window.MatchupImages.logoMarkup(brand(name))}</span>`;
  const short=name=>bracketPlaceholderTeam(name)?name||"TBD":brand(name).shortName;
  const oak=name=>!bracketPlaceholderTeam(name)&&brand(name).key==="lions";
  const gameFor=m=>m.linkedGameId && state.games.find(g=>g.id===m.linkedGameId);
  const sides=["A","B"];

  function sections(b) {
    const wings=homeOffseasonCompactTwoWingLayout(b);
    const mapped=new Set();
    const result=[];
    function add(key,title,columns) {
      if(!columns.length)return;
      result.push({key,title,columns});
      columns.forEach(c=>c.matchups.forEach(m=>mapped.add(m)));
    }
    const finals=slots.filter(m=>m.bracketSection==="championship")
      .sort((a,b)=>a.seriesGameNumber-b.seriesGameNumber);
    if(wings)add("left","Left",wings.leftColumns);
    if(finals.length)add("championship","Championship",[{title:series.bestOf>1?"Championship series":"Championship",matchups:finals}]);
    if(wings)add("right","Right",[...wings.rightColumns].reverse());
    const other=playoffBracketRegions(b).map(region=>({
      ...region,columns:region.rounds.map(r=>({title:r.name,matchups:r.matchups.filter(m=>!mapped.has(m))})).filter(c=>c.matchups.length)
    })).filter(r=>r.columns.length);
    for(const region of other)add(region.side,region.title,region.columns);
    if(!wings && finals.length)result.push(result.shift());
    return result;
  }

  function status(m) {
    const game=gameFor(m);
    if(game && scheduleState(game)==="canceled")return "Canceled";
    if(m.status==="postponed" || (game && scheduleState(game)==="postponed"))return "Postponed";
    const label=bracketMatchupStatusLabel(m,game);
    if(m.bracketSection==="championship" && !game && label==="Scheduled" && !m.winner && !m.scoreA && !m.scoreB && /if needed/i.test(m.note)){
      if(series.isComplete && m.seriesGameNumber>series.gamesPlayed && !slots.some(s=>s.bracketSection==="championship" && s.status==="live"))return "Not required";
      if(series.gamesPlayed+1<m.seriesGameNumber)return "If needed";
    }
    return label;
  }
  function card(m) {
    const game=gameFor(m);
    const label=status(m);
    const isSeries=m.bracketSection==="championship";
    const heading=isSeries && series.bestOf>1?"Game "+m.seriesGameNumber:code(m)||"Game";
    const note=m.note && !(isSeries && /^(if needed|best of \d+)$/i.test(m.note))?m.note:"";
    const date=m.dateLabel || (game?.date && ["Final","Live"].includes(label)?formatShortMonthDay(game.date):"");
    const action=game && !m.isBye;
    const tag=action?"button":"article";
    const rows=label==="Not required"?"":sides.map(side=>{
      if(side==="B" && m.isBye)return '<div class="pb-team">Bye</div>';
      const name=m["team"+side],seed=m["seed"+side];
      const score=m["score"+side];
      const won=m.winner===side && !m.isBye && label==="Final";
      const source=m["slot"+side];
      const from=source?.matchupCode?source.type+" "+source.matchupCode:"";
      return `<div class="pb-team ${won?"pb-won":""}" title="${esc([name,from].filter(Boolean).join(" · "))}">
        <small>${esc(seed)}</small>${mark(name)}<span aria-hidden="true">${esc(short(name))}</span>
        <span class="pb-sr">${esc([name,from,won?"Winner":""].filter(Boolean).join(", "))}</span>
        <b>${m.isBye?"":esc(score===""||score==null?"—":score)}</b></div>`;
    }).join("");
    return `<${tag} data-slot="${slots.indexOf(m)}" data-code="${esc(code(m))}" class="pb-card ${oak(m.teamA)||oak(m.teamB)?"pb-lions":""}" ${action?'type="button"':""}>
      <div class="pb-meta"><b>${esc(heading)}</b><span>${esc([date,label].filter(Boolean).join(" · "))}</span></div>
      ${rows}${isSeries && code(m)?`<small>${esc(code(m))} · Runs</small>`:""}
      ${note?`<small>${esc(note)}</small>`:""}${m.timeLabel||m.location?`<small>${esc([m.timeLabel,m.location].filter(Boolean).join(" · "))}</small>`:""}
      ${action?"<small>Box score ↗</small>":""}</${tag}>`;
  }
  function hero(){
    const {championTeamName:name,teamA,teamB,winsA,winsB,isComplete}=series;
    const complete=isComplete && !bracketPlaceholderTeam(name) && !slots.some(m=>m.bracketSection==="championship" && m.winner && status(m)==="Live");
    const known=[teamA,teamB].filter(n=>!bracketPlaceholderTeam(n));
    return `<div class="pb-hero">
      ${complete?`${bracketTrophyIconMarkup()}${mark(name)}<small>${esc(season)} Champions</small><strong title="${esc(name)}">${esc(short(name))}</strong>`:
        `<div>${known.map(mark).join("")}</div><strong>${known.length===2?esc(known.map(short).join(" · ")):"Finalists pending"}</strong>`}
      ${series.bestOf>1 && known.length===2?`<span>Games won · ${esc(short(teamA))} ${winsA}–${winsB} ${esc(short(teamB))}</span>`:""}</div>`;
  }
  function column(c,key,i) {
    const center=key==="championship";
    const sub=center?"Best of "+series.bestOf:"Round "+(i+1);
    return `<section class="pb-column"><h3><small>${sub}</small>${esc(c.title)}</h3>
      <div class="pb-stack">${center?hero():""}${c.matchups.map(card).join("")}</div></section>`;
  }
  function board(){
    return `<div class="pb-pan" tabindex="0" role="region" aria-label="Full playoff bracket">
      <div class="pb-graph">${groups.map(g=>{
        const columns=g.columns.map((c,i)=>column(c,g.key,i));
        return `<section data-wing="${g.key}" style="--cols:${columns.length}"><h2>${esc(g.title)}${["left","right"].includes(g.key)?" bracket":""}</h2>
          <div class="pb-columns">${(g.key==="right"?columns.reverse():columns).join("")}</div></section>`;
      }).join("")}<svg aria-hidden="true"></svg></div></div>`;
  }
  // Adjacent rounds use their gutter. Longer and cross-wing feeds travel
  // below the columns. Repeated finalist feeds enter the series as one.
  function draw(){
    const graph=find(".pb-graph");
    if(!graph?.offsetWidth)return;
    const base=graph.getBoundingClientRect(), svg=graph.querySelector(":scope > svg");
    const nodes=new Map([...graph.querySelectorAll("[data-code]")].map(el=>[el.dataset.code,el]));
    const paths=[],seen=new Set();
    let lanes=0;
    for(const m of slots)for(const side of sides){
      const src=m["slot"+side];
      if(!src?.matchupCode || !["winner","loser"].includes(src.type))continue;
      const a=nodes.get(src.matchupCode), b=nodes.get(code(m));
      const key=JSON.stringify([src.type,src.matchupCode,m.bracketSection==="championship"?"series":code(m),side]);
      if(!a||!b||seen.has(key))continue;
      seen.add(key);
      const r=a.getBoundingClientRect(),t=b.getBoundingClientRect();
      const dir=t.left>=r.right?1:-1;
      const same=Math.abs(r.left-t.left)<1;
      const x=(dir>0?r.right:r.left)-base.left, end=(dir>0||same?t.left:t.right)-base.left;
      const y=r.top-base.top+r.height*(src.type==="loser" ? .72 : .46);
      const z=t.top-base.top+t.height*(side==="A" ? .41 : .73);
      const gap=Math.abs(end-x);
      const lane=4+(lanes%3)*4;
      const via=same || gap<38?`H${x+(end-x)/2+(same?-7:side==="A"?-3:3)} V${z}`:
        `h${dir*lane} V${graph.clientHeight+8+lanes++*7} H${end-dir*lane} V${z}`;
      paths.push(`<path data-edge="${esc(src.type)}" d="M${x} ${y} ${via} H${end} l${-dir*4} -3 m0 6 l${dir*4} -3"/>`);
    }
    graph.parentElement.style.paddingBottom=(lanes*7+15)+"px";
    svg.setAttribute("height",graph.clientHeight+lanes*7+12);
    svg.innerHTML=paths.join("");
  }
  const observer=new ResizeObserver(draw);
  function journey(){
    const games=slots.filter(m=>!m.isBye && status(m)==="Final" && m.winner &&
      sides.every(s=>/^\d+$/.test(m["score"+s])&&!bracketPlaceholderTeam(m["team"+s])) &&
      oak(m.teamA)!==oak(m.teamB)).sort((a,b)=>Number(a.bracketSection==="championship")-Number(b.bracketSection==="championship") || a.roundNumber-b.roundNumber || a.seriesGameNumber-b.seriesGameNumber);
    if(!games.length)return "";
    let wins=0,rf=0,ra=0;
    const items=games.map(m=>{
      const us=oak(m.teamA)?"A":"B",them=us==="A"?"B":"A",win=m.winner===us;
      wins+=Number(win);rf+=Number(m["score"+us]);ra+=Number(m["score"+them]);
      return `<div><small>${esc(code(m)||m.dateLabel)}</small><strong>${esc(short(m["team"+them]))}</strong>${win?"W":"L"} ${m["score"+us]}–${m["score"+them]}</div>`;
    }).join("");
    return `<div class="pb-bottom"><section><h2>Oakmont playoff journey</h2><div>${items}</div></section>
      <section><h2>Oakmont · shown games</h2><div>${[["Record",wins+"–"+(games.length-wins)],["Runs scored",rf],["Allowed",ra],["Run diff",(rf>ra?"+":"")+(rf-ra)]].map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join("")}</div></section></div>`;
  }

  function tabs(items,kind,selected){
    return `<div class="pb-tabs" role="group" aria-label="${kind}">${items.map(({key,title})=>`<button data-${kind}="${key}" aria-pressed="${key===selected}">${esc(title)}</button>`).join("")}</div>`;
  }
  function mobile(){
    const group=groups.find(g=>g.key===section);
    if(!group)return;
    const c=group.columns[round]||group.columns[0];
    const center=section==="championship";
    find(".pb-mobile").innerHTML=tabs(groups,"section",section)+
      (group.columns.length>1?tabs(group.columns.map((c,i)=>({title:c.title,key:i})),"round",round):"")+
      (center?hero():"")+`<h2>${esc(c.title)}${center?`<small>Best of ${series.bestOf}</small>`:""}</h2>${c.matchups.map(card).join("")}
      <button class="pb-open">View full bracket ↗</button>`;
  }
  function jump(key){
    const pan=find(".pb-pan"),target=find('[data-wing="'+key+'"]');
    if(!target)return;
    const rect=target.getBoundingClientRect();
    pan.scrollLeft+=rect.left-pan.getBoundingClientRect().left+(key==="left"?0:key==="right"?rect.width-pan.clientWidth:(rect.width-pan.clientWidth)/2);
    findAllJumps().forEach(b=>b.setAttribute("aria-pressed",b.dataset.jump===key));
  }
  const findAllJumps=()=>root.querySelectorAll("[data-jump]");
  function syncDialog(){
    const dialog=find("dialog"),pan=find(".pb-pan");
    if(!dialog || !pan)return;
    if(history.state?.fullBracket && !dialog.open){
      dialog.append(pan);
      dialog.showModal();
      draw();
      jump(section);
    }else if(!history.state?.fullBracket && dialog.open){
      dialog.close();
      find(".pb-desktop").append(pan);
      find(".pb-open").focus({preventScroll:true});
    }
  }
  function mount(b){
    const active=!isAdminMode();
    root.hidden=!active;
    root.parentElement.classList.toggle("pb-public",active);
    observer.disconnect();
    if(!active){root.replaceChildren();return false;}
    if(currentView!=="bracket")return true;
    const changed=season!==b.season || !groups.length;
    season=b.season;
    const published=b.isPublic!==false && b.status!=="draft" && !playoffBracketPreviewDraft;
    slots=published?playoffBracketRounds(b).flatMap(r=>r.matchups):[];
    series=playoffBracketChampionshipResult(b);
    groups=slots.length?sections(b):[];
    if(changed||!groups.some(g=>g.key===section)){
      section=(series.isComplete && groups.some(g=>g.key==="championship"))?"championship":groups[0]?.key;
      round=0;
    }
    if(round>=(groups.find(g=>g.key===section)?.columns.length||0))round=0;
    const years=[...new Set([...bracketSeasonOptions(),season])].filter(y=>/^\d{4}$/.test(y)).sort().reverse();
    const heading=slots.length && !slots.every(m=>m.id.startsWith("auto-")) ? b.subtitle : "Postseason";
    const message=publicHistoryStatus==="loading"?"Loading playoff bracket…":publicHistoryStatus==="unavailable"?"Playoff history unavailable.":"No playoff bracket published for this season.";
    root.innerHTML=`<div class="v8-wrap">
      <header class="pb-head"><div><small>${esc(heading)}</small><h1>Playoff bracket</h1><strong>Road to the championship</strong></div>
      <label>Season<select>${years.map(y=>`<option value="${y}" ${y===season?"selected":""}>${y}</option>`).join("")}</select></label></header>
      ${slots.length?`<h2 class="pb-title">${esc(season)} postseason</h2><div class="pb-mobile"></div>
      <div class="pb-desktop">${board()}<p>Solid arrows · Winner &nbsp; / &nbsp; Dashed arrows · Loser</p></div>
      <dialog aria-label="Full playoff bracket"><header><h2>${esc(season)} postseason</h2><button data-close>Close</button></header>${tabs(groups,"jump",section)}</dialog>
      ${journey()}`:`<p role="status">${message}</p>`}
      <div class="pb-links"><button data-schedule>Schedule</button><button data-archive>Past Games</button></div></div>`;
    find("select").onchange=e=>{playoffBracketViewSeason=e.target.value;renderPlayoffBracket();find("select").focus({preventScroll:true});};
    if(slots.length){
      mobile();
      observer.observe(find(".pb-graph"));
      find("dialog").oncancel=e=>{e.preventDefault();history.back();};
      syncDialog();
      if(!find("dialog").open)jump(groups.some(g=>g.key==="championship")?"championship":section);
    }
    return true;
  }
  root.addEventListener("error",e=>window.MatchupImages.fallbackLogo(e.target),true);
  root.onclick=e=>{
    const btn=e.target.closest("button");
    if(!btn)return;
    const data=btn.dataset;
    if(data.section || data.round!=null){
      if(data.section){section=data.section;round=0;}else round=Number(data.round);
      mobile();
      find(data.section?'[data-section="'+section+'"]':'[data-round="'+round+'"]').focus({preventScroll:true});
    }else if(data.jump)jump(data.jump);
    else if(btn.matches(".pb-open")){history.pushState({...history.state,fullBracket:true},"");syncDialog();}
    else if(btn.hasAttribute("data-close"))history.back();
    else if(btn.hasAttribute("data-schedule"))els.playoffBracketScheduleBtn.click();
    else if(btn.hasAttribute("data-archive"))els.playoffBracketPastGamesBtn.click();
    else if(data.slot!=null){
      const game=gameFor(slots[Number(data.slot)]);
      if(game){find("dialog")?.close();openBoxScore(game.id);}
    }
  };
  return {mount,syncDialog};
})();
