// Presentation and table state shared by the public statistical views.
function createPublicAnalytics(config) {
  const {title,mode,columns,presets,categories,quickColumns,value,formatted,initial,profile} = config;
  const area = title.toLowerCase();
  const low = key => config.ascending?.includes(key) || false;
  const defaults = () => ({mode:"quick",quickPreset:"Standard",preset:"Standard",key:initial,desc:!low(initial),query:"",qualified:false,pitchersOnly:title==="Pitching"});
  let ui = defaults();
  const number = player => String(player.number ?? "").trim().replace(/^#+/,"");
  const identity = player => (number(player) ? "#"+number(player)+" " : "")+player.name;
  function keys() {
    if (!mobileStatistics.isPhone()) return presets[ui.preset].split(" ");
    if (ui.mode==="full") return presets["All Stats"].split(" ");
    return (quickColumns[ui.quickPreset] || quickColumns.Standard).split(" ");
  }
  function validateSort() {
    if (ui.key!=="name" && !keys().includes(ui.key)) {
      ui.key = keys()[0];
      ui.desc = !low(ui.key);
    }
  }

  function sorted(rows) {
    const query = ui.query.trim().toLowerCase();
    return rows.filter(row => (!ui.pitchersOnly || row.gp>0 || hasPitchingStats(row.pit)) && (!ui.qualified || row.eligible) && identity(row.player).toLowerCase().includes(query))
      .sort((a,b) => {
        const x = value(a,ui.key), y = value(b,ui.key);
        if (x == null || y == null) return Number(x == null)-Number(y == null);
        if (low(ui.key) && a.eligible!==b.eligible) return a.eligible ? -1 : 1;
        return (ui.desc ? -1 : 1)*(typeof x === "string" ? x.localeCompare(y) : x-y);
      });
  }

  function cards(rows) {
    const eligible = rows.filter(row => row.eligible);
    return Object.entries(categories).map(([key,label]) => {
      const ranked = rankedStatLeaders(key==="wins" ? eligible.filter(row=>value(row,key)>0) : eligible, row => value(row,key), {lowWins:low(key),includeZero:low(key)});
      const first = ranked[0];
      return `<button class="ba-card" data-leader="${key}" ${first ? "" : "disabled"}>
        <span class="ba-title">${label}</span>
        ${first ? `<span class="ba-name">${escapeHtml(first.player.name)}</span>
          <strong class="ba-value">${formatted(first,key)}</strong>
          ${ranked.slice(1).map((row,i) => `<span class="ba-rank"><span>${i+2}. ${escapeHtml(row.player.name)}</span>
            <strong>${formatted(row,key)}</strong></span>`).join("")}`
          : `<span class="ba-name">${key==="wins"?"No qualifying wins recorded":"No qualifying players"}</span>`}</button>`;
    }).join("");
  }

  function banner(team) {
    return `<section class="ba-banner"><div><h2 class="ba-title">Team ${title} Profile</h2>
      <p>Oakmont Lions ${config.description} performance</p></div>
      ${profile.map(key => `<div><strong>${formatted(team,key)}</strong>
        <span>${key==="wins" ? "WINS" : key==="h" ? "HITS" : key==="runs" ? "RUNS" : columns[key][0]}</span></div>`).join("")}</section>`;
  }

  function exportVisible(rows,full=false) {
    const fields = full ? presets["All Stats"].split(" ") : keys();
    const csv = [["Number","Player",...fields.map(k=>columns[k][0])],...rows.map(row =>
      [number(row.player),row.player.name,...fields.map(k=>formatted(row,k))])]
      .map(line => line.map(v => '"' + String(v).replace(/^[=+\-\x40\t\r]/,"'$&").replaceAll('"','""') + '"').join(",")).join("\r\n");
    const suffix = mode==="hitting" ? ui.preset+"-players" : area+"-"+(full ? "stats" : ui.preset+"-players");
    downloadTextFile(`oakmont-lions-${statsSeasonFilter}-${statsGameTypeFilter}-${suffix}.csv`,csv,"text/csv;charset=utf-8");
  }

  function grid(rows,team,playerLink) {
    const fields = keys();
    const cells = row => fields.map(key => `<td class="${key===ui.key?"ba-active":""}">${formatted(row,key)}</td>`).join("");
    return `<thead><tr>${["name",...fields].map(key => {
      const [label,description] = columns[key] || ["Player","Player name"];
      const order = key===ui.key ? (ui.desc ? "descending" : "ascending") : "none";
      return `<th scope="col" aria-sort="${order}"><button data-sort="${key}" title="${escapeHtml(description)}">${label}${key===ui.key?(ui.desc?" ↓":" ↑"):""}</button></th>`;
    }).join("")}</tr></thead><tbody>${rows.map(row =>
      `<tr><th scope="row">${playerLink(row.player,identity(row.player),mode)}</th>${cells(row)}</tr>`).join("")}</tbody>
      <tfoot><tr><th scope="row">Full team</th>${cells(team)}</tr></tfoot>`;
  }
  function mount(host,playerLink,empty) {
    const games = statLeaderSeasonGames(statsSeasonFilter,statsGameTypeFilter);
    const {rows,team,options,minimum,available} = config.season(games);
    if (!options.some(g=>g.id===config.gameId)) config.gameId = "all";
    const status = publicHistoryStatus === "loading" ? `Loading ${area} statistics…` :
      publicHistoryStatus === "ready" ? `No recorded ${area} statistics for this selection.` : `${title} statistics unavailable for this selection.`;
    host.innerHTML = `<div id="${area}Analytics">${banner(team)}
      ${available ? "" : empty(games.length ? "No recorded "+area+" statistics for this selection." : status)}
      <section class="ba-cards" aria-label="${title} leaders">${cards(rows)}</section>
      <div class="ba-line ba-heading"><h2 class="ba-title" tabindex="-1">Player ${title} Statistics</h2></div>
      <div class="ba-line ba-filters">
        <input type="search" aria-label="Search players by name or number" placeholder="Search players…">
        <select aria-label="Game for player rows"><option value="all">All games in scope</option>
          ${options.map(g=>`<option value="${escapeHtml(g.id)}">${escapeHtml(statsGameOptionLabel(g))}</option>`).join("")}</select>
        <label>Show <select id="batQual">${title==="Pitching"?'<option value="pitchers">Pitchers Only</option>':""}<option value="all">All Players</option><option value="qualified">Qualified Players</option></select></label>
      </div>
      <div class="ba-line ba-presets"><div class="ba-group" aria-label="Column presets" role="group">
        ${Object.keys(presets).map(name=>`<button data-preset="${name}">${name}</button>`).join("")}</div>
        <div class="ba-group ba-actions" role="group" aria-label="Table actions">
          <button type="button" id="batVisible" aria-label="Export visible CSV" title="Export filtered rows and visible columns"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Visible CSV</button>
          <button type="button" id="batFull" aria-label="Export full team CSV" title="Export full team CSV"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Full team CSV</button>
          <button type="button" id="batDefinitions" aria-label="Stat definitions" title="Stat definitions"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v2"/></svg></button>
        </div>
      </div>
      <div class="ms-panel"><div class="ba-scroll" role="region" aria-label="Player ${area} statistics" tabindex="0"><table aria-label="Player ${area} statistics"></table></div>
      <p class="note" role="status"></p></div>
      <dialog aria-labelledby="batGlossary"><form method="dialog"><button>Close</button></form><h2 id="batGlossary">Stat definitions</h2>
        <p>Season leaders require a ${config.line} and participation in ${minimum || 1} game(s) in this scope. Single-game rows show participants. ${config.note || ""}</p>
        <dl>${Object.values(columns).map(([k,d])=>`<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl></dialog>
      </div>`;
    const root = host.firstElementChild;
    const find = selector=>root.querySelector(selector);
    const search = find("input"), qual = find("#batQual"), game = find("select");
    const scroll = find(".ba-scroll");
    let visible;
    let pool;
    function loadRows() {
      const selected = options.find(g=>g.id===config.gameId);
      pool = selected ? config.gameRows(selected) : rows;
    }
    const syncMobile = mobileStatistics.attach({
      root, title, presets:Object.keys(quickColumns).filter(name=>name!=="All Stats"), read:()=>ui,
      definitions:find("#batGlossary").closest("dialog"), game, qualification:qual,
      scope:els.statsGameTypeSelect.selectedOptions[0].textContent,
      update({game:gameId,...changes}) {
        Object.assign(ui,changes);
        if (gameId !== undefined) { config.gameId = gameId; loadRows(); }
        refresh();
        if (changes.quickPreset || changes.mode) scroll.scrollLeft = 0;
      }
    });
    function refresh() {
      validateSort();
      visible = games.length ? sorted(pool) : [];
      search.value = ui.query;
      qual.value = ui.pitchersOnly ? "pitchers" : ui.qualified ? "qualified" : "all";
      game.value = config.gameId;
      root.querySelectorAll("[data-preset]").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.preset===ui.preset)));
      find("table").innerHTML = grid(visible,team,playerLink);
      syncMobile(visible.length);
      if (mobileStatistics.isPhone()) {
        find("table").querySelectorAll("[data-stat-player]").forEach((button,i)=>{
          const {player} = visible[i];
          button.title = identity(player);
          button.setAttribute("aria-label",identity(player));
          button.innerHTML = (number(player) ? '<span>#'+escapeHtml(number(player))+' </span>' : '')+escapeHtml(player.name);
        });
      }
      find("#batVisible").disabled = !visible.length;
      find("#batFull").disabled = !available;
      find(".ba-scroll + p").textContent = (visible.length ? visible.length+" of "+pool.length+" players." : "No matching players.")+
        " Full team totals and full CSV cover the selected season and scope. Visible CSV includes only displayed player rows and columns.";
    }
    search.oninput = () => { ui.query = search.value; refresh(); };
    qual.onchange = () => { ui.pitchersOnly = qual.value==="pitchers"; ui.qualified = qual.value==="qualified"; refresh(); };
    game.onchange = () => { config.gameId = game.value; loadRows(); refresh(); };
    find("#batDefinitions").onclick = () => find("#batGlossary").closest("dialog").showModal();
    find("#batVisible").onclick = () => exportVisible(visible);
    find("#batFull").onclick = () => mode==="hitting" ? exportStatsTable(mode,true) : exportVisible(rows,true);
    root.addEventListener("click",event => {
      const button = event.target.closest("button");
      if (!button) return;
      const {sort,preset,leader} = button.dataset;
      if (leader) {
        ui = {...defaults(),mode:quickColumns.Standard.split(" ").includes(leader) ? ui.mode : "full",key:leader,desc:!low(leader),qualified:true,pitchersOnly:false};
        config.gameId = "all";
        loadRows();
      } else if (preset) {
        ui.preset = preset;
      } else if (sort) {
        ui.desc = sort===ui.key ? !ui.desc : sort!=="name" && !low(sort);
        ui.key = sort;
      } else return;
      refresh();
      scroll.scrollTop = 0;
      if (preset) scroll.scrollLeft = 0;
      if (leader || sort) {
        const active = find('th[aria-sort]:not([aria-sort="none"]) button');
        active.focus({preventScroll:true});
        active.scrollIntoView({block:"nearest",inline:"center"});
      }
    });
    loadRows();
    refresh();
  }
  return {mount,formatted,columns,
    capture(){return {ui:{...ui},game:config.gameId}},
    resume(saved){ui={...saved.ui};config.gameId=saved.game},
    unavailable:config.unavailable,reset(){ui = defaults();}};
}
