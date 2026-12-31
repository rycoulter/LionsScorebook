const $=id=>document.getElementById(id),scene=$('scene'),website=document.createElement('iframe')
if(location.search){website.id='website';website.title='Homepage preview';website.setAttribute('sandbox','');document.body.prepend(website)}
const params=new URLSearchParams(location.hash.slice(1)),reduced=matchMedia('(prefers-reduced-motion: reduce)')
let last,timer,seen=false,loaded=true
const clamp=n=>Math.max(0,Math.min(1,n))
function ease(n){n=clamp(n);return n*n*(3-2*n)}
function textAt(el,v){if(el.textContent!==v)el.textContent=v}
function display(x){
 last=x;window.sample9=x.elapsed
 const d=x.d,safe=['Scheduled','Invalid draft','Time unavailable'].includes(x.status)||x.status==='Disabled'&&x.date<et(d.launch)
 $('safe').hidden=!safe
 if(safe){scene.inert=website.inert=true;document.body.dataset.phase='boot';return}
 let phase=x.phase,ms=x.elapsed
 if(phase==='reveal'&&(reduced.matches||x.reduce)&&x.playing)phase='site'
 // Load only once launch is eligible. Keep the outgoing frame until Home is ready.
 if(phase!=='teaser'&&preview&&!website.srcdoc)website.srcdoc=preview
 if(!loaded&&phase==='site'){if(document.body.dataset.phase!=='reveal'){document.body.dataset.phase='boot';return}phase='reveal';ms=7900}
 const onSite=phase==='site',launch=phase==='reveal',p=clamp(x.progress||0)
 if(document.body.dataset.phase!==phase){scene.scrollTop=0;document.body.dataset.phase=phase;if(!location.search)$('leave').focus({preventScroll:true})}
 scene.inert=onSite;website.inert=!onSite;website.tabIndex=onSite?0:-1
 if(onSite){website.style.visibility='visible';website.style.opacity=1;home();return}
 const set=(name,value)=>document.body.style.setProperty('--'+name,value)
 if(launch){
  const sweep=ease((ms-500)/1500),handoff=loaded?ease((ms-8000)/1000):0
  set('sweep',(-25+150*sweep)+'%')
  set('room',ease((ms-500)/1200))
  set('copy',ease((ms-1550)/1050)*(1-ease((ms-8000)/440)))
  set('focus',1-ease((ms-8000)/440));set('beam',.82*sweep)
  set('fade',location.search?1-handoff:1)
  website.style.opacity=ease((ms-8440)/560);website.style.visibility=handoff?'visible':'hidden'
  textAt(document.querySelector('.reveal-copy h1'),d.welcome);textAt(document.querySelector('.reveal-copy .description'),d.support)
 }else{
  website.style.visibility='hidden'
  set('rim',.018+.71*ease(p/.63))
  set('rimEnd',(18+54*Math.sqrt(p))+'%')
  set('bright',.17+.5*p)
  set('lit',.62*ease((p-.095)/.86))
  set('litEnd',(20+76*p)+'%')
  set('halo',.02+.32*p*p)
  textAt(document.querySelector('.teaser-copy h1'),d.title)
  textAt(document.querySelector('.teaser-copy .description'),d.copy)
  const s=Math.max(0,Math.ceil(x.seconds))
  for(let [k,v] of Object.entries({dd:Math.floor(s/86400),hh:Math.floor(s/3600)%24,mm:Math.floor(s/60)%60,ss:s%60}))textAt($(k),String(v).padStart(2,'0'))
 }
 textAt($('footdate'),x.label)
}

const {et}=identityClock
if(!location.search){
 document.body.append($('leave'));$('enter').hidden=true
 document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();$('leave').click()}
 if(['PageDown','PageUp','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();scene.scrollBy(0,(e.key.endsWith('Up')?-1:1)*scene.clientHeight*.6)}
 if(e.key==='Tab'){e.preventDefault();$('leave').focus()}
 })
}
let preview=''
function home(){}
$('enter').onclick=$('leave').onclick=()=>parent.postMessage('skip',location.origin)
window.onmessage=e=>{
 if(e.origin!==location.origin||e.source!==parent)return
 if(e.data?.type==='preview')preview=e.data.html
 if(e.data?.type==='frame')display(e.data.x)
}
if(parent!==window){
 if(!location.search)document.body.classList.add('public')
 else parent.postMessage('ready',location.origin)
}



