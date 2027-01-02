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

