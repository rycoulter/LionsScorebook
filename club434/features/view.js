import M from './model.js?v=build-419'
export function create(valid,signal,key,exitRehearsal,checkStaff){
// Private review is local to this document. No credentials, record or file retained.
const pairFlag=location.origin+location.pathname==='https://www.oakmontlions.com/'&&self===top&&new URLSearchParams(location.search).get('qaCampaign')==='rehearse'&&typeof checkStaff==='function'
const openPairButton=pairFlag?'<button class="hf-gold" data-hf="private434">Review January articles</button>':''
let currentReview
function lockPair(){currentReview?.()}
signal.addEventListener('abort',lockPair,{once:true})
async function privateReview(b){
 if(!pairFlag||!valid()||signal.aborted||!navigator.onLine)return
 lockPair()
 const box=modal(b,'<div class="review434"><small>Private QA &middot; January 15</small><h2>Review launch articles</h2><p>Choose Lions-434.preview from this PC. Use only the eight-group preview key. Never enter a recovery code or staff password here.</p><label>Review file<input type="file" accept=".preview" /></label><label>Preview key<input type="password" autocomplete="off" maxlength="64" spellcheck="false" /></label><button type="button" class="hf-gold">Open private review</button><p role="status"></p></div>')
 box.dataset.review434=''
 box.setAttribute('aria-label','Private article review')
 box.style.cssText='width:min(96vw,1050px);max-width:96vw;max-height:94dvh;overflow:auto;padding:12px;box-sizing:border-box;background:#071627;color:white;border:1px solid #d6a151;border-radius:14px'
 const panel=box.querySelector('.review434'),[file,key]=panel.querySelectorAll('input'),go=panel.querySelector('button'),note=panel.querySelector('[role=status]')
 for(const field of [file,key])field.style.cssText='display:block;width:100%;max-width:460px;min-height:44px;font-size:16px;margin:6px 0 18px'
 const events=new AbortController(),opts={signal:events.signal}
 let stopped=false,packet,timer,checking=false
 const end=Date.now()+600000
 const ok=()=>!stopped&&currentReview===stop&&valid()&&!signal.aborted&&navigator.onLine&&!document.hidden&&box.open&&box.isConnected&&Date.now()<end
 function stop(){
  if(stopped)return
  stopped=true;clearInterval(timer);events.abort();key.value=file.value='';packet=null
  if(currentReview===stop)currentReview=null
  panel.replaceChildren();box.close();box.remove()
 }
 currentReview=stop
 box.addEventListener('close',stop,opts)
 window.addEventListener('pagehide',stop,opts)
 window.addEventListener('offline',stop,opts)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},opts)
 let last=0
 async function revalidate(){
  if(!ok())return false
  try{return await checkStaff()===true&&ok()}catch{return false}
 }
 timer=setInterval(async()=>{
  if(!ok())return stop()
  if(packet&&!checking&&Date.now()-last>30000){
    checking=true;if(!await revalidate())return stop()
    last=Date.now();checking=false
  }
 },500)
 const button=(label,action)=>{
  const t=document.createElement('button');t.type='button';t.textContent=label;t.style.cssText='min-height:44px;margin:5px;padding:9px 14px;background:#d6a151;color:#03162d;border:0;border-radius:7px;font-weight:bold;cursor:pointer'
  t.onclick=()=>{if(!ok())return stop();action()};return t
 }
 function menu(){
  if(!ok())return stop()
  panel.replaceChildren()
  const title=document.createElement('h2');title.textContent='January 15 • Private Home preview';panel.append(title)
  for(const r of packet.stories){
   const card=document.createElement('section');card.style.cssText='border-top:2px solid #d6a151;padding:16px 0;overflow-wrap:anywhere'
   const h=document.createElement('h3'),p=document.createElement('p'),tag=document.createElement('small')
   h.textContent=r.title;p.textContent=r.summary;tag.textContent='Saved title and summary • Press Box revision 3'
   card.append(tag,h,p,button('Proposed layout',()=>read(r,true)),button('Saved draft',()=>read(r,false)));panel.append(card)
  }
  panel.append(button('Lock preview',stop));box.scrollTop=0
 }
 function correctedLayout(r){
 if(r.id!=='oakmont-2027-identity')return r.proposed
 return r.proposed.replace('Club News \u00c2\u00b7 The Oakmont Lions','Club News \u00b7 The Oakmont Lions')
 .replace('2026 \u00c2\u00b7 Regular season + playoffs','2026 \u00b7 Regular season + playoffs')
 .replace('<dd>17\u00e2\u20ac\u201c11</dd>','<dd>17\u201311</dd>')
 .replace('\u00e2\u20ac\u201d The Oakmont Lions','\u2014 The Oakmont Lions')
}
function read(r,proposal){
  if(!ok())return stop()
  const frame=document.createElement('iframe')
  frame.title=r.title+(proposal?' proposed layout':' saved draft')
  frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer'
  frame.style.cssText='display:block;width:100%;height:68dvh;border:none;background:#080f1c'
  const top='<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; font-src data:; style-src &apos;unsafe-inline&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;">'
  const format='<style>body{background:#081426;color:#faf8ed;font:18px/1.6 system-ui;overflow-wrap:anywhere}article{max-width:65ch;margin:auto;padding:1rem}</style>'
  frame.srcdoc=top+(proposal?'<style>'+packet.style+'</style>'+correctedLayout(r):format+'<article><h1>'+esc(r.title)+'</h1>'+r.saved+'</article>')
  const label=document.createElement('p');label.textContent=proposal?'Proposed design • Private review only':'Saved revision 3 • Unchanged'
  panel.replaceChildren(button('Back to articles',menu),button(proposal?'Saved draft':'Proposed layout',()=>read(r,!proposal)),label,frame)
  box.scrollTop=0
 }
 go.onclick=async()=>{
  if(!ok())return stop()
  go.disabled=true;note.textContent='Checking access and review file…'
  let secret=key.value.replace(/[\s-]/g,'');key.value=''
  let raw,clear
  try{
   const f=file.files[0];file.value=''
   if(!f||f.size>7000000||!/^[a-f0-9]{32}$/i.test(secret))throw Error()
   if(!await revalidate())return stop()
   const data=new Uint8Array(await f.arrayBuffer())
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
   if(!ok()||hash!=='eb7bf671ccd4e37cf78826fd8c2138cc43826863f902d1538938c5f052c09be1')throw Error()
   raw=Uint8Array.from(secret.match(/../g),x=>parseInt(x,16));secret=''
   const k=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
   clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:new TextEncoder().encode('Lions-QA434-private')},k,data.slice(12)))
   const dataSet=JSON.parse(new TextDecoder().decode(clear))
   if(dataSet.v!==434||dataSet.stories.length!==2||!['identity','season'].every((v,i)=>{const r=dataSet.stories[i];return r.id==='oakmont-2027-'+v&&r.rev===3&&r.title&&r.summary&&r.saved&&r.proposed}))throw Error()
   if(!await revalidate())return stop()
   packet=dataSet;last=Date.now();menu()
  }catch{if(ok()){note.textContent='Could not open this preview. Check the file and preview key.';go.disabled=false}else stop()}
  finally{secret='';raw?.fill(0);clear?.fill(0)}
 }
}

