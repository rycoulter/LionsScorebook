// Shared season and phase live in app.js. Only these list filters are page local.
const scheduleObserver = createMatchupObserver();
const scheduleList = { status: "all", month: "", scope: "" };

function scheduleState(game) {
  if (gameIsFinal(game)) return "completed";
  if (/^cancell?ed$/i.test(game.status) || game.cancelledAt || game.canceledAt) return "canceled";
  if (gameIsPostponed(game)) return "postponed";
  if (gameLifecycle(game) === "active") return "active";
  if (game.status && !["scheduled", "rescheduled"].includes(game.status)) return "unconfirmed";
  return game.date >= todayValue() ? "upcoming" : "pending";
}

function scheduleStatusText(game) {
  return { completed: "Final", canceled: "Canceled", postponed: "Postponed", active: gameStatusLabel(game),
    pending: "Result pending", unconfirmed: "Unconfirmed",
    upcoming: formatGameTimeDisplay(game.time) || "Time TBD" }[scheduleState(game)];
}

function scheduleStartOrder(a,b) {
  return a.date.localeCompare(b.date) || (gameStartMinutes(a) ?? 1440) - (gameStartMinutes(b) ?? 1440);
}

function scheduleNextGames(games) {
  return games.filter(game => scheduleState(game) === "upcoming" &&
    !/^(?:tbd|tba|opponent|unknown|to be determined)?$/i.test(String(game.opponent || "").trim())).slice(0,3);
}

function scheduleVenue(game) {
  return gameLocationLabel(game) || gameLocationAddress(game) || "Field TBD";
}

function scheduleMini(game) {
  const { displayBrand, logoMarkup } = window.MatchupImages;
  const club = displayBrand("Lions","lions");
  const rival = displayBrand(game.opponent,"opponent");
  const side = lionsSide(game) === "away" ? "@" : "VS";
  return `<button type="button" data-gd-details="${escapeHtml(game.id)}" class="gd-match sc-mini" style="${matchupTints(club,rival)}">
    <span aria-hidden="true" class="gd-cloud"></span><span aria-hidden="true" class="gd-cloud gd-rival"></span>
    <span aria-hidden="true" class="gd-shade"></span>
    <span class="sc-pair">
      <span>${logoMarkup(club)} Lions</span><b>${side}</b>
      <span>${logoMarkup(rival,"right")} ${escapeHtml(rival.shortName)}</span>
    </span>
    <span class="sc-mini-meta"><span>${escapeHtml(formatGameDateDisplay(game.date))} · ${escapeHtml(scheduleStatusText(game))}</span>
      <span>${escapeHtml(scheduleVenue(game))} ›</span></span></button>`;
}

function scheduleFeature(games, finals, next) {
  if (!games.length) return `<section class="sc-summary"><div><h2>${publicHistoryStatus!=="ready"?(publicHistoryStatus==="loading"?"Checking schedule":"Schedule unavailable"):gameFilter === "postseason" ? "Postseason Schedule" : "Schedule Coming Soon"}</h2>
    <p>${publicHistoryStatus!=="ready"?(publicHistoryStatus==="loading"?"Checking schedule…":"Schedule unavailable. Try again later."):gameFilter==="postseason" ? "Postseason matchups will appear here once the league confirms the bracket." : "Games will appear here when the schedule is published."}</p></div></section>`;
  const {wins, losses, ties} = seasonRecord(finals);
  const record = finals.length ? [wins, losses, ...(ties ? [ties] : [])].join("–") : "";
  const [game, ...deck] = next;
  if (!game) {
    const complete = finals.length && games.every(g => hasFinalScore(g) || scheduleState(g) === "canceled");
    if (!complete) return "";
    const finished = Number(scheduleSeasonFilter) < publicSeasonYear() || (seasonControl.current ? Number(scheduleSeasonFilter)===publicSeasonYear() && seasonControl.current.phase==="completed" : homeIsOffseasonLayout());
    return `<section class="sc-summary"><div><h2>${gameFilter === "postseason" ? "Postseason" : "Season"} ${finished ? "Complete" : "To Date"}</h2>
      <p>Explore completed games and box scores below.</p></div><strong>${record}</strong></section>`;
  }
  const id = window.MatchupImages.teamBrand(game.opponent).id;
  const row = gameFilter === "regular" && leagueStandingsSeason === scheduleSeasonFilter && id &&
    leagueStandingsRows.find(item => window.MatchupImages.teamBrand(item.teamName).id === id);
  const opponentRecord = row && row.recordAvailable !== false ? row.record : "";
  return `<div class="sc-feature">${renderHeadToHead(game, { record, opponentRecord, schedule:true })}
    ${deck.length ? `<section class="sc-deck"><h2 class="gd-status">On Deck</h2>${deck.map(scheduleMini).join("")}</section>` : ""}</div>`;
}

