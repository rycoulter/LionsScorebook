const BUILD="build-434",BASE="https://www.oakmontlions.com/",QA="https://oxtikmowvunvicgvvdqa.supabase.co",FILES=["identity/visitor.js","assets/season/1440-home.png","assets/season/390-home.png","milestone-ui.js","milestone-art.js","milestones.js","milestone-fonts.css","lions-archive.js","leaders.js","styles/v8/leaders.css","rehearsal.js","identity/fan.html","identity/fan.js","identity/clock.js","identity/fit.css","identity/cinema.css","identity/sim-fonts.css","identity/barlow-italic.ttf","identity/smoke.webp","library.css","library.js","404.html","app.js","assets/backgrounds/lions-2026-team-photo.jpg","assets/backgrounds/lions-no-game-hero.png","assets/backgrounds/stadium-night.png","assets/backgrounds/stats-grain.png","assets/backgrounds/v9-cloud-mask.png","assets/branding/2027/lions-head.png","assets/branding/2027/lions-head.svg","assets/branding/2027/ol-monogram.png","assets/branding/2027/ol-monogram.svg","assets/branding/2027/opponents/Bandidos/Bandidos-monogram.png","assets/branding/2027/opponents/Bandidos/Bandidos-monogram.svg","assets/branding/2027/opponents/D2/d2-monogram.png","assets/branding/2027/opponents/D2/d2-monogram.svg","assets/branding/2027/opponents/Devils/devil-monogram.png","assets/branding/2027/opponents/Devils/devil-monogram.svg","assets/branding/2027/opponents/Ducks/ducks-monogram.png","assets/branding/2027/opponents/Ducks/ducks-monogram.svg","assets/branding/2027/opponents/Eagles/eagle-monogram.png","assets/branding/2027/opponents/Eagles/eagle-monogram.svg","assets/branding/2027/opponents/Turtles/turtles-mongram.svg","assets/branding/2027/opponents/Wolves/wolf-monogram.png","assets/branding/2027/opponents/Wolves/wolf-monogram.svg","assets/branding/oakmont-field-v5-watermark.svg","assets/branding/oakmont-field-v6-legacy-compatible.svg","assets/branding/oakmont-field-v6-plain.svg","assets/fonts/v8/barlow-condensed/LICENSE.txt","assets/fonts/v8/barlow-condensed/barlow-condensed-latin-600-normal.woff2","assets/fonts/v8/barlow-condensed/barlow-condensed-latin-700-normal.woff2","assets/fonts/v8/barlow-condensed/barlow-condensed-latin-800-normal.woff2","assets/fonts/v8/barlow-condensed/barlow-condensed-latin-900-normal.woff2","assets/fonts/v8/inter/LICENSE.txt","assets/fonts/v8/inter/inter-latin-wght-normal.woff2","assets/icons/apple-touch-icon.png","assets/icons/favicon-32.png","assets/icons/favicon-48.png","assets/lions-left.png","assets/lions-right.png","assets/matchups/bandidos@lions.png","assets/matchups/d2@lions.png","assets/matchups/devils@lions.png","assets/matchups/ducks@lions.png","assets/matchups/eagles@lions.png","assets/matchups/lions-vs-bandidos.png","assets/matchups/lions-vs-d2.png","assets/matchups/lions-vs-devils.png","assets/matchups/lions-vs-ducks.png","assets/matchups/lions-vs-eagles.png","assets/matchups/lions-vs-turtles.png","assets/matchups/lions@bandidos.png","assets/matchups/lions@d2.png","assets/matchups/lions@devils.png","assets/matchups/lions@ducks.png","assets/matchups/lions@eagles.png","assets/matchups/lions@turtles.png","assets/matchups/night/lions@d2.png","assets/matchups/night/lions@devils.png","assets/matchups/night/lions@ducks.png","assets/matchups/night/lions@eagles.png","assets/matchups/turtles@lions.png","assets/roster/roster-left-image-new.png","assets/roster/roster-left-image.png","assets/roster/roster-left-image.svg","assets/roster/roster-pitcher-image.png","assets/roster/roster-right-image-new.png","assets/roster/roster-right-image.png","assets/roster/roster-right-image.svg","assets/team-logos/bandidos.png","assets/team-logos/d2.png","assets/team-logos/devils.png","assets/team-logos/ducks.png","assets/team-logos/eagles.png","assets/team-logos/lions-header-mark.png","assets/team-logos/lions-header-wordmark-cropped.png","assets/team-logos/lions.png","assets/team-logos/turtles.png","assets/updated-field.png","assets/win-animation/claw-slash-1.png","assets/win-animation/claw-slash-2.png","assets/win-animation/claw-slash-3.png","assets/win-animation/gold-spark-texture.png","assets/win-animation/lion-win-logo.png","bracket-engine.js","club-content.js","club-finance.js","club-league.js","club-roster.js","club-schedule.js","club-score.js","clubhouse.js","content-images.js","content-publishing.js","data/league-standings-cache.js","data/league-standings.json","data/naba-rosters-cache.js","data/naba-rosters.json","db.js","dexie.min.js","favicon.ico","finance-journal.js","opponent-cache.js","pregame.js","styles/v8/pregame.css","features/ASSET_3.webp","features/ASSET_5.webp","features/GALLERY_BACK.webp","features/GALLERY_FRONT.webp","features/GALLERY_SIDE.webp","features/ROAD_FIELD.webp","features/model.js","features/view.css","features/view.js","game-day.js","icon-192.png","icon-512.png","staff.html","league-branding.js","league-directory.js","lions-logo.png","lions-watermark.png","manifest.json","matchup-images.js","mobile-statistics.js","new-lion.png","offseason.js","player-profile.js","public-analytics.js","public-archive.js","public-batting.js","public-box-score.js","public-bracket.js","public-media.js","public-news.js","public-pitching.js","public-roster.js","public-schedule.js","public-spray.js","public-standings.js","public-stats.js","roster-data.js","season-control.js","spray-field.js","storage.js","styles.css","styles/v8/archive.css","styles/v8/batting.css","styles/v8/box-score.css","styles/v8/bracket.css","styles/v8/club-content.css","styles/v8/club-finance.css","styles/v8/club-league.css","styles/v8/club-roster.css","styles/v8/club-schedule.css","styles/v8/club-score.css","styles/v8/clubhouse.css","styles/v8/fonts.css","styles/v8/foundation.css","styles/v8/game-day.css","styles/v8/media.css","styles/v8/mobile-statistics.css","styles/v8/navigation.css","styles/v8/news.css","styles/v8/offseason.css","styles/v8/roster.css","styles/v8/schedule.css","styles/v8/season-control.css","styles/v8/spray.css","styles/v8/standings.css","styles/v8/statistics.css","styles/v8/tokens.css","supabase-config.js","supabase-storage.js","venue-directory.js","qa-entry.js","core/art.js","core/fonts/anybody.ttf","core/fonts/anybody.txt","core/fonts/exo2.ttf","core/fonts/exo2.txt","core/fonts/racingsansone.ttf","core/fonts/racingsansone.txt","core/games.js","core/studio.css","core/studio.js","core/zip.js","case/preview.js","case/preview.css","case/read.js","case/champion.js","case/champion.css"];
// Included only by league-qa.cjs. Cross-origin access is restricted to immutable QA marks.
async function leagueLogo(request){
  const cache=await caches.open(name+".media"),cached=await cache.match(request);
  if(cached)return cached;
  const response=await fetch(request.url,{credentials:"omit",redirect:"error"});
  if(response.ok&&/^image\/(png|webp)/.test(response.headers.get("Content-Type")||"")){
    const data=await response.clone().arrayBuffer();
    if(data.byteLength<=500000){
      await cache.put(request,response.clone());
      const keys=await cache.keys();
      for(const old of keys.slice(0,Math.max(0,keys.length-20)))await cache.delete(old);
    }
  }
  return response;
}

