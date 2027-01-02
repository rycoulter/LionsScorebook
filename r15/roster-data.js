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