function scheduleRow(game, next, compact = false) {
  const { displayBrand, logoMarkup } = window.MatchupImages;
  const team = displayBrand(game.opponent,"opponent");
  const home = lionsSide(game) === "home";
  const id = escapeHtml(game.id);
  const date = formatGameDateDisplay(game.date);
  const final = gameIsFinal(game);
  const scored = hasFinalScore(game);
  const result = scored ? gameDayResult(game) : null;
  const action = final ? "Box Score" : "Game Details";
  const extra = !compact && final && (gameIsPostseason(game) || highlightCountForGame(game.id));
  return `<div class="sc-row${next === game ? " sc-next" : ""}">
    <time datetime="${escapeHtml(game.date)}">${escapeHtml(compact ? formatShortMonthDay(game.date) : date)}</time>
    <div class="sc-team"><span>${logoMarkup(team)}</span><div><strong>${escapeHtml(team.shortName)}</strong>
      <small>${home ? "vs · Home" : "@ · Away"}</small></div></div>
    <div class="sc-field">${escapeHtml(scheduleVenue(game))}</div>
    <div class="sc-result">${result ? `<small data-result="${result.result}" aria-label="${result.label}">${result.result}</small> ${game.score.lions}–${game.score.opponent}` : escapeHtml(scheduleStatusText(game))}</div>
    <div class="sc-actions"><button type="button" ${final ? "data-sc-box" : "data-gd-details"}="${id}"
      aria-label="${escapeHtml([action,team.name,date,formatGameTimeDisplay(game.time)].join(" "))}"><span>${action} →</span></button>
      ${extra ? `<button type="button" data-gd-details="${id}" aria-label="More game options for ${escapeHtml(team.name)}">•••</button>` : ""}</div>
  </div>`;
}

function scheduleMonthLabel(key) {
  return new Date(key + "-01T12:00:00").toLocaleDateString("en-US", { month:"long", year:"numeric" });
}

function publicScheduleList(games,next) {
  const months = [...new Set(games.map(g => g.date.slice(0,7)))];
  if (!months.includes(scheduleList.month)) scheduleList.month = "";
  const groups = months.filter(m => !scheduleList.month || scheduleList.month === m).map(month => {
    const rows = games.filter(game => game.date.startsWith(month) &&
      (scheduleList.status === "all" || scheduleState(game) === scheduleList.status));
    if (!rows.length) return "";
    return `<section class="sc-month"><h3>${escapeHtml(scheduleMonthLabel(month))}</h3>
      <div class="sc-row sc-labels" aria-hidden="true"><span>Date</span><span>Opponent</span><span>Location</span><span>Result / Time</span><span>Details</span></div>
      ${rows.map(game => scheduleRow(game,next)).join("")}</section>`;
  }).join("");
  return `<div class="sc-line"><div class="sc-buttons">${[["all","All Games"],["upcoming","Upcoming"],["completed","Completed"]].map(([key,label]) =>
    `<button type="button" data-sc-status="${key}" aria-pressed="${scheduleList.status === key}">${label}</button>`).join("")}</div>
    <select aria-label="Filter by month" id="scMonth"><option value="">All Months</option>
    ${months.map(m => `<option value="${escapeHtml(m)}" ${scheduleList.month === m ? "selected" : ""}>${escapeHtml(scheduleMonthLabel(m))}</option>`).join("")}</select></div>
    ${groups || '<p role="status" class="sc-summary">No games match these filters.</p>'}`;
}

