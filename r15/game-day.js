// Public in-season Home. This presentation never changes game status.
const FINAL_FEATURE_MS = 24 * 60 * 60 * 1000;
let gameDayExpiry;
// Wrapping names and the optional next-game row change the logo row's
// position within the card. Keep the 16% diagonal centered on that row.
function createMatchupObserver() {
  return typeof ResizeObserver === "undefined" ? null : new ResizeObserver(entries => {
    for (const { target } of entries) {
      const card = target.closest(".gd-match");
      if (!card?.clientHeight) continue;
      const logo = card.querySelector(".gd-mark, .sc-pair").getBoundingClientRect();
      const axis = logo.top + logo.height / 2 - card.getBoundingClientRect().top - card.clientTop;
      card.style.setProperty("--axis", axis + "px");
      card.style.setProperty("--split-top", (50 + 16 * axis / card.clientHeight) + "%");
    }
  });
}

const matchupObserver = createMatchupObserver();
function observeMatchups(root, observer = matchupObserver) {
  observer?.disconnect();
  root.querySelectorAll(".gd-match").forEach(match => {
    observer?.observe(match);
    observer?.observe(match.querySelector(".gd-teams, .sc-pair"));
  });
}

function hasFinalScore(game) {
  return gameIsFinal(game) && [game.score?.lions, game.score?.opponent].every(value =>
    /^(0|[1-9]\d*)$/.test(String(value)));
}

function gameDayCandidate(game, today) {
  return ["scheduled", "rescheduled"].includes(game.status) && game.date >= today &&
    !gameIsPostponed(game) && !gameIsFinal(game) &&
    !/^(?:tbd|tba|opponent|unknown|to be determined)?$/i.test(String(game.opponent || "").trim());
}

function selectGameDayFeature(finals, scheduled, today, now = Date.now()) {
  const next = scheduled.find(game => gameDayCandidate(game, today));
  const last = finals.find(hasFinalScore);
  const finished = Date.parse(last?.completedAt);
  if (next?.date !== today && finished <= now && now < finished + FINAL_FEATURE_MS) {
    return { game: last, next, expires: finished + FINAL_FEATURE_MS };
  }
  return { game: next };
}

function resultTone(game, key) {
  if (!hasFinalScore(game)) return "";
  const {result}=gameDayResult(game);
  return result==="W" && key==="lions" ? "win" : result==="L" && key==="opponent" ? "loss" : "neutral";
}

function gameDayResult(game) {
  const result = gameResultKey(game);
  return { result, label: { W: "Win", L: "Loss", T: "Tie" }[result] };
}

// The home club stays gold on the left regardless of venue. The symbol and
// explicit venue text identify which team is batting last.
function matchupTints(club, rival) {
  return `--club:${club.atmosphere};--rival:${rival.atmosphere};--rival-strength:${rival.tintStrength}%`;
}

