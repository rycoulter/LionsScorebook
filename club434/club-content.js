// 021. Existing public-only QA tables. No draft store or offline queue.
function contentVideoId(input){
  const value=String(input||"").trim(),valid=/^[\w-]{11}$/;
  if(valid.test(value))return value;
  if(/^v=[\w-]{11}$/.test(value))return value.slice(2);
  if(/^(embed|shorts|live)\/[\w-]{11}$/.test(value))return value.split("/")[1];
  try{
    const url=new URL(/^https?:\/\//i.test(value)?value:"https://"+value);
    if(url.username||url.password||url.port||!/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(url.hostname))return "";
    const id=youtubeVideoIdFromUrl(url.href);
    return valid.test(id)?id:"";
  }catch{return ""}
}
function contentPatch(media,row,old){
  const data=media?supabaseStorage.buildHighlightRow(row):supabaseStorage.buildNewsArticleRow(row);
  // The legacy news upsert would clear image_data_url. Never submit artwork columns here.
  const fields=media?["title","description","game_id","youtube_url","youtube_video_id","inning","play_type","player_ids"]:
    ["title","summary","category","article_date","game_id","body_html"];
  const patch={};
  for(const k of fields){
    const value=k==="body_html"?row.bodyHtml:data[k];
    if(!old||JSON.stringify(value)!==JSON.stringify(old[k]))patch[k]=value;
  }
  if(media&&(!old||row.tagsChanged)){
    patch.metadata={...old?.metadata,updated_from:"scorebook-app",categories:data.categories,category:data.category};
  }
  if(!old)patch.id=row.id;
  return patch;
}
window.createClubContent=function({root,setDirty,discard,legacy,leave}){
  const lab=location.origin==="http://127.0.0.1:4747"&&window.contentSample;
  const cfg=window.ScorebookSupabase;
  if(cfg?.environment!=="prod"||(!lab&&(cfg.url!=="https://oxtikmowvunvicgvvdqa.supabase.co"||!(location.origin==="https://www.oakmontlions.com"&&location.pathname.startsWith("/")))))return;
  const e=v=>escapeHtml(String(v??"")),mark="assets/branding/2027/lions-head.svg";
  const host=()=>root.querySelector("#editorial"),q=s=>host()?.querySelector(s);
  const btn=(k,label,id="",cls="")=>`<button type="button" class="${cls}" data-cmd="${k}" data-key="${e(id)}">${label}</button>`;
  const option=(k,label,value)=>`<option value="${e(k)}" ${k===value?"selected":""}>${e(label)}</option>`;
  const select=(key,items,v)=>`<select name="${key}">${items.map(x=>option(x,x,v)).join("")}</select>`;
  const input=(key,label,v="",type="text")=>`<label>${label}<input name="${key}" type="${type}" value="${e(v)}"></label>`;
  const area=(key,label,v)=>`<label>${label}<textarea rows="3" name="${key}">${e(v)}</textarea></label>`;
  const game=id=>state.games.find(g=>g.id===id);
  let media,raw,rows,editing,year,query,category,busy=false,dirty=false,epoch=0,scroll,identity,subscription;
  const date=r=>media?game(r.gameId)?.date:r.date;
  const season=r=>date(r)?.slice(0,4)||"Undated";
  const tags=r=>(r.categories||[]).map(highlightCategoryLabel).join(", ");
  const meta=r=>`<span class="cmMeta">${e(media?tags(r)||"YouTube":r.category)} · ${media?"Game":"Article"} date · ${e(date(r)||"Undated")}</span>`;
  const journal=window.ContentPublishing,photos=window.contentImages;
  const kind=()=>media?"media":"news";
  let entries=[],visibility="";
  const entry=id=>entries.find(x=>x.id===id);
  function unpack(data){
    entries=data;
    return entries.map(x=>x.record);
  }
  const status=r=>journal?(entry(r.id).visibility+(entry(r.id).draft&&entry(r.id).visibility==="published"?" · draft edits":"")+(entry(r.id).pin?" · featured "+entry(r.id).pin:"")):media&&!gameIsFinalSafe(r.gameId)?"Check game":"Published";
  const gameIsFinalSafe=id=>!!game(id)&&gameIsFinal(game(id));
  const video=r=>contentVideoId(r.youtubeVideoId)||contentVideoId(r.youtubeUrl);
  function art(r){
    const src=r.coverId?window.photoShelf?.url(r.coverId):media?(video(r)?youtubeThumbnailUrl(video(r)):""):safeNewsImageReference(r.imageUrl)||validNewsImageDataUrl(r.imageDataUrl)||safeNewsImageReference(r.thumbnailUrl);
    return `<img loading="lazy" alt="" src="${e(src||mark)}">`;
  }
  const msg=text=>{if(q("[role=status]"))q("[role=status]").textContent=text};
  function close(){
    window.photoShelf.clear();
    q(".cmLibrary")?.close();
    entries=[];visibility="";epoch++;subscription?.unsubscribe();subscription=null;
    q("dialog")?.remove();editing=rows=raw=null;busy=dirty=false;identity="";
  }
  function expire(){if(host()){close();leave()}}
  async function authorize(){
    if(!navigator.onLine)throw Error("Offline. Reconnect before saving.");
    if(!isAdminMode())throw Error("Administrator access required.");
    if(lab)return;
    const user=(await supabaseStorage.getClient().auth.getUser()).data.user;
    if(!user?.email||user.email.toLowerCase()!==identity||supabaseAdminEmail.toLowerCase()!==identity||
       !(await supabaseStorage.isAdminEmail(user.email)).data)throw Error("Verify your Clubhouse administrator sign-in.");
  }
  function open(page,key){
    media=page==="highlights";window.videoMode=media&&!!window.openVideoTab;window.openVideoTab=false;year=query=category="";scroll=0;
    identity=String(supabaseAdminEmail||"").toLowerCase();
    const token=++epoch;
    queueMicrotask(()=>load(token,key));
    return '<div id="editorial"><p role="status">Loading content…</p></div>';
  }
  async function load(token,key){
    try{
      await authorize();
      if(token!==epoch)return;
      if(!journal)throw Error("Publishing service unavailable. Reopen Lions Press Box.");
      if(!lab)subscription=supabaseStorage.getClient().auth.onAuthStateChange((_,s)=>{
        if(token===epoch&&(!s||s.user.email?.toLowerCase()!==identity))expire();
      }).data.subscription;
      const result=journal?{data:await journal.rpc("read",{k:kind()})}:lab?{data:lab.read(media)}:await (media?supabaseStorage.fetchHighlights():supabaseStorage.fetchNewsArticles({includeLegacyImageData:true}));
      if(token!==epoch||!host())return;
      if(result.error||result.missingTable)throw Error("Shared content unavailable. Reopen after reconnecting.");
      raw=journal?unpack(result.data):result.data;
      if(!key && media && !window.videoMode || !media){
        try{await window.photoShelf.load()}catch{if(media && token===epoch){window.videoMode=true;alert("Photos unavailable. Reconnect and reopen Media to try again.")}}
        if(token!==epoch||!host())return;
      }
      if(key&&media)window.videoMode=true;
      project();
      list();
      if(entry(key)?.visibility!=="archived"&&key&&rows.some(r=>r.id===key))edit(key);
    }catch(err){if(token===epoch)msg(err.message)}
  }
  function project(){
    rows=raw.map(x=>media?(x.game_id?supabaseStorage.highlightFromRow(x):{...supabaseStorage.highlightFromRow({...x,game_id:"unlinked"}),gameId:""}):{...supabaseStorage.newsArticleFromRow(x),category:x.category||"",coverId:x.cover_id})
      .sort(media?sortHighlightsNewestFirst:sortNewsArticlesNewestFirst);
  }
  function head(title,actions){
    return `<div class="cmHead"><h1>${title}</h1>${actions}</div><p role="status"></p>${lab?"<p>Design preview · Sample data · External playback disabled</p>":""}`;
  }
  function list(note="",focus=""){
    editing=null;setDirty(dirty=false);if(media&&!window.videoMode)return window.renderMedia(host());
    if(!media&&journal){dashboard();msg(note)}else{
    const years=[...new Set(rows.map(season))].sort().reverse();
    if(!years.includes(year))year="";
    const selector=`<select aria-label="Season" name="season">${option("","All seasons",year)+years.map(y=>option(y,y,year)).join("")}</select>`;
    host().innerHTML=head(media?"Media Management":"News Management",selector+(media&&photos?btn("photos","Photos & galleries"):"")+btn("new",media?"+ Add media":"+ New article","","cmGold"))+
      `<div class="cmTools"><b>${media?"Videos":"All articles"} <span id="cmCount"></span></b>
      ${media?'<select aria-label="Category" name="filter">'+HIGHLIGHT_FILTERS.map(t=>option(t.value==="all"?"":t.value,t.value==="all"?"All categories":t.label,category)).join("")+'</select>':""}
      ${journal?'<select name="visibility" aria-label="Status">'+option("","All states",visibility)+["published","draft","archived"].map(x=>option(x,x,visibility)).join("")+'</select>':""}
      <input type="search" aria-label="Search content" name="search" placeholder="Search ${media?"videos":"articles"}…" value="${e(query)}"></div>
      <div class="cmLayout ${media?"cmMedia":""}"><div class="cmResults"></div><div class="cmSide"></div></div>`+
      "<p>Private drafts only. Publishing is off.</p>";
    results();msg(note);
    }
    root.scrollTop=scroll;
    if(focus)[...host().querySelectorAll('[data-cmd="edit"]')].find(b=>b.dataset.key===focus)?.focus({preventScroll:true});
  }
  function results(){
    const matches=rows.filter(r=>(!visibility||entry(r.id).visibility===visibility||visibility==="draft"&&entry(r.id).draft&&entry(r.id).visibility!=="archived")&&(!year||season(r)===year)&&(!category||r.categories.includes(category))&&
      [r.title,r.summary,r.category,r.description,tags(r)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
    q("#cmCount").textContent=matches.length;
    q(".cmResults").innerHTML=matches.map(r=>`<div class="cmRow">
      <div class="cmArt">${art(r)}${media&&video(r)?btn("watch","▶ Watch",r.id):""}</div>
      <div><h2>${e(r.title||"Untitled")}</h2><p>${e((r.summary||r.description||"").slice(0,150))}</p>${meta(r)}</div>
      <div class="cmEnd"><span>${status(r)}</span>${entry(r.id)?.visibility==="archived"?btn("restore","Restore to draft",r.id):btn("edit","Edit",r.id)}</div></div>`).join("")||
      (rows.length?"No matching results.":"No saved content yet.");
  }
  function games(r){
    const selectedYear=media?year:r.date?.slice(0,4)||r.listYear;
    const all=(media?completedGamesForHighlights():[...state.games].sort(sortGamesNewestFirst))
      .filter(g=>!selectedYear||selectedYear==="Undated"||g.date?.startsWith(selectedYear)||g.id===r.gameId);
    const missing=r.gameId&&!all.some(g=>g.id===r.gameId);
    return `<label>${media?"Completed game":"Linked game (optional)"}<select name="gameId">${option("",media?"Choose game":"None",r.gameId)}
    ${missing?option(r.gameId,"Existing link · "+r.gameId,r.gameId):""}
    ${all.map((g,i)=>option(g.id,[g.date,gameMatchupLabel(g),g.time,all.some(h=>h.id!==g.id&&h.date===g.date&&h.opponent===g.opponent)?"ID "+g.id:""].filter(Boolean).join(" · "),r.gameId)).join("")}</select></label>`;
  }
  function edit(id){
    if(!editing)scroll=root.scrollTop;
    const old=rows.find(r=>r.id===id);
    const r=old||{id:journal?"club434-"+crypto.randomUUID():createId(media?"highlight":"news"),date:todayValue(),category:"Team News",categories:DEFAULT_HIGHLIGHT_CATEGORIES,playerIds:[]};
    if(!old&&!media&&/^\d{4}$/.test(year)&&!r.date.startsWith(year))r.date="";
    if(!old&&!media&&/^\d{4}$/.test(year))r.listYear=year;
    editing={r,old:raw.find(x=>x.id===id),changed:new Set()};
    const live=entry(id)?.visibility==="published";
    const lifecycle=journal&&old?'<div class="cmBar">'+(live?btn("unpublish","Unpublish")+btn(entry(id).pin?"clear":"feature",entry(id).pin?"Clear feature":"Feature for season"):"")+btn("archive","Archive")+"</div>":"";
    const save=btn("draft","Save draft","","cmGold");
    const info=lab?"<p>Sample data only. Reload to reset changes.</p>":"<p>This video stays private. Publishing is off.</p>";
    if(media){
      const players=state.roster.filter(p=>p.active!==false||r.playerIds.includes(p.id));
      const ids=[...new Set([...players.map(p=>p.id),...r.playerIds])];
      q(".cmLayout").classList.add("cmOpen");
      q(".cmSide").innerHTML=`<div class="cmPanel"><h3>${old?"Media details":"Add media"}</h3>
        ${old?art(r):""}${input("title","Title",r.title)}${input("youtubeUrl","YouTube URL or ID",r.youtubeUrl||r.youtubeVideoId)}
        ${btn("play","Open on YouTube")}${games(r)}${area("description","Description",r.description)}
        <fieldset><legend>Categories</legend>${HIGHLIGHT_FILTERS.slice(1).map(t=>`<label><input type="checkbox" name="tags" value="${t.value}" ${r.categories.includes(t.value)?"checked":""}>${e(t.label)}</label>`).join("")}</fieldset>
        ${input("inning","Inning",r.inning)}${input("playType","Play type",r.playType)}
        <label>Players<select name="players" multiple>${ids.map(k=>option(k,players.find(p=>p.id===k)?.name||k,r.playerIds.includes(k)?k:"")).join("")}</select></label>
        ${info}${lifecycle}<p role="alert"></p>${save}${btn("back","Cancel")}</div>`;
    }else{
      studio(r,old,live,lifecycle);
    }
    root.scrollTop=0;
    q('[name="title"]').focus();
  }
  function change(key){if(!media&&q(".pbActions [data-cmd=save]"))q(".pbActions [data-cmd=save]").outerHTML=btn("review","Review & publish","","cmGold");editing.changed.add(key);setDirty(dirty=true)}
  const field=k=>q('[name="'+k+'"]');
  function read(preview=false){
    const {r,changed}=editing;
    const value=k=>field(k).value.trim();
    function requireValue(k,ok,message){
      if(!ok){if(!media)showPane(["title","summary"].includes(k)?"Write":"Details");field(k).focus();field(k).setCustomValidity(message);field(k).reportValidity();throw Error(message)}
    }
    const row={...r,title:value("title"),gameId:value("gameId")};
    if(!preview)requireValue("title",row.title,"Enter a title.");
    if(media){
      row.youtubeUrl=value("youtubeUrl");row.youtubeVideoId=contentVideoId(row.youtubeUrl);
      if(!preview||row.youtubeUrl)requireValue("youtubeUrl",row.youtubeVideoId,"Enter a YouTube link or 11-character video ID.");
      if(row.youtubeUrl&&row.youtubeUrl===row.youtubeVideoId)row.youtubeUrl="https://www.youtube.com/watch?v="+row.youtubeVideoId;
      if(!preview)requireValue("gameId",gameIsFinalSafe(row.gameId),"Choose a completed game.");
      row.categories=[...host().querySelectorAll('[name=tags]:checked')].map(x=>x.value);
      row.tagsChanged=changed.has("tags");
      row.category=row.categories[0]||"";
      row.playerIds=[...field("players").selectedOptions].map(o=>o.value);
      for(const k of ["description","inning","playType"])row[k]=value(k);
    }else{
      row.category=value("category");row.summary=value("summary");row.date=value("date");
      if(!preview&&(!editing.old||editing.old.summary||journal&&!entry(r.id)?.published&&!editing.old.created_at))requireValue("summary",row.summary,"Enter an excerpt.");
      if(!preview&&!editing.old&&r.listYear)requireValue("date",row.date,"Set an article date for this season.");
      if(!preview&&row.gameId&&row.date&&game(row.gameId)?.date&&
        (!editing.old||changed.has("date")||changed.has("gameId")))
        requireValue("gameId",game(row.gameId).date.slice(0,4)===row.date.slice(0,4),"Choose a game in the article year.");
      row.bodyHtml=sanitizeNewsBodyHtml(q(".cmBody").innerHTML);
    }
    return row;
  }
  let layout="Grid",pane="Write",device="Desktop",choice,manual,featureYear,needle;
  const controls=(cmd,values,active)=>`<div class="pbSwitch">${values.map(v=>btn(cmd,v,v,v===active?"cmGold":"")).join("")}</div>`;
  const years=()=>[...new Set([...availableScheduleSeasons(),...rows.map(season),...entries.map(x=>x.published?.article_date?.slice(0,4))].filter(Boolean))].sort().reverse();
  const optionsFor=(value)=>years().map(y=>option(y,y,value)).join("");
  function published(){
    return normalizeNewsArticles(entries.filter(x=>x.visibility==="published"&&x.published).map(x=>supabaseStorage.newsArticleFromRow(x.published)),state.games);
  }
  const chosenYear=()=>/^\d{4}$/.test(year)?year:String(currentLeagueSeason());
  const eligible=y=>published().filter(r=>entry(r.id).published.article_date?.slice(0,4)===y);
  const pinned=y=>eligible(y).find(r=>entry(r.id).pin===Number(y));
  const latest=y=>published().find(r=>season(r)===y)||published()[0];
  function featurePanel(){
    const y=chosenYear(),pin=pinned(y),r=pin||latest(y);
    return `<section class="cmPanel pbFeature"><h3>Homepage Feature · ${e(y)}</h3>
      ${r?`${art(r)}<div><small>${pin?"Manual":"Automatic · Latest published"}${season(r)!==y?" · Previous coverage":""}</small>
      <h2>${e(r.title)}</h2><p>${e(r.summary)}</p></div>`:"<p>No published stories available.</p>"}
      <div class="cmBar"><small>Publishing is off.</small></div></section>`;
  }
  function featureDialog(){
    const dialog=document.createElement("dialog");
    dialog.className="pbDialog";dialog.setAttribute("aria-label","Homepage Feature");
    host().append(dialog);dialog.onclose=()=>dialog.remove();
    featureYear=chosenYear();device="Desktop";resetFeature();dialog.showModal();
  }
  function resetFeature(){
    choice=pinned(featureYear)?.id||"";manual=!!choice;needle="";paintFeature();
  }
  function paintFeature(){
    const dialog=q(".pbDialog");
    dialog.innerHTML=`<div class="pbBar"><h2>Homepage Feature</h2><select aria-label="Feature season" name="featureYear">${optionsFor(featureYear)}</select>${btn("dismiss","Close ×")}</div>
      <div class="pbSplit"><section><h3>Feature mode</h3>${controls("mode",["Automatic","Manual"],manual?"Manual":"Automatic")}
      <p>${manual?"Choose a published article dated in this season.":"Latest eligible published article. Other coverage is used if the season is empty."}</p>
      ${manual?`<input type="search" name="needle" aria-label="Search published articles" placeholder="Search published articles…" value="${e(needle)}"><div class="pbOptions"></div>`:""}</section>
      <section><h3>Homepage preview</h3>${controls("device",["Desktop","Mobile"],device)}<div class="pbHome"></div></section></div>
      <div class="pbBar"><span role="alert"></span>${btn("dismiss","Cancel")}${btn("applyFeature","Save feature","","cmGold")}</div>`;
    featureResults();
  }
  function featureResults(){
    const items=eligible(featureYear);
    if(manual)q(".pbOptions").innerHTML=items.filter(r=>r.title.toLowerCase().includes(needle.toLowerCase())).map(r=>btn("pickStory",art(r)+`<span>${e(r.title)}<small>${e(r.date)}</small></span>`,r.id,choice===r.id?"pbPicked":"")).join("")||"<p>No eligible matches.</p>";
    const r=manual?items.find(x=>x.id===choice):latest(featureYear);
    const preview=q(".pbHome");
    preview.classList.toggle("phone",device==="Mobile");
    preview.innerHTML=r?offseasonStoryCard(r):"<p>No article selected.</p>";
    preview.inert=true;
    const old=pinned(featureYear);
    q("[data-cmd=applyFeature]").disabled=manual?!r||old?.id===choice:!old;
  }
  function dashboard(){
    const crumb=root.querySelector(".workspace header > span");if(crumb)crumb.textContent=(year||"All seasons")+" · Admin";
    const scoped=rows.filter(r=>!year||season(r)===year);
    const cats=[...new Set(rows.map(r=>r.category).filter(Boolean))];
    host().innerHTML=`<div class="ccHero"><h1>Lions Press Box</h1><select aria-label="Season" name="season">${option("","All seasons",year)+optionsFor(year)}</select>
    <button type="button" disabled>AI Writer — Coming Later</button>${btn("new","+ New article","","cmGold")}</div>
    ${lab?"<p>Disposable sample data · Reload to reset</p>":""}<p role="status"></p>
    <div class="pbBar pbTools">${["","published","draft","archived"].map(k=>btn("visibility",(k||"All articles")+" "+scoped.filter(r=>!k||entry(r.id).visibility===k).length,k,visibility===k?"pbActive":"")).join("")}
    <input type="search" name="search" aria-label="Search articles" value="${e(query)}" placeholder="Search articles…">
    <select name="filter" aria-label="Category">${option("","All categories",category)+cats.map(c=>option(c,c,category)).join("")}</select>${controls("layout",["Grid","List"],layout)}</div>
    <div class="pbDesk"><div class="cmResults"></div>${featurePanel()}</div><p>Private drafts only. Launch stories stay in the separate Press Box.</p>`;
    articles();
  }
  function articles(){
    const matches=rows.filter(r=>(!year||season(r)===year)&&(!visibility||entry(r.id).visibility===visibility)&&(!category||category===r.category)&&
      [r.title,r.summary,r.category].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
    q(".cmResults").innerHTML=`<div class="pb${layout}">${matches.map(r=>{
      const state=entry(r.id).visibility;
      return `<article>${art(r)}<div><h2>${e(r.title||"Untitled")}</h2><p>${e(r.summary)}</p></div>
      <small>${e(r.category)} · ${e(r.date||"Undated")}</small><span class="pbBadge ${state}">${e(status(r))}</span>
      ${state==="archived"?btn("restore","Restore",r.id):btn("edit","Edit",r.id)}</article>`;
    }).join("")||"<p>"+(rows.length?"No matching articles.":"No saved articles yet.")+"</p>"}</div>`;
  }
  function studio(r,old,live,lifecycle){
    pane="Write";device="Desktop";
    const categories=[...new Set([r.category,"Team News","Game Recap","Player News","Game Preview",...rows.map(x=>x.category)].filter(Boolean))];
    host().innerHTML=`<div class="pbBar">${btn("back","← Library")}<h2>${old?"Edit":"New"} Article</h2><span class="pbBadge ${live?"published":""}">${old?e(status(r)):"Unsaved"}</span></div>
      ${lab?"<p>Disposable sample · Changes reset on refresh.</p>":""}
      ${live?"<p class='pbWarning'>This article is published. Saving a draft leaves the public version unchanged. Confirming publication replaces it.</p>":""}
      <div class="pbTabs">${controls("pane",["Write","Details","Preview"],pane)}</div>
      <div class="pbStudio" data-pane="Write">
      <section class="pbPaper">${input("title","Headline",r.title)}${area("summary","Summary",r.summary)}
      <div class="pbBar">Article body ${["Bold","Italic","Bullets","Numbered"].map((v,i)=>btn("format",v,["strong","em","ul","ol"][i])).join("")}</div>
      <div class="cmBody" role="textbox" aria-label="Article body" aria-multiline="true" contenteditable="true">${sanitizeNewsBodyHtml(r.bodyHtml)}</div>
      <small class="pbCount"></small></section>
      <section class="cmPanel pbDetails"><h3>Publishing details</h3><p class="pbSeason"></p><label>Category${select("category",categories,r.category)}</label>
      ${input("date","Article date",r.date,"date")}${games(r)}<h3>Featured image</h3><div class="cmCover">${art(r)}</div>
      ${photos?btn("photos","Choose cover")+'<button type="button" data-cmd="undoCover" hidden>Undo cover change</button><p class="pbCoverNote" aria-live="polite">Only this private draft will change.</p>':"<p>Image library unavailable. Existing artwork retained.</p>"}${lifecycle}</section>
      <section class="cmPanel pbPreview"><div class="pbBar">${btn("pane","Details","Details")}${controls("device",["Desktop","Mobile"],device)}</div><div class="pbRead"></div></section></div>
      <div class="pbBar pbActions"><span role="status"></span>${btn("back","Cancel")}${btn("draft","Save draft","","cmGold")}${btn("pane","Preview","Preview","pbDesktop")}<small>Private draft only</small></div>`;
    counts();
  }
  function pickCover(token){
    const draft=editing,trigger=q('[data-cmd="photos"]'),container=host();
    const title=field("title").value.trim(),date=field("date").value,gameId=field("gameId").value;
    const category=field("category").value,gameLabel=field("gameId").selectedOptions[0]?.textContent;
    const context=[title||"Untitled article",category,date,gameId&&gameLabel].filter(Boolean).join(" · ");
    const current=()=>token===epoch&&draft===editing&&!!draft&&trigger.isConnected&&isAdminMode()&&
      identity===String(supabaseAdminEmail||"").toLowerCase()&&field("category").value===category&&field("gameId").value===gameId&&field("date").value===date&&field("title").value.trim()===title;
    const feedback=text=>{if(current()){q(".pbCoverNote").textContent=text;trigger.focus({preventScroll:true})}};
    async function review({id,blob,valid=current,source}){
      if(!current()||!valid())return;
      const url=blob?URL.createObjectURL(blob):window.photoShelf?.url(id);
      if(!url)return feedback("Image unavailable. Choose another cover.");
      const dialog=document.createElement("dialog");
      dialog.className="pbCoverReview";dialog.setAttribute("aria-label","Review cover");
      dialog.innerHTML=`<small>Private draft</small><h2>Review cover</h2><p>${e(context)}</p>
        <div class="pbCrops"><figure>Article · 3:2<img alt="Article preview"></figure><figure>News grid · 5:2<img alt="News grid preview"></figure></div>
        <p>${blob?"Saves a private image to the library. ":""}The full image fits inside each frame. Only this draft’s cover changes. Save the article separately to keep the change.</p>
        <p role="status"></p><footer><button type="button">Back</button><button type="button">Cancel</button><button type="button" disabled>${blob?"Save & Attach to Article":"Use cover"}</button></footer>`;
      const imgs=[...dialog.querySelectorAll("img")],status=dialog.querySelector('[role=status]');
      const [backButton,cancel,apply]=dialog.querySelectorAll("button");
      const op=crypto.randomUUID();
      let saving=false;
      const safe=()=>current()&&valid()&&dialog.open;
      const watch=setInterval(()=>{if(dialog.open&&!safe()){dialog.close();if(current())feedback("Review closed. Check the library and reopen the cover.")}},250);
      dialog.oncancel=ev=>{ev.preventDefault();if(!saving)cancel.click()};
      dialog.onclose=()=>{clearInterval(watch);if(blob)URL.revokeObjectURL(url);dialog.remove()};
      backButton.onclick=()=>{dialog.close();if(!source&&current())trigger.click()};
      cancel.onclick=()=>{dialog.close();source?.close();feedback("Current cover kept.")};
      apply.onclick=async()=>{
        if(saving||!safe())return;
        saving=true;for(const b of [backButton,cancel,apply])b.disabled=true;
        status.textContent="Checking access…";
        try{
          await authorize();if(!safe())return;
          if(blob){
            status.textContent="Saving private image…";
            id=await window.photoShelf.saveGraphic(blob,op,title||"Article cover",date,gameId,safe);
          }
          if(!safe())return;
          (draft.covers??=[]).push({cover:draft.cover,changed:draft.changed.has("cover_id")});
          draft.cover=id;change("cover_id");q(".cmCover").innerHTML=art({coverId:id});
          q("[data-cmd=undoCover]").hidden=false;
          dialog.close();source?.close();feedback("Cover updated · Unsaved draft only");
        }catch(err){
          status.textContent=err.message+" Cover unchanged. Check the library before starting a new upload.";
        }finally{saving=false;for(const b of [backButton,cancel,apply])b.disabled=false}
      };
      document.body.append(dialog);dialog.showModal();
      try{await Promise.all(imgs.map(img=>{img.src=url;return img.decode()}));if(safe())apply.disabled=false}
      catch{status.textContent="Cannot preview this image. Go back to choose another."}
    }
    async function create(){
      try{
        const {studio}=await import("./core/studio.js");
        await authorize();
        if(current())await studio({title,gameId,context,current,review});
      }catch{feedback("Studio unavailable. Check your staff session and retry.")}
    }
    window.mediaPicker(container,id=>review({id}),pick=>photos.open(container,authorize,pick),{context,create});
  }

  function counts(){
    q(".pbCount").textContent=`Headline ${field("title").value.length} · Summary ${field("summary").value.length} · Body ${q(".cmBody").textContent.length} characters`;
    q(".pbSeason").textContent="Season · "+(field("date").value.slice(0,4)||"Set by article date");
  }
  function showPane(next){
    pane=next;q(".pbStudio").dataset.pane=pane;
    q(".pbTabs").innerHTML=controls("pane",["Write","Details","Preview"],pane);
    if(pane==="Preview")renderCopy();
  }
  function renderCopy(){
    const r=read(true),dest=q(".pbRead");
    // A private object URL belongs only to the current editor, never the public reader.
    const cover=editing.cover||r.coverId;
    const privateUrl=cover && window.photoShelf?.url(cover);
    const tpl=document.createElement("template");
    tpl.innerHTML=publicNews.reader(r.id,[r]);
    const article=tpl.content.querySelector("article");
    if(privateUrl){
      const frame=article.querySelector(".tn-art"),image=frame.querySelector("img");
      frame.classList.remove("tn-fallback");
      image.removeAttribute("data-backup");
      image.src=privateUrl;
      image.alt=r.title||"Draft cover";
    }
    article.querySelector(".tn-paper").insertAdjacentHTML("afterbegin",`<small>${e(r.category)}</small>`);
    if(r.summary&&r.bodyHtml)article.querySelector(".tn-body").insertAdjacentHTML("beforebegin",`<p>${e(r.summary)}</p>`);
    dest.classList.toggle("phone",device==="Mobile");dest.replaceChildren(article);
  }
  async function write(op,id,patch,token){
    if(!journal||!["draft","archive","restore"].includes(op)||!id?.startsWith("club434-"))throw Error("Only private Clubhouse drafts can be changed here.");
    await authorize();
    if(token!==epoch)return;
    const data=await journal.rpc("save",{k:kind(),item:id,expected:entry(id)?.revision||0,op,patch});
    if(token!==epoch||!isAdminMode())return;
    raw=unpack(data);project();visibility="";
    list(lab?"Sample only · Resets on reload.":op==="draft"?"Private draft saved.":op==="restore"?"Restored to draft.":"Saved in Clubhouse.",id);
    if(!lab&&op!=="draft"){await journal.invalidate();requestSupabaseRefresh("editorial",{force:true,skipWhenHidden:false})}
  }
  async function persist(r,token,op){
    if(!journal||op!=="draft")throw Error("Only private drafts are available.");
    const {old,changed}=editing;
    const patch=contentPatch(media,r,old);
    // 021B takes the stable identity as item, outside the permitted article fields.
    if(journal)delete patch.id;
    if(photos&&!media&&changed.has("cover_id"))patch.cover_id=editing.cover;
    if(old){
      const keys={body_html:"body",game_id:"gameId",article_date:"date",player_ids:"players",play_type:"playType",youtube_url:"youtubeUrl",youtube_video_id:"youtubeUrl",metadata:"tags"};
      for(const k in patch)if(!changed.has(keys[k]||k))delete patch[k];
      if(!Object.keys(patch).length&&(!journal||op==="draft"||entry(r.id).visibility==="published"&&!entry(r.id).draft))throw Error("No changes to save.");
      if("body_html" in patch&&sanitizeNewsBodyHtml(old.body_html)!==old.body_html.trim()&&
        !confirm("This article has older formatting. Saving this body will retain only the formatting shown in Preview. Continue?"))return;
    }
    if(media&&(!old||changed.has("youtubeUrl"))&&rows.some(x=>x.id!==r.id&&video(x)===r.youtubeVideoId)&&
      !confirm("Another record uses this video. Keep both entries?"))return;
    if(journal&&op==="draft")return write("draft",r.id,patch,token);
    if(!confirm(lab?"Publish in the sample session only?":old?"Update the public site now?":"Publish publicly now?"))return;
    await authorize();
    if(epoch!==token)return;
    if(journal)return write("publish",r.id,patch,token);
    let saved;
    if(lab)saved=await lab.write(media,patch,old);
    else{
      const table=supabaseStorage.getClient().from(media?"game_highlights":"news_articles");
      const request=old?table.update(patch).eq("id",old.id).eq("updated_at",old.updated_at):table.insert(patch);
      const result=await request.select("*").single().abortSignal(AbortSignal.timeout(18000));
      if(result.error||result.data?.id!==r.id)throw Error("Save unconfirmed. Check the shared list before retrying. The record may have changed.");
      saved=result.data;
    }
    if(epoch!==token||!isAdminMode())return;
    if(!lab&&String(supabaseAdminEmail||"").toLowerCase()!==identity){expire();return}
    raw=[saved,...raw.filter(x=>x.id!==saved.id)];project();
    const key=media?"highlights":"newsArticles";
    state[key]=[rows.find(x=>x.id===r.id),...(state[key]||[]).filter(x=>x.id!==r.id)].sort(media?sortHighlightsNewestFirst:sortNewsArticlesNewestFirst);
    list(lab?"Updated sample only.":"Published changes saved.",r.id);
    if(!lab){
      saveState({markLiveGamesDirty:false,capturePendingScoring:false});
      render();
      requestSupabaseRefresh(media?"highlight-save":"news-save",{force:true,skipWhenHidden:false,invalidateBaseline:false});
    }
  }
  function back(){
    if(!discard())return;
    list("",editing.r.id);
    if(!q(":focus"))q("[data-cmd=new]").focus({preventScroll:true});
  }
  function format(tag){
    const sel=getSelection(),body=q(".cmBody");
    if(!sel.rangeCount||!body.contains(sel.anchorNode)||!body.contains(sel.focusNode)||sel.isCollapsed)return msg("Select text to format.");
    const range=sel.getRangeAt(0),node=document.createElement(tag);
    if(tag==="ul"||tag==="ol"){
      const lines=sel.toString().split(/\n+/);
      range.deleteContents();
      for(const text of lines){const item=document.createElement("li");item.textContent=text;node.append(item)}
    }else node.append(range.extractContents());
    range.insertNode(node);range.selectNodeContents(node);sel.removeAllRanges();sel.addRange(range);
    change("body");counts();if(pane==="Preview")renderCopy();msg("");
  }
  root.addEventListener("mousedown",ev=>{if(ev.target.closest('#editorial [data-cmd=format]'))ev.preventDefault()});
  root.addEventListener("paste",ev=>{
    if(!ev.target.closest("#editorial .cmBody"))return;
    ev.preventDefault();
    const sel=getSelection();
    if(!sel.rangeCount||!q(".cmBody").contains(sel.getRangeAt(0).commonAncestorContainer))return;
    const range=sel.getRangeAt(0),fragment=document.createDocumentFragment();
    const text=ev.clipboardData.getData("text/plain");
    if(!text)return;
    for(const line of text.split(/\r?\n/)){
      if(fragment.childNodes.length)fragment.append(document.createElement("br"));
      fragment.append(document.createTextNode(line));
    }
    const last=fragment.lastChild;
    range.deleteContents();range.insertNode(fragment);sel.collapse(last,last.length);change("body");counts();if(pane==="Preview")renderCopy();
  });
  root.addEventListener("drop",ev=>{if(ev.target.closest("#editorial .cmBody"))ev.preventDefault()});
  root.addEventListener("error",ev=>{
    if(ev.target.matches?.("#editorial img")&&ev.target.getAttribute("src")!==mark){
      ev.target.src=mark;ev.target.alt="Image unavailable";
    }
  },true);
  root.addEventListener("input",ev=>{
    if(!ev.target.closest("#editorial")||ev.target.closest(".cmLibrary"))return;
    const {name,value}=ev.target;
    if(!media&&name==="featureYear"){featureYear=value;resetFeature();return}
    if(!media&&name==="needle"){needle=value;featureResults();return}
    if(!media&&name==="season"){year=value;dashboard();return}
    if(!media&&name==="search"){query=value;articles();return}
    if(!media&&name==="filter"){category=value;articles();return}
    if(name==="visibility"){visibility=value;results()}
    else if(name==="search"){query=value;results()}
    else if(name==="season"){year=value;results()}
    else if(name==="filter"){category=value;results()}
    else if(editing){
      ev.target.setCustomValidity?.("");change(name||"body");
      if(name==="gameId"&&!media&&!editing.old&&!editing.changed.has("date")&&game(value)?.date){
        field("date").value=game(value).date;
      }
      if(name==="date"&&!media){
        const selected=field("gameId").value;
        field("gameId").parentElement.outerHTML=games({date:value,gameId:selected});
      }
      if(!media){counts();if(pane==="Preview")renderCopy()}
    }
  });
  root.addEventListener("click",async ev=>{
    const b=ev.target.closest("#editorial [data-cmd]");
    if(!b||busy||!isAdminMode()||["review","save","choose","feature","clear","applyFeature","unpublish"].includes(b.dataset.cmd))return;
    const {cmd,key}=b.dataset,token=epoch;
    if(!media){
      if(cmd==="layout"){layout=key;dashboard();return}
      if(cmd==="visibility"){visibility=key;dashboard();return}
      if(cmd==="choose"){featureDialog();return}
      if(cmd==="mode"){manual=key==="Manual";paintFeature();return}
      if(cmd==="pickStory"){choice=key;featureResults();return}
      if(cmd==="device"){device=key;if(editing){q(".pbPreview .pbSwitch").outerHTML=controls("device",["Desktop","Mobile"],device);renderCopy()}else paintFeature();return}
      if(cmd==="pane"){showPane(key);q(".pbStudio").scrollIntoView({block:"nearest"});return}
    }
    if(cmd==="undoCover"&&!media&&editing?.covers?.length){
      const prior=editing.covers.pop();
      editing.cover=prior.cover;
      if(!prior.changed)editing.changed.delete("cover_id");
      q(".cmCover").innerHTML=art(prior.cover?{coverId:prior.cover}:editing.r);
      b.hidden=!editing.covers.length;q(".pbCoverNote").textContent="Previous cover restored.";
      q('[data-cmd="photos"]').focus({preventScroll:true});return;
    }
    if(cmd==="photos"){
      const original=editing;
      if(media&&editing&&!discard())return;
      if(media&&editing)editing=null;
      try{await authorize();await window.photoShelf.load()}catch{return alert("Photo library unavailable. Check your staff session and reconnect.")}
      if(media){window.videoMode=false;return list()}
      if(token===epoch&&original&&original===editing)pickCover(token);
      return;
    }
    if(cmd==="dismiss")return q("dialog").close();
    if(cmd==="format")return format(key);
    if(cmd==="back")return back();
    if(cmd==="legacy")return;
    if(cmd==="new"||cmd==="edit"){if(discard()){setDirty(dirty=false);edit(key)}return}
    const feedback=text=>{if(q("[role=alert]"))q("[role=alert]").textContent=text;else msg(text)};
    try{
      if(!media&&cmd==="applyFeature"){
        const target=manual?eligible(featureYear).find(r=>r.id===choice):pinned(featureYear);
        if(!target||!confirm(lab?"Change sample feature only?":"Change the public homepage feature for "+featureYear+"?"))return;
        busy=true;q(".pbDialog").inert=true;
        await write(manual?"feature":"clear",target.id,{},token);return;
      }
      if(!media&&cmd==="review"){
        read();showPane("Preview");
        q(".pbPreview").scrollIntoView({block:"start"});
        q(".pbActions [data-cmd=review]").outerHTML=btn("save","Confirm publication","","cmGold");
        msg("Check the preview before publishing.");return;
      }
      if(cmd==="watch"||cmd==="play"){
        const id=cmd==="watch"?video(rows.find(x=>x.id===key)):contentVideoId(field("youtubeUrl").value);
        if(!id||!navigator.onLine||lab)return feedback(lab?"Sample mode blocks external playback.":"Check the YouTube link and connection.");
        window.open("https://www.youtube.com/watch?v="+id,"_blank","noopener,noreferrer");return;
      }
      if(journal&&["restore","unpublish","archive","feature","clear"].includes(cmd)){
        if(!discard()||!confirm(({restore:"Restore privately for review?",archive:"Archive this item? Public links and features will stop working.",unpublish:"Hide from the website? Public links and features will stop working.",feature:"Replace the feature for the published season? Draft changes stay private.",clear:"Return to automatic feature selection?"})[cmd]))return;
        busy=true;host().inert=true;await write(cmd,key||editing.r.id,{},token);return;
      }
      const r=read(cmd==="draft");
      if(!media&&!r.title){showPane("Write");field("title").focus();throw Error("Enter a headline.");}
      busy=true;b.disabled=true;feedback(cmd==="save"?"Saving…":"Checking access…");
      host().inert=true;
      await persist(r,token,cmd);
    }catch(err){if(token===epoch)feedback(err.message||"Save unconfirmed. Check the shared list.")}
    finally{if(token===epoch&&host()){busy=false;if(q(".pbDialog"))q(".pbDialog").inert=false;b.disabled=false;host().inert=false}}
  });
  return {open,close,busy:()=>busy,escape(){if(q(".pbDialog[open]")){q(".pbDialog").close();return true}if(!editing)return false;back();return true}};
};

