// Public offseason presentation. The application owns all data and navigation.
let publicHistoryStatus = "loading";

function handleRewindAction(event) {
  if (!event.target.closest(".v8-offseason")) return false;
  if (event.target.closest("[data-home-highlight-id]")) {
    highlightCategoryFilter = "all";
    highlightSearchQuery = "";
  }
  const button = event.target.closest("[data-rewind]");
  if (!button) return false;
  const { rewind, season, player, mode } = button.dataset;
  if (rewind === "stats") {
    resetStatsViewFilters();
    if (player) openPlayerStats(player, season, mode);
    else {
      seasonSelections.add("stats");
      statsSeasonFilter = normalizeStatsSeasonFilter(season);
      switchView("stats");
    }
  } else if (rewind === "games") {
    gameFilter = "regular";
    seasonSelections.add("games");
    scheduleSeasonFilter = normalizeScheduleSeasonFilter(season);
    scheduleCalendarMonth = button.dataset.month;
    renderGames();
    switchView("games");
  }
  return true;
}

// YouTube can return a decodable 120px placeholder for a missing HQ still.
function checkOffseasonThumbnail(event) {
  const image = event.target;
  if (image.matches?.(".v8-offseason .oh-film img") && image.naturalWidth <= 120 &&
      image.getAttribute("src")?.startsWith("https://img.youtube.com/")) {
    fallbackOffseasonImage(event);
  }
}

function fallbackOffseasonImage(event) {
  const image = event.target;
  if (!image.matches?.(".v8-offseason img")) return;
  if (image.closest(".oh-film") && image.getAttribute("src")?.startsWith("https://")) {
    image.src = HOME_OFFSEASON_TEAM_IMAGE;
    const watch = image.closest(".oh-film").querySelector("[data-home-highlight-id]");
    if (watch) {
      watch.removeAttribute("data-home-highlight-id");
      watch.dataset.homeOffseasonAction = "highlights";
      watch.innerHTML = `Explore media ${inlineChevronIcon("right")}`;
    }
    return;
  }
  const fallback = "assets/branding/2027/lions-head.svg";
  if (image.getAttribute("src") === fallback) return;
  image.classList.add("is-mark");
  image.alt = "";
  image.src = fallback;
}

function rewindHeading(title, kicker = "", link = "", attributes = "") {
  return `<div class="v8-section-head"><div>
    ${kicker ? `<div class="v8-eyebrow">${kicker}</div>` : ""}
    <h2 class="v8-section">${title}</h2></div>
    ${link ? `<button type="button" class="oh-link" ${attributes}>${link} ${inlineChevronIcon("right")}</button>` : ""}
  </div>`;
}