function renderHeadToHead(game, { record, opponentRecord, next, schedule = false, variant = null, statusLabel = null, recorded = false, previewRival = null } = {}) {
  const club = window.MatchupImages.displayBrand("Oakmont Lions","lions");
  const rival = previewRival || window.MatchupImages.displayBrand(game.opponent,"opponent");
  const away = lionsSide(game) === "away";
  const final = hasFinalScore(game);
  const date = formatGameDateWithYear(game.date);
  const time = formatGameTimeDisplay(game.time) || (schedule ? "Time TBD" : "");
  const when = [formatGameDateDisplay(game.date), time].filter(Boolean).join(" · ");
  const field = gameLocationLabel(game) || gameLocationAddress(game) || (schedule ? "Field TBD" : "");
  const venue = away ? "Away" : "Home";
  const center = final || recorded
    ? `<b data-tone="${resultTone(game,'lions')}">${game.score.lions}</b><span>–</span><b data-tone="${resultTone(game,'opponent')}">${game.score.opponent}</b>`
    : away ? "@" : "VS";
  const action = final ? "data-home-box-score-game" : "data-gd-details";
  return `<section class="gd-match${variant ? " "+escapeHtml(variant) : ""}" aria-label="Featured game" style="${matchupTints(club, rival)}">
    <div aria-hidden="true" class="gd-cloud"></div><div aria-hidden="true" class="gd-cloud gd-rival"></div>
    <div aria-hidden="true" class="gd-shade"></div>
    <div class="gd-status">${statusLabel ? escapeHtml(statusLabel) : final ? `Final · ${escapeHtml(date)}` : "Next game"}</div>
    <div class="gd-teams${rival.shortName.length > 10 ? " gd-wide-name" : ""}">
      <div class="gd-mark">${window.MatchupImages.logoMarkup(club, "left")}</div>
      <div class="gd-center${final ? " gd-score" : away ? " gd-away" : ""}">${center}</div>
      <div class="gd-mark">${window.MatchupImages.logoMarkup(rival, "right")}</div>
      <h2 aria-label="${escapeHtml(club.name)}">${escapeHtml(club.shortName)}</h2>
      <h2 aria-label="${escapeHtml(rival.name)}" title="${escapeHtml(rival.name)}">${escapeHtml(rival.shortName)}</h2>
      ${variant ? "" : `<small>${escapeHtml(record || "—")}</small><small>${escapeHtml(opponentRecord || "—")}</small>`}
    </div>
    ${variant ? "" : `<div class="gd-meta">
      <h1>${final ? "Lions " + gameDayResult(game).label : escapeHtml(when)}</h1>
      <p>${escapeHtml([venue, final ? date : field].filter(Boolean).join(" · "))}</p>
      <button class="v8-button" type="button" ${action}="${escapeHtml(game.id)}">${final ? "Box Score" : "Game Details"} ${inlineChevronIcon("right")}</button>
      ${next ? `<div><strong>Next game</strong> · ${escapeHtml(formatShortMonthDay(next.date))} ${lionsSide(next) === "away" ? "@" : "vs"} ${escapeHtml(window.MatchupImages.displayBrand(next.opponent).shortName)}</div>` : ""}
    </div>`}
  </section>`;
}

function gameDayHeading(title, label, target) {
  return `<div class="gd-title"><h2>${title}</h2><button type="button" data-gd-view="${target}">${label} ${inlineChevronIcon("right")}</button></div>`;
}

function gameDayPerformance(year, finals, record, rank) {
  const { wins, ties } = seasonRecord(finals);
  const stats = [
    ["Record", record],
    ["Win %", finals.length ? formatWinPctDisplay((wins + ties * .5) / finals.length) : ""],
    ["Place", rank ? rank + ordinalSuffix(rank) : ""],
    ["Streak", finals.length ? localCurrentStreakLabel(finals).replace(/^[^WLT]+/, "") : ""]
  ];
  return `<section class="gd-performance">
    <div class="v8-eyebrow">${year} season</div><h2>Current season</h2>
    <div class="gd-stats">${stats.map(([name, value]) =>
      `<div><b class="${String(value).length > 5 ? "gd-long-stat" : ""}">${escapeHtml(value || "—")}</b><span>${name}</span></div>`).join("")}</div>
  </section>`;
}

function gameDaySchedule(year, finals, scheduled) {
  // Both adapters are already sorted, newest final and earliest start first.
  const seen = new Set();
  function unique(game) {
    if (!game.id || seen.has(game.id) || !game.date?.startsWith(year + "-") ||
        game.cancelledAt || game.canceledAt || /^cancell?ed$/i.test(game.status)) return false;
    seen.add(game.id);
    return true;
  }
  return {
    finals: finals.filter(game => hasFinalScore(game) && unique(game)),
    upcoming: scheduled.filter(game => scheduleState(game) === "upcoming" &&
      gameDayCandidate(game, todayValue()) && unique(game))
  };
}

