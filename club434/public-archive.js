// The existing archive supplies the entire sorted season/competition.
const publicArchive = (() => {
  const root=document.getElementById("publicArchive");
  const phone=matchMedia("(max-width:700px)");
  const find=s=>root.querySelector(s);
  const esc=value=>escapeHtml(String(value??""));
  const defaults=()=>({opponent:"",result:"",month:"",sort:"new"});
  const labels={opponent:"Opponent",result:"Result",month:"Month",sort:"Sort"};
  let filters=defaults(),games=[],scope="",lastGame="",scroll=0;
  const expanded=new Map();
  const month=g=>g.date.slice(0,7);
  const monthName=key=>{
    const [y,m]=key.split("-").map(Number);
    return m>=1&&m<=12?new Date(y,m-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"}):key;
  };
  const result=g=>hasFinalScore(g)?gameDayResult(g).result:"";
  const opponent=g=>homeOpponentName(g);
  const type=()=>archiveGameTypeFilter==="postseason"?"Postseason":"Regular season";
  const count=n=>n+" game"+(n===1?"":"s");
  const options=(pairs,selected)=>pairs.map(([key,text])=>`<option value="${esc(key)}" ${key===selected?"selected":""}>${esc(text)}</option>`).join("");
  function fields(values){
    const names=[...new Set(games.map(opponent))].sort((a,b)=>a.localeCompare(b));
    const months=[...new Set(games.map(month))];
    const outcomes=new Set(games.map(result));
    const choices={
      opponent:[["","All opponents"],...names.map(n=>[n,n])],
      result:[["","All results"],...[["W","Win"],["L","Loss"],["T","Tie"]].filter(([key])=>outcomes.has(key))],
      month:[["","All months"],...months.map(key=>[key,monthName(key)])],
      sort:[["new","Newest first"],["old","Oldest first"]]
    };
    return Object.keys(labels).map(k=>`<label>${labels[k]}<select name="${k}">${options(choices[k],values[k])}</select></label>`).join("");
  }
  function summary(){
    // seasonRecord expects numeric scores. Never pass its default zero for a missing run count.
    const valid=games.length && games.every(hasFinalScore);
    const totals=valid && seasonRecord(games.map(g=>({...g,score:{lions:Number(g.score.lions),opponent:Number(g.score.opponent)}})));
    const {wins,losses,ties,runsFor,runsAgainst}=totals||{};
    const values=valid?[[wins,losses,...(ties?[ties]:[])].join("–"),
      formatWinPctDisplay((wins+ties*.5)/games.length),runsFor,runsAgainst]:[];
    return `<div class="ga-summary"><div>${["Record","Win %","Runs scored","Runs allowed"].map((title,i)=>
      `<span><strong>${values[i]??"—"}</strong><small>${title}</small></span>`).join("")}</div>
      <p>${esc(archiveSeasonFilter)} · ${type()} · ${valid?"All "+count(games.length):games.length?"Incomplete scores":"No totals available"}</p></div>`;
  }

  // Compact Head to Head variant. Archive uses home on the left, unlike Game Day.
  function row(game){
    const { displayBrand, logoMarkup}=window.MatchupImages;
    const club=displayBrand("Oakmont Lions","lions");
    const name=opponent(game),rival=displayBrand(name,"opponent");
    const home=lionsSide(game)==="home";
    const teams=home?[club,rival]:[rival,club];
    const score=home?[game.score?.lions,game.score?.opponent]:[game.score?.opponent,game.score?.lions];
    const scoreText=score.map(n=>/^\d+$/.test(String(n))?String(n):"—").join(" – ");
    const badge=hasFinalScore(game)?gameDayResult(game):{result:"",label:"Final"};
    const location=gameLocationLabel(game)||gameLocationAddress(game);
    const date=formatGameDateWithYear(game.date);
    const time=formatGameTimeDisplay(game.time);
    const title=[date,time,home?"Oakmont Lions":name,scoreText,home?name:"Oakmont Lions",badge.label,location,"Box score"].filter(Boolean).join(" · ");
    const team=(t,side)=>`<span class="ga-team gd-team-surface ${t===club?"ga-club":""}">${logoMarkup(t,side)}<b>${esc(t.shortName)}</b></span>`;
    const tag=game.id?"button":"div";
    return `<div class="ga-entry" data-result="${badge.result}"><${tag} class="ga-row" ${game.id?`data-game-action="boxscore" data-game-id="${esc(game.id)}"`:""} aria-label="${esc(title)}">
      <span class="ga-date">${esc(date)}<small>${esc(time)}</small></span>
      <span class="ga-result" data-outcome="${badge.result}">${badge.label}</span>
      <span class="sc-pair ga-match" style="${matchupTints(club,rival)}">
        ${team(teams[0],"left")}<strong>${scoreText.split(" – ").map((n,i)=>`<b data-tone="${resultTone(game,teams[i]===club?"lions":"opponent")}">${n}</b>`).join(" – ")}</strong>${team(teams[1],"right")}
      </span>
      <span class="ga-venue">${esc(location)}</span>
      ${game.id?'<span class="ga-action"><span>Box score</span> ›</span>':""}
    </${tag}>${renderGameHighlightsAction(game,"ga-highlights")}</div>`;
  }

  function results(){
    const active=["opponent","result","month"].filter(k=>filters[k]).length;
    const list=games.filter(g=>(!filters.opponent||opponent(g)===filters.opponent) &&
      (!filters.result||result(g)===filters.result) && (!filters.month||month(g)===filters.month));
    // Reverse dates only. Same-day games retain the archive's time and tie ordering.
    if(filters.sort==="old")list.sort((a,b)=>a.date.localeCompare(b.date));
    const groups=new Map();
    for(const game of list){
      const key=month(game);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(game);
    }
    const newest=[...groups.keys()].sort().at(-1);
    find(".ga-open span").textContent=active?" ("+active+")":"";
    const historyNote=publicHistoryStatus==="unavailable" && games.length?" · Local history only":"";
    find(".ga-count").textContent=count(list.length)+" shown"+historyNote;
    find(".ga-reset").hidden=!active&&filters.sort==="new";
    const message=games.length?"No games match these filters.":publicHistoryStatus==="loading"?"Loading game history…":
      publicHistoryStatus==="unavailable"?"Game history unavailable.":`No completed ${type().toLowerCase()} games for ${archiveSeasonFilter} yet.`;
    find(".ga-list").innerHTML=[...groups].map(([key,items])=>{
      const open=expanded.get(key)??(!phone.matches||key===newest);
      return `<details data-month="${esc(key)}" ${open?"open":""}><summary>${esc(monthName(key))}<small>${count(items.length)}</small></summary>
        ${items.map(row).join("")}</details>`;
    }).join("")||`<div class="ga-empty" role="status">${esc(message)} ${games.length?'<button data-reset>Clear filters</button>':""}</div>`;
    root.querySelectorAll("details").forEach(d=>d.ontoggle=()=>{if(d.isConnected)expanded.set(d.dataset.month,d.open);});
  }
  function commit(values){
    filters=values;
    expanded.clear();
    const bar=find(".ga-tools");
    for(const [key,value] of Object.entries(filters))bar.elements[key].value=value;
    results();
  }
  function syncSheet(){
    const sheet=find("dialog");
    if(!sheet)return;
    if(history.state?.archiveFilters && !sheet.open){
      sheet.querySelector(".ga-fields").innerHTML=fields(filters);
      sheet.showModal();
    }else if(!history.state?.archiveFilters && sheet.open){
      sheet.close();
      find(".ga-open").focus({preventScroll:true});
    }
  }
  function closeSheet(){
    if(history.state?.archiveFilters)history.back();
    else syncSheet();
  }

  function mount(all){
    const active=!isAdminMode();
    root.parentElement.classList.toggle("ga-public",active);
    root.hidden=!active;
    if(!active){root.replaceChildren();return false;}
    if(currentView!=="archive")return true;
    const next=archiveSeasonFilter+"/"+archiveGameTypeFilter;
    const same=scope===next;
    const draft=same&&find("dialog[open]")?Object.fromEntries(new FormData(find("dialog form"))):null;
    if(!same){filters=defaults();expanded.clear();lastGame="";scope=next;}
    games=all;
    for(const [key,get] of Object.entries({opponent,month,result})){
      if(filters[key]&&!games.some(g=>get(g)===filters[key]))filters[key]="";
    }
    root.innerHTML=`<div class="v8-wrap">
      <header class="ga-head"><div><h1>Game archive</h1><p>${esc(archiveSeasonFilter)} season</p></div>${summary()}</header>
      <button class="ga-return" type="button">‹ Back to Schedule</button>
      <form class="ga-tools">
        <label class="ga-year">Season<select name="year" aria-label="Season">${options(availableArchiveSeasons().map(y=>[y,y]),archiveSeasonFilter)}</select></label>
        <label class="ga-type">Competition<select name="phase" aria-label="Competition">${options([["regular","Regular Season"],["postseason","Postseason"]],archiveGameTypeFilter)}</select></label>
        ${fields(filters)}<button type="button" class="ga-open" aria-haspopup="dialog">☷ Filters<span></span></button>
      </form>
      <div class="ga-meta"><span class="ga-count" role="status"></span>
        ${archiveGameTypeFilter==="postseason"?'<button data-bracket>Playoff bracket ›</button>':""}
        <button class="ga-reset" data-reset>Clear filters</button></div>
      <div class="ga-list"></div>
      <dialog aria-labelledby="ga-heading"><form><header><h2 id="ga-heading">Filter games</h2>
        <button type="button" data-cancel aria-label="Close filters">×</button></header>
        <div class="ga-fields"></div><button class="ga-apply">Show games</button>
        <button type="button" data-clear>Clear filters</button></form></dialog></div>`;
    results();
    const bar=find(".ga-tools");
    bar.onsubmit=e=>e.preventDefault();
    bar.onchange=e=>{
      const {name,value}=e.target;
      if(name==="year"||name==="phase"){
        const original=name==="year"?els.archiveSeasonSelect:els.archiveGameTypeSelect;
        original.value=value;
        original.dispatchEvent(new Event("change"));
        saveScheduleRoute();
        find(".ga-tools").elements[name].focus({preventScroll:true});
      }else commit({...filters,[name]:value});
    };
    find("dialog").oncancel=e=>{e.preventDefault();closeSheet();};
    find("dialog form").onsubmit=e=>{
      e.preventDefault();
      commit(Object.fromEntries(new FormData(e.target)));
      closeSheet();
    };
    syncSheet();
    if(draft)find(".ga-fields").innerHTML=fields(draft);
    return true;
  }
  root.addEventListener("error",e=>window.MatchupImages.fallbackLogo(e.target),true);
  root.onclick=e=>{
    const btn=e.target.closest("button");
    if(!btn)return;
    if(btn.matches(".ga-return")){
      scheduleSeasonFilter=archiveSeasonFilter;
      gameFilter=archiveGameTypeFilter;
      seasonSelections.add("games");
      scheduleGamesLayout="dashboard";
      return switchView("games");
    }
    if(btn.matches(".ga-open")){
      if(browserRoutingEnabled())history.pushState({...history.state,archiveFilters:true},"");
      syncSheet();
      if(!find("dialog").open){find(".ga-fields").innerHTML=fields(filters);find("dialog").showModal();}
    }else if(btn.matches("[data-cancel]"))closeSheet();
    else if(btn.matches("[data-clear]"))find(".ga-fields").innerHTML=fields(defaults());
    else if(btn.matches("[data-reset]"))commit(defaults());
    else if(btn.matches("[data-bracket]"))openPlayoffBracket({season:archiveSeasonFilter});
    else if(btn.dataset.gameAction){
      if(btn.dataset.gameAction==="boxscore"){lastGame=btn.dataset.gameId;scroll=scrollY;}
      handleGameActionClick(e);
    }
  };
  phone.addEventListener("change",()=>{
    if(currentView!=="archive"||isAdminMode()||!find(".ga-list"))return;
    if(!phone.matches && find("dialog").open)closeSheet();
    expanded.clear();
    results();
  });
  function restore(){
    const btn=[...root.querySelectorAll(".ga-row")].find(el=>el.dataset.gameId===lastGame);
    if(!btn)return;
    btn.closest("details").open=true;
    btn.focus({preventScroll:true});
    window.scrollTo({top:scroll,behavior:"instant"});
  }
  return {mount,syncSheet,restore};
})();
