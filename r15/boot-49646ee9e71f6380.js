// ---- connect.js
const lionsBase='https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/'
const editorRoute=false
if(!editorRoute){
 const from=new URLSearchParams(location.search).get('from')||'/'
 const url=new URL(from,location.origin)
 if(url.origin!==location.origin||url.pathname.startsWith('/r15')||url.pathname==='/staff.html'||!/^\/(?:index\.html|[a-z0-9-]+(?:\/[a-z0-9-]+)*)?\/?$/i.test(url.pathname)||/^\/(?:staff|r15|editor)(?:\/|$)/i.test(url.pathname))url.href=location.origin+'/'
 history.replaceState(null,'',url.pathname+url.search+url.hash)
}
async function pressRequest(path,options={}){
 if(!editorRoute||!/^\/(?:private\/editor\/(?:session|save|read)|media\/(?:library|private\/[a-z0-9-]+\/display))$/.test(path))throw Error('Unsupported request')
 const config=window.ScorebookSupabase
 if(config?.environment!=='prod'||new URL(config.url).origin!==new URL(lionsBase).origin)throw Error('Configuration mismatch')
 const {data:{session}}=await config.getClient().auth.getSession()
 if(!session?.access_token||!Number.isFinite(session.expires_at)||session.expires_at*1000<=Date.now())throw Error('Sign in again')
 if(path==='/media/library')options={method:'GET'}
 const headers=new Headers(options.headers)
 headers.set('Authorization','Bearer '+session.access_token)
 if(path==='/private/editor/save'){
  const body=JSON.parse(options.body)
  body.command=crypto.randomUUID()
  options={...options,body:JSON.stringify(body)}
 }
 const send=()=>fetch(lionsBase+'lions-editor'+path,{...options,headers,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
 let r
 try{r=await send()}catch(err){
  if(path!=='/private/editor/save'||!navigator.onLine)throw err
  const again=(await config.getClient().auth.getSession()).data?.session
  if(!again||again.access_token!==session.access_token||session.expires_at*1000<=Date.now())throw err
  r=await send()
 }
 if([401,403].includes(r.status))lockEditor()
 return r
}


;
// ---- entry.js
const qaHomePreview=Object.freeze({phase:()=>'',projection:x=>x,render(){},sync(){}})
if(location.origin!=='https://www.oakmontlions.com')throw Error('Wrong origin')
const privateDesk=false

;
// Public browser guard. Service independently enforces the launch time and release pin.
window.launchCheck=(async()=>{
 const start=0 // authority is the live release response and marker
 const get=async path=>{
  const r=await fetch(path,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4500)})
  if(r.status!==200)throw Error()
  return r
 }
 const marker=async()=>{if((await(await get('/clubhouse-ready.txt')).text()).trim()!=='oakmont-full434-reviewed-v1')throw Error()}
 try{
  if(window!==top||location.origin!=='https://www.oakmontlions.com'||Date.now()<start)throw Error()
  await marker()
  const r=await get(lionsBase+'lions-public/ready')
  if(!r.headers.get('cache-control')?.includes('no-store')||(await r.json()).release!=='full434-1')throw Error()
  await marker()
  if(Date.now()<start)throw Error()
  return true
 }catch{return false}
})()
addEventListener('DOMContentLoaded',async()=>{
 if(!await launchCheck){location.replace('/?lions-hold=1');return}
 const script=document.createElement('script')
 script.src='/r15/identity/visitor.js'
 script.onload=()=>document.documentElement.removeAttribute('data-release-hold')
 script.onerror=()=>location.replace('/?lions-hold=1')
 document.head.append(script)
},{once:true})

