// Public /stats adapter. Keep the authenticated and player-focused surfaces intact.
const publicStats = (() => {
  const root = document.getElementById("publicStats");
  const views = { overview: "Overview", batting: "Batting", pitching: "Pitching", spray: "Spray Charts", leaders: "Lions All Time Leaders" };
  let tab = "overview";
  const archive = typeof lionsLeaders === "undefined" ? null : lionsLeaders;
  if (!archive) delete views.leaders;
  const heading = (title, detail = "") => `<div class="panel-heading"><h2>${title}</h2><small>${escapeHtml(detail)}</small></div>`;
  const empty = text => `<p class="note" role="status">${escapeHtml(text)}</p>`;
  const action = (key, title) => `<button class="text-action" data-stat-tab="${key}">${title} <span aria-hidden="true">→</span></button>`;
  const playerLink = (player, label = player.name, mode = "hitting") =>
    `<button class="st-player" data-stat-player="${escapeHtml(player.id)}" data-mode="${mode}">${escapeHtml(label)}</button>`;

  function shell() {
    root.innerHTML = `<div class="v8-wrap">
      <div class="title-row">
        <div><div class="kicker">Oakmont Lions / Baseball analytics</div>
          <h1 class="v8-page-heading">Statistics</h1>
          <p class="subtitle">Team performance, statistical leaders and hitting analysis.</p></div>
        <div class="filters"><label>Season<select data-filter="statsSeasonSelect"></select></label>
          <label>Game scope<select data-filter="statsGameTypeSelect"></select></label></div>
      </div>
      <nav aria-label="Statistics views" class="tabs">${Object.entries(views).map(([key,label]) =>
        `<button data-stat-tab="${key}">${label}</button>`).join("")}</nav>
      <div id="statsOverview"></div></div>`;
    root.addEventListener("change", event => {
      const select = els[event.target.dataset.filter];
      if (!select) return;
      select.value = event.target.value;
      select.dispatchEvent(new Event("change"));
      remember("replaceState");
    });
    let expandedLink=null;
    root.addEventListener("click",event=>{
      expandedLink=event.target.closest(".ms-expanded[open] [data-stat-player]");
    },true);
    root.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      const { statTab, statPlayer, mode } = button.dataset;
      if (statPlayer) {
        remember("replaceState");
        const expanded=expandedLink===button;
        expandedLink=null;
        if(expanded)history.replaceState({...history.state,expandedStats:true},"");
        publicRoster.rememberStats(statPlayer,button,{expanded,
          tab,season:statsSeasonFilter,scope:statsGameTypeFilter,
          batting:publicBatting.capture(),pitching:publicPitching.capture()
        });
        openPlayerStats(statPlayer, statsSeasonFilter, mode);
        window.scrollTo(0, 0);
      } else if (statTab) {
        if (statTab !== tab) {
          tab = statTab;
          remember("pushState");
        }
        statsSprayExpanded = false;
        renderStatsSurface();
        root.querySelector(".tabs [aria-current]").focus();
      }
    });
  }

  function remember(method, player = "", mode = "") {
    if (!browserRoutingEnabled()) return;
    const url = new URL(location.href);
    if (tab === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    history[method]({ view: "stats", season: statsSeasonFilter, scope: statsGameTypeFilter, player, mode }, "", url);
  }

  function restore() {
    if (isAdminMode()) return;
    const key = new URLSearchParams(location.search).get("tab");
    tab = Object.hasOwn(views, key) ? key : "overview";
    const saved = history.state || {};
    resetStatsViewFilters();
    if (saved.season && !new URLSearchParams(location.search).has("season")) { seasonSelections.add("stats"); statsSeasonFilter = saved.season; }
    statsGameTypeFilter = normalizeStatsGameTypeFilter(saved.scope || "all");
    const origin=publicRoster.queueReturn("stats");
    if(origin){
      const filters=origin.filters;
      tab=filters.tab;
      seasonSelections.add("stats");
      statsSeasonFilter=filters.season;
      statsGameTypeFilter=filters.scope;
      publicBatting.resume(filters.batting);
      publicPitching.resume(filters.pitching);
    }
    if (saved.player && canonicalRosterPlayerForId(saved.player)) {
      statsPlayerFocus = saved.player;
      statsMode = saved.mode || "hitting";
    }
    statsSprayExpanded = false;
  }

  function performance() {
    const { battingMetrics, pitchingMetrics, hitting, pitching, scopedGames } = renderStatsSnapshot(true);
    const group = (label, metrics, available) => `<div class="performance-group">
      <div class="group-label">${label}</div><div class="metrics">${metrics.map(({label,value,detail},i) =>
        `<div class="metric" title="${detail}"><strong>${available[i] ? value : "—"}</strong><span>${label === "H" ? "HITS" : label.toUpperCase()}</span></div>`).join("")}</div></div>`;
    const hasScore = scopedGames.some(g => g.score?.lions != null && (gameIsFinal(g) || g.events?.length || g.score.lions > 0));
    const scope = els.statsGameTypeSelect.selectedOptions[0].textContent;
    return `<section class="panel performance">${heading("Team performance", statsSeasonFilter+" season · "+scope)}
      <div class="performance-grid">${group("Batting",battingMetrics,[hitting.ab,hitting.pa,hasScore,hitting.pa])}
      ${group("Pitching",pitchingMetrics,[pitching.outs,pitching.outs,!scopedGames.some(g=>g.publicDetailsHeld)&&hasPitchingStats(pitching),scopedGames.some(gameIsFinal)])}</div></section>`;
  }

  function leaders(pitching, rows) {
    const categories = pitching
      ? [["ERA","era",formatEra,true],["W","wins"],["K","k"],["WHIP","whip",v => v.toFixed(2),true]]
      : [["AVG","avg",formatRate],["OPS","ops",formatRate],["RBI","rbi"],["H","h"]];
    const title = pitching ? "Pitching" : "Batting";
    const list = categories.map(([label,key,format = String,low = false]) => {
      const [first] = rankedStatLeaders(key==="wins" ? rows.filter(r=>r.stats.wins>0) : rows, row => row.stats[key], { lowWins: low, includeZero: low });
      return `<div class="st-leader-row"><span class="stat-label">${label}</span>
        ${first ? playerLink(first.player, first.player.name, pitching ? "pitching" : "hitting") : "<span>No qualifier</span>"}
        <strong>${first ? format(first.stats[key]) : "—"}</strong></div>`;
    });
    return `<section class="panel leader-panel">${heading(title+" leaders")}
      <div class="st-leader-list">${rows.length ? list.join("") : empty("No qualifying players yet.")}</div>
      ${action(title.toLowerCase(),"All "+title.toLowerCase()+" stats")}</section>`;
  }

  function spotlight(rows, period) {
    const { row, limitedSample } = playerSpotlightSelection(rows);
    if (!row) return empty("No recent batting lines available.");
    const { player, hit } = row;
    const number = escapeHtml(String(player.number ?? "").trim());
    return `<div class="spot-content"><h3>${number ? `<span>#${number}</span> ` : ""}${escapeHtml(player.name)}</h3>
      <p class="context">${period} · Top hitter by production score<br>
        ${limitedSample ? "Limited sample" : "Minimum "+PLAYER_SPOTLIGHT_MIN_PA+" plate appearances"}</p>
      <div class="spot-inline"><strong>${formatNullableRate(hit.avg, hit.ab > 0)} <small>AVG</small></strong><i></i>
        <strong>${formatNullableRate(hit.ops, hit.pa > 0)} <small>OPS</small></strong><i></i><strong>${hit.rbi} <small>RBI</small></strong></div>
      <button class="action" data-stat-player="${escapeHtml(player.id)}">View Player Profile <span aria-hidden="true">→</span></button></div>
      <div aria-hidden="true" class="jersey">${number}</div>`;
  }

  function hotBats(rows) {
    const hot = hotBatRows(rows);
    if (!hot.length) return empty("No recent batting lines available.");
    return `<table class="hot-table"><thead><tr><th>Player</th><th>AVG</th><th>OPS</th><th>RBI</th></tr></thead>
      <tbody>${hot.map(({player,hit}, i) => `<tr><td><span class="rank">0${i+1}</span>${playerLink(player,
        (String(player.number ?? "") ? "#"+player.number+" " : "")+player.name)}</td>
        <td>${formatNullableRate(hit.avg, hit.ab > 0)}</td><td>${formatNullableRate(hit.ops, hit.pa > 0)}</td><td>${hit.rbi}</td></tr>`).join("")}</tbody></table>
      <p class="note">Ranked by recent production score.${hot.some(r => r.hit.pa < PLAYER_SPOTLIGHT_MIN_PA) ? " Includes limited samples." : ""}</p>`;
  }

  function tendencies() {
    const {total, lanes} = renderStatsSprayDashboard(true);
    return `<section class="panel tendency">${heading("Team hitting tendencies",total ? total+" tracked balls in play" : "")}
      <div class="tendency-body"><img alt="" class="field" src="${els.statsSprayShell.querySelector("img").src}">
      <div>${total ? lanes.map((pct,i) => `<div class="direction"><span>${["Pull","Center","Opposite"][i]}</span>
        <strong>${pct}</strong><div class="track"><i style="width:${pct}"></i></div></div>`).join("") : empty("No tracked balls yet.")}
        ${action("spray","Explore Spray Chart")}</div></div></section>`;
  }

  function overview() {
    if (!statLeaderSeasonGames(statsSeasonFilter, statsGameTypeFilter).length) {
      return empty(publicHistoryStatus === "loading" ? "Loading statistics…" :
        publicHistoryStatus === "ready" ? "No recorded games for this selection." : "Statistics are currently unavailable for this selection.") + (archive?.callout || "");
    }
    const recent = recentHittingRowsForSpotlight();
    const count = recent[0]?.spotlightGameCount;
    const period = count ? "Last "+count+(count === 1 ? " game" : " games") : "";
    const { hitterRows, pitcherRows } = renderLeaders({
      overview: true, hittingRows: getSeasonHittingRows(), pitchingRows: getSeasonPitchingRows()
    });
    return `${performance()}<div class="middle">
      <section class="panel spotlight">${heading("Player spotlight")}${spotlight(recent,period)}</section>
      ${leaders(false,hitterRows)}${leaders(true,pitcherRows)}</div>
      ${archive?.callout || ""}
      <div class="lower"><section class="panel">${heading("Hot bats", period)}${hotBats(recent)}</section>${tendencies()}</div>`;
  }

  function prepare() {
    mobileStatistics.detach();
    const active = !isAdminMode() && !isPlayerFocusedStatsMode();
    root.hidden = !active;
    els.statsView.dataset.publicTab = active ? tab : "";
    if (!active) return false;
    if (!root.firstElementChild) shell();
    if (history.state?.player) remember("replaceState");
    if(!seasonSelections.has('stats')){
      const explicit=new URLSearchParams(location.search).get('season')
      if(explicit&&availableStatsSeasons().includes(explicit)){statsSeasonFilter=explicit;seasonSelections.add('stats')}
      else statsSeasonFilter=book26.season(state.games,seasonControl.current)
    }
    populateStatsSeasonSelect();
    populateStatsGameTypeSelect();
    root.querySelectorAll("[data-filter]").forEach(select => {
      const source = els[select.dataset.filter];
      select.innerHTML = source.innerHTML;
      select.value = source.value;
    });
    root.querySelectorAll(".tabs button").forEach(button => {
      if (button.dataset.statTab === tab) button.setAttribute("aria-current","page");
      else button.removeAttribute("aria-current");
    });
    statsMode = tab === "pitching" ? "pitching" : "hitting";
    const content = root.querySelector("#statsOverview");
    if(tab==='leaders'||(String(statsSeasonFilter)==='2026'&&state.games.some(g=>g.publicDetailsHeld))){
      const label=tab==='leaders'?'Career and single-season rankings are awaiting verification.':'2026 player stats are awaiting verification.'
      content.innerHTML='<section class="panel" id="releaseCoverage" role="status">'+heading(views[tab])+'<p>'+label+'</p></section>'+
       (tab==='overview'?performance()+(archive?.callout||''):'')
      publicRoster.restorePosition("stats",root)
      els.statsView.classList.remove("is-player-focused")
      els.statsSprayModal.hidden=true
      return true
    }
    content.innerHTML = tab === "overview" ? overview() : "";
    if (tab === "batting") publicBatting.mount(content, playerLink, empty);
    else if (tab === "pitching") publicPitching.mount(content, playerLink, empty);
    else if (tab === "leaders") archive.mount(content);
    else if (tab === "spray") publicSpray.mount(content);
    if(String(statsSeasonFilter)==='2026'&&state.games.some(g=>g.scorebook26)){
      const games=statsGamesForSeason('2026',statsGameTypeFilter)
      const count=(key,scope)=>games.filter(g=>Object.keys(g[key]||{}).length||g.events?.some(e=>e.scope===scope)).length
      content.insertAdjacentHTML('afterbegin','<p class="note" role="status" id="bookCoverage">2026 Scorebook · Listed players only · Batting in '+count('hittingStatEdits','offense')+' of '+games.length+' games · Pitching in '+count('pitchingStatEdits','defense')+' of '+games.length+' games. Team scores include all finals.</p>')
    }
    publicRoster.restorePosition("stats",root);
    els.statsView.classList.remove("is-player-focused");
    els.statsSprayModal.hidden = true;
    return true;
  }

  return { prepare, restore, gameDetail() { tab = "batting"; },
    leave() { mobileStatistics.detach(); root.querySelector("#statsOverview")?.replaceChildren(); publicBatting.reset(); publicPitching.reset(); tab = "overview"; statsSprayExpanded = false; els.statsSprayModal.hidden = true; } };
})();
