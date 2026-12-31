// Private planning and existing Scorebook actions share the verified owner workspace.
function createOperations({room,close,show,dirty}) {
 let generation=0, saving=false
 const labels={center:'Game Center',review:'Game Review',league:'League & opponents',media:'Media library',season:'Season control',sync:'Data & sync',account:'Account'}
 const esc=x=>escapeHtml(String(x??''))
 const button=(k,label)=>'<button type="button" data-task="'+k+'">'+label+'</button>'
 const nav=(k,label)=>'<button data-do="'+k+'">'+label+'</button>'
 const rpc=async cmd=>{
  const {data,error}=await supabaseStorage.getClient().rpc('club27_ops',{cmd})
  if(error||!Array.isArray(data?.items)||!Number.isSafeInteger(data.rev))throw Error()
  return data
 }
 async function open(page){
  const gen=++generation
  const valid=()=>gen===generation&&isAdminMode()&&navigator.onLine
  room.innerHTML='<section class="controlRoom"><h1>'+labels[page]+'</h1><div class="actions"></div><div class="cards"></div><p role="status"></p></section>'
  const q=s=>room.querySelector(s), area=q('.cards'),menu=q('.actions'),note=q('[role=status]')
  const say=t=>{note.textContent=t}
  if(page==='account'){
   area.innerHTML='<article><h2>Signed in</h2><p>'+esc(supabaseAdminEmail)+'</p><p>Private Clubhouse · Owner access</p>'+nav('logout','Sign out')+'</article>'
   return
  }
  if(['center','review','sync'].includes(page)){
   const review=page==='review',sync=page==='sync'
   const games=state.games.filter(g=>g.id&&(!review||gameIsFinal(g))).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)))
   menu.innerHTML=sync?button('refresh','Refresh status')+nav('tool-score','Open scoring'):nav('tool-games','Schedule')+nav('tool-archive','Game Archive')+nav(review?'center':'review',review?'Game Center':'Review finals')
   if(sync)say(queuedCompletedGameIds().length+' completed games in the sync queue. Open the game to check conflicts before syncing.')
   menu.onclick=e=>{if(e.target.dataset.task==='refresh')open(page)}
   if(!games.length)area.textContent='No matching games on this device.'
   for(const g of games){
    const card=document.createElement('article'),final=gameIsFinal(g)
    const status=stableGameSyncState(g,{keepActiveSync:true}).status
    card.innerHTML='<small>'+esc(g.date)+' · '+esc(g.status)+'</small><h2>'+esc(g.opponent)+'</h2><p>Sync · '+esc(status||'Unverified')+'</p>'+
     (final?button('box','Box score')+button('stats','Game stats')+button('book','Scorebook'):
      g.status==='active'?nav('tool-score','Open scoring'):button('edit','Edit schedule')+button('result','Enter final score')+button('lineup','Lineup'))
    card.onclick=e=>{
     const run={box:openBoxScore,stats:openGameStats,book:openGameScorebook,edit:openGameEditor,result:openQuickScoreModal,lineup:openLineupBuilder}[e.target.dataset.task]
     if(typeof run!=='function'||!valid()||!state.games.includes(g))return
     close();switchView(final?'archive':'games',{updateRoute:false});run(g.id)
    }
    area.append(card)
   }
   return
  }
  const season=page==='season',media=page==='media'
  if(media)menu.innerHTML=nav('desk','Press Box & Creative Studio')+nav('tool-highlights','Saved highlights')
  if(page==='league')menu.innerHTML=nav('tool-standings','View standings')+nav('tool-games','Schedule')
  say('Checking private records…')
  let doc
  try{doc=await rpc({op:'read'})}catch{say('Private records unavailable. Reopen this tool to try again.');return}
  if(!valid())return
  const items=doc.items.filter(i=>i.kind===page)
  const form=document.createElement('form')
  const choices=season?['Preseason','Regular season','Postseason','Offseason']:['AA','A','AAA','Other']
  form.innerHTML='<p>Private 2027 planning only. This does not change '+(season?'the active season, scoring or public site.':media?'the published video library.':'official standings or scheduled opponents.')+'</p>'+
   (season?'':'<label>'+(media?'Video title':'Team name')+'<input name="label" maxlength="100" required></label>')+
   (media?'<label>YouTube video ID<input name="value" required pattern="[A-Za-z0-9_\\-]{11}" maxlength="11"></label>':'<label>'+(season?'Planned phase':'Division')+'<select required name="value"><option value="">Select…</option>'+choices.map(x=>'<option>'+x+'</option>').join('')+'</select></label>')+
   '<button type="submit" class="gold">Save privately</button>'
  area.append(form)
  let selected=season?items[0]:null
  if(selected)form.elements.value.value=selected.value
  let changed=false;form.oninput=()=>{changed=true;dirty(true)}
  const save=async item=>{
   if(saving||!valid())return
   saving=true;area.inert=true;say('Saving…')
   const request=crypto.randomUUID()
   try{
    const result=await rpc({op:'save',request,rev:doc.rev,item})
    if(result.request!==request||result.rev!==doc.rev+1)throw Error()
    const fresh=await rpc({op:'read'})
    if(fresh.rev!==result.rev||!fresh.items.some(row=>Object.keys(item).every(k=>row[k]===item[k])))throw Error()
    if(valid()){dirty(false);await open(page)}
   }catch{
    if(valid()){say('Save unconfirmed. Reopen and compare the private list before retrying.');area.inert=true}
   }finally{saving=false}
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const label=season?'2027':form.elements.label.value.trim()
   if(!label)return say('Enter a name.')
   save({id:season?'00000000-0000-4000-8000-000000002027':selected?.id||crypto.randomUUID(),kind:page,label,value:form.elements.value.value,archived:false})
  }
  for(const item of items){
   const row=document.createElement('article')
   row.innerHTML='<h2>'+esc(item.label)+'</h2><p>'+esc(item.value)+(item.archived?' · Archived':'')+'</p>'+(season?'':button('edit',item.archived?'Restore and edit':'Edit')+(item.archived?'':button('archive','Archive')))
   row.onclick=e=>{
    if(!e.target.dataset.task||saving||!valid())return
    if(changed){if(!confirm('Discard current form changes?'))return}
    if(e.target.dataset.task==='archive'){if(confirm('Archive this private entry?'))save({...item,archived:true});return}
    changed=false;dirty(false);selected=item;form.elements.label.value=item.label;form.elements.value.value=item.value;form.elements.label.focus()
   }
   area.append(row)
  }
  say('Private revision '+doc.rev)
 }
 return {open,labels,busy:()=>saving,clear:()=>{generation++}}
}
;;(function(){
 const root=document.createElement('dialog')
 root.id='club';root.dataset.lionsV8='';root.setAttribute('aria-label','Lions Clubhouse')
 root.innerHTML='<aside id="clubMenu"><header><img src="/r15/assets/branding/2027/lions-head.svg" alt="" width="46">Oakmont Lions<br>Clubhouse</header><button data-do="more" class="ccClose">Close menu ×</button><small>Club operations</small><button data-do="dash">Command Center</button><button data-do="roster">2027 roster</button><button data-do="finance">Finance</button><small>Content</small><button data-do="desk">Press Box &amp; Creative Studio</button><small>Game operations</small><button data-do="center">Game Center</button><button data-do="review">Game Review</button><button data-do="league">League &amp; opponents</button><button data-do="media">Media library</button><small>Team tools</small><button data-do="tool-games">Schedule &amp; games</button><button data-do="tool-score">Scorebook</button><button data-do="tool-archive">Game Archive</button><button data-do="tool-standings">Standings</button><button data-do="tool-stats">Statistics</button><button data-do="tool-highlights">Media</button><button data-do="tool-news">Team News</button><button data-do="leave">Scorebook &amp; staff tools</button><small>Administration</small><button data-do="season">Season control</button><button data-do="sync">Data &amp; sync</button><button data-do="account">Account</button><button data-do="logout">Sign out</button></aside><section class="workspace"><header><button class="ccMenu" data-do="more" aria-label="Menu">☰</button><span>2027 Season · Private</span><button data-do="leave">Staff tools</button></header><div id="room"></div></section>'
 document.body.append(root)
 const room=root.querySelector('#room')
 let dirty=false,epoch=0;window.seasonEdited=v=>dirty=v
 const ops=createOperations({room,close:lock,show,dirty:v=>dirty=v})
 const discard=()=>!ops.busy()&&!finance.busy()&&!window.seasonSaving()&&(!dirty||confirm("Discard unsaved changes?"))
 const finance=window.createClubFinance({root,setDirty:v=>dirty=v,discard,leave:lock,legacy:lock})
 function lock(){
   epoch++;ops.clear();finance.close();window.clearRoster();dirty=false
   room.replaceChildren();root.classList.remove('more')
   if(root.open)root.close()
 }
 const home='<div class="cc"><div class="ccHero"><h1>Command Center</h1></div><div class="columns"><article><h3>2027 roster</h3><p>Select returning players or add new teammates. Membership stays private.</p><button class="gold" data-do="roster">Manage roster</button></article><article><h3>Finance</h3><p>Plan the season, manage dues and record payments and expenses.</p><button class="gold" data-do="finance">Open Finance</button></article></div><p>New players start excluded from dues. Returning players keep their existing Finance settings.</p></div>'
 async function show(page){
   if(!discard())return
   lock()
   if(page==='leave')return
   if(page.startsWith('tool-')&&["games", "score", "archive", "standings", "stats", "highlights", "news"].includes(page.slice(5))&&isAdminMode()){switchView(page.slice(5),{updateRoute:false});return}
   if(page==='logout'){await supabaseStorage.getClient().auth.signOut({scope:'local'});return}
   const n=epoch
   root.showModal();room.textContent='Checking access…'
   try{
    if(!isAdminMode()||!supabaseAdminEmail||!navigator.onLine)throw Error()
    const {data,error}=await supabaseStorage.getClient().rpc('roster27_staff',{cmd:{op:'read'}})
    if(n!==epoch)return
    if(error||!Array.isArray(data?.members))throw Error()
    if(page==='desk'){location.assign('/r15/editor.html');return}
    if(Object.hasOwn(ops.labels,page))await ops.open(page)
    else if(page==='finance')room.innerHTML=finance.open()
    else if(page==='roster')window.manageSeason(room,data)
    else room.innerHTML=home+'<section class="controlRoom"><h2>Team workspace</h2><div class="actions">'+Object.entries(ops.labels).map(([k,v])=>'<button data-do="'+k+'">'+v+'</button>').join('')+'<button data-do="desk">Press Box &amp; Creative Studio</button></div></section>'
    root.scrollTop=0
   }catch{if(n===epoch)room.textContent='Owner access unavailable. Check your connection and sign-in or return to Staff tools.'}
 }
 root.onclick=e=>{
   const k=e.target.closest('[data-do]')?.dataset.do
   if(!k)return
   if(k==='more'){root.classList.toggle('more');return}
   show(k)
 }
 root.oncancel=e=>{e.preventDefault();if(root.classList.contains('more'))root.classList.remove('more');else if(!finance.escape()&&discard())lock()}
 window.addEventListener('offline',lock)
 window.addEventListener('pagehide',lock)
 async function verify(){
   if(!root.open)return
   const n=epoch
   try{
     const r=await supabaseStorage.getClient().rpc('roster27_staff',{cmd:{op:'read'}})
     if(r.error||!Array.isArray(r.data?.members))throw Error()
   }catch{if(n===epoch)lock()}
 }
 window.addEventListener('focus',verify)
 setInterval(()=>{if(!document.hidden)verify()},60000)
 supabaseStorage.getClient().auth.onAuthStateChange((e,s)=>{if(e==='SIGNED_OUT'||e==='USER_UPDATED'||(s?.user?.email&&supabaseAdminEmail&&s.user.email.toLowerCase()!==supabaseAdminEmail.toLowerCase()))lock()})
 for(const id of Array.from(document.querySelectorAll('[data-panel][id]'),n=>n.id)){
   const bar=document.createElement('div');bar.className='club27'
   bar.innerHTML='<strong>Clubhouse · Private</strong><button>Clubhouse</button><button>2027 roster</button><button>Finance</button>'
   bar.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>show(['dash','roster','finance'][i]))
   document.getElementById(id).prepend(bar)
 }
 window.openClub27=show
 const t=setInterval(()=>{if(isAdminMode()&&supabaseAdminEmail){clearInterval(t);if(!root.open&&!document.querySelector('dialog[open]')&&document.querySelector('#homeView.is-visible'))show('dash')}},250)
 setTimeout(()=>clearInterval(t),10000)
})()