;
// ---- book26.js
const book26=(()=>{
 let started=false
 function clock(on){
  if(on!==true||started)return false
  started=true
  return true
 }
 function season(games,phase){
  const played=games.some(g=>/^2027-/.test(g.date)&&['active','live','in-progress','final','completed'].includes(g.status))
  return started||played||(phase?.yr===2027&&['regular','completed'].includes(phase.phase))?'2027':'2026'
 }
 const keys={"bat": ["ab", "bb", "cs", "doubles", "dp", "errors", "fc", "fo", "go", "h", "hbp", "hr", "k", "lo", "po", "rbi", "rispAB", "rispH", "roe", "runs", "sac", "sb", "singles", "triples"], "pitch": ["batters", "decision", "earnedRuns", "outs", "sv", "balls", "strikes", "pitches", "h", "hr", "bb", "k", "hbp", "runs"]}
 function load(game,line,players){
  const need=v=>{if(!v)throw Error('Scorebook data unavailable')}
  const number=n=>Number.isSafeInteger(n)&&n>=0&&n<=999
  const point=(x,y)=>[x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
  for(const kind of ['bat','pitch']){
   const edits={}
   for(const [id,[values,marks]] of Object.entries(line[kind])){
    need(players.has(id)&&values.length===keys[kind].length)
    const stats={}
    keys[kind].forEach((k,i)=>{
     const v=values[i]
     if(v===null){need(['rispAB','rispH','sv'].includes(k));return}
     need(k==='decision'?['win','loss','noDecision',''].includes(v):number(v))
     stats[k]=v
    })
    edits[id]={playerId:id,gameId:game.id,stats,sprays:marks.map(([x,y,result],i)=>{
     need(kind==='bat'&&point(x,y)&&['1B','2B','3B','HR','FO','GO','LO','SAC'].includes(result))
     return {x,y,result,id:game.id+'-'+id+'-'+i}
    })}
   }
   game[kind==='bat'?'hittingStatEdits':'pitchingStatEdits']=edits
  }
  game.events=line.plays.map(([scope,playerId,pitcherId,result,inning,outsBefore,outsAfter,rbi,runs,hasRISP,errorOnPlay,x,y,steps,pitches],i)=>{
   const bat=scope==='offense'
   need((bat||scope==='defense')&&players.has(bat?playerId:pitcherId)&&[inning,outsBefore,outsAfter,rbi,runs].every(number))
   need(bat?(!game.hittingStatEdits[playerId]||result==='creditOnly'):!game.pitchingStatEdits[pitcherId])
   need(['GO','K','FO','1B','BB','SB','2B','ROE','FC','SAC','3B','PO','creditOnly'].includes(result))
   const runnerAdvancements=(steps||[]).map(([runnerId,from,to,out,remove])=>{
    need(!bat||players.has(runnerId)&&!game.hittingStatEdits[runnerId])
    return {runnerId,from,to,out,remove}
   })
   return {id:game.id+'-event-'+i,gameId:game.id,scope,playerId,pitcherId,result,inning,outsBefore,outsAfter,rbi,runs,hasRISP,errorOnPlay,
    spray:bat&&point(x,y)?{x,y,zone:sprayZone(x,y)}:null,runnerAdvancements,
    pitches:(pitches||[]).map(([id,type])=>{need(players.has(id)&&!game.pitchingStatEdits[id]);return {pitcherId:id,type}})}
  })
  game.scorebook26=true
  game.publicDetailsHeld=false
 }
 return {load,clock,season}
})()

;
// ---- projection.js
// Corrections are transient and never become scoring inputs.
const inningView=(()=>{
 let active=[],epoch=0,high=0,last='',season=0,end=0,wall=0,timer
 const ok=x=>{if(!x)throw Error('unavailable')}
 const fresh=()=>performance.now()<end&&Date.now()<wall&&!document.hidden&&navigator.onLine
 const eligible=(g,r)=>g&&g.id===r.id&&g.status==='final'&&g.date===r.date&&g.opponent===r.opponent&&g.gameType===r.phase&&
   g.lionsSide===r.side&&g.score?.lions===r.final[0]&&g.score?.opponent===r.final[1]&&
   !g.private&&!g.isPrivate&&g.visibility!=='private'&&g.published!==false&&!g.cancelledAt&&!g.canceledAt&&!g.reopened&&!g.unconfirmed&&
   g.confirmed!==false&&!g.disputed&&!g.disputedAt&&!g.dispute&&!g.scoreDisputed&&!g.manualRecord
 function matches(rows){
  return publicHistoryStatus==='ready'&&!isAdminMode()&&rows.every(r=>{
    const found=state.games.filter(g=>g.id===r.id)
    return found.length===1&&eligible(found[0],r)
  })
 }
 function repaint(){
  if(isAdminMode())return
  if(currentView==='boxscore')renderBoxScore()
  if(currentView==='games'&&document.querySelector('.pg-body'))renderGames()
 }
 function drop(){
  clearTimeout(timer)
  const old=active.length
  active=[];end=wall=0
  if(old)repaint()
 }
 function stop(){++epoch;drop()}
 function bind(revision){
  if(season!==revision){season=revision;stop()}
  if(season)refresh()
 }
 async function refresh(){
  if(!season||document.hidden||!navigator.onLine||publicHistoryStatus!=='ready'||isAdminMode()){stop();return}
  const seq=++epoch,start=performance.now(),now=Date.now()
  try{
   const nonce=crypto.randomUUID()
   const reply=await fetch(lionsBase+'lions-public/innings/'+nonce,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)})
   ok(reply.status===200&&/(^|,\s*)no-store(,|$)/i.test(reply.headers.get('cache-control')||''))
   const d=await reply.json()
   if(seq!==epoch)return
   ok(d.nonce===nonce&&d.season===season&&Number.isSafeInteger(d.generation)&&d.generation>0&&d.generation>=high)
   ok(Array.isArray(d.rows)&&[0,14].includes(d.rows.length)&&new Set(d.rows.map(r=>r.id)).size===d.rows.length)
   const serial=JSON.stringify([season,d.rows])
   ok(d.generation!==high||serial===last)
   for(const r of d.rows){
    ok(Object.keys(r).sort().join(',')==='date,final,id,lines,opponent,phase,side'&&['home','away'].includes(r.side)&&['regular','postseason'].includes(r.phase))
    ok(Array.isArray(r.lines)&&r.lines.length===2&&Array.isArray(r.final)&&r.final.length===2)
    const home=r.side==='home'?0:1
    for(const [k,line] of r.lines.entries()){
     ok(Array.isArray(line)&&line.length===7&&line.every((v,i)=>v==='X'?i===6&&k===home&&r.final[k]>r.final[1-k]:Number.isSafeInteger(v)&&v>=0&&v<=99))
     ok(line.reduce((a,b)=>a+(b==='X'?0:b),0)===r.final[k])
    }
   }
   ok(matches(d.rows)&&!document.hidden&&navigator.onLine&&performance.now()-start<5000&&Date.now()-now<5000)
   const changed=serial!==last||active.length!==d.rows.length
   high=d.generation;last=serial;active=d.rows
   end=start+45000;wall=now+45000
   clearTimeout(timer);timer=setTimeout(stop,Math.max(0,end-performance.now()))
   if(changed)repaint()
  }catch{if(seq===epoch)stop()}
 }
 function line(g){
  const r=active.find(r=>r.id===g.id)
  if(!r||!fresh()||!matches(active)||!eligible(g,r))return null
  return {lions:r.lines[0].slice(),opponent:r.lines[1].slice()}
 }
 addEventListener('pagehide',stop)
 addEventListener('offline',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 setInterval(()=>{if(season)refresh()},30000)
 return {bind,line}
})()


