// ---- launch-stories.js
// Signed-out projection only. No access to the editor journal, library or draft cache.
window.LionsLaunch = (() => {
  const ids = Object.freeze(['oakmont-2027-identity','oakmont-2027-season'])
  const when = 0 // server and data-identity-launched required
  const file = new URL('lions-public/launch-stories',lionsBase)
  const flag = 'data-identity-launched'
  let rows = Object.freeze([]), sequence = 0, highest=0, last='', checked=0
  function allowed(){
    return location.origin==='https://www.oakmontlions.com' && document.documentElement.hasAttribute(flag) &&
      file.origin === new URL(lionsBase).origin && navigator.onLine && Date.now() >= when && !document.hidden
  }
  function render(){
    if(typeof currentView === 'undefined' || typeof state === 'undefined' || !state)return
    if(currentView==='home')renderHome()
    if(currentView==='news')renderTeamNews()
  }
  // Never render the offseason fallback while a homepage decision is pending.
  let phase='pending'
  function clear(wait=false){
    ++sequence
    const next=wait===true||!document.documentElement.hasAttribute(flag)||document.hidden?'pending':'unavailable'
    const changed=phase!==next||rows.length>0
    phase=next
    rows=Object.freeze([])
    if(changed)render()
  }
  document.addEventListener('click',event=>{
    if(event.target.closest?.('[data-home-retry]')&&phase==='unavailable'){
      phase='pending'
      render()
      refresh()
    }
  })
  function exact(o,keys){
    return o && typeof o==='object' && !Array.isArray(o) &&
      Object.keys(o).sort().join('|')===keys.split(' ').sort().join('|')
  }
  const pins=Object.freeze(["bf2b57708832bd18423091656bfacad4720d222fb78dbe83b1d40dc9d63f6124","aebd33741d477eb7d8fe1da8e7a7f68a75dc56c7d508dc64f6602023de458f42"]) // release bindings
  async function parse(p){
    if(!exact(p,'revision stories')||!Number.isSafeInteger(p.revision)||p.revision<1||p.revision<highest||
       !Array.isArray(p.stories)||p.stories.length>2)throw Error()
    const seen=new Set()
    const parsed=await Promise.all(p.stories.map(async a=>{
      if(!exact(a,'id status title summary bodyHtml revision cover')||!ids.includes(a.id)||seen.has(a.id)||
        a.status!=='published'||!Number.isSafeInteger(a.revision)||a.revision<1||a.revision>p.revision||
        ![a.title,a.summary,a.bodyHtml].every(s=>typeof s==='string'&&s.trim()))throw Error()
      seen.add(a.id)
      const bodyHtml=sanitizeNewsBodyHtml(a.bodyHtml)
      const clean=document.createElement('template')
      clean.innerHTML=bodyHtml
      if(!clean.content.textContent.trim())throw Error()
      const art=a.cover
      let imageUrl=a.id===ids[0]?'assets/branding/2027/lions-head.svg':'features/ASSET_5.webp'
      if(art!==null){
        if(!exact(art,'status key')||art.status!=='published'||typeof art.key!=='string'||
            !/^[a-z0-9-]{1,64}$/.test(art.key))throw Error()
        imageUrl=new URL('launch-art/'+a.id+'/'+a.revision+'/'+art.key+'.webp',file).href
      }
      const bytes=new TextEncoder().encode(JSON.stringify([a.id,a.revision,a.title,a.summary,a.bodyHtml,a.cover]))
      const pin=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
      const feature=pins.length===2&&pins[ids.indexOf(a.id)]===pin
      return Object.freeze({revision:a.revision,feature,id:a.id,title:a.title.trim(),summary:a.summary.trim(),bodyHtml,status:'published',
        date:'2027-01-01',createdAt:new Date(when).toISOString(),imageUrl})
    }))
    return parsed.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))
  }
  let inFlight=null
  function refresh(){
    if(allowed()&&inFlight?.ticket===sequence)return inFlight.work
    const work=readStories()
    inFlight={ticket:sequence,work}
    work.finally(()=>{if(inFlight?.work===work)inFlight=null})
    return work
  }
  async function readStories(){
    if(!allowed())return clear()
    const ticket=++sequence
    try {
      const signal=AbortSignal.timeout(8000)
      const read=()=>fetch(file,{credentials:'omit',mode:'cors',cache:'no-store',redirect:'error',signal})
      let res
      try{res=await read()}catch(e){if(e.name!=='TypeError')throw e}
      if((!res||res.status>=500)&&phase==='pending'&&ticket===sequence&&allowed()){
        await new Promise(resolve=>setTimeout(resolve,250))
        if(ticket!==sequence)return
        if(!allowed())return clear()
        res=await read()
      }
      if(res.status!==200||!/^application\/json\b/i.test(res.headers.get('content-type')||'')||
        !/(^|,)\s*no-store\s*(,|$)/i.test(res.headers.get('cache-control')||''))throw Error()
      const text=await res.text()
      if(ticket!==sequence)return
      if(!allowed()||text.length>262144)throw Error()
      const data=JSON.parse(text), parsed=await parse(data)
      if(ticket!==sequence)return
      if(!allowed())return clear()
      const snapshot=JSON.stringify(parsed)
      if(highest===data.revision&&snapshot!==last)throw Error()
      checked=Date.now()
      if(phase==='ready'&&highest===data.revision&&rows.length===parsed.length)return
      phase='ready'
      highest=data.revision
      last=snapshot
      rows=Object.freeze(parsed)
      render()
    }catch{if(ticket===sequence)clear()}
  }
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:[flag]})
  addEventListener('offline',clear)
  addEventListener('online',refresh)
  addEventListener('pagehide',()=>clear(true))
  addEventListener('pageshow',refresh)
  addEventListener('focus',()=>{if(Date.now()-checked>1000)refresh()})
  document.addEventListener('visibilitychange',()=>document.hidden?clear(true):refresh())
  setInterval(()=>{if(allowed()&&['home','news'].includes(currentView))refresh()},30000)
  return Object.freeze({ids,refresh,get phase(){return phase},get news(){return allowed()?rows:[]}})
})()