function offseasonMast(next, article = null) {
  const config=typeof seasonControl==="undefined"?null:qaHomePreview.projection(seasonControl.current);
  const {scheduleLabel}=HOME_SEASON_CONFIG;
  const openingDay=config?(config.yr===Number(next)?config.opening:""):HOME_SEASON_CONFIG.openingDay;
  const openingDayConfirmed=config?config.confirmed:HOME_SEASON_CONFIG.openingDayConfirmed;
  const days = homeOffseasonCountdownDays(openingDay);
  const known = openingDayConfirmed===true && Number.isFinite(days) && /^\d{4}-\d{2}-\d{2}$/.test(openingDay)
    && new Date(openingDay).toISOString().slice(0, 10) === openingDay;
  const date = known ? new Date(openingDay + "T12:00:00").toLocaleDateString("en-US",
    { month: "long", day: "numeric", year: "numeric" }) : "";
  const scheduled = upcomingScheduledGames(Infinity).find(game =>
    game.date?.startsWith(next + "-") && !gameIsPostseason(game));
  const action = scheduled
    ? `<button type="button" class="v8-button" data-rewind="games" data-season="${next}" data-month="${scheduled.date.slice(0, 7)}">View schedule ${inlineChevronIcon("right")}</button>`
    : article
      ? `<button type="button" class="v8-button" data-home-offseason-action="news">Read team news ${inlineChevronIcon("right")}</button>`
      : "";
  return `<div class="v8-wrap oh-mast">
    <div class="oh-feature">
      <img src="${HOME_OFFSEASON_TEAM_IMAGE}" alt="Oakmont Lions 2026 team photograph" fetchpriority="high">
      <span class="v8-badge">The club · 2026</span>
      <div class="oh-copy">
        <div class="v8-eyebrow">${config?.phase==="preseason"?"Preseason":"The next chapter"} / ${next}</div>
        <h1 class="v8-title">A NEW ERA.<br><span class="v8-accent">${document.documentElement.matches('[data-rehearsal],[data-identity-launched]')?'SAME LION PRIDE.':'SAME PRIDE.'}</span></h1>
        <p>New season. New identity. Same Oakmont baseball.</p>
      </div>
    </div>
    <aside class="oh-countdown">
      <div><div class="v8-eyebrow">Looking ahead / ${next}</div>
        <h2>Opening Day</h2>
        <p>${known ? date + (openingDayConfirmed ? "" : " · Tentative") : "Date to be announced"}</p>
      </div>
      ${known ? `<div class="oh-days"><strong>${days}</strong><small>${days === 1 ? "DAY" : "DAYS"} TO GO</small></div>` : ""}
      <div class="oh-schedule-note"><div class="v8-eyebrow">${next} season</div>
        <p>${scheduled ? "View upcoming games and locations." : escapeHtml(scheduleLabel)}</p></div>
      ${action}
    </aside>
  </div>`;
}

function rewindStanding(season) {
  // Never borrow an undated scouting fallback or another year's current rank.
  const cache = window.ScorebookLeagueStandingsCache;
  const rows = leagueStandingsSeason === season ? leagueStandingsRows :
    String(cache?.season) === season ? cache.rows : [];
  const lions = rows?.find(row => /oakmont lions/i.test(row.teamName));
  const rank = Number(lions?.rank);
  if (!(rank > 0)) return null;
  const stamp = lions.syncedAt?.slice(0, 10);
  return { value: rank + ordinalSuffix(rank), label: lions.finalRegularSeason === true ? "Reg. finish" :
    stamp ? `AA · ${formatShortMonthDay(stamp)}` : "AA rank" };
}

function rewindStrip(season, finals, message) {
  const { wins, losses, ties, runsFor, runsAgainst } = seasonRecord(finals);
  const diff = runsFor - runsAgainst;
  const standing = rewindStanding(season);
  const metrics = [
    ["Record", [wins, losses, ...(ties ? [ties] : [])].join("–")],
    ["Win %", finals.length ? formatWinPctDisplay((wins + ties * .5) / finals.length) : ""],
    [standing?.label || "AA rank", standing?.value || "—"],
    ["Run diff", (diff > 0 ? "+" : "") + diff, `${runsFor} runs scored, ${runsAgainst} runs allowed`]
  ];
  return `<section class="oh-band"><div class="v8-wrap oh-rewind">
    <div><div class="v8-eyebrow">Regular season + postseason</div><h2>${season} Rewind</h2></div>
    ${finals.length ? `<div class="oh-metrics">${metrics.map(([label, value, detail]) =>
      `<div${detail ? ` title="${escapeHtml(detail)}"` : ""}><div class="v8-value">${value}</div><small>${escapeHtml(label)}</small></div>`).join("")}</div>
      <button type="button" class="oh-link" data-rewind="stats" data-season="${season}">Season snapshot ${inlineChevronIcon("right")}</button>`
      : `<p class="oh-status" role="status" data-state="${publicHistoryStatus}">${message}</p>`}
  </div></section>`;
}

