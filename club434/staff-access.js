;(async()=>{
 const lock=()=>{document.body.removeAttribute('data-starting');document.body.innerHTML="<main id=\"lionsGate\"><div class=\"entry-grid\"><div class=\"brand\"><img src=\"assets/branding/2027/lions-head.svg\" alt=\"\"><strong class=\"team\">Oakmont Lions</strong><div class=\"sport\">Baseball</div></div><section class=\"access\" aria-labelledby=\"gateTitle\"><div class=\"tag\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3M12 15v2\"/></svg>Team staff</div><h1 id=\"gateTitle\">Clubhouse sign in</h1><form method=\"post\"><label for=\"gateEmail\">Email address</label><input id=\"gateEmail\" type=\"email\" required autocomplete=\"username\" autocapitalize=\"none\" spellcheck=\"false\" placeholder=\"you@example.com\"><label for=\"gatePassword\">Password</label><div class=\"pwd\"><input id=\"gatePassword\" type=\"password\" required autocomplete=\"current-password\" placeholder=\"Enter your password\"><button class=\"eye\" type=\"button\" aria-label=\"Show password\" aria-pressed=\"false\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M2 12Q12 -3 22 12Q12 27 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M3 3L21 21\"/></svg></button></div><button type=\"submit\">Sign in <svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M4 12H20M13 5L20 12L13 19\"/></svg></button><p role=\"status\" aria-live=\"polite\"></p></form><div class=\"return\"><a href=\"/\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M4 12H20M11 5L4 12L11 19\"/></svg>View public homepage</a></div></section></div></main>"}
 try{
 if(location.origin!=='https://www.oakmontlions.com'||location.pathname!=='/staff.html'||window.top!==window||ScorebookSupabase.environment!=='prod')throw Error()
 const api=window.ScorebookSupabaseStorage,client=api.getClient()
 const verify=async()=>{
 const u=(await client.auth.getUser()).data.user
 if(!u?.email)return false
 const r=await api.isAdminEmail(u.email)
 return !r.error&&r.data===true
 }
 if(!await verify()){
 lock()
 const form=document.querySelector('main form')
 const eye=form.querySelector('.eye');eye.onclick=()=>{const p=form.querySelector('#gatePassword'),show=p.type==='password';p.type=show?'text':'password';eye.setAttribute('aria-pressed',String(show));eye.setAttribute('aria-label',show?'Hide password':'Show password')}
 form.onsubmit=async e=>{
 e.preventDefault()
 const [email,password]=form.querySelectorAll('input'),btn=form.querySelector('[type=submit]');if(btn.disabled)return;form.querySelector('[role=status]').textContent=''
 btn.disabled=true
 try{
 const r=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value})
 if(r.error||!await verify())throw Error()
 location.replace('/staff.html')
 }catch{password.value='';form.querySelector('[role=status]').textContent='Staff access unavailable.'}
 finally{btn.disabled=false}
 }
 return
 }
 client.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'){dispatchEvent(new Event('staff-exit'));location.replace('/')}})
 const app=document.createElement('script');app.src='/club434/app.js?v=private434-edits-1';app.addEventListener("load",mountShared,{once:true});document.body.append(app)
 }catch{lock();document.querySelector('main form').replaceWith('Staff access unavailable.')}