// Public release only. Refresh as one approved snapshot, never use staff storage.
window.launchAlbums=null
window.launchRoster=null
;(()=>{
 let epoch=0,high=0,last='',loaded=false
 const waiting=on=>document.documentElement.toggleAttribute('data-season-pending',on)
 waiting(true)
 const requireValue=b=>{if(!b)throw Error('release unavailable')}
  let edition=0,catalogHash='',shown=false
 async function catalog(token){
  try{
   const r=await fetch(lionsBase+'club434-media/catalog',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(7000)})
   requireValue(r.ok&&r.headers.get('cache-control')?.includes('no-store'))
   const c=await r.json(),encoded=JSON.stringify(c)
   requireValue(Number.isSafeInteger(c.revision)&&c.revision>=edition&&(c.revision!==edition||encoded===catalogHash))
   for(const list of [c.news,c.clips,c.galleries])requireValue(Array.isArray(list)&&new Set(list.map(a=>a.id)).size===list.length&&list.every(a=>typeof a.title==='string'&&typeof a.id==='string'&&!a.id.startsWith('oakmont-2027-')))
   requireValue([...c.news,...c.clips].every(v=>/^club434-[a-z0-9-]{5,70}$/.test(v.id)))
   requireValue(c.clips.every(v=>/^[a-zA-Z0-9_-]{11}$/.test(v.youtubeVideoId)))
   requireValue(c.news.every(v=>!v.cover||/^[a-f0-9-]{36}$/.test(v.cover)))
   if(token!==epoch)return null
   edition=c.revision;catalogHash=encoded
   return {...c,started27:r.headers.get("X-Stats-Season")==="2027"}
  }catch{return null}
 }
 function apply(data,c){
  const x=data.pages
  requireValue(data.schema===2&&data.published===true&&x.season===2026&&x.schedule==='unpublished'&&x.revision===data.revision&&Number.isSafeInteger(x.revision)&&x.revision>=high)
  const clockChanged=book26.clock(c?.started27)
  const snapshot=JSON.stringify(data)
  if(high===x.revision){requireValue(snapshot===last);if(!clockChanged&&loaded&&shown===(c?.revision||0)){inningView.bind(high);return}}
  const roster=x.roster.map(p=>({...p}))
  const players=new Map(roster.map(p=>[p.id,p]))
  requireValue(players.size===roster.length&&roster.length>0&&roster.every(p=>p.active===true&&/^p-[a-z0-9-]{8,56}$/.test(p.id)))
  const games=data.results.map(g=>{
   const d=x.details.find(row=>row.id===g.id)
   requireValue(d&&(d.availability==='final-only'||d.batting.length&&d.pitching.length)&&g.status==='final')
   const game=createGame({id:g.id,opponent:g.opponent,date:g.date,lionsSide:g.side,status:'final',gameType:g.postseason?'postseason':'regular'})
   game.score={lions:g.lions,opponent:g.visitor,home:g.side==='home'?g.lions:g.visitor,away:g.side==='away'?g.lions:g.visitor}
   if(d.availability==='final-only'){
    requireValue(Object.keys(d).length===3&&['home','away'].includes(g.side))
    game.publicDetailsHeld=true
    if(d.line!==null){
     requireValue(Object.keys(d.line).length===2)
     game.confirmedLineFrames=7
     game.boxScoreLineEdits=Object.fromEntries(['lions','opponent'].map(k=>{
      const a=d.line[k]
      requireValue(Array.isArray(a)&&a.length===7&&a.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=99)&&a.reduce((s,n)=>s+n,0)===game.score[k])
      return [k,{runs:game.score[k],runsByInning:Object.fromEntries(a.map((n,i)=>[i+1,n]))}]
     }))
    }
    if(data.scorebook26&&data.revision===1)book26.load(game,data.scorebook26[g.id],players)
    return game
   }
   game.hittingStatEdits=Object.fromEntries(d.batting.map(b=>{
    requireValue(players.has(b.id))
    return [b.id,normalizeHittingStatEdit({stats:b.stats,sprays:b.sprays.map((s,i)=>({...s,id:g.id+'-'+b.id+'-'+i}))},b.id,game)]
   }))
   game.pitchingStatEdits=Object.fromEntries(d.pitching.map(b=>{
    requireValue(players.has(b.id))
    return [b.id,normalizePitchingStatEdit({stats:{...b.stats,decision:({W:'win',L:'loss',ND:'noDecision'})[b.decision]||''}},b.id,game)]
   }))
   const frames=d.lions.innings.length
   requireValue(frames>0&&frames<=99&&frames===d.opponent.innings.length&&['home','away'].includes(g.side))
   const home=g.side==='home'?'lions':'opponent'
   game.confirmedLineFrames=frames
   for(const key of ['lions','opponent']){
    const values=d[key].innings
    let total=0
    for(const [i,v] of values.entries()){
     if(Number.isSafeInteger(v)&&v>=0&&v<=99){total+=v;continue}
     requireValue(key===home&&i===frames-1&&v?.status==='unplayed'&&v.played===false&&v.outs===null&&v.runs===null&&v.inning===frames&&Object.keys(v).length===5)
     requireValue(key==='lions'?g.lions>g.visitor:g.visitor>g.lions)
     requireValue(d.pitching.reduce((n,p)=>n+p.stats.outs,0)===3*(frames-(key==='opponent'?1:0)))
     game.confirmedUnplayed=key
    }
    requireValue(total===(key==='lions'?g.lions:g.visitor))
   }
   game.boxScoreLineEdits=Object.fromEntries(['lions','opponent'].map(k=>[k,{runs:k==='lions'?g.lions:g.visitor,hits:d[k].hits,errors:d[k].errors,runsByInning:Object.fromEntries(d[k].innings.flatMap((r,i)=>Number.isInteger(r)?[[i+1,r]]:[]))}]))
   return game
  })
  requireValue(games.length>0&&games.length===x.details.length)
  const fresh=c?.news||[],liveVideos=(c?.clips||[]).filter(v=>games.some(g=>g.id===v.gameId))
  requireValue([...x.news,...x.videos].every(v=>!v.id.startsWith('club434-')))
  const combined=[...fresh,...x.news]
  const videos=[...liveVideos,...x.videos]
  const news=normalizeNewsArticles(combined.map(v=>{
   const {id,title,date,summary,bodyHtml}=v
   const row={id,title,date,summary,bodyHtml,createdAt:date+'T12:00:00Z'}
   if(v.cover){
    row.imageUrl=lionsBase+'club434-media/public/'+v.cover+'/display'
    row.thumbnailUrl=lionsBase+'club434-media/public/'+v.cover+'/thumb'
   }
   if(v.art){
    requireValue(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,89}$/.test(id)&&[v.art.cover,v.art.thumb].every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)))
    const route=lionsBase+'lions-public/recap-art/'+id+'/'+x.revision+'/'
    row.imageUrl=route+'cover/'+v.art.cover
    row.thumbnailUrl=route+'thumb/'+v.art.thumb
   }
   return row
  }),games)
  const clips=normalizeHighlights(videos.map(v=>({...v,youtubeUrl:'https://www.youtube.com/watch?v='+v.youtubeVideoId})),games)
  requireValue(news.length===combined.length&&clips.length===videos.length)
  const bracket=x.bracket?normalizePlayoffBracket({title:x.bracket.title,season:'2026',isPublic:true,status:'published',rounds:x.bracket.rounds.map((r,i)=>({id:'release-r'+i,name:r.title,order:i+1,bracketSide:'winners',matchups:r.gameIds.map((gameId,j)=>({id:'release-'+i+'-'+j,linkedGameId:gameId,order:j+1,bracketSide:'winners'}))}))},games):null
  if(loaded&&currentView==='highlights'){publicMedia.leave();document.querySelector('dialog.pg-view[open]')?.close()}
  Object.assign(state,{roster,games,highlights:clips,newsArticles:news,playoffBracket:bracket||{season:'2026',status:'draft',isPublic:false,rounds:[]}})
  window.launchRoster=roster
  window.launchAlbums=[...x.galleries,...(c?.galleries||[]).map(a=>({...a,images:a.images.map(p=>({...p,stream:true}))}))]
  shown=c?.revision||0
  window.ScorebookLeagueStandingsCache=x.standings
  publicHistoryStatus='ready'
  high=x.revision;last=snapshot;loaded=true;inningView.bind(high)
  // renderRoster already mounts the directory. Keep its request alive.
  render()
  waiting(false)
  if(currentView==='home')setTimeout(()=>seasonalReaders.prime(),0)
 }
 function clear(){
  inningView.bind(0)
  ++epoch
  if(document.readyState==="loading"){waiting(false);return}
  if(loaded&&currentView==='highlights'){publicMedia.leave();document.querySelector('dialog.pg-view[open]')?.close()}
  if(currentView==='roster')document.querySelector('#publicRoster')?.replaceChildren()
  loaded=false
  seasonalReaders.invalidate()
  window.launchAlbums=window.launchRoster=window.ScorebookLeagueStandingsCache=null
  Object.assign(state,{roster:[],games:[],highlights:[],newsArticles:[],playoffBracket:{season:'2026',isPublic:false,status:'draft',rounds:[]}})
  publicHistoryStatus='unavailable'
  waiting(false)
  render()
 }
 const mounted=new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}))
 let active=null,checkedAt=-Infinity
 function refresh(){
  if(active?.token===epoch)return active.work
  const token=++epoch
  const work=readSeason(token).finally(()=>{if(active?.token===token)active=null})
  active={token,work}
  return work
 }
 async function readSeason(token){
  if(!loaded&&!document.hidden)waiting(true)
  try{
   if(!await launchCheck||document.hidden||!navigator.onLine||token!==epoch){await mounted;if(token===epoch)clear();return}
   const media=catalog(token)
   const r=await fetch(lionsBase+'lions-public/season',{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)})
   requireValue(r.ok&&r.headers.get('cache-control')?.includes('no-store'))
   const [data,c]=await Promise.all([r.json(),media,mounted])
   if(token===epoch&&!document.hidden){apply(data,c);checkedAt=performance.now()}
  }catch{await mounted;if(token===epoch)clear()}
 }
 refresh()
 addEventListener('pagehide',clear)
 addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 addEventListener('offline',clear)
 addEventListener('online',refresh)
 addEventListener('focus',()=>{if(!loaded||performance.now()-checkedAt>1500)refresh()})
 document.addEventListener('visibilitychange',()=>document.hidden?clear():refresh())
 setInterval(()=>{if(!document.hidden)refresh()},120000)
})()

