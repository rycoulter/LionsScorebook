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
 <div class="tcInside"><div class="tcPair"><div aria-live="polite" class="tcFeature"></div><div><small>Earned tiers</small>${items.map((e,i)=>`<button class="tcEarn" data-index="${i}">${art(k,e.tier)}<span><strong>${e.tier} ${label(k)}</strong><br>${e.basis==='automatic'?'Regular season through 2027':e.basis==='owner'?'Approved milestone':e.basis==='career'?'Career total':esc(e.date)}</span>›</button>`).join('')}</div></div>
 ${total===null?'Career total under review':`<div class="tcProgress"><small>Next milestone</small><div><strong>${num(total)} / ${goal/mult} ${label(k)}</strong><b>${goal-total} ${mult===3?'out'+(goal-total===1?'':'s'):label(k).toLowerCase()} to go</b></div><progress aria-label="Progress toward next milestone" max="${goal}" value="${total}"></progress><div>${total-items[0].tier*mult} ${mult===3?'outs':label(k).toLowerCase()} since reaching ${items[0].tier}<span>${Math.floor(100*total/goal)}% of ${goal/mult}</span></div></div>`}Regular season · Partial coverage since 2019 (batting) and 2020 (pitching)</div>`
 const choose=i=>{
 const e=items[i]
 dlg.querySelector('.tcFeature').innerHTML=art(k,e.tier,true)+`<div><small>${i?'Earned':'Highest earned'}</small><h2>${e.tier} ${label(k)}</h2>${e.basis==='automatic'?'Regular season through 2027':e.basis==='owner'?'Approved milestone':e.basis==='career'?'Verified career total · through 2026':esc(e.date)+'<br>vs. '+esc(e.opponent)}</div>`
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
export function open(trigger,active,fetchBadges){
 if(!active()||document.querySelector('#tcRead'))return
 const dlg=document.createElement('dialog')
 dlg.id='tcRead';dlg.className='tc';dlg.setAttribute('aria-label','Career badges')
 document.body.append(dlg)
 dlg.innerHTML='<header><small>Career badges · Read only</small><button type="button">Close</button></header><div class="tcBody" aria-live="polite"></div>'
 const body=dlg.querySelector('.tcBody')
 let run=0,expiry
 const reset=()=>{run++;clearTimeout(expiry);dlg.querySelector('dialog[open]')?.close();body.replaceChildren()}
 const close=()=>{reset();dlg.close()}
 dlg.querySelector('button').onclick=close
 function clear(){reset();body.textContent='Reopen to check current records.'}
 async function load(){
  reset()
  const n=run
  body.textContent='Checking verified records…'
  try{
   const data=await fetchBadges()
   if(n!==run||!dlg.open||!active()||!navigator.onLine||document.hidden)return
   if(data.season!==2027||!Array.isArray(data.players)||!Number.isInteger(data.excluded))throw Error()
   expiry=setTimeout(clear,60000)
   body.innerHTML='<h2>2027 active roster</h2><p>Verified career milestones only · Regular season<br>Batting from 2019 (partial) · Pitching from 2020</p><p>'+data.players.length+' linked · '+data.excluded+' excluded</p>'
   for(const {name,medals} of data.players){
    const section=document.createElement('section')
    section.innerHTML='<h3>'+esc(name)+'</h3>'+ (groups(Object.fromEntries(Object.entries(medals).map(([k,v])=>[k,v.items])))||'<p>No verified badges to show.</p>')+'<div data-dialog></div>'
    section.onclick=e=>{
     const b=e.target.closest('[data-tier]')
     if(!b)return
     if(!active()||!navigator.onLine)return close()
     const k=b.dataset.tier,box=section.querySelector('[data-dialog]')
     box.innerHTML='<dialog class="tc tcDetail" aria-labelledby="tcName"></dialog>'
     detail(box,k,medals[k].items,medals[k].total,name,b)
    }
    body.append(section)
   }
  }catch{if(n===run){reset();body.textContent='Badges unavailable. Check staff access and current Milestones records.'}}
 }
 const onVisibility=()=>document.hidden?clear():load()
 window.addEventListener('blur',clear)
 window.addEventListener('focus',load)
 const timer=setInterval(()=>{if(!active()||!navigator.onLine)close()},200)
 window.addEventListener('offline',close)
 window.addEventListener('pagehide',close)
 document.addEventListener('visibilitychange',onVisibility)
 dlg.onclose=()=>{reset();clearInterval(timer);window.removeEventListener('blur',clear);window.removeEventListener('focus',load);window.removeEventListener('offline',close);window.removeEventListener('pagehide',close);document.removeEventListener('visibilitychange',onVisibility);dlg.remove();if(trigger.isConnected)trigger.focus()}
 dlg.style.cssText='width:min(1100px,96vw);height:92dvh;max-height:96dvh;overflow:hidden;display:flex;flex-direction:column';dlg.showModal();load()
}


