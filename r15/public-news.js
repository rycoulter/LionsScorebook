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