const {day,wall,labels,news,change,project,spec}=M
const fresh=()=>M.seed(Date.UTC(2032,0,5,17))
let s=fresh(),volatile=false
try{const t=JSON.parse(sessionStorage.getItem(key));if(t?.v===1&&Array.isArray(t.queue)){[t.current,...t.queue].forEach(p=>project(t,p));s=t}}catch{volatile=true}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(k,t,id='',cls='')=>`<button type="button" class="${cls}" data-hf="${k}" data-ref="${esc(id)}">${esc(t)}</button>`
const angle=a=>`<img class="hf-${a}" alt="Uniform concept · ${a}" src="features/GALLERY_${a.toUpperCase()}.webp">`
const angles=['front','back','side']
const choices=a=>angles.map(k=>btn('angle',k,k).replace('<button',`<button aria-pressed="${k===a}"`)).join('')
const story=id=>btn('story','Read the story →',id,'hf-gold')
function countdown(p){
 const n=p.seconds
 if(n==null)return ''
 const values=[Math.floor(n/86400),Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60]
 return '<div class="hf-clock" role="timer" aria-live="off">'+['Days','Hours','Min','Sec'].map((unit,i)=>
  `<span><b>${String(values[i]).padStart(2,'0')}</b><small>${unit}</small></span>`).join('')+'</div>'
}
function feature(p,normal='',view='front'){
 if(p.type==='standard')return normal||'<div class="hf-base">Standard Home · existing season layout</div>'
 const t=p.type,road=['road','week'].includes(t),kit=['uniform','teaser'].includes(t),full=t==='uniform'
 const id=t==='article'?p.primary:'identity',a=news[id]
 const title=road?(t==='week'?'Opening week':p.stage<0?'Road to Opening Day':p.stages[p.stage]):kit?(full?'Built to represent.':p.headline):a[0]
 const desc=road?(p.days===null?'Date to be announced':'First pitch · '+wall(p.target).replace('T',' ')+' ET'):(kit?(full?'2027 uniform concept':p.days+' '+(p.days===1?'day':'days')+' to reveal'):a[1])
 const card=news[p.secondary]
 const other=card?`<div class="hf-card"><img src="features/ASSET_5.webp" alt="2026 Lions"><div><small>Club news · 2026 photo</small><h2>${card[0]}</h2><p>${card[1]}</p>${story(p.secondary)}</div></div>`:
 p.secondary==='season'&&normal.includes('oh-countdown')?normal.slice(normal.indexOf('<aside'),normal.indexOf('</aside>')+8):
 `<div class="hf-card"><div><small>${p.secondary==='season'?'Season':'Opening Day'}</small><h2>${p.secondary==='season'?'Season overview':'First pitch'}</h2><p>${road&&p.target?wall(p.target).replace('T',' ')+' ET':'Schedule pending'}</p>${btn('schedule','View schedule →')}</div></div>`
 return `<div class="hf-pair"><div class="hf-main ${kit?'hf-kit':road?'hf-field':'hf-story'}" style="--light:${p.light};--edge:${10+p.light*56}%">
 ${kit?'<div class="hf-art">'+angle(view)+'</div>':road?'':'<img class="hf-logo" src="assets/branding/2027/lions-head.svg" alt="">'}
 <div class="hf-copy"><small>${road?'Road to Opening Day · Illustrative field':kit?'2027 · Concept artwork':'Featured story · Oakmont Lions'}</small>
 <h1>${esc(title).replace('Same Lion Pride.','<br><em>Same Lion Pride.</em>')}</h1>${road?countdown(p):''}<p>${esc(desc)}</p>
 ${full?'<div class="hf-angles">'+choices(view)+'</div>'+btn('explore','Explore the 2027 uniform →','','hf-gold'):!kit&&!road?story(id):t==='week'?'<p>Matchup pending</p>'+btn('schedule','View schedule →'):''}</div></div>${other}</div>`
}
let fallback=""
const normal=()=>fallback||document.querySelector('.oh-mast:not(.hf-home)')?.outerHTML||''
const home=base=>{fallback=base;const p=project(s);return p.type==='standard'?base:`<section class="v8-wrap hf-home"><small>QA rehearsal · Synthetic · This tab only</small>${exitButton}${openPairButton}${feature(p,base).replace('<h1>','<h1 class="v8-title">')}</section>`}
function modal(button,html){
 const d=document.createElement('dialog')
 d.className='hf-dialog';d.setAttribute('aria-label','Local concept review')
 d.innerHTML=btn('close','Close ×')+html
 document.body.append(d);d.onclose=()=>{d.remove();button.focus()};d.showModal();return d
}
const details=[['Oakmont wordmark','front',50,35],['Collar and piping','front',50,15],['Lion sleeve crest','side',48,34],['Claw pattern','front',61,67],['Back name and number','back',50,32],['Side panel','side',50,68]]
document.addEventListener('click',e=>{
 if(!valid())return
 if(e.target.closest('[data-exit-rehearsal]')){exitRehearsal();return}
 const b=e.target.closest('[data-hf]');if(!b)return
 const k=b.dataset.hf,id=b.dataset.ref,m=b.closest('.hf-main')
 if(k==='private434'){privateReview(b);return}
 if(k==='close')b.closest('dialog').close()
 if(k==='schedule'&&b.closest('.hf-admin,[data-example22]')){modal(b,'<p>Schedule link · opens the existing schedule on Home.</p>');return}
 if(k==='schedule')document.querySelector('a[data-v8-view=games]')?.click()
 if(k==='story'&&news[id])modal(b,`<article><small>Local editorial sample</small><h2>${news[id][0]}</h2><p>${news[id][1]}</p><p>Full story awaiting editorial approval.</p></article>`)
 if(k==='angle'&&m){m.querySelector('.hf-art').innerHTML=angle(id);m.querySelectorAll('[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',x===b))}
 if(k==='explore'&&m){
  const d=modal(b,'<h2>Uniform details</h2><small>Concept crops · illustrative only</small><div class="hf-detail"></div><p aria-live="polite"></p><div class="hf-row">'+details.map(([t],i)=>btn('crop',t,i)).join('')+'</div>')
  let index=angles.indexOf(m.querySelector('[aria-pressed=true]').dataset.ref)
  index=[0,4,2][index]
  function draw(i){
   index=(i+6)%6;const [t,a,x,y]=details[index]
   d.querySelector('.hf-detail').innerHTML=angle(a)
   d.querySelector('img').style.cssText=`transform-origin:${x}% ${y}%;transform:scale(2)`
   d.querySelector('p').textContent=t+' · '+a
   d.querySelectorAll('[data-hf=crop]').forEach((v,j)=>v.setAttribute('aria-pressed',index===j))
  }
  d.onclick=e=>{if(e.target.dataset.hf==='crop')draw(+e.target.dataset.ref)}
  d.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))draw(index+(e.key==='ArrowLeft'?-1:1))}
  draw(index)
 }
},{signal})
function persist(next){
 if(!valid())return
 s=next
 try{sessionStorage.setItem(key,JSON.stringify(s))}catch{volatile=true}
}
function paired(){
 return s.current.type==='teaser'&&s.queue[0]?.type==='uniform'&&s.current.target===s.queue[0].at
}
// Explicit, disposable clock step. Never restore a timer or infer eligibility from a page load.
let pending
function watch(){
 if(pending||!paired())return
 const source=s
 const next=change(source,'advance')
 if(project(next).type!=='uniform')throw Error('Uniform or story unavailable.')
 if(!confirm('Return to Home and advance this tab to the uniform reveal in five seconds?'))return
 const exit=document.querySelector('#clubMenu [data-do=public]')||document.querySelector('nav [data-hf=fan]')
 if(!exit)throw Error('Return to Home unavailable.')
 exit.click()
 pending=setTimeout(()=>{
  pending=null
  if(!valid()||source!==s||!paired())return
  const hero=document.querySelector('.hf-home .hf-kit')
  const visible=hero?.getClientRects().length&&!document.hidden&&!document.querySelector('#club[open],dialog[open]')
  persist(next)
  // Only replace the live hero when its neighboring feature is unchanged.
  if(visible&&source.current.secondary===next.current.secondary){
   const fragment=document.createElement('template')
   fragment.innerHTML=home(fallback)
   const updated=fragment.content.querySelector('.hf-kit')
   hero.replaceWith(updated)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)updated.classList.add('hf-play')
  }else{
   renderHome()
   if(visible&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    document.querySelector('.hf-home .hf-kit')?.classList.add('hf-play')
  }
  document.querySelector('.hf-admin')?.dispatchEvent(new Event('hf-refresh'))
 },5000)
}
const exitButton='<button type="button" data-exit-rehearsal>Exit QA rehearsal</button>'
let draftScene,scene,reviewDraft
function mount(main,review){
 const shell=main.closest(".season11")
 const find=k=>shell?.querySelector("[data-"+k+"22]")
 const box=document.createElement('section')
 box.className='hf-admin';box.id='local-feature-manager';main.append(box)
 const top=main.querySelector('.top22')
 if(top){
  const jump=document.createElement('a')
  jump.href='#local-feature-manager'
  jump.className='hf-jump'
  jump.textContent='Homepage Feature Manager ↓'
  jump.onclick=e=>{
   e.preventDefault()
   const heading=box.querySelector('h2')
   heading.tabIndex=-1
   heading.focus({preventScroll:true})
   heading.scrollIntoView({block:'center'})
  }
  top.after(jump)
 }
 let draft=structuredClone(s.draft),selected='draft',edit='',frame=null,compact=false,play
 const opts=(obj,value)=>Object.entries(obj).map(([k,t])=>`<option value="${k}" ${value===k?'selected':''}>${esc(t)}</option>`).join('')
 const stories=Object.fromEntries(Object.entries(news).map(([k,v])=>[k,v[0]]))
 const when=t=>wall(t).replace('T',' ')+' ET'
 const get=()=>selected==='draft'?draft:selected==='current'?s.current:s.queue.find(x=>x.id===selected)||draft
 const q=a=>box.querySelector(a)
 const summary=p=>p?`${labels[p.type]} · ${when(p.at)} · ${p.type==='standard'?'Default':stories[p.secondary]||p.secondary}`:'No planned transition'
 function paint(msg=''){
 if(shell){
  find("opt").hidden=true
  find("draft").textContent=labels[draft.type]+" · Draft"
  find("story").textContent=(draft.type==="identity"||draft.type==="article"?"Primary · "+stories[draft.primary]+" · ":"")+(draft.type==="standard"?"Season-based Home":"Secondary · "+(stories[draft.secondary]||draft.secondary))
  find("apply").hidden=find("show").hidden=false
  find("time").textContent=[summary(s.current),...s.queue.map(summary)].join("\n")
 }
 const p=get(),road=p.type==='road',timed=['teaser','week','road'].includes(p.type),read=selected!=='draft'
 box.innerHTML=`<small>QA rehearsal · Synthetic · This tab only</small>${exitButton}<h2>Homepage Feature Manager</h2>
 <div class="hf-status"><div><small>Current · Day ${Math.floor((s.now-s.start)/day)}</small><p>${summary(s.current)}</p>${btn('view','View current','current')}</div><div><small>Next transition</small><p>${summary(s.queue[0])}</p>${s.queue.length?btn('advance','Advance to next')+btn('day','Advance one day')+(paired()?btn('watch','Watch reveal on Home · 5s','','hf-gold'):''):''}</div></div>
 <p>Simulated clock · ${when(s.now)} · ${volatile?'Memory only':'Tab session'}</p>
 <div class="hf-row">${btn('view','Draft','draft')+btn('copy','Copy as draft')+btn('standard','Draft standard Home')}</div>
 <div class="hf-columns"><div><h3>${read?selected==='current'?'Current snapshot':'Queued · '+selected:edit?'Editing '+edit:'Draft'}</h3>
 <fieldset ${read?'disabled':''}><label>Primary feature<select name="hero">${opts(labels,p.type)}</select></label>
 ${p.type==='article'?'<label>Featured story<select name="primary">'+opts(stories,p.primary)+'</select></label>':''}
 ${p.type==='teaser'?'<label>Teaser headline<input maxlength="65" name="headline" value="'+esc(p.headline)+'"></label>':''}
 ${p.type!=='standard'?'<label>Secondary card<select name="secondary">'+opts({...stories,opening:'Opening Day',season:'Standard season card'},p.secondary)+'</select></label>':''}
 <label>Start · Eastern<input name="at" type="datetime-local" value="${p.at==null?'':wall(p.at)}"></label>
 ${timed?'<label>Target · Eastern<input name="target" type="datetime-local" value="'+(p.target?wall(p.target):'')+'"></label>':''}
 ${road?p.stages.map((v,i)=>`<label>${i?'Stage '+(i+1):'Opening copy'}<input name="s${i}" value="${esc(v)}"></label>${i?'<label>At days remaining<input name="t'+i+'" type="number" value="'+p.thresholds[i-1]+'"></label>':''}`).join(''):''}
 </fieldset>
 <div class="hf-row">${read?(selected!=='current'?btn('modify','Edit this transition')+btn('cancel','Cancel transition'):''):btn('save','Save draft')+btn('apply','Review now','','hf-gold')+btn(edit?'edit':'queue',edit?'Review reschedule':'Review queue')}</div>
 <p role="status">${esc(msg)}</p></div>
 <div><h3>Fan preview</h3><div class="hf-row">${btn('size',compact?'Desktop fit':'Phone width')+(['uniform','road','teaser'].includes(p.type)?btn('play',p.type==='road'?'Play lighting':'Play reveal')+btn('pause','Pause'):'')}</div>
 ${timed&&p.target?'<label>Preview only · progress<input name="frame" type="range" min="0" max="999" value="'+(frame??0)+'"></label>':''}
 <div class="hf-preview" style="max-width:${compact?'390px':'100%'}"></div></div></div>
 <h3>Planned transitions</h3>${s.queue.map(x=>`<div class="hf-item">${btn('view','Day '+((x.at-s.start)/day).toFixed(1),x.id)} <span>${summary(x)}</span></div>`).join('')}
 <div class="hf-row">${btn('reload','Reload example plan')+btn('clear','Clear future plan')+btn('withdraw',s.withdrawn.length?'Restore Season Ahead':'Withdraw Season Ahead')}</div>`
 q('[data-ref="'+selected+'"]')?.setAttribute('aria-current','true')
 preview()
 }
 function preview(){
 const p=get(),now=frame!==null&&p.target?p.at+Math.floor((p.target-p.at)*frame/1000):Math.max(s.now,p.at)
 const out=q('.hf-preview')
 try{M.validate(p,s);out.innerHTML=feature(project(s,p,now),normal())}
 catch(err){out.textContent=err.message}
 }
 const types=["","identity","teaser","uniform","road","week","standard"]
 draftScene=()=>Math.max(1,types.indexOf(draft.type))
 reviewDraft=()=>{if(valid()&&box.isConnected){selected="draft";paint();q('[data-hf=apply]').click()}}
 scene=(out,i,useDraft)=>{
  if(!valid()||!box.isConnected)return
  const type=types[i],days=({teaser:14,road:30,week:7})[type]
  const sample=useDraft?draft:spec(type,s.now,days?s.now+days*day:null)
  try{
   M.validate(sample,s)
   out.innerHTML='<div class="hf-preview">'+feature(project(s,sample,Math.max(s.now,sample.at)))+'</div>'
  }catch(err){out.textContent=err.message}
 }
 box.oninput=e=>{
 const {name,value}=e.target
 if(name==='frame'){clearInterval(play);frame=+value;preview();return}
 if(selected!=='draft')return
 try{
 clearInterval(play);if(name==='hero'){
  const a=spec(value,draft.at??s.now,['teaser','road','week'].includes(value)?(draft.at??s.now)+(value==='road'?30:value==='week'?7:14)*day:null,draft.secondary)
  draft=a;frame=null;paint();return
 }
 if(['at','target'].includes(name))draft[name]=M.eastern(value)
 else if(/^s\d$/.test(name))draft.stages[+name[1]]=value
 else if(/^t\d$/.test(name))draft.thresholds[+name[1]-1]=+value
 else if(['primary','secondary','headline'].includes(name))draft[name]=value
 if(shell)find('story').textContent='Unsaved draft · Review the details below.'
 q('[role=status]').textContent='Draft changes only';preview()
 }catch(err){e.target.value='';draft[name]=null;q('[role=status]').textContent=err.message}
 }
 box.addEventListener('hf-refresh',()=>{selected='current';paint()})
 box.onclick=e=>{
 if(!valid())return
 const b=e.target.closest('[data-hf]');if(!b)return
 const k=b.dataset.hf,id=b.dataset.ref,p=get()
 if(['story','angle','explore','schedule'].includes(k))return
 clearInterval(play)
 if(k==='watch'){if(seasonControl.busy())return;try{watch()}catch(err){q('[role=status]').textContent=err.message}return}
 if(k==='pause'){q('.hf-preview').classList.toggle('hf-paused');return}
 if(k==='play'){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const out=q('.hf-preview');out.classList.remove('hf-paused')
 if(p.type==='road'){
 if(!p.target)return
 frame=reduced?999:0;preview()
 if(!reduced)play=setInterval(()=>{frame=Math.min(999,frame+10);q('[name=frame]').value=frame;preview();if(frame>=999||!box.isConnected)clearInterval(play)},45)
 return
 }
 try{M.validate(p,s)}catch(err){out.textContent=err.message;return}
 out.innerHTML=feature(project(s,spec('uniform',p.at,null,p.secondary)),normal())
 if(!reduced)out.querySelector('.hf-main')?.classList.add('hf-play')
 return
 }
 if(k==='size'){compact=!compact;paint();return}
 frame=null
 if(k==='view'){selected=id;paint();q('h3').scrollIntoView({block:'center'});return}
 if(['copy','standard','modify'].includes(k)){
 edit=k==='modify'?p.id:'';draft=k==='standard'?spec('standard',s.now):structuredClone(p);selected='draft';paint();return}
 const payload=k==='withdraw'?{id:'ahead'}:k==='edit'?{...draft,id:edit}:p
 try{
 const next=k==='reload'?fresh():change(s,k,payload)
 if(k==='save'&&!Number.isSafeInteger(p.at))throw Error('Choose a valid start before saving.')
 const prior=s
 const apply=()=>{
 if(!valid()||!box.isConnected)return
 if(s!==prior||seasonControl.busy()){q('[role=status]').textContent='Presentation changed. Review again.';return}
 try{
 persist(next)
 if(k==='reload')draft=structuredClone(s.draft)
 if(!['save','withdraw'].includes(k)){selected='current';edit=''}
 if(typeof renderHome==='function')renderHome()
 paint(k==='save'?'Draft saved in this tab only.':'Updated this rehearsal only.')
 q('[role=status]').tabIndex=-1;q('[role=status]').focus()
 }catch(err){q('[role=status]').textContent=err.message}
 }
 if(k==='save')return apply()
 const message=k==='apply'?`${labels[s.current.type]} → ${labels[next.current.type]} in this rehearsal only.\n${summary(next.current)}${['identity','article'].includes(p.type)?'\nPrimary · '+stories[p.primary]:''}`:`${b.textContent} in this rehearsal only?\n${['apply','advance','reload'].includes(k)?summary(next.current):['edit','queue','cancel'].includes(k)?summary(payload):'Current presentation retained.'}${['apply','edit','queue'].includes(k)?'\n'+(p.target?'Target '+when(p.target):'')+' '+(p.type==='article'?stories[p.primary]:p.type==='teaser'?p.headline:''):''}`
 if(review)return review(k==='apply'?'Apply in this tab':esc(b.textContent),
  '<p>'+esc(message)+'</p><p>Public Home and the season stay unchanged.</p>',apply)
 if(confirm(message))apply()
 }catch(err){q('[role=status]').textContent=err.message}
 }
 paint()
}
return {mount,home,scene:(...args)=>scene?.(...args),reviewDraft:()=>reviewDraft?.(),draftScene:()=>draftScene?.()||1,dispose(){lockPair();
 clearTimeout(pending);pending=null
 document.querySelectorAll('.hf-admin,.hf-jump,.hf-dialog').forEach(el=>el.remove())
}}
}
