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
    if(window.contentImages){
      if(!root.querySelector(".mt-gallery"))results.insertAdjacentHTML("afterend",'<div class="mt-gallery"></div>');
      window.contentImages.galleries();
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