// Use the same boundary as the V2 phone rows. Keep these choices local to
// each season and competition so rotation never changes the desktop filters.
const phoneSchedule = typeof matchMedia === "function" && matchMedia("(max-width:600px)");
const phoneChoices = new Map();

function mobileScheduleDefaults(games, next) {
  const settled = games.every(g => gameIsFinal(g) || scheduleState(g) === "canceled");
  const lastFinal = games.findLast(gameIsFinal);
  const complete = settled && Boolean(lastFinal);
  const anchor = next || (complete ? lastFinal : games.at(-1));
  return {
    view: next ? "center" : "full",
    layout: "list",
    status: complete && games.every(gameIsFinal) ? "completed" : "all",
    month: anchor?.date.slice(0,7) || ""
  };
}

function scheduleButtons(field, current, options, label) {
  return `<div class="sc-buttons sc-segments" role="group" aria-label="${label}">${options.map(([key,text]) =>
    `<button type="button" data-sc-${field}="${key}" aria-pressed="${current === key}">${text}</button>`).join("")}</div>`;
}

function phoneGameCenter(games,next) {
  const finals = games.filter(hasFinalScore);
  const recent = finals.slice(-3).reverse();
  return `${scheduleFeature(games,finals,next)}
    ${recent.length ? `<section class="sc-recent"><h2 class="gd-status">Recent Results</h2>
      <div class="sc-month">${recent.map(g => scheduleRow(g,null,true)).join("")}</div></section>` : ""}
    ${!next.length && !recent.length ? '<p class="sc-summary">No confirmed matchups or results yet.</p>' : ""}
    <button class="sc-browse" type="button" data-sc-view="full">View Full Schedule <span aria-hidden="true">›</span></button>`;
}

let selectedScheduleDate = "";

function calendarGame(game, compact) {
  const {displayBrand, logoMarkup} = window.MatchupImages;
  const team = displayBrand(game.opponent);
  const home = lionsSide(game) === "home";
  const score = hasFinalScore(game);
  const result = score ? gameDayResult(game) : null;
  const status = scheduleStatusText(game);
  const value = score ? game.score.lions + "–" + game.score.opponent :
    compact ? ({postponed:"PPD", canceled:"CXL", active:"Live", pending:"Pending", unconfirmed:"TBD"}[scheduleState(game)]
      || status.replace(":00 ", " ")) : status;
  const label = [game.date, formatGameTimeDisplay(game.time), home ? "vs" : "at", team.name,
    scheduleVenue(game), result?.label, value, gameIsFinal(game) ? "Box Score" : "Game Details"].filter(Boolean).join(" ");
  return `<button type="button" class="${compact ? "cal-chip" : "cal-row"}" style="--team:${team.atmosphere}"
    ${gameIsFinal(game) ? "data-sc-box" : "data-gd-details"}="${escapeHtml(game.id)}" aria-label="${escapeHtml(label)}">
    <span class="cal-logo">${logoMarkup(team)}</span>
    ${compact ? `<b>${escapeHtml(team.abbreviation)}</b>` : `<span class="cal-opponent"><strong>${home ? "vs" : "@"} ${escapeHtml(team.shortName)}</strong>
      <small>${escapeHtml(scheduleVenue(game))} · ${home ? "Home" : "Away"}</small></span>`}
    <span class="cal-result">${!compact && score ? "<small>Final</small>" : ""}
      ${result ? `<b data-result="${result.result}">${result.result}</b>` : ""}${escapeHtml(value)}</span>
    ${compact ? "" : '<span class="cal-more" aria-hidden="true">›</span>'}</button>`;
}

function publicCalendar(month, games, preferred = "") {
  const byDate = new Map();
  for (const game of games) {
    if (!game.date.startsWith(month + "-")) continue;
    if (!byDate.has(game.date)) byDate.set(game.date, []);
    byDate.get(game.date).push(game);
  }
  const today = todayValue();
  const selected = preferred.startsWith(month + "-") ? preferred : byDate.keys().next().value ||
    (today.startsWith(month + "-") ? today : month + "-01");
  const rows = byDate.get(selected) || [];
  const first = new Date(month + "-01T12:00:00");
  const offset = first.getDay();
  const days = new Date(first.getFullYear(), first.getMonth()+1, 0).getDate();
  const cells = Array.from({length:Math.ceil((offset + days)/7)*7}, (_,i) => {
    const day = i-offset+1;
    if (day < 1 || day > days) return '<div class="cal-out" aria-hidden="true"></div>';
    const date = month + "-" + String(day).padStart(2,"0");
    const entries = byDate.get(date) || [];
    return `<div class="cal-day">
      <button type="button" data-sc-day="${date}" aria-pressed="${date === selected}" ${today === date ? 'aria-current="date"' : ""}
        aria-label="${date}, ${entries.length} game${entries.length === 1 ? "" : "s"}">
        <span>${day}</span><span class="cal-dots" aria-hidden="true">${"<i></i>".repeat(Math.min(3,entries.length))}${entries.length>3 ? "+" : ""}</span>
      </button>${entries.map(game => calendarGame(game,true)).join("")}</div>`;
  });
  const title = new Date(selected+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric"});
  return `<section class="sc-cal" aria-label="Schedule calendar">
    <div class="cal-bar"><div><h2>Calendar</h2><button type="button" data-sc-link="list">‹ Back to Schedule</button></div>
      <div class="cal-controls">
        <button type="button" aria-label="Previous month" data-sc-month="-1" ${month.endsWith("-01") ? "disabled" : ""}>‹</button>
        <select id="scCalMonth" aria-label="Calendar month">${scheduleCalendarMonthOptions().map(m =>
          `<option value="${m}" ${m===month ? "selected" : ""}>${scheduleMonthLabel(m)}</option>`).join("")}</select>
        <button type="button" aria-label="Next month" data-sc-month="1" ${month.endsWith("-12") ? "disabled" : ""}>›</button>
        <button type="button" data-sc-link="today">Today</button>
      </div>
    </div>
    <div class="cal-grid" role="group" aria-label="Calendar dates">
      ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<b>${d}</b>`).join("")}${cells.join("")}
    </div>
    <section class="cal-details" aria-live="polite"><div><h2>${title}</h2><span>${rows.length} game${rows.length===1?"":"s"}</span></div>
      ${rows.map(game=>calendarGame(game,false)).join("") || `<p>No games scheduled ${byDate.size ? "for this date" : "this month"}.</p>`}
    </section></section>`;
}

function phoneScheduleBrowser(games,next,choice) {
  const months = scheduleCalendarMonthOptions(scheduleSeasonFilter);
  const index = months.indexOf(choice.month);
  const entries = games.filter(game=>game.date.startsWith(choice.month + "-"));
  const rows = entries.filter(game=>choice.status === "all" || scheduleState(game) === choice.status);
  const completed = entries.filter(gameIsFinal).length;
  const count = entries.length + (entries.length === 1 ? " game" : " games");
  const empty = !entries.length ? "No games scheduled this month." : "No games match these filters.";
  const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="' + path + '"/></svg>';
  const listLabel = icon("M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11") + "List";
  const calendarLabel = icon("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4") + "Calendar";
  return `<section class="sc-browser" aria-label="Full schedule">
    ${scheduleButtons("layout",choice.layout,[["list",listLabel],["calendar",calendarLabel]],"Schedule display")}
    ${scheduleButtons("status",choice.status,[["all","All Games"],["upcoming","Upcoming"],["completed","Completed"]],"Game status")}
    <div class="sc-month-nav">
      <button type="button" data-sc-step="-1" aria-label="Previous month" ${index === 0 ? "disabled" : ""}>‹</button>
      <div><select aria-label="Select month" id="scPhoneMonth">${months.map(m =>
        `<option value="${m}" ${choice.month === m ? "selected" : ""}>${scheduleMonthLabel(m)}</option>`).join("")}</select>
      <div role="status">${choice.status === "all" ? count + (completed ? " · " + completed + " completed" : "") : rows.length + " of " + count + " · " + choice.status}</div></div>
      <button type="button" data-sc-step="1" aria-label="Next month" ${index === 11 ? "disabled" : ""}>›</button>
    </div>
    ${rows.length ? `<div class="sc-month">${rows.map(game=>scheduleRow(game,next)).join("")}</div>` : ""}
    ${rows.length ? "" : `<p class="sc-summary">${empty}</p>`}
  </section>`;
}

function renderPhoneSchedule(games,next,scope,post) {
  const bracket = post ? '<button class="sc-bracket" type="button" data-sc-link="bracket">Playoff bracket ›</button>' : "";
  if (!phoneChoices.has(scope)) phoneChoices.set(scope,mobileScheduleDefaults(games,next[0]));
  const choice = phoneChoices.get(scope);
  return scheduleButtons("view",choice.view,[["center","Game Center"],["full","Full Schedule"]],"Schedule view") +
    bracket + (choice.view === "center" ? phoneGameCenter(games,next) : phoneScheduleBrowser(games,next[0],choice));
}

function renderPublicSchedule(root, admin) {
  const calendar = scheduleGamesLayout === "calendar";
  root.hidden = admin;
  root.parentElement.classList.toggle("sc-public", !root.hidden);
  scheduleObserver?.disconnect();
  if (root.hidden) { root.replaceChildren(); return false; }
  pregame.restore("games");
  const scope = scheduleSeasonFilter + gameFilter;
  if (scheduleList.scope !== scope) Object.assign(scheduleList,{scope,month:"",status:"all"});
  // Legacy imports can include non-padded times. Preserve the existing sort for equal starts.
  const source = scheduleGamesForType().sort(scheduleStartOrder);
  const games = new URLSearchParams(location.search).has("pregame") ? source.filter(pregame.visible) : source;
  if (pregame.mount(root,games)) return true;
  const next = scheduleNextGames(games);
  const post = gameFilter === "postseason";
  const focus = root.contains(document.activeElement) ? document.activeElement : null;
  if (calendar && !scheduleCalendarMonth.startsWith(scheduleSeasonFilter + "-")) {
    scheduleCalendarMonth = games[0]?.date.slice(0,7) || scheduleSeasonFilter + "-01";
    selectedScheduleDate = "";
  }
  const content = !source.length ? scheduleFeature([],[],[]) +
    (post ? '<button class="sc-bracket" type="button" data-sc-link="bracket">Playoff bracket ›</button>' : "")
    : calendar ? publicCalendar(scheduleCalendarMonth, games, selectedScheduleDate)
    : phoneSchedule.matches ? renderPhoneSchedule(games,next,scope,post)
    : `${scheduleFeature(games,games.filter(hasFinalScore),next)}
    <section class="sc-list"><div class="sc-line"><h2>Season Schedule</h2>
      <div class="sc-links">${post ? '<button type="button" data-sc-link="bracket">Playoff bracket ›</button>' : ""}<button type="button" data-sc-link="calendar">Calendar ›</button></div></div>
      ${games.length ? publicScheduleList(games,next[0]) : ""}</section>`;
  root.innerHTML = `<div class="v8-wrap sc-page">
    <div class="sc-line"><h1>Schedule &amp; Scores</h1>
      <select aria-label="Schedule season" id="scYear">${availableScheduleSeasons().map(y =>
        `<option value="${y}" ${y === scheduleSeasonFilter ? "selected" : ""}>${y} Season</option>`).join("")}</select></div>
    <div class="sc-buttons sc-tabs"><button type="button" data-sc-phase="regular" aria-pressed="${!post}">Regular Season</button>
      <button type="button" data-sc-phase="postseason" aria-pressed="${post}">Postseason</button>
      <button type="button" data-sc-link="archive">Game Archive ›</button></div>
    ${content}
    </div>`;
  observeMatchups(root,scheduleObserver);
  pregame.refocus(root,"games");
  if (focus?.id) root.querySelector("#" + focus.id)?.focus({preventScroll:true});
  else if (focus) {
    const attribute = focus.getAttributeNames().find(name => name.startsWith("data-sc-") || name === "data-gd-details");
    if (attribute) root.querySelector(`[${attribute}="${CSS.escape(focus.getAttribute(attribute))}"]`)?.focus({preventScroll:true});
  }
  return true;
}

function bindPublicSchedule(root) {
  phoneSchedule.addEventListener("change", () => {
    if (!isAdminMode()) renderGames();
  });
  root.addEventListener("keydown", event => {
    const date = event.target.dataset.scDay;
    const step = {ArrowRight:1, ArrowLeft:-1, ArrowDown:7, ArrowUp:-7}[event.key];
    if (!date || !step) return;
    event.preventDefault();
    const target = new Date(date+"T12:00:00Z");
    target.setUTCDate(target.getUTCDate()+step);
    if (String(target.getUTCFullYear()) !== scheduleSeasonFilter) return;
    selectedScheduleDate = target.toISOString().slice(0,10);
    scheduleCalendarMonth = selectedScheduleDate.slice(0,7);
    renderGames();
    saveScheduleRoute();
    root.querySelector("[data-sc-day][aria-pressed=true]")?.focus();
  });
  root.addEventListener("error", event => window.MatchupImages.fallbackLogo(event.target), true);
  root.addEventListener("change", event => {
    if (event.target.id === "scYear") {
      seasonSelections.add("games");
      scheduleSeasonFilter = normalizeScheduleSeasonFilter(event.target.value);
      selectedScheduleDate = "";
      scheduleCalendarMonth = scheduleGamesForType().sort(scheduleStartOrder)[0]?.date.slice(0,7) || scheduleSeasonFilter + "-01";
    } else if (event.target.id === "scCalMonth") {
      scheduleCalendarMonth = event.target.value;
      selectedScheduleDate = "";
    } else if (event.target.id === "scMonth") scheduleList.month = event.target.value;
    else if (event.target.id === "scPhoneMonth") phoneChoices.get(scheduleList.scope).month = event.target.value;
    else return;
    renderGames();
    saveScheduleRoute();
  });
  root.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const {scPhase, scStatus, scBox, gdDetails, scLink} = button.dataset;
    const choice = phoneSchedule.matches && phoneChoices.get(scheduleList.scope);
    const {scView,scLayout,scStep} = button.dataset;
    const {scDay,scMonth} = button.dataset;
    if (scDay || scMonth || scLink === "today" || (scPhase && scheduleGamesLayout === "calendar")) {
      selectedScheduleDate = scDay || "";
      if (scLink === "today") {
        const today = todayValue();
        if (availableScheduleSeasons().includes(today.slice(0,4))) {
          seasonSelections.add("games");
          scheduleSeasonFilter = today.slice(0,4);
          selectedScheduleDate = today;
        }
        scheduleCalendarMonth = scheduleSeasonFilter + today.slice(4,7);
      } else if (scMonth) {
        const months = scheduleCalendarMonthOptions();
        scheduleCalendarMonth = months[months.indexOf(scheduleCalendarMonth)+Number(scMonth)] || scheduleCalendarMonth;
      } else if (scPhase) {
        gameFilter = normalizeScheduleGameFilter(scPhase);
        const games = scheduleGamesForType().sort(scheduleStartOrder);
        if (games.length && !games.some(g=>g.date.startsWith(scheduleCalendarMonth))) scheduleCalendarMonth = games[0].date.slice(0,7);
      }
      renderGames();
      return saveScheduleRoute();
    }
    if (scLink === "calendar" || scLayout === "calendar") {
      selectedScheduleDate = "";
      saveScheduleRoute();
      if (!choice?.month) { openScheduleCalendar(); return saveScheduleRoute(true); }
      scheduleCalendarMonth = choice.month;
      scheduleGamesLayout = "calendar";
      renderGames();
      return saveScheduleRoute(true);
    }
    if (scLink === "archive") {
      archiveSeasonFilter=scheduleSeasonFilter;
      archiveGameTypeFilter=gameFilter;
      seasonSelections.add("archive");
      return switchView("archive");
    }
    if (scLink === "list") {
      if (phoneSchedule.matches && !choice && scheduleGamesForType().length) {
        phoneChoices.set(scheduleList.scope,{...mobileScheduleDefaults(scheduleGamesForType()),view:"full",month:scheduleCalendarMonth});
      } else if (choice) choice.month = scheduleCalendarMonth;
    } else if (scView) choice.view = scView;
    else if (scLayout) choice.layout = scLayout;
    else if (scStep) {
      const months = scheduleCalendarMonthOptions();
      choice.month = months[months.indexOf(choice.month) + Number(scStep)] || choice.month;
    }
    else if (scPhase) gameFilter = normalizeScheduleGameFilter(scPhase);
    else if (scStatus) (choice || scheduleList).status = scStatus;
    else if (scBox) return openBoxScore(scBox);
    else if (scLink === "bracket") return openPlayoffBracket({season:scheduleSeasonFilter});
    else if (gdDetails) {
      const game = state.games.find(g => g.id === gdDetails);
      if (game && !pregame.open(game,event.target.closest("[data-gd-details]"))) scheduleDetails(game);
      return;
    } else return;
    scheduleGamesLayout = "dashboard";
    renderGames();
    saveScheduleRoute(scLink==="list");
    if (scView) {
      root.querySelector('[data-sc-view][aria-pressed="true"]').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  });
}

function scheduleDetails(game) {
  const dialog = showGameDayDetails(game);
  const close = dialog.querySelector(".v8-button");
  close.textContent = "Close";
  close.onclick = () => dialog.close();
  const status = document.createElement("p");
  status.textContent = scheduleStatusText(game);
  if (scheduleState(game) !== "upcoming") close.before(status);
  else {
    close.insertAdjacentHTML("beforebegin", renderScheduleWeatherInlineItem(game));
    hydrateHomeWeather([game]);
  }
  const actions = [];
  if (gameIsFinal(game) || gameIsPostponed(game) || gameLifecycle(game) === "active") {
    if (gameIsFinal(game)) actions.push(["Summary",openGameSummary]);
    actions.push(["Box Score",openBoxScore],["Scorebook",openGameScorebook]);
  }
  if (highlightCountForGame(game.id)) actions.push(["Highlights",openGameHighlights]);
  for (const [label,open] of actions) {
    const link = document.createElement("button");
    link.className = "v8-button";
    link.textContent = label;
    link.onclick = () => { dialog.close(); open(game.id); };
    close.before(link);
  }
}


// Persist only public browsing context. A calendar is a history step, dates are not.
function saveScheduleRoute(push=false) {
  if (!browserRoutingEnabled() || isAdminMode() || !["games","archive"].includes(currentView) || routeViewFromLocation()!==currentView) return;
  const url=new URL(location.href), schedule=currentView==="games";
  url.searchParams.set("season",schedule?scheduleSeasonFilter:archiveSeasonFilter);
  url.searchParams.set("competition",schedule?gameFilter:archiveGameTypeFilter);
  if(schedule && scheduleGamesLayout==="calendar") url.searchParams.set("calendar",scheduleCalendarMonth);
  else url.searchParams.delete("calendar");
  if(url.href!==location.href) history[push?"pushState":"replaceState"](history.state,"",url);
}

function restoreScheduleRoute(view) {
  if (!["games","archive"].includes(view) || isAdminMode()) return;
  const params=new URLSearchParams(location.search),year=params.get("season");
  const phase=normalizeScheduleGameFilter(params.get("competition"));
  if(/^\d{4}$/.test(year)){
    seasonSelections.add(view);
    if(view==="games") scheduleSeasonFilter=year;
    else archiveSeasonFilter=year;
  }
  if(view==="archive"){
    if(params.has("competition")) archiveGameTypeFilter=phase;
    return;
  }
  if(params.has("competition")) gameFilter=phase;
  const month=params.get("calendar");
  scheduleGamesLayout=month?"calendar":"dashboard";
  if(month && /^\d{4}-(0[1-9]|1[012])$/.test(month) && month.startsWith(scheduleSeasonFilter+"-")) scheduleCalendarMonth=month;
}
