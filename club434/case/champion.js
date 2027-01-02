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
 async function fresh(){
  const data=await requestTitle({action:'status'})
  last=Date.now()
  const same=!baseline||baseline.revision===data.revision&&baseline.sourceVersion===data.sourceVersion
  if(!baseline)baseline=data
  return data.writing&&same
 }
 try{if(!await fresh())throw Error()}catch{
  if(session()&&trigger?.isConnected){
   const n=document.createElement('p');n.setAttribute('role','status');n.textContent='Championship verification requires fresh staff access. Sign in again if your five-minute window has expired.'
   trigger.after(n);setTimeout(()=>n.remove(),6000)
  }
  return
 }
 if(!active()||document.querySelector('#tcVerify'))return

 const el=document.createElement('dialog'),valid=()=>active()&&(!baseline||Date.now()<Date.parse(baseline.expires))
 el.className='tc';el.setAttribute("aria-labelledby","titleHeading");el.id='tcVerify'
 const q=s=>el.querySelector(s),esc=escapeTitle
 let key=null
 let pending=false,seq=0,review
 el.innerHTML=`<header><h2 id="titleHeading">Verify championship</h2><button id="leaveTitle">Close</button></header>
 <div class="tcBody"><p>Private Clubhouse · Verified records only</p>
 <details open id="awardHistory"><summary>Championship history</summary>
 <ul id="cups"  aria-label="Verified championships"></ul></details><label>Season <select id="champYear"><option value="">Select season</option>`+Array.from({length:9},(_,i)=>'<option>'+(2027-i)+'</option>').join('')+`</select></label>
 <label>Division <select id="champDivision"><option value="">Select division</option><option value="NABA-AA">NABA AA</option></select></label>
 <button id="proofLookup" class="gold">Review season</button><section id="recipients"></section><p role="status"></p></div>`
 document.body.append(el);el.showModal()
 const status=t=>q('[role=status]').textContent=t
 function close(){if(!el.open)return;clearInterval(timer);seq++;for(const k of ['offline','pagehide','focus'])window.removeEventListener(k,k==='focus'?check:close);el.close();el.remove();trigger?.focus({preventScroll:true})}
 let checking=false;const check=async()=>{if(checking||pending||!el.open)return;checking=true;try{if(!valid()||(!await fresh()&&!pending))close()}catch{close()}finally{checking=false}};const timer=setInterval(()=>{if(!valid())close();else if(Date.now()-last>30000)void check()},1000)
 window.addEventListener('offline',close);window.addEventListener('pagehide',close);window.addEventListener('focus',check)
 removePrivate=close; q('#leaveTitle').onclick=close
 el.oncancel=e=>{e.preventDefault();close()}
 function reset(){seq++;review=null;q('#recipients').replaceChildren();status('')}
 for(const n of el.querySelectorAll('select'))n.onchange=reset
 const request=async c=>{if(!valid())throw Error();const v=await requestTitle(c);if(!valid()||!el.open)throw Error();return v}
 const saved=()=>localStorage.getItem(key)
 let busy=false
 const reconcile=async()=>{
  if(busy)return false
  busy=true
  const form=el.querySelectorAll('select,#proofLookup')
  const block=v=>form.forEach(x=>x.disabled=v)
  block(true);const region=q('#recipients')
  const again=()=>{
   block(true);status('Unable to check all saves. Please check again before editing.')
   region.innerHTML='<button id="retryCheck">Check again</button>'
   q('#retryCheck').onclick=()=>reconcile()
  }
  try{
   const {operations,scope}=await request({action:'discover'})
   if(typeof scope!=='string'||!/^[0-9a-f]{64}$/.test(scope))throw Error()
   const scoped='tc.unresolved.v2.'+scope
   if(key&&key!==scoped){close();return false}
   key=scoped
   // Never look up an unscoped identifier. Only reconcile it through authenticated discovery.
   const legacy='tc.unresolved.v1'
   const ids=[...new Set([...operations.map(x=>x.id),saved()].filter(Boolean))]
   if(!ids.length){block(false);return true}
   const id=ids[0]
   const r=await request({action:'lookup',id})
   if(r.id!==id||!['waiting','unknown','saved','cancelled'].includes(r.state))throw Error()
   reset();block(true)
   const open=['waiting','unknown'].includes(r.state)
   const outcome={saved:'Saved',cancelled:'Cancelled. No award was saved.',waiting:'Waiting for confirmation',unknown:'Delivery unconfirmed'}
   const labels={confirm:'Championship awards',revoke:'Participation correction',withdraw:'Title withdrawal'}
   status((labels[r.action]||'Previous save')+(r.year?' · '+r.year:'')+' · '+outcome[r.state])
   region.innerHTML='<button id="resolveTitle" class="gold">'+(open?'Cancel pending save':'Reviewed · Continue')+'</button>'
   if(open)region.insertAdjacentHTML('beforeend','<p>Cancellation stops a delayed request. If already saved, the award will remain.</p><button id="retryCheck">Check again</button>')
   if(open)q('#retryCheck').onclick=()=>reconcile()
   q('#resolveTitle').onclick=async e=>{
    if(busy)return
    e.target.disabled=true
    try{
     const reply=await request({action:open?'cancel':'acknowledge',id})
     if(reply.id!==id||!['saved','cancelled'].includes(reply.state))throw Error()
     if(!open){
      if(!reply.acknowledged)throw Error()
      if(saved()===id)localStorage.removeItem(key)
      if(operations.some(x=>x.id===id)&&localStorage.getItem(legacy)===id)localStorage.removeItem(legacy)
      reset()
     }
     if(await reconcile())status('All prior saves checked. Select a season to review current evidence.')
    }catch{if(el.open)again()}
   }
   return false
  }catch{if(el.open)again();return false}finally{busy=false}
 }


 q('#proofLookup').onclick=async()=>{
  if(pending)return
  reset();const n=seq
  const year=Number(q('#champYear').value),division=q('#champDivision').value
  if(!year||!division)return status('Choose a season and division.')
  if(!await reconcile()||n!==seq)return
  try{
   const data=await request({action:'review',year,division})
   if(seq!==n)return
   const {ref,sheet,token,revision,sourceVersion,players}=data;if(baseline.revision!==revision||baseline.sourceVersion!==sourceVersion){q('#cups').replaceChildren();baseline={revision,sourceVersion,expires:baseline.expires}}
   last=Date.now()
   if(!players.length)return status('No verified eligible participants.')
   const section=q('#recipients')
   const earned=players.filter(p=>p.earned||p.held)
   section.innerHTML='<h3>'+year+' · NABA AA</h3><p>Use private reference codes only. Keep records with management. Verify participation separately for each player.</p><label>Official result reference<input id="resultRef" maxlength="80" value="'+esc(ref||'')+'" '+(earned.length?'readonly':'')+'></label><label>Participation reference<input id="sheetRef" maxlength="80" value="'+esc(sheet||'')+'" '+(earned.length?'readonly':'')+'></label><p>Window closes at '+esc(new Date(baseline.expires).toLocaleTimeString())+'</p>'+
    '<label>Action<select id="mode"><option value="confirm">Assign championships</option>'+
    (earned.length?'<option value="revoke">Correct participation</option><option value="withdraw">Withdraw team title</option>':'')+'</select></label>'+
    '<div id="choices"></div><div id="confirmTitle"></div>'
   const mode=q('#mode'),choices=q('#choices')
   const draw=()=>{
    q('#confirmTitle').replaceChildren();status('')
    const action=mode.value
    if(data.recheck&&action==='confirm'){choices.textContent='A correction requires fresh evidence before another assignment.';return}
    const add=action==='confirm',all=action==='withdraw'
    const available=add?players.filter(p=>p.eligible===true&&!p.earned):earned
    if(!available.length){choices.textContent='All verified participants have this title.';return}
    choices.innerHTML=(all?'<p>This affects every recipient listed below.</p>':'')+
     (add?'<button type="button" id="pickAll">Select all eligible</button> <button type="button" id="pickNone">Clear</button>':'')+'<fieldset><legend>'+(all?'Title recipients':add?'Verify identities and participation':'Remove from this championship')+'</legend>'+
     available.map((p,i)=>'<label>'+(all?'':'<input type="checkbox" data-person="'+i+'"> ')+esc(p.name)+(p.held?' (held)':'')+'</label>').join('')+'</fieldset>'+
     ('<label>Reason for this change<input type="text" id="why" maxlength="240"></label>')+
     '<p id="recipientCount" aria-live="polite"></p><button id="reviewTitle">Review '+(add?'awards':all?'withdrawal':'correction')+'</button>'
    const count=()=>{q('#recipientCount').textContent=all?available.length+' affected':choices.querySelectorAll('[data-person]:checked').length+' of '+available.length+' selected'}
    count()
    q('#resultRef').oninput=q('#sheetRef').oninput=choices.oninput=()=>{count();q('#confirmTitle').replaceChildren()}
    if(add)for(const id of ['pickAll','pickNone'])q('#'+id).onclick=()=>{
     q('#confirmTitle').replaceChildren()
     for(const x of choices.querySelectorAll('[data-person]'))x.checked=id==='pickAll';count()
    }
    q('#reviewTitle').onclick=()=>{
     const affected=available.filter((p,i)=>all||q('[data-person="'+i+'"]').checked)
     const reason=q('#why').value.trim(),ref=q('#resultRef').value.trim(),sheet=q('#sheetRef').value.trim()
     if(ref===sheet||![ref,sheet].every(x=>/^[A-Za-z0-9-]{3,80}$/.test(x)))return status('Enter two different private reference codes using letters, numbers or hyphens.')
     if(!affected.length)return status('Select at least one recipient.')
     if(reason.length<3)return status('Enter a reason for the change.')
     const people=affected.map(p=>add?{id:p.id,identity:true,participated:true}:{id:p.id,remove:true})
     q('#confirmTitle').innerHTML='<h3>'+(add?'Award':all?'Withdraw':'Remove')+' '+year+' NABA AA · '+affected.map(p=>esc(p.name)).join(', ')+'</h3>'+
     '<p>'+esc(ref)+' · '+esc(sheet)+' · '+esc(reason)+'</p>'+'<label><input id="attestTitle" type="checkbox"> '+(add?'I verified the official championship result, each identity and participation against both records.':'I verified the affected recipients and the reason for this correction.')+'</label><button class="gold" id="awardTitle" disabled>Save '+(add?'awards':'correction')+'</button>'

    const save=q('#awardTitle')
    q('#attestTitle').onchange=e=>save.disabled=!e.target.checked
    save.onclick=async()=>{
     if(seq!==n||pending||!q('#attestTitle').checked)return
     pending=true;save.disabled=true;status("Checking and saving…")
     const id=crypto.randomUUID()
     for(const c of el.querySelectorAll('select, input, #reviewTitle, #pickAll, #pickNone'))c.disabled=true
     try{
      localStorage.setItem(key,id)
      const intent={id,action,year,division,confirmed:true,people,reason,ref,sheet,...(add?{official:true}:{correction:true}),revision,sourceVersion}
      const prep=await request({action:'prepare',intent})
      if(prep.id!==id||prep.state!=='waiting')throw Error()
      const r=await request(intent)
      if(r.receipt!==id)throw Error()
      const ack=await request({action:'acknowledge',id})
      if(!ack.acknowledged||ack.state!=='saved')throw Error()
      el.dataset.done='yes';baseline=null;if(saved()===id)localStorage.removeItem(key);reset();q('#cups').replaceChildren();status('Saved · '+year+' NABA AA. Reopen to review.')
      q('#proofLookup').textContent='Done';q('#proofLookup').onclick=()=>{close()}
     }catch(e){
      if(!el.open)return
      reset();status('Save unconfirmed. Reopen to check before retrying.')
      for(const c of el.querySelectorAll('select,#proofLookup'))c.disabled=true
      q('#recipients').innerHTML='<button id="retryCheck">Check save</button>'
      q('#retryCheck').onclick=()=>reconcile()
     }finally{pending=false}
    }
    q('#attestTitle').focus()
    }
   }
   mode.onchange=draw;draw()
  }catch{if(el.open&&n===seq){q('#cups').replaceChildren();status('No current verified evidence available.')}}
 }
 void reconcile().then(async ok=>{
  if(!ok||!el.open)return
  try{
   const {players}=await request({action:'cups'})
   if(!el.open||pending||el.dataset.done||seq!==0)return
   if(!Array.isArray(players)||players.some(p=>typeof p?.name!=='string'||!p.name.trim()||!Array.isArray(p.years)||!p.years.length||p.years.some(y=>!Number.isInteger(y)||y<2019||y>2027)))throw Error()
   q('#cups').innerHTML=players.map(p=>'<li><img width="42" height="42" src="case/NABA-AA-Champion.png" alt="NABA AA Champion"> '+esc(p.name)+' · '+[...new Set(p.years)].sort((a,b)=>a-b).join(', ')+'</li>').join('')||'<li>No verified championships to show.</li>'
  }catch{if(el.open)close()}
 })
}