function gameDayBoard(finals, upcoming) {
  const games = [...finals.slice(0, 3).reverse(), ...upcoming.slice(0, 3)];
  if (!games.length) return "";
  const club = window.MatchupImages.displayBrand("Oakmont Lions", "lions");
  const cards = games.map(game => {
    const rival = window.MatchupImages.displayBrand(game.opponent, "opponent");
    const final = hasFinalScore(game);
    const next = game === upcoming[0];
    const status = final ? "Final" : formatGameTimeDisplay(game.time) || "Time TBD";
    const sides = [[club, "lions"], [rival, "opponent"]];
    if (lionsSide(game) !== "away") sides.reverse();
    const label = sides.map(([team,key]) => team.name + (final ? " " + game.score[key] : "")).join(" at ");
    const action = final ? "data-home-box-score-game" : "data-gd-details";
    return `<button type="button" class="gd-card${next ? " gd-next" : ""}" ${action}="${escapeHtml(game.id)}" style="--tint:${rival.atmosphere}"
      aria-label="${escapeHtml([next ? "Next game" : "", formatGameDateWithYear(game.date), status, label, final ? "Box score" : "Game details"].filter(Boolean).join(", "))}">
      <small><span>${next ? "Next · " : ""}${escapeHtml(formatShortMonthDay(game.date))}</span>${escapeHtml(status)}</small>
      ${sides.map(([team,key]) => `<span class="gd-side" data-result="${resultTone(game,key)}">
        <span class="gd-mini">${window.MatchupImages.logoMarkup(team)}</span>
        <span>${escapeHtml(key === "lions" ? "Lions" : team.shortName)}</span>
        <b>${final ? game.score[key] : ""}</b></span>`).join("")}</button>`;
  });
  return `<section class="gd-board" aria-label="Scores and upcoming games">
    <div class="v8-wrap"><div class="gd-window"><div class="gd-track">${cards.join("")}</div></div></div></section>`;
}

let stopGameDayBoard;
const boardState = { hold: 0 };
function startGameDayBoard(root) {
  const board = root.querySelector(".gd-board");
  if (!board) return;
  const rail = board.querySelector(".gd-window");
  const track = board.querySelector(".gd-track");
  const cards = [...track.children];
  const phone = matchMedia("(max-width:600px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const on = (node, type, fn, capture = false) =>
    node.addEventListener(type, fn, { signal: events.signal, capture });
  const key = JSON.stringify(cards.map(c => [c.dataset.gdDetails, c.dataset.homeBoxScoreGame]));
  let position = boardState.key === key ? boardState.position : 0;
  let step, loop, visible = false, keyboard = false, drag, moved, frame, previous, timer;
  const wrap = n => (n % cards.length + cards.length) % cards.length;
  // A second, inert strip fills the seam. Only the original buttons receive focus.
  const copies = cards.map(card => {
    const copy = document.createElement("span");
    copy.className = card.className;
    copy.style.cssText = card.style.cssText;
    copy.innerHTML = card.innerHTML;
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
    return copy;
  });
  function paint() {
    if (loop) position = wrap(position);
    else position = Math.max(0, Math.min(position, (track.scrollWidth - rail.clientWidth) / step));
    boardState.key = key;
    boardState.position = position;
    track.style.transform = "translate3d(" + (-position * step) + "px,0,0)";
  }
  function tick(now) {
    if (previous != null) position += (now - previous) / 10000;
    previous = now;
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    previous = null;
    if (events.signal.aborted || !loop || !visible || document.hidden || keyboard || drag ||
        document.querySelector(".gd-details[open]")) return;
    const delay = boardState.hold - performance.now();
    if (delay > 0) timer = setTimeout(sync, delay);
    else frame = requestAnimationFrame(tick);
  }
  function size() {
    if (events.signal.aborted || !rail.clientWidth) return;
    const first = cards[0].getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(track).columnGap);
    step = first + gap;
    const overflow = step * cards.length - gap > rail.clientWidth + .5;
    loop = overflow && phone.matches && !reduced.matches;
    copies.forEach(copy => copy.hidden = !loop);
    rail.classList.toggle("gd-scroll", overflow);
    const next = cards.findIndex(card => card.hasAttribute("data-gd-details"));
    if (boardState.key !== key || (!boardState.overflow && overflow)) {
      const slots = (rail.clientWidth + gap) / step;
      position = next < 0 ? cards.length - slots : Math.max(0, next - slots / 2);
    }
    boardState.overflow = overflow;
    drag = null;
    paint();
    sync();
  }
  function hold() {
    boardState.hold = performance.now() + 10000;
    sync();
  }
  on(rail, "pointerdown", event => {
    if (!event.isPrimary || event.button || !step) return;
    moved = false;
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY, start:position };
    sync();
  });
  on(rail, "pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (!moved && (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(drag.y - event.clientY))) return;
    moved = true;
    rail.setPointerCapture(event.pointerId);
    position = drag.start + dx / step;
    paint();
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    hold();
  }
  on(window, "pointerup", release);
  on(window, "pointercancel", release);
  on(rail, "wheel", event => {
    if (!step || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    position += event.deltaX / step;
    paint();
    hold();
  });
  on(rail, "click", event => {
    if (!event.detail) return;
    if (moved) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // Inert copies can retarget a tap to either the track or its clipping rail.
    if (loop && (event.target === track || event.target === rail)) {
      const index = copies.findIndex(copy => {
        const rect = copy.getBoundingClientRect();
        return event.clientX >= rect.left && event.clientX < rect.right &&
          event.clientY >= rect.top && event.clientY < rect.bottom;
      });
      if (index >= 0) cards[index].click();
    }
  }, true);
  on(board, "focusin", event => {
    if (!event.target.matches(":focus-visible")) return;
    keyboard = true;
    const index = cards.indexOf(event.target);
    if (index >= 0 && step) {
      position = index;
      paint();
    }
    sync();
  });
  on(board, "focusout", () => { keyboard = false; sync(); });
  on(document, "visibilitychange", () => {
    if (document.hidden) drag = null;
    sync();
  });
  on(phone, "change", size);
  on(reduced, "change", size);
  const resize = new ResizeObserver(size);
  resize.observe(rail);
  resize.observe(cards[0]);
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  intersection.observe(board);
  const dialogs = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node.matches?.(".gd-details")))) sync();
  });
  dialogs.observe(document.body, { childList:true });
  size();
  stopGameDayBoard = () => {
    events.abort();
    resize.disconnect();
    intersection.disconnect();
    dialogs.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}

