// QA pilot only. Public feed and staff work never share an array or a cache.
window.ContentPublishing=(()=>{
  const cfg=window.ScorebookSupabase;
  if(!(location.origin==="https://www.oakmontlions.com"&&location.pathname.startsWith("/"))||cfg?.environment!=="prod"||
    cfg.url!=="https://oxtikmowvunvicgvvdqa.supabase.co")return null;
  let feed={news:[],media:[],pins:{}},sequence=0;
  async function rpc(name,params={}){
    if(!navigator.onLine)throw Error("Offline. Reconnect to continue.");
    const {data,error}=await cfg.getClient().rpc("content021_"+name,params).abortSignal(AbortSignal.timeout(18000));
    if(error)throw Error(error.code==="P0001"?error.message:"Operation unconfirmed. Verify access and refresh before retrying.");
    return data;
  }
  function pick(kind,year,rows){
    return rows.find(x=>x.id===feed.pins[kind+year]) || (kind==="news" ? rows.find(x=>x.date?.slice(0,4)===String(year)) : undefined);
  }
  function clear(){
    sequence++;feed={news:[],media:[],pins:{}};
    if(typeof state!=="undefined"&&state)display();
  }
  function display(){
    if(!navigator.onLine)window.contentImages?.galleries();
    if(currentView==="news")renderTeamNews();
    if(currentView==="games" && document.querySelector("#publicSchedule .pg"))renderGames();
    if(currentView==="highlights")renderHighlightsPage();
    if(currentView==="home")renderHome();
    if(typeof renderGameHighlightsModal==="function"&&document.querySelector("#gameHighlightsModal:not([hidden])"))renderGameHighlightsModal();
  }
  async function refresh(){
    const stamp=++sequence;
    try{
      const [n,h,pins]=await Promise.all([supabaseStorage.fetchNewsArticles({includeLegacyImageData:true}),supabaseStorage.fetchHighlights(),rpc("features")]);
      if(sequence!==stamp)return;
      if(n.error||h.error)throw Error();
      feed={news:n.data.map(supabaseStorage.newsArticleFromRow),media:h.data.map(supabaseStorage.highlightFromRow),pins};
      display();
    }catch{if(stamp===sequence)clear()}
  }
  const updates=typeof BroadcastChannel==="function"?new BroadcastChannel("oakmont.production434.editorial-021"):null;
  function invalidate(){
    updates?.postMessage("refresh");
    clear();
    return refresh();
  }
  if(updates)updates.onmessage=()=>{clear();refresh()};
  addEventListener("load",refresh);
  addEventListener("online",refresh);
  addEventListener("offline",clear);
  addEventListener("pageshow",e=>{if(e.persisted)refresh()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
  return {rpc,refresh,invalidate,pick,get news(){return feed.news},get media(){return feed.media}};
})();
