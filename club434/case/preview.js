const caseTiers={"Games": [50, 100, 150, 200], "Hits": [25, 50, 100, 150, 200], "Runs": [50, 100, 150], "RBI": [50, 100, 150], "Doubles": [20, 40, 60], "Triples": [5, 10, 15, 20], "Home-runs": [5, 10, 15, 20], "Stolen-bases": [25, 50, 75, 100], "Walks": [25, 50, 75, 100], "Appearances": [20, 40, 60], "Starts": [10, 20, 30], "Innings": [50, 100, 150, 200], "Strikeouts": [25, 50, 100, 150, 200], "Wins": [5, 10, 15, 20], "Complete-games": [5, 10, 15, 20], "Saves": [3, 5, 10, 15], "Shutouts": [3, 5, 10, 15]}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const label=k=>k.replaceAll('-',' '),keys=Object.keys(caseTiers)
const art=(k,n,large=false)=>`<img alt="${n} ${label(k)}" src="case/${large?'Detail':'Badges'}/${k}-${n}.png">`
const cup=years=>years.length?`<div class="tcCup"><img alt="" src="case/NABA-AA-Champion.png"><div><small>Club honor</small><h3>NABA AA Champion</h3><b>${years.join(' · ')}</b></div></div>`:''
function groups(rows,interactive=true){
 return [keys.slice(0,9),keys.slice(9)].map((list,i)=>{
 const shown=list.filter(k=>rows[k]?.length)
 const tag=interactive?'button':'div'
 return shown.length?`<section class="tcGroup"><small>${i?'Pitching':'Batting'}　/　${shown.length}</small><div class="tcGrid">${shown.map(k=>`<${tag} class="tcMedal" ${interactive?'data-tier="'+k+'" aria-haspopup="dialog"':''}>${art(k,rows[k][0].tier)}<span>${label(k)}</span></${tag}>`).join('')}</div></section>`:''
 }).join('')
}
function detail(box,k,items,total,name,trigger){
 const dlg=box.querySelector('dialog'),mult=k==='Innings'?3:1
 const steps=caseTiers[k],step=(steps.at(-1)-steps.at(-2))*mult,last=steps.at(-1)*mult
 const goal=steps.map(n=>n*mult).find(n=>n>total)??last+(Math.floor((total-last)/step)+1)*step
 const num=n=>mult===3?Math.floor(n/3)+'.'+n%3:n
 dlg.innerHTML=`<header><div><small>${esc(name)}　/　Trophy Case</small><h2 id="tcName">Career ${label(k)}</h2></div><button aria-label="Close details" data-closecase>×</button></header>
 <div class="tcInside"><div class="tcPair"><div aria-live="polite" class="tcFeature"></div><div><small>Earned tiers</small>${items.map((e,i)=>`<button class="tcEarn" data-index="${i}">${art(k,e.tier)}<span><strong>${e.tier} ${label(k)}</strong><br>${esc(e.date)}</span>›</button>`).join('')}</div></div>
 <div class="tcProgress"><small>Next milestone</small><div><strong>${num(total)} / ${goal/mult} ${label(k)}</strong><b>${goal-total} ${mult===3?'out'+(goal-total===1?'':'s'):label(k).toLowerCase()} to go</b></div><progress aria-label="Progress toward next milestone" max="${goal}" value="${total}"></progress><div>${total-items[0].tier*mult} ${mult===3?'outs':label(k).toLowerCase()} since reaching ${items[0].tier}<span>${Math.floor(100*total/goal)}% of ${goal/mult}</span></div></div>Regular season · All years</div>`
 const choose=i=>{
 const e=items[i]
 dlg.querySelector('.tcFeature').innerHTML=art(k,e.tier,true)+`<div><small>${i?'Earned':'Highest earned'}</small><h2>${e.tier} ${label(k)}</h2>${esc(e.date)}<br>vs. ${esc(e.opponent)}</div>`
 const img=dlg.querySelector('.tcFeature img')
 const fallback=()=>{if(img.isConnected&&!img.dataset.tried){img.dataset.tried=1;img.src='case/Badges/'+k+'-'+e.tier+'.png'}}
 img.addEventListener('error',fallback,{once:true})
 if(img.complete&&!img.naturalWidth)fallback()
 dlg.querySelectorAll('[data-index]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 }
 dlg.onclick=e=>{const b=e.target.closest('button');if(b)b.hasAttribute('data-index')?choose(+b.dataset.index):dlg.close()}
 dlg.onclose=()=>{if(trigger.isConnected)trigger.focus({preventScroll:true})}
 choose(0);dlg.showModal()
}
// QA only. Each dialog owns one fictional collection. Nothing survives its closure.
function sample(){
 const players=[
  ['Miles Foster',18,'SS / P',[2022,2024],[161,152,92,70,29,6,8,40,43,45,26,319,123,12,6,3,4]],
  ['Jordan Ellis',7,'CF',[],[82,67,51,43,22,3,7,37,24]],
  ['Evan Park',31,'P',[2024],[33,5,2,0,1,0,0,0,2,39,13,218,85,7,5,7,3]],
  ['Noah Reed',2,'C',[],[12,9,4,7,2,0,0,1,4]],
  ['Alex Shaw',24,'2B',[2026],[110,130,103,59,21,9,3,55,68]],
  ['Finn Hart',4,'OF',[],[72,81,48,28,19,8,2,51,19]],
  ['Morgan Vale',12,'1B',[],[50,45,35,30,4,1,0,3,22]]
 ].map(([name,no,pos,years,stats],i)=>{
   const badges={},totals={}
   Object.entries(caseTiers).forEach(([k,tiers],index)=>{
    const total=stats[index]
    if(total==null)return
    totals[k]=total
    const events=tiers.filter(n=>n*(k==='Innings'?3:1)<=total).map((tier,t)=>({
      tier,date:['May 9, 2023','June 15, 2024','July 12, 2025','Aug 8, 2026'][t],opponent:['Harbor Owls','Pine Ridge','Valley Hawks','Lake City'][t]
    }))
    if(events.length)badges[k]=events.reverse()
   })
   const members={2026:'verified',2024:'verified',2022:'verified'}
   if(i===6)members[2026]='unconfirmed'
   if(i===3||i===5)delete members[2022]
   return {id:'sample'+i,name,no,pos,years,totals,badges,members}
 })
 return {seasons:[2026,2024,2022],players,history:[],revision:0}
}

export function open(trigger,session){
 const available=()=>location.origin==='https://www.oakmontlions.com'&&location.pathname.startsWith('/')&&session()
 if(!available()||document.querySelector('#tcOffice'))return
 let data=sample()
 function save(rows){
  if(!available())return close()
  const changed=rows.map(row=>{
   const p=by(row.id)
   if(!p||row.years.some(y=>p.members[y]!=='verified'))throw Error()
   return {id:p.id,old:p.years,years:[...new Set(row.years)].sort(),rev:data.revision+1}
  })
  data.revision++
  for(const change of changed){
   by(change.id).years=change.years
   data.history.unshift(change)
   drafts.delete(change.id);selected.delete(change.id)
  }
  receipt=changed;preview=false;dismiss();render();find('[role=status]').focus()
 }

 const dlg=document.createElement('dialog')
 dlg.id='tcOffice';dlg.className='tc';dlg.setAttribute('aria-label','QA fictional Trophy Case')
 document.body.append(dlg)
 let season=data.seasons[0],person=data.players[0].id,mode='team',query='',filter='All players',selected=new Set(),drafts=new Map(),preview=false,modal=null,busy=false,receipt=[],beforeFocus
 const by=id=>data.players.find(p=>p.id===id),list=a=>a.join(' · ')||'No cup',years=p=>drafts.get(p.id)??p.years
 const state=p=>drafts.has(p.id)?'Draft':p.years.includes(season)?'Awarded':p.members[season]==='verified'?'Ready':'Needs review'
 const pool=()=>data.players.filter(p=>p.members[season])
 const shown=()=>pool().filter(p=>(filter==='All players'||(filter==='Selected'&&selected.has(p.id))||state(p)===filter)&&(p.name+' '+p.no).toLowerCase().includes(query.trim().replace(/^#(?=[0-9])/,'').toLowerCase()))
 const picked=()=>[...selected].map(by)
 const add=p=>[...new Set([...p.years,season])].sort()
 const btn=(id,label,disabled=false,cls='')=>`<button data-act="${id}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
 const options=(arr,value)=>arr.map(v=>`<option ${v===value?'selected':''}>${v}</option>`).join('')
 const title=p=>`<b>${esc(p.name)}</b><br>${esc(p.pos)} · ${list(p.years)}`
 const teamRows=()=>`<div class="tcFlex">${btn('select','Select '+shown().filter(p=>state(p)==='Ready').length+' ready')}<span>${pool().filter(p=>state(p)==='Needs review').length} to review · ${pool().filter(p=>state(p)==='Awarded').length} awarded</span></div>`+ (shown().map(p=>{
 const status=state(p),checked=selected.has(p.id)
 return `<div class="tcRow ${checked?'chosen':''}"><input type="checkbox" id="tc-${esc(p.id)}" data-pick="${esc(p.id)}" aria-label="${esc(p.name)}" ${checked?'checked':''} ${status!=='Ready'?'disabled':''}><strong>${esc(p.no)}</strong><label for="tc-${esc(p.id)}">${title(p)}</label><em>${checked?'Selected':status}</em></div>`
 }).join('')||'<p>No players to show.</p>')
 const counts=()=>{const first=picked().filter(p=>!p.years.length).length;return [first,selected.size-first]}
 const stats=()=>`<div class="tcPair"><div><strong>${counts()[0]}</strong><br>First-time cups</div><div><strong>${counts()[1]}</strong><br>Existing cups updated</div></div>`
 const team=()=>`<div class="tcBand">${cup([])}<img src="case/NABA-AA-Champion.png" alt=""><div><small>Club honor</small><h3>NABA AA Champion</h3></div><label>Championship season <select id="tcYear">${options(data.seasons,season)}</select></label></div>
 <div class="tcCols"><section><h3>${season} Roster</h3><div class="tcSearch"><input id="tcQuery" type="search" aria-label="Search name or number" placeholder="Name or #" value="${esc(query)}"><select aria-label="Status" id="tcFilter">${options(['All players','Selected','Ready','Needs review','Awarded','Held','Draft'],filter)}</select></div><div class="tcRows">${teamRows()}</div></section>
 <section><h3>Assignment preview <b>${selected.size} selected</b></h3>${stats()}${picked().map(p=>`<div class="tcFlex"><span>${esc(p.name)}<br>${p.years.length?'Add year':'First cup'}</span><b>${list(add(p))}</b></div>`).join('')}<p>One cup per player. Each new year joins the existing championship years. Statistical badges are automatic.</p></section></div>`
 const individual=p=>`<label>Player <select id="tcPerson">${data.players.map(x=>`<option value="${esc(x.id)}" ${x===p?'selected':''}>${esc(x.name)} ${drafts.has(x.id)?'· Draft':''}</option>`).join('')}</select></label>
 <div class="tcCols"><section><h3>Championships</h3>${cup(p.years)}<p>Saved years · ${list(p.years)}</p><p>Championship years for ${esc(p.name)}</p><div class="tcYears">${data.seasons.slice().reverse().map(y=>`<label><input type="checkbox" data-year="${y}" ${years(p).includes(y)?'checked':''} ${p.members[y]!=='verified'&&!years(p).includes(y)?'disabled':''}> ${y}</label>`).join('')}</div>${btn('clearYears','Clear years')}<p>Proposed · ${list(years(p))}</p></section>
 <section><h3>Player preview</h3>${btn('draft','Draft',false,preview?'':'gold')}${btn('saved','Saved',false,preview?'gold':'')}<h3>${esc(p.name)}</h3>${groups(p.badges)||'<p>No statistical badges yet.</p>'}${cup(preview?p.years:years(p))}<p>Select a badge to see earned tiers. Stats are fictional and read-only.</p></section></div>`
 const find=s=>dlg.querySelector(s)
 function render(focus){
 const p=by(person),batch=mode==='team',scroll=find('.tcBody')?.scrollTop||0
 dlg.innerHTML=`<header><small>QA · Fictional Trophy Case</small><div>${btn('reset','Reset')}${btn('exit','Close')}</div></header><div class="tcBody"><div class="tcTitle"><h2>Trophy Case</h2>Practice with fictional players. Closing this preview clears every change.</div>
 <nav>${btn('team','Team assignment',false,batch?'active':'')}${btn('player','By player',false,batch?'':'active')}<span>QA only · In memory</span></nav>
 <div role="status" tabindex="-1">${receipt.map(x=>btn('view-'+x.id,'Sample saved · '+esc(by(x.id).name)+' · '+list(x.years))).join('')}</div>
 ${batch?team():individual(p)}
 <details><summary>Change history (${data.history.length})</summary>${data.history.map(x=>`<p>${esc(by(x.id).name)} · ${list(x.old)} → ${list(x.years)} · Revision ${x.rev} ${esc(x.reason||'')}</p>`).join('')}</details></div>
 <footer><span aria-live="polite">${batch?season+' · '+selected.size+' selected · '+counts()[0]+' first-time · '+counts()[1]+' returning':drafts.has(person)?'Unsaved changes':'Saved'}</span>${btn('clear',batch?'Clear all':'Discard')}${btn('review',batch?'Review '+selected.size+' assignments':'Review changes',batch?!selected.size:!drafts.has(person),'gold')}</footer>`
 find('.tcBody').scrollTop=scroll
 if(focus)find(focus)?.focus({preventScroll:true})
 }
 function ask(name,content,yes,action){
 beforeFocus=document.activeElement
 modal=document.createElement('dialog');modal.className='tc tcAsk';modal.setAttribute('aria-label',name)
 dlg.append(modal)
 modal.innerHTML=`<header><div><small>QA · Fictional players</small><h2>${esc(name)}</h2></div></header><div class="tcBody">${content}<p role="alert"></p></div><footer><button>Cancel</button>${yes?'<button class="gold">'+yes+'</button>':''}</footer>`
 const check=modal.querySelector('[data-confirm-years]'),save=modal.querySelector('.gold'),cancel=modal.querySelector('button')
 if(check){
 save.disabled=true
 check.onchange=()=>save.disabled=!check.checked
 }
 modal.oncancel=e=>{e.preventDefault();if(!busy&&!cancel.disabled)dismiss()}
 modal.querySelector('button').onclick=()=>{if(!busy&&!cancel.disabled)dismiss()}
 if(yes)modal.querySelector('.gold').onclick=async()=>{
 if(busy||save.disabled||check&&!check.checked)return

 if(!available())return close()
 busy=true
 try{await action();dismiss()}finally{busy=false}
 }
 modal.showModal()
 }
 function dismiss(){if(!modal)return;modal.close();modal.remove();modal=null;(beforeFocus.isConnected?beforeFocus:find('header button'))?.focus()}
 function setDraft(p,a){
 const next=[...new Set(a)].sort()
 if(list(next)===list(p.years))drafts.delete(p.id);else drafts.set(p.id,next)
 preview=false;selected.delete(p.id)
 }

 function review(){
 const rows=mode==='team'?picked().map(p=>({id:p.id,years:add(p)})):[{id:person,years:years(by(person))}]
 if(!rows.length||mode==='player'&&!drafts.has(person))return
 ask('Review changes',(mode==='team'?stats():'')+rows.map(x=>'<p><b>'+esc(by(x.id).name)+'</b><br>'+list(by(x.id).years)+' → '+(x.years.length?list(x.years):'Remove last year and cup')+'</p>').join('')+
 '<label><input type="checkbox" data-confirm-years> I verified participation for the fictional players and years shown.</label><p>Changes apply only to this preview.</p>','Confirm and save',()=>save(rows))
 }
 function close(){
 clearInterval(watcher)
 window.removeEventListener('pagehide',close)
 document.removeEventListener('visibilitychange',checkSession)
 observer.disconnect()
 dlg.querySelectorAll('dialog').forEach(d=>d.close())
 dlg.close();dlg.remove()
 if(trigger.isConnected&&trigger.getClientRects().length)trigger.focus()
 else document.querySelector('#club .ccMenu')?.focus()
 }
 function exit(){if(drafts.size||selected.size)ask('Discard unsaved changes?','Discard all selections and individual drafts?','Discard and close',close);else close()}
 dlg.oncancel=e=>{if(e.target===dlg){e.preventDefault();if(!modal)exit()}}
 dlg.oninput=e=>{if(!available())return close();if(e.target.id==='tcQuery'){query=e.target.value;find('.tcRows').innerHTML=teamRows()}}
 dlg.onchange=e=>{
 if(!available())return close()
 if(modal)return
 const el=e.target,p=by(person)
 if(el.id==='tcYear'){
 const y=+el.value;el.value=season
 const switchYear=()=>{season=y;selected.clear();query='';filter='All players';render('#tcYear')}
 if(y!==season&&selected.size)return ask('Clear selections?','Switching seasons clears the selected players.','Switch season',()=>{dismiss();switchYear()})
 switchYear();return
 }
 if(el.id==='tcPerson')person=el.value
 else if(el.id==='tcFilter')filter=el.value
 else if(el.dataset.pick){el.checked?selected.add(el.dataset.pick):selected.delete(el.dataset.pick)}
 else if(el.dataset.year)setDraft(p,el.checked?[...years(p),+el.dataset.year]:years(p).filter(y=>y!==+el.dataset.year))
 else return
 render(el.id?'#'+el.id:el.dataset.pick?'[data-pick="'+CSS.escape(el.dataset.pick)+'"]':'[data-year="'+el.dataset.year+'"]')
 }

 const checkSession=()=>{if(!available())close()}
 const observer=new MutationObserver(checkSession)
 observer.observe(document.querySelector('#club'),{attributes:true,attributeFilter:['open']})
 document.addEventListener('visibilitychange',checkSession)
 window.addEventListener('pagehide',close)
 const watcher=setInterval(checkSession,500)
 dlg.onclick=async e=>{
 const id=e.target.closest('[data-act]')?.dataset.act
 if(modal||!id)return
 receipt=[]
 if(!available()||!session())return close()
 if(id==='exit')return exit()

 if(id==='reset')return ask('Reset this preview?','Restore the original fictional players and clear drafts and sample history.','Reset preview',()=>{
  data=sample();receipt=[];selected.clear();drafts.clear();mode='team';season=data.seasons[0];person=data.players[0].id;query='';filter='All players';preview=false;dismiss();render('[data-act=team]')
 })
 if(id==='review')return review()
 if(id==='team'||id==='player'){mode=id;find('.tcBody').scrollTop=0}
 if(id==='select')shown().filter(p=>state(p)==='Ready').forEach(p=>selected.add(p.id))
 if(id==='clear')mode==='team'?selected.clear():drafts.delete(person)
 if(id==='saved'||id==='draft')preview=id==='saved'
 if(id==='clearYears')setDraft(by(person),[])
 if(id.startsWith('view-')){find('.tcBody').scrollTop=0;mode='player';person=id.slice(5)}
 render('[data-act="'+id+'"]')
 }

 dlg.addEventListener('click',e=>{
  const b=e.target.closest('[data-tier]')
  if(!b||modal||!available())return
  const k=b.dataset.tier,p=by(person)
  const box=document.createElement('div')
  box.innerHTML='<dialog class="tc tcDetail" aria-labelledby="tcName"></dialog>'
  dlg.append(box)
  box.firstChild.addEventListener('close',()=>box.remove(),{once:true})
  detail(box,k,p.badges[k],p.totals[k],'QA · Fictional · '+p.name,b)
 })
 render();dlg.showModal()
}