;
// ---- offseason.js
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
    <div class="hf-main hf-story"><img fetchpriority="high" class="hf-logo" src="${escapeHtml(a.imageUrl)}" alt="">
      <div class="hf-copy"><small>Featured story · Oakmont Lions</small>
        <h1 class="v8-title">${headline}</h1>
        <p>${escapeHtml(a.summary)}</p>${read(a)}</div></div>
    <div class="hf-card"><img fetchpriority="high" src="${escapeHtml(b.imageUrl)}" alt="">
      <div><small>Club news${b.imageUrl==="features/ASSET_5.webp"?" · 2026 photo":""}</small><h2>${escapeHtml(b.title)}</h2>
        <p>${escapeHtml(b.summary)}</p>${read(b)}</div></div></div></section>`;
}


function renderPublicOffseason(recentFinals) {
  const config=typeof seasonControl==="undefined"?null:qaHomePreview.projection(seasonControl.current);
  const next = config?String(config.yr+Number(config.phase==="completed")):String(Number(HOME_SEASON_CONFIG.nextSeason) || currentLeagueSeason() + 1);
  const season = String(Number(next) - 1);
  if(publicHistoryStatus==='loading'&&window.LionsLaunch?.phase==='ready'&&window.LionsLaunch.news.length===2&&!isAdminMode()){
    return '<div data-lions-v8 class="v8-offseason">'+launchMast(()=>'')+'<div class="v8-wrap" role="status" style="padding:24px 0">Loading season results...</div></div>'
  }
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

;
// ---- opponent-cache.js
// Team-only local staging slot. No certified public snapshots yet.
globalThis.pregameSummaries = {};

;
// ---- milestones.js
// Staff only. No local persistence or fallback to demonstration data.
const milestones=(()=>{
 const project='https://unconfigured.invalid'
 const available=()=>location.origin==='https://disabled.invalid'&&location.pathname.startsWith('/jan15-isolated/')&&window.ScorebookSupabase?.url===project
 async function remoteRequest(body){
  const api=window.ScorebookSupabase
  if(!available()||!navigator.onLine)throw Error('Connect to QA and reopen Milestone Watch.')
  const {data,error}=await api.getClient().auth.getSession()
  if(error||!data?.session?.access_token)throw Error('Sign in again.')
  const request={method:'POST',body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',apikey:api.publishableKey,Authorization:'Bearer '+data.session.access_token}}
  for(let i=0;i<2;i++){
   let res,value
   try{
    res=await fetch(project+'/functions/v1/d10/staff',{...request,signal:AbortSignal.timeout(20000)})
    value=await res.json()
   }catch{
    if(!i&&body.operation)continue
    throw Error('Connection interrupted. Reopen and check the saved state before retrying.')
   }
   if(!res.ok)throw Error(({milestones_disabled:'Milestones is disabled.',staff_required:'Staff sign-in required.',inventory_hold:'Confirm the game inventory and order before proceeding.',frozen:'Milestone processing is paused.',review_required:'Records changed or require review. Close and reopen Milestone Watch.'})[value.code]||'Milestones unavailable. Sign in again or retry later.')
   if(!value.result)throw Error('Review required.')
   return value.result
  }
 }

  const format=(v,k)=>k==='INN'?String(Math.floor(v/3))+(v%3?'.'+v%3:''):String(v);
function ranked(rows){
 return rows.filter(x=>x&&x.v>=0&&x.v<x.end).sort((a,b)=>b.v*a.end-a.v*b.end||a.name.localeCompare(b.name)||a.i-b.i);
}
function choose(rows,locks){
 const used=new Set(),pool=ranked(rows);
 const slots=locks.map(key=>{
  const x=pool.find(t=>t.key===key);
  if(!x||used.has(x.id))return null;
  used.add(x.id);return x;
 });
 return slots.map(x=>{
  if(x)return x;
  const next=pool.find(t=>!used.has(t.id)&&t.v*4>=3*t.end);
  if(next)used.add(next.id);
  return next||null;
 });
}
  let ui,tools;
  async function editorAssets(){
    if(!tools){
      const css=document.createElement('link')
      css.rel='stylesheet'
      css.href='/r15/milestone-fonts.css?v=full434-1'
      const js=document.createElement('script')
      js.src='/r15/award-editor-b2127aad46b82cce.js'
      tools=Promise.all([css,js].map(el=>new Promise((ok,fail)=>{
        el.onload=ok;el.onerror=fail;document.head.append(el)
      })))
    }
    await tools
    ui=milestoneUI
  }
  const labels=['The Chase','Milestone Tracker','On Deck'];
  const titles=['Stats Overview','Lions All Time Leaders','Game Day Center'];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const permitted=()=>available()&&document.querySelector('#club[open]')&&isAdminMode()&&accessMode==='admin'&&supabaseAdminEmail;
  function placement(host,key,list,privateView=false){
    const root=host.shadowRoot||host.attachShadow({mode:'open'});
    if(root.openBreakdown)root.removeEventListener('click',root.openBreakdown);
    const idx='ABC'.indexOf(key[0]);
    if(!list?.length){root.innerHTML=privateView?'<p style="color:white">No eligible milestones. Hidden for fans.</p>':'';return}
    root.innerHTML=`<style>${ui.publicCss}
      :host{min-width:0}button:focus-visible{outline:3px solid #ffd180;outline-offset:-3px}
      .head{gap:10px}.head .tag{font-size:11px}dialog{box-sizing:border-box}
      .entry,.tile,.short,.deck{min-width:0;overflow-wrap:anywhere}
      ${privateView?'.A{display:grid;gap:8px}.tile{min-height:118px}.tile+.tile{margin-top:0}':''}
      @container(max-width:500px){.annual{overflow-x:auto}.annual>div{min-width:26px}.hero{flex-wrap:wrap}.ring{flex-shrink:0}.entry .left{white-space:normal}}
    </style><div class="head"><div><h2>Milestone Watch</h2>
      <p>Regular season · Private preview · ${key[0]==='C'?'No lineup assumed · ':''}* NABA coverage · 2019 batting is partial. Pitching starts in 2020.</p></div>
      <span class="tag">${labels[idx]}</span></div>
      <div class="${privateView?'':'solo'}"><div class="${key[0]}">${ui.views[idx](list)}</div></div>
      <dialog id="pop" aria-labelledby="title"></dialog>`;
    root.openBreakdown=e=>{
      const item=e.target.closest('[data-row]');
      if(item)ui.show(root,list.find(x=>x.i===Number(item.dataset.row)));
    };
    root.addEventListener('click',root.openBreakdown);
  }
    // This adapter has no client, app state, persistence or shared game references.
  function rehearsalModel(){
    const modules={'node:assert/strict':ok=>{if(!ok)throw Error('Invalid practice roster')}}
    const factories={}
function require(id){
 if(Object.hasOwn(modules,id))return modules[id]
 if(!Object.hasOwn(factories,id))throw Error('Unknown module')
 const m={exports:{}};factories[id](m);return modules[id]=m.exports
}
factories['./registry.cjs']=function(module){
const {rules,next}=require('./targets.cjs')
const titles={Batting:{G:'games played',R:'runs',H:'hits','2B':'doubles','3B':'triples',HR:'home runs',RBI:'RBI',SB:'stolen bases',BB:'walks'},Pitching:{G:'pitching appearances',GS:'starts',INN:'innings pitched',SO:'strikeouts',W:'wins',CG:'complete games',SV:'saves',SHO:'shutouts'}}
function registry(data,count){
 const rows=new Map(),held={}
 for(const [source,fields] of Object.entries(rules)){
  const players=data[source+'-career'],annual=data[source+'-regular']
  for(const p of players)for(const k of Object.keys(fields)){
   const id=p.ID,key=[id,source,k].join('/'),years=annual.filter(y=>y.ID===id)
   const total=count(p[k],k)
   if(!id||players.filter(v=>v.ID===id).length!==1||!years.length||total===null||new Set(years.map(y=>y.Year)).size!==years.length||
      years.some(y=>!Number.isInteger(y.Year)||y.Year>2026||count(y[k],k)===null)||years.reduce((s,y)=>s+count(y[k],k),0)!==total){
    held[source+'.'+k]=(held[source+'.'+k]||0)+1;continue
   }
   const t=next(source,k,total)
   rows.set(key,{id,k,i:rows.size,t,key:key+'/regular/'+t,p:Number(source==='Pitching'),name:p.Name.split(', ').reverse().join(' '),years:years.map(y=>({Year:y.Year,[k]:y[k]})),total,end:count(t,k),goal:t+' '+titles[source][k],abbr:k==='INN'?'IP':k})
  }
 }
 return {rows,held}
}
module.exports={registry}

}
factories['./targets.cjs']=function(module){
const rules=require('./thresholds.json')
function next(discipline,k,units){
 const list=rules[discipline]?.[k],scale=k==='INN'?3:1
 if(!Array.isArray(list)||!Number.isSafeInteger(units)||units<0)return null
 const last=list.at(-1),step=last-list.at(-2)
 return list.find(x=>x*scale>units)??(last+step*(1+Math.floor((units-last*scale)/(step*scale))))
}
function crossed(d,k,before,after){
 const result=[]
 for(let x=next(d,k,before);x!==null&&x*(k==='INN'?3:1)<=after;x=next(d,k,x*(k==='INN'?3:1)))result.push(x)
 return result
}
function target(row,n){
 const t=next(row.p?'Pitching':'Batting',row.k,n),end=t*(row.k==='INN'?3:1)
 if(t===null)return null
 return {...row,t,end,key:row.key.split('/').slice(0,-1).concat(t).join('/'),goal:t+row.goal.slice(String(row.t).length)}
}
module.exports={next,crossed,target,rules}

}
factories['./source.cjs']=function(module){
// Only normalized inside the trusted, consistent database read.
const assert=require('node:assert/strict')
function roster(y,season,members,hash){
 const s=season[0],published=new Map()
 if(s?.available===true&&Array.isArray(s.snapshot)){
  for(const p of s.snapshot){
   assert(p.id&&!published.has(p.id),'Ambiguous published roster')
   published.set(p.id,p)
  }
 }
 const people=members.map(({id,data})=>{
  const withdrawn=s?.withdrawn?.includes(id)!==false
  const item=published.get(id)
  const listed=data.visible===true&&!withdrawn&&!!item
  return {id,season:y,listed,withdrawn,active:data.active===true,eligible:data.eligible===true,
    verifiedAliases:[],published:listed?item:null}
 })
 return {people,revision:hash([y,people]),complete:season.length===1&&published.size>0&&people.length>0}
}
function committed(x){
 const m=x.manualRecord,l=m?.line
 if(!x.is_final||x.status!=='completed'||x.scoringSource!=='manual'||x.pendingScoring||x.cancelledAt||x.canceledAt||
    m?.version!==1||typeof m.commitId!=='string'||!m.commitId.trim()||m.lineStatus!=='confirmed'||!Number.isFinite(Date.parse(m.updatedAt))||
    l?.version!==2||l.gameId!==x.id||!['home','away'].includes(x.lionsSide)||l.home!==(x.lionsSide==='home'?'lions':'opponent'))return false
 const n=l.rows?.lions?.halves?.length
 if(!Number.isInteger(n)||n<1||n>99||(l.confirmedInnings!=null&&l.confirmedInnings!==n))return false
 return ['lions','opponent'].every(k=>{
  const r=l.rows[k],other=k==='lions'?'opponent':'lions'
  return r?.score===x.score?.[k]&&Number.isInteger(r?.score)&&Array.isArray(r.halves)&&r.halves.length===n&&
    r.halves.every((v,i)=>v?.state==='played'?Number.isInteger(v.runs)&&v.runs>=0:
      v?.state==='skipped'&&k===l.home&&i===n-1&&r.score>x.score[other])&&
    r.halves.reduce((sum,h)=>sum+(h.state==='played'?h.runs:0),0)===r.score
 })
}
const eastern=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(t)
module.exports={roster,committed}

}
factories['./verified-facts.cjs']=function(module){
// Trusted local projection only. UTC, preserve PostgreSQL microseconds. Never accept a browser revision.
const {committed}=require('./source.cjs'),{count}=require('./career.cjs')
const stat={R:['bat','runs'],'2B':['bat','doubles'],'3B':['bat','triples'],HR:['bat','hr'],BB:['bat','bb'],GS:['pitch','gs'],SHO:['pitch','sho'],W:['pitch','decision'],SV:['pitch','decision'],H:['bat','h'],RBI:['bat','rbi'],SB:['bat','sb'],SO:['pitch','k'],INN:['pitch','ip'],CG:['pitch','cg']}
function supportedHits(row,hits){
 // Coverage attests participation for this revision. Only manual H can stand alone.
 const v=row.values
 const valid=x=>(typeof x==='string'||typeof x==='number')&&/^\d+$/.test(String(x))&&Number.isSafeInteger(+x)&&+x<=999
 const supplied=x=>x!==null&&x!==undefined&&x!==''
 if(!valid(v.h)||+v.h!==hits)return false
 if(supplied(v.ab)&&(!valid(v.ab)||hits>+v.ab))return false
 const parts=[v.singles,v.doubles,v.triples,v.hr].filter(supplied)
 if(!parts.every(valid))return false
 const sum=parts.reduce((a,b)=>a+Number(b),0)
 if(parts.length===4)return sum===hits
 return row.hitMode==='manual'&&sum<=hits
}
function project(s,g,links,absent=new Set(),seq){
 const m=/^(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?Z$/.exec(g.updated_at)
 if(!m||!g.id)throw Error('Unproven revision')
 const rev=seq??(Date.parse(m[1]+'Z')*1000+Number((m[2]||'').padEnd(6,'0')))
 if(!Number.isSafeInteger(rev))throw Error('Invalid revision')
 // Only the trusted source adapter can attach a verified game-day ordinal.
 const o=g.officialOrder
 const order=o?.verified===true&&o.game===g.id&&o.date===g.date&&o.revision===g.updated_at&&
  Number.isSafeInteger(o.sequence)&&o.sequence>0?o.sequence:null
 const meta={game:g.id,date:g.date,scope:g.gameType,rev,opponent:g.opponent,order}
 if(g.gameType!=='regular'||!/^2027-\d\d-\d\d$/.test(g.date))return s.ingest(meta)
 const r=g.manualRecord
 if(!committed(g)||g.acknowledged!==true||g.ackCommit!==r.commitId)return s.ingest({...meta,final:false})
 const result=[]
 for(const t of s.rows.filter(Boolean)){
  const ids=links.filter(l=>l.archive===t.id&&l.verified)
  const player=ids[0]?.player
  const unique=ids.length===1&&player&&links.filter(l=>l.player===player&&l.verified).length===1

  const [role,k]=t.k==='G'?[t.p?'pitch':'bat','appearance']:stat[t.k]||[]
  if(unique&&absent.has(role+":"+player))continue
  const rows=r.stats?.lions?.[role]?.filter(x=>x.id===player)||[]
  const effective=(role==='bat'?g.hittingStatEdits:g.pitchingStatEdits)?.[player]
  const raw=rows[0]?.values?.[k]
  const decision=raw==='W'||raw==='L'||raw==='SV'
  const explicitSave=t.k==='SV'&&raw!=='SV'&&rows[0]?.values?.sv!==''&&rows[0]?.values?.sv!=null
  const value=explicitSave?rows[0].values.sv:k==='appearance'?1:k==='decision'?(decision?Number(raw===t.k):null):raw,n=count(value,t.k)
  const matched=explicitSave?(n===effective?.stats?.sv&&n<=1&&(!decision||n===0)):k==='appearance'||(k==='decision'?(raw==='SV'?effective?.stats?.sv===1:effective?.stats?.decision===(raw==='W'?'win':'loss')):n===(k==='ip'?effective?.stats?.outs:count(effective?.stats?.[k],t.k)))
  const verified=!!(unique&&role&&g.confirmedRoles?.[role]===r.commitId&&rows.length===1&&effective?.playerId===player&&effective.gameId===g.id&&effective.manualAppearance===true&&Number.isSafeInteger(n)&&n<=999&&matched&&(t.k!=="H"||supportedHits(rows[0],n))&&require('./credit.cjs')(g,player,t.k,n))
  const source=t.p?'Pitching':'Batting'
  if(!unique&&!s.history(t).some(l=>l.game===g.id))continue
  result.push(s.ingest({...meta,source,id:t.id,stat:t.k,final:true,value:verified?value:null,verified}))
 }
 return result
}
module.exports={project}


}
factories['./thresholds.json']=function(module){
module.exports={
  "Batting": {
    "G": [
      50,
      100,
      150,
      200
    ],
    "H": [
      25,
      50,
      100,
      150,
      200
    ],
    "R": [
      50,
      100,
      150
    ],
    "RBI": [
      50,
      100,
      150
    ],
    "2B": [
      20,
      40,
      60
    ],
    "3B": [
      5,
      10,
      15,
      20
    ],
    "HR": [
      5,
      10,
      15,
      20
    ],
    "SB": [
      25,
      50,
      75,
      100
    ],
    "BB": [
      25,
      50,
      75,
      100
    ]
  },
  "Pitching": {
    "G": [
      20,
      40,
      60
    ],
    "GS": [
      10,
      20,
      30
    ],
    "INN": [
      50,
      100,
      150,
      200
    ],
    "SO": [
      25,
      50,
      100,
      150,
      200
    ],
    "W": [
      5,
      10,
      15,
      20
    ],
    "CG": [
      5,
      10,
      15,
      20
    ],
    "SV": [
      3,
      5,
      10,
      15
    ],
    "SHO": [
      3,
      5,
      10,
      15
    ]
  }
}

}
factories['./career.cjs']=function(module){
const data=archive, sizes={A:3,B:6};
const units={INN:'outs',SO:'strikeouts',G:'games',H:'hits',RBI:'RBI',CG:'complete games',SB:'steals'};
function count(v,k){
 if(v==null||!(k==='INN'?/^\d+(?:\.[012])?$/:/^\d+$/).test(String(v)))return null;
 const [a,b=0]=String(v).split('.');
 return k==='INN'?Number(a)*3+Number(b):Number(a);
}
const format=(v,k)=>k==='INN'?String(Math.floor(v/3))+(v%3?'.'+v%3:''):String(v);
function ranked(rows){
 return rows.filter(x=>x&&x.v>=0&&x.v<x.end).sort((a,b)=>b.v*a.end-a.v*b.end||a.name.localeCompare(b.name)||a.i-b.i);
}
function choose(rows,locks){
 const used=new Set(),pool=ranked(rows);
 const slots=locks.map(key=>{
  const x=pool.find(t=>t.key===key);
  if(!x||used.has(x.id))return null;
  used.add(x.id);return x;
 });
 return slots.map(x=>{
  if(x)return x;
  const next=pool.find(t=>!used.has(t.id)&&t.v*4>=3*t.end);
  if(next)used.add(next.id);
  return next||null;
 });
}
const registry=require('./registry.cjs').registry(data,count)
class Career{
 constructor(){
  this.rows=[];this.changes=new Map();this.gameHeads=new Map();this.events=new Map();this.version=0;
  this.pins=Object.fromEntries(Object.entries(sizes).map(([k,n])=>[k,Array(n).fill(null)]));
  this.retired=new Set();this.allowed=true;
 }
 history(x){
  const days=new Map()
  for(const g of this.changes.values()){
   if(g.id!==x.id||g.stat!==x.k||g.source!==(x.p?'Pitching':'Batting'))continue
   if(!days.has(g.date))days.set(g.date,[])
   days.get(g.date).push(g)
  }
  return [...days.keys()].sort().flatMap(day=>{
   const group=days.get(day)
   if(group.length===1)return group
   const known=group.every(l=>Number.isSafeInteger(l.order)&&l.order>0)&&new Set(group.map(l=>l.order)).size===group.length
   return known?group.sort((a,b)=>a.order-b.order):group.map(l=>({...l,unordered:true}))
  })
 }
 project(x){
  const lines=this.history(x);
  if(lines.some(g=>g.hold)||this.retired.has(x.id))return null;
  const v=x.total+lines.reduce((s,g)=>s+g.value,0)
  x=require('./targets.cjs').target(x,v);if(!x)return null
  const gap=x.end-v;
  return {...x,v,gap,n:format(v,x.k),pct:(v/x.end*100).toFixed(1),unit:gap===1?(units[x.k]||x.goal.slice(String(x.t).length+1)).replace(/s$/,''):(units[x.k]||x.goal.slice(String(x.t).length+1))};
 }
 ingest(g){
  if(!g.game||!Number.isSafeInteger(g.rev)||g.rev<1)return 'excluded';
  // Observe game chronology before looking up any individual statistic.
  const head=this.gameHeads.get(g.game);
  if(head&&g.rev<head.rev)return 'stale';
  if(g.scope!=='regular'||!/^2027-\d\d-\d\d$/.test(g.date)){
   // Keep the high-water mark even for exclusions received before their original final.
   if(head?.rev===g.rev&&head.excluded)return 'duplicate'
   const affected=[...this.changes].filter(([,l])=>l.game===g.game)
   const dispute=head?.rev===g.rev
   this.gameHeads.set(g.game,{rev:g.rev,final:false,excluded:true,scope:g.scope,date:g.date})
   for(const [key,line] of affected){
    if(dispute)this.changes.set(key,{...line,hold:true,reason:'Disputed'})
    else this.changes.delete(key)
   }
   this.version++
   for(const [,line] of affected)this.recompute(line)
   return dispute?'disputed':'excluded'
  }
  if(g.final===false){
   if(head?.rev===g.rev&&!head.final)return 'duplicate';
   this.gameHeads.set(g.game,{rev:g.rev,final:false});
   const affected=[...this.changes].filter(([,l])=>l.game===g.game);
   for(const [key,l] of affected)this.changes.set(key,{...l,hold:true,reason:'Reopened'});
   this.version++;
   for(const [,l] of affected)this.recompute(l);
   return 'review';
  }
  if(g.final!==true)return 'excluded';
  if(head?.rev===g.rev&&!head.final)return 'review';
  // Other lines from the same final revision may still arrive separately.
  if(!head||g.rev>head.rev)this.gameHeads.set(g.game,{rev:g.rev,final:true});
  const row=this.rows.find(x=>x&&x.id===g.id&&x.k===g.stat&&x.p===Number(g.source==='Pitching'));
  if(!row||!['Batting','Pitching'].includes(g.source))return 'review';
  const key=JSON.stringify([g.game,g.source,g.stat,g.id]),old=this.changes.get(key);
  const value=count(g.value,g.stat),next={...g,value,hold:g.verified!==true||value===null};
  if(old&&g.rev<old.rev)return 'stale';
  if(old&&g.rev===old.rev){
   // Replaying either side cannot resolve a dispute. Require a newer verified final.
   if(old.reason==='Disputed')return 'disputed';
   if(old.value===value&&old.verified===g.verified&&old.date===g.date&&old.opponent===g.opponent&&old.order===g.order)return 'duplicate';
   this.changes.set(key,{...old,hold:true,reason:'Disputed',conflictingValue:value});
   this.version++;
   this.recompute(old);
   return 'disputed';
  }
  this.changes.set(key,next);this.version++;
  this.recompute(next);
  return next.hold?'review':'accepted';
 }
 recompute(row){
  for(const base of this.rows.filter(t=>t&&t.id===row.id&&t.k===row.stat&&t.p===Number(row.source==='Pitching'))){
   const {target}=require('./targets.cjs')
   const end=base.total+this.history(base).filter(l=>!l.hold).reduce((v,l)=>v+l.value,0)
   const targets=new Map([...this.events.values()].filter(e=>e.id===base.id&&e.p===base.p&&e.k===base.k).map(e=>[e.key,target(base,e.end-1)]))
   for(let x=target(base,base.total);x&&x.end<=end;x=target(base,x.end))targets.set(x.key,x)
   for(const x of targets.values()){
   const lines=this.history(x),event=this.events.get(x.key),valid=this.project(x);
   let previous=x.total,cross,ambiguous=false
   // Unordered days can contribute totals but cannot identify the crossing game.
   if(!this.retired.has(x.id))for(let i=0;i<lines.length;){
    const line=lines[i++]
    if(line.unordered){
     const day=[line]
     while(i<lines.length&&lines[i].date===line.date)day.push(lines[i++])
     if(day.some(l=>l.hold))break
     const total=day.reduce((n,l)=>n+l.value,0)
     if(previous<x.end&&previous+total>=x.end){ambiguous=true;break}
     previous+=total
     continue
    }
    if(line.hold)break
    if(previous<x.end&&previous+line.value>=x.end){cross=line;break}
    previous+=line.value
   }
   if(!cross&&!event&&!ambiguous)continue
   const signature=cross?JSON.stringify(lines.slice(0,lines.indexOf(cross)+1).map(l=>[l.game,l.rev])):null;
   if(signature&&event?.signature===signature)continue;
   this.events.set(x.key,{...x,lines,previous,signature,cross,status:ambiguous?'Game order required':cross?'Review':valid?'Corrected':lines.find(l=>l.hold&&l.reason)?.reason||'Unresolved',
    works:(event?.works||[]).map(w=>({...w,held:true}))});
   }
  }
 }
 api(staff,request={}){
  const {op,version,key,pins}=request;
  const rows=ranked(this.rows.filter(Boolean).map(x=>this.project(x)));
  if(op==='fan')return Object.fromEntries(Object.entries(this.pins).map(([k,v])=>[k,choose(rows,v).filter(Boolean)]));
  if(!staff||!this.allowed)throw Error('Staff access required');
  if(op!=='read'){
   if(version!==this.version)throw Error('Records changed. Reopen for review.');
   const e=this.events.get(key);
   if(op==='save'){
    if(!Object.hasOwn(this.pins,key)||!Array.isArray(pins)||pins.length!==this.pins[key].length)throw Error('Invalid placement');
    const selected=choose(rows,pins);
    if(pins.some((pin,i)=>pin!==null&&pin!==selected[i]?.key))throw Error('Resolve unavailable or duplicate pins');
    this.pins[key]=pins.slice();
   }else if(op==='verify'&&e?.cross&&e.signature&&e.status==='Review'&&request.confirm===true)e.status='Verified';
   else if(op==='done'&&e?.cross&&e.signature&&e.status==='Verified')e.status='Completed';
   else if(op==='export'&&e?.cross&&e.signature&&e.status==='Verified')return true;
   else throw Error('Review required');
   this.version++;
  }
  return structuredClone({version:this.version,rows,games:{},pins:this.pins,events:[...this.events.values()]});
 }
}
module.exports={registry,Career,choose,ranked,count}
}
factories['./credit.cjs']=function(module){
function scoreDraftModel(){
  const keys=["lions","opponent"];
  function create(){
    const row=()=>({score:"",runs:Array(7).fill(""),hits:"",errors:""});
    return {lions:row(),opponent:row(),innings:""};
  }
  const number=(raw,max=99)=>typeof raw==="string"&&/^(0|[1-9]\d*)$/.test(raw)&&Number(raw)<=max;
  function analyze(data,home){
    const away=keys.find(k=>k!==home), count=data.lions.runs.length;
    const invalid=[], totals={}, complete={};
    if(data.innings!==""&&(!number(data.innings)||Number(data.innings)!==count))invalid.push("innings");
    const result=keys.every(k=>number(data[k].score));
    for(const k of keys){
      const row=data[k];
      for(const field of ["score","hits","errors"]){
        if(row[field]!==""&&!number(row[field],field==="score"?99:999))invalid.push(k+"."+field);
      }
      let sum=0,seen=false;
      complete[k]=true;
      row.runs.forEach((v,i)=>{
        if(v===""){complete[k]=false;return}
        if(v==="X"&&k===home&&i===count-1&&(!data.innings||Number(data.innings)===count)&&result&&Number(row.score)>Number(data[away].score))return;
        if(!number(v)){invalid.push(k+"."+i);complete[k]=false;return}
        seen=true;sum+=Number(v);
      });
      totals[k]=seen||complete[k]?sum:null;
    }
    const full=Number(data.innings)===count&&keys.every(k=>complete[k]);
    const mismatch=result&&full&&keys.some(k=>totals[k]!==Number(data[k].score));
    const outcome=!result?"":data.lions.score===data.opponent.score?"Tie":Number(data.lions.score)>Number(data.opponent.score)?"Lions win":"Lions loss";
    return {invalid,totals,full,mismatch,result,outcome};
  }
  function resize(data,n){
    if(!Number.isInteger(n)||n<1||n>99)return false;
    if(keys.some(k=>data[k].runs.slice(n).some(v=>v!=="")))return false;
    for(const k of keys)while(data[k].runs.length<n)data[k].runs.push("");
    for(const k of keys)data[k].runs.length=n;
    return true;
  }
  function eligible(g){
    if(g?.id&&gameIsFinal(g)&&!g.cancelledAt&&!g.canceledAt)
      return g.manualRecord?.version===1||(!g.manualRecord&&![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(m=>Object.keys(m||{}).length));
    return !!g?.id&&["scheduled","rescheduled","active"].includes(g.status)&&!gameIsFinal(g)&&!gameIsPostponed(g)&&
      !g.cancelledAt&&!g.canceledAt&&!g.events?.length&&!g.atBat?.pitches?.length&&!g.currentPlateAppearanceId&&
      !g.pendingScoring&&!g.score?.lions&&!g.score?.opponent&&
      ![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(map=>Object.keys(map||{}).length);
  }
  // Local-only envelope. Never attach a proposal to a syncable game.
  function validate(d,home){
    if(!keys.includes(home)||!d||typeof d.innings!=="string")return false;
    if(!keys.every(k=>Array.isArray(d[k]?.runs)&&d[k].runs.length>0&&d[k].runs.length<=99&&
      d[k].runs.length===d.lions.runs.length&&[d[k].score,d[k].hits,d[k].errors,...d[k].runs].every(v=>typeof v==="string")))return false;
    return !analyze(d,home).invalid.length;
  }
  function encode(d,id,home){
    if(!id||!validate(d,home))throw Error("Invalid line");
    const value=v=>v===""?null:Number(v);
    const rows={};
    for(const k of keys){
      const r=d[k];
      rows[k]={score:value(r.score),hits:value(r.hits),errors:value(r.errors),
        halves:r.runs.map(v=>v===""?{state:"unknown"}:v==="X"?{state:"skipped"}:{state:"played",runs:Number(v)})};
    }
    return {version:2,gameId:id,home,confirmedInnings:value(d.innings),rows};
  }
  function decode(record,id,home){
    if(record==null)return create();
    if(record.version===1&&validate(record.data,home)){
      // An explicit 376 length can coexist with partial halves.
      return structuredClone(record.data);
    }
    const line=record.line;
    if(![2,3].includes(record.version)||line?.version!==2||line.gameId!==id||line.home!==home)throw Error("Incompatible line");
    const text=n=>{if(n===null)return "";if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid number");return String(n)};
    const d={innings:text(line.confirmedInnings)};
    for(const k of keys){
      const r=line.rows[k];
      d[k]={score:text(r.score),hits:text(r.hits),errors:text(r.errors),runs:r.halves.map(h=>{
        if(h.state==="played"&&h.runs!=null)return text(h.runs);
        if(h.runs===undefined&&(h.state==="skipped"||h.state==="unknown"))return h.state==="unknown"?"":"X";
        throw Error("Invalid half");
      })};
    }
    if(!validate(d,home))throw Error("Invalid line");
    return d;
  }
  function canConfirm(d,home){
    const a=analyze({...d,innings:String(d.lions.runs.length)},home);
    return a.full&&!a.invalid.length;
  }
  return {keys,create,number,analyze,resize,eligible,encode,decode,canConfirm};
}

function pitchingCredit(data,home,k,pitch,proof,analysis,batters=[]){
 const other=k==="lions"?"opponent":"lions",offense=data[other],last=offense.runs.at(-1);
 const starter=pitch.find(r=>r.id===proof?.starter);
 const number=v=>typeof v==="string"&&/^(0|[1-9]\d{0,2})$/.test(v);
 const outs=v=>typeof v==="string"&&/^\d{1,2}(?:\.[012])?$/.test(v)?3*parseInt(v,10)+Number(v.split(".")[1]||0):null;
 const totals=pitch.map(r=>outs(r.values.ip));
 const actual=Number(proof?.outs),max=offense.runs.length*3;
 const walkoff=other===home&&Number(offense.score)>Number(data[k].score)&&Number(offense.score)-Number(last)<=Number(data[k].score);
 const low=last==="X"||walkoff?max-3:max,high=last==="X"?max-3:walkoff?max-1:max;
 const signature=JSON.stringify([home,data.innings,data.lions.score,data.opponent.score,data.lions.runs,data.opponent.runs,proof?.outs,proof?.starter,pitch.map(r=>[r.id,r.values.ip,r.values.runs,r.values.earnedRuns,r.values.decision,r.values.sv])]);
 const result={starter,signature};
 const hold=message=>({...result,message});
 if(!starter)return hold("Starter unknown · Select a verified starter beside a pitcher.");
 if(!analysis.full||analysis.invalid.length||analysis.mismatch||(!analysis.result&&analysis.totals[other]!==Number(offense.score)&&number(offense.score)))return hold("Confirm game length and matching inning totals before awarding credit.");
 if(!number(proof.outs)||actual<1)return hold("Enter verified defensive outs and check every pitching appearance.");
 if(actual<low||actual>high)return hold("Check defensive outs against the final half inning and score.");
 if(totals.includes(null)||totals.reduce((a,b)=>a+b,0)!==actual)return hold("Outs don’t match · Check every pitching line against verified outs.");
 // A scoreless line cannot coexist with positive run-producing evidence.
 const zero=analysis.result&&+offense.score===0;
 const conflicts=[];
 if(zero){
   if(pitch.some(r=>+r.values.hr>0))conflicts.push("HR allowed");
   if(batters.some(r=>+r.values.runs>0))conflicts.push("opposing batter R");
   if(batters.some(r=>+r.values.hr>0||r.points?.some(p=>p.result==="HR")))conflicts.push("opposing batter HR");
   if(batters.some(r=>+r.values.rbi>0))conflicts.push("opposing RBI");
 }
 const reason=conflicts.length?"Shutout withheld · "+conflicts.join(", ")+" conflicts with zero runs. Review the scoring lines.":"";
 if(pitch.length!==1&&reason)return hold(reason);
 if(pitch.length!==1)return hold(analysis.result&&+offense.score===0?"Team shutout only · Multiple pitchers appeared.":"Multiple pitchers · No individual complete game.");
 const v=starter.values;
 if(number(offense.score)&&[v.runs,v.earnedRuns].some(n=>n!==""&&n!=null&&(!number(n)||+n>+offense.score))||
    number(offense.score)&&number(v.runs)&&+v.runs!==+offense.score||v.decision==="SV"||+v.sv>0||
    v.decision==="W"&&+data[k].score<=+offense.score||v.decision==="L"&&+data[k].score>=+offense.score)
   return hold("Pitching line conflicts with the result. Review before confirming.");
 const shutout=!reason&&analysis.result&&+offense.score===0&&v.runs==="0"&&v.earnedRuns==="0";
 const confirmed=proof.confirmed===signature;
 if(reason)return {...result,confirmed,can:true,blocked:true,title:"Complete game",
   message:(confirmed?"Confirmed":"Suggested")+" · Complete game. "+reason};
 if(shutout&&confirmed&&proof.recheckSHO)return {...result,confirmed,can:true,recheck:true,title:"Individual shutout",
   message:"Confirmed · Complete game. Reconfirm individual shutout after correction."};
 const title=shutout?"Complete game + individual shutout":"Complete game";
 return {...result,can:true,confirmed,shutout,title,message:(confirmed?"Confirmed · ":proof.withheld===signature?"Withheld · ":"Suggested · ")+title+
  (!analysis.result?" · Verify scores before awarding a shutout.":!shutout&&+offense.score===0?" · Verify R and ER as zero for a shutout.":"")};
}


const m=scoreDraftModel(),credit=pitchingCredit;makeProof=(line,id,row,proof)=>{const d=m.decode({version:3,line},id,line.home);return credit(d,line.home,"lions",[row],proof,m.analyze(d,line.home),[]).signature}
module.exports=function valid(g,player,key,n){
 if(!['GS','CG','SHO'].includes(key))return true
 if(n!==0&&n!==1)return false
 try{
  const r=g.manualRecord,home=r.line.home,stats=r.stats.lions,proof=stats.pitchCredit
  const data=m.decode({version:3,line:r.line},g.id,home)
  if(!proof?.starter||!stats.pitch.some(p=>p.id===proof.starter)||new Set(stats.pitch.map(p=>p.id)).size!==stats.pitch.length)return false
  if(key==='GS')return n===Number(proof.starter===player)
  const result=credit(data,home,'lions',stats.pitch,proof,m.analyze(data,home),r.stats.opponent.bat)
  if(!result.confirmed||proof.starter!==player)return false
  if(key==='CG')return n===1
  return n===1?result.shutout===true:!result.shutout&&Number(data.opponent.score)>0&&Number(result.starter.values.runs)>0
 }catch{return false}
}

}

    let makeProof
    const archive={}
    for(const [group,fields] of Object.entries(require('./thresholds.json'))){
      const record={Name:'Sample, Casey',ID:'PRACTICE'}
      for(const [k,targets] of Object.entries(fields))record[k]=String(k==='H'?48:targets[0]-1)
      archive[group+'-career']=[record]
      archive[group+'-regular']=[{...record,Year:2026}]
    }
    require('./credit.cjs')

    const {Career,registry}=require('./career.cjs'),{project}=require('./verified-facts.cjs')
    const all=[...registry.rows.values()]
    let career,base,revision,entry
    function start(i){
      base=all[i]
      career=new Career()
      career.rows=[{...base,i:0}]
      entry=null
      revision=0
    }
    start(all.findIndex(x=>x.k==='H'))
    function submit(n,reopen=false){
      const {p,k}=base, player='fixture',id='qa-practice',rev=revision+1
      const role=p?'pitch':'bat',commitId='practice-'+rev
      const updated_at=new Date(Date.UTC(2027,5,1,18,0,rev)).toISOString()
      const g={id,opponent:'Practice Owls',date:'2027-06-01',gameType:'regular',updated_at}
      if(!reopen){
        if(!Number.isSafeInteger(n)||n<0||(['G','W','SV','GS','CG','SHO'].includes(k)?n!==1:k==='INN'?(n<1||n>7):n>(k==='SO'?21:4)))throw Error('Check the practice value.')
        const value=String(n)
        const values=p?{ip:'7',runs:'0',earnedRuns:'0',hr:'0',decision:'W',sv:'0'}:{ab:'4'}
        if(k==='H')values.h=value
        if(k==='INN')values.ip=value
        if(k==='SV')Object.assign(values,{ip:'1',decision:'SV',sv:'1'})
        if(['GS','CG','SHO'].includes(k))Object.assign(values,{gs:'1',cg:'1',sho:'1'})
        const key=({R:'runs','2B':'doubles','3B':'triples',HR:'hr',BB:'bb',RBI:'rbi',SB:'sb',SO:'k'})[k]
        if(key)values[key]=value
        const stats=Object.fromEntries(Object.entries(values).map(([a,b])=>[a,Number(b)]))
        if(p)Object.assign(stats,{outs:3*Number(values.ip),decision:'win'})
        const row={id:player,values,hitMode:'manual'}
        const lineRow=score=>({score,hits:null,errors:null,halves:Array.from({length:7},(_,i)=>({state:'played',runs:i===0?score:0}))})
        const proof={starter:player,outs:'21'}
        const lions={bat:[],pitch:[],[role]:[row],pitchCredit:proof}
        const away=k==='SV'?3:0
        const line={version:2,gameId:id,home:'opponent',confirmedInnings:7,rows:{lions:lineRow(4),opponent:lineRow(away)}}
        if(['GS','CG','SHO'].includes(k)){
          proof.confirmed=makeProof(line,id,row,proof)
        }
        Object.assign(g,{is_final:true,status:'completed',scoringSource:'manual',lionsSide:'away',
          score:{lions:4,opponent:away},acknowledged:true,ackCommit:commitId,confirmedRoles:{[role]:commitId},
          manualRecord:{version:1,commitId,updatedAt:updated_at,lineStatus:'confirmed',line,stats:{lions,opponent:{bat:[]}}},
          [p?'pitchingStatEdits':'hittingStatEdits']:{[player]:{playerId:player,gameId:id,manualAppearance:true,stats}}})
      }
      const next=Object.assign(new Career(),structuredClone(career))
      const result=project(next,g,[{player,verified:true,archive:base.id}],new Set(),rev)
      if(reopen?result!=='review':result?.[0]!=='accepted')throw Error('Check the practice line. No changes were made.')
      career=next
      revision=rev
      entry=reopen?null:n
    }
    return {all,start,submit,get base(){return base},get revision(){return revision},get entry(){return entry},
      request:r=>career.api(true,r)}
  }


  const canPractice=()=>!!permitted()&&location.protocol==='https:'&&location.host==='disabled.invalid'
  async function launch(studio=false,testing=false){
    if(testing&&!canPractice())return
    const actor=permitted();
    const lab=testing&&actor?rehearsalModel():null
    if(!actor||document.querySelector('#watchLab'))return;
    await editorAssets();if(actor!==permitted()||document.querySelector('#watchLab'))return;
    const dialog=document.createElement('dialog');
    dialog.id='watchLab';dialog.setAttribute('aria-label',lab?'QA test game · Fictional milestones':'Milestone Watch · Private preview');
    dialog.style.cssText='background:#080f1b;color:white;border:1px solid #394c61;padding:0;width:min(1360px,100%);max-width:100%;height:96dvh;max-height:100dvh;overscroll-behavior:contain';
    document.body.append(dialog);
    dialog.append(document.createElement('div'));
    const shell=dialog.firstChild.attachShadow({mode:'open'});
    const css=`<style>${ui.adminCss}
     :host{margin:0;display:block}*{box-sizing:border-box}.pad{padding:14px 22px 40px}
     .lab{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#ffcc73;padding:10px 20px;font-size:12px;border-bottom:1px solid #394c61}
     .lab button[aria-pressed=true]{background:var(--gold);color:#041a34}
     button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #7ad3ff;outline-offset:2px}
     .lab,.lab div,.actions{flex-wrap:wrap}#errors:not(:empty){padding:12px;background:#642c1c;color:white;position:sticky;top:0;z-index:9}
     #games{width:100%;margin-top:6px}input[type=checkbox]{width:18px;height:18px;min-height:0}#preview,#stage,.grid>*,.slot,.info,.templateList,.studio>*{min-width:0}
     .info,.templateList button{overflow-wrap:anywhere}footer{position:sticky;bottom:0}.slot,button,input,select{scroll-margin-block:70px 100px}
     @media(max-width:720px){.pad{padding:8px 9px 32px}footer{position:static}.lab{padding:8px}.lab button{font-size:12px;padding:7px}.slot{flex-wrap:wrap}.slot .info{min-width:104px}.slot button{padding:7px}.tabs button{min-width:0}.tabs strong{overflow-wrap:anywhere}.templateList{grid-template-columns:repeat(3,minmax(0,1fr))}.templateList button{min-width:0}.feature .count{font-size:80px}.hero p{max-width:100%}.studio,.inbox{display:grid;grid-template-columns:minmax(0,1fr)}}
    </style>`;
    shell.innerHTML=css+`<div class="lab"><div><button id="exit">← ${lab?'Exit test':studio?'Creative Studio':'Clubhouse'}</button>
      ${lab?'<button id="practice">Test game</button>':''}<button id="watch">Milestone Watch</button> <button id="review">Recognition</button></div><b>${lab?'QA TEST · FICTIONAL · THIS WINDOW ONLY':'PRIVATE · 2027'}</b></div>
      <div role="alert" id="errors"></div><div class="pad"></div>`;
    const get=id=>shell.getElementById(id),pad=shell.querySelector('.pad');
    let state,place=0,game='',draft,showSaved=false,screen='',busy=false;
    const active=()=>dialog.open&&actor===permitted()&&(!lab||canPractice());
    const timer=setInterval(()=>{if(!active())dialog.close()},250);
    dialog.onclose=()=>{clearInterval(timer);dialog.remove()};
    dialog.showModal();
    const error=e=>{get('errors').textContent=e.message;dialog.scrollTop=0};
    async function send(req){
      if(!active()||busy)throw Error('Staff access or refresh required');
      busy=true;
      try{
        const request=lab?lab.request:remoteRequest;
        const result=await request(req.op==='read'?req:{...req,version:state.version,...(req.op==='export'?{}:{operation:crypto.randomUUID()})});
        if(!active())throw Error('Staff session ended');
        if(req.op!=='export')state=result;
        get('errors').textContent='';
      }finally{busy=false}
    }
    const reset=()=>{draft=structuredClone(state.pins);if(!Object.hasOwn(state.games,game))game=Object.keys(state.games)[0]||"";showSaved=false};
    const key=()=>place===2?'C:'+game:'AB'[place];
    const dirty=k=>JSON.stringify(draft[k])!==JSON.stringify(state.pins[k]);
    const anyDirty=()=>Object.keys(draft||{}).some(dirty);
    function frame(view,html){
      screen=view;dialog.scrollTop=0;
      for(const id of (lab?['practice','watch','review']:['watch','review']))get(id).setAttribute('aria-pressed',String(id===view));
      pad.replaceChildren(document.createElement('div'));
      const root=pad.firstChild.attachShadow({mode:'open'});
      root.innerHTML=css+html;
      pad.tabIndex=-1;pad.focus({preventScroll:true});
      return root;
    }
    const leave=()=>!busy&&(!(anyDirty()||screen==='art')||confirm('Discard private changes and leave this view?'));
    const exitAllowed=()=>leave()&&(!lab||!lab.revision||screen==='art'||confirm("Exit and clear the test game? Downloaded graphics stay on this device."));
    get('exit').onclick=()=>{if(exitAllowed())dialog.close()};
    dialog.oncancel=e=>{if(!exitAllowed())e.preventDefault()};
    get('watch').onclick=()=>{if(leave()){reset();watch()}};
    get('review').onclick=()=>{if(leave()){reset();review()}};
    function watch(){
      const root=frame('watch',ui.admin);
      const $=s=>root.getElementById(s);
      $('water').src=ui.logo;
      let index,choice;
      function draw(msg=''){
        const k=key(),locks=draft[k],list=choose(state.rows,locks);
        $('tabs').innerHTML=titles.map((t,i)=>`<button data-place="${i}" ${i===2&&!game?'disabled title="No upcoming regular-season games"':''} aria-pressed="${i===place}"><span class="letter">${'ABC'[i]}</span><div><strong>${t}</strong><small>${labels[i]} · ${[3,6,4][i]} spots</small></div><sup>${Object.keys(draft).some(j=>j[0]==='ABC'[i]&&dirty(j))?'Draft':''}</sup></button>`).join('');
        $('context').innerHTML=(place===2?`<div class="game"><label>Pregame · This game only<select id="games">${Object.entries(state.games).map(([id,label])=>`<option value="${esc(id)}" ${id===game?'selected':''}>${esc(label)}</option>`).join('')}</select></label><div class="note">No lineup assumed.</div></div>`:'')+
          '<details><summary>How Automatic works</summary><p>Eligible from 75% to below 100%, ordered by unrounded progress then name. Pins reserve players first. One spot per player. Reached or unavailable targets release their spot.</p></details>';
        if($('games'))$('games').onchange=e=>{game=e.target.value;showSaved=false;draw();$('games').focus()};
        const count=locks.filter((v,i)=>v&&v===list[i]?.key).length;
        $('mode').textContent=count?count+' pinned · '+(locks.length-count)+' auto':'Automatic';
        $('slots').innerHTML=list.map((x,i)=>{
          const pinned=locks[i]&&x?.key===locks[i];
          return `<div class="slot ${pinned?'lock':''}"><span class="index">0${i+1}</span><div class="info"><strong>${x?esc(x.name):'Empty spot'}</strong>
          <span class="pill ${pinned?'gold':''}">${pinned?'Pinned':'Auto'}</span>
          <p>${x?x.goal+' · '+x.pct+'%':''}</p>${locks[i]&&!pinned?'<div class="notice">Pin paused · resolve unavailable target</div>':''}</div>
          <button data-edit="${i}">${pinned?'Change':'Override'}</button></div>`;
        }).join('');
        $('restore').disabled=!locks.some(Boolean);
        $('discard').disabled=$('save').disabled=!dirty(k);
        $('status').textContent=msg||(dirty(k)?'Private draft · Save this placement only':'No pending changes here');
        preview();
      }
      function preview(){
        for(const id of ['draft','saved'])$(id).setAttribute('aria-pressed',String((id==='saved')===showSaved));
        $('previewText').textContent=(showSaved?'Saved':'Private draft')+' · '+labels[place];
        placement($('stage'),key(),choose(state.rows,(showSaved?state.pins:draft)[key()]).filter(Boolean),true);
      }
      function options(){
        const q=$('q').value.trim().toLowerCase(),kind=$('kind').selectedIndex,locks=draft[key()];
        const users=new Set(locks.map((v,i)=>i===index?null:state.rows.find(r=>r.key===v)?.id));
        const pool=state.rows.filter(x=>(!kind||x.p===kind-1)&&(x.name+' '+x.goal+' '+x.abbr).toLowerCase().includes(q));
        $('options').innerHTML=pool.map(x=>`<button data-choice="${x.i}" aria-pressed="${choice===x.key}" ${users.has(x.id)?'disabled':''}><div class="info">${esc(x.name)} · ${x.goal}<small>${x.pct}% complete · ${x.gap} ${x.unit} away</small></div>
          <span class="tag">${users.has(x.id)?'Pinned':x.v*4<x.end*3?'Manual only':'Eligible'}</span></button>`).join('')||'No matching milestones.';
        $('apply').disabled=!pool.some(x=>x.key===choice&&!users.has(x.id));
        $('explain').textContent=$('apply').disabled?'Select a milestone.':'Other automatic spots will rebalance.';
      }
      $('q').oninput=$('kind').onchange=options;
      $('cancel').onclick=()=>$('chooser').close();
      function change(fn){fn();showSaved=false;draw();root.querySelector('[data-edit="'+index+'"]')?.focus()}
      $('apply').onclick=()=>{$('chooser').close();change(()=>draft[key()][index]=choice)};
      $('auto').onclick=()=>{$('chooser').close();change(()=>draft[key()][index]=null)};
      $('restore').onclick=()=>change(()=>draft[key()].fill(null));
      $('discard').onclick=()=>change(()=>draft[key()]=state.pins[key()].slice());
      $('save').onclick=async()=>{
        const k=key(),pins=draft[k].slice();
        try{await send({op:'save',key:k,pins});draw((lab?'Saved for this test · ':'Saved privately · ')+k)}
        catch(e){error(e)}
      };
      $('draft').onclick=()=>{showSaved=false;preview()};
      $('saved').onclick=()=>{showSaved=true;preview()};
      $('previewJump').onclick=()=>$('draft').focus();
      $('returnTo').onclick=()=>root.querySelector('[data-edit]').focus();
      root.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b)return;
        const d=b.dataset;
        if('place'in d){place=+d.place;showSaved=false;draw();root.querySelector('[data-place="'+place+'"]').focus()}
        if('edit'in d){
          index=+d.edit;choice=null;$('kind').selectedIndex=0;$('q').value='';
          $('instruction').textContent=labels[place]+' · Spot '+(index+1);options();$('chooser').showModal();$('q').focus()
        }
        if('choice'in d){choice=state.rows.find(x=>x.i===+d.choice).key;options();root.querySelector('[data-choice="'+d.choice+'"]').focus()}
      });
      draw();
    }

        function practice(){
      const {base,entry,revision}=lab
      const binary=['G','GS','W','CG','SV','SHO'].includes(base.k)
      const max=binary?1:base.k==='INN'?7:base.k==='SO'?21:4
      const needed=base.k==='INN'?(base.end-base.total)/3:base.end-base.total
      const label=base.k==='H'?'Hits in 4 at-bats':base.k==='INN'?'Full innings pitched':base.goal.slice(String(base.t).length+1)
      const line=state.events[0], reached=!!line?.cross
      const total=entry===null?base.total:base.total+entry*(base.k==='INN'?3:1)
      const root=frame('practice',`<style>
      .practice{max-width:740px;margin:clamp(10px,4vw,50px) auto;font:16px/1.5 system-ui;color:#f1f4f8}
      .practice h1{font:800 clamp(26px,4vw,40px)/1.08 system-ui;margin:8px 0}
      .practice small{color:#ffcd75;font:700 12px/1.5 system-ui;letter-spacing:.09em}
      .practice form{background:#0d223b;border:1px solid #324860;border-radius:16px;padding:clamp(14px,3vw,26px);margin:18px 0}
      .practice label{display:block;font-weight:700;margin:12px 0 6px}
      .practice :is(button,input,select){font:600 16px system-ui;min-height:46px;padding:10px 14px;border-radius:9px}
      .practice :is(input,select){background:#061629;color:white;width:100%;border:1px solid #52677c}
      .practice input{width:102px;font-size:24px}
      .practice button{cursor:pointer;color:white;background:#213b57;border:1px solid #45617d}
      .practice .main{color:#04172b;background:#f5bd5a;border:0}
      .practice p{font-size:15px;color:#cbd7e5;margin:8px 0}
      .practice .row{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:16px}
      .practice .meter{height:8px;border-radius:8px;background:#344a60;overflow:hidden;margin:12px 0}
      .practice .meter div{height:100%;background:#efb655}
      </style><section class="practice">
      <small>GAME CENTER · FICTIONAL FINAL · JUN 1, 2027</small>
      <h1>Lions vs. Practice Owls</h1>
      <p>Practice with Casey Sample. Only this window sees the game. Closing or reloading clears it.</p>
      <form><label for="scenario">Career target</label>
      <select id="scenario">${lab.all.map((x,i)=>`<option value="${i}" ${x===base?'selected':''}>${x.p?'Pitching':'Batting'} · ${x.goal}</option>`).join('')}</select>
      <p>Changing targets starts a new practice game.</p>
      <div class="row"><strong>${format(total,base.k)} / ${base.goal}</strong><small>${reached?line.status.toUpperCase():revision&&entry===null?'REOPENED':entry===null?'BEFORE GAME':'BELOW TARGET'}</small></div>
      <div class="meter"><div style="width:${Math.min(100,total/base.end*100)}%"></div></div>
      <p>Opening total ${format(base.total,base.k)} · ${needed} needed · Final 4–${base.k==='SV'?3:0}${revision?' · Revision '+revision:''}</p>
      <label for="line">${binary?'Confirm '+label:label}</label>
      <input id="line" type="number" inputmode="numeric" required min="${binary||base.k==='INN'?1:0}" max="${max}" step="1" value="${entry??needed}">
      <p>${binary?'Use 1 for a confirmed credit. Reopen to withdraw the result.':base.k==='H'?'Try 2 hits, then correct to 1 to withdraw recognition.':'Enter a whole number up to '+max+'.'} Other game facts are simulated.</p>
      <div class="row"><button class="main" type="submit">${entry===null?'Complete test game':'Save correction'}</button>
      ${entry!==null?'<button type="button" id="reopen">Reopen game</button>':''}</div></form>
      <div role="status">${reached?'Target reached. Review before downloading a graphic.':line?'Recognition paused. Discard any earlier download.':'No shared score, roster or award changes.'}</div>
      <div class="row">${line?'<button id="queue" class="main">Review in Creative Studio →</button>':''}<button id="resetGame">Reset scenario</button></div></section>`)
      const el=id=>root.getElementById(id)
      const refresh=()=>{state=lab.request({op:'read'});reset();practice()}
      const change=i=>{
        if(revision&&!confirm('Discard this fictional game and its recognition history?')){el('scenario').value=base.i;return}
        lab.start(i);refresh()
      }
      el('scenario').onchange=e=>change(+e.target.value)
      el('resetGame').onclick=()=>change(base.i)
      if(el('queue'))el('queue').onclick=review
      function finish(reopen){
        if(!active())return
        try{const n=el('line').valueAsNumber;if(!reopen&&entry===n){error(Error('Change the value or reopen this game to correct it.'));return}lab.submit(n,reopen);refresh()}catch(e){error(e)}
      }
      root.querySelector('form').onsubmit=e=>{e.preventDefault();if(e.target.reportValidity())finish(false)}
      if(el('reopen'))el('reopen').onclick=()=>finish(true)
    }
    if(lab)get('practice').onclick=()=>{if(leave()){reset();practice()}}


    function review(){
      const root=frame('review','<div class="pagehead"><h1>Milestone Watch</h1><p>Game Review / Recognition queue · confirmed manual finals</p></div><div id="events"></div>');
      const host=root.getElementById('events');
      if(!state.events.length)host.innerHTML='<p>No achievements to verify. The five Studio templates unlock after staff verification.</p>';
      for(const event of state.events){
        const {key,name,goal,t,cross,status,works,total,previous,years,k}=event;
        const unit=goal.slice(String(t).length+1);
        const card=document.createElement('section');
        card.className='inbox';
        const verified=status==='Verified',held=works.filter(w=>w.held).length;
        const current=state.rows.find(x=>x.key===key);
        card.innerHTML=`<div class="panel"><section class="feature"><img alt="" src="${ui.logo}"><div class="tag">${cross?'★ Milestone reached':'Recognition paused'} · ${status}</div>
          <h2>${esc(name)}</h2><div class="flex"><span class="count">${cross?t:current?.n||'—'}</span><span class="unit">Career<br>${unit}</span></div>
          <p>${cross?'Oakmont vs. '+esc(cross.opponent)+' · revision '+cross.rev:'Corrected or unresolved record'}</p></section>
          ${cross?`<div class="calc"><div><b>${format(previous,k)}</b><small>Previous</small></div><div><b>+${format(cross.value,k)}</b><small>Game</small></div><div><b>${format(previous+cross.value,k)}</b><small>Career</small></div></div>`:''}
          <div class="body">${status==='Review'?'<label class="check"><input type="checkbox" data-verify> I checked this player, game, revision and total.</label><button class="primary wide" data-create disabled>Confirm &amp; create graphic →</button>':verified?'<button class="primary wide" data-create>Open Creative Studio →</button>':''}
          <p>Private review only · No automatic posting.</p></div></div>
          <div class="stack"><section class="panel"><div class="title"><h2>Regular-season history</h2></div><div class="body">${lab?"Fictional":"NABA"} · ${esc(event.id)} · ${format(total,k)} through 2026
          <details class="history"><summary>Check year-by-year totals</summary>${years.map(y=>`<div><span>${y.Year}</span><b>${y[k]}</b></div>`).join('')}</details>
          ${event.lines.map(l=>`<p>${esc(l.opponent)} · ${esc(l.date)} · revision ${l.rev} · ${l.hold?'Unresolved':'+'+format(l.value,k)}</p>`).join('')}
          <p>2019 batting is partial. Pitching starts in 2020.</p>
          <p>${cross?'Target reached. Removed from automatic picks.':current?'Back on watch · '+current.gap+' '+current.unit+' away.':'Held for identity or data review.'}</p>
          <p>* NABA coverage · 2019 batting is partial. Pitching starts in 2020.</p></div></section>
          <section class="panel"><div class="title"><h2>Download only</h2></div><div class="body">
          ${!cross?'<p class="warning">Recognition on hold. Verify a new crossing before exporting.</p>':''}
          <p>Images stay on this device. Recheck any downloads after a correction.</p>
          ${verified?'<button data-complete>Mark complete</button>':''}</div></section></div>`;
        host.append(card);
        const verify=card.querySelector('[data-verify]'),create=card.querySelector('[data-create]'),done=card.querySelector('[data-complete]');
        if(verify)verify.onchange=()=>create.disabled=!verify.checked;
        if(done)done.onclick=async()=>{try{await send({op:'done',key});review()}catch(e){error(e)}};
        if(create)create.onclick=async()=>{
          try{
            if(!verified)await send({op:'verify',key,confirm:verify.checked});
            const live=state.events.find(x=>x.key===key);
            if(!active()||live?.status!=='Verified')return;
            const editor=frame('art',ui.editor);
            await milestoneArt(editor,live,ui.logo,send,review,!!lab);
          }catch(e){error(e)}
        };
      }
    }
    try{await send({op:'read'});reset();lab?practice():studio?review():watch()}catch(e){error(e);get('watch').disabled=get('review').disabled=true}
  }
  return {launch,available,canPractice,readBadges:async()=>{if(!canPractice())throw Error();return remoteRequest({op:'badges'})}};
})();

;
// ---- pregame.js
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


;
// ---- game-day.js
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

;
// ---- public-schedule.js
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

;
// ---- mobile-statistics.js
// Shared mobile statistics controls. The sport-specific adapter supplies the
// columns, row renderer and scoped select options. No statistics live here.
const mobileStatistics = (() => {
  const phone = matchMedia("(max-width:700px), (max-width:950px) and (max-height:520px)");
  let active;
  phone.addEventListener("change", () => active?.resize());

  function attach({root,title,presets,read,update,definitions,game,qualification,scope}) {
    const panel = root.querySelector(".ms-panel");
    const scroll = panel.querySelector(".ba-scroll");
    const find = selector => root.querySelector(selector);
    const icon = (path) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${path}</svg>`;
    panel.insertAdjacentHTML("afterbegin",`<div class="ms-tools">
      <div class="ms-title"><button class="ms-close" type="button">× Close</button>
        <h2 class="ba-title"><span>Player </span>${title} Statistics</h2>
        <button class="ms-info" aria-label="Stat definitions">ⓘ</button></div>
      <div class="ms-search"><label>${icon('<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>')}<input type="search" placeholder="Search" aria-label="Search players by name or number"></label>
        <button class="ms-filter">${icon('<path d="M2 5h20M6 11h12M10 17h4"/>')} Filters<span></span></button></div>
      <div class="ms-modes" role="group" aria-label="Table view"><button data-mode-key="quick">Quick Stats</button><button data-mode-key="full">Full Stats</button></div>
      <select class="ms-preset" aria-label="Statistical preset">${presets.map(name=>`<option value="${name}">${name==="Standard"?"Standard Stats":name}</option>`).join("")}</select>
      <div class="ms-summary"><span role="status"></span><button class="ms-expand">⛶ Expand</button></div>
      </div>`);
    panel.insertAdjacentHTML("beforeend",'<div class="ms-hint" hidden>← &nbsp; Swipe to see more statistics &nbsp; →</div>');
    root.insertAdjacentHTML("beforeend",`<dialog class="ms-sheet" aria-label="Filters">
      <div class="ms-title"><h2>Filters</h2><button aria-label="Close filters">×</button></div>
      <label>Show<select>${qualification.innerHTML}</select></label>
      <label>Game<select>${game.innerHTML}</select></label>
      <div class="ms-actions"><button>Reset</button><button>Apply Filters</button></div></dialog>
      <dialog class="ms-expanded" aria-label="Expanded ${title} statistics"></dialog>`);
    const expanded = find(".ms-expanded"), sheet = find(".ms-sheet");
    const [players,games] = sheet.querySelectorAll("select");
    const [close,reset,apply] = sheet.querySelectorAll("button");
    const search = find(".ms-search input");
    const expand = find(".ms-expand");
    const hint = find(".ms-hint");
    const anchor = document.createComment("Inline statistics");
    panel.before(anchor);
    let saved;
    function guidance() {
      hint.hidden = !phone.matches || scroll.scrollWidth <= scroll.clientWidth+1;
      panel.style.setProperty("--ms-progress",100*(scroll.scrollLeft+scroll.clientWidth)/Math.max(1,scroll.scrollWidth)+"%");
      panel.classList.toggle("ms-more",!hint.hidden && scroll.scrollLeft+scroll.clientWidth < scroll.scrollWidth-2);
    }
    function sync(count) {
      root.classList.toggle("ms-phone",phone.matches);
      if (!phone.matches) return;
      const state = read();
      const small = state.mode==="quick";
      panel.classList.toggle("ms-quick",small);
      panel.querySelectorAll("[data-mode-key]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.modeKey===state.mode)));
      find(".ms-preset").hidden = !small;
      find(".ms-preset").value = state.quickPreset;
      if (search.value!==state.query) search.value = state.query;
      const filters = Number(state.qualified)+Number(game.value!=="all");
      find(".ms-filter span").textContent = filters ? " ("+filters+")" : "";
      find(".ms-summary span").textContent = [
        count ? count+(count===1?" player":" players") : "No matching players",
        state.pitchersOnly ? "Pitchers Only" : state.qualified ? "Qualified" : "", game.value!=="all" ? game.selectedOptions[0].text : scope,
        small ? "" : scroll.querySelector('th[aria-sort]:not([aria-sort="none"]) button')?.textContent
      ].filter(Boolean).join(" · ");
      requestAnimationFrame(guidance);
    }

    function open(push) {
      if (expanded.open || !phone.matches) return;
      saved = {y:window.scrollY,top:scroll.scrollTop,left:scroll.scrollLeft,preset:read().preset};
      if (push) history.pushState({...history.state,expandedStats:true},"",location.href);
      expanded.append(panel);
      expanded.showModal();
      find(".ms-close").focus({preventScroll:true});
      scroll.scrollLeft = saved.left;
      scroll.scrollTop = saved.top;
      guidance();
    }
    function collapse() {
      if (!expanded.open) return;
      if (sheet.open) sheet.close();
      if (definitions.open) definitions.close();
      expanded.close();
      anchor.after(panel);
      scroll.scrollTop = saved.top;
      scroll.scrollLeft = saved.preset===read().preset ? saved.left : 0;
      expand.focus({preventScroll:true});
      window.scrollTo({top:saved.y,behavior:"instant"});
      guidance();
    }
    function dismiss() {
      if (history.state?.expandedStats) history.back();
      else collapse();
    }
    expand.onclick = ()=>open(true);
    find(".ms-close").onclick = dismiss;
    expanded.oncancel = e => { e.preventDefault(); dismiss(); };
    find(".ms-info").onclick = ()=>definitions.showModal();
    find(".ms-filter").onclick = ()=>{
      players.value = qualification.value;
      games.value = game.value;
      sheet.showModal();
    };
    close.onclick = ()=>sheet.close();
    reset.onclick = ()=>{ players.value="all"; games.value="all"; };
    apply.onclick = ()=>{
      sheet.close();
      update({pitchersOnly:players.value==="pitchers",qualified:players.value==="qualified",game:games.value});
    };
    search.oninput = ()=>update({query:search.value});
    find(".ms-preset").onchange = e=>update({quickPreset:e.target.value});
    panel.querySelectorAll("[data-mode-key]").forEach(b=>b.onclick=()=>update({mode:b.dataset.modeKey}));
    scroll.addEventListener("scroll",guidance,{passive:true});
    panel.addEventListener("click",e=>{
      if (expanded.open && e.target.closest("[data-stat-player]")) {
        collapse();
        history.replaceState({...history.state,expandedStats:false},"");
      }
    });
    const observer = new ResizeObserver(guidance);
    observer.observe(scroll);
    active = {
      resize() {
        if (!phone.matches) {
          if (sheet.open) sheet.close();
          if (expanded.open) dismiss();
        }
        update({});
      },
      pop() {
        if (expanded.open && !history.state?.expandedStats) { collapse(); return true; }
        if (history.state?.expandedStats && phone.matches) { update({mode:"full"}); open(false); return true; }
        return false;
      },
      destroy() { observer.disconnect(); }
    };
    if (history.state?.expandedStats && phone.matches) {
      requestAnimationFrame(()=>{
        if (!root.isConnected || !history.state?.expandedStats) return;
        update({mode:"full"});
        open(false);
      });
    }
    return sync;
  }
  return {
    attach, isPhone:()=>phone.matches, pop:()=>active?.pop(),
    detach() { active?.destroy(); active = null; }
  };
})();

;
// ---- public-analytics.js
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

;
// ---- public-batting.js
// Public presentation only. No data fetching, scoring writes or saved preferences.
const publicBatting = (() => {
  const columns = {
    gp:["GP","Games played. Team GP counts games in the leader qualification window, including games underway with recorded data."],
    pa:["PA","Plate appearances"], ab:["AB","At bats"], h:["H","Hits"], singles:["1B","Singles"],
    doubles:["2B","Doubles"], triples:["3B","Triples"], hr:["HR","Home runs"],
    runs:["R","Player runs use recorded advances home. Team runs use the Lions game scores, which can include runs without player attribution."],
    rbi:["RBI","Runs batted in"], sb:["SB","Recorded stolen bases"],
    cs:["CS","Recorded caught stealing. A dash indicates no confirmed count. Older records may omit attempts, so steal percentages are withheld."],
    po:["PO","Picked off"], roe:["ROE","Reached on error"], errors:["E","Offensive events marked with an error on the play"],
    avg:["AVG","Hits divided by at bats"], obp:["OBP","Hits, walks and hit-by-pitches divided by AB + BB + HBP + sacrifices"],
    slg:["SLG","Total bases divided by at bats"], ops:["OPS","On-base percentage plus slugging"],
    bb:["BB","Walks"], k:["K","Strikeouts"], hbp:["HBP","Hit by pitch"],
    bbRate:["BB%","Walks per plate appearance"], kRate:["K%","Strikeouts per plate appearance"],
    ratio:["BB/K","Walks per strikeout. INF indicates walks with no strikeouts."],
    tb:["TB","Total bases from hits, counting one for a single through four for a home run"],
    sac:["SAC","Sacrifices"], dp:["DP","Double plays"], fc:["FC","Fielder’s choice"],
    go:["GO","Ground outs"], lo:["LO","Line outs"], fo:["FO","Fly outs"],
    babip:["BABIP","Hits minus home runs divided by AB − K − HR + sacrifices."],
    woba:["wOBA","Weighted on-base average. The app divides 0.69 × BB + 0.72 × HBP + 0.89 × 1B + 1.27 × 2B + 1.62 × 3B + 2.10 × HR by AB + BB + HBP + sacrifices."],
    risp:["RISP","Hits divided by at bats with runners in scoring position"]
  };
  const presets = {
    Standard:"gp ab h runs doubles triples hr rbi sb avg obp slg ops",
    "Plate Discipline":"pa bb k hbp bbRate kRate ratio",
    Power:"h doubles triples hr slg tb",
    Baserunning:"runs sb cs po",
    "All Stats":Object.keys(columns).join(" ")
  };
  const categories = {avg:"Batting AVG",obp:"On-base %",rbi:"Runs batted in",ops:"OPS"};
  const quickColumns = {
    Standard:"avg ops rbi", "Plate Discipline":"obp bb k", Power:"slg hr tb",
    Baserunning:"sb cs po", "All Stats":"avg ops rbi"
  };
  function value(row,key) {
    const {hit,player,gp} = row;
    if (key === "name") return player.name;
    if (key === "gp") return gp || null;
    if (key === "runs" && "teamScore" in row) return row.teamScore ? hit.runs : null;
    if(hit.manualAppearance){
      const inputs={risp:["rispAB","rispH"],avg:["ab","h"],pa:["ab","bb","hbp","sac"],slg:["ab","h","doubles","triples","hr"],
        obp:["ab","h","bb","hbp","sac"],ops:["ab","h","bb","hbp","sac","doubles","triples","hr"]};
      if((inputs[key]||[key]).some(k=>hit.unknown?.includes(k)))return null;
    }
    if (!hit.manualAppearance && !hit.pa && !hit.sb && !hit.cs && !hit.po && !hit.runs && !hit.rbi && !hit.errors) return null;
    if (["slg","avg"].includes(key) && !hit.ab) return null;
    if (["obp","ops","bbRate","kRate"].includes(key) && !hit.pa) return null;
    if (key === "babip" && hit.ab - hit.k - hit.hr + hit.sac <= 0) return null;
    if (key === "woba" && !hit.pa) return null;
    if (key === "risp" && !hit.rispAB) return null;
    if (key === "cs" && !hit.cs && !hit.manualAppearance) return null;
    if (key === "ratio") {
      const ratio = formatRatio(hit.bb,hit.k);
      return ratio === "--" ? null : ratio === "INF" ? Infinity : Number(ratio);
    }
    return hit[key];
  }

  function formatted(row,key) {
    const v = value(row,key);
    if (v == null) return "—";
    if (["avg","slg","obp","ops","risp","babip","woba"].includes(key)) return formatRate(v);
    if (["bbRate","kRate"].includes(key)) return formatPercent(v);
    if (key === "ratio") return formatRatio(row.hit.bb,row.hit.k);
    return String(v);
  }

  function season(games) {
    const options = statsGamesWithDataForSeason(statsSeasonFilter);
    const minimum = statLeaderMinimumGames(statsSeasonFilter,statsGameTypeFilter);
    const rows = getSeasonHittingRows().map(row => ({...row,eligible:playerHasHittingLine(row) && statLeaderEligible(row,minimum)}));
    const {hitting,scopedGames} = renderStatsSnapshot(true);
    const team = {
      gp: games.length,
      teamScore: games.some(g => g.score?.lions != null && (gameIsFinal(g) || g.events?.length || g.score.lions > 0)),
      hit: {...hitting, runs:totalTeamRuns(scopedGames)}
    };
    return {rows,team,options,minimum,available:games.length>0};
  }
  function gameRows(selected) {
    return getMobileHittingRows("all",selected.id)
      .filter(row=>playerHasHittingGameLine(selected,row.player.id))
      .map(row=>({...row,gp:1,eligible:true}));
  }
  return createPublicAnalytics({
    title:"Batting", mode:"hitting", columns, presets, categories, quickColumns, value, formatted,
    profile:["avg","obp","slg","ops","h","runs"], description:"offensive", initial:"ops",
    season, gameRows, line:"batting line",
    get gameId() { return mobileHitGameFilter; },
    set gameId(id) { mobileHitGameFilter = id; }
  });
})();

;
// ---- public-pitching.js
// Select and format the existing scorebook lines. IP sorting always uses outs.
const publicPitching = (() => {
  const columns = {
    gp:["GP","Pitching appearances. Team GP counts distinct games in the selected qualification window."],
    wins:["W","Wins credited in final games. Team wins use the final score."],
    losses:["L","Losses credited in final games. Team losses use the final score."],
    decisions:["DEC","Wins plus losses."],
    noDecision:["ND","Final appearances credited with no decision. Not a team result."],
    outs:["IP","Innings pitched from recorded outs. 5.2 means five innings and two outs."],
    h:["H","Hits allowed"], hr:["HR","Home runs allowed"], runs:["R","Runs charged"],
    earnedRuns:["ER","Earned runs charged"], bb:["BB","Walks allowed"], k:["K","Strikeouts"],
    era:["ERA","Earned runs per seven innings, using outs divided by three."],
    whip:["WHIP","Walks plus hits per inning pitched."],
    hbp:["HBP","Hit batters"], batters:["BF","Batters faced"],
    kbb:["K/BB","Strikeouts divided by walks. No walks means the ratio is undefined."],
    kRate:["K%","Strikeouts divided by batters faced."],
    bbRate:["BB%","Walks divided by batters faced."],
    strikeRate:["Str%","Recorded strikes divided by total pitches."],
    opp:["OAVG","Opponent average using the scorebook estimate of at bats (BF minus walks and hit batters)."],
    pitches:["NP","Number of pitches"], balls:["Balls","Balls thrown"], strikes:["Strikes","Strikes thrown"],
    k7:["K/7","Strikeouts per seven innings."],
    k9:["K/9","Strikeouts per nine innings."], r9:["R/9","Runs per nine innings."],
    pitchesPerInning:["P/IP","Pitches per inning pitched."]
  };
  const presets = {
    Standard:"gp wins losses outs h runs earnedRuns bb k era whip",
    Control:"outs bb k hbp kbb bbRate strikeRate pitches",
    Effectiveness:"outs era whip opp h earnedRuns kRate r9",
    "All Stats":Object.keys(columns).join(" ")
  };
  const quickColumns = {
    Standard:"era whip k", Control:"bb k kbb", Effectiveness:"era whip opp", "All Stats":"era whip k"
  };

  // Manual normalization defaults omitted fields to zero. Check the raw edits
  // before displaying a rate or ranking a player on a partial aggregate.
  function unavailable(games,playerId) {
    const ids = playerId ? playerIdAliasSet(playerId) : null;
    const missing = new Set();
    const inputs = {batters:"BF",outs:"OUTS",h:"H",hr:"HR",bb:"BB",k:"K",runs:"R",earnedRuns:"ER",hbp:"HBP",balls:"B",strikes:"S"};
    for (const game of games) {
      for (const [id,edit] of Object.entries(game.pitchingStatEdits || {})) {
        if (ids && !ids.has(id)) continue;
        const raw = manualFacts(game,id,edit,true);
        for (const [key,alias] of Object.entries(inputs)) {
          if (key==="outs" && parsePitchingOuts(raw.ip ?? raw.IP)!==null) continue;
          if (manualStatValue(raw,key,alias)===null) missing.add(key);
        }
        if (manualStatValue(raw,"pitches","NP")===null) missing.add("pitches");
      }
    }
    const dependencies = {
      era:["earnedRuns","outs"], whip:["h","bb","outs"], kbb:["k","bb"],
      opp:["h","bb","hbp","outs"], k7:["k","outs"], k9:["k","outs"], r9:["runs","outs"],
      kRate:["k","batters"], bbRate:["bb","batters"],
      strikeRate:["strikes","balls","pitches"], pitchesPerInning:["pitches","outs"]
    };
    for (const [key,fields] of Object.entries(dependencies)) {
      if (fields.some(f=>missing.has(f))) missing.add(key);
    }
    return missing;
  }

  function value({player,pit,gp,team,finals,missing},key) {
    if (missing?.has(key)) return null;
    if (key==="name") return player.name;
    if (key==="gp") return gp || null;
    if (key==="noDecision" && team) return null;
    if (["wins","losses","decisions","noDecision"].includes(key)) {
      return finals && (team || gp) ? pit[key] : null;
    }
    if (!pit.manualAppearance && !pit.outs && !pit.pitches && !pit.batters) return null;
    if (["era","whip","r9","k9","pitchesPerInning"].includes(key) && !pit.outs) return null;
    if (key==="strikeRate" && !pit.pitches) return null;
    if (key==="strikeRate" && !(pit.balls+pit.strikes)) return null;
    if (["bbRate","kRate"].includes(key) && !pit.batters) return null;
    if (key==="kbb" && !pit.bb) return null;
    if (key==="k7") return pitchingStrikeoutsPerGame(pit);
    if (key==="opp") return pitchingOpponentAverage(pit);
    return Number.isFinite(pit[key]) ? pit[key] : null;
  }

  function formatted(row,key) {
    const v = value(row,key);
    if (v == null) return "—";
    if (key==="outs") return formatInnings(v);
    if (key==="era") return formatEra(v);
    if (key==="whip") return v.toFixed(2);
    if (key==="opp") return formatRate(v);
    if (["kRate","bbRate","strikeRate"].includes(key)) return formatPercent(v);
    if (["kbb","k7","k9","r9","pitchesPerInning"].includes(key)) return v.toFixed(1);
    return String(v);
  }

  function season(games) {
    const minimum = statLeaderMinimumGames(statsSeasonFilter,statsGameTypeFilter);
    const options = games.filter(g=>Object.keys(g.pitchingStatEdits || {}).length ||
      g.events?.some(event=>event.scope==="defense")).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const rows = getSeasonPitchingRows().map(({player,pit})=>{
      const gp = gamesPitchedForPlayer(player.id,statsSeasonFilter,statsGameTypeFilter);
      const eligible = hasPitchingStats(pit) && statLeaderEligible({gp},minimum);
      const finals = gp && games.some(g=>gameIsFinal(g) && playerHasPitchingGameLine(g,player.id));
      return {player,pit,gp,eligible,finals,missing:unavailable(games,player.id)};
    });
    const pit = teamPitchingStats(statsSeasonFilter,statsGameTypeFilter);
    const team = {team:true,pit,missing:unavailable(games),gp:games.length,finals:games.some(gameIsFinal)};
    return {rows,team,options,minimum,available:rows.some(row=>row.gp && hasPitchingStats(row.pit))};
  }

  function gameRows(game) {
    return getMobilePitchingRows("all",game.id)
      .filter(row=>playerHasPitchingGameLine(game,row.player.id))
      .map(row=>({...row,gp:1,missing:unavailable([game],row.player.id),eligible:hasPitchingStats(row.pit),finals:gameIsFinal(game)}));
  }

  return createPublicAnalytics({
    title:"Pitching",unavailable,mode:"pitching",columns,presets,quickColumns,value,formatted,season,gameRows,
    initial:"era", ascending:["era","whip"], categories:{era:"ERA",whip:"WHIP",k:"Strikeouts",wins:"Wins"},
    profile:["era","whip","k","bb","outs","wins"], description:"pitching",line:"pitching line",
    note:"ERA and WHIP list qualified pitchers first. A dash indicates missing data or an undefined rate.",
    get gameId() { return mobilePitGameFilter; },
    set gameId(id) { mobilePitGameFilter = id; }
  });
})();

;
// ---- spray-field.js
// Read-only. Rect is the transformed artwork itself, never its outer viewport.
const sprayField = (() => {
  const project = ({x,y}, rect) => ({
    x: rect.left + rect.width*x/100, y: rect.top + rect.height*y/100
  });
  const inverse = ({x,y}, rect) => ({
    x: (x-rect.left)*100/rect.width, y: (y-rect.top)*100/rect.height
  });

  const branded = "assets/branding/oakmont-field-v6-legacy-compatible.svg";
  const plain = "assets/branding/oakmont-field-v6-plain.svg";

  // Gaussian kernels in the unchanged 4:3 image plane. Sparse contacts stay cool.
  function density(rows) {
    const width=400, height=300, sigma=13, radius=3*sigma;
    const field=new Float32Array(width*height);
    let peak=5;
    for(const row of rows){
      const {x,y}=project(row,{left:0,top:0,width,height});
      for(let j=Math.max(0,Math.floor(y-radius));j<Math.min(height,y+radius);j++){
        for(let i=Math.max(0,Math.floor(x-radius));i<Math.min(width,x+radius);i++){
          const d=(i+.5-x)**2+(j+.5-y)**2;
          if(d>radius**2) continue;
          const k=j*width+i;
          field[k]+=Math.exp(-d/(2*sigma*sigma));
          peak=Math.max(peak,field[k]);
        }
      }
    }
    const pixels=new Uint8ClampedArray(field.length*4);
    const bands=[[59,130,246,68],[59,130,246,122],[242,201,76,143],[242,201,76,173],[229,72,77,183],[229,72,77,211]];
    field.forEach((v,k)=>{
      const t=v/peak;
      if(t>=.025)pixels.set(bands[t>=.9?5:t>=.7?4:t>=.5?3:t>=.3?2:t>=.1?1:0],4*k);
    });
    return {pixels,width,height};
  }

  function paint(stage, rows, mode, watermark = true) {
    const source = watermark ? branded : plain;
    stage.innerHTML = '<img draggable="false" alt="Baseball field" src="' + source + '">';
    if (!rows.length) return;
    if (mode === "zones") {
      // Match sprayZone partitions. Labels are counts, not event positions.
      for (const [top,bottom,edges] of [[0,69,[0,35,46,54,65,100]],[69,100,[0,42,58,100]]]) {
        edges.slice(1).forEach((right,i) => {
          const left = edges[i];
          const name = sprayZone((left+right)/2,(top+bottom)/2);
          const count = rows.filter(r => sprayZone(r.x,r.y) === name).length;
          const cell = document.createElement("span");
          cell.className = "sf-zone";
          cell.style.cssText = `left:${left}%;top:${top}%;width:${right-left}%;height:${bottom-top}%;background:rgba(3,22,45,${0.18+0.65*count/rows.length})`;
          cell.title = name + ": " + count;
          cell.innerHTML = '<b aria-label="'+ cell.title +'">'+count+'</b>';
          stage.append(cell);
        });
      }
    } else if (mode === "heat") {
      const canvas = document.createElement("canvas");
      const {pixels,width,height}=density(rows);
      canvas.width=width;
      canvas.height=height;
      canvas.getContext("2d").putImageData(new ImageData(pixels,width,height),0,0);
      stage.append(canvas);
    } else {
      stage.insertAdjacentHTML("beforeend", rows.map(r =>
        `<span aria-hidden="true" class="sf-pin ${r.kind}" data-point="${r.id}" style="left:${r.x}%;top:${r.y}%"></span>`).join(""));
    }
  }

  function viewport(stage) {
    const box = stage.parentElement;
    const pointers = new Map();
    let scale = 1, x = 0, y = 0, moved = false, start;
    function transform(next, anchor, dx = 0, dy = 0) {
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.max(1, Math.min(4,next))/scale;
      scale *= ratio;
      const constrain = (v,size) => Math.min(0,Math.max(size*(1-scale),v));
      x = constrain(x*rect.width*ratio+(anchor?.x ?? rect.width/2)*(1-ratio)+dx,rect.width)/rect.width;
      y = constrain(y*rect.height*ratio+(anchor?.y ?? rect.height/2)*(1-ratio)+dy,rect.height)/rect.height;
      stage.style.transform = `translate(${100*x}%,${100*y}%) scale(${scale})`;
      stage.style.setProperty("--pin-scale",1/scale);
    }
    function gesture(e) {
      const rect = box.getBoundingClientRect();
      pointers.set(e.pointerId,{x:e.clientX-rect.left,y:e.clientY-rect.top});
      const [a,b=a] = pointers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};
    }
    box.onpointerdown = e => {
      if (!box.closest("dialog[open]")) return;
      box.setPointerCapture(e.pointerId);
      moved = pointers.size > 0;
      start = gesture(e);
    };
    box.onpointermove = e => {
      if (!pointers.has(e.pointerId)) return;
      const now = gesture(e);
      if (start) {
        const dx = now.x-start.x, dy = now.y-start.y;
        if (!moved && Math.hypot(dx,dy)<4) return;
        moved = true;
        transform(start.d && now.d ? scale*now.d/start.d : scale,start,dx,dy);
      }
      start = now;
    };
    box.onpointerup = box.onpointercancel = e => { pointers.delete(e.pointerId); start = null; };
    return {
      dragged: () => moved,
      reset() { pointers.clear(); moved = false; transform(1); },
      zoom(factor) { transform(scale*factor); },
      pan(dx,dy) { transform(scale,null,dx,dy); }
    };
  }
  return {project,inverse,paint,viewport,density};
})();

;
// ---- public-spray.js
// Public team analytics. No scorer handlers, draft or storage references.
const publicSpray = (() => {
  const esc = value => escapeHtml(String(value));
  const modes = {spray:"Spray Chart",heat:"Heatmap"};
  const kinds = {hit:"Hits",out:"Outs",sac:"Sacrifices",other:"Other"};
  function describe({event,game},id) {
    const player = canonicalRosterPlayerForId(event.playerId);
    const rule = eventRules[event.result] || {};
    const {x,y} = event.spray;
    const type = ["gb","ld","fb","pu"].includes(event.launch) ? launchLabels[event.launch] : "Unknown";
    const team = window.MatchupImages.displayBrand(game.opponent,"opponent");
    const name = player?.name || "Lions hitter";
    const result = rule.label || event.result || "Unknown";
    const date = formatArchiveDate(game.date);
    return {id, x:Number(x), y:Number(y), name, player:player?.id || event.playerId || "",
      game:game.id, date, opponent:team.shortName || game.opponent, team,
      result, type, isOut:Boolean(rule.out && !rule.hit), kind:event.result==="SAC" ? "sac" : rule.hit ? "hit" : rule.out ? "out" : "other",
      direction:({pull:"Left",center:"Center",oppo:"Right"})[sprayTendencyLane(event)],
      detail:[name,date,game.opponent,result,type].filter(Boolean).join(" · ")};
  }

  function summary(rows) {
    const count = kind => rows.filter(r => r.kind === kind).length;
    const percent = n => rows.length ? Math.round(100*n/rows.length)+"%" : "—";
    const metrics = {"Tracked balls":rows.length,Hits:count("hit"),Outs:rows.filter(r=>r.isOut).length,"Tracked Hit %":percent(count("hit"))};
    function bars(key,values) {
      return values.map(value => {
        const n = rows.filter(r => r[key] === value).length;
        return `<div class="sf-bar" title="${n} of ${rows.length}"><span>${esc(value)}</span><i><i style="width:${n ? percent(n) : '0%'}"></i></i><b>${percent(n)}</b></div>`;
      }).join("");
    }
    return `<h2>Hitting tendencies</h2><div class="sf-totals">${Object.entries(metrics).map(([title,n]) =>
      `<div>${title}<strong>${n}</strong></div>`).join("")}</div>
      <p>Hits as a share of all tracked balls, including other outcomes.</p>
      <h3>Field direction</h3>${bars("direction",["Left","Center","Right"])}
      <h3>Batted-ball type</h3>${bars("type",[...new Set(rows.map(r=>r.type))]) || "<p>No recorded types.</p>"}`;
  }

  function mount(content, profile = null) {
    const aliases = profile && playerIdAliasSet(profile.id);
    const source = profile ? teamSprayDashboardEvents(profile.season,profile.scope)
      .filter(({event})=>playerIdMatches(aliases,event.playerId)) : teamSprayDashboardEvents();
    const all = source.filter(({event}) => [event.spray.x,event.spray.y].every(v =>
      v != null && String(v).trim() && Number.isFinite(+v) && +v>=0 && +v<=100)).map(describe);
    let rows = all, mode = "spray", selected = null;
    const hidden = new Set();
    const root = document.createElement("section");
    root.className = "sf";
    content.append(root);
    const find = selector => root.querySelector(selector);
    function filter(key,label,text) {
      const options = new Map(all.map(r=>[r[key],text ? text(r) : r[key]]));
      return `<select aria-label="${label}" data-sf="${key}"><option value="">All ${label.toLowerCase()}s</option>${[...options].filter(([key])=>key).map(([key,label]) =>
        `<option value="${esc(key)}">${esc(label)}</option>`).join("")}</select>`;
    }
    root.innerHTML = `<h2>Spray Chart Analytics</h2>
      <div class="sf-filters">${filter("player","Player",r=>r.name)}
        <button class="sf-open">Filters</button>
        <div class="sf-extra">${filter("game","Game",r=>r.date+" · "+r.opponent)}${filter("result","Result")}${filter("type","Batted-ball type")}</div>
      </div>
      <dialog class="sf-sheet" aria-label="Spray filters"><h2>Filters</h2><button>Done</button></dialog>
      <div class="sf-grid">
        <section class="panel sf-chart">
          <div class="sf-tools"><div class="sf-modes">${Object.entries(modes).map(([key,text]) =>
            `<button data-view="${key}">${text}</button>`).join("")}</div>
            <button class="sf-expand">Expand Chart ↗</button></div>
          <div class="sf-box" role="group" aria-label="Field. Use the history below for keyboard selection."><div class="sf-field"></div></div>
          <div class="sf-options"><div class="sf-legend"></div>

          </div>
          <small>Tracked Hit % = hits / all tracked balls, including other outcomes.</small><div class="sf-detail" role="status"></div>
        </section>
        <aside class="panel"></aside>
      </div>
      <details open class="sf-log panel"><summary>Batted-ball history</summary>
        <div><table><thead><tr><th>Player</th><th>Game date</th><th>Opponent</th><th>Result</th><th>Type</th></tr></thead><tbody></tbody></table></div>
      </details>
      <dialog class="sf-full" aria-label="Expanded spray chart">
        <div class="sf-controls"><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button><button>Reset</button><button>Close</button></div>
      </dialog>`;
    const stage = find(".sf-field"), box = find(".sf-box"), view = sprayField.viewport(stage);
    const full = find(".sf-full"), sheet = find(".sf-sheet"), log = find(".sf-log");
    const detail = find(".sf-detail"), legend = find(".sf-legend");
    if (profile) {
      find("h2").textContent = "Spray Chart";
      find('[data-sf="player"]').remove();
      find(".sf-filters").prepend(find('[data-sf="result"]'));
      find(".sf-expand").textContent = "Expand ↗";
      log.open = false;
    }
    const controls = [...root.querySelectorAll("select")];
    const instructions = () => !rows.length ? (all.length ? "No matching balls in play." :
      publicHistoryStatus === "loading" ? "Loading statistics…" :
      publicHistoryStatus === "ready" || source.length ? "No plottable locations for this selection." : "Spray data unavailable.") :
      mode === "heat" ? "Relative contact density within this selection, not success." :
      "Select a marker for details. Tap again to cycle nearby plays.";
    function message(row = selected) {
      const text = (row?.detail || instructions()) +
        (source.length > all.length ? " · "+(source.length-all.length)+" invalid locations excluded." : "");
      if (detail.textContent !== text) detail.textContent = text;
    }
    function highlight() {
      root.querySelectorAll(".sf-picked").forEach(el=>el.classList.remove("sf-picked"));
      if (selected) {
        find('[data-row="'+selected.id+'"]')?.classList.add("sf-picked");
        find('[data-point="'+selected.id+'"]')?.classList.add("sf-picked");
      }
      message();
    }

    function draw() {
      root.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===mode));
      sprayField.paint(stage,rows,mode,true);
      stage.querySelectorAll("[data-point]").forEach(el=>el.hidden=hidden.has(all[el.dataset.point].kind));
      legend.innerHTML = mode==="heat" ? `<strong>Contact density · ${rows.length} tracked</strong><span class="sf-low">Low</span><span class="sf-mid">Moderate</span><span class="sf-high">High</span>` : Object.entries(kinds).map(([key,label]) => {
        const count = rows.filter(r=>r.kind===key).length;
        if (!count && key==="other") return "";
        return `<button data-kind="${key}" aria-pressed="${mode!=="spray" || !hidden.has(key)}" ${mode!=="spray"?"disabled":""}><i class="sf-pin ${key}"></i>${label} (${count})</button>`;
      }).join("");
      if (mode!=="spray") legend.insertAdjacentHTML("beforeend","<small>All filtered outcomes</small>");
      highlight();
    }
    function refresh() {
      selected = null;
      rows = all.filter(r=>controls.every(c=>!c.value || String(r[c.dataset.sf])===c.value));
      const n = controls.slice(1).filter(c=>c.value).length;
      find(".sf-open").textContent = n ? "Filters ("+n+")" : "Filters";
      controls.forEach(c=>c.classList.toggle("sf-active",!!c.value));
      find("aside").innerHTML = summary(rows);
      find("summary").textContent = "Batted-ball history · "+rows.length;
      find("tbody").innerHTML = rows.map(r =>
        `<tr data-row="${r.id}"><td><button aria-label="${esc(r.detail)}">${esc(r.name)}</button></td>
        <td>${esc(r.date)}</td><td>${r.team.logo ? window.MatchupImages.logoMarkup(r.team) : ""} ${esc(r.opponent)}</td>
        <td><i class="sf-pin ${r.kind}"></i>${esc(r.result)}</td><td>${esc(r.type)}</td></tr>`).join("");
      draw();
    }
    function nearby(e) {
      if (mode!=="spray") return [];
      const rect = stage.getBoundingClientRect();
      const pos = sprayField.inverse({x:e.clientX,y:e.clientY},rect);
      const distance = r=>Math.hypot((r.x-pos.x)*rect.width/100,(r.y-pos.y)*rect.height/100);
      return rows.filter(r=>!hidden.has(r.kind) && distance(r)<= (e.pointerType==="touch"?22:10))
        .sort((a,b)=>distance(a)-distance(b) || a.id-b.id);
    }
    box.addEventListener("pointermove", e=>{ if (e.pointerType === "mouse" && !e.buttons) message(nearby(e)[0]); });
    box.onpointerleave = ()=>message();
    box.onclick = e=>{
      if (view.dragged()) return;
      const hits = nearby(e);
      if (!hits.length) return;
      selected = hits[(hits.indexOf(selected)+1)%hits.length];
      highlight();
      if (log.open) {
        const tr = find('[data-row="'+selected.id+'"]');
        log.lastElementChild.scrollTop = tr.offsetTop-48;
      }
    };
    root.onchange = e=>{
      refresh();
    };
    root.onclick = e=>{
      const target = e.target.closest("[data-row], [data-kind], [data-view]");
      if (!target) return;
      const {row,kind,view:next} = target.dataset;
      if (row!=null) {
        selected = all[row];
        mode = "spray";
        hidden.delete(selected.kind);
        view.reset();
        box.scrollIntoView({block:"center"});
      } else if (kind) {
        if (hidden.has(kind)) hidden.delete(kind);
        else hidden.add(kind);
        if (selected?.kind===kind) selected = null;
      } else {
        mode = next;
        selected = null;
      }
      draw();
      if (kind) find('[data-kind="'+kind+'"]').focus({preventScroll:true});
    };
    find(".sf-open").onclick = ()=>{
      sheet.insertBefore(find(".sf-extra"),sheet.lastElementChild);
      sheet.showModal();
    };
    sheet.querySelector("button").onclick = ()=>sheet.close();
    sheet.onclose = ()=>find(".sf-filters").append(find(".sf-extra"));
    const chart = find(".sf-chart");
    let wasOpen;
    find(".sf-expand").onclick = ()=>{
      wasOpen = log.open;
      log.open = false;
      full.append(chart,log);
      full.showModal();
      full.scrollTop = 0;
    };
    full.onclose = ()=>{
      view.reset();
      find(".sf-grid").prepend(chart);
      root.insertBefore(log,full);
      log.open = wasOpen;
      find(".sf-expand").focus({preventScroll:true});
    };
    const actions = [()=>view.zoom(.8),()=>view.zoom(1.25),()=>view.reset(),()=>full.close()];
    find(".sf-controls").querySelectorAll("button").forEach((b,i)=>b.onclick=actions[i]);
    full.onkeydown = e=>{
      const pan = {ArrowUp:[0,48],ArrowDown:[0,-48],ArrowLeft:[48,0],ArrowRight:[-48]}[e.key];
      if (pan) { e.preventDefault(); view.pan(...pan); }
    };
    if (!profile) {
      const link = document.createElement("button");
      link.className = "sf-profile";
      link.textContent = "View player profile →";
      link.hidden = true;
      link.onclick = ()=>openPlayerStats(controls[0].value,statsSeasonFilter,"hitting");
      find(".sf-filters").after(link);
      controls[0].addEventListener("change",()=>{ link.hidden = !canonicalRosterPlayerForId(controls[0].value); });
    }
    refresh();
  }
  return {mount};
})();

;
// ---- lions-archive.js
// Historical rankings withheld pending separate verification and clearance.

;
// ---- leaders.js
function assembleLeaders(history,latest={}){
 const avg=(h,ab)=>(Math.floor((2000*Number(h)+Number(ab))/(2*Number(ab)))/1000).toFixed(3).replace(/^0/,'')
 const combined={sources:history.sources}
 for(const kind of ['Batting','Pitching']){
  const bat=kind==='Batting',key=kind+'-regular', groups=new Map(),seen=new Set()
  const fields=(bat?'G AB H R RBI HR 2B 3B SB BB PA SO HBP SacB SacF CS':'INN W SO ER H BB SV GS CG G L BF R HR HBP IBB BK SHO SVO PC').split(' ')
  function clean(r,live){
   if(typeof r.ID!=='string'||!/^[a-zA-Z0-9_-]+$/.test(r.ID)||!r.Name?.trim()||!Number.isInteger(r.Year)||(live?r.Year!==2027:r.Year<2019||r.Year>2026))throw Error('Invalid season or player')
   const row={Name:r.Name,ID:r.ID,Year:r.Year}
   for(const f of fields){
    const v=String(r[f]??'').trim()
    if((f==='INN'?/^\d+(\.[012])?$/:/^\d+$/).test(v))row[f]=v
   }
   if(bat&&+row.H>+row.AB)throw Error('Impossible hit count')
   if(bat&&+row.AB>0&&row.H!=null)row.AVG=avg(row.H,row.AB)
   for(const f of bat?['OBP','SLG','OPS']:['OBA'])if(/^(?:[0-9]+)?[.][0-9]{3}$/.test(r[f]))row[f]=String(r[f])
   return row
  }
  combined[kind+'-playoffs']=history[kind+'-playoffs'].map(r=>clean(r,false))
  combined[key]=[...history[key].map(r=>clean(r,false)),...(latest[key]||[]).map(r=>clean(r,true))]
  for(const r of combined[key]){
   const k=r.ID+':'+r.Year
   if(seen.has(k))throw Error('Duplicate season')
   seen.add(k)
   if(!groups.has(r.ID))groups.set(r.ID,[])
   groups.get(r.ID).push(r)
  }
  combined[kind+'-career']=[...groups.values()].map(rows=>{
   const {ID,Name}=rows.sort((a,b)=>a.Year-b.Year).at(-1),total={ID,Name}
   for(const f of fields){
    if(rows.some(r=>r[f]==null))continue
    if(f==='INN'){
     const outs=rows.reduce((n,r)=>n+3*parseInt(r.INN,10)+Number(r.INN.split('.')[1]||0),0)
     total.INN=Math.floor(outs/3)+'.'+outs%3
    }else total[f]=String(rows.reduce((n,r)=>n+Number(r[f]),0))
   }
   if(+total.AB>0&&total.H!=null)total.AVG=avg(total.H,total.AB)
   return total
  })
 }
 return combined
}
// Historical NABA IDs have no implied relationship to roster or account IDs.
function makeLeaders(lionsArchive){
  const note = '<p class="historyNote">* Regular season · Partial batting records since 2019 · Pitching since 2020</p>';
  const callout = `<div class="archiveLink"><div><h2>Lions All Time Leaders</h2>
    <p>Career and single-season Top 10</p>${note}</div>
    <button data-stat-tab="leaders">Explore Lions All Time Leaders →</button></div>`;
  if (typeof lionsArchive === 'undefined') {
    return {callout,mount(content){
      content.innerHTML=`<section class="la"><h2>Lions All Time Leaders</h2>${note}
        <p role="status">The archive is unavailable. Please reload when connected.</p></section>`;
    }};
  }
  const metrics = {
    Batting: {H:'Hits',AVG:'Batting average',RBI:'Runs batted in',HR:'Home runs','2B':'Doubles','3B':'Triples',SB:'Stolen bases',R:'Runs',BB:'Walks',G:'Games played'},
    Pitching: {SO:'Strikeouts',W:'Wins',INN:'Innings pitched',SV:'Saves',CG:'Complete games',GS:'Starts',ERA:'ERA',WHIP:'WHIP'}
  };
  const columns = {
    Batting:'AB H RBI AVG HR SB G PA R 2B 3B BB SO HBP SacB SacF CS OBP SLG OPS',
    Pitching:'INN SO W ERA WHIP G GS CG SV L H ER BB BF R HR HBP IBB BK SHO SVO PC OBA'
  };
  const years = Array.from({length:['Batting','Pitching'].some(d=>lionsArchive[d+'-regular'].some(x=>x.Year===2027))?9:8},(_,i)=>2019+i);
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const name = x => escape(x.Name.split(', ').reverse().join(' '));
  const uid = x => x.ID+'-'+(x.Year||'');
  const rateKey=k=>k==='ERA'||k==='WHIP';
  const minOuts=p=>p==='career'?75:42;
  function rate(x,k){
    const ip=/^(0|[1-9]\d*)(?:\.([012]))?$/.exec(String(x?.INN??'').trim());
    if(!ip)return null;
    const outs=3*Number(ip[1])+Number(ip[2]||0);
    if(!Number.isSafeInteger(outs)||!outs)return null;
    const inputs=(k==='ERA'?[x.ER]:[x.H,x.BB]).map(v=>String(v??'').trim());
    if(inputs.some(v=>!/^\d+$/.test(v)))return null;
    const n=inputs.reduce((a,v)=>a+BigInt(v),0n)*(k==='ERA'?21n:3n),d=BigInt(outs);
    const hundredths=(200n*n+d)/(2n*d);
    return {n,d,outs,text:String(hundredths/100n)+'.'+String(hundredths%100n).padStart(2,'0')};
  }
  function compareRate(a,b,k){
    const x=rate(a,k),y=rate(b,k),diff=x.n*y.d-y.n*x.d;
    return diff<0n?-1:diff>0n?1:0;
  }
  const stat = (x,k) => rateKey(k)?rate(x,k)?.text??'—':k==='AVG' ? average(x) : escape(x?.[k]?.trim() || '—');
  const rows = (d,scope='career') => lionsArchive[d+'-'+scope];
  const people = new Map();
  for(const d of Object.keys(metrics)) for(const scope of ['career','regular','playoffs']){
    for(const x of rows(d,scope)) if(!people.has(x.ID)) people.set(x.ID,x);
  }
  function value(x,k){
    if(rateKey(k)){const r=rate(x,k);return r?Number(r.n)/r.outs:0}
    if(k==="AVG") return validRatio(x)?x.H/x.AB:0;
    const raw = x?.[k]?.trim();
    if(!raw) return 0;
    if(k!=='INN') return Number(raw);
    const [whole,outs='0'] = raw.split('.');
    return Number(whole)*3+Number(outs);
  }
  const minimum = period => period==='career'?100:40;
  function validRatio(x){
    return /^\d+$/.test(x?.H?.trim()) && /^\d+$/.test(x?.AB?.trim()) && +x.AB>0;
  }
  function average(x){
    if(!validRatio(x)) return '—';
    const published=x.AVG?.trim();
    return /^(?:0?|1)\.\d{3}$/.test(published)?published:(x.H/x.AB).toFixed(3).replace(/^0/,'');
  }
  function records(d,k,period){
    const eligible=x=>rateKey(k)?rate(x,k)?.outs>=minOuts(period):k==='AVG'?validRatio(x)&&+x.AB>=minimum(period):value(x,k)>0;
    const compare=(a,b)=>rateKey(k)?compareRate(a,b,k):k==='AVG'?b.H*a.AB-a.H*b.AB:value(b,k)-value(a,k);
    const data=rows(d,period==='career'?'career':'regular')
      .filter(x=>period==='career'||period==='single'||String(x.Year)===period)
      .sort((a,b)=>Number(eligible(b))-Number(eligible(a))||(eligible(a)?compare(a,b):0)
        ||a.Name.localeCompare(b.Name)||(a.Year||0)-(b.Year||0));
    let place;
    return data.map((x,i)=>{
      if(!eligible(x)) return x;
      const same=t=>t&&eligible(t)&&compare(t,x)===0;
      if(!same(data[i-1])) place=i+1;
      return {...x,rank:place,tied:place!==i+1||!!same(data[i+1])};
    });
  }
  const rank=(d,k,p)=>records(d,k,p).filter(x=>x.rank);
  const annual = (d,id,scope='regular') => rows(d,scope).filter(x=>x.ID===id).sort((a,b)=>a.Year-b.Year);
  function span(d,x){
    if(x.Year) return x.Year+' season';
    const a=annual(d,x.ID);
    if(!a.length) return 'No annual line';
    return a.length===1?a[0].Year+' season':a[0].Year+'–'+a.at(-1).Year+' · '+a.length+' seasons';
  }
  const link = (key,text) => !lionsArchive.sources[key]||/202[67]/.test(key)?escape(text):`<a href="${escape(lionsArchive.sources[key])}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const switches = (field,keys,current) => `<div class="switch">${keys.map(k=>
    `<button data-${field}="${k}" aria-pressed="${k===current}">${k}</button>`).join('')}</div>`;
  const select = (field,label,options,current) => `<select data-${field} aria-label="${label}">${Object.entries(options)
    .map(([k,t])=>`<option value="${k}" ${k===current?'selected':''}>${t}</option>`).join('')}</select>`;
  const disciplines = Object.keys(metrics);
  let board='Batting',metric='H',period='career',query='',pick='',outside='',chart,trend,scope,highlight;
  function leaders(){ return rank(board,metric,period).filter(x=>x.rank<=10); }
  function open(x,external=false){
    pick=x&&!external?uid(x):'';
    outside=external?uid(x):'';
    chart=board;
    trend=metric;
    scope='regular';
    highlight=x?.Year;
  }
  open(null);
  function featured(x){
    const d=board,k=metric,line=x,avg=k==='AVG';
    const label=period==='career'?'Career':period==='single'?'Single Season':'in '+period;
    const pos=x.rank?(x.tied?'Tied ':'')+'#'+x.rank+' '+label:avg||rateKey(k)?'Unqualified':'Unranked';
    const support=d==='Pitching'?['INN','W','SO','ERA']:avg?['H','AB','RBI']:['H','AVG','RBI','SB'];
    return `<div class="career"><div class="portrait"><img alt="" src="assets/branding/2027/lions-head.svg">
      <div class="split"><small class="tag">${x.Year||'Career'} · ${d}</small><span class="miniRank">${pos}</span></div>
      <div class="big">${stat(line,k)}</div><small>${metrics[d][k]} · Regular season</small>
      <h2>${name(x)}</h2><div class="muted">${span(d,x)}${avg?' · '+minimum(period)+' AB minimum':''}</div></div>
      <div class="figures">${support.filter(t=>t!==k).slice(0,3).map(t=>`<div><div class="number">${stat(line,t)}</div><small>${t}</small></div>`).join('')}</div>
      <button class="jump" data-jump>View ${name(x).split(' ')[0]}’s ${x.Year?x.Year+' season':'seasons'} →</button></div>`;
  }
  function detail(x){
    const post=scope==='playoffs',a=annual(chart,x.ID,scope),total=rows(chart).find(z=>z.ID===x.ID);
    const cols=[...new Set([trend,...columns[chart].split(' ')])];
    const max=Math.max(1,...a.map(t=>value(t,trend)));
    const bars=(post?years.filter(y=>y>2019&&y<2027):years).map(y=>{
      const t=a.find(r=>r.Year===y),v=value(t,trend),missing=stat(t,trend)==='—';
      return `<button data-year="${y}" ${missing?'disabled':''} aria-pressed="${highlight===y}" aria-label="${y} · ${missing?'unavailable':stat(t,trend)} ${metrics[chart][trend]}" class="${v===max?'peak':''}">
        <b>${stat(t,trend)}</b><i style="height:${1+80*v/max}px"></i>${y}</button>`;
    }).join('');
    const table=`<div class="chart">${bars}</div>
      <div class="scroll" tabindex="0" role="region" aria-label="Year-by-year statistics"><table>
      <thead><tr><th>Season</th>${cols.map(k=>'<th>'+k+'</th>').join('')}</tr></thead>
      <tbody>${a.concat(period==='career'&&!post&&total?[total]:[]).map(r=>`<tr data-line="${r.Year||'total'}" class="${!r.Year?'sum':highlight===r.Year?'active':''}">
        <td>${r.Year?link(chart+'-Summer_'+r.Year+'-'+scope+'-1',r.Year):'Total'}</td>
        ${cols.map(k=>`<td class="${k===trend?'hot':''}">${stat(r,k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p>Choose a bar to highlight a season. Scroll for more stats ↔ · Year links open NABA when available.</p>`;
    return `<section class="detail" tabindex="-1" aria-label="${name(x)} year by year">
      <h3>${name(x)} <span> / Year by year</span></h3>
      <div class="split">${switches('chart',disciplines,chart)}${switches('scope',['Regular','Playoffs'],post?'Playoffs':'Regular')}
      ${select('trend','Performance chart metric',metrics[chart],trend)}</div>
      ${a.length?table:`<p>No ${chart.toLowerCase()} rows for ${name(x)} in this selection.</p>`}
      ${post?'<p>Playoff statistics do not count toward rankings.</p>':''}
      ${['748319','782741'].includes(x.ID)?'<p class="warning">2022 name check pending · two similar NABA entries remain separate.</p>':''}</section>`;
  }

  function mount(content){
    open(null);
    const root=document.createElement('section');
    root.className='la';
    content.append(root);
    root.innerHTML=`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="laTexture"><feTurbulence type="fractalNoise" baseFrequency=".52" numOctaves="4" stitchTiles="stitch"/></filter></svg>
      <div class="intro split"><div><small class="tag">Top 10 by category</small><h2>Lions All Time Leaders</h2>${note}</div>
      <button data-sources>Sources ↓</button></div>
      <div class="tools"><div data-categories></div><div data-metrics></div>
      <div class="switch periods" role="group" aria-label="Record period"></div>
      <input type="search" aria-label="Find a player" placeholder="Search players…"><button data-reset>Reset</button></div>
      <div class="qual" role="status" hidden></div><div class="results" hidden></div><div class="layout"></div>
      <details><summary>Archive coverage &amp; sources</summary>
      <p>Rankings reflect available published statistics only. Missing values hold only the affected career category. Earlier seasons are outside this archive.</p>
      <p>2019 has nine games in batting, 20 regular-season score entries and no pitching table. Postseason rows are separate. NABA through 2025, Lions Scorebook from 2026. Starts and complete games unavailable for 2026. A dash means unavailable. Some seasons omit entire categories. Zeros are shown as published. Innings use baseball notation.</p>
      <p>Counting stats use positive counts only. AVG requires recorded hits (including zero) and at least 100 career or 40 season AB. Ties share rank, including all ties at tenth. Single-season records compare individual player-seasons. NABA IDs 748319 and 782741 remain separate pending review of reversed names.</p>
      <p>${['Batting-ALL-regular-1','Pitching-ALL-regular-1','Batting-Summer_2023-playoffs-1','2019 scores'].map((key,i)=>link(key,['Batting','Pitching','2023 playoffs','2019 scores'][i])).join(' · ')}</p></details>`;
    const find=s=>root.querySelector(s);
    const input=find('input');
    input.value=query;
    function controls(){
      find('[data-categories]').innerHTML=switches('discipline',disciplines,board);
      find('[data-metrics]').innerHTML=select('metric','Record category',metrics[board],metric);
      const byYear=years.includes(+period);
      find('.periods').innerHTML=Object.entries({career:'Career',single:'Single Season',year:'By Year'})
        .map(([v,t])=>'<button data-period="'+v+'" aria-pressed="'+(v===period||(v==='year'&&byYear))+'">'+t+'</button>').join('')+
        (byYear?'<select data-season aria-label="Season">'+[...years].reverse().map(y=>'<option '+(y===+period?'selected':'')+'>'+y+'</option>').join('')+'</select>':'');
    }
    function draw(){
      const all=records(board,metric,period),list=all.filter(x=>x.rank<=10);
      const selected=all.find(x=>uid(x)===(outside||pick)),focus=selected||list[0];
      const card=focus?featured(focus):'';
      const avg=metric==='AVG',qual=find('.qual');
      qual.hidden=!avg&&!rateKey(metric);
      qual.innerHTML=rateKey(metric)?`<div><small class="tag">Qualification</small> <strong>Minimum ${minOuts(period)/3} IP · ${period==='career'?'Career':period==='single'?'Single Season':period}</strong></div>
        <div><strong>${all.filter(x=>x.rank).length} qualifying ${period==='career'?'players':'player-seasons'}</strong>
        <div>${metric==='ERA'?'Seven-inning ERA':'Hits + walks per inning'} · Lowest first · Exact ratios break rounding ties.</div></div>`:avg?`<div><small class="tag">Qualification</small> <strong>${period==='career'?'Minimum 100 career at-bats':'Minimum 40 at-bats in a single season'}</strong></div>
        <div><strong>${all.filter(x=>x.rank).length} qualifying ${period==='single'?'player-seasons · All seasons':period==='career'?'players · Career':'players · '+period}</strong>
        <div>Ranked by exact H ÷ AB. Only equal ratios tie. AVG displays to three decimals.</div></div>`:'';
      const expanded=selected?`<div class="inline">${card}</div>${detail(selected)}`:'';
      const q=query.trim().toLowerCase(),results=find('.results');
      const matches=all.filter(x=>x.ID===q||name(x).toLowerCase().includes(q)||x.Name.toLowerCase().includes(q));
      results.hidden=!q;
      results.innerHTML=q?`<div class="split"><small class="tag" role="status">Player archive · ${matches.length} matches</small><button data-clear>Clear search</button></div>
        <div class="hits">${matches.map(x=>`<button data-find="${uid(x)}" class="${selected&&uid(selected)===uid(x)?'active':''}">${name(x)}<span>${span(board,x)} · ${stat(x,metric)} ${metric}${avg?' · '+stat(x,'AB')+' AB'+(x.rank?'':' · Unqualified'):''} · ID ${x.ID}</span></button>`).join('')||'No matching players.'}</div>`:'';
      const info=board==='Pitching'?'Pitching starts in 2020.':'2019 batting covers nine games.';
      const title=period==='career'?'Career':period==='single'?'Single season':period;
      find('.layout').innerHTML=`<aside aria-live="polite">${card}<div class="coverage"><small class="tag">Archive coverage</small><p>Regular season · 2019–${years.at(-1)}<br>${info} Earlier seasons are outside this archive. Rankings reflect available records only.</p></div></aside>
        <section class="board">${outside?`<div class="outside"><button class="entry" aria-expanded="true" data-clear><span class="first">★</span><strong>${name(selected)} · Archive</strong><span class="toggle">×</span></button>${expanded}</div>`:''}
        <div class="split"><h2 class="heading">${title} ${metrics[board][metric]}</h2><span class="muted">${list.length>10?'Top 10 + ties':list.length<10?list.length+' leaders':'Top 10'} · Regular season</span></div>
        ${list.length?`<div class="entry label"><span>RK</span><span>PLAYER</span><span></span><span>${metric}</span><span></span></div>`:`<div class="empty">${avg?'No players reached '+minimum(period)+' AB.':'No recorded leader for this selection.'} ${info}</div>`}
        ${list.map(x=>`<button class="entry" aria-expanded="${uid(x)===pick}" data-pick="${uid(x)}">
          <span class="rank ${x.rank===1?'first':''}">${x.rank}</span><span><strong>${name(x)}</strong><em>${span(board,x)}${rateKey(metric)?' · '+stat(x,'INN')+' IP':avg?' · '+x.H+' H / '+x.AB+' AB':''}</em></span>
          <span class="track"><i style="width:${rateKey(metric)?100*(11-x.rank)/10:100*value(x,metric)/(value(list[0],metric)||1)}%"></i></span>
          <span class="value">${stat(x,metric)}</span><span class="toggle">${uid(x)===pick?'−':'+'}</span></button>${uid(x)===pick?expanded:''}`).join('')}</section>`;
    }
    function jump(el){
      el.focus({preventScroll:true});
      el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    }
    input.oninput=()=>{query=input.value;if(outside)open(null);draw()};
    root.onchange=e=>{
      const {dataset:d,value:v}=e.target;
      if('trend' in d){trend=v;highlight=null;draw();find('[data-trend]').focus();return}
      if('season' in d) period=v;else if('metric' in d) metric=v;
      else return;
      open(null);draw();
    };
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const d=b.dataset;
      let target;
      if('sources' in d){find('details').open=true;jump(find('summary'));return}
      if('jump' in d){open(records(board,metric,period).find(x=>uid(x)===(pick||outside))||leaders()[0],!!outside);draw();jump(find('.detail'));return}
      if(d.year){
        highlight=highlight===+d.year?null:+d.year;
        root.querySelectorAll('[data-year]').forEach(t=>t.setAttribute('aria-pressed',+t.dataset.year===highlight));
        root.querySelectorAll('[data-line]').forEach(t=>t.classList.toggle('active',+t.dataset.line===highlight));
        return;
      }
      if(d.period){
        
        period=d.period==='year'?String(years.at(-1)):d.period;
        controls();open(null);target='[data-period="'+d.period+'"]';
      }else if(d.discipline || 'reset' in d){
        board=d.discipline||'Batting';metric=Object.keys(metrics[board])[0];
        if(!d.discipline){query=input.value='';period='career'}
        controls();open(null);target='[data-discipline="'+board+'"]';
      }else if(d.find){
        const match=records(board,metric,period).find(x=>uid(x)===d.find);
        open(match,!(match.rank<=10));draw();jump(find('.entry[aria-expanded=true]'));return;
      }else if('clear' in d){
        query=input.value='';if(outside)open(null);target='input';
      }else if(d.pick){
        open(d.pick===pick?null:leaders().find(x=>uid(x)===d.pick));target='[data-pick="'+d.pick+'"]';
      }else if(d.chart){
        chart=d.chart;trend=chart===board?metric:Object.keys(metrics[chart])[0];highlight=null;target='[data-chart="'+chart+'"]';
      }else if(d.scope){
        scope=d.scope.toLowerCase();highlight=null;target='[data-scope="'+d.scope+'"]';
      }else return;
      draw();
      const el=find(target);
      if(d.pick&&pick)jump(el);else el.focus();
    };
    controls();draw();
  }
  return {callout,mount,rank,value,rate};
};

const lionsLeaders=(()=>{
 const initial=makeLeaders(undefined)
 let cancel=()=>{},history,board,stamp
 function mount(content){
  cancel()
  const frame=document.createElement('div'),note=document.createElement('p'),body=document.createElement('div')
  note.className='note';note.setAttribute('role','status')
  note.textContent='Loading Lions records…'
  frame.append(note,body);content.replaceChildren(frame)
  let serial=0,timer,expiry
  const close=()=>{++serial;clearInterval(timer);clearTimeout(expiry);window.removeEventListener('focus',refresh);window.removeEventListener('offline',hold);document.removeEventListener('visibilitychange',refresh)}
  cancel=close
  function draw(next,notice){
   if(!frame.isConnected)return close()
   note.textContent=notice
   const id=JSON.stringify(next)
   if(id!==stamp||!board){board=makeLeaders(assembleLeaders(history,next));stamp=id;body.replaceChildren()}
   if(!body.firstChild)board.mount(body)
  }
  function hold(){
   ++serial
   if(history)draw({},'2027 updates unavailable · Records through 2026')
   else note.textContent='Records unavailable. Reconnect to try again.'
  }
  async function refresh(){
   if(!frame.isConnected)return close()
   if(document.hidden)return
   const n=++serial
   try{
    const read=async u=>{
     const r=await fetch(u,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(7000)})
     if(!r.ok)throw Error()
     return r.json()
    }
    if(!history)history=await read('/r15/leader-archive-b9c4a19d176b9a2d.json')
    if(n!==serial)return
    if(!body.firstChild)draw({},'Records through 2026 · Checking 2027 finals…')
    const next=await read('https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/leaders27')
    if(n!==serial)return
    if(!['Batting-regular','Pitching-regular'].every(k=>Array.isArray(next?.[k])))throw Error()
    draw(next,next['Batting-regular'].length||next['Pitching-regular'].length?'Includes verified 2027 regular-season finals':'Through 2026 · Awaiting verified 2027 finals')
    clearTimeout(expiry);expiry=setTimeout(hold,75000)
   }catch{if(n===serial)hold()}
  }
  window.addEventListener('focus',refresh);window.addEventListener('offline',hold);document.addEventListener('visibilitychange',refresh)
  timer=setInterval(refresh,60000);refresh()
 }
 return {callout:initial.callout,mount}
})()

;
// ---- public-stats.js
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
    if(tab!=='leaders'&&(String(statsSeasonFilter)==='2026'&&state.games.some(g=>g.publicDetailsHeld))){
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
    if(tab!=='leaders'&&String(statsSeasonFilter)==='2026'&&state.games.some(g=>g.scorebook26)){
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

;
// ---- roster-data.js
const lionsCareerRpc=Object.freeze({url:'https://oxtikmowvunvicgvvdqa.supabase.co/rest/v1/rpc/lions_career27',key:'sb_publishable_LGv3_bhJ1K2xpGQmP8Wktw_-etjR4O1'})
window.LionsCareerAccess ??= Object.freeze({watch:false,badges:false,titles:false,listing:true,profiles:true})
const seasonalReaders=(()=>{
 const config=()=>window.LionsCareerAccess?.listing===true?{
  targetYear:2027,client:{async rpc(name,{y}){
   const api=typeof lionsBase==="string"?lionsBase:""
   if(name!=='roster27_public'||y!==2027||location.origin!=='https://www.oakmontlions.com'||api!=='https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/'||!navigator.onLine||document.hidden)throw Error()
   const r=await fetch(lionsCareerRpc.url,{method:'POST',body:JSON.stringify({y}),signal:AbortSignal.timeout(5000),redirect:'error',cache:'no-store',credentials:'omit',headers:{apikey:lionsCareerRpc.key,'Content-Type':'application/json'}})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(!Array.isArray(data)||data.some(p=>p.active!==true||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.pos))||new Set(data.map(p=>p.id)).size!==data.length)throw Error()
   return {data}
  }}
 }:window.OakmontRosterConfig
 const managed=y=>!!config() && config().targetYear===Number(y)
 const map=p=>({id:p.id,name:p.name,number:p.no,positions:[...p.pos],active:p.active})
 // Only the signed-out public directory. No persistent storage or individual cards.
 let snapshot=null,serial=0,flight=null,warm=null,epoch=0
 const usable=()=>managed(2027)&&window.LionsCareerAccess?.listing===true&&navigator.onLine&&!document.hidden&&!isAdminMode()&&publicHistoryStatus==='ready'
 function invalidate(){++epoch;flight=null;warm=null;serial++;snapshot=null}
 function request(){
  if(flight)return flight
  const id=epoch
  const pending=config().client.rpc('roster27_public',{y:2027}).then(({data,error})=>{
   if(error||!Array.isArray(data)||id!==epoch||!usable())throw Error()
   warm={data,until:performance.now()+15000,wall:Date.now()+15000}
   return data
  }).catch(()=>{if(id===epoch)warm=null;return null}).finally(()=>{if(flight===pending)flight=null})
  flight=pending
  return pending
 }
 function prime(){
  if(currentView==='home'&&usable()&&!fresh())request()
 }
 function fresh(){return usable()&&warm&&performance.now()<warm.until&&Date.now()<warm.wall}
 function reuse(y){
  if(String(y)!=='2027'||!fresh()||!warm.data.length)return false
  snapshot={year:'2027',players:warm.data.map(map)}
  return true
 }
 for(const kind of ['pagehide','offline','oakmont-roster-commit'])window.addEventListener(kind,invalidate)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)invalidate()})
 async function load(y,keep=false){
  const token=++serial
  if(!keep)snapshot=null
  try{
   const {data,error}=window.LionsCareerAccess?.listing===true&&String(y)==='2027'?{data:await request()}:await config().client.rpc('roster27_public',{y:Number(y)})
   if(error||!Array.isArray(data))throw Error()
   if(token===serial)snapshot={year:String(y),players:data.map(map)}
  }catch{if(token===serial)snapshot=null;return false}
  return token===serial
 }
 function players(y){return snapshot?.year===String(y)?snapshot.players.slice():[]}
 async function members(y,kind){
  if(!managed(y))throw Error('No managed year')
  const {data,error}=await config().client.rpc('roster27_staff',{y:Number(y),action_name:'read',expected:null,operation:null,players:null})
  if(error||!Array.isArray(data?.members))throw Error('Roster unavailable')
  return data.members.filter(p=>p.active&&(kind==='finance'||p.eligible)).map(p=>kind==='finance'?
   {playerId:p.id,name:p.name,number:p.no,active:true}:map(p))
 }
 return {managed,load,players,members,prime,reuse,invalidate,clear(){serial++;snapshot=null}}
})()


const rosterData = (() => {
  function members(season) {
    if(window.launchRoster&&!seasonalReaders.managed(season))return {current:season==='2026',players:season==='2026'?window.launchRoster:[]};
    const current = season === String(publicSeasonYear());
    if(seasonalReaders.managed(season))return {current:true,players:seasonalReaders.players(season)};
    const games = current ? [] : statsGamesForSeason(season);
    const players = rosterStatPlayerRows().filter(p=>current || games.some(g=>
      playerHasHittingGameLine(g,p.id) || playerHasPitchingGameLine(g,p.id)));
    return {current,players};
  }

  function line(player,season,scope,game=null) {
    const id = player.id;
    const games = game ? [game] : statsGamesForSeason(season,scope);
    const gp = game ? Number(playerHasHittingGameLine(game,id)) : gamesPlayedForPlayer(id,season,scope);
    const appearances = game ? Number(playerHasPitchingGameLine(game,id)) : gamesPitchedForPlayer(id,season,scope);
    const batting = {player,gp,hit:statsForPlayer(id,season,game?.id,scope)};
    const pitching = {player,gp:appearances,pit:pitcherStats(id,game?.id,season,scope),
      finals:games.some(g=>gameIsFinal(g) && playerHasPitchingGameLine(g,id)),
      missing:publicPitching.unavailable(games,id)};
    return {season,game,batting,pitching};
  }

  function profile(player,season,scope) {
    const selected = line(player,season,scope);
    const history = availableStatsSeasons().map(year=>year===season ? selected : line(player,year,scope))
      .filter(r=>r.batting.gp || r.pitching.gp);
    const games = statsGamesForSeason(season,scope)
      .filter(g=>playerHasHittingGameLine(g,player.id)||playerHasPitchingGameLine(g,player.id))
      .sort(sortGamesNewestFirst).map(g=>line(player,season,scope,g));
    return {selected,history,games,career:history.length ? line(player,null,scope) : null};
  }

  function number(player) {
    const n=String(player.number ?? "").trim().replace(/^#+/,"");
    return /^\d+$/.test(n)?n:"";
  }
  function attributes(player) {
    if(player.positions?.includes('COACH'))return 'Coach';
    // Normalization may synthesize R, matching throws, or a lone UTL.
    const positions = normalizePositions(player.positions);
    const parts = [];
    if (positions.length>1 || positions[0] && positions[0]!=="UTL") parts.push(positions.join(" / "));
    if (["L","S"].includes(player.bats)) parts.push("Bats "+player.bats);
    if (player.throws!==player.bats && ["R","L"].includes(player.throws)) parts.push("Throws "+player.throws);
    return parts.join(" · ");
  }
  function compare(a,b,sort) {
    const surname = p=>p.name.trim().split(/\s+/).at(-1);
    const jersey = p=>/^\d+$/.test(number(p)) ? Number(number(p)) : Infinity;
    return (sort==="name" ? 0 : jersey(a)-jersey(b)) ||
      surname(a).localeCompare(surname(b)) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  }
  return {members,line,profile,number,attributes,compare};
})();

;
// ---- trophy.js
window.LionsTrophy=(()=>{
 const rules={"Games": [50, 100, 150, 200], "Hits": [25, 50, 100, 150, 200], "Runs": [50, 100, 150], "RBI": [50, 100, 150], "Doubles": [20, 40, 60], "Triples": [5, 10, 15, 20], "Home-runs": [5, 10, 15, 20], "Stolen-bases": [25, 50, 75, 100], "Walks": [25, 50, 75, 100], "Appearances": [20, 40, 60], "Starts": [10, 20, 30], "Innings": [50, 100, 150, 200], "Strikeouts": [25, 50, 100, 150, 200], "Wins": [5, 10, 15, 20], "Complete-games": [5, 10, 15, 20], "Saves": [3, 5, 10, 15], "Shutouts": [3, 5, 10, 15]}
 const label=k=>k.replaceAll('-',' ')
 function markup(v){
  const years=Array.isArray(v.years)?[...new Set(v.years)].filter(y=>Number.isInteger(y)&&y>=2019&&y<=2027).sort():[]
  const cups=new Map(years.map(year=>[year+'AA',{year,division:'AA'}]))
  for(const c of Array.isArray(v.championships)?v.championships:[]){
   if(c&&Number.isInteger(c.year)&&c.year>=1900&&c.year<=2027&&['A','AA'].includes(c.division))cups.set(c.year+c.division,c)
  }
  const cards=[...cups.values()].sort((a,b)=>b.year-a.year||a.division.localeCompare(b.division)).map(c=>'<div class="cupCard"><img alt="" src="/club434/case/NABA-AA-Champion.png"><div><strong>'+c.year+'</strong>NABA '+c.division+' Champion</div></div>').join('')
  const groups=[0,1].map(p=>{
   const rows=Object.keys(rules).slice(p?9:0,p?17:9).map(k=>{
    const m=v.medals?.[k]
    if(!Array.isArray(m?.items)||(m.total!==null&&!Number.isSafeInteger(m.total)))return ''
    const levels=rules[k].filter(n=>m.total===null?m.items.some(i=>['owner','automatic'].includes(i.basis)&&i.tier===n):n*(k==='Innings'?3:1)<=m.total&&m.items.some(i=>i.tier===n))
    if(!levels.length)return ''
    const n=levels.at(-1)
    return '<button type="button" data-art="'+k+'-'+n+'" data-steps="'+levels.join(' · ')+'"><img width="80" height="80" src="/club434/case/Badges/'+k+'-'+n+'.png" alt=""><span>'+n+' '+label(k)+'</span></button>'
   }).join('')
   return rows?'<h3>'+(p?'Pitching':'Batting')+'</h3><div class="case-grid">'+rows+'</div>':''
  }).join('')
  if(!groups&&!cards)return ''
  return '<div class="career-case">'+(cards?'<h3>Championships</h3><div class="cupGrid">'+cards+'</div>':'')+groups+'<dialog aria-labelledby="case-heading"><button type="button" class="dismiss">Close</button><img alt=""><h3 id="case-heading"></h3><p></p></dialog></div>'
 }
 function bind(panel){
  const dlg=panel?.querySelector('.career-case dialog')
  if(!dlg)return
  dlg.querySelector('.dismiss').onclick=()=>dlg.close()
  for(const b of panel.querySelectorAll('button[data-art]'))b.onclick=()=>{
   dlg.querySelector('img').src='/club434/case/Detail/'+b.dataset.art+'.png'
   dlg.querySelector('h3').textContent=b.textContent
   dlg.querySelector('p').textContent='Verified levels · '+b.dataset.steps
   dlg.showModal()
  }
 }
 return {markup,bind}
})()
;
// ---- player-profile.js
// Player presentation consumes the same rows and formatting as public analytics.
const playerProfile = (() => {
  const esc=value=>escapeHtml(String(value??""));
  const bannerKeys=["avg","obp","slg","ops","h","rbi"];
  const battingKeys="gp pa ab h runs singles doubles triples hr rbi bb k hbp sb tb avg obp slg ops".split(" ");
  const pitchingKeys="gp wins losses outs era whip k bb".split(" ");
  const labels={gp:"Games",pa:"Plate appearances",ab:"At-bats",h:"Hits",runs:"Runs",singles:"Singles",
    doubles:"Doubles",triples:"Triples",hr:"Home runs",rbi:"RBI",bb:"Walks",k:"Strikeouts",
    hbp:"Hit by pitch",sb:"Stolen bases",tb:"Total bases",avg:"Batting average",obp:"On-base percentage",
    slg:"Slugging",ops:"OPS"};
  const fmt=(row,key)=>row.pit?publicPitching.formatted(row,key):publicBatting.formatted(row,key);
  const label=(pitch,key)=>(pitch?publicPitching:publicBatting).columns[key][0];
  const metrics=(row,keys)=>keys.map(key=>`<div><strong>${fmt(row,key)}</strong><span>${row.pit&&key==="gp"?"APP":label(row.pit,key)}</span></div>`).join("");
  const armLabels={gp:"Appearances",gs:"Starts",wins:"Wins",losses:"Losses",cg:"Complete games",
    sho:"Shutouts",sv:"Saves",outs:"Innings pitched",batters:"Batters faced",h:"Hits allowed",
    runs:"Runs allowed",earnedRuns:"Earned runs",hr:"Home runs allowed",bb:"Walks",k:"Strikeouts",
    hbp:"Hit batters",opp:"Opponent average",era:"ERA",whip:"WHIP"};
  function performance(row){
    if(!row.gp)return '<p>No recorded performance in this selection.</p>';
    const keys=row.pit?Object.keys(armLabels):battingKeys;
    const names=row.pit?armLabels:labels;
    return `<div class="rp-quick">${metrics(row,row.pit?["gp","outs","h","earnedRuns","k","bb"]:["gp","ab","h","runs","rbi","k"])}</div>
      <dl class="rp-lines">${keys.map(key=>`<div><dt>${names[key]}</dt><dd>${fmt(row,key)}</dd></div>`).join("")}</dl>`;
  }
  function matchup(game){
    const brand=window.MatchupImages.displayBrand(game.opponent,"opponent");
    return `<b>${esc(formatArchiveDate(game.date))}</b><small>${brand.logo?window.MatchupImages.logoMarkup(brand):""}${esc(statsGameLogOpponent(game))}</small>`;
  }
  function recent(rows){
    return rows.slice(0,5).map(({game,batting,pitching})=>{
      const bat=[],arm=[];
      if(batting.gp){
        const ab=fmt(batting,"ab"),hits=fmt(batting,"h");
        if(ab!=="—" || hits!=="—")bat.push(hits+" for "+ab);
        for(const [key,name] of Object.entries({doubles:"2B",triples:"3B",hr:"HR",rbi:"RBI",runs:"R",bb:"BB",hbp:"HBP",sb:"SB",sac:"SAC",cs:"CS"})){
          const n=fmt(batting,key);
          if(Number(n)>0)bat.push(n+" "+name);
        }
      }
      if(pitching.gp)for(const [key,name] of Object.entries({outs:"IP",h:"H",earnedRuns:"ER",k:"K"}))
        arm.push(fmt(pitching,key)+" "+name);
      const line=(name,items)=>`<span class="rp-result-line"><b>${name}</b> ${items.join(" · ")||"—"}</span>`;
      return `<button data-box="${esc(game.id)}"><span class="rp-game-head"><span>${matchup(game)}</span>
        <strong>${esc(statsGameLogResult(game).label)}</strong></span>
        ${batting.gp > 0 ? line("Batting",bat):""}${pitching.gp?line("Pitching",arm):""}</button>`;
    }).join("") || "<p>No recorded performances in this selection.</p>";
  }
  function table(rows,pitch,career,quick=false){
    const keys=pitch ? (quick?["outs","era","k"]:pitchingKeys.filter(k=>career || k!=="gp")) :
      (quick?["ab","h","rbi"]:career?"gp avg obp slg ops h doubles triples hr rbi sb".split(" "):"ab runs h doubles triples hr rbi bb k".split(" "));
    if(!rows.length)return "<p>No recorded lines in this selection.</p>";
    const body=rows.map(({game,season,batting,pitching})=>{
      const first=career?(season?`<button data-year="${esc(season)}">${esc(season)}</button>`:"Loaded totals"):
        `<button data-box="${esc(game.id)}">${matchup(game)}</button>`;
      return `<tr><th scope="row">${first}</th>${keys.map(k=>`<td>${fmt(pitch?pitching:batting,k)}</td>`).join("")}
        ${career?"":`<td><button data-box="${esc(game.id)}">Box score ↗</button></td>`}</tr>`;
    }).join("");
    return `<div class="rp-scroll" tabindex="0" role="region" aria-label="${career?"Career history":"Game log"}"><table>
      <thead><tr><th>${career?"Season":"Game"}</th>${keys.map(k=>`<th>${label(pitch,k)}</th>`).join("")}
      ${career?"":"<th>Details</th>"}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // The public client sends no staff session or private roster data.
  let stopProfile=()=>{};
  function joinedHistory(view,player,scope){
    if(!view || view.player!==player.id || view.year!==2027 || view.held!==false ||
       view.withdrawn!==false || view.availability!=="ready" ||
       !["active","current","published","publicApproved","listed","verified"].every(k=>view[k]===true))return "";
    const rows=[], seen=new Set(), from=view.history26;
    const bat={G:'gp',AB:'ab',H:'h',R:'runs','2B':'doubles','3B':'triples',HR:'hr',RBI:'rbi',BB:'bb',SO:'k',SB:'sb',PA:'pa',HBP:'hbp',CS:'cs'};
    const arm={G:'gp',INN:'outs',W:'wins',L:'losses',SO:'k',BB:'bb',H:'h',ER:'earnedRuns',R:'runs',SV:'sv',HR:'hr',HBP:'hbp',BF:'batters'};
    function add(year,phase,kind,v){
      const key=[year,phase,kind].join('.');
      if(seen.has(key))throw Error("Duplicate season line");
      seen.add(key);
      if(scope!=="all"&&scope!==phase)return;
      rows.push({year,phase,kind,v})
    }
    if(!Array.isArray(view.nabaPast))return "";
    for(const r of view.nabaPast){
      if(!Number.isInteger(r.year)||r.year<2019||r.year>=2026||!["regular","playoffs"].includes(r.phase)||!["Batting","Pitching"].includes(r.kind))return "";
      const v={};
      for(const key of Object.keys(r.kind==="Batting"?bat:arm)){
        const raw=r.values[key];
        if(raw==null){v[key]=null;continue}
        if(!(key==="INN"?/^\d+(\.[012])?$/:/^\d+$/).test(raw))return "";
        v[key]=key==="INN"?3*parseInt(raw,10)+Number(raw.split('.')[1]||0):Number(raw);
      }
      add(r.year,r.phase==="playoffs"?"postseason":"regular",r.kind,v);
    }
    if(from && Array.isArray(window.launchRoster)&&!state.games.some(g=>g.publicDetailsHeld)){
      const list=window.launchRoster.filter(x=>x.id===from.id);
      if(list.length!==1||list[0].active!==true||list[0].name!==player.name||String(list[0].number)!==String(from.number))return "";
      for(const phase of ["regular","postseason"]){
        const line=rosterData.line(list[0],"2026",phase);
        for(const [kind,cols,group] of [["Batting",bat,line.batting],["Pitching",arm,line.pitching]]){
          if(!group.gp)continue;
          const v={},stats=group.hit||group.pit;
          for(const [key,f] of Object.entries(cols)){
            const value=f==="gp"?group.gp:stats[f];
            v[key]=Number.isInteger(value)&&value>=0&&!new Set(stats.unknown||[]).has(f)?value:null;
          }
          add(2026,phase,kind,v);
        }
      }
    }
    if(!rows.length)return "";
    const totals=(list,cols)=>Object.fromEntries(Object.keys(cols).map(k=>[k,list.some(r=>r.v[k]==null)?null:list.reduce((n,r)=>n+r.v[k],0)]));
    function tableFor(kind){
      const lines=rows.filter(r=>r.kind===kind).sort((a,b)=>b.year-a.year||a.phase.localeCompare(b.phase));
      if(!lines.length)return "";
      const cols=kind==="Batting"?bat:arm,keys=Object.keys(cols);
      if(cols===bat)keys.splice(3,0,"AVG");
      function cell(v,k){
        if(k==="AVG")return v.AB&&v.H!=null?(v.H/v.AB).toFixed(3).replace(/^0\./,"."):"—";
        if(v[k]==null)return "—";
        return k==="INN"?Math.floor(v[k]/3)+"."+v[k]%3:v[k];
      }
      const line=(name,v)=>'<tr><th scope="row">'+name+'</th>'+keys.map(k=>'<td>'+cell(v,k)+'</td>').join("")+'</tr>';
      const body=[...new Set(lines.map(r=>r.year))].map(y=>line(y,totals(lines.filter(r=>r.year===y),cols))).join("");
      return '<div class="rp-scroll" tabindex="0" role="region" aria-label="Career '+kind+'"><table><thead><tr><th>Year</th>'+keys.map(k=>'<th>'+(k==="INN"?"IP":k)+'</th>').join("")+'</tr></thead><tbody>'+body+'</tbody><tfoot>'+line("Career",totals(lines,cols))+'</tfoot></table></div>';
    }
    const tabs=["Batting","Pitching"].filter(k=>rows.some(r=>r.kind===k));
    return '<div class="rp-heading"><h2>Career History</h2><strong>'+({all:"All games",regular:"Regular season",postseason:"Postseason"})[scope]+'</strong></div>'+
      '<div class="hist-tabs">'+tabs.map((k,i)=>'<button type="button" data-history="'+k+'" aria-pressed="'+(!i)+'">'+k+'</button>').join("")+'</div>'+
      tabs.map((k,i)=>'<div data-history-grid="'+k+'" '+(i?"hidden":"")+'>'+tableFor(k)+'</div>').join("")+
      '<p class="hist-source">'+[rows.some(r=>r.year===2026)?"2026 Scorebook":"",rows.some(r=>r.year<2026)?"Prior seasons from Pittsburgh NABA":""].filter(Boolean).join(" · ")+
      '<br>Totals cover recorded games only. '+(rows.some(r=>r.year===2019)?"2019 batting is partial. ":"")+'A dash means a stat is unavailable.</p>';
  }

  function connectProfile(host,player,season,scope){
    stopProfile();
    const fromBook=season==="2026";
    const api=typeof lionsBase==="string"?lionsBase:"";
    if(window.LionsCareerAccess?.profiles!==true||location.origin!=="https://www.oakmontlions.com"||
      api!=="https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/"||
      (!fromBook&&season!=="2027")||!seasonalReaders.managed("2027")||player.active!==true)return;
    const anchor=host.querySelector(".rp-content"), hero=host.querySelector(".rp-player");
    let stale=false, serial=0, last="", timer, request, expiry;
    const current=()=>window.LionsCareerAccess?.profiles===true&&!stale&&anchor.isConnected&&host.contains(anchor)&&hero.dataset.id===String(player.id)&&
      !document.hidden&&currentView==="roster"&&!isAdminMode()&&(fromBook?window.launchRoster:seasonalReaders.players(season))?.some(p=>p.id===player.id&&p.name===player.name&&p.active===true);
    const panel=host.querySelector(".rp-career");
    const joined=document.createElement("section");
    joined.className="rp-paper rp-combined";

    joined.hidden=true;
    panel.after(joined);
    let prior="";
    function renderJoined(html){
      if(prior===html)return;
      prior=html;
      joined.innerHTML=html;
      joined.hidden=!html;
      panel.hidden=!!html;
      panel.style.display=html?"none":"";
    }
    joined.onclick=e=>{
      const k=e.target.closest("[data-history]")?.dataset.history;
      if(!k)return;
      for(const b of joined.querySelectorAll("[data-history]"))b.setAttribute("aria-pressed",String(b.dataset.history===k));
      for(const g of joined.querySelectorAll("[data-history-grid]"))g.hidden=g.dataset.historyGrid!==k;
    };
    function hide(){
      renderJoined("");
      clearTimeout(timer);clearTimeout(expiry);request?.abort();serial++;
      if(host.contains(anchor)){
        const section=host.querySelector(".ms");
        const restore=section?.contains(document.activeElement);
        if(section?.querySelector("dialog[open]"))hero.querySelector("h1")?.focus({preventScroll:true});section?.remove();
        if(restore&&hero.isConnected)hero.querySelector("h1")?.focus({preventScroll:true});
      }
      last="";
    }
    async function refresh(){
      clearTimeout(timer);
      if(!current()||!navigator.onLine){hide();return}
      request?.abort();
      const controller=request=new AbortController(),n=++serial;
      const timeout=setTimeout(()=>controller.abort(),5000);
      try{
        const read=async body=>{
          const response=await fetch(lionsCareerRpc.url,{
          method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal,
          headers:{apikey:lionsCareerRpc.key,"Content-Type":"application/json"},
          body:JSON.stringify(body)
          });
          if(!response.ok)throw Error();
          return response.json();
        };
        let member=player;
        if(fromBook){
          // Resolve only through the current public directory. Name narrows the search.
          const directory=await read({y:2027});
          if(serial!==n||!current())return;
          if(!Array.isArray(directory))throw Error();
          const candidates=directory.filter(row=>row.name===player.name);
          if(candidates.length!==1||typeof candidates[0].id!=="string"||!candidates[0].id)throw Error();
          member=candidates[0];
        }
        const view=await read({y:2027,player_key:member.id});
        if(fromBook){
          const link=view?.history26;
          if(!link||link.id!==player.id||link.number==null||String(link.number)!==String(player.number))throw Error();
        }
        if(serial!==n||!current())return;
        const cleared=view?.held===false&&["ready","pending","unavailable","unknown"].includes(view.availability);
        renderJoined(joinedHistory(view,member,scope));
        // Both roster years use the same currently cleared public achievement record.
        const markup=cleared&&(Object.keys(view.medals||{}).length||view.championships?.length||view.years?.length)?careerSection(member,"2027",view):"";
        if(markup!==last){
          const section=host.querySelector(".ms");
          const focused=section?.contains(document.activeElement)?document.activeElement.id:"";
          if(section?.querySelector("dialog[open]"))hero.querySelector("h1")?.focus({preventScroll:true});section?.remove();
          if(markup){
            (host.querySelector(".rp-coverage") || anchor).insertAdjacentHTML("afterend",markup);
            bindCareer(s=>host.querySelector(s));

          }
          if(focused)(host.querySelector(".ms #"+focused)||host.querySelector("#cm-caption")||hero.querySelector("h1"))?.focus({preventScroll:true});
          last=markup;
        }
        clearTimeout(expiry);
        expiry=setTimeout(hide,31000);
      }catch{if(n===serial)hide()}
      finally{
        clearTimeout(timeout);
        if(controller===request&&current()&&navigator.onLine)timer=setTimeout(refresh,20000);
      }
    }
    function check(){hide();if(current())refresh()}
    // The roster can replace the whole profile before this reader sees offline.
    const root=host.closest("#publicRoster");
    let lastFocus=null;
    const remember=e=>{
      const old=e.target;
      lastFocus=null;
      if(!host.contains(old))return;
      const inside=!!old.closest(".ms");
      const controls="button,select,input,a[href],summary";
      const index=[...host.querySelectorAll(controls)].filter(t=>!t.closest(".ms")).indexOf(old);
      if(inside||index>=0)lastFocus={inside,index,controls,tag:old.tagName,href:location.href};
    };
    document.addEventListener("focusin",remember,true);
    function resumeFocus(){
      document.removeEventListener("focusin",remember,true);
      if(!root||!lastFocus||host.isConnected||!root.isConnected)return;
      const {inside,index,controls,tag,href}=lastFocus;
      const wait=new MutationObserver(restore);
      const timer=setTimeout(finish,5000);
      function finish(){wait.disconnect();clearTimeout(timer)}
      function restore(){
        if(location.href!==href||currentView!=="roster"||document.activeElement!==document.body)return finish();
        const header=root.querySelector(".rp-player");
        if(header){
          finish();
          if(header.dataset.id!==String(player.id))return;
          const next=inside?header.querySelector("h1"):[...root.querySelectorAll(controls)].filter(t=>!t.closest(".ms"))[index];
          if(next&&(inside||next.tagName===tag))next.focus({preventScroll:true});
        }else if(root.querySelector('[role="status"]')){
          finish();
          if(inside){
            const message=root.querySelector('[role="status"]');
            message.tabIndex=-1;
            message.focus({preventScroll:true});
          }
        }
      }
      wait.observe(root,{childList:true,subtree:true});
      restore();
    }

    const events=[[window,"pageshow"],[window,"offline"],[window,"online"],[window,"pagehide"],[window,"oakmont-roster-commit"],[document,"visibilitychange"]];
    const sync=e=>e.type==="oakmont-roster-commit"&&fromBook?check():e.type==="offline"||e.type==="pagehide"||e.type==="oakmont-roster-commit"?hide():check();
    events.forEach(([t,k])=>t.addEventListener(k,sync));
    const observer=new MutationObserver(()=>{if(!anchor.isConnected||!host.contains(anchor))dispose()});
    observer.observe(document.body,{childList:true,subtree:true});
    function dispose(){
      stale=true;observer.disconnect();hide();resumeFocus();
      events.forEach(([t,k])=>t.removeEventListener(k,sync));
      if(stopProfile===dispose)stopProfile=()=>{};
    }
    stopProfile=dispose;
    refresh();
  }

  function careerSection(player,season,publicProgress){
    if(!seasonalReaders.managed(season)||!player.active)return "";
    const titleOnly=Array.isArray(publicProgress?.championships)&&publicProgress.championships.length>0&&publicProgress.revision===undefined&&publicProgress.targets===undefined&&publicProgress.history===undefined;
    const view=titleOnly?{...publicProgress,targets:[],history:[]}:publicProgress;
    if(!view || view.player!==player.id || String(view.year)!==season ||
       view.publicApproved!==true || view.current!==true || view.verified!==true ||
       view.active!==true || view.listed!==true || view.published!==true || view.withdrawn!==false)return "";
    const valid=row=>row && row.player===player.id && row.revision===view.revision &&
      row.publicApproved===true && row.verified===true && row.held===false;
    if((!titleOnly&&(!Number.isSafeInteger(view.revision)||view.revision<1))||!Array.isArray(view.targets)||!Array.isArray(view.history))return "";
    if(view.held!=null && view.held!==false)return "";
    // D10 supplies ranked, qualifying public results. Validate display fields only.
    const text=s=>typeof s==="string" && !!s.trim() && !/^(null|undefined|unknown|NaN)$/i.test(s.trim());
    const decimal=n=>typeof n==="number" || (typeof n==="string" && /^\d+(?:\.\d+)?$/.test(n));
    const completeTarget=row=>{
      if(!valid(row)||![row.label,row.goalLabel,row.summary,row.remaining].every(text))return false;
      if(!decimal(row.pct)||!decimal(row.n)||Number(row.pct)<75||Number(row.pct)>=100||
         !Number.isFinite(Number(row.n))||Number(row.n)<=0)return false;
      const innings=row.label==="Innings pitched";
      if(innings?!/^\d+(?:\.[012])?$/.test(row.n):!Number.isSafeInteger(Number(row.n)))return false;
      if(!(innings?/^[1-9]\d* IP$/:/^[1-9]\d*$/).test(row.goalLabel))return false;
      return Number(row.n)<Number.parseInt(row.goalLabel,10);
    };
    // Collapse exact repeats, and withhold conflicting copies of the same milestone.
    const unique=(rows,key,fields)=>{
      const found=new Map();
      for(const row of rows){
        const id=key(row).trim().toLowerCase(), prior=found.get(id);
        if(!found.has(id))found.set(id,row);
        else if(prior && fields.some(field=>prior[field]!==row[field]))found.set(id,null);
      }
      return [...found.values()].filter(Boolean);
    };
    // A public status is independent of the number of displayable rows.
    const notices=new Map([
      ["Career totals are being updated.","pending"],
      ["Career totals are being updated. Check back after the latest result is confirmed.","pending"],
      ["Updated results are awaiting verification. Only previously confirmed milestones appear here.","pending"],
      ["Verified career records are unavailable for this profile.","unavailable"],
      ["No verified career totals yet. Progress appears after regular-season results are confirmed.","unknown"]
    ]);
    // Copy may restrict a result, but cannot reopen an unavailable or invalid view.
    const availability=Object.hasOwn(view,"availability")?view.availability:"ready";
    if(!["ready","pending","unavailable","unknown"].includes(availability))return "";
    const restricted=availability==="unavailable" || availability==="unknown";
    const status=restricted?availability:(notices.get(view.notice)??availability);
    if(status==="ready" && view.notice && !["Updated after a scoring correction.",
      "Some career totals are incomplete. Only verified categories are shown.",
      "No current targets within reach. Progress appears at 75% of the next career mark."].includes(view.notice))return "";
    const targets=status==="ready"?unique(view.targets.filter(completeTarget),x=>x.label,
      ["n","pct","goalLabel","remaining","summary"]).slice(0,2):[];
    const history=["unavailable","unknown"].includes(status)?[]:unique(view.history.filter(row=>valid(row)&&
      [row.goal,row.date,row.opponent].every(text)),x=>x.goal,["date","opponent"]);
    const pending=status==="pending", unavailable=status==="unavailable", unknown=status==="unknown";
    if(!targets.length&&!history.length&&status==="ready"&&
       (view.targets.length||view.history.length))return "";
    const earned=Object.keys(view.medals||{}).length+(view.championships?.length||0);
    const notice=unknown?"No verified career totals yet. Progress appears after regular-season results are confirmed.":
      pending?"Career totals are being updated. Check back after the latest result is confirmed.":
      unavailable?"Verified career records are unavailable for this profile.":
      !targets.length&&!history.length&&earned?"Championships are assigned by the club. Statistical badges use regular-season totals.":
      !targets.length&&!history.length?"No current targets within reach. Progress appears at 75% of the next career mark.":
      view.notice==="Updated after a scoring correction."?view.notice:
      view.notice==="Some career totals are incomplete. Only verified categories are shown."?view.notice:"";
    const cards=targets.map(x=>{
      const pct=Number(x.pct);
      return `<div class="track"><div class="split"><div class="tall">${esc(x.label)}</div>
        <strong>${esc(x.n)} <span>/ ${esc(x.goalLabel)}</span></strong></div>
        <div class="rail" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="split under"><span>${esc(x.remaining)}</span><span class="muted">${pct}%</span></div></div>`;
    }).join("");
    return `<section class="ms" aria-labelledby="cm-caption">
      <h2 id="cm-caption" tabindex="-1">Career Milestones</h2>
      <div id="cm-panel">
      ${notice?'<div class="msg">'+esc(notice)+'</div>':""}
      ${cards?'<div class="tracks">'+cards+'</div>':""}
      ${window.LionsTrophy?.markup(view)||""}
      <div class="msfoot"><div class="note">Records begin in 2019 (partial). Pitching starts in 2020. Filters do not change earned badges.</div>
      ${history.length?'<button type="button" id="cm-expand" aria-expanded="false" aria-controls="cm-more">History ('+history.length+') +</button>':""}</div>
      <div id="cm-more" class="history" hidden><h3>Verified milestones</h3>
      ${history.map(x=>`<div class="record"><div><b>${esc(x.goal)}</b><small>${esc(x.opponent)}</small></div><time>${esc(x.date)}</time></div>`).join("")}</div></div></section>`;
  }
  function bindCareer(find){
    const more=find("#cm-expand");
    window.LionsTrophy?.bind(find("#cm-panel"));
    function bind(button,panel,update){
      button.addEventListener("click",()=>{
        panel.hidden=!panel.hidden;
        button.setAttribute("aria-expanded",String(!panel.hidden));
        update(!panel.hidden);
      });
    }
    if(more){
      const label=more.textContent;
      bind(more,find("#cm-more"),open=>{more.textContent=open?"Hide history −":label});
    }
  }
  function mount(host,player,season,mode,scope,{select,option,yearSelect,digits,group,back,open,publicProgress=null}){
    const {selected,history,games,career}=rosterData.profile(player,season,scope);
    const {batting,pitching}=selected;
    const hasBat=batting.gp>0;
    const arms=pitching.gp>0;
    const peers=rosterData.members(season).players;
    if(!peers.some(p=>p.id===player.id))peers.push(player);
    peers.sort((a,b)=>rosterData.compare(a,b,"number"));
    const [first,last]=rosterDisplayNameParts(player.name);
    const scopes={all:"All games",regular:"Regular season",postseason:"Postseason"};
    const attrs=rosterData.attributes(player);
    const num=rosterData.number(player);
    const historical=season!==String(publicSeasonYear());
    const banner=(name,values)=>`<div class="rp-banner"><div>${esc(season)} ${name}<small>${scopes[scope]}</small></div>${values}</div>`;
    const headline=(hasBat?banner("Batting",metrics(batting,bannerKeys)):"")+
      (arms?banner("Pitching",metrics(pitching,["gp","outs","era","whip","k","bb"])):"");
    const logPanel=(type,title)=>`<section class="rp-paper rp-${type}"><div class="rp-heading"><h2>${title}</h2>
      <button data-expand="${type}">${type==="log"?"View full log":"Expand"} ↗</button></div>
      <div class="rp-table-tools"></div><div class="rp-data"></div></section>`;
    host.innerHTML=`<div class="rp-nav"><button data-back>← Back to Roster</button>
      ${select("player","Player",peers.map(p=>option(p.id,[rosterData.number(p),p.name].filter(Boolean).join(" — "),player.id)).join(""))}
      ${yearSelect(season)}
      ${select("scope","Scope",Object.entries(scopes).map(([id,name])=>option(id,name,scope)).join(""))}</div>
      <header class="rp-hero rp-player" data-id="${esc(player.id)}" data-mode="${mode}">
        ${digits(player)}<div><h1 tabindex="-1">${num?`<span class="rp-sr">#${esc(num)} </span>`:""}${last?`<span>${esc(first)} </span>`:""}${esc(last||first)}</h1>
        ${attrs?`<small>${esc(attrs)}</small>`:""}${historical?'<small>Current roster details</small>':""}</div></header>
      ${headline || banner("Season",'<p role="status">No recorded performance in this selection.</p>')}
      <div class="rp-content">
        <section class="rp-paper rp-season"><div class="rp-heading"><h2>Season Performance</h2>
        ${hasBat||arms?'<button data-all aria-expanded="false">View all stats</button>':""}</div>
        ${hasBat&&arms?group("performance",{batting:"Batting",pitching:"Pitching"},"batting"):""}
        <div class="rp-detail" aria-live="polite">${performance(hasBat?batting:pitching)}</div></section>
        <section class="rp-paper rp-spray"></section>
        <section class="rp-paper"><h2>Recent Performances</h2><div class="rp-recent">${recent(games)}</div></section>
        ${logPanel("log","Game Log")}${logPanel("career","Career History")}
      </div><p class="rp-coverage">History covers loaded games in the selected scope. A dash indicates an unavailable value.</p>
      ${careerSection(player,season,publicProgress)}
      <dialog class="rp-modal" aria-labelledby="rp-modal-title"><div class="rp-heading"><h2 id="rp-modal-title"></h2><button data-close>Close</button></div><div class="rp-dialog-data"></div></dialog>`;
    if(Array.isArray(window.launchRoster)&&season==='2026'&&state.games.some(g=>g.publicDetailsHeld)){
      const hero=host.querySelector('.rp-hero')
      while(hero.nextElementSibling)hero.nextElementSibling.remove()
      hero.insertAdjacentHTML('afterend',banner('Season','<p role="status">2026 player stats are awaiting verification.</p>')+
        '<div class="rp-content">'+['Season Performance','Spray Chart','Recent Performances','Game Log','Career History'].map(title=>
        '<section class="rp-paper"><h2>'+title+'</h2><p>'+(title==='Career History'?'Career records are awaiting verification.':'Unavailable pending verification.')+'</p></section>').join('')+'</div>')
      host.onchange=e=>{
        const key=e.target.dataset.rp,value=e.target.value
        if(key)open(key==='player'?value:player.id,key==='season'?value:season,mode,key==='scope'?value:scope)
      }
      host.onclick=e=>{if(e.target.closest('[data-back]'))back()}
      return ()=>{}
    }
    const find=s=>host.querySelector(s);
    bindCareer(find);
    if(publicProgress===null)connectProfile(host,player,season,scope);
    publicSpray.mount(find(".rp-spray"),{id:player.id,season,scope});
    const modal=find(".rp-modal");
    const tables={};
    for(const type of ["log","career"]){
      const years=type==="career";
      const lines=years?history:games;
      const panel=find(".rp-"+type);
      const disciplines=["batting","pitching"].filter(key=>lines.some(row=>row[key].gp));
      let key=disciplines.includes(mode==="pitching"?"pitching":"batting")?
        (mode==="pitching"?"pitching":"batting"):disciplines[0]||"batting";
      let quick=true;
      function renderTable(full=false){
        const rows=lines.filter(r=>r[key].gp);
        if(years && rows.length && career)rows.push(career);
        return table(full||years?rows:rows.slice(0,5),key==="pitching",years,!full&&!years&&quick&&matchMedia("(max-width:700px)").matches);
      }
      const controls=panel.querySelector(".rp-table-tools");
      function refresh(){
        controls.innerHTML=(disciplines.length>1?group("discipline",{batting:"Batting",pitching:"Pitching"},key):"")+
          (!years&&lines.length?group("columns",{quick:"Quick",full:"Full"},quick?"quick":"full"):"");
        panel.querySelector(".rp-data").innerHTML=renderTable();
        panel.querySelector("[data-expand]").hidden=!lines.length;
      }
      controls.onclick=e=>{
        const b=e.target.closest("[data-set]");
        if(!b)return;
        if(b.dataset.set==="discipline")key=b.value;
        else quick=b.value==="quick";
        refresh();
        controls.querySelector('[value="'+b.value+'"]').focus({preventScroll:true});
      };
      refresh();
      tables[type]={renderTable,refresh};
    }
    host.onchange=e=>{
      const key=e.target.dataset.rp;
      if(!key)return;
      const value=e.target.value;
      open(key==="player"?value:player.id,key==="season"?value:season,mode,key==="scope"?value:scope);
    };
    host.onclick=e=>{
      const button=e.target.closest("button");
      if(!button || button.closest(".sf")) return;
      const {box,year,expand}=button.dataset;
      if(box || year || button.hasAttribute("data-close")) modal.close();
      if(box)openBoxScore(box);
      if(year)open(player.id,year,mode,scope);
      if(button.hasAttribute("data-back"))back();
      if(button.dataset.set==="performance"){
        for(const choice of host.querySelectorAll('[data-set="performance"]'))
          choice.setAttribute("aria-pressed",choice===button);
        find(".rp-detail").innerHTML=performance(button.value==="pitching"?pitching:batting);
      }
      if(button.hasAttribute("data-all")){
        const show=find(".rp-season").classList.toggle("rp-show");
        button.setAttribute("aria-expanded",show);
        button.textContent=show?"Show less":"View all stats";
      }
      if(expand){
        find("#rp-modal-title").textContent=expand==="log"?"Game log":"Career history";
        find(".rp-dialog-data").innerHTML=tables[expand].renderTable(true);
        modal.showModal();
      }
    };
    return tables.log.refresh;
  }
  return {mount};
})();

;
// ---- public-roster.js
// Public /roster directory and canonical player links. No saved preferences.
const publicRoster = (() => {
  const root = document.getElementById("publicRoster");
  const phone = matchMedia("(max-width: 700px)");
  const esc = value=>escapeHtml(String(value ?? ""));
  const defaults = ()=>({search:"",sort:"number",layout:"",mode:"hitting",membership:"active",scroll:0});
  let ui = defaults();
  let current = null;
  const number = rosterData.number;
  const option = (value,label,selected)=>`<option value="${esc(value)}" ${value===selected?"selected":""}>${esc(label)}</option>`;
  const select = (key,label,options)=>`<label>${label}<select data-rp="${key}" aria-label="${label}">${options}</select></label>`;
  const yearSelect = season=>select("season","Season",[...new Set([...availableStatsSeasons(),...(seasonalReaders.managed("2027")?["2027"]:[])])].map(y=>option(y,y,season)).join(""));
  const group = (key,labels,value)=>`<div class="rp-segment" role="group" aria-label="${key}">${Object.entries(labels).map(([id,text])=>
    `<button data-set="${key}" value="${id}" aria-pressed="${value===id}">${text}</button>`).join("")}</div>`;
  const digits = player=>number(player) ? `<span class="rp-number" aria-hidden="true">${esc(number(player))}</span>` : "";
  const layout = ()=>ui.layout || "grid";

  function urlFor(season,id="",mode="hitting",scope="all") {
    const url = new URL(location.href);
    url.pathname = deploymentBasePath()+VIEW_ROUTES.roster;
    url.hash = "";
    for(const key of ["route","tab","season","scope","player","mode"]) url.searchParams.delete(key);
    url.searchParams.set("season",season);
    if(id) {
      url.searchParams.set("player",id);
      if(mode==="pitching") url.searchParams.set("mode",mode);
      if(scope!=="all") url.searchParams.set("scope",scope);
    }
    return url;
  }
  // Only opaque markers go into history. Origins expire with the document.
  const origins=new Map();
  let pending=null;
  function remember(view,id,button,filters){
    if(!browserRoutingEnabled()||routeViewFromLocation()!==view||isAdminMode())return;
    const key=crypto.randomUUID(),table=button.closest(".ba-scroll");
    origins.set(key,{view,id,filters,href:location.href,y:scrollY,x:scrollX,
      left:table?.scrollLeft||0,top:table?.scrollTop||0,mode:button.dataset.mode});
    if(origins.size>32)origins.delete(origins.keys().next().value);
    history.replaceState({...history.state,returnTo:key},"");
  }
  function returnState(view){
    const item=origins.get(history.state?.returnTo);
    return !isAdminMode()&&item?.view===view&&item.href===location.href?item:null;
  }
  function queueReturn(view){return pending=returnState(view)}
  function restorePosition(view,host){
    const item=returnState(view);
    if(!item||item!==pending)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!host.isConnected||item!==returnState(view)||currentView!==view)return;
      if(pending!==item)return;
      pending=null;
      if(item.filters.expanded&&mobileStatistics.isPhone())mobileStatistics.pop();
      const target=[...host.querySelectorAll(view==="stats"?"[data-stat-player]":"[data-roster-id]")]
        .find(el=>(el.dataset.statPlayer||el.dataset.rosterId)===item.id&&
          (!item.mode||item.mode===el.dataset.mode)&&el.getClientRects().length);
      const table=target?.closest(".ba-scroll");
      if(table)table.scrollTo(item.left,item.top);
      if(target)target.focus({preventScroll:true});
      else {const h=host.querySelector("h1");if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
      window.scrollTo({left:item.x,top:item.y,behavior:"instant"});
    }));
  }
  const origin=()=>origins.get(history.state?.profileFrom);
  function navigate(url,replace=false,profileFrom=null) {
    if(browserRoutingEnabled()) history[replace?"replaceState":"pushState"]({view:"roster",directory:{...ui},profileFrom},"",url);
    switchView("roster",{updateRoute:false});
    window.scrollTo(0,0);
    root.querySelector("h1")?.focus({preventScroll:true});
  }
  function open(id,season,mode,scope="all",replace=false){
    const player=seasonalReaders.managed(season||publicSeasonYear())?{id}:canonicalRosterPlayerForId(id);
    if(!player || isAdminMode()) return;
    const within=currentView==="roster"&&!!current?.id;
    const source=returnState(currentView);
    const key=within?history.state?.profileFrom:!replace&&source?.id===id?history.state.returnTo:null;
    navigate(urlFor(season || (seasonalReaders.managed(publicSeasonYear())?String(publicSeasonYear()):defaultStatsSeasonForPlayer(player.id)),player.id,mode,scope),replace||within,key);
  }
  function back(){
    if(origin()&&browserRoutingEnabled())return history.back();
    ui=defaults();
    navigate(urlFor(current.season),true);
  }

  function directory(host,season){
    const {current:activeYear,players}=rosterData.members(season);
    const rows=players.map(player=>({
      player, active:player.active!==false,
      ...rosterData.line(player,season,"all")
    }));
    host.innerHTML=`<header class="rp-hero rp-roster">
      <div><small>Oakmont Lions Baseball</small><h1 tabindex="-1">Roster</h1></div>
      <div class="rp-year">${season}<small>${activeYear?"Season roster":"Recorded participants"}</small></div>
    </header>
    <p class="rp-coverage" role="status">${season==='2027'?'2027 · Players and coaches.':state.games.some(g=>g.scorebook26)?'2026 Scorebook · Recorded appearances only.':'2026 player stats are awaiting verification.'} A dash indicates an unavailable value.</p>
    <div class="rp-tools">
      ${yearSelect(season)}
      <label class="rp-search">Search<input type="search" aria-label="Search by name or jersey number" placeholder="Name or jersey number" value="${esc(ui.search)}"></label>
      ${activeYear?select("membership","Roster",Object.entries(season==="2027"?{active:"Active roster",inactive:"Inactive",all:"All members"}:{active:"Active Players",inactive:"Inactive Players",all:"All Players"}).map(([v,l])=>option(v,l,ui.membership)).join("")):""}
      ${select("sort","Sort by",option("number","Jersey number",ui.sort)+option("name","Last name",ui.sort))}
      ${group("mode",{hitting:"Batting",pitching:"Pitching"},ui.mode)}
      ${group("layout",{grid:"Grid",list:"List"},layout())}
    </div>
    <div class="rp-count"><strong role="status"></strong><span class="${activeYear?"rp-instruction":""}">${activeYear?"Select a name to view the profile":"Recorded participants only · Current numbers and positions"}</span></div>
    <div class="rp-cards"></div>`;
    const cards=host.querySelector(".rp-cards");
    function refresh(){
      const query=ui.search.toLowerCase().trim().replace(/^#/,"");
      const filtered=rows.filter(({player,active})=>
        (!activeYear || ui.membership==="all" || active===(ui.membership==="active")) &&
        (!query || player.name.toLowerCase().includes(query) || number(player).toLowerCase().includes(query)))
        .sort((a,b)=>rosterData.compare(a.player,b.player,ui.sort));
      const coaches=filtered.filter(r=>r.player.positions?.includes("COACH")).length;
      host.querySelector("[role=status]").textContent=season==="2027"?[(filtered.length-coaches)+" player"+(filtered.length-coaches===1?"":"s"),coaches+" coach"+(coaches===1?"":"es")].join(" · "):filtered.length+" player"+(filtered.length===1?"":"s");
      cards.dataset.layout=layout();
      host.querySelectorAll("[data-set]").forEach(button=>{
        const key=button.dataset.set;
        button.setAttribute("aria-pressed",button.value===(key==="layout"?layout():ui[key]));
      });
      const pitching=ui.mode==="pitching";
      const format=pitching?publicPitching:publicBatting;
      const keys=pitching?["era","whip","k"]:["avg","ops","rbi"];
      cards.innerHTML=filtered.map(row=>{
        const {player}=row, stats=pitching?row.pitching:row.batting;
        const jersey=number(player);
        return `<a class="rp-card" href="${esc(urlFor(season,player.id,ui.mode))}" data-roster-id="${esc(player.id)}">
          ${digits(player)}
          <span class="rp-name">${jersey?`<span class="rp-sr">#${esc(jersey)} </span>`:""}${esc(player.name)}
            <small>${esc(rosterData.attributes(player))}</small></span>
          <span class="rp-values">${keys.map(k=>`<span>${format.columns[k][0]}<b>${stats.gp?format.formatted(stats,k):"—"}</b></span>`).join("")}</span>
          <span class="rp-arrow" aria-hidden="true">›</span></a>`;
      }).join("") || `<p role="status">${rows.length?"No players match the current filters.":publicHistoryStatus==="loading"?"Loading roster…":publicHistoryStatus==="unavailable"?"Roster unavailable. Try again later.":"No roster records published for this season."}</p>`;
    }
    host.querySelector("input").oninput=e=>{ui.search=e.target.value;refresh();};
    host.onclick=e=>{
      const card=e.target.closest("a[data-roster-id]");
      if(card && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
        e.preventDefault();
        remember("roster",card.dataset.rosterId,card,{...ui});
        open(card.dataset.rosterId,season,ui.mode);
      }
      const b=e.target.closest("[data-set]");
      if(b){ui[b.dataset.set]=b.value;refresh();}
    };
    host.onchange=e=>{
      const key=e.target.dataset.rp;
      if(key==="season"){ui.scroll=0;navigate(urlFor(e.target.value));}
      else if(key){ui[key]=e.target.value;refresh();}
    };
    current.refresh=refresh;
    restorePosition("roster",host);
    refresh();
  }
  // Public aliases are season-specific. Only the cleared profile may bridge them.
  let switching=0;
  async function changeProfileSeason(host,id,season,mode,scope){
    const token=++switching, prior=current, selector=host.querySelector('[data-rp="season"]');
    if(!selector||!prior?.id||prior.id!==id)return;
    selector.value=prior.season;
    selector.disabled=true;
    selector.setAttribute("aria-busy","true");
    const valid=()=>token===switching&&current===prior&&host.isConnected&&currentView==="roster"&&!isAdminMode()&&!document.hidden;
    try{
      if(!navigator.onLine||window.LionsCareerAccess?.profiles!==true||location.origin!=="https://www.oakmontlions.com")throw Error();
      const toBook=prior.season==="2027"&&season==="2026";
      const book=window.launchRoster.filter(x=>x.active===true);
      if(!toBook){
        if(prior.season!=="2026"||season!=="2027"||!await seasonalReaders.load("2027")||!valid())throw Error();
      }
      const recent=seasonalReaders.players("2027").filter(x=>x.active===true);
      const previous=book.find(x=>x.id===id);
      // Name only narrows the lookup. The public 2026 ID must also match.
      const candidates=recent.filter(x=>toBook?x.id===id:x.name===previous?.name);
      if(candidates.length!==1)throw Error();
      const member=candidates[0];
      const response=await fetch(lionsCareerRpc.url,{
        method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000),
        headers:{apikey:lionsCareerRpc.key,"Content-Type":"application/json"},
        body:JSON.stringify({y:2027,player_key:member.id})
      });
      if(!response.ok)throw Error();
      const view=await response.json(),link=view?.history26;
      if(!valid()||!navigator.onLine||window.LionsCareerAccess?.profiles!==true||
        !link||view.player!==member.id||view.year!==2027||view.held!==false||view.withdrawn!==false||
        view.availability!=="ready"||!["active","current","published","publicApproved","listed","verified"].every(k=>view[k]===true))throw Error();
      const matches=book.filter(x=>x.id===link.id);
      if(matches.length!==1||matches[0].name!==member.name||String(matches[0].number)!==String(link.number)||
        (!toBook&&link.id!==id))throw Error();
      navigate(urlFor(season,toBook?link.id:member.id,mode,scope),true,history.state?.profileFrom);
    }catch{
      if(valid())navigate(urlFor(season),true);
    }finally{
      selector.disabled=false;
      selector.removeAttribute("aria-busy");
    }
  }

  async function mount(force=false){
    seasonalReaders.clear();
    const active=!isAdminMode();
    root.hidden=!active;
    root.parentElement.classList.toggle("rp-public",active);
    if(!active)root.replaceChildren();
    if(!active || currentView!=="roster")return;
    const params=new URLSearchParams(location.search);
    const season=params.get("season") || (seasonalReaders.managed(2027)&&!params.get("player")?"2027":window.launchRoster?"2026":String(publicSeasonYear()));
    const id=params.get("player");
    const scope=normalizeStatsGameTypeFilter(params.get("scope"));
    const mode=params.get("mode")==="pitching"?"pitching":"hitting";
    current={season,id,scope,mode};
    root.innerHTML='<div class="v8-wrap"></div>';
    const host=root.firstElementChild;
    if(!Array.isArray(window.launchRoster)||!window.launchRoster.length){
      if(publicHistoryStatus!=='loading')host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>'
      return
    }
    const managed=season==='2027'&&seasonalReaders.managed(season)
    if(managed){
      // Use a short-lived directory only for navigation. Profiles still require a fresh read.
      const instant=!id&&force!==true&&seasonalReaders.reuse(season)
      if(instant){
        const active=current, prior=JSON.stringify(seasonalReaders.players(season))
        directory(host,season)
        const ok=await seasonalReaders.load(season,true)
        if(active!==current||!host.isConnected||currentView!=='roster'||isAdminMode())return
        const players=seasonalReaders.players(season)
        if(!ok||!players.length){host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>';return}
        if(JSON.stringify(players)!==prior)directory(host,season)
        return
      }
      const startup=document.documentElement.hasAttribute('data-season-pending')||document.documentElement.hasAttribute('data-release-hold')
      let hint
      if(startup||id)host.setAttribute('data-roster-pending','')
      else{
        host.innerHTML='<header class="rp-hero rp-roster"><div><small>Oakmont Lions Baseball</small><h1 tabindex="-1">Roster</h1></div><div class="rp-year">2027<small>Season roster</small></div></header>'
        hint=setTimeout(()=>{if(host.isConnected)host.insertAdjacentHTML('beforeend','<p class="rp-coverage" role="status">Loading players and coaches...</p>')},300)
      }
      let ok=false
      try{ok=await seasonalReaders.load(season)}
      finally{clearTimeout(hint);host.removeAttribute('data-roster-pending')}
      if(!host.isConnected||currentView!=='roster'||isAdminMode())return
      if(!ok){host.innerHTML='<p role="status">Roster unavailable. Try again later.</p>';return}
      if(!seasonalReaders.players(season).length){
        host.innerHTML='<p role="status">2027 roster unavailable.</p><button>View 2026 roster</button>'
        host.querySelector('button').onclick=()=>navigate(urlFor('2026'))
        return
      }
    }
    if(!managed&&season!=='2026'){
      host.innerHTML='<p role="status">No published roster for this season.</p><button data-prior>View 2026 roster</button>'
      host.querySelector('[data-prior]').onclick=()=>navigate(urlFor('2026'))
      return
    }
    const player=id && (managed?seasonalReaders.players(season):window.launchRoster).find(p=>p.id===id&&p.active===true);
    if((id && !player) || (!managed&&!availableStatsSeasons().includes(season))){
      host.innerHTML='<button>← Back to Roster</button><p role="status">'+(publicHistoryStatus==="loading"?"Loading player records…":"No matching player or season is available.")+'</p>';
      host.querySelector("button").onclick=()=>navigate(urlFor(String(publicSeasonYear())));
    } else if(player){
      const openProfile=(next,year,tab,filter)=>next===id&&year!==season?
        changeProfileSeason(host,next,year,tab,filter):open(next,year,tab,filter);
      current.refresh=playerProfile.mount(host,player,season,mode,scope,{select,option,yearSelect,digits,group,back,open:openProfile});
    } else directory(host,season);
    if(id){
      const control=host.querySelector("[data-back],button");
      if(control&&origin()?.view==="stats")control.textContent="← Back to Stats";
      if(!player&&control&&origin())control.onclick=back;
    }
  }
  function restore(){
    ui={...defaults(),...(queueReturn("roster")?.filters||history.state?.directory)};
  }
  phone.addEventListener("change",()=>{if(currentView==="roster"&&!isAdminMode())current?.refresh?.();});
  const recheck=()=>{if(currentView==="roster"&&seasonalReaders.managed(current?.season))mount(true)};
  window.addEventListener('oakmont-roster-commit',recheck);
  window.addEventListener('focus',recheck);
  window.addEventListener('pageshow',recheck);
  window.addEventListener('offline',recheck);
  window.addEventListener('online',recheck);
  document.addEventListener('visibilitychange',recheck);
  window.addEventListener('pagehide',()=>{if(current?.season==='2027'){seasonalReaders.clear();root.replaceChildren()}})
  let checking=false
  setInterval(async()=>{
    if(checking||document.hidden||currentView!=='roster'||current?.season!=='2027'||!seasonalReaders.managed('2027'))return
    const active=current,prior=JSON.stringify(seasonalReaders.players('2027'))
    checking=true
    try{const ok=await seasonalReaders.load('2027',true);if(active===current&&(!ok||JSON.stringify(seasonalReaders.players('2027'))!==prior))recheck()}finally{checking=false}
  },30000)
  return {mount,open,restore,back,queueReturn,restorePosition,rememberStats:(id,button,filters)=>remember("stats",id,button,filters),leave(){seasonalReaders.clear();current=null;root.replaceChildren();}};
})();

;
// ---- public-standings.js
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

;
// ---- public-bracket.js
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

;
// ---- public-archive.js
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

;
// ---- public-box-score.js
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

;
// ---- season-reader.js
// No story data in the static reader. Require the signed-out projection and the approved body.
const SeasonFeature=(()=>{
 const id='oakmont-2027-season',pin='19120e3aecf9f0436afd06ee4ab74824a6ae6f83386b2eea249b78c8af9c03c7'
 async function upgrade(root,row,valid){
  const target=root.querySelector('[data-season-review]')
  if(!target||!row?.feature||row.id!==id||row.status!=='published'||!valid())return
  const raw=sanitizeNewsBodyHtml(row.bodyHtml)
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('')
  if(hash!==pin||!valid()||!target.isConnected||!root.contains(target))return
  const src=document.createElement('template');src.innerHTML=raw
  const tokens=[[0, -1], [1, -1], [2, -1], [3, -1], [4, -1], [5, -1], [6, -1], [7, -1], [8, 0], [8, 1], [8, 2], [9, 0], [9, 1], [9, 2], [10, -1], [11, -1], [12, -1], [13, -1], [14, -1], [16, 0], [23, 0], [15, 0], [15, 1], [15, 2], [31, 0], [31, 1], [31, 2], [32, -1], [33, 0], [33, 1], [34, 0], [34, 1], [34, 2], [34, 3], [34, 4], [34, 5], [35, 0], [35, 1], [35, 2], [35, 3], [35, 4], [35, 5], [36, 0], [36, 1], [37, -1], [38, -1], [39, -1], [40, -1], [41, 0], [41, 1], [41, 2], [42, -1], [43, -1], [44, 0], [44, 1], [45, 0], [45, 1], [45, 2], [46, 0], [46, 1], [46, 2], [47, 0], [47, 1], [47, 2], [48, 0], [48, 1], [48, 2], [49, -1], [50, 0], [50, 1], [50, 2], [51, -1], [52, -1], [53, -1], [54, 0], [54, 1], [54, 2], [55, -1], [56, 0], [56, 1], [57, 0], [57, 1], [57, 2], [57, 3], [57, 4], [57, 5], [58, -1], [59, 0], [59, 1], [59, 2], [60, -1], [61, -1], [62, -1], [63, -1], [64, -1], [65, -1], [66, -1], [67, 0], [67, 1], [17, 0], [17, 1], [17, 2], [18, 0], [18, 1], [18, 2], [19, 0], [19, 1], [19, 2], [20, 0], [20, 1], [20, 2], [21, 0], [21, 1], [21, 2], [22, 0], [22, 1], [22, 2], [24, 0], [24, 1], [24, 2], [25, 0], [25, 1], [25, 2], [26, 0], [26, 1], [26, 2], [27, 0], [27, 1], [27, 2], [28, 0], [28, 1], [28, 2], [29, 0], [29, 1], [29, 2]].map(([i,j])=>{const p=src.content.children[i];return (j<0?p:p.children[j]).textContent})
  const feature=document.createElement('div');feature.id='oakAhead'
  feature.innerHTML="<article>\n<img class=\"cover26\" src=\"features/ASSET_5.webp\" alt=\"Oakmont Lions team photo from the 2026 season\">\n<div class=\"credit\">@@0@@</div>\n<div class=\"paper\">\n<small>@@1@@</small>\n<h1>@@2@@</h1>\n<p class=\"intro\">@@3@@</p>\n<p>@@4@@</p>\n<p>@@5@@</p>\n<p>@@6@@</p>\n<div class=\"feature\"><small>@@7@@</small>\n<div class=\"pair26\"><div><small>@@8@@</small><strong>@@9@@</strong><span>@@10@@</span></div><div><small>@@11@@</small><strong>@@12@@</strong><span>@@13@@</span></div></div></div>\n<p>@@14@@</p>\n<h2>@@15@@</h2>\n<p>@@16@@</p>\n<p>@@17@@</p>\n<div class=\"feature\"><small>@@18@@</small>\n<div class=\"tabs26\"><button class=\"cursor-interaction\" aria-pressed=\"true\">@@19@@</button><button class=\"cursor-interaction\" aria-pressed=\"false\">@@20@@</button></div>\n<div class=\"record26\"><small>@@21@@</small><b>@@22@@</b><b>@@23@@</b></div>\n<div id=\"seasonRows\" aria-live=\"polite\"></div></div>\n<p>@@24@@<strong>@@25@@</strong>@@26@@</p>\n<p>@@27@@</p>\n<div class=\"feature\"><small>@@28@@</small><h3>@@29@@</h3>\n<div class=\"line26\"><div><b>@@30@@</b><span>@@31@@</span></div><div><b>@@32@@</b><span>@@33@@</span></div><div><b>@@34@@</b><span>@@35@@</span></div></div>\n<hr style=\"border:0;border-top:1px solid #354a64;margin:18px 0\">\n<div class=\"line26\"><div><b>@@36@@</b><span>@@37@@</span></div><div><b>@@38@@</b><span>@@39@@</span></div><div><b>@@40@@</b><span>@@41@@</span></div></div></div>\n<p><strong>@@42@@</strong>@@43@@</p>\n<p>@@44@@</p>\n<div class=\"pull26\">@@45@@</div>\n<h2>@@46@@</h2>\n<p>@@47@@</p>\n<p>@@48@@<strong>@@49@@</strong>@@50@@</p>\n<p>@@51@@</p>\n<p>@@52@@</p>\n<div class=\"feature\"><small>@@53@@</small><h3>@@54@@</h3>\n<div class=\"record26\"><small>@@55@@</small><b>@@56@@</b><b>@@57@@</b></div>\n<div class=\"record26\">@@58@@<b>@@59@@</b><b>@@60@@</b></div>\n<div class=\"record26\">@@61@@<b>@@62@@</b><b>@@63@@</b></div>\n<div class=\"record26\">@@64@@<b>@@65@@</b><b>@@66@@</b></div></div>\n<h2>@@67@@</h2>\n<p>@@68@@<strong>@@69@@</strong>@@70@@</p>\n<p>@@71@@</p>\n<p>@@72@@</p>\n<h2>@@73@@</h2>\n<p>@@74@@<strong>@@75@@</strong>@@76@@</p>\n<p>@@77@@</p>\n<div class=\"feature\"><small>@@78@@</small><h3>@@79@@</h3>\n<div class=\"line26\"><div><b>@@80@@</b><span>@@81@@</span></div><div><b>@@82@@</b><span>@@83@@</span></div><div><b>@@84@@</b><span>@@85@@</span></div></div></div>\n<p>@@86@@</p>\n<p>@@87@@<strong>@@88@@</strong>@@89@@</p>\n\n<p>@@90@@</p>\n<h2>@@91@@</h2>\n<p>@@92@@</p>\n<p>@@93@@</p>\n<p>@@94@@</p>\n<p><strong>@@95@@</strong></p>\n<p class=\"sources26\">@@96@@</p>\n</div>\n<footer><img src=\"assets/branding/2027/ol-clubhouse-40062031.svg\" alt=\"Interlocking OL\">@@97@@<span>@@98@@</span></footer>\n</article>"
  const walk=document.createTreeWalker(feature,NodeFilter.SHOW_TEXT)
  while(walk.nextNode())walk.currentNode.data=walk.currentNode.data.replace(/@@(\d+)@@/g,(_,i)=>tokens[Number(i)])
  feature.querySelector('h1').textContent=row.title
  const rows=feature.querySelector('#seasonRows'),buttons=[...feature.querySelectorAll('.tabs26 button')]
  const note=document.createElement('p')
  note.className='sources26'
  note.textContent='Source: NABA regular-season team tables. Pitching covers 23 games in 2025 and 24 in 2026. Batting covers 24 in each year. Recorded player lines are incomplete. Overall records include playoffs.'
  rows.after(note)
  const values=tokens.slice(-36)
  const draw=i=>{
    if(!valid()){feature.remove();return}
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    rows.replaceChildren()
    for(let k=i*18;k<i*18+18;k+=3){
      const line=document.createElement('div');line.className='record26';line.append(values[k])
      for(const text of values.slice(k+1,k+3)){const n=document.createElement('b');n.textContent=text;line.append(n)}
      rows.append(line)
    }
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>draw(i)))
  draw(0)
  const focus=target.contains(document.activeElement)
  target.replaceWith(feature)
  const h=feature.querySelector('h1');h.tabIndex=-1
  if(focus)h.focus({preventScroll:true})
 }
 return {id,upgrade}
})()


;
// ---- numbers.js
function oakNumbers(host){
 const games=statsGamesForSeason('2026','all')
 if(!host||games.length!==28||!games.every(g=>g.scorebook26&&g.status==='final'))return
 const marks=games.flatMap(g=>sprayEventsForGame(g).map(({event:e})=>({result:e.result,...e.spray})))
 const final=games.filter(g=>['2026-07-19','2026-07-25'].includes(g.date))
 if(final.length!==3||marks.length!==384)return
 const rows=rosterStatPlayerRows().map(player=>({player,hit:statsForPlayerInGames(player.id,final),gp:gamesPlayedForPlayerInGames(player.id,final),spotlightGameCount:3}))
 const star=playerSpotlightSelection(rows).row,hot=hotBatRows(rows)
 if(!star||hot.length!==3)return
 const line=star.hit,rate=(n,ok)=>formatNullableRate(n,ok),name=r=>escapeHtml(r.player.name)
 const cells=pairs=>'<dl>'+pairs.map(([n,v])=>'<div><dt>'+n+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
 const h=teamStats('2026','all'),p=teamPitchingStats('2026','all')
 const records=host.querySelector('.wc-record')
 records.insertAdjacentHTML('beforeend',cells([['Hits',h.h],['At bats',h.ab],['Strikeouts pitched',p.k],['Innings pitched',Math.floor(p.outs/3)+'.'+p.outs%3]])+'<div class="coverage">Team scores include all 28 finals. Listed players have batting records in 28 games and pitching records in 27. The July 25 road game at Pittsburgh D2 has no listed pitching line.</div>')
 const counts=[0,0,0,0],colors=['#6eeac1','#ff8580','#ffdc76','#bbadff']
 const dots=marks.map(({x,y,result})=>{
 const kind=result==='SAC'?2:eventRules[result]?.hit?0:eventRules[result]?.out?1:3
 counts[kind]++
 return '<g transform="translate('+x+' '+y+')" stroke="'+colors[kind]+'" stroke-width=".34" fill="'+colors[kind]+'">'+['<circle r=".52"/>','<path d="M-.45 -.45L.45 .45M-.45 .45L.45 -.45"/>','<path d="M0 -.7L.65 .5H-.65Z"/>','<path d="M0 -.8L.65 0L0 .8L-.65 0Z"/>'][kind]+'</g>'
 }).join('')
 const field=document.createElement('div')
 sprayField.paint(field,marks,'heat',true)
 const heat=field.querySelector('canvas')
 heat.className='heat26'
 heat.setAttribute('aria-hidden','true')
 const coverage=games.filter(g=>sprayEventsForGame(g).length).length
 records.insertAdjacentHTML('afterend','<p>Over the last three games, the Lions faced the Eagles, the Ducks and Pittsburgh D2. Hot Bats weighs production at the plate and on the bases, so batting average alone doesn’t decide the order.</p>'+
 '<section class="wc-record spotlight"><small>Player Spotlight · July 19–25, 2026</small><h3>#'+escapeHtml(String(star.player.number))+' '+name(star)+'</h3>'+cells([['H–AB',line.h+'–'+line.ab],['OBP',rate(line.obp,line.pa>0)],['RBI',line.rbi],['SB',line.sb]])+
 '<h3>Hot Bats</h3><table><thead><tr><th>Player</th><th>AVG</th><th>OPS</th><th>RBI</th></tr></thead><tbody>'+hot.map(r=>'<tr><td>'+name(r)+'</td><td>'+rate(r.hit.avg,r.hit.ab>0)+'</td><td>'+rate(r.hit.ops,r.hit.pa>0)+'</td><td>'+r.hit.rbi+'</td></tr>').join('')+'</tbody></table></section>'+
 '<p>Where did the Lions put the ball in play? Look for the busiest spots on the heatmap, then switch to the spray chart to see which balls got through for hits.</p>'+
 '<section class="wc-record contact"><small>2026 · '+marks.length+' tracked balls in '+coverage+' of 28 games</small><h3>Where the ball went</h3><div class="modes"><button type="button" aria-pressed="true">Heatmap</button><button type="button" aria-pressed="false">Spray chart</button></div>'+
 '<div class="field26"><img src="assets/branding/oakmont-field-v6-legacy-compatible.svg" alt="Baseball field"><svg hidden aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+dots+'</svg></div>'+
 '<div aria-live="polite"><div class="legend26"><strong>Contact density · '+marks.length+' tracked</strong><span class="sf-low">Low</span><span class="sf-mid">Moderate</span><span class="sf-high">High</span></div><div class="legend26" hidden>'+counts.map((n,i)=>'<span style="color:'+colors[i]+'">'+['●','×','▲','◆'][i]+' '+n+' '+['hits','outs','sacrifices','other'][i]+'</span>').join('')+'</div></section><p>On the Stats page, you can narrow the view to one hitter or a single game.</p>')
 host.querySelector(".field26 svg").before(heat)
 oakToggle(host)
}
function oakToggle(host){
 const buttons=host.querySelectorAll('.modes button')
 buttons.forEach((b,i)=>b.onclick=()=>{
  buttons.forEach((v,k)=>v.setAttribute('aria-pressed',String(i===k)))
  for(const sel of ['.field26 .heat26,.field26 svg','.legend26'])host.querySelectorAll(sel).forEach((v,k)=>v.toggleAttribute('hidden',i!==k))
 })
}

;
// ---- public-news.js
// The public reader consumes the same normalized, ordered collection as Home.
const publicNews = (() => {
  const root = document.getElementById("publicNews");
  const esc = value => escapeHtml(String(value ?? ""));
  const title = story => esc(story.title || "Read story");
  const selected = () => new URLSearchParams(location.search).get("article");
  const mark = "assets/branding/2027/lions-head.svg";

  function href(id) {
    const url = new URL(location.href);
    if (id) url.searchParams.set("article",id);
    else url.searchParams.delete("article");
    return url.pathname + url.search + url.hash;
  }

  function artwork(story, small = false) {
    const original = safeNewsImageReference(story.imageUrl);
    const thumb = safeNewsImageReference(story.thumbnailUrl);
    const legacy = validNewsImageDataUrl(story.imageDataUrl);
    const src = small && thumb.includes('/recap-art/') ? thumb : original || legacy || thumb;
    const backup = thumb && thumb !== src ? thumb : "";
    return `<div class="tn-art${src ? "" : " tn-fallback"}">
      <img src="${esc(src || mark)}" alt="${src && !small ? esc(story.title) : ""}"
        data-backup="${esc(backup)}" decoding="async" ${small ? 'loading="lazy"' : ""}>
    </div>`;
  }

  function date(story) {
    if (!story.date) return "";
    return `<time datetime="${esc(story.date)}">${story.gameId ? "Game date · " : ""}${esc(formatGameDateWithYear(story.date))}</time>`;
  }

  function excerpt(story) {
    if (story.summary) return esc(story.summary);
    const template = document.createElement("template");
    template.innerHTML = sanitizeNewsBodyHtml(story.bodyHtml);
    template.content.querySelectorAll("br,p,li,div").forEach(el=>el.after(" "));
    const text = template.content.textContent.replace(/\s+/g," ").trim();
    return esc(text.length > 170 ? text.slice(0,170).replace(/\s+\S*$/,"") + "…" : text);
  }

  function card(story, kind) {
    const feature = kind === "feature";
    const summary = kind === "related" ? "" : excerpt(story);
    const tag = feature ? "h2" : "h3";
    return `<a class="tn-card tn-${kind}" data-story="${esc(story.id)}" href="${esc(href(story.id))}" aria-label="Read story: ${title(story)}">
      ${artwork(story,!feature)}
      <div class="tn-copy">${date(story)}<${tag}>${title(story)}</${tag}>
        ${summary ? `<p>${summary}</p>` : ""}
        ${kind === "related" ? "" : `<span class="tn-action${feature ? " v8-button" : ""}">Read story →</span>`}
      </div></a>`;
  }

  function landing([first,...rest]) {
    const empty = publicHistoryStatus === "loading" ? "Loading stories…" :
      publicHistoryStatus === "unavailable" ? "News unavailable. Please try again later." : "No stories published yet.";
    return `<header><h1>Team News</h1><p>Stories, game recaps and updates from the Oakmont Lions.</p></header>
      ${first ? card(first,"feature") : `<p role="status">${empty}</p>`}
      ${rest.length ? `<section><div class="tn-heading"><h2>Latest stories</h2><span>${rest.length} more</span></div>
        <div class="tn-grid">${rest.map(a=>card(a,"story")).join("")}</div></section>` : ""}`;
  }

  function welcome(story, body) {
    // Only the current, published projection can supply text. No draft or local content fallback.
    const row = window.LionsLaunch?.news.find(a=>a.id==='oakmont-2027-identity');
    if(!row || !row.feature || row.summary!==story.summary || row.status!=='published' || row.id!==story.id ||
       row.title!==story.title || sanitizeNewsBodyHtml(row.bodyHtml)!==body) return '';
    const copy=document.createElement('div');
    copy.innerHTML=body;
    const breaks=['A New Look. A Familiar Pride.','A New Home for Lions Baseball',
      'A Better Way to Follow the Lions','Meet Your Lions','For the Love of the Numbers',
      'Inside the Lions Press Box',"And We're Just Getting Started",'On to 2027'];
    const headings=[...copy.children].filter(e=>e.matches('p') && e.children.length===1 &&
      e.firstElementChild.matches('strong') && e.firstElementChild.textContent===e.textContent);
    if(!copy.firstElementChild?.matches('p') || headings.length!==breaks.length ||
       headings.some((p,n)=>p.textContent!==breaks[n])) return '';
    copy.firstElementChild.classList.add('intro');
    const titles=headings.map((p,n)=>{
      const h=document.createElement(n>=2 && n<=5?'h3':'h2');
      h.textContent=p.textContent;p.replaceWith(h);return h
    });
    const ol='assets/branding/2027/ol-clubhouse-40062031.svg';
    titles[0].insertAdjacentHTML('afterend','<figure class="marks"><img src="'+mark+'" alt="Oakmont Lion"><img src="'+ol+'" alt="Interlocking OL"></figure>');
    titles[1].insertAdjacentHTML('afterend','<div class="screens" hidden><img alt="Desktop homepage preview"><img alt="Mobile homepage preview"></div>');
    titles[5].insertAdjacentHTML('beforebegin','<section class="wc-record"><small>2026 · Regular season + playoffs</small><h3>Team performance</h3><dl><div><dt>Games</dt><dd>28</dd></div><div><dt>Record</dt><dd>17–11</dd></div><div><dt>Runs scored</dt><dd>151</dd></div><div><dt>Runs allowed</dt><dd>129</dd></div></dl></section>');
    return '<div id="oakWelcome"><article><figure><img src="'+mark+'" alt="Oakmont Lions"></figure>'+
      '<div class="paper"><small>Club News · The Oakmont Lions</small><h1>'+title(story)+'</h1>'+copy.innerHTML+
      '</div><footer><img src="'+ol+'" alt="">'+title(story)+'<span>— The Oakmont Lions</span></footer></article></div>';
  }

  function previews(){
    const pane=root.querySelector('#oakWelcome .screens');
    if(!pane)return;
    const row=window.LionsLaunch.news.find(a=>a.id==='oakmont-2027-identity');
    if(!row)return;
    const files=[...pane.children];
    // Both rendition routes require server-side clearance at this exact published revision.
    const base=new URL('lions-public/welcome-preview/'+row.id+'/'+row.revision+'/',lionsBase);
    files.forEach((img,i)=>{img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.src=new URL(i?'phone.jpg':'desktop.jpg',base).href});
    Promise.all(files.map(img=>img.decode())).then(()=>{
      if(pane.isConnected && window.LionsLaunch.news.includes(row))pane.hidden=false
    }).catch(()=>pane.remove());
  }


  function reader(id, articles) {
    const story = articles.find(a=>a.id===id);
    const back = `<div class="tn-bar"><a data-all href="${esc(href())}">← All stories</a>Team news</div>`;
    if (!story) return back + `<h1 role="status">${publicHistoryStatus==="loading" ? "Loading story…" : "Story unavailable"}</h1>`;
    const others = articles.filter(a=>a!==story).slice(0,3);
    const body = sanitizeNewsBodyHtml(story.bodyHtml);
    if(story.id===SeasonFeature.id && window.LionsLaunch?.news.some(a=>a.feature && a.summary===story.summary && a.id===story.id && a.status==='published' && a.title===story.title && sanitizeNewsBodyHtml(a.bodyHtml)===body)){
      return back+'<div data-season-review><article class="tn-paper"><h1>'+title(story)+'</h1><div class="tn-body">'+body+'</div></article></div>'
    }
    const feature=welcome(story,body);
    if(feature)return back+feature;
    return back + `<div class="tn-layout"><article>${artwork(story)}
      <div class="tn-paper"><h1>${title(story)}</h1>${date(story)}
        <div class="tn-body">${body || esc(story.summary)}</div>
      </div></article>
      ${others.length ? `<aside><h2>More stories</h2>${others.map(a=>card(a,"related")).join("")}</aside>` : ""}
    </div>`;
  }

  function visibility(on) {
    root.hidden = !on;
    root.parentElement.classList.toggle("tn-public",on);
    if (!on) root.replaceChildren();
  }

  function render(articles) {
    if (currentView !== "news") return;
    const id = selected();
    root.innerHTML = `<div class="v8-wrap${id ? " tn-reader" : ""}">${id ? reader(id,articles) : landing(articles)}</div>`;
    const target=root.querySelector('#oakWelcome');if(target)oakNumbers(target);
    previews();
    const row=window.LionsLaunch?.news.find(a=>a.id===SeasonFeature.id);
    if(row)SeasonFeature.upgrade(root,row,()=>window.LionsLaunch.news.includes(row)).catch(()=>{});
    root.querySelector("h1").tabIndex = -1;
  }

  function restore() {
    renderTeamNews();
    const {newsFocus,newsScroll} = history.state || {};
    const link = [...root.querySelectorAll("[data-story]")].find(a=>a.dataset.story===newsFocus);
    (link || root.querySelector("h1")).focus({preventScroll:true});
    window.scrollTo({top:newsScroll || 0,behavior:"instant"});
  }

  function open(id, fromHome = false) {
    if (!id) return;
    if (!fromHome) history.replaceState({...history.state,newsFocus:id,newsScroll:scrollY},"");
    // Only walk back to a landing entry created in this tab. Direct and Home entries have none.
    const depth = history.state?.newsDepth || 0;
    const newsDepth = fromHome ? 0 : !selected() ? 1 : depth ? depth + 1 : 0;
    history[fromHome ? "replaceState" : "pushState"]({view:"news",newsDepth},"",href(id));
    restore();
  }

  function all() {
    if (history.state?.newsDepth) return history.go(-history.state.newsDepth);
    if (selected()) history.pushState({view:"news"},"",href());
    restore();
  }

  root.addEventListener("click",event=>{
    const link = event.target.closest("a[data-story],a[data-all]");
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.hasAttribute("data-all")) all();
    else open(link.dataset.story);
  });
  root.addEventListener("error",event=>{
    const img = event.target;
    if(img.closest?.("#oakWelcome,#oakAhead")){img.hidden=true;return}
    if (!img.matches("img") || img.parentElement.classList.contains("tn-fallback")) return;
    if (img.dataset.backup) {
      img.src = img.dataset.backup;
      delete img.dataset.backup;
    } else {
      img.parentElement.classList.add("tn-fallback");
      img.alt = "";
      img.src = mark;
    }
  },true);
  return {visibility,render,restore,open,all,reader};
})();

;
// ---- public-media.js
// Public Lions TV. Keep the game-specific modal and staff library independent.
const publicMedia = (() => {
  const root = document.getElementById("publicMedia");
  const esc = value => escapeHtml(String(value ?? ""));
  const fallback = "assets/branding/2027/lions-head.svg";
  let season = "", library = [], active = null, trigger = null;

  root.innerHTML = `<div class="v8-wrap">
    <div class="mt-head"><h1>Media</h1>
      <select aria-label="Media type" data-media-type><option value="all">All media</option><option value="albums">Albums</option></select>
      <select aria-label="Media season" hidden></select>
      <details><summary>Filters</summary><div class="mt-tools">
        <input type="search" aria-label="Search highlights" placeholder="Search highlights">
        <select aria-label="Highlight category"></select>
        <button type="button" data-clear>Clear filters</button>
      </div></details>
    </div>
    <div class="mt-library"></div></div>
    <dialog aria-labelledby="mt-title">
      <div class="mt-bar"><h2 id="mt-title"></h2><button type="button" aria-label="Close video" autofocus>×</button></div>
      <div class="mt-player"></div>
      <div class="mt-info"></div>
    </dialog>`;
  const [type,years,category] = root.querySelectorAll("select");
  const filters = root.querySelector("details");
  const search = root.querySelector("input");
  const results = root.querySelector(".mt-library");
  const dialog = root.querySelector("dialog");
  const player = dialog.querySelector(".mt-player");
  const info = dialog.querySelector(".mt-info");
  const year = clip => /^(\d{4})-\d{2}-\d{2}$/.exec(highlightGame(clip)?.date || "")?.[1] || "";
  const name = clip => clip.title || "Game highlight";
  const videoId = clip => /^[\w-]+$/.test(clip.youtubeVideoId) ? clip.youtubeVideoId : "";
  function source(clip) {
    try {
      const url = new URL(clip.youtubeUrl);
      if (/^https?:$/.test(url.protocol) && /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(url.hostname)) return url.href;
    } catch { /* Some records have only an ID. */ }
    return videoId(clip) ? "https://www.youtube.com/watch?v=" + encodeURIComponent(videoId(clip)) : "";
  }

  function card(clip, feature = false) {
    const id = videoId(clip);
    const thumbnail = id ? youtubeThumbnailUrl(id) : fallback;
    const playable = !!source(clip);
    const tag = feature ? "h2" : "h3";
    const date = highlightGame(clip)?.date;
    const action = playable ? "Watch highlights" : "View details";
    return `<button type="button" data-clip="${esc(clip.id)}" class="${feature ? "mt-feature" : "mt-card"}"
        aria-label="${action}: ${esc(name(clip))}" aria-haspopup="dialog">
      <span class="mt-cover${thumbnail !== fallback ? "" : " mt-fallback"}">
        <img alt="" src="${esc(thumbnail)}" ${feature ? "" : 'loading="lazy"'} decoding="async">
        ${playable ? '<span class="mt-play" aria-hidden="true">▶</span>' : ""}
      </span>
      <span class="mt-copy">
        ${feature ? '<span class="mt-kicker">Lions TV</span>' : ""}
        <${tag}>${esc(name(clip))}</${tag}>
        ${feature && clip.description ? `<span class="mt-desc">${esc(clip.description)}</span>` : ""}
        ${date ? `<time>${esc(highlightDateLabel(clip))}</time>` : ""}
        ${!playable ? '<span>Video unavailable</span>' : ""}
        ${feature ? `<span class="mt-action">${playable ? "▶ " : ""}${action}</span>` : ""}
      </span>
    </button>`;
  }

  function showResults() {
    results.hidden = type.value === "albums";
    filters.hidden = results.hidden || !library.length;
    if(window.photoShelf){
      if(!root.querySelector(".mt-gallery"))results.insertAdjacentHTML("afterend",'<div class="mt-gallery"></div>');
      
      if(!root.querySelector('.photo-feed'))results.insertAdjacentHTML("afterend",'<section class="photo-feed" aria-label="Published galleries"></section>');
      window.photoShelf.public(root.querySelector('.photo-feed'),season);
    }
    const clips = filteredPublicHighlights(library).filter(clip=>!season || year(clip)===season);
    // Never fall back to a featured clip outside the current filters.
    const feature = globalThis.ContentPublishing?.pick("media",season||publicSeasonYear(),clips) || selectedFeaturedHighlight(clips,[]);
    const rest = clips.filter(clip=>clip!==feature);
    const message = library.length ? "No videos match your filters." :
      publicHistoryStatus === "loading" ? "Loading videos…" :
      publicHistoryStatus === "unavailable" ? "Video library unavailable. Try again later." : "No videos available yet.";
    filters.querySelector("summary").textContent = highlightSearchQuery || highlightCategoryFilter!=="all" ? "Filters •" : "Filters";
    results.innerHTML = feature ? card(feature,true) + (rest.length ?
      `<section><h2>Lions TV</h2><div class="mt-grid">${rest.map(c=>card(c)).join("")}</div></section>` : "")
      : `<section><h2>Lions TV</h2><p role="status">${message}</p></section>`;
  }

  function render() {
    if (currentView !== "highlights") return;
    library = highlightSourceData();
    const available = [...new Set(library.map(year).filter(Boolean))].sort().reverse();
    if (!available.includes(season)) season = "";
    years.hidden = !available.length || (available.length===1 && library.every(year));
    years.innerHTML = '<option value="">All seasons</option>' + available.map(y=>`<option value="${y}">${y} Season</option>`).join("");
    years.value = season;
    filters.hidden = !library.length;
    category.innerHTML = HIGHLIGHT_FILTERS.map(f=>`<option value="${esc(f.value)}">${esc(f.value==="all"?"All categories":f.label)}</option>`).join("");
    category.value = highlightCategoryFilter;
    search.value = highlightSearchQuery;
    if (active && !library.some(c=>c.id===active.id && c.youtubeVideoId===active.youtubeVideoId)) {
      leave();
      history.replaceState({...history.state,mediaVideo:null},"");
    }
    showResults();
  }

  function reset() {
    type.value = "all";
    season = highlightSearchQuery = "";
    highlightCategoryFilter = "all";
    filters.open = false;
  }

  function mountPlayer() {
    const id = videoId(active);
    const url = source(active);
    const offline = !navigator.onLine;
    const message = !url ? "Video unavailable." : offline ? "You’re offline. Reconnect to watch." :
      id ? "If playback is blocked or unavailable, try YouTube." : "Open the original video on YouTube.";
    player.innerHTML = !offline && id ? renderHighlightEmbed(active) : "";
    const tags = highlightTagText(active);
    info.innerHTML = `<p role="status">${message}</p>
      ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">Watch on YouTube ↗</a>` : ""}
      ${active.description ? `<p>${esc(active.description)}</p>` : ""}
      ${tags ? `<p>${esc(tags)}</p>` : ""}`;
    player.querySelector("iframe")?.addEventListener("error",()=>{
      info.querySelector("[role=status]").textContent = "Unable to load the video.";
    });
  }

  function play(id, push = true) {
    const clip = library.find(c=>c.id===id);
    if (!clip) return;
    trigger = [...results.querySelectorAll("[data-clip]")].find(el=>el.dataset.clip===id);
    active = clip;
    if (push) history.pushState({...history.state,mediaVideo:id},"");
    dialog.querySelector("h2").textContent = name(clip);
    dialog.showModal();
    dialog.scrollTop = 0;
    mountPlayer();
  }

  function leave() {
    root.querySelector(".pg-view[open]")?.close();
    player.replaceChildren();
    info.replaceChildren();
    active = null;
    if (dialog.open) dialog.close();
  }

  function restore() {
    if (active && !history.state?.mediaVideo) {
      leave();
      if (!trigger?.isConnected) trigger = [...results.querySelectorAll("[data-clip]")].find(el=>el.dataset.clip===trigger?.dataset.clip);
      trigger?.focus({preventScroll:true});
      return;
    }
    renderHighlightsPage();
    if (history.state?.mediaVideo) play(history.state.mediaVideo,false);
  }

  function close() {
    if (history.state?.mediaVideo) history.back();
    else leave();
  }

  function visibility(on) {
    root.hidden = !on;
    root.parentElement.classList.toggle("mt-public",on);
    if (!on) leave();
    else els.publicHighlightFeatured?.replaceChildren();
  }

  type.addEventListener("change",showResults);
  years.addEventListener("change",()=>{season=years.value;showResults()});
  category.addEventListener("change",()=>{highlightCategoryFilter=category.value;showResults()});
  search.addEventListener("input",()=>{highlightSearchQuery=search.value;showResults()});
  root.querySelector("[data-clear]").addEventListener("click",()=>{reset();render();filters.querySelector("summary").focus()});
  results.addEventListener("click",event=>{
    const button = event.target.closest("[data-clip]");
    if (button) play(button.dataset.clip);
  });
  results.addEventListener("load",event=>{
    const img=event.target;
    if(img.matches(".mt-cover:not(.mt-fallback) img") && img.naturalWidth<=120)
      img.dispatchEvent(new Event("error"));
  },true);
  results.addEventListener("error",event=>{
    const img = event.target;
    if (img.matches("img") && !img.parentElement.classList.contains("mt-fallback")) {
      img.parentElement.classList.add("mt-fallback");
      img.src = fallback;
    }
  },true);
  dialog.querySelector("button").addEventListener("click",close);
  dialog.addEventListener("cancel",event=>{event.preventDefault();close()});
  document.addEventListener("securitypolicyviolation",event=>{
    if (!active || event.effectiveDirective !== "frame-src" || !/^https:\/\/www\.youtube\.com(?:\/|$)/.test(event.blockedURI)) return;
    player.firstElementChild?.classList.add("mt-blocked");
    info.querySelector("[role=status]").textContent = "Embedded playback is blocked here.";
  });
  function connectivityChanged() {
    if (active) mountPlayer();
    const feed = root.querySelector(".photo-feed");
    if (currentView==="highlights" && !isAdminMode() && feed) window.photoShelf.public(feed,season);
  }
  window.addEventListener("offline",connectivityChanged);
  window.addEventListener("online",connectivityChanged);
  return {visibility,render,restore,play,leave,reset};
})();


