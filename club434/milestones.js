window.LionsCareerAccess ??= Object.freeze({watch:true,badges:true,titles:true,listing:false,profiles:false})
// Staff only. No local persistence or fallback to demonstration data.
const milestones=(()=>{
 const project='https://oxtikmowvunvicgvvdqa.supabase.co'
 const capability=key=>window.LionsCareerAccess?.[key]===true&&connected()
 const available=()=>capability("watch")
 const connected=()=>location.origin==='https://www.oakmontlions.com'&&location.pathname.startsWith('/')&&window.ScorebookSupabase?.url===project
 async function remoteRequest(body){
  const api=window.ScorebookSupabase
  if(!capability(body.op==='badges'?'badges':'watch')||!navigator.onLine)throw Error('Connect to Clubhouse and reopen Milestone Watch.')
  const {data,error}=await api.getClient().auth.getSession()
  if(error||!data?.session?.access_token)throw Error('Sign in again.')
  const request={method:'POST',body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',apikey:api.publishableKey,Authorization:'Bearer '+data.session.access_token}}
  for(let i=0;i<2;i++){
   let res,value
   try{
    res=await fetch(project+'/functions/v1/d10/staff',{...request,signal:AbortSignal.timeout(20000)})
    value=await res.json()
   }catch{
    if(!i&&body.operation)continue
    throw Error('Connection interrupted. Reopen and check the saved state before retrying.')
   }
   if(!res.ok)throw Error(({milestones_disabled:'Milestones is disabled.',staff_required:'Staff sign-in required.',inventory_hold:'Confirm the game inventory and order before proceeding.',frozen:'Milestone processing is paused.',review_required:'Records changed or require review. Close and reopen Milestone Watch.'})[value.code]||'Milestones unavailable. Sign in again or retry later.')
   if(!value.result)throw Error('Review required.')
   return value.result
  }
 }

  const format=(v,k)=>k==='INN'?String(Math.floor(v/3))+(v%3?'.'+v%3:''):String(v);
function ranked(rows){
 return rows.filter(x=>x&&x.v>=0&&x.v<x.end).sort((a,b)=>b.v*a.end-a.v*b.end||a.name.localeCompare(b.name)||a.i-b.i);
}
function choose(rows,locks){
 const used=new Set(),pool=ranked(rows);
 const slots=locks.map(key=>{
  const x=pool.find(t=>t.key===key);
  if(!x||used.has(x.id))return null;
  used.add(x.id);return x;
 });
 return slots.map(x=>{
  if(x)return x;
  const next=pool.find(t=>!used.has(t.id)&&t.v*4>=3*t.end);
  if(next)used.add(next.id);
  return next||null;
 });
}
  const ui=milestoneUI,labels=['The Chase','Milestone Tracker','On Deck'];
  const titles=['Stats Overview','Lions All Time Leaders','Game Day Center'];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const permitted=()=>available()&&document.querySelector('#club[open]')&&isAdminMode()&&accessMode==='admin'&&supabaseAdminEmail;
  function placement(host,key,list,privateView=false){
    const root=host.shadowRoot||host.attachShadow({mode:'open'});
    if(root.openBreakdown)root.removeEventListener('click',root.openBreakdown);
    const idx='ABC'.indexOf(key[0]);
    if(!list?.length){root.innerHTML=privateView?'<p style="color:white">No eligible milestones. Hidden for fans.</p>':'';return}
    root.innerHTML=`<style>${ui.publicCss}
      :host{min-width:0}button:focus-visible{outline:3px solid #ffd180;outline-offset:-3px}
      .head{gap:10px}.head .tag{font-size:11px}dialog{box-sizing:border-box}
      .entry,.tile,.short,.deck{min-width:0;overflow-wrap:anywhere}
      ${privateView?'.A{display:grid;gap:8px}.tile{min-height:118px}.tile+.tile{margin-top:0}':''}
      @container(max-width:500px){.annual{overflow-x:auto}.annual>div{min-width:26px}.hero{flex-wrap:wrap}.ring{flex-shrink:0}.entry .left{white-space:normal}}
    </style><div class="head"><div><h2>Milestone Watch</h2>
      <p>Regular season · Private preview · ${key[0]==='C'?'No lineup assumed · ':''}* NABA coverage · 2019 batting is partial. Pitching starts in 2020.</p></div>
      <span class="tag">${labels[idx]}</span></div>
      <div class="${privateView?'':'solo'}"><div class="${key[0]}">${ui.views[idx](list)}</div></div>
      <dialog id="pop" aria-labelledby="title"></dialog>`;
    root.openBreakdown=e=>{
      const item=e.target.closest('[data-row]');
      if(item)ui.show(root,list.find(x=>x.i===Number(item.dataset.row)));
    };
    root.addEventListener('click',root.openBreakdown);
  }
    // This adapter has no client, app state, persistence or shared game references.
  function rehearsalModel(){
    const modules={'node:assert/strict':ok=>{if(!ok)throw Error('Invalid practice roster')}}
    const factories={}
function require(id){
 if(Object.hasOwn(modules,id))return modules[id]
 if(!Object.hasOwn(factories,id))throw Error('Unknown module')
 const m={exports:{}};factories[id](m);return modules[id]=m.exports
}
factories['./registry.cjs']=function(module){
const {rules,next}=require('./targets.cjs')
const titles={Batting:{G:'games played',R:'runs',H:'hits','2B':'doubles','3B':'triples',HR:'home runs',RBI:'RBI',SB:'stolen bases',BB:'walks'},Pitching:{G:'pitching appearances',GS:'starts',INN:'innings pitched',SO:'strikeouts',W:'wins',CG:'complete games',SV:'saves',SHO:'shutouts'}}
function registry(data,count){
 const rows=new Map(),held={}
 for(const [source,fields] of Object.entries(rules)){
  const players=data[source+'-career'],annual=data[source+'-regular']
  for(const p of players)for(const k of Object.keys(fields)){
   const id=p.ID,key=[id,source,k].join('/'),years=annual.filter(y=>y.ID===id)
   const total=count(p[k],k)
   if(!id||players.filter(v=>v.ID===id).length!==1||!years.length||total===null||new Set(years.map(y=>y.Year)).size!==years.length||
      years.some(y=>!Number.isInteger(y.Year)||y.Year>2026||count(y[k],k)===null)||years.reduce((s,y)=>s+count(y[k],k),0)!==total){
    held[source+'.'+k]=(held[source+'.'+k]||0)+1;continue
   }
   const t=next(source,k,total)
   rows.set(key,{id,k,i:rows.size,t,key:key+'/regular/'+t,p:Number(source==='Pitching'),name:p.Name.split(', ').reverse().join(' '),years:years.map(y=>({Year:y.Year,[k]:y[k]})),total,end:count(t,k),goal:t+' '+titles[source][k],abbr:k==='INN'?'IP':k})
  }
 }
 return {rows,held}
}
module.exports={registry}

}
factories['./targets.cjs']=function(module){
const rules=require('./thresholds.json')
function next(discipline,k,units){
 const list=rules[discipline]?.[k],scale=k==='INN'?3:1
 if(!Array.isArray(list)||!Number.isSafeInteger(units)||units<0)return null
 const last=list.at(-1),step=last-list.at(-2)
 return list.find(x=>x*scale>units)??(last+step*(1+Math.floor((units-last*scale)/(step*scale))))
}
function crossed(d,k,before,after){
 const result=[]
 for(let x=next(d,k,before);x!==null&&x*(k==='INN'?3:1)<=after;x=next(d,k,x*(k==='INN'?3:1)))result.push(x)
 return result
}
function target(row,n){
 const t=next(row.p?'Pitching':'Batting',row.k,n),end=t*(row.k==='INN'?3:1)
 if(t===null)return null
 return {...row,t,end,key:row.key.split('/').slice(0,-1).concat(t).join('/'),goal:t+row.goal.slice(String(row.t).length)}
}
module.exports={next,crossed,target,rules}

}
factories['./source.cjs']=function(module){
// Only normalized inside the trusted, consistent database read.
const assert=require('node:assert/strict')
function roster(y,season,members,hash){
 const s=season[0],published=new Map()
 if(s?.available===true&&Array.isArray(s.snapshot)){
  for(const p of s.snapshot){
   assert(p.id&&!published.has(p.id),'Ambiguous published roster')
   published.set(p.id,p)
  }
 }
 const people=members.map(({id,data})=>{
  const withdrawn=s?.withdrawn?.includes(id)!==false
  const item=published.get(id)
  const listed=data.visible===true&&!withdrawn&&!!item
  return {id,season:y,listed,withdrawn,active:data.active===true,eligible:data.eligible===true,
    verifiedAliases:[],published:listed?item:null}
 })
 return {people,revision:hash([y,people]),complete:season.length===1&&published.size>0&&people.length>0}
}
function committed(x){
 const m=x.manualRecord,l=m?.line
 if(!x.is_final||x.status!=='completed'||x.scoringSource!=='manual'||x.pendingScoring||x.cancelledAt||x.canceledAt||
    m?.version!==1||typeof m.commitId!=='string'||!m.commitId.trim()||m.lineStatus!=='confirmed'||!Number.isFinite(Date.parse(m.updatedAt))||
    l?.version!==2||l.gameId!==x.id||!['home','away'].includes(x.lionsSide)||l.home!==(x.lionsSide==='home'?'lions':'opponent'))return false
 const n=l.rows?.lions?.halves?.length
 if(!Number.isInteger(n)||n<1||n>99||(l.confirmedInnings!=null&&l.confirmedInnings!==n))return false
 return ['lions','opponent'].every(k=>{
  const r=l.rows[k],other=k==='lions'?'opponent':'lions'
  return r?.score===x.score?.[k]&&Number.isInteger(r?.score)&&Array.isArray(r.halves)&&r.halves.length===n&&
    r.halves.every((v,i)=>v?.state==='played'?Number.isInteger(v.runs)&&v.runs>=0:
      v?.state==='skipped'&&k===l.home&&i===n-1&&r.score>x.score[other])&&
    r.halves.reduce((sum,h)=>sum+(h.state==='played'?h.runs:0),0)===r.score
 })
}
const eastern=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(t)
module.exports={roster,committed}

}
factories['./verified-facts.cjs']=function(module){
// Trusted local projection only. UTC, preserve PostgreSQL microseconds. Never accept a browser revision.
const {committed}=require('./source.cjs'),{count}=require('./career.cjs')
const stat={R:['bat','runs'],'2B':['bat','doubles'],'3B':['bat','triples'],HR:['bat','hr'],BB:['bat','bb'],GS:['pitch','gs'],SHO:['pitch','sho'],W:['pitch','decision'],SV:['pitch','decision'],H:['bat','h'],RBI:['bat','rbi'],SB:['bat','sb'],SO:['pitch','k'],INN:['pitch','ip'],CG:['pitch','cg']}
function supportedHits(row,hits){
 // Coverage attests participation for this revision. Only manual H can stand alone.
 const v=row.values
 const valid=x=>(typeof x==='string'||typeof x==='number')&&/^\d+$/.test(String(x))&&Number.isSafeInteger(+x)&&+x<=999
 const supplied=x=>x!==null&&x!==undefined&&x!==''
 if(!valid(v.h)||+v.h!==hits)return false
 if(supplied(v.ab)&&(!valid(v.ab)||hits>+v.ab))return false
 const parts=[v.singles,v.doubles,v.triples,v.hr].filter(supplied)
 if(!parts.every(valid))return false
 const sum=parts.reduce((a,b)=>a+Number(b),0)
 if(parts.length===4)return sum===hits
 return row.hitMode==='manual'&&sum<=hits
}
function project(s,g,links,absent=new Set(),seq){
 const m=/^(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?Z$/.exec(g.updated_at)
 if(!m||!g.id)throw Error('Unproven revision')
 const rev=seq??(Date.parse(m[1]+'Z')*1000+Number((m[2]||'').padEnd(6,'0')))
 if(!Number.isSafeInteger(rev))throw Error('Invalid revision')
 // Only the trusted source adapter can attach a verified game-day ordinal.
 const o=g.officialOrder
 const order=o?.verified===true&&o.game===g.id&&o.date===g.date&&o.revision===g.updated_at&&
  Number.isSafeInteger(o.sequence)&&o.sequence>0?o.sequence:null
 const meta={game:g.id,date:g.date,scope:g.gameType,rev,opponent:g.opponent,order}
 if(g.gameType!=='regular'||!/^2027-\d\d-\d\d$/.test(g.date))return s.ingest(meta)
 const r=g.manualRecord
 if(!committed(g)||g.acknowledged!==true||g.ackCommit!==r.commitId)return s.ingest({...meta,final:false})
 const result=[]
 for(const t of s.rows.filter(Boolean)){
  const ids=links.filter(l=>l.archive===t.id&&l.verified)
  const player=ids[0]?.player
  const unique=ids.length===1&&player&&links.filter(l=>l.player===player&&l.verified).length===1

  const [role,k]=t.k==='G'?[t.p?'pitch':'bat','appearance']:stat[t.k]||[]
  if(unique&&absent.has(role+":"+player))continue
  const rows=r.stats?.lions?.[role]?.filter(x=>x.id===player)||[]
  const effective=(role==='bat'?g.hittingStatEdits:g.pitchingStatEdits)?.[player]
  const raw=rows[0]?.values?.[k]
  const decision=raw==='W'||raw==='L'||raw==='SV'
  const explicitSave=t.k==='SV'&&raw!=='SV'&&rows[0]?.values?.sv!==''&&rows[0]?.values?.sv!=null
  const value=explicitSave?rows[0].values.sv:k==='appearance'?1:k==='decision'?(decision?Number(raw===t.k):null):raw,n=count(value,t.k)
  const matched=explicitSave?(n===effective?.stats?.sv&&n<=1&&(!decision||n===0)):k==='appearance'||(k==='decision'?(raw==='SV'?effective?.stats?.sv===1:effective?.stats?.decision===(raw==='W'?'win':'loss')):n===(k==='ip'?effective?.stats?.outs:count(effective?.stats?.[k],t.k)))
  const verified=!!(unique&&role&&g.confirmedRoles?.[role]===r.commitId&&rows.length===1&&effective?.playerId===player&&effective.gameId===g.id&&effective.manualAppearance===true&&Number.isSafeInteger(n)&&n<=999&&matched&&(t.k!=="H"||supportedHits(rows[0],n))&&require('./credit.cjs')(g,player,t.k,n))
  const source=t.p?'Pitching':'Batting'
  if(!unique&&!s.history(t).some(l=>l.game===g.id))continue
  result.push(s.ingest({...meta,source,id:t.id,stat:t.k,final:true,value:verified?value:null,verified}))
 }
 return result
}
module.exports={project}


}
factories['./thresholds.json']=function(module){
module.exports={
  "Batting": {
    "G": [
      50,
      100,
      150,
      200
    ],
    "H": [
      25,
      50,
      100,
      150,
      200
    ],
    "R": [
      50,
      100,
      150
    ],
    "RBI": [
      50,
      100,
      150
    ],
    "2B": [
      20,
      40,
      60
    ],
    "3B": [
      5,
      10,
      15,
      20
    ],
    "HR": [
      5,
      10,
      15,
      20
    ],
    "SB": [
      25,
      50,
      75,
      100
    ],
    "BB": [
      25,
      50,
      75,
      100
    ]
  },
  "Pitching": {
    "G": [
      20,
      40,
      60
    ],
    "GS": [
      10,
      20,
      30
    ],
    "INN": [
      50,
      100,
      150,
      200
    ],
    "SO": [
      25,
      50,
      100,
      150,
      200
    ],
    "W": [
      5,
      10,
      15,
      20
    ],
    "CG": [
      5,
      10,
      15,
      20
    ],
    "SV": [
      3,
      5,
      10,
      15
    ],
    "SHO": [
      3,
      5,
      10,
      15
    ]
  }
}

}
factories['./career.cjs']=function(module){
const data=archive, sizes={A:3,B:6};
const units={INN:'outs',SO:'strikeouts',G:'games',H:'hits',RBI:'RBI',CG:'complete games',SB:'steals'};
function count(v,k){
 if(v==null||!(k==='INN'?/^\d+(?:\.[012])?$/:/^\d+$/).test(String(v)))return null;
 const [a,b=0]=String(v).split('.');
 return k==='INN'?Number(a)*3+Number(b):Number(a);
}
const format=(v,k)=>k==='INN'?String(Math.floor(v/3))+(v%3?'.'+v%3:''):String(v);
function ranked(rows){
 return rows.filter(x=>x&&x.v>=0&&x.v<x.end).sort((a,b)=>b.v*a.end-a.v*b.end||a.name.localeCompare(b.name)||a.i-b.i);
}
function choose(rows,locks){
 const used=new Set(),pool=ranked(rows);
 const slots=locks.map(key=>{
  const x=pool.find(t=>t.key===key);
  if(!x||used.has(x.id))return null;
  used.add(x.id);return x;
 });
 return slots.map(x=>{
  if(x)return x;
  const next=pool.find(t=>!used.has(t.id)&&t.v*4>=3*t.end);
  if(next)used.add(next.id);
  return next||null;
 });
}
const registry=require('./registry.cjs').registry(data,count)
class Career{
 constructor(){
  this.rows=[];this.changes=new Map();this.gameHeads=new Map();this.events=new Map();this.version=0;
  this.pins=Object.fromEntries(Object.entries(sizes).map(([k,n])=>[k,Array(n).fill(null)]));
  this.retired=new Set();this.allowed=true;
 }
 history(x){
  const days=new Map()
  for(const g of this.changes.values()){
   if(g.id!==x.id||g.stat!==x.k||g.source!==(x.p?'Pitching':'Batting'))continue
   if(!days.has(g.date))days.set(g.date,[])
   days.get(g.date).push(g)
  }
  return [...days.keys()].sort().flatMap(day=>{
   const group=days.get(day)
   if(group.length===1)return group
   const known=group.every(l=>Number.isSafeInteger(l.order)&&l.order>0)&&new Set(group.map(l=>l.order)).size===group.length
   return known?group.sort((a,b)=>a.order-b.order):group.map(l=>({...l,unordered:true}))
  })
 }
 project(x){
  const lines=this.history(x);
  if(lines.some(g=>g.hold)||this.retired.has(x.id))return null;
  const v=x.total+lines.reduce((s,g)=>s+g.value,0)
  x=require('./targets.cjs').target(x,v);if(!x)return null
  const gap=x.end-v;
  return {...x,v,gap,n:format(v,x.k),pct:(v/x.end*100).toFixed(1),unit:gap===1?(units[x.k]||x.goal.slice(String(x.t).length+1)).replace(/s$/,''):(units[x.k]||x.goal.slice(String(x.t).length+1))};
 }
 ingest(g){
  if(!g.game||!Number.isSafeInteger(g.rev)||g.rev<1)return 'excluded';
  // Observe game chronology before looking up any individual statistic.
  const head=this.gameHeads.get(g.game);
  if(head&&g.rev<head.rev)return 'stale';
  if(g.scope!=='regular'||!/^2027-\d\d-\d\d$/.test(g.date)){
   // Keep the high-water mark even for exclusions received before their original final.
   if(head?.rev===g.rev&&head.excluded)return 'duplicate'
   const affected=[...this.changes].filter(([,l])=>l.game===g.game)
   const dispute=head?.rev===g.rev
   this.gameHeads.set(g.game,{rev:g.rev,final:false,excluded:true,scope:g.scope,date:g.date})
   for(const [key,line] of affected){
    if(dispute)this.changes.set(key,{...line,hold:true,reason:'Disputed'})
    else this.changes.delete(key)
   }
   this.version++
   for(const [,line] of affected)this.recompute(line)
   return dispute?'disputed':'excluded'
  }
  if(g.final===false){
   if(head?.rev===g.rev&&!head.final)return 'duplicate';
   this.gameHeads.set(g.game,{rev:g.rev,final:false});
   const affected=[...this.changes].filter(([,l])=>l.game===g.game);
   for(const [key,l] of affected)this.changes.set(key,{...l,hold:true,reason:'Reopened'});
   this.version++;
   for(const [,l] of affected)this.recompute(l);
   return 'review';
  }
  if(g.final!==true)return 'excluded';
  if(head?.rev===g.rev&&!head.final)return 'review';
  // Other lines from the same final revision may still arrive separately.
  if(!head||g.rev>head.rev)this.gameHeads.set(g.game,{rev:g.rev,final:true});
  const row=this.rows.find(x=>x&&x.id===g.id&&x.k===g.stat&&x.p===Number(g.source==='Pitching'));
  if(!row||!['Batting','Pitching'].includes(g.source))return 'review';
  const key=JSON.stringify([g.game,g.source,g.stat,g.id]),old=this.changes.get(key);
  const value=count(g.value,g.stat),next={...g,value,hold:g.verified!==true||value===null};
  if(old&&g.rev<old.rev)return 'stale';
  if(old&&g.rev===old.rev){
   // Replaying either side cannot resolve a dispute. Require a newer verified final.
   if(old.reason==='Disputed')return 'disputed';
   if(old.value===value&&old.verified===g.verified&&old.date===g.date&&old.opponent===g.opponent&&old.order===g.order)return 'duplicate';
   this.changes.set(key,{...old,hold:true,reason:'Disputed',conflictingValue:value});
   this.version++;
   this.recompute(old);
   return 'disputed';
  }
  this.changes.set(key,next);this.version++;
  this.recompute(next);
  return next.hold?'review':'accepted';
 }
 recompute(row){
  for(const base of this.rows.filter(t=>t&&t.id===row.id&&t.k===row.stat&&t.p===Number(row.source==='Pitching'))){
   const {target}=require('./targets.cjs')
   const end=base.total+this.history(base).filter(l=>!l.hold).reduce((v,l)=>v+l.value,0)
   const targets=new Map([...this.events.values()].filter(e=>e.id===base.id&&e.p===base.p&&e.k===base.k).map(e=>[e.key,target(base,e.end-1)]))
   for(let x=target(base,base.total);x&&x.end<=end;x=target(base,x.end))targets.set(x.key,x)
   for(const x of targets.values()){
   const lines=this.history(x),event=this.events.get(x.key),valid=this.project(x);
   let previous=x.total,cross,ambiguous=false
   // Unordered days can contribute totals but cannot identify the crossing game.
   if(!this.retired.has(x.id))for(let i=0;i<lines.length;){
    const line=lines[i++]
    if(line.unordered){
     const day=[line]
     while(i<lines.length&&lines[i].date===line.date)day.push(lines[i++])
     if(day.some(l=>l.hold))break
     const total=day.reduce((n,l)=>n+l.value,0)
     if(previous<x.end&&previous+total>=x.end){ambiguous=true;break}
     previous+=total
     continue
    }
    if(line.hold)break
    if(previous<x.end&&previous+line.value>=x.end){cross=line;break}
    previous+=line.value
   }
   if(!cross&&!event&&!ambiguous)continue
   const signature=cross?JSON.stringify(lines.slice(0,lines.indexOf(cross)+1).map(l=>[l.game,l.rev])):null;
   if(signature&&event?.signature===signature)continue;
   this.events.set(x.key,{...x,lines,previous,signature,cross,status:ambiguous?'Game order required':cross?'Review':valid?'Corrected':lines.find(l=>l.hold&&l.reason)?.reason||'Unresolved',
    works:(event?.works||[]).map(w=>({...w,held:true}))});
   }
  }
 }
 api(staff,request={}){
  const {op,version,key,pins}=request;
  const rows=ranked(this.rows.filter(Boolean).map(x=>this.project(x)));
  if(op==='fan')return Object.fromEntries(Object.entries(this.pins).map(([k,v])=>[k,choose(rows,v).filter(Boolean)]));
  if(!staff||!this.allowed)throw Error('Staff access required');
  if(op!=='read'){
   if(version!==this.version)throw Error('Records changed. Reopen for review.');
   const e=this.events.get(key);
   if(op==='save'){
    if(!Object.hasOwn(this.pins,key)||!Array.isArray(pins)||pins.length!==this.pins[key].length)throw Error('Invalid placement');
    const selected=choose(rows,pins);
    if(pins.some((pin,i)=>pin!==null&&pin!==selected[i]?.key))throw Error('Resolve unavailable or duplicate pins');
    this.pins[key]=pins.slice();
   }else if(op==='verify'&&e?.cross&&e.signature&&e.status==='Review'&&request.confirm===true)e.status='Verified';
   else if(op==='done'&&e?.cross&&e.signature&&e.status==='Verified')e.status='Completed';
   else if(op==='export'&&e?.cross&&e.signature&&e.status==='Verified')return true;
   else throw Error('Review required');
   this.version++;
  }
  return structuredClone({version:this.version,rows,games:{},pins:this.pins,events:[...this.events.values()]});
 }
}
module.exports={registry,Career,choose,ranked,count}
}
factories['./credit.cjs']=function(module){
function scoreDraftModel(){
  const keys=["lions","opponent"];
  function create(){
    const row=()=>({score:"",runs:Array(7).fill(""),hits:"",errors:""});
    return {lions:row(),opponent:row(),innings:""};
  }
  const number=(raw,max=99)=>typeof raw==="string"&&/^(0|[1-9]\d*)$/.test(raw)&&Number(raw)<=max;
  function analyze(data,home){
    const away=keys.find(k=>k!==home), count=data.lions.runs.length;
    const invalid=[], totals={}, complete={};
    if(data.innings!==""&&(!number(data.innings)||Number(data.innings)!==count))invalid.push("innings");
    const result=keys.every(k=>number(data[k].score));
    for(const k of keys){
      const row=data[k];
      for(const field of ["score","hits","errors"]){
        if(row[field]!==""&&!number(row[field],field==="score"?99:999))invalid.push(k+"."+field);
      }
      let sum=0,seen=false;
      complete[k]=true;
      row.runs.forEach((v,i)=>{
        if(v===""){complete[k]=false;return}
        if(v==="X"&&k===home&&i===count-1&&(!data.innings||Number(data.innings)===count)&&result&&Number(row.score)>Number(data[away].score))return;
        if(!number(v)){invalid.push(k+"."+i);complete[k]=false;return}
        seen=true;sum+=Number(v);
      });
      totals[k]=seen||complete[k]?sum:null;
    }
    const full=Number(data.innings)===count&&keys.every(k=>complete[k]);
    const mismatch=result&&full&&keys.some(k=>totals[k]!==Number(data[k].score));
    const outcome=!result?"":data.lions.score===data.opponent.score?"Tie":Number(data.lions.score)>Number(data.opponent.score)?"Lions win":"Lions loss";
    return {invalid,totals,full,mismatch,result,outcome};
  }
  function resize(data,n){
    if(!Number.isInteger(n)||n<1||n>99)return false;
    if(keys.some(k=>data[k].runs.slice(n).some(v=>v!=="")))return false;
    for(const k of keys)while(data[k].runs.length<n)data[k].runs.push("");
    for(const k of keys)data[k].runs.length=n;
    return true;
  }
  function eligible(g){
    if(g?.id&&gameIsFinal(g)&&!g.cancelledAt&&!g.canceledAt)
      return g.manualRecord?.version===1||(!g.manualRecord&&![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(m=>Object.keys(m||{}).length));
    return !!g?.id&&["scheduled","rescheduled","active"].includes(g.status)&&!gameIsFinal(g)&&!gameIsPostponed(g)&&
      !g.cancelledAt&&!g.canceledAt&&!g.events?.length&&!g.atBat?.pitches?.length&&!g.currentPlateAppearanceId&&
      !g.pendingScoring&&!g.score?.lions&&!g.score?.opponent&&
      ![g.boxScoreLineEdits,g.hittingStatEdits,g.pitchingStatEdits].some(map=>Object.keys(map||{}).length);
  }
  // Local-only envelope. Never attach a proposal to a syncable game.
  function validate(d,home){
    if(!keys.includes(home)||!d||typeof d.innings!=="string")return false;
    if(!keys.every(k=>Array.isArray(d[k]?.runs)&&d[k].runs.length>0&&d[k].runs.length<=99&&
      d[k].runs.length===d.lions.runs.length&&[d[k].score,d[k].hits,d[k].errors,...d[k].runs].every(v=>typeof v==="string")))return false;
    return !analyze(d,home).invalid.length;
  }
  function encode(d,id,home){
    if(!id||!validate(d,home))throw Error("Invalid line");
    const value=v=>v===""?null:Number(v);
    const rows={};
    for(const k of keys){
      const r=d[k];
      rows[k]={score:value(r.score),hits:value(r.hits),errors:value(r.errors),
        halves:r.runs.map(v=>v===""?{state:"unknown"}:v==="X"?{state:"skipped"}:{state:"played",runs:Number(v)})};
    }
    return {version:2,gameId:id,home,confirmedInnings:value(d.innings),rows};
  }
  function decode(record,id,home){
    if(record==null)return create();
    if(record.version===1&&validate(record.data,home)){
      // An explicit 376 length can coexist with partial halves.
      return structuredClone(record.data);
    }
    const line=record.line;
    if(![2,3].includes(record.version)||line?.version!==2||line.gameId!==id||line.home!==home)throw Error("Incompatible line");
    const text=n=>{if(n===null)return "";if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid number");return String(n)};
    const d={innings:text(line.confirmedInnings)};
    for(const k of keys){
      const r=line.rows[k];
      d[k]={score:text(r.score),hits:text(r.hits),errors:text(r.errors),runs:r.halves.map(h=>{
        if(h.state==="played"&&h.runs!=null)return text(h.runs);
        if(h.runs===undefined&&(h.state==="skipped"||h.state==="unknown"))return h.state==="unknown"?"":"X";
        throw Error("Invalid half");
      })};
    }
    if(!validate(d,home))throw Error("Invalid line");
    return d;
  }
  function canConfirm(d,home){
    const a=analyze({...d,innings:String(d.lions.runs.length)},home);
    return a.full&&!a.invalid.length;
  }
  return {keys,create,number,analyze,resize,eligible,encode,decode,canConfirm};
}

function pitchingCredit(data,home,k,pitch,proof,analysis,batters=[]){
 const other=k==="lions"?"opponent":"lions",offense=data[other],last=offense.runs.at(-1);
 const starter=pitch.find(r=>r.id===proof?.starter);
 const number=v=>typeof v==="string"&&/^(0|[1-9]\d{0,2})$/.test(v);
 const outs=v=>typeof v==="string"&&/^\d{1,2}(?:\.[012])?$/.test(v)?3*parseInt(v,10)+Number(v.split(".")[1]||0):null;
 const totals=pitch.map(r=>outs(r.values.ip));
 const actual=Number(proof?.outs),max=offense.runs.length*3;
 const walkoff=other===home&&Number(offense.score)>Number(data[k].score)&&Number(offense.score)-Number(last)<=Number(data[k].score);
 const low=last==="X"||walkoff?max-3:max,high=last==="X"?max-3:walkoff?max-1:max;
 const signature=JSON.stringify([home,data.innings,data.lions.score,data.opponent.score,data.lions.runs,data.opponent.runs,proof?.outs,proof?.starter,pitch.map(r=>[r.id,r.values.ip,r.values.runs,r.values.earnedRuns,r.values.decision,r.values.sv])]);
 const result={starter,signature};
 const hold=message=>({...result,message});
 if(!starter)return hold("Starter unknown · Select a verified starter beside a pitcher.");
 if(!analysis.full||analysis.invalid.length||analysis.mismatch||(!analysis.result&&analysis.totals[other]!==Number(offense.score)&&number(offense.score)))return hold("Confirm game length and matching inning totals before awarding credit.");
 if(!number(proof.outs)||actual<1)return hold("Enter verified defensive outs and check every pitching appearance.");
 if(actual<low||actual>high)return hold("Check defensive outs against the final half inning and score.");
 if(totals.includes(null)||totals.reduce((a,b)=>a+b,0)!==actual)return hold("Outs don’t match · Check every pitching line against verified outs.");
 // A scoreless line cannot coexist with positive run-producing evidence.
 const zero=analysis.result&&+offense.score===0;
 const conflicts=[];
 if(zero){
   if(pitch.some(r=>+r.values.hr>0))conflicts.push("HR allowed");
   if(batters.some(r=>+r.values.runs>0))conflicts.push("opposing batter R");
   if(batters.some(r=>+r.values.hr>0||r.points?.some(p=>p.result==="HR")))conflicts.push("opposing batter HR");
   if(batters.some(r=>+r.values.rbi>0))conflicts.push("opposing RBI");
 }
 const reason=conflicts.length?"Shutout withheld · "+conflicts.join(", ")+" conflicts with zero runs. Review the scoring lines.":"";
 if(pitch.length!==1&&reason)return hold(reason);
 if(pitch.length!==1)return hold(analysis.result&&+offense.score===0?"Team shutout only · Multiple pitchers appeared.":"Multiple pitchers · No individual complete game.");
 const v=starter.values;
 if(number(offense.score)&&[v.runs,v.earnedRuns].some(n=>n!==""&&n!=null&&(!number(n)||+n>+offense.score))||
    number(offense.score)&&number(v.runs)&&+v.runs!==+offense.score||v.decision==="SV"||+v.sv>0||
    v.decision==="W"&&+data[k].score<=+offense.score||v.decision==="L"&&+data[k].score>=+offense.score)
   return hold("Pitching line conflicts with the result. Review before confirming.");
 const shutout=!reason&&analysis.result&&+offense.score===0&&v.runs==="0"&&v.earnedRuns==="0";
 const confirmed=proof.confirmed===signature;
 if(reason)return {...result,confirmed,can:true,blocked:true,title:"Complete game",
   message:(confirmed?"Confirmed":"Suggested")+" · Complete game. "+reason};
 if(shutout&&confirmed&&proof.recheckSHO)return {...result,confirmed,can:true,recheck:true,title:"Individual shutout",
   message:"Confirmed · Complete game. Reconfirm individual shutout after correction."};
 const title=shutout?"Complete game + individual shutout":"Complete game";
 return {...result,can:true,confirmed,shutout,title,message:(confirmed?"Confirmed · ":proof.withheld===signature?"Withheld · ":"Suggested · ")+title+
  (!analysis.result?" · Verify scores before awarding a shutout.":!shutout&&+offense.score===0?" · Verify R and ER as zero for a shutout.":"")};
}


const m=scoreDraftModel(),credit=pitchingCredit;makeProof=(line,id,row,proof)=>{const d=m.decode({version:3,line},id,line.home);return credit(d,line.home,"lions",[row],proof,m.analyze(d,line.home),[]).signature}
module.exports=function valid(g,player,key,n){
 if(!['GS','CG','SHO'].includes(key))return true
 if(n!==0&&n!==1)return false
 try{
  const r=g.manualRecord,home=r.line.home,stats=r.stats.lions,proof=stats.pitchCredit
  const data=m.decode({version:3,line:r.line},g.id,home)
  if(!proof?.starter||!stats.pitch.some(p=>p.id===proof.starter)||new Set(stats.pitch.map(p=>p.id)).size!==stats.pitch.length)return false
  if(key==='GS')return n===Number(proof.starter===player)
  const result=credit(data,home,'lions',stats.pitch,proof,m.analyze(data,home),r.stats.opponent.bat)
  if(!result.confirmed||proof.starter!==player)return false
  if(key==='CG')return n===1
  return n===1?result.shutout===true:!result.shutout&&Number(data.opponent.score)>0&&Number(result.starter.values.runs)>0
 }catch{return false}
}

}

    let makeProof
    const archive={}
    for(const [group,fields] of Object.entries(require('./thresholds.json'))){
      const record={Name:'Sample, Casey',ID:'PRACTICE'}
      for(const [k,targets] of Object.entries(fields))record[k]=String(k==='H'?48:targets[0]-1)
      archive[group+'-career']=[record]
      archive[group+'-regular']=[{...record,Year:2026}]
    }
    require('./credit.cjs')

    const {Career,registry}=require('./career.cjs'),{project}=require('./verified-facts.cjs')
    const all=[...registry.rows.values()]
    let career,base,revision,entry
    function start(i){
      base=all[i]
      career=new Career()
      career.rows=[{...base,i:0}]
      entry=null
      revision=0
    }
    start(all.findIndex(x=>x.k==='H'))
    function submit(n,reopen=false){
      const {p,k}=base, player='fixture',id='qa-practice',rev=revision+1
      const role=p?'pitch':'bat',commitId='practice-'+rev
      const updated_at=new Date(Date.UTC(2027,5,1,18,0,rev)).toISOString()
      const g={id,opponent:'Practice Owls',date:'2027-06-01',gameType:'regular',updated_at}
      if(!reopen){
        if(!Number.isSafeInteger(n)||n<0||(['G','W','SV','GS','CG','SHO'].includes(k)?n!==1:k==='INN'?(n<1||n>7):n>(k==='SO'?21:4)))throw Error('Check the practice value.')
        const value=String(n)
        const values=p?{ip:'7',runs:'0',earnedRuns:'0',hr:'0',decision:'W',sv:'0'}:{ab:'4'}
        if(k==='H')values.h=value
        if(k==='INN')values.ip=value
        if(k==='SV')Object.assign(values,{ip:'1',decision:'SV',sv:'1'})
        if(['GS','CG','SHO'].includes(k))Object.assign(values,{gs:'1',cg:'1',sho:'1'})
        const key=({R:'runs','2B':'doubles','3B':'triples',HR:'hr',BB:'bb',RBI:'rbi',SB:'sb',SO:'k'})[k]
        if(key)values[key]=value
        const stats=Object.fromEntries(Object.entries(values).map(([a,b])=>[a,Number(b)]))
        if(p)Object.assign(stats,{outs:3*Number(values.ip),decision:'win'})
        const row={id:player,values,hitMode:'manual'}
        const lineRow=score=>({score,hits:null,errors:null,halves:Array.from({length:7},(_,i)=>({state:'played',runs:i===0?score:0}))})
        const proof={starter:player,outs:'21'}
        const lions={bat:[],pitch:[],[role]:[row],pitchCredit:proof}
        const away=k==='SV'?3:0
        const line={version:2,gameId:id,home:'opponent',confirmedInnings:7,rows:{lions:lineRow(4),opponent:lineRow(away)}}
        if(['GS','CG','SHO'].includes(k)){
          proof.confirmed=makeProof(line,id,row,proof)
        }
        Object.assign(g,{is_final:true,status:'completed',scoringSource:'manual',lionsSide:'away',
          score:{lions:4,opponent:away},acknowledged:true,ackCommit:commitId,confirmedRoles:{[role]:commitId},
          manualRecord:{version:1,commitId,updatedAt:updated_at,lineStatus:'confirmed',line,stats:{lions,opponent:{bat:[]}}},
          [p?'pitchingStatEdits':'hittingStatEdits']:{[player]:{playerId:player,gameId:id,manualAppearance:true,stats}}})
      }
      const next=Object.assign(new Career(),structuredClone(career))
      const result=project(next,g,[{player,verified:true,archive:base.id}],new Set(),rev)
      if(reopen?result!=='review':result?.[0]!=='accepted')throw Error('Check the practice line. No changes were made.')
      career=next
      revision=rev
      entry=reopen?null:n
    }
    return {all,start,submit,get base(){return base},get revision(){return revision},get entry(){return entry},
      request:r=>career.api(true,r)}
  }


  const canPractice=()=>false
  async function launch(studio=false,testing=false){
    if(testing&&!canPractice())return
    const actor=permitted();
    const lab=testing&&actor?rehearsalModel():null
    if(!actor||document.querySelector('#watchLab'))return;
    const dialog=document.createElement('dialog');
    dialog.id='watchLab';dialog.setAttribute('aria-label',lab?'QA test game · Fictional milestones':'Milestone Watch · Private preview');
    dialog.style.cssText='background:#080f1b;color:white;border:1px solid #394c61;padding:0;width:min(1360px,100%);max-width:100%;height:96dvh;max-height:100dvh;overscroll-behavior:contain';
    document.body.append(dialog);
    dialog.append(document.createElement('div'));
    const shell=dialog.firstChild.attachShadow({mode:'open'});
    const css=`<style>${ui.adminCss}
     :host{margin:0;display:block}*{box-sizing:border-box}.pad{padding:14px 22px 40px}
     .lab{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#ffcc73;padding:10px 20px;font-size:12px;border-bottom:1px solid #394c61}
     .lab button[aria-pressed=true]{background:var(--gold);color:#041a34}
     button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #7ad3ff;outline-offset:2px}
     .lab,.lab div,.actions{flex-wrap:wrap}#errors:not(:empty){padding:12px;background:#642c1c;color:white;position:sticky;top:0;z-index:9}
     #games{width:100%;margin-top:6px}input[type=checkbox]{width:18px;height:18px;min-height:0}#preview,#stage,.grid>*,.slot,.info,.templateList,.studio>*{min-width:0}
     .info,.templateList button{overflow-wrap:anywhere}footer{position:sticky;bottom:0}.slot,button,input,select{scroll-margin-block:70px 100px}
     @media(max-width:720px){.pad{padding:8px 9px 32px}footer{position:static}.lab{padding:8px}.lab button{font-size:12px;padding:7px}.slot{flex-wrap:wrap}.slot .info{min-width:104px}.slot button{padding:7px}.tabs button{min-width:0}.tabs strong{overflow-wrap:anywhere}.templateList{grid-template-columns:repeat(3,minmax(0,1fr))}.templateList button{min-width:0}.feature .count{font-size:80px}.hero p{max-width:100%}.studio,.inbox{display:grid;grid-template-columns:minmax(0,1fr)}}
    </style>`;
    shell.innerHTML=css+`<div class="lab"><div><button id="exit">← ${lab?'Exit test':studio?'Creative Studio':'Clubhouse'}</button>
      ${lab?'<button id="practice">Test game</button>':''}<button id="watch">Milestone Watch</button> <button id="review">Recognition</button></div><b>${lab?'QA TEST · FICTIONAL · THIS WINDOW ONLY':'PRIVATE · 2027'}</b></div>
      <div role="alert" id="errors"></div><div class="pad"></div>`;
    const get=id=>shell.getElementById(id),pad=shell.querySelector('.pad');
    let state,place=0,game='',draft,showSaved=false,screen='',busy=false;
    const active=()=>dialog.open&&actor===permitted()&&(!lab||canPractice());
    const timer=setInterval(()=>{if(!active())dialog.close()},250);
    dialog.onclose=()=>{clearInterval(timer);dialog.remove()};
    dialog.showModal();
    const error=e=>{get('errors').textContent=e.message;dialog.scrollTop=0};
    async function send(req){
      if(!active()||busy)throw Error('Staff access or refresh required');
      busy=true;
      try{
        const request=lab?lab.request:remoteRequest;
        const result=await request(req.op==='read'?req:{...req,version:state.version,...(req.op==='export'?{}:{operation:crypto.randomUUID()})});
        if(!active())throw Error('Staff session ended');
        if(req.op!=='export')state=result;
        get('errors').textContent='';
      }finally{busy=false}
    }
    const reset=()=>{draft=structuredClone(state.pins);if(!Object.hasOwn(state.games,game))game=Object.keys(state.games)[0]||"";showSaved=false};
    const key=()=>place===2?'C:'+game:'AB'[place];
    const dirty=k=>JSON.stringify(draft[k])!==JSON.stringify(state.pins[k]);
    const anyDirty=()=>Object.keys(draft||{}).some(dirty);
    function frame(view,html){
      screen=view;dialog.scrollTop=0;
      for(const id of (lab?['practice','watch','review']:['watch','review']))get(id).setAttribute('aria-pressed',String(id===view));
      pad.replaceChildren(document.createElement('div'));
      const root=pad.firstChild.attachShadow({mode:'open'});
      root.innerHTML=css+html;
      pad.tabIndex=-1;pad.focus({preventScroll:true});
      return root;
    }
    const leave=()=>!busy&&(!(anyDirty()||screen==='art')||confirm('Discard private changes and leave this view?'));
    const exitAllowed=()=>leave()&&(!lab||!lab.revision||screen==='art'||confirm("Exit and clear the test game? Downloaded graphics stay on this device."));
    get('exit').onclick=()=>{if(exitAllowed())dialog.close()};
    dialog.oncancel=e=>{if(!exitAllowed())e.preventDefault()};
    get('watch').onclick=()=>{if(leave()){reset();watch()}};
    get('review').onclick=()=>{if(leave()){reset();review()}};
    function watch(){
      const root=frame('watch',ui.admin);
      const $=s=>root.getElementById(s);
      $('water').src=ui.logo;
      let index,choice;
      function draw(msg=''){
        const k=key(),locks=draft[k],list=choose(state.rows,locks);
        $('tabs').innerHTML=titles.map((t,i)=>`<button data-place="${i}" ${i===2&&!game?'disabled title="No upcoming regular-season games"':''} aria-pressed="${i===place}"><span class="letter">${'ABC'[i]}</span><div><strong>${t}</strong><small>${labels[i]} · ${[3,6,4][i]} spots</small></div><sup>${Object.keys(draft).some(j=>j[0]==='ABC'[i]&&dirty(j))?'Draft':''}</sup></button>`).join('');
        $('context').innerHTML=(place===2?`<div class="game"><label>Pregame · This game only<select id="games">${Object.entries(state.games).map(([id,label])=>`<option value="${esc(id)}" ${id===game?'selected':''}>${esc(label)}</option>`).join('')}</select></label><div class="note">No lineup assumed.</div></div>`:'')+
          '<details><summary>How Automatic works</summary><p>Eligible from 75% to below 100%, ordered by unrounded progress then name. Pins reserve players first. One spot per player. Reached or unavailable targets release their spot.</p></details>';
        if($('games'))$('games').onchange=e=>{game=e.target.value;showSaved=false;draw();$('games').focus()};
        const count=locks.filter((v,i)=>v&&v===list[i]?.key).length;
        $('mode').textContent=count?count+' pinned · '+(locks.length-count)+' auto':'Automatic';
        $('slots').innerHTML=list.map((x,i)=>{
          const pinned=locks[i]&&x?.key===locks[i];
          return `<div class="slot ${pinned?'lock':''}"><span class="index">0${i+1}</span><div class="info"><strong>${x?esc(x.name):'Empty spot'}</strong>
          <span class="pill ${pinned?'gold':''}">${pinned?'Pinned':'Auto'}</span>
          <p>${x?x.goal+' · '+x.pct+'%':''}</p>${locks[i]&&!pinned?'<div class="notice">Pin paused · resolve unavailable target</div>':''}</div>
          <button data-edit="${i}">${pinned?'Change':'Override'}</button></div>`;
        }).join('');
        $('restore').disabled=!locks.some(Boolean);
        $('discard').disabled=$('save').disabled=!dirty(k);
        $('status').textContent=msg||(dirty(k)?'Private draft · Save this placement only':'No pending changes here');
        preview();
      }
      function preview(){
        for(const id of ['draft','saved'])$(id).setAttribute('aria-pressed',String((id==='saved')===showSaved));
        $('previewText').textContent=(showSaved?'Saved':'Private draft')+' · '+labels[place];
        placement($('stage'),key(),choose(state.rows,(showSaved?state.pins:draft)[key()]).filter(Boolean),true);
      }
      function options(){
        const q=$('q').value.trim().toLowerCase(),kind=$('kind').selectedIndex,locks=draft[key()];
        const users=new Set(locks.map((v,i)=>i===index?null:state.rows.find(r=>r.key===v)?.id));
        const pool=state.rows.filter(x=>(!kind||x.p===kind-1)&&(x.name+' '+x.goal+' '+x.abbr).toLowerCase().includes(q));
        $('options').innerHTML=pool.map(x=>`<button data-choice="${x.i}" aria-pressed="${choice===x.key}" ${users.has(x.id)?'disabled':''}><div class="info">${esc(x.name)} · ${x.goal}<small>${x.pct}% complete · ${x.gap} ${x.unit} away</small></div>
          <span class="tag">${users.has(x.id)?'Pinned':x.v*4<x.end*3?'Manual only':'Eligible'}</span></button>`).join('')||'No matching milestones.';
        $('apply').disabled=!pool.some(x=>x.key===choice&&!users.has(x.id));
        $('explain').textContent=$('apply').disabled?'Select a milestone.':'Other automatic spots will rebalance.';
      }
      $('q').oninput=$('kind').onchange=options;
      $('cancel').onclick=()=>$('chooser').close();
      function change(fn){fn();showSaved=false;draw();root.querySelector('[data-edit="'+index+'"]')?.focus()}
      $('apply').onclick=()=>{$('chooser').close();change(()=>draft[key()][index]=choice)};
      $('auto').onclick=()=>{$('chooser').close();change(()=>draft[key()][index]=null)};
      $('restore').onclick=()=>change(()=>draft[key()].fill(null));
      $('discard').onclick=()=>change(()=>draft[key()]=state.pins[key()].slice());
      $('save').onclick=async()=>{
        const k=key(),pins=draft[k].slice();
        try{await send({op:'save',key:k,pins});draw((lab?'Saved for this test · ':'Saved privately · ')+k)}
        catch(e){error(e)}
      };
      $('draft').onclick=()=>{showSaved=false;preview()};
      $('saved').onclick=()=>{showSaved=true;preview()};
      $('previewJump').onclick=()=>$('draft').focus();
      $('returnTo').onclick=()=>root.querySelector('[data-edit]').focus();
      root.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b)return;
        const d=b.dataset;
        if('place'in d){place=+d.place;showSaved=false;draw();root.querySelector('[data-place="'+place+'"]').focus()}
        if('edit'in d){
          index=+d.edit;choice=null;$('kind').selectedIndex=0;$('q').value='';
          $('instruction').textContent=labels[place]+' · Spot '+(index+1);options();$('chooser').showModal();$('q').focus()
        }
        if('choice'in d){choice=state.rows.find(x=>x.i===+d.choice).key;options();root.querySelector('[data-choice="'+d.choice+'"]').focus()}
      });
      draw();
    }

        function practice(){
      const {base,entry,revision}=lab
      const binary=['G','GS','W','CG','SV','SHO'].includes(base.k)
      const max=binary?1:base.k==='INN'?7:base.k==='SO'?21:4
      const needed=base.k==='INN'?(base.end-base.total)/3:base.end-base.total
      const label=base.k==='H'?'Hits in 4 at-bats':base.k==='INN'?'Full innings pitched':base.goal.slice(String(base.t).length+1)
      const line=state.events[0], reached=!!line?.cross
      const total=entry===null?base.total:base.total+entry*(base.k==='INN'?3:1)
      const root=frame('practice',`<style>
      .practice{max-width:740px;margin:clamp(10px,4vw,50px) auto;font:16px/1.5 system-ui;color:#f1f4f8}
      .practice h1{font:800 clamp(26px,4vw,40px)/1.08 system-ui;margin:8px 0}
      .practice small{color:#ffcd75;font:700 12px/1.5 system-ui;letter-spacing:.09em}
      .practice form{background:#0d223b;border:1px solid #324860;border-radius:16px;padding:clamp(14px,3vw,26px);margin:18px 0}
      .practice label{display:block;font-weight:700;margin:12px 0 6px}
      .practice :is(button,input,select){font:600 16px system-ui;min-height:46px;padding:10px 14px;border-radius:9px}
      .practice :is(input,select){background:#061629;color:white;width:100%;border:1px solid #52677c}
      .practice input{width:102px;font-size:24px}
      .practice button{cursor:pointer;color:white;background:#213b57;border:1px solid #45617d}
      .practice .main{color:#04172b;background:#f5bd5a;border:0}
      .practice p{font-size:15px;color:#cbd7e5;margin:8px 0}
      .practice .row{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:16px}
      .practice .meter{height:8px;border-radius:8px;background:#344a60;overflow:hidden;margin:12px 0}
      .practice .meter div{height:100%;background:#efb655}
      </style><section class="practice">
      <small>GAME CENTER · FICTIONAL FINAL · JUN 1, 2027</small>
      <h1>Lions vs. Practice Owls</h1>
      <p>Practice with Casey Sample. Only this window sees the game. Closing or reloading clears it.</p>
      <form><label for="scenario">Career target</label>
      <select id="scenario">${lab.all.map((x,i)=>`<option value="${i}" ${x===base?'selected':''}>${x.p?'Pitching':'Batting'} · ${x.goal}</option>`).join('')}</select>
      <p>Changing targets starts a new practice game.</p>
      <div class="row"><strong>${format(total,base.k)} / ${base.goal}</strong><small>${reached?line.status.toUpperCase():revision&&entry===null?'REOPENED':entry===null?'BEFORE GAME':'BELOW TARGET'}</small></div>
      <div class="meter"><div style="width:${Math.min(100,total/base.end*100)}%"></div></div>
      <p>Opening total ${format(base.total,base.k)} · ${needed} needed · Final 4–${base.k==='SV'?3:0}${revision?' · Revision '+revision:''}</p>
      <label for="line">${binary?'Confirm '+label:label}</label>
      <input id="line" type="number" inputmode="numeric" required min="${binary||base.k==='INN'?1:0}" max="${max}" step="1" value="${entry??needed}">
      <p>${binary?'Use 1 for a confirmed credit. Reopen to withdraw the result.':base.k==='H'?'Try 2 hits, then correct to 1 to withdraw recognition.':'Enter a whole number up to '+max+'.'} Other game facts are simulated.</p>
      <div class="row"><button class="main" type="submit">${entry===null?'Complete test game':'Save correction'}</button>
      ${entry!==null?'<button type="button" id="reopen">Reopen game</button>':''}</div></form>
      <div role="status">${reached?'Target reached. Review before downloading a graphic.':line?'Recognition paused. Discard any earlier download.':'No shared score, roster or award changes.'}</div>
      <div class="row">${line?'<button id="queue" class="main">Review in Creative Studio →</button>':''}<button id="resetGame">Reset scenario</button></div></section>`)
      const el=id=>root.getElementById(id)
      const refresh=()=>{state=lab.request({op:'read'});reset();practice()}
      const change=i=>{
        if(revision&&!confirm('Discard this fictional game and its recognition history?')){el('scenario').value=base.i;return}
        lab.start(i);refresh()
      }
      el('scenario').onchange=e=>change(+e.target.value)
      el('resetGame').onclick=()=>change(base.i)
      if(el('queue'))el('queue').onclick=review
      function finish(reopen){
        if(!active())return
        try{const n=el('line').valueAsNumber;if(!reopen&&entry===n){error(Error('Change the value or reopen this game to correct it.'));return}lab.submit(n,reopen);refresh()}catch(e){error(e)}
      }
      root.querySelector('form').onsubmit=e=>{e.preventDefault();if(e.target.reportValidity())finish(false)}
      if(el('reopen'))el('reopen').onclick=()=>finish(true)
    }
    if(lab)get('practice').onclick=()=>{if(leave()){reset();practice()}}


    function review(){
      const root=frame('review','<div class="pagehead"><h1>Milestone Watch</h1><p>Game Review / Recognition queue · confirmed manual finals</p></div><div id="events"></div>');
      const host=root.getElementById('events');
      if(!state.events.length)host.innerHTML='<p>No achievements to verify. The five Studio templates unlock after staff verification.</p>';
      for(const event of state.events){
        const {key,name,goal,t,cross,status,works,total,previous,years,k}=event;
        const unit=goal.slice(String(t).length+1);
        const card=document.createElement('section');
        card.className='inbox';
        const verified=status==='Verified',held=works.filter(w=>w.held).length;
        const current=state.rows.find(x=>x.key===key);
        card.innerHTML=`<div class="panel"><section class="feature"><img alt="" src="${ui.logo}"><div class="tag">${cross?'★ Milestone reached':'Recognition paused'} · ${status}</div>
          <h2>${esc(name)}</h2><div class="flex"><span class="count">${cross?t:current?.n||'—'}</span><span class="unit">Career<br>${unit}</span></div>
          <p>${cross?'Oakmont vs. '+esc(cross.opponent)+' · revision '+cross.rev:'Corrected or unresolved record'}</p></section>
          ${cross?`<div class="calc"><div><b>${format(previous,k)}</b><small>Previous</small></div><div><b>+${format(cross.value,k)}</b><small>Game</small></div><div><b>${format(previous+cross.value,k)}</b><small>Career</small></div></div>`:''}
          <div class="body">${status==='Review'?'<label class="check"><input type="checkbox" data-verify> I checked this player, game, revision and total.</label><button class="primary wide" data-create disabled>Confirm &amp; create graphic →</button>':verified?'<button class="primary wide" data-create>Open Creative Studio →</button>':''}
          <p>Private review only · No automatic posting.</p></div></div>
          <div class="stack"><section class="panel"><div class="title"><h2>Regular-season history</h2></div><div class="body">${lab?"Fictional":"NABA"} · ${esc(event.id)} · ${format(total,k)} through 2026
          <details class="history"><summary>Check year-by-year totals</summary>${years.map(y=>`<div><span>${y.Year}</span><b>${y[k]}</b></div>`).join('')}</details>
          ${event.lines.map(l=>`<p>${esc(l.opponent)} · ${esc(l.date)} · revision ${l.rev} · ${l.hold?'Unresolved':'+'+format(l.value,k)}</p>`).join('')}
          <p>2019 batting is partial. Pitching starts in 2020.</p>
          <p>${cross?'Target reached. Removed from automatic picks.':current?'Back on watch · '+current.gap+' '+current.unit+' away.':'Held for identity or data review.'}</p>
          <p>* NABA coverage · 2019 batting is partial. Pitching starts in 2020.</p></div></section>
          <section class="panel"><div class="title"><h2>Download only</h2></div><div class="body">
          ${!cross?'<p class="warning">Recognition on hold. Verify a new crossing before exporting.</p>':''}
          <p>Images stay on this device. Recheck any downloads after a correction.</p>
          ${verified?'<button data-complete>Mark complete</button>':''}</div></section></div>`;
        host.append(card);
        const verify=card.querySelector('[data-verify]'),create=card.querySelector('[data-create]'),done=card.querySelector('[data-complete]');
        if(verify)verify.onchange=()=>create.disabled=!verify.checked;
        if(done)done.onclick=async()=>{try{await send({op:'done',key});review()}catch(e){error(e)}};
        if(create)create.onclick=async()=>{
          try{
            if(!verified)await send({op:'verify',key,confirm:verify.checked});
            const live=state.events.find(x=>x.key===key);
            if(!active()||live?.status!=='Verified')return;
            const editor=frame('art',ui.editor);
            await milestoneArt(editor,live,ui.logo,send,review,!!lab);
          }catch(e){error(e)}
        };
      }
    }
    try{await send({op:'read'});reset();lab?practice():studio?review():watch()}catch(e){error(e);get('watch').disabled=get('review').disabled=true}
  }
  return {launch,available,capability,canPractice,readBadges:async()=>{if(!capability("badges"))throw Error();return remoteRequest({op:'badges'})}};
})();
