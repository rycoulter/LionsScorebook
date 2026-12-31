;(function(){
const client=window.ScorebookSupabaseStorage.getClient()
const el=(tag,txt,parent)=>{const a=document.createElement(tag);a.textContent=txt;parent.append(a);return a}
const button=(text,p,fn)=>{const b=el('button',text,p);b.type='button';b.onclick=fn;return b}
const style=el('style','',document.head)
style.textContent=`
.club27{background:#03162d;color:#fff;border-top:4px solid #d6a151;display:flex;align-items:center;gap:10px;padding:14px;margin:10px auto 18px;flex-wrap:wrap;border-radius:12px}
.club27 strong{flex:1 0 140px}.club27 button,#season27 button{padding:10px 14px;border:0;min-height:44px;background:#edbc65;color:#03162d;font:bold 15px system-ui;border-radius:8px;cursor:pointer}
#season27{padding:20px;width:min(94vw,640px);box-sizing:border-box;max-height:90dvh;border:none;border-radius:14px;background:#faf7ee;color:#03162d;font:16px/1.4 system-ui}
#season27::backdrop{background:#03162daa}
#season27 h2{font:800 24px system-ui;color:#03162d;margin:0 0 15px}
#season27 button{margin:3px}#season27 button:disabled{opacity:.5}
#season27 .line{padding:10px 0;display:flex;align-items:center;gap:6px;border-bottom:1px solid #ddd;flex-wrap:wrap}
#season27 .line span{flex:1;overflow-wrap:anywhere}#season27 label{display:block;font:600 15px system-ui;margin:14px 0}
#season27 input,#season27 select{width:100%;margin-top:5px;box-sizing:border-box;padding:9px;background:white;color:#03162d;border:1px solid #a5adba;font:16px system-ui;min-height:44px;border-radius:6px}
#season27 [role=status]{font-weight:600}#season27 button.alt{background:#dfe6ec}
`
let busy=false,data,dirty=false
const desk=el('dialog','',document.body);desk.id='season27';desk.setAttribute('aria-label','Private 2027 roster')
const clean=()=>{desk.replaceChildren();data=null}
desk.onclose=clean;desk.oncancel=e=>{if(busy)e.preventDefault()}
client.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'){desk.close();clean()}})
function head(){
 desk.replaceChildren()
 const b=button('Close',desk,()=>desk.close());b.style.float='right';b.className='alt'
 el('h2','2027 roster',desk)
}
const note=t=>{const p=el('p',t,desk);p.setAttribute('role','status')}
function list(msg){
 head()
 note(msg||'Private · No public listing or scoring changes.')
 button('Add new player',desk,()=>form(null,'new'))
 button('Select returning player',desk,()=>form(null,'return')).disabled=!data.choices.length
 el('p',data.members.filter(x=>x.active).length+' active · '+data.members.length+' total',desk)
 for(const p of data.members){
  const row=el('div','',desk);row.className='line'
  el('span',[p.number&&'#'+p.number,p.name,p.position,!p.active&&'Inactive'].filter(Boolean).join(' · '),row)
  button('Edit',row,()=>form(p,'edit')).className='alt'
 }
 desk.scrollTop=0
}
function form(p,op){
 head()
 const f=el('form','',desk)
 function field(label,v,items){
 const l=el('label',label,f),i=el(items?'select':'input','',l)
 if(items)for(const [value,title] of items)el('option',title,i).value=value
 i.value=v||'';return i}
 const returning=op==='return'
 const choice=returning&&field('Returning player','',[['','Choose a player'],...data.choices.map(x=>[x.id,x.name+(x.number?' · #'+x.number:'')])])
 const name=field('Player name',p?.name),number=field('Jersey number (optional)',p?.number)
 name.required=true;name.maxLength=80;name.readOnly=returning||p?.origin==='return'
 number.inputMode='numeric';number.pattern='[0-9]{0,3}';number.maxLength=3
 const pos=field('Position',p?.position,['','P','C','1B','2B','3B','SS','LF','CF','RF','OF','IF','UTL','DH'].map(x=>[x,x||'Not assigned']))
 const active=field('Roster status',p?.active===false?'off':'on',[['on','Active'],['off','Inactive']])
 if(choice){choice.required=true;choice.onchange=()=>{const r=data.choices.find(x=>x.id===choice.value);name.value=r?.name||'';number.value=r?.number||''}}
 el('p',op==='new'?'Finance will add this player with dues excluded. Opt in separately in Finance.':'Existing payments and dues settings stay unchanged.',f)
 el('button','Save privately',f).type='submit'
 button('Cancel',f,()=>list()).className='alt'
 f.onsubmit=e=>{e.preventDefault();if(!busy&&name.value.trim())load({op,id:p?.id||choice?.value||'',name:name.value.trim(),number:number.value,position:pos.value,active:active.value==='on',rev:data.rev,request:crypto.randomUUID()})}
 ;(choice||name).focus()
}
async function load(cmd){
 if(busy)return
 busy=true;desk.replaceChildren();note('Checking Clubhouse…')
 try{
 const call=async command=>{const {error,data:r}=await client.rpc('roster27_staff',{cmd:command});if(error||!Array.isArray(r?.members))throw Error();return r}
 const read={op:'read'}
 if(cmd){
 const saved=await call(cmd)
 const fresh=await call(read)
 if(fresh.rev!==cmd.rev+1||JSON.stringify(saved.members)!==JSON.stringify(fresh.members))throw Error()
 data=fresh
 financePlannerSeason='2027'
 const plans=await requestFinancePlannerRefresh('roster27',{force:true})
 renderFinancePlanner()
 list(plans?'Saved and reopened. Check dues in Finance.':'Roster saved. Refresh Finance before making changes.')
 }else{data=await call(read);list()}
 }catch{
 head();note(cmd?'Save unconfirmed. Reopen the roster before retrying. Check for a duplicate name or jersey number.':'Owner access unavailable. Check your sign-in and connection.')
 }finally{busy=false}
}
for(const id of ['homeView','rosterView','financeView']){
 const host=document.getElementById(id);if(!host)continue
 const bar=document.createElement('div');bar.className='club27';host.prepend(bar)
 el('strong',id==='rosterView'?'2027 private · Shared roster below':'Clubhouse · 2027',bar)
 button('2027 roster',bar,()=>{
 if(busy)return
 if(dirty){alert('Please save your Finance changes before opening the roster.');return}
 desk.showModal();load()
 })
 if(id!=='financeView')button('Finance',bar,()=>{if(!dirty)financePlannerSeason='2027';switchView('finance',{updateRoute:false})})
}
document.querySelector('#financePlannerBody')?.addEventListener('input',()=>{dirty=true})
window.addEventListener('oak-finance-saved',()=>{dirty=false})
})()