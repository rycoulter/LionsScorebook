// Synthetic local presentation model. All times are UTC milliseconds.
const api = (()=>{
const day=86400000,copy=structuredClone
const zone=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const wall=t=>zone.format(t).replace(' ','T')
function eastern(value){
 if(!value)return null
 const t=Date.parse(value+'Z')
 const hits=[4,5].map(h=>t+h*3600000).filter(x=>Number.isFinite(x)&&wall(x)===value)
 if(hits.length!==1)throw Error('Choose a valid, unambiguous Eastern time.')
 return hits[0]
}
const labels={identity:'New Clubhouse',article:'Featured story',teaser:'Uniform teaser',uniform:'Uniform reveal',road:'Road to Opening Day',week:'Opening week',standard:'Standard Home'}
const news={
 identity:['The Next Chapter. Same Lion Pride.','A new identity and a redesigned home bring Lions baseball together. Next up, a first look at the uniform.'],
 ahead:['The Season Ahead','A look at preparations for the season and what to expect as the Lions return to the field.'],
 watch:['Lions to Watch','A preview of the storylines to follow when the roster is confirmed.'],
 pitch:['The First Pitch','What to look for when the opening matchup is announced.'],
 kit:['Built to Represent.','Explore the details of the concept uniform.']}
function spec(type,at,target=null,side='ahead'){
 return {type,at,target,secondary:side,primary:type==='article'?'watch':'identity',asset:type==='uniform'?'concept':type==='teaser'?'shadow':type==='road'?'field':'club',headline:'The Pride Takes Shape.',stages:['Baseball is coming.','The wait is almost over.','It’s time.'],thresholds:[14,7]}
}
function seed(now){
 const plan=[[0,'identity'],[7,'teaser',21],[21,'uniform'],[42,'road',72,'watch'],[65,'week',72,'pitch'],[72,'standard']].map(([d,t,end,a],i)=>({...spec(t,now+d*day,end?now+end*day:null,a),id:'p'+i}))
 return {v:1,now,start:now,revision:0,serial:6,current:plan[0],draft:copy(plan[0]),queue:plan.slice(1),withdrawn:[],done:[]}
}
function validate(p,s,publicUse=false){
 if(!Object.hasOwn(labels,p.type)||!Number.isSafeInteger(p.at)||Math.abs(p.at)>8e15)throw Error('Invalid presentation or start.')
 if(p.type==='standard')return
 const article=id=>{if(!Object.hasOwn(news,id)||s.withdrawn.includes(id))throw Error('Story unavailable. Choose another article.')}
 const hero=p.type==='identity'?'identity':p.type==='article'?p.primary:''
 if(hero)article(hero)
 if(!['opening','season'].includes(p.secondary))article(p.secondary)
 if(hero===p.secondary)throw Error('Select two different stories.')
 if([hero,p.secondary].includes('kit')&&p.type!=='uniform')throw Error('Uniform story requires a revealed hero.')
 if(p.asset!==spec(p.type,0).asset||publicUse)throw Error('Artwork unavailable or unapproved for public use.')
 if(['teaser','road','week'].includes(p.type)&&p.target!==null&&(!Number.isSafeInteger(p.target)||p.target<=p.at||p.target>8e15))throw Error('Target must follow the start.')
 if(p.type==='teaser'&&!p.target)throw Error('Choose a reveal target.')
 const [a,b]=p.thresholds
 if(!(Number.isInteger(a)&&Number.isInteger(b)&&a>b&&b>0&&a<366))throw Error('Use descending positive stage days.')
}
// Effective time can change independently of a continuous field scene.
const stadium=p=>p?.type==='road'||p?.type==='week'
function lightingStart(s,p){
 if(!stadium(p)||!p.target)return p.at
 if(p===s.current)return p.lightFrom??p.at
 let start=p.at
 const earlier=[s.current,...s.queue].filter(x=>x.at<p.at).sort((a,b)=>b.at-a.at)
 for(const item of earlier){
  if(!stadium(item)||!item.target)break
  start=item.lightFrom??item.at
 }
 return start
}
function project(s,p=s.current,now=s.now){
 try{validate(p,s)}catch{return {type:'standard',fallback:true}}
 const left=p.target==null?null:p.target-now
 if(['teaser','road','week'].includes(p.type)&&left!==null&&left<=0)return {type:'standard',fallback:true}
 const days=left===null?null:Math.ceil(left/day)
 const origin=lightingStart(s,p)
 const light=left===null?0:p.type==='week'&&origin===p.at?1:Math.max(0,1-left/(p.target-origin))
 return {...p,days,seconds:left===null?null:Math.ceil(left/1000),light,stage:days===null?-1:days<=p.thresholds[1]?2:days<=p.thresholds[0]?1:0}
}
function change(state,op,payload={},key=null,revision=state.revision){
 const intent=JSON.stringify([op,payload])
 const prior=key&&state.done.find(x=>x.key===key)
 if(prior){if(prior.intent!==intent)throw Error('Changed request');return state}
 if(revision!==state.revision)throw Error('Stale review')
 const s=copy(state),p=copy(payload)
 const i=s.queue.findIndex(x=>x.id===p.id)
 switch(op){
 case 'save':s.draft=p;break
 case 'queue':case 'edit':
  validate(p,s)
  if(op==='edit'&&i<0)throw Error('Plan no longer available')
  if(p.at<=s.now||s.queue.some(x=>x.at===p.at&&(op==='queue'||x.id!==p.id)))throw Error('Choose an unused future time.')
  if(op==='edit')s.queue[i]=p
  else s.queue.push({...p,id:'p'+s.serial++})
  s.queue.sort((a,b)=>a.at-b.at);break
 case 'cancel':if(i<0)throw Error('Plan no longer available');s.queue.splice(i,1);break
 case 'apply':p.at=s.now;validate(p,s);s.current={...p,id:'p'+s.serial++};break
 case 'clear':s.queue=[];break
 case 'day':
  if(!s.queue.length)throw Error('No next transition')
  if(s.now+day<s.queue[0].at){s.now+=day;break}
  // A step ending on a transition applies that transition exactly once.
 case 'advance':{
  const next=s.queue.shift();if(!next)throw Error('No next transition')
  s.now=next.at
  try{validate(next,s);s.current=next}catch{s.current={...spec('standard',s.now),id:'p'+s.serial++,reason:'Unavailable content'}}
  break}
 case 'withdraw':s.withdrawn=s.withdrawn.includes(p.id)?s.withdrawn.filter(x=>x!==p.id):s.withdrawn.concat(p.id);break
 default:throw Error('Unknown action')
 }
 if(s.current.id!==state.current.id&&stadium(s.current)){
  const prev=state.current
  s.current.lightFrom=stadium(prev)&&prev.target&&s.current.target?(prev.lightFrom??prev.at):s.current.at
 }
 if(key)s.done.push({key,intent})
 s.revision++;return s
}
const api={day,wall,eastern,labels,news,spec,seed,validate,project,change}
return api
})()
export default api