function gameDayStandings(rows) {
  if (!rows.length) return "";
  return `<table aria-label="Top five standings"><thead><tr><th>Pos</th><th>Team</th><th>W</th><th>L</th><th>PCT</th></tr></thead>
    <tbody>${rows.slice(0, 5).map(row => {
      const team = window.MatchupImages.displayBrand(row.teamName);
      const [wins, losses] = String(row.recordAvailable === false ? "" : row.record || "").split(/[-–]/);
      return `<tr class="${/oakmont lions/i.test(row.teamName) ? "gd-oak" : ""}">
        <td>${escapeHtml(row.rank)}</td><td><span class="gd-club"><span class="gd-mini">${window.MatchupImages.logoMarkup(team)}</span>${escapeHtml(row.teamName)}</span></td>
        <td>${escapeHtml(wins || "—")}</td><td>${escapeHtml(losses || "—")}</td>
        <td>${escapeHtml(row.winPct || "—")}</td></tr>`;
    }).join("")}</tbody></table>`;
}

function gameDayLeaders(rows, pitching) {
  const categories = pitching ? [
    ["Earned run average", "era", formatEra, true],
    ["Strikeouts", "k"], ["Wins", "wins"],
    ["WHIP", "whip", value => value.toFixed(2), true],
    ["Innings pitched", "outs", formatInnings]
  ] : [
    ["Batting average", "avg", formatRate], ["Home runs", "hr"],
    ["Runs batted in", "rbi"], ["Hits", "h"], ["Stolen bases", "sb"]
  ];
  // Stats uses a stable ranking over the sorted season table.
  const eligible = pitching
    ? rows.map(row => ({ ...row, pit: row.stats })).sort(comparePitchingRows)
    : rows.map(row => ({ ...row, hit: row.stats })).filter(playerHasHittingLine).sort(compareHittingRows);
  if (!eligible.length) return "";
  return categories.map(([label, key, format = String, lowWins = false]) => {
    const pool = key === "wins" ? eligible.filter(row => row.stats.wins > 0) : eligible;
    const [first] = rankedStatLeaders(pool, row => row.stats[key], {lowWins, includeZero: lowWins});
    const number = String(first?.player.number ?? "").trim().replace(/^#/, "") || "—";
    const body = `<span class="gd-number">${escapeHtml(number)}</span>
      <span><small>${label}</small>${escapeHtml(first?.player.name || "No qualifier")}</span>
      <b class="v8-stat">${first ? escapeHtml(format(first.stats[key])) : "—"}</b>`;
    return first ? `<button type="button" class="gd-leader" data-gd-player="${escapeHtml(first.player.id)}"
      data-mode="${pitching ? "pitching" : "hitting"}">${body}</button>` : `<div class="gd-leader">${body}</div>`;
  }).join("");
}

function gameDayEditorial(finals) {
  const article = globalThis.ContentPublishing?.pick("news",publicSeasonYear(),teamNewsArticles()) || teamNewsArticles()[0];
  const ids = new Set(finals.map(game => game.id));
  const clip = globalThis.ContentPublishing?.pick("media",publicSeasonYear(),highlightSourceData().filter(c=>ids.has(c.gameId))) || highlightSourceData().find(item => ids.has(item.gameId) && item.youtubeVideoId);
  if (!article && !clip) return "";
  return `<div class="gd-band"><div class="v8-wrap gd-editorial">
    ${article ? `<section>${gameDayHeading("Latest news", "All news", "news")}
      <button class="gd-story" type="button" data-home-news-id="${escapeHtml(article.id)}">
        <img src="${escapeHtml(newsArticleImage(article))}" alt="" loading="lazy">
        <span><small>${escapeHtml(article.category)} · ${escapeHtml(formatShortMonthDay(article.date))}</small>
        <strong>${escapeHtml(article.title || "Read article")}</strong></span>
      </button></section>` : ""}
    ${clip ? `<section>${gameDayHeading("Media Center", "All media", "highlights")}
      <button class="gd-story gd-video" type="button" data-home-highlight-id="${escapeHtml(clip.id)}">
        <img src="${escapeHtml(youtubeThumbnailUrl(clip.youtubeVideoId))}" alt="" loading="lazy">
        <span><small>Watch highlight</small><strong>${escapeHtml(clip.title || highlightOpponentName(clip))}</strong></span>
      </button></section>` : ""}
  </div></div>`;
}

function updateGameDayHome(root, active, recentFinals) {
  clearTimeout(gameDayExpiry);
  const focused = root.querySelector(".gd-board :focus-visible");
  const focusIndex = focused ? [...root.querySelectorAll(".gd-board button")].indexOf(focused) : -1;
  stopGameDayBoard?.();
  stopGameDayBoard = null;
  matchupObserver?.disconnect();
  root.hidden = !active;
  if (!active) {
    root.replaceChildren();
    return;
  }
  const year = String(publicSeasonYear());
  const { finals, upcoming } = gameDaySchedule(year, recentFinals, upcomingScheduledGames(Infinity));
  const { game, next, expires } = selectGameDayFeature(finals, upcoming, todayValue());
  const { wins, losses, ties } = seasonRecord(finals);
  const record = finals.length ? [wins, losses, ...(ties ? [ties] : [])].join("–") : "";
  const rows = leagueStandingsSeason === year ? [...leagueStandingsRows].sort((a,b) => a.rank - b.rank) : [];
  const oak = rows.find(row => /oakmont lions/i.test(row.teamName));
  const key = window.MatchupImages.teamBrand(game?.opponent).id;
  const opponent = game && rows.find(row => key
    ? window.MatchupImages.teamBrand(row.teamName).id === key
    : row.teamName.toLowerCase() === game.opponent.toLowerCase());
  const panel = (title, link, view, body, empty) => `<section>${gameDayHeading(title, link, view)}
    <div class="gd-panel">${body || `<p>${empty}</p>`}</div></section>`;
  const { hitterRows, pitcherRows } = homeOffseasonLeaderRows(year);
  root.innerHTML = `${gameDayBoard(finals, upcoming)}<div class="v8-wrap gd-hero">
    ${game ? renderHeadToHead(game, { record, opponentRecord: opponent?.recordAvailable === false ? "" : opponent?.record, next }) :
      `<section class="gd-gap"><div class="v8-eyebrow">${year} · Oakmont Lions</div>
        <h1>Season schedule</h1><p>No upcoming matchup is listed.</p>
        <button type="button" class="v8-button" data-gd-view="games">View schedule ${inlineChevronIcon("right")}</button></section>`}
    ${gameDayPerformance(year, finals, record, oak?.rank)}
    </div>
    <div class="gd-band"><div class="v8-wrap gd-columns">
      ${panel("Standings", "Full standings", "standings", gameDayStandings(rows), "Season standings unavailable.")}
      ${panel("Batting leaders", "All stats", "batting", gameDayLeaders(hitterRows, false), "No qualifying players yet.")}
      ${panel("Pitching leaders", "All stats", "pitching", gameDayLeaders(pitcherRows, true), "No qualifying players yet.")}
    </div></div>
    ${gameDayEditorial(finals)}`;
  startGameDayBoard(root);
  pregame.refocus(root,"home");
  if (focusIndex >= 0) root.querySelectorAll(".gd-board button")[focusIndex]?.focus({ preventScroll: true });
  observeMatchups(root);
  if (expires) gameDayExpiry = setTimeout(renderHome, Math.max(1, expires - Date.now()));
}

function bindGameDayHome(root) {
  root.addEventListener("error", event => {
    const img = event.target;
    if (img.tagName !== "IMG" || window.MatchupImages.fallbackLogo(img)) return;
    const fallback = img.closest(".gd-leader") ? "assets/branding/2027/ol-clubhouse-40062031.svg" : HOME_OFFSEASON_TEAM_IMAGE;
    if (!img.closest(".gd-story, .gd-leader") || img.getAttribute("src") === fallback) img.hidden = true;
    else img.src = fallback;
  }, true);
  root.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const { gdView, gdPlayer, gdDetails, mode, homeHighlightId } = button.dataset;
    const year = String(publicSeasonYear());
    if (gdDetails) {
      const game = state.games.find(item => item.id === gdDetails);
      if (game && !pregame.open(game,button)) showGameDayDetails(game);
    } else if (gdPlayer) {
      resetStatsViewFilters();
      openPlayerStats(gdPlayer, year, mode);
    } else if (gdView) {
      if (gdView === "batting" || gdView === "pitching") {
        resetStatsViewFilters();
        statsSeasonFilter = year;
        if (browserRoutingEnabled()) {
          updateBrowserRouteForView("stats");
          const url = new URL(location.href);
          url.searchParams.set("tab", gdView);
          history.replaceState({ view: "stats", season: year, scope: "all" }, "", url);
          publicStats.restore();
          switchView("stats", { updateRoute: false });
        } else {
          switchView("stats");
          document.querySelector(`#publicStats .tabs [data-stat-tab="${gdView}"]`)?.click();
        }
        return;
      }
      if (gdView === "archive") {
        archiveSeasonFilter = year;
        const latest = completedGames().find(game => game.date?.startsWith(year + "-") && hasFinalScore(game));
        archiveGameTypeFilter = latest && gameIsPostseason(latest) ? "postseason" : "regular";
        renderArchive();
      }
      if (gdView === "games") { scheduleSeasonFilter = year; renderGames(); }
      if (gdView === "news") { selectedNewsArticleId = ""; newsLayoutMode = "latest"; renderTeamNews(); }
      switchView(gdView);
    } else {
      if (homeHighlightId) { highlightSearchQuery = ""; highlightCategoryFilter = "all"; }
      handleHomeOffseasonExperienceClick(event);
    }
  });
}