function mountShared(){
 const home=document.querySelector('#homeView'),mode=document.querySelector('#homeMode'),box=document.querySelector('#sharedHome')
 if(!home||!mode||!box)return
 const [fan,desk]=mode.querySelectorAll('button')
 const css=document.createElement('link')
 css.rel='stylesheet';css.href='/r15/features/view.css';document.head.append(css)
 const base='https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/lions-public/'
 const ids=['oakmont-2027-identity','oakmont-2027-season'],file=new URL('launch-stories',base),when=0
 let highest=0,last='',published=[],seq=0,timer,exited=false,controller,cache,until=0,markup=''
 const escapeHtml=s=>{const t=document.createElement('div');t.textContent=s;return t.innerHTML.replaceAll('"','&quot;').replaceAll("'","&#39;")}
 // Bodies stay inert. Only the public reader displays them.
 const sanitizeNewsBodyHtml=escapeHtml
 const seasonRecord=games=>games.reduce((r,g)=>{
   r.runsFor+=g.lions;r.runsAgainst+=g.visitor
   r[g.lions>g.visitor?'wins':g.lions<g.visitor?'losses':'ties']++
   return r
 },{wins:0,losses:0,ties:0,runsFor:0,runsAgainst:0})
 const rewindStanding=()=>null,formatWinPctDisplay=n=>n.toFixed(3).replace(/^0/,''),inlineChevronIcon=()=>'→'
 function launchMast(normal) {
  const [a,b]=published || [];
  if(!a || !b)return normal;
  const read = x=>`<button type="button" class="hf-gold" data-public-story="${escapeHtml(x.id)}" aria-label="Read the story: ${escapeHtml(x.title)}">Read the story →</button>`;
  const parts=a.title.match(/^(.+?[.!?])\s+(.+)$/);
  const headline=parts?escapeHtml(parts[1])+" <br><em>"+escapeHtml(parts[2])+"</em>":escapeHtml(a.title);
  return `<section class="v8-wrap hf-home" aria-label="Featured stories"><div class="hf-pair">
    <div class="hf-main hf-story"><img class="hf-logo" src="${escapeHtml(a.imageUrl)}" alt="">
      <div class="hf-copy"><small>Featured story · Oakmont Lions</small>
        <h1 class="v8-title">${headline}</h1>
        <p>${escapeHtml(a.summary)}</p>${read(a)}</div></div>
    <div class="hf-card"><img src="${escapeHtml(b.imageUrl)}" alt="">
      <div><small>Club news${b.imageUrl==="features/ASSET_5.webp"?" · 2026 photo":""}</small><h2>${escapeHtml(b.title)}</h2>
        <p>${escapeHtml(b.summary)}</p>${read(b)}</div></div></div></section>`;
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
      <button type="button" class="oh-link" data-public-stats data-season="${season}">Season snapshot ${inlineChevronIcon("right")}</button>`
      : `<p class="oh-status" role="status" data-state="${publicHistoryStatus}">${message}</p>`}
  </div></section>`;
}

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
      return Object.freeze({pin,revision:a.revision,feature,id:a.id,title:a.title.trim(),summary:a.summary.trim(),bodyHtml,status:'published',
        date:'2027-01-01',createdAt:new Date(when).toISOString(),imageUrl})
    }))
    return parsed.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))
  }

 const active=()=>!exited&&!box.hidden&&!document.hidden&&navigator.onLine&&home.classList.contains('is-visible')&&!document.querySelector('#club[open]')
 function cancel(){
   ++seq;controller?.abort();clearTimeout(timer)
 }
 function reset(){
   cancel();published=[];cache=null;until=0;markup='';box.replaceChildren()
 }
 function message(text){
   const p=document.createElement('p');p.className='publicMessage';p.role='status';p.textContent=text;box.replaceChildren(p);markup=''
 }
 async function get(url,signal){
   const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal})
   if(res.status!==200)throw Error()
   if(url==='/clubhouse-ready.txt'){
     if((await res.text()).trim()!=='oakmont-full434-reviewed-v1')throw Error()
     return
   }
   if(!res.headers.get('cache-control')?.split(',').some(x=>x.trim().toLowerCase()==='no-store')||!/^application\/json\b/i.test(res.headers.get('content-type')))throw Error()
   const raw=await res.text()
   if(url===file&&raw.length>262144)throw Error()
   return JSON.parse(raw)
 }
 function finals(data){
   const rows=data.results
   if(data.schema!==2||data.published!==true||data.pages?.season!==2026||data.pages.revision!==data.revision||!Number.isSafeInteger(data.revision)||!Array.isArray(rows)||rows.length!==28||new Set(rows.map(x=>x.id)).size!==28)throw Error()
   if(!rows.every(x=>typeof x.id==='string'&&x.id&&x.status==='final'&&/^2026-\d\d-\d\d$/.test(x.date)&&[x.lions,x.visitor].every(n=>Number.isInteger(n)&&n>=0&&n<1000)))throw Error()
   return rows.map(({lions,visitor})=>({lions,visitor}))
 }
 async function refresh(){
   cancel()
   if(!active()){reset();if(!box.hidden&&!navigator.onLine)message('Reconnect to view the public homepage.');return}
   if(!markup)message('Loading the public homepage…')
   const ticket=seq
   controller=new AbortController()
   const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8500)])
   try{
     await get('/clubhouse-ready.txt',signal)
     if((await get(base+'ready',signal)).release!=='full434-1')throw Error()
     const [feed,rows]=await Promise.all([get(file,signal),cache&&Date.now()<until?cache:get(base+'season',signal).then(finals)])
     const next=await parse(feed),key=JSON.stringify(next.map(x=>x.pin))
     await get('/clubhouse-ready.txt',signal)
     if(ticket!==seq||!active())return
     if(feed.revision===highest&&last!==key)throw Error()
     highest=feed.revision;last=key;published=next
     if(cache!==rows){cache=rows;until=Date.now()+110000}
     const html=launchMast('')+rewindStrip('2026',rows,'')
     if(markup!==html){box.innerHTML=html;markup=html}
   }catch{if(ticket===seq){published=[];cache=null;message('Public homepage unavailable. You can still open the staff dashboard.')}}
   finally{if(ticket===seq&&active())timer=setTimeout(refresh,30000)}
 }
 box.addEventListener('click',e=>{
   const button=e.target.closest('button')
   if(!button||!active())return
   e.stopPropagation()
   const id=button.dataset.publicStory
   if(id&&!published.some(x=>x.id===id))return
   window.open(id?'/news?article='+encodeURIComponent(id):'/stats?season=2026','_blank','noopener,noreferrer')
 })
 function select(on){
   home.toggleAttribute('data-shared',on);box.hidden=!on
   fan.setAttribute('aria-pressed',String(on));desk.setAttribute('aria-pressed',String(!on));refresh()
 }
 fan.onclick=()=>select(true);desk.onclick=()=>select(false)
 const obs=new MutationObserver(refresh)
 obs.observe(home,{attributes:true,attributeFilter:['class']})
 const club=document.querySelector('#club')
 if(club)obs.observe(club,{attributes:true,attributeFilter:['open']})
 for(const name of ['focus','pageshow','offline','online'])addEventListener(name,refresh)
 document.addEventListener('visibilitychange',refresh)
 addEventListener('pagehide',reset)
 addEventListener('staff-exit',()=>{exited=true;obs.disconnect();reset()})
 mode.hidden=false;select(true)
}
})()