// Constants are injected by the QA packager.
if(self.registration.scope!==BASE)throw Error("Incorrect QA scope");
const name="oakmont.staff434."+BUILD+".joint2";
const shell=new URL("staff.html",BASE).href;
const assets=new Set(['staff.html',...FILES.filter(p=>!['staff.html','404.html','favicon.ico','manifest.json'].includes(p)&&!p.startsWith('assets/icons/')).map(p=>'club434/'+p),'club434/staff-access.js'].map(p=>new URL(p,BASE).href));
self.addEventListener("install",e=>e.waitUntil(caches.open(name).then(cache=>
  cache.addAll([...assets].map(url=>new Request(url,{cache:"reload",redirect:"error"}))))));
// Wait for old tabs. Preserve unscoped legacy caches and every sibling project.
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()){
    const owned=/^oakmont\.staff434\.build-(\d+)(?:\.media)?$/.exec(key);
    if((owned&&Number(owned[1])<Number(BUILD.slice(6)))||key==="oakmont.staff434.build-434"||key==="oakmont.staff434.build-434.media")await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const r=e.request,url=new URL(r.url);
  if(url.hostname.endsWith(".supabase.co")){
    if(url.origin!==QA){e.respondWith(Response.error());return}
    if(r.method==="GET"&&url.pathname.startsWith("/storage/v1/object/public/league-logos-019/"))
      e.respondWith(leagueLogo(r));
    return;
  }
  if(r.method!=="GET"||!url.href.startsWith(BASE))return;
  const nav=r.mode==="navigate"; if(nav&&url.pathname!=="/staff.html")return; if(url.pathname.startsWith("/r15/"))return;
  url.searchParams.delete("v");
  if(!nav&&!assets.has(url.href))return;
  if(nav){e.respondWith(fetch(r,{cache:"no-store"}).catch(()=>new Response("Reconnect to sign in to Clubhouse.",{status:503})));return}
  e.respondWith((async()=>{
    try{
      const res=await fetch(r,{redirect:"error"});
      if(res.ok)return res;
    }catch{}
    const cache=await caches.open(name);
    return (await cache.match(nav&&url.href!==BASE+"identity/fan.html"?shell:url.href))||Response.error();
  })());
});