function offseasonStoryCard(article){
  const image = article && newsArticleImage(article);
  const mark = !image || image === "new-lion.png";
  const logo = mark || image.startsWith("assets/branding/");
  return article ? `<article class="v8-card v8-paper oh-story">
        <img loading="lazy" alt="" class="${logo ? "is-mark" : ""}" src="${mark ? "assets/branding/2027/lions-head.svg" : escapeHtml(image)}">
        <div><div class="v8-eyebrow">${escapeHtml(article.category)}${article.date ? " / " + escapeHtml(formatGameDateWithYear(article.date)) : ""}</div>
        <h3 class="v8-story"><button type="button" data-home-news-id="${escapeHtml(article.id)}">${escapeHtml(article.title || "Read article")}</button></h3>
        ${article.summary ? `<p>${escapeHtml(article.summary)}</p>` : ""}</div>
      </article>` : '<p class="v8-card v8-paper">No team news to display.</p>';
}
function offseasonEditorial(season, finals, clips, article) {
  const custom = normalizeSeasonStorylines(state.seasonStorylines || []);
  const notes = custom.length ? custom : !seasonStorylinesUseAutomatic() ? [] : [
    homeOffseasonBiggestWinMoment(finals), homeOffseasonWinStreakMoment(finals, season),
    homeOffseasonPostseasonWinMoment(finals), clips.length && homeOffseasonHighlightMoment("Season highlights", "", clips)
  ].filter(Boolean).slice(0, 2);
  return `<div class="v8-wrap oh-editorial">
    <section>${rewindHeading("Latest news", "", "All news", 'data-home-offseason-action="news"')}
      ${offseasonStoryCard(article)}
    </section>
    <section>${rewindHeading("Offseason notebook")}
      ${notes.map(note => {
        const target = note.highlightId ? `data-home-highlight-id="${escapeHtml(note.highlightId)}"` :
          note.gameId ? `data-home-box-score-game="${escapeHtml(note.gameId)}"` :
          `data-home-offseason-action="${escapeHtml(note.action || "highlights")}"`;
        return `<article class="oh-note"><div class="v8-eyebrow">${escapeHtml(note.cta || seasonStorylineActionLabel(note.action))}</div>
          <h3 class="v8-note"><button type="button" ${target}>${escapeHtml(note.title || note.cta || "Read more")}</button></h3>
          <p>${escapeHtml(note.description)}</p></article>`;
      }).join("") || '<p class="v8-muted">No offseason notes to display.</p>'}
    </section>
  </div>`;
}

function rewindLeaders(season, finals, message) {
  const groups = finals.length ? offseasonLeaderGroups(season) : {};
  function panel(title, mode, items = [], keys) {
    const rows = keys.map(key => items.find(item => item.label === key)).filter(item => item?.leader && (item.label!=="W" || item.scorer(item.leader)>0));
    return `<article class="v8-card v8-panel"><h3>${title}</h3>
      ${rows.map(({ label, leader, scorer, formatter }) =>
        `<button type="button" class="oh-row" data-rewind="stats" data-season="${season}" data-mode="${mode}" data-player="${escapeHtml(leader.player.id)}">
          <span>${escapeHtml(leader.player.name)}<small>${label} leader</small></span>
          <strong class="v8-stat">${formatter(scorer(leader))}</strong>
        </button>`).join("") || `<p>No qualifying ${title.toLowerCase()} leaders yet.</p>`}
    </article>`;
  }
  return `<section class="oh-band"><div class="v8-wrap oh-leaders">
    ${rewindHeading("Season leaders", season + " · Season review", "All stats",
      finals.length ? `data-rewind="stats" data-season="${season}"` : 'data-home-offseason-action="stats"')}
    ${finals.length ? `<div class="oh-pair">${panel("Batting", "hitting", groups.battingLeaders, ["AVG","HITS","RBI"])}
      ${panel("Pitching", "pitching", groups.pitchingLeaders, ["ERA","K","W"])}</div>`
      : `<p class="v8-muted">${message}</p>`}
  </div></section>`;
}