function showGameDayDetails(game) {
  const dialog = document.createElement("dialog");
  dialog.className = "gd-details";
  dialog.setAttribute("data-lions-v8", "");
  dialog.setAttribute("aria-labelledby", "gd-details-title");
  const map = gameLocationMapUrl(game);
  dialog.innerHTML = `<form method="dialog"><button aria-label="Close game details">×</button></form>
    <div class="v8-eyebrow">Game details · ${lionsSide(game) === "away" ? "Away" : "Home"}</div>
    <h2 class="v8-section" id="gd-details-title">${escapeHtml(gameMatchupLabel(game))}</h2>
    <p>${escapeHtml(homeNextGameWhenLabel(game))}</p>
    <p>${escapeHtml(gameLocationLabel(game))} ${escapeHtml(gameLocationAddress(game))}</p>
    ${map ? `<a href="${escapeHtml(map)}" target="_blank" rel="noopener">Directions ↗</a>` : ""}
    <button class="v8-button" type="button">View schedule</button>`;
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.querySelector(".v8-button").onclick = () => {
    dialog.close();
    seasonSelections.add("games");
    scheduleSeasonFilter = game.date.slice(0, 4);
    scheduleCalendarMonth = game.date.slice(0, 7);
    gameFilter = gameIsPostseason(game) ? "postseason" : "regular";
    renderGames();
    switchView("games");
  };
  dialog.showModal();
  return dialog;
}
