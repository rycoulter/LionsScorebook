// The editor never receives database credentials. Hosting must independently authenticate every request.
let closingDesk=false;function lockEditor(){if(closingDesk)return;closingDesk=true;
 window.editorVerified=false
 document.body.replaceChildren(document.createTextNode('Please return to staff sign-in.'))
 location.replace('/staff.html')
}
async function editorSession(){
 const r=await pressRequest('/private/editor/session',{redirect:'error',cache:'no-store',credentials:'same-origin'})
 if(r.status!==200||!r.headers.get('cache-control')?.includes('no-store')||!r.headers.get('content-type')?.startsWith('application/json'))throw Error()
 const session=await r.json()
 if(session.admin!==true||typeof session.email!=="string"||!session.email.trim()||typeof session.actor!=="string"||!session.actor.trim()||!Number.isSafeInteger(session.expires)||session.expires<=Date.now())throw Error()
 return session
}
const bridge=window.ScorebookSupabaseStorage
bridge.getClient=()=>null
bridge.isReady=()=>false
addEventListener('load',async()=>{
 if(privateDesk){
  try{
   const user=await editorSession()
   const check=async()=>{const u=await editorSession();if(u.actor!==user.actor||u.email!==user.email)throw Error();return u}
   bridge.getClient=()=>({auth:{getUser:async()=>({data:{user:await check()}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})
   bridge.isAdminEmail=async email=>({data:(await check()).email===email})
   window.editorVerified=true;supabaseAdminEmail=user.email;accessMode='admin'
   clubhouse.access()
   const back=document.createElement('a')
   back.textContent='Back to Clubhouse'
   back.href='/staff.html'
   back.style.cssText='display:block;padding:14px;color:#fff;background:#03162d'
   document.body.prepend(back)
   addEventListener('pageshow',ev=>{if(ev.persisted)location.reload()})
   addEventListener('offline',lockEditor)
   addEventListener('focus',()=>check().catch(lockEditor))
   addEventListener('pagehide',()=>{window.editorVerified=false;document.body.replaceChildren()})
   setInterval(()=>check().catch(lockEditor),15000)
  }catch{lockEditor()}
  return
 }
 try{
  const r=await fetch(lionsBase+'lions-public/season',{credentials:'omit',redirect:'error',cache:'no-store'})
  if(!r.ok||!r.headers.get('cache-control')?.includes('no-store'))throw Error()
  const feed=await r.json()
  if(feed.schema!==1||feed.published!==true||!Array.isArray(feed.results))throw Error()
  const ids=new Set()
  const games=feed.results.map(g=>{
   if(!g.id||typeof g.id!=='string'||ids.has(g.id)||!['home','away'].includes(g.side)||!g.opponent?.trim()||g.status!=='final'||!/^2026-\d\d-\d\d$/.test(g.date)||new Date(g.date).toISOString().slice(0,10)!==g.date||
     ![g.lions,g.visitor].every(n=>Number.isSafeInteger(n)&&n>=0)||typeof g.postseason!=='boolean')throw Error()
   ids.add(g.id)
   const game=createGame({id:g.id,opponent:g.opponent,date:g.date,lionsSide:g.side,status:'final'})
   game.status='final';game.score={lions:g.lions,opponent:g.visitor};game.gameType=g.postseason?'postseason':'regular'
   return game
  })
  state.games=games
  if(currentView==='home')renderHome()
 }catch{ /* leave unavailable */ }
})