function rewindHighlights(season, clips) {
  const videos = clips.filter(clip => clip.id && /^[\w-]{11}$/.test(clip.youtubeVideoId || ""));
  const featured = selectedSeasonHighlightVideo(videos);
  const video = featured?.youtubeVideoId;
  const thumb = video ? youtubeThumbnailUrl(video) : HOME_OFFSEASON_TEAM_IMAGE;
  const target = video ? `data-home-highlight-id="${escapeHtml(featured.id)}"` :
    'data-home-offseason-action="highlights"';
  return `<section class="v8-wrap oh-highlights">
    ${rewindHeading("Season highlights", "From the archive", "All media", 'data-home-offseason-action="highlights"')}
    <div class="oh-film">
      <img src="${escapeHtml(thumb)}" loading="lazy" decoding="async" alt="">
      <div><div class="v8-eyebrow">${season} · ${video ? "Season video" : "Season archive"}</div>
      <h3>${escapeHtml(featured?.title || (video ? "Season highlights" : "Lions media"))}</h3>
      <p>${escapeHtml(featured ? featured.description || "" : "Browse Media for other published highlights.")}</p>
      <button type="button" class="oh-link" ${target}>
        ${video ? "Watch season highlights" : "Explore Media"} ${inlineChevronIcon("right")}</button></div>
    </div>
  </section>`;
}

// Bind only approved identifiers in the published feed. Null retires this pair.
function launchMast(normal) {
  const edition=window.LionsLaunch;
  if(isAdminMode())return normal();
  if(edition?.phase==='pending')return '<div data-home-pending role="status" aria-label="Loading featured stories"></div>';
  if(edition?.phase!=='ready')return '<section class="v8-wrap home-retry"><p role="status">Featured stories are unavailable.</p><button type="button" class="v8-button" data-home-retry>Try again</button></section>';
  const [a,b]=edition.news;
  if(!a || !b)return normal();
  const read = x=>`<button type="button" class="hf-gold" data-home-news-id="${escapeHtml(x.id)}" aria-label="Read the story: ${escapeHtml(x.title)}">Read the story →</button>`;
  const parts=a.title.match(/^(.+?[.!?])\s+(.+)$/);
  const headline=parts?escapeHtml(parts[1])+" <br><em>"+escapeHtml(parts[2])+"</em>":escapeHtml(a.title);
  return `<section class="v8-wrap hf-home" aria-label="Featured stories"><div class="hf-pair">
    <div class="hf-main hf-story"><img class="hf-logo" src="${escapeHtml(a.imageUrl)}" alt="">
      <div class="hf-copy"><small>Featured story · Oakmont Lions</small>
        <h1 class="v8-title">${headline}</h1>
        <p>${escapeHtml(a.summary)}</p>${read(a)}</div></div>
    <div class="hf-card"><img src="${escapeHtml(b.imageUrl)}" alt="">
      <div><small>Club news${b.imageUrl==="features/ASSET_5.webp"?" · 2026 photo":""}</small><h2>${escapeHtml(b.title)}</h2>
        <p>${escapeHtml(b.summary)}</p>${read(b)}</div></div></div></section>`;
}


function renderPublicOffseason(recentFinals) {
  const config=typeof seasonControl==="undefined"?null:qaHomePreview.projection(seasonControl.current);
  const next = config?String(config.yr+Number(config.phase==="completed")):String(Number(HOME_SEASON_CONFIG.nextSeason) || currentLeagueSeason() + 1);
  const season = String(Number(next) - 1);
  const finals = recentFinals.filter(game => game.date?.startsWith(season + "-"));
  const ids = new Set(finals.map(game => game.id));
  const clips = highlightSourceData().filter(clip => ids.has(clip.gameId));
  const article = globalThis.ContentPublishing?.pick("news",season,teamNewsArticles()) || teamNewsArticles()[0];
  const message = publicHistoryStatus === "loading" ? `Loading ${season} results…` :
    publicHistoryStatus === "ready" ? `No finished games recorded for ${season}.` : `${season} results are currently unavailable.`;
  return `<div data-lions-v8 class="v8-offseason">
    ${typeof seasonControl!=="undefined"&&seasonControl.enabled&&seasonControl.stale?`<p role="status" class="v8-wrap">${config?"Last known season · Offline or unavailable":"Season settings unavailable · Using site defaults"}</p>`:""}
    ${seasonControl.rehearsalHome(launchMast(()=>offseasonMast(next, article)))}
    ${rewindStrip(season, finals, message)}
    ${rewindLeaders(season, finals, message)}
    ${offseasonEditorial(season, finals, clips, article)}
    ${rewindHighlights(season, clips)}
  </div>`;
}
