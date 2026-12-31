// Public presentation only. The legacy controls still own navigation, sharing and permissions.
const publicBoxScore = (() => {
  const root = document.getElementById("publicBoxScore");
  const esc = value => escapeHtml(String(value ?? ""));
  const known = value => value != null && String(value).trim() !== "" && Number.isFinite(Number(value));
  const short = (team, game) => window.MatchupImages.displayBrand(team.name,team.key).shortName;
  const mobile = matchMedia("(max-width: 800px)");
  let model, pitching = false, wide = false, scroll = 0;
  const button = (id, label, attrs = "") => `<button type="button" data-bs="${id}" ${attrs}>${label}</button>`;
  const score = (game, key) => (gameIsFinal(game) || game.status === "active") && known(game.score?.[key])
    ? esc(game.score[key]) : "—";

  // A reduced empty array and a blank manual field can both produce a numeric zero.
  // Inspect presence separately; never change the line produced by the engine.
  function lineTable({game, innings, lineScores, teams, selectedTeam, pitchingRows, detached=false}) {
    const notes = new Set();
    const rows = lineScores.map((line, index) => {
      if(detached){
        if(line.cells.includes("X"))notes.add("X Home did not bat");
        if(line.cells.includes("—"))notes.add("— Unknown");
        return '<tr><th scope="row">'+esc(short(line,game))+'</th>'+[...line.cells,line.runs,line.hits,line.errors].map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>';
      }
      const edit = boxScoreLineEditForTeam(game, line.key) || {};
      const events = boxScoreBattingEvents(game, line);
      const raw = events.filter(event => !event.manualStatEdit).concat(boxScoreScoringSteals(game, line));
      const runs = known(edit.runs ?? edit.totalRuns) ? line.runs : score(game, line.key);
      const manualBat=game.manualRecord?.stats?.[line.key]?.bat;
      const hits = known(edit.hits)?line.hits:manualBat?.length
        ? (manualBat.every(r=>known(r.values.h))?manualBat.reduce((n,r)=>n+Number(r.values.h),0):"—")
        : events.length?line.hits:"—";
      const errors = known(edit.errors) || line.errors || (game.events || []).some(e =>
        e.scope === (line.key === "lions" ? "defense" : "offense") && e.errorOnPlay === false) ? line.errors : "—";
      const reviewed = innings.length===7 && inningView.line(game);
      const cells = innings.map(i => {
        if (reviewed) return reviewed[line.key][i-1];
        if(line.confirmedSkip===i)return "X";
        const half=game.manualRecord?.line?.rows?.[line.key]?.halves?.[i-1];
        if(half?.state==="skipped")return "X";
        if(half?.state==="played")return half.runs;
        const plays = (game.manualRecord?(game.events||[]).filter(e=>e.scope===(line.key==="lions"?"offense":"defense")):raw).filter(e => Number(e.inning) === i);
        if(game.manualRecord)return plays.length&&plays.every(e=>known(e.runs))?plays.reduce((n,e)=>n+Number(e.runs),0):"—";
        if (known(edit.runsByInning?.[i]) || (plays.length && plays.every(e => known(e.runs)))) return line.runsByInning[i];
        if (!gameIsFinal(game) && game.status === "active" && (i > game.inning ||
          (i === Number(game.inning) && game.half === "top" && line.side === "home"))) return "X";
        return "—";
      });
      if ([...cells, runs, hits, errors].includes("—")) notes.add("— Unavailable or unverified");
      if (cells.includes("X")) notes.add(gameIsFinal(game)?"X Home did not bat":"X Not yet played");
      if (known(runs) && known(game.score?.[line.key]) && Number(runs) !== Number(game.score[line.key]))
        notes.add("Line runs differ from scoreboard");
      if (known(runs) && cells.some(known) && cells.reduce((sum,v) => sum + (Number(v)||0),0) !== Number(runs))
        notes.add("Inning detail incomplete or inconsistent with runs");
      if (gameIsFinal(game)) {
        const opposing = teams[1-index];
        const pitchers = selectedTeam === opposing ? pitchingRows : boxScorePitchingRows(game, opposing);
        if (pitchers.length && (hits === "—" ? pitchers.some(p => p.h > 0) :
          pitchers.reduce((sum,p) => sum + Number(p.h),0) !== Number(hits)))
          notes.add("Hits and pitching detail could not be reconciled");
      }
      return `<tr><th scope="row" title="${esc(line.name)}">${esc(short(line,game))}</th>${[...cells,runs,hits,errors].map(v=>v==="X"&&gameIsFinal(game)?'<td aria-label="X, home team did not bat">X</td>':`<td>${v}</td>`).join("")}</tr>`;
    });
    return `<section class="bs-panel bs-line"><h2>Line Score</h2>
      <div class="bs-scroll" tabindex="0" role="region" aria-label="Innings and totals"><table aria-label="Line score">
      <thead><tr>${["Team",...innings,"R","H","E"].map(v=>`<th scope="col">${v}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody></table></div><small>${[...notes].join(" · ")}</small></section>`;
  }

  function hero({game,teams}) {
    const { displayBrand, logoMarkup} = window.MatchupImages;
    const club = displayBrand("Oakmont Lions","lions");
    const rival = displayBrand(game.opponent,"opponent");
    function side(team, position) {
      const brand = team.key === "lions" ? club : rival;
      return `<div class="bs-side gd-team-surface ${team.key}" title="${esc(team.name)}">
        ${logoMarkup(brand,position)}<div>${esc(brand.shortName || team.name)}<small>${team.side}</small></div></div>`;
    }
    const meta = [gameLocationLabel(game),formatGameDateWithYear(game.date)].filter(Boolean).join(" · ");
    return `<section class="bs-hero" aria-label="Game result" style="${matchupTints(club,rival)}">
      ${side(teams[0],"left")}<div class="bs-score"><small>${esc(["pending","unconfirmed","canceled"].includes(scheduleState(game)) ? scheduleStatusText(game) : gameStatusLabel(game))}</small>
      ${gameIsFinal(game) || game.status === "active" ? teams.map(t=>`<b data-tone="${resultTone(game,t.key)}">${score(game,t.key)}</b>`).join("<span>–</span>") : "VS"}</div>
      ${side(teams[1],"right")}${meta ? `<footer>${esc(meta)}</footer>` : ""}</section>`;
  }

  function awards(stars) {
    if (!stars.length) return "";
    return `<section class="bs-panel bs-stars"><h2>3 Stars of the Game</h2><small>Based on recorded performances. Opponent records may be incomplete.</small><ol>${stars.map((star,i)=>{
      const brand=window.MatchupImages.displayBrand(star.teamName,star.key.startsWith("lions:")?"lions":"opponent");
      return `<li style="--award-tint:${esc(brand.atmosphere)}"><b>${i+1}</b><div><strong>${esc(star.name)}</strong><small>${esc([brand.shortName,star.position,star.typeLabel].filter(Boolean).join(" · "))}</small></div>
      <span>${esc(star.summary)}</span>${brand.logo?`<img alt="" src="${esc(brand.logo)}">`:""}</li>`;}).join("")}</ol></section>`;
  }

  // Preserve the engine’s position markup and all numeric cells.
  function uniform(row) {
    const {number,name} = parseBoxScoreDisplayName(row.name);
    return number ? '<b class="bs-number">'+esc(number)+'</b> '+esc(name) : esc(name);
  }

  function stats() {
    if(model.game.publicDetailsHeld)return '<p role="status">Player statistics unavailable for this game.</p>';
    const {teams,selectedTeam,battingRows,battingColumns,pitchingRows} = model;
    const compact = mobile.matches && !wide;
    const cols = compact ? battingColumns.filter(c=>["player","ab","r","h","rbi","bb","so"].includes(c.key)) : battingColumns;
    const rows = pitching ? pitchingRows : battingRows;
    const title = esc(selectedTeam.name) + (pitching ? " pitching" : " batting");
    const control = (key,text,active)=>button(key,text,`aria-pressed="${active}"`);
    const table = () => pitching
      ? `<thead><tr><th>Pitcher</th><th>IP</th><th>H</th><th>R</th><th>ER</th><th>BB</th><th>SO</th></tr></thead>
        <tbody>${rows.map(r=>renderBoxScorePitchingRow(r).replace(/(<td[^>]*>)[^<]*/,(_,tag)=>tag+uniform(r)+" ")).join("")}</tbody>`
      : `<thead>${renderBoxScoreBattingHeader(cols)}</thead><tbody>${rows.map(r=>renderBoxScoreBattingRow(r,cols).replace(/(<td[^>]*>)[^<]*/,(_,tag)=>tag+uniform(r)+" ")).join("")}</tbody>
        <tfoot>${renderBoxScoreBattingTotalsRow(rows,cols)}</tfoot>`;
    return `<h2>Game Stats</h2><div class="bs-controls">
      <div>${["lions","opponent"].map(key=>control(key,esc(short(teams.find(t=>t.key===key),model.game)),selectedTeam.key===key)).join("")}</div>
      <div>${control("bat","Batting",!pitching)}${control("pitch","Pitching",pitching)}</div></div>
      ${rows.length ? `<div class="bs-caption"><span>${title}${!pitching && !compact && mobile.matches ? " · Swipe for more →" : ""}</span>
      ${pitching ? "" : button("wide",wide?"Compact view":"View all columns",'class="bs-mobile"')}</div>
      <div class="bs-scroll" tabindex="0" role="region" aria-label="${title}"><table class="${pitching||compact?"bs-short":""}" aria-label="${title}">${table()}</table></div>`
      : `<p role="status">${title} details unavailable.</p>`}
      ${button("more","Open game statistics")}`;
  }

  function options(games, game) {
    const labels = games.map(g=>[formatGameDateWithYear(g.date),formatGameTimeDisplay(g.time),boxScoreTeams(g).map(t=>short(t,g)).join(" @ ")].filter(Boolean).join(" · "));
    const counts = new Map();
    labels.forEach(label=>counts.set(label,(counts.get(label)||0)+1));
    return games.map((g,i)=>`<option value="${esc(g.id)}" ${g.id===game.id?"selected":""}>${esc(labels[i])}${counts.get(labels[i])>1?" · "+esc(g.id):""}</option>`).join("");
  }

  function visibility(on) {
    root.hidden = !on;
    root.parentElement.classList.toggle("bs-public",on);
    if (!on) { model = null; root.replaceChildren(); }
  }

  function mount(next) {
    if (next?.game.id !== model?.game.id) pitching = wide = false;
    model = next;
    const back = button("back","‹ "+esc(boxScoreReturnView==="archive"?"Game Archive":boxScoreReturnLabel()));
    if (!model) {
      root.innerHTML = `<div class="v8-wrap"><h1>Box Score</h1>${back}<p>No games saved yet.</p></div>`;
      return;
    }
    const {game,games,stars} = model;
    const nav = (key,symbol,btn)=>button(key,symbol,`aria-label="${key} game" ${btn.disabled?"disabled":""}`);
    root.innerHTML = `<div class="v8-wrap"><div class="bs-head">
      <h1>Box Score</h1>${back}${button("overview","‹ Game overview")}
      <small>${esc(formatGameDateWithYear(game.date))}</small>
      <div class="bs-picker">${nav("Previous","‹",els.boxScorePrevGameBtn)}
      <select title="${esc(game.opponent)} · ${esc(formatGameDateWithYear(game.date))}" aria-label="Select game" data-bs="game">${options(games,game)}</select>${nav("Next","›",els.boxScoreNextGameBtn)}</div>
      ${button("share","↥ Share")}</div>
      <div aria-live="polite">${hero(model)}</div>
      ${lineTable(model)}${game.publicDetailsHeld?"<p class=held role=status>Player statistics unavailable for this game.</p>":awards(stars)+button("full","View Full Stats ›")}
      <section class="bs-panel bs-stats">${stats()}</section></div>`;
    root.classList.toggle("bs-full", history.state?.boxFull === game.id);
  }

  const focus = key => root.querySelector(`[data-bs="${key}"]`)?.focus({preventScroll:true});
  function syncView() {
    if (!model) return;
    const full = history.state?.boxFull === model.game.id;
    root.classList.toggle("bs-full",full);
    focus(full?"overview":"full");
    window.scrollTo({top:full?0:scroll,behavior:"instant"});
  }
  root.addEventListener("error",e=>window.MatchupImages.fallbackLogo(e.target),true);
  root.addEventListener("change",e=>{
    if (e.target.dataset.bs !== "game") return;
    boxScoreGameId = e.target.value;
    renderBoxScore();
    focus("game");
  });
  root.addEventListener("click",e=>{
    const key = e.target.closest("button")?.dataset.bs;
    if (!key) return;
    switch (key) {
      case "back": return els.boxScoreBackBtn.click();
      case "share": return els.boxScoreMobileShareBtn.click();
      case "more": return els.boxScoreMobileStatsBtn.click();
      case "Previous": case "Next":
        navigateBoxScoreGame(key.toLowerCase());
        return focus(root.querySelector(`[data-bs="${key}"]`)?.disabled?"game":key);
      case "full":
        pitching = wide = false;
        root.querySelector(".bs-stats").innerHTML = stats();
        scroll = window.scrollY;
        history.pushState({...history.state,boxFull:model.game.id},"");
        return syncView();
      case "overview": return history.back();
      case "lions": case "opponent":
        boxScoreTeam = key;
        renderBoxScore();
        return focus(key);
      case "wide": wide = !wide; break;
      default: pitching = key === "pitch";
    }
    root.querySelector(".bs-stats").innerHTML = stats();
    focus(key);
  });
  mobile.addEventListener("change",()=>{ if (model) root.querySelector(".bs-stats").innerHTML = stats(); });
  // Explicit detached input only. Public mount never fetches private drafts.
  function previewLine(game,line){
    const view=scoreLineProjection(game,line);
    return lineTable({game,innings:view.innings,lineScores:view.rows,detached:true});
  }
  return {visibility,mount,syncView,previewLine};
})();
