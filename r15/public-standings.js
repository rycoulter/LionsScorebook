// Presentation only. Never merge years, re-rank teams or fetch another feed.
const publicStandings = (() => {
  const root = document.getElementById("publicStandings");
  const panel = root.parentElement;
  const actions = panel.querySelector(".standings-actions");
  const original = actions.parentElement;
  const esc = v => escapeHtml(String(v ?? "—"));
  let year, manualYear;
  const teamText = name => esc(name).replace(/([a-z])([A-Z])/g,"$1<wbr>$2");
  const signed = v => v == null ? "—" : v > 0 ? "+" + v : String(v);
  const tone = v => v > 0 ? "plus" : v < 0 ? "minus" : "";

  function snapshot(season) {
    const cache = window.ScorebookLeagueStandingsCache;
    if (leagueStandingsSeason === season && leagueStandingsRows.length) {
      return {rows:leagueStandingsRows, stamp:leagueStandingsRows[0].syncedAt};
    }
    if (String(cache?.season)===season && (!cache.division || cache.division==="AA") && Array.isArray(cache.rows)) {
      return {rows:cache.rows.map(normalizeLeagueStandingRow).filter(Boolean),stamp:cache.syncedAt || cache.rows[0]?.syncedAt};
    }
    return {rows:null};
  }

  function displayRow(row,season) {
    const brand = window.MatchupImages.displayBrand(row.teamName,"opponent");
    const record = row.recordAvailable && !/^0[-–]0(?:[-–]0)?$/.test(row.record) && /^(\d+)[-–](\d+)(?:[-–](\d+))?$/.exec(row.record);
    const w = record ? Number(record[1]) : null;
    const l = record ? Number(record[2]) : null;
    const t = record ? Number(record[3] || 0) : null;
    // Upstream default zeros cannot establish scoring completeness.
    const rf = row.rf > 0 ? row.rf : null;
    const ra = row.ra > 0 ? row.ra : null;
    return {brand,oak:brand.key==="lions",rank:row.rank,name:brand.shortName || row.teamName,
      record:record ? row.record.replaceAll("-","–") : null,
      gp:record ? w+l+t : null,w,l,t,pct:row.winPct || null,gb:row.gb==="-"?null:row.gb,
      rf,ra,diff:rf!==null && ra!==null ? rf-ra : null,points:row.pointsLabel,
      streak:row.streak};
  }

  const mark = brand => `<span class="ls-logo">${window.MatchupImages.logoMarkup(brand)}</span>`;
  function summary(oak) {
    if (!oak) return '<p class="ls-missing">Oakmont summary unavailable for this selection.</p>';
    const values = [["League rank",oak.rank+ordinalSuffix(oak.rank)],["Record",oak.record],
      ["PCT",oak.pct],["Run diff",signed(oak.diff)]];
    return `<section class="ls-summary" aria-label="Oakmont season summary">
      <h2>${mark(oak.brand)}Oakmont<br>Lions</h2>
      ${values.map(([label,value],i)=>`<div><small>${label}</small><strong class="${i===3?tone(oak.diff):""}">${esc(value)}</strong></div>`).join("")}</section>`;
  }

  function bar(v,max) {
    return `<span aria-hidden="true" class="ls-track ${tone(v)}"><i style="width:${Math.abs(v)/max*50}%"></i></span>`;
  }
  const labels = {rank:"RK",name:"Team",gp:"GP",w:"W",l:"L",t:"T",record:"W–L–T",pct:"PCT",gb:"GB",rf:"RF",ra:"RA",diff:"Diff"};
  function table(rows,max,compact=false) {
    const keys = (compact ? ["rank","name","record","pct","gb"] : Object.keys(labels).filter(k=>k!=="record"))
      .filter(k=>["rank","name"].includes(k) || rows.some(r=>r[k]!=null && r[k]!=="--"));
    return `<table aria-label="${year} AA standings" class="${compact?"ls-compact":"ls-wide"}">
      <thead><tr>${keys.map(k=>`<th scope="col">${labels[k]}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r=>`<tr class="${r.oak?"ls-oak":""}">${keys.map(k=>{
        if(k==="name") return `<th scope="row"><div>${mark(r.brand)}${teamText(r.name)}</div></th>`;
        if(k==="diff") return `<td class="${tone(r.diff)}"><div class="ls-diff">${signed(r.diff)}${r.diff==null?"":bar(r.diff,max)}</div></td>`;
        return `<td>${esc(r[k])}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table>`;
  }
  function comparison(rows,max) {
    const known=rows.filter(r=>r.diff!=null).sort((a,b)=>b.diff-a.diff);
    if(!known.length)return "";
    return `<section class="ls-panel ls-chart"><h2>Run differential</h2>
      ${known.map(r=>`<div class="${r.oak?"ls-oak":""}"><span>${teamText(r.name)}</span>${bar(r.diff,max)}<b class="${tone(r.diff)}">${signed(r.diff)}</b></div>`).join("")}
      <p>Negative ← 0 → Positive · Common scale${known.length<rows.length?" · Available totals only":""}</p></section>`;
  }

  // Retain legacy columns when available, without interpreting streaks.
  function extra(rows) {
    const fields=[["points","Pts"],["streak","Streak"]].filter(([key])=>
      rows.some(row=>row[key] && !/^-+$/.test(row[key])));
    if(!fields.length)return "";
    return `<details><summary>Additional league stats</summary><table>
      <thead><tr><th scope="col">Team</th>${fields.map(([,heading])=>`<th scope="col">${heading}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r=>`<tr><td>${teamText(r.name)}</td>${fields.map(([k])=>`<td>${esc(r[k])}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></details>`;
  }
  function syncDialog() {
    const dialog=root.querySelector("dialog");
    if(!dialog)return;
    if(history.state?.fullStandings && !dialog.open)dialog.showModal();
    else if(!history.state?.fullStandings && dialog.open)dialog.close();
  }
  function mount(loading=false) {
    const active=!isAdminMode();
    panel.classList.toggle("ls-public",active);
    root.hidden=!active;
    if(!active) {
      els.refreshLeagueStandingsBtn.hidden=false;
      original.append(actions);
      root.replaceChildren();
      return;
    }
    if(currentView!=="standings")return;
    const years=seededLeagueSeasonSet([leagueStandingsSeason,window.ScorebookLeagueStandingsCache?.season,...availableStatsSeasons()]);
    year=history.state?.leagueYear || manualYear || new URLSearchParams(location.search).get("season") || String(publicSeasonYear());
    if(!/^\d{4}$/.test(year))year=String(currentLeagueSeason());
    years.add(year);
    const {rows:source,stamp}=snapshot(year);
    const rows=(source||[]).map(row=>displayRow(row,year));
    const max=Math.max(1,...rows.map(r=>Math.abs(r.diff)));
    const date=stamp && new Date(stamp);
    const waiting=loading || els.refreshLeagueStandingsBtn.disabled;
    // Season Control can only advance from a completed year to its successor.
    const current=seasonControl.current;
    const completed=current && (Number(year)<current.yr || (Number(year)===current.yr && current.phase==="completed"));
    const status=waiting?"Checking standings…":!rows.length?"":date && Number.isFinite(+date)
      ? "Last updated "+date.toLocaleDateString()+(!completed && Date.now()-Number(date)>7*86400000?" · May be outdated":"")
      : "Update date unavailable";
    const empty=waiting?"Loading standings…":source?"No teams in this snapshot.":
      Number(year)>currentLeagueSeason()?"Standings have not been published for this season.":"No verified standings available for this season.";
    const wide=rows.length?table(rows,max):"";
    const previous=root.querySelector("dialog");
    const scroll=previous?.querySelector(".ls-scroll");
    const offsets=[scroll?.scrollLeft||0,scroll?.scrollTop||0];
    const focus=root.querySelector("select")===document.activeElement;
    const detailsOpen=root.querySelector("details")?.open;
    root.innerHTML=`<div class="v8-wrap">
      <header class="ls-head"><div><small>${rows.length?"Pittsburgh NABA · AA":"League"}</small><h1>Standings</h1><small>${year} season</small></div>
      ${rows.length?summary(rows.find(r=>r.oak)):""}</header>
      <div class="ls-body"><label>Season<select>${[...years].sort().reverse().map(y=>`<option ${y===year?"selected":""}>${y}</option>`).join("")}</select></label>
      <p class="ls-status" role="status">${esc(status)}</p>
      <section class="ls-panel ls-board"><h2>League standings ${rows.length?`<small>${rows.length} teams</small>`:""}</h2>
      ${rows.length?`<div class="ls-desktop">${wide}</div>${table(rows,max,true)}`:`<p role="status">${empty}</p>`}</section>
      ${rows.length?`<button class="ls-open" aria-haspopup="dialog">▦ &nbsp; View Full Standings <span>›</span></button>
      <dialog aria-labelledby="ls-title"><header><h2 id="ls-title">${year} · AA Standings</h2><button autofocus>Close</button></header>
      <p>Swipe or scroll sideways for more columns.</p><div tabindex="0" class="ls-scroll">${wide}</div></dialog>`:""}
      <div class="ls-lower">${comparison(rows,max)}
      <section class="ls-panel ls-notes"><h2>Standings notes</h2>
      <p>${rows.length?"Pittsburgh NABA · AA. Rankings and records follow the league snapshot.":"Only season-matched records are shown."}</p>
      ${rows.some(r=>r.diff!=null)?"<p>Run differential is runs scored minus runs allowed.</p>":""}
      ${extra(rows)}<div class="ls-actions"></div></section></div></div></div>`;
    root.querySelector(".ls-actions").append(actions);
    els.refreshLeagueStandingsBtn.hidden=true;
    if(detailsOpen)root.querySelector("details")?.setAttribute("open","");
    const selector=root.querySelector("select");
    if(focus)selector.focus({preventScroll:true});
    selector.onchange=()=>{
      manualYear=year=selector.value;
      if(browserRoutingEnabled())history.replaceState({...history.state,leagueYear:year},"");
      mount();
    };
    const dialog=root.querySelector("dialog");
    if(!dialog)return;
    root.querySelector(".ls-open").onclick=()=>{
      if(!browserRoutingEnabled())return dialog.showModal();
      history.pushState({...history.state,leagueYear:year,fullStandings:true},"");
      syncDialog();
    };
    dialog.querySelector("button").onclick=()=>history.state?.fullStandings?history.back():dialog.close();
    dialog.oncancel=e=>{e.preventDefault();dialog.querySelector("button").click();};
    syncDialog();
    dialog.querySelector(".ls-scroll").scrollTo(...offsets);
  }
  root.addEventListener("error",e=>window.MatchupImages.fallbackLogo(e.target),true);
  return {mount,syncDialog};
})();
