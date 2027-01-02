'use strict'
window.openTitleReview=async function(trigger,session){
 if(!session()||document.querySelector('#tcVerify'))return
 const api=window.ScorebookSupabase,project='https://oxtikmowvunvicgvvdqa.supabase.co'
 const active=()=>window.LionsCareerAccess?.titles===true&&session()&&navigator.onLine&&api.url===project&&location.origin==='https://www.oakmontlions.com'&&location.pathname.startsWith('/')
 const escapeTitle=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 let removePrivate,identity,baseline,last=Date.now()
 async function requestTitle(body){
  if(!active())throw Error()
  const {data,error}=await api.getClient().auth.getSession()
  const token=data?.session?.access_token,subject=data?.session?.user?.id
  if(!active()||!token||!subject||error||identity&&identity!==subject){if(removePrivate)removePrivate();throw Error()}
  identity=subject
  const r=await fetch(project+'/functions/v1/d10/championship',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,apikey:api.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!r.ok||!active()){if(removePrivate&&[401,403].includes(r.status))removePrivate();throw Error()}
  const after=await api.getClient().auth.getSession()
  if(after.error||after.data?.session?.user?.id!==identity||!active()){if(typeof removePrivate==='function')removePrivate();throw Error()}
  const result=(await r.json()).result
  if(!result)throw Error()
  return result
 }
 const dlg=document.createElement('dialog')
 dlg.id='tcVerify';dlg.className='cupDesk';dlg.setAttribute('aria-labelledby','cupHeading')
 document.body.append(dlg)
 const q=k=>dlg.querySelector('#'+k),esc=escapeTitle
 let snapshot,selected,editing,op,busy=false,timer
 function close(){if(dlg.open)dlg.close();dlg.remove();clearInterval(timer);window.removeEventListener('pagehide',close);window.removeEventListener('offline',close);trigger?.focus()}
 function accessNotice(){
  const canExplain=dlg.open&&active()
  close()
  if(!canExplain||document.querySelector('#cupNotice[open]'))return
  document.querySelector('#cupNotice')?.remove()
  const note=document.createElement('dialog')
  note.id='cupNotice';note.className='cupDesk';note.setAttribute('aria-labelledby','cupNoticeTitle')
  note.innerHTML='<header><h2 id="cupNoticeTitle">Sign in again for Championships</h2><button type="button">Close</button></header><div style="padding:18px"><p>Championships requires a fresh owner sign-in. Sign out of Clubhouse, sign back in, then open Championships within five minutes.</p><p role="status"></p></div>'
  if(busy)note.querySelector('[role=status]').textContent='Check existing awards after signing in before trying to save again.'
  note.querySelector('button').onclick=()=>note.close()
  note.onclose=()=>{note.remove();trigger?.focus()}
  document.body.append(note);note.showModal()
 }
 removePrivate=accessNotice
 dlg.innerHTML='<header><h2 id="cupHeading">Championships</h2><button id="leaveTitle">Close</button></header><div id="cupBody"></div>'
 dlg.onclose=()=>{if(dlg.isConnected)close()}
 q('leaveTitle').onclick=close
 const body=q('cupBody')
 const show=html=>{body.innerHTML=html;body.scrollTop=0;body.querySelector('h3')?.focus()}
 const award=g=>esc(g.yr)+' NABA '+esc(g.division)+' Champion'
 const cup='<img width="54" height="54" alt="" src="case/NABA-AA-Champion.png">'
 const label=p=>esc(p.name)+' · '+(p.number?'#'+esc(p.number)+' · ':'')+(p.current?'Current':'Former')
 const item=p=>label(p)+(snapshot.people.filter(x=>x.name===p.name).length>1?' · ID '+esc(p.id.slice(-8)):'')
 const buttons=(name,button)=>'<div class="cupActions"><button id="back">Back</button><button class="gold" id="'+name+'">'+button+'</button></div>'
 const visible=(p,shared)=>shared&&p.listed&&snapshot.showing?'Public profile':'Private'
 const nameList=(arr,shared)=>arr.map(p=>'<li>'+item(p)+'<small>'+visible(p,shared)+'</small></li>').join('')
 function home(note=''){
  editing=null;op=null
  show('<h3 tabindex="-1">Team honors</h3><p role="status">'+esc(note)+'</p><button class="gold" id="add">Award championship</button>'+
  (snapshot.groups.length?snapshot.groups.map((g,i)=>'<article>'+cup+'<div><b>'+award(g)+'</b><p>'+g.recipients.length+' awarded · '+(g.shared?'Profile sharing selected':'Private')+'</p></div><button data-edit="'+i+'">Manage</button></article>').join(''):'<p>No manual championships assigned yet.</p>'))
  q('add').onclick=()=>edit(null)
  for(const b of body.querySelectorAll('[data-edit]'))b.onclick=()=>edit(snapshot.groups[b.dataset.edit])
 }
 function edit(g){
  editing=g
  selected=new Set(g?.recipients.map(p=>p.id))
  show('<h3 tabindex="-1">'+(g?'Manage championship':'New championship')+'</h3><div class="cupPair"><label>Season<select id="yr" required><option value="">Year</option>'+Array.from({length:128},(_,i)=>'<option>'+(2027-i)+'</option>').join('')+'</select></label><label>Division<select id="division"><option value="">Select division</option><option value="A">NABA A</option><option value="AA">NABA AA</option></select></label></div><div id="pick"><label>Recipients<input id="find" type="search" placeholder="Find a current or former player"></label><p id="count"></p><div id="names"></div><label class="tick"><input type="checkbox" id="share">Show on eligible public profiles</label><p>Players without an approved profile stay private. Review visibility before saving.</p></div><p role="status" id="error"></p>'+buttons('review','Review changes')+(g?'<button class="danger" id="revoke">Revoke entire championship</button>':''))
  q('yr').value=g?.yr||'';q('division').value=g?.division||''
  const valid=()=>Number(q('yr').value)>=1900&&Number(q('yr').value)<=2027&&q('yr').validity.valid&&!!q('division').value
  function list(){
   q('pick').hidden=!valid()
   const people=snapshot.people.filter(p=>(p.name+' '+p.number).toLowerCase().includes(q('find').value.trim().toLowerCase()))
   q('names').innerHTML=people.map((p,i)=>'<label class="tick"><input type="checkbox" data-index="'+i+'" '+(selected.has(p.id)?'checked':'')+'>'+item(p)+'</label>').join('')||'No players found'
   function count(){q('count').textContent=selected.size+' selected'}
   count()
   q('names').onchange=e=>{const id=people[e.target.dataset.index].id;if(e.target.checked)selected.add(id);else selected.delete(id);count()}
  }
  list();q('find').oninput=q('yr').onchange=q('division').onchange=list
  q('back').onclick=()=>home()
  q('review').onclick=()=>{
   const yr=Number(q('yr').value),division=q('division').value
   if(!valid()||!selected.size){q('error').textContent='Choose a year, division and at least one player.';return}
   if(snapshot.groups.some(x=>x.id!==g?.id&&x.yr===yr&&x.division===division)){q('error').textContent='This title exists. Use Manage to change its recipients.';return}
   const recipients=snapshot.people.filter(p=>selected.has(p.id))
   review({yr,division,id:g?.id||crypto.randomUUID(),recipients,shared:q('share').checked})
  }
  if(g)q('revoke').onclick=()=>review(g,true)
 }
 function review(next,revoke=false){
  const removed=editing?.recipients.filter(p=>revoke||!next.recipients.some(x=>x.id===p.id))||[]
  const recipients=revoke?[]:next.recipients
  const onlyRemove=!revoke&&removed.length&&award(editing)===award(next)&&next.shared===editing.shared&&recipients.every(p=>editing.recipients.some(r=>p.id===r.id&&p.listed===r.listed))
  const cmd={action:revoke?'revoke':'save',operation:crypto.randomUUID(),version:snapshot.version,id:next.id,confirmed:true}
  if(!revoke)Object.assign(cmd,{yr:next.yr,division:next.division,shared:next.shared,players:recipients.map(p=>p.id)})
  show('<h3 tabindex="-1">'+(revoke?'Revoke entire championship?':'Review championship')+'</h3><article>'+cup+'<b>'+award(next)+'</b></article>'+
   (editing&&award(editing)!==award(next)?'<p>Replaces '+award(editing)+'</p>':'')+
   (removed.length?'<h4>Remove from '+removed.length+'</h4><ul>'+removed.map(p=>'<li>'+item(p)+'<small>'+visible(p,editing.shared)+' → Removed</small></li>').join('')+'</ul>':'')+
   (recipients.length?'<h4>'+(onlyRemove?'Keep awards for ':'Award to ')+recipients.length+'</h4><ul>'+nameList(recipients,next.shared)+'</ul>':'')+
   (editing?.shared&&!next.shared&&!revoke?'<p>Saving privately will remove this championship from public profiles.</p>':'')+
   '<p>Statistical badges and game records stay unchanged.</p>'+buttons('confirm',revoke?'Confirm revocation':onlyRemove?'Confirm removal':'Confirm awards'))
  q('back').onclick=()=>{if(revoke)return edit(editing);edit(editing);q('yr').value=next.yr;q('division').value=next.division;selected=new Set(next.recipients.map(x=>x.id));q('division').onchange();q('share').checked=next.shared}
  q('confirm').onclick=()=>submit(cmd)
 }
 async function submit(cmd){
  if(busy||!active()||!dlg.open)return
  busy=true;show('<p role="status">Checking championship…</p>')
  try{
   const result=await requestTitle(cmd)
   if(!result.saved)throw Error()
   await load('Changes saved.')
  }catch{
   if(dlg.open){
    show('<p>Save unconfirmed. Check the same request before editing again.</p>'+buttons('retry','Check save'))
    q('retry').onclick=()=>submit(cmd);q('back').onclick=()=>load()
   }
  }finally{busy=false}
 }
 async function load(note){
  try{
   snapshot=await requestTitle({action:'read'})
   if(dlg.open)home(note)
  }catch{if(dlg.open)show('<p>Championships unavailable. Reopen after signing in again.</p>')}
 }
 window.addEventListener('pagehide',close);window.addEventListener('offline',close)
 dlg.showModal()
 timer=setInterval(()=>{if(!active())close();else if(Date.now()>=snapshot?.expires)accessNotice()},500)
 show('<p>Loading championships…</p>')
 await load()
}