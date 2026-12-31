import {composite,draw,loadFonts,faces,ids,names,defaults,locked,photo} from './art.js';
import {readGames} from './games.js';
import {pair} from './zip.js';
const key='oakmont.d04.stars',esc=x=>String(x??'').replace(/[&<>"']/g,m=>'&#'+m.charCodeAt(0)+';');
let ready,styles;
function stylesheet(){
 return styles??=new Promise((resolve,reject)=>{
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=new URL('./studio.css',import.meta.url).href;
  link.onload=resolve;link.onerror=()=>{link.remove();styles=null;reject(Error('Studio stylesheet unavailable'))};
  document.head.append(link);
 });
}
async function logo(path){
 if(!path)return null;
 const url=new URL(path,document.baseURI);if(url.origin!==location.origin)return null;
 const img=new Image();img.src=url.href;try{await img.decode();return img}catch{return null}
}
export async function studio(article=null){
 const actor=supabaseAdminEmail;
 const staff=()=>(!article||article.current())&&document.querySelector('#club[open]')&&isAdminMode()&&accessMode==='admin'&&actor&&actor===supabaseAdminEmail;
 if(!staff())return;
 await stylesheet();
 if(!staff()||document.querySelector('#d04'))return;
 const root=document.createElement('dialog');root.id='d04';root.ariaLabel='Creative Studio';
 document.body.append(root);root.showModal();root.textContent='Loading Creative Studio…';
 const q=x=>root.querySelector(x);
 const single=[21,12,16,7,8,9,10],all=ids.map((_,i)=>i).filter(i=>![14,17].includes(i));
 const bgNames=['Gold Rush','Midnight Steel','Field Notes','Crossfire'];
 const blank={id:'solo',rows:[[],[]],name:'',short:'',color:'#d6a151',final:false};
 const cache=new Map(),mem=new Map(),stars=new Set(),thumbs=new Map();
 const canvas=()=>document.createElement('canvas');
 const placeholder=canvas();placeholder.width=placeholder.height=800;
 const ctx=placeholder.getContext('2d');ctx.fillStyle='#283a50';ctx.fillRect(0,0,800,800);
 ctx.fillStyle='#e8c680';ctx.font='bold 80px sans-serif';ctx.textAlign='center';ctx.fillText('+',400,420);
 let game=blank,games=[],solo=true,wide=0,i=21,filter='all',d,scene,selection,drag,busy=false,job=0,serial=0,epoch=0,warning='',year='';
 try{for(const old of JSON.parse(localStorage.getItem(key)||'[]')){
  const n=typeof old==='number'?old:ids.indexOf(old);
  if(all.includes(n))stars.add(n)
 }}catch{warning='Favorites unavailable on this device.'}
 const cleanup=setInterval(()=>{if(!staff())root.close()},300);
 root.onclose=()=>{if(article?.current())document.querySelector('#editorial [data-cmd=photos]')?.focus({preventScroll:true});clearInterval(cleanup);epoch++;job++;root.remove();cache.clear();thumbs.clear()};
 const note=t=>{const el=q('[role=status]');if(el)el.textContent=t};
 const btn=(a,t,on,extra='')=>`<button type="button" data-a="${a}" ${on==null?'':'aria-pressed="'+on+'"'} ${extra}>${t}</button>`;
 const options=(pairs,value)=>pairs.map(([k,t])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(t)}</option>`).join('');
 const select=(id,items,value)=>`<select id="${id}">${options(items.map((x,j)=>[j,x]),value)}</select>`;
 const token=(n=i)=>JSON.stringify([game.id,n]);
 const catalog=()=>solo?single:all;
 const snapshot=g=>JSON.stringify(g);
 function lookup(){
  try{const list=readGames();return list.filter(g=>list.filter(x=>x.id===g.id).length===1).sort((a,b)=>b.date.localeCompare(a.date))}
  catch{return []}
 }
 function valid(){
  return staff()&&root.open&&(solo||snapshot(lookup().find(g=>g.id===game.id))===snapshot(game))
 }
 const [lion,ol]=await Promise.all([logo('assets/branding/2027/lions-head.png'),logo('assets/branding/2027/ol-clubhouse-40062031.svg')]);
 // The renderer caches both marks by game object. Isolate the secondary variant.
 const secondary=new WeakMap();
 function variant(g){
  if(!secondary.has(g))secondary.set(g,{...g});
  return secondary.get(g)
 }
 let marks;
 // Keep a pair of authoritative surfaces for the current draft. Repainting a
 // texture on a second canvas can change a few antialiased channel values.
 const surfaces=new Map();
 function surface(w){
  if(!surfaces.has(w)){
   const a=draft(i),native=!solo&&!a.edits.size&&!a.custom.length&&!a.layout[w].size;
   const art=build(i,w,native),cv=native?art.base:canvas();
   if(!native)renderTo(cv,art);
   surfaces.set(w,{art,cv})
  }
  return surfaces.get(w)
 }
 function draft(n){
  const k=token(n);
  if(!cache.has(k))cache.set(k,{source:snapshot(game),photo:null,crop:[1,.5,n===9?.66:.5],score:true,caption:false,
   bg:[3,3,0,1,2,3,3,1,0][n],edits:new Map(solo&&article?.title?[["role2:1",{text:article.title.slice(0,44)}]]:[]),custom:[],layout:[new Map(),new Map()]});
  return cache.get(k)
 }
 function build(n,w,native=false,tile=false){
  const a=draft(n),base=canvas(),collect=[];
  const s={game:a.ol?variant(game):game,marks:a.ol?[ol,marks[1]]:marks,collect,solo,native,tile,caption:a.caption,head:tile&&n>=6?'The Duel':!tile&&article&&n>=6?article.title.slice(0,44):'',
   seasonLabel:game.year?game.year+' SEASON':'',withScore:a.score,subs:tile?{7:'Oakmont Lions Baseball',8:'Team news'}:{},
   bg:a.bg,image:a.photo||placeholder,crops:{[n]:a.crop},styles:{[n]:defaults(n)}};
  draw(base,n,s,!!w);
  return {base,collect,a,w,native,tile,n,s}
 }
 function layers({base,collect,a,w}){
  return [...collect,...a.custom.map(x=>({...x,x:base.width/2,y:base.height/2,max:base.width*.78,size:base.height*.08}))].map(spec=>{
   const edit=a.edits.get(spec.key),pos=a.layout[w].get(spec.key);
   const t={...spec,...edit,...pos,changed:!!(edit||pos)};
   const count=t.text.split('\n').length;
   t.size=Math.min(t.size,base.height/(1.12*count));
   t.h=t.size*(1+(count-1)*1.12);
   if(t.changed){
    t.x=Math.min(base.width-t.max/2,Math.max(t.max/2,t.x));
    t.y=Math.min(base.height-t.h/2,Math.max(t.h/2,t.y));
   }
   return t
  })
 }
 function renderTo(cv,art){
  const {a,w,n,s,tile}=art;
  // Keep R1 title fitting and 12A lighting on single-line Game covers.
  // Longer copy and positioned text use the shared editable layer renderer.
  const title=a.edits.get('role2:1');
  if(!tile&&!s.solo&&n>=9&&a.edits.size===1&&title&&Object.keys(title).length===1&&
    title.text?.trim()&&!title.text.includes('\n')&&title.text.length<=13&&!a.custom.length&&!a.layout[w].size){
   draw(cv,n,{...s,head:title.text,collect:[],native:true},!!w);
   return
  }
  composite(cv,art.base,tile?art.collect:layers(art))
 }
 function selected(){return layers(scene).find(t=>t.key===selection)}
 function paint(refresh=false){
  if(refresh){
   if(scene.native)scene=build(i,wide);
   surfaces.clear();renderTo(q('#art'),scene);
   surfaces.set(wide,{art:scene,cv:q('#art')})
  }
  const t=selected(),frame=q('.bounds'),{width:w,height:h}=scene.base;
  frame.hidden=!t?.visible||!t.text.trim();
  if(!t)return;
  Object.assign(frame.style,{left:t.x/w*100+'%',top:t.y/h*100+'%',width:t.max/w*100+'%',height:t.h/h*100+'%',transform:`translate(-50%,-50%) rotate(${t.angle||0}rad)`});
  q('#xy').textContent='X '+Math.round(t.x)+'  Y '+Math.round(t.y);
  if(refresh)thumbs.delete(token())
 }
 function rows(){
  const list=q('#layers'),scroll=list.scrollTop;
  list.innerHTML=layers(scene).map(t=>`<div>${btn('pick:'+t.key,esc(t.text||t.name),t.key===selection)}<input type="checkbox" data-visible="${t.key}" aria-label="Show ${esc(t.name)}" ${t.visible?'checked':''}></div>`).join('');
  list.scrollTop=scroll;
 }
 function inspect(refresh=false){
  const list=layers(scene);
  if(!list.some(t=>t.key===selection))selection=(list.find(t=>t.name==='Headline'||t.name==='Heading')||list[0]).key;
  const t=selected();rows();
  q('#fields').innerHTML=`<label>${esc(t.name)} ${t.bound?'· Game data':''}<textarea id="copy" rows="2" maxlength="240" placeholder="${t.name==='Headline'?'Enter your headline':t.name==='Wordmark'?'Enter a top line':'Enter text'}" ${t.bound?'readonly':''}>${esc(t.text)}</textarea></label>
  <div class="line"><label>Font${select('font',faces,t.face)}</label><label>Size (px)<input id="size" type="number" min="8" max="600" value="${Math.round(t.size)}"></label></div>
  <label>Text color</label><div class="line palette">${['#f8f6f1','#ffca74','#d6a151','#81bbff','#03162d'].map(c=>btn('color:'+c,'',null,`aria-label="${c}" style="background:${c}"`)).join('')}
  <input id="color" type="color" aria-label="Choose color"><input id="hex" aria-label="Hex color" maxlength="7"></div>
  <label>Alignment</label><div class="line">${['Left','Center','Right'].map((a,j)=>btn('align:'+j,a,t.align===j)).join('')}</div>
  <div class="line"><span id="xy"></span>${btn('center','Center X')}${btn('reset','Reset position')}</div>
  <div class="line">${['←','↑','↓','→'].map((a,j)=>btn('move:'+j,a,null,'aria-label="Move '+['left','up','down','right'][j]+'"')).join('')}</div>
  ${t.added?btn('remove','Remove text'):''}`;
  const color=t.color.length===4?'#'+[...t.color.slice(1)].map(x=>x+x).join(''):t.color;
  q('#hex').value=q('#color').value=color;
  const active=q('#layers [aria-pressed=true]');
  if(active)q('#layers').scrollTop=Math.max(0,active.parentElement.offsetTop-36);
  paint(refresh)
 }
 function edit(fields){
  const t=selected();if(t.bound&&'text' in fields)return;
  d.edits.set(selection,{...d.edits.get(selection),...fields});rows();paint(true)
 }
 function position(fields){
  const m=d.layout[wide];m.set(selection,{...m.get(selection),...fields});paint(true)
 }
 function move(j,n=1){
  const t=selected();position({x:t.x+[-1,0,0,1][j]*n,y:t.y+[0,-1,1,0][j]*n})
 }
 function gallery(){
  const list=catalog(),filters={all:['All templates',()=>true],...solo?{}:{game:['Game Day & Final',n=>n<6],news:['News',n=>n>=6]},
   photo:['With photo',photo],free:['Photo-free',n=>!photo(n)],stars:['Favorites',n=>stars.has(n)]};
  const choices=list.filter(filters[filter][1]);
  q('#filter').innerHTML=options(Object.entries(filters).map(([k,[t,f]])=>[k,t+' ('+list.filter(f).length+')']),filter);
  q('#count').textContent=choices.length;
  const strip=q('#tiles'),id=++job;
  strip.innerHTML=choices.map(n=>`<div class="tile">${btn('open:'+n,`<canvas></canvas><small>${ids[n]}</small>${names[n]}`,n===i,locked(n,game)?'disabled title="Confirmed result required"':'')}
   ${btn('star:'+n,stars.has(n)?'★':'☆',stars.has(n),'aria-label="Favorite '+names[n]+'"')}</div>`).join('')||'<p>Star a template to see it here.</p>';
  const queue=[...strip.querySelectorAll('canvas')];
  function next(){
   if(id!==job||!root.open||!queue.length)return;
   const cv=queue.shift(),n=choices.shift(),k=token(n);cv.width=224;cv.height=n<4?280:149;
   const c=cv.getContext('2d');
   if(locked(n,game)){c.fillStyle='#ffca74';c.font='18px sans-serif';c.fillText('Final required',43,cv.height/2)}
   else if(thumbs.has(k))c.drawImage(thumbs.get(k),0,0);
   else{
    const full=canvas();renderTo(full,build(n,0,false,true));c.drawImage(full,0,0,cv.width,cv.height);thumbs.set(k,cv)
   }
   requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
 }
 function header(){
  const years=[...new Set(games.map(g=>g.year))];
  const label=g=>[g.name,g.date,g.time].filter(Boolean).join(' · ');
  return `<div class="brand"><img src="assets/branding/2027/lions-head.svg" alt="">Oakmont Lions ${btn('close',article?'Cancel · Article':'← Clubhouse')}</div>
  <header><div><small>Command Center &nbsp; / &nbsp; Media</small><h1>Creative Studio</h1></div><div>${btn('game','Game graphic',!solo)}${btn('solo','Standalone graphic',solo)}${milestones.available()?btn('milestones','Milestones · 5 templates'):''}</div></header>
  <section class="context">${solo?'<small>Standalone</small> Start without a game, score or opponent.':`<small>Game</small><select id="year" aria-label="Season">${options(years.map(y=>[y,y]),year)}</select><select id="game" aria-label="Game">${options(games.filter(g=>g.year===year).map(g=>[g.id,label(g)]),game.id)}</select>
  <div class="game-facts" aria-live="polite"><strong class="${game.name.length>13?'long':''}">${esc(game.name)} · ${esc(game.date)}</strong><span>${esc(game.status)} · ${esc(game.venue||'Venue TBD')} · ${esc(game.time||'Time TBD')} · ${esc(game.side)}</span></div>
  <b>${game.final?'Lions '+game.rows[0].join('/')+' · '+esc(game.short)+' '+game.rows[1].join('/')+' (R/H/E)':'Confirmed Final required for results'}</b>`}</section>`
 }
 function view(keep=false){
  if(!keep)surfaces.clear();
  const prev=q('#tiles'),scroll=prev?[prev.scrollLeft,prev.scrollTop]:[0,0];
  d=draft(i);scene=surface(wide).art;
  root.innerHTML=`<main>${header()}${article?`<section class="context" style="overflow-wrap:anywhere"><small>Private article draft</small> ${esc(article.context)}</section>`:''}<div class="columns">
  <section class="gallery"><div class="line"><h2>Templates</h2><b id="count"></b></div><select id="filter" aria-label="Filter templates"></select><div id="tiles"></div></section>
  <section class="artwork"><div class="line"><h2>${i<2?'Crossfire · ':''}${names[i]}</h2>${i>=6?'<div class="sizes">'+btn('ratio:0','1500 × 1000',!wide)+btn('ratio:1','1500 × 600',!!wide)+'</div>':(i<4?'1080 × 1350':'1500 × 1000')}</div>
  <label style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0">Team mark
  <select id="teamMark" style="min-height:44px;max-width:100%">
   <option value="lion">Lion</option>
   <option value="ol" ${d.ol?'selected':''} ${ol?'':'disabled'}>${ol?'Interlocking OL':'OL unavailable'}</option>
  </select></label>
  <div class="stage"><canvas id="art" tabindex="0" aria-label="Artwork. Select text or nudge with arrow keys."></canvas><div class="bounds"></div></div>
  <p>Select text to edit it. Drag or use arrow keys. Shift moves 10 px.</p>
  ${i>0&&i<6?`<label><input type="checkbox" id="caption" ${d.caption?'checked':''}> Optional headline</label>`:''}
  ${i===6&&game.final?`<label><input type="checkbox" id="score" ${d.score?'checked':''}> Show final score</label>`:''}
  ${i>=2&&i<=8?`<label>Background${select('bg',solo?bgNames.slice(0,3):bgNames,d.bg)}</label>`:''}
  ${photo(i)?`<label>Local photo · JPG, PNG or WebP<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="line crop">${['Zoom','Horizontal','Vertical'].map((t,j)=>`<label>${t}<input type="range" data-crop="${j}" min="${j?0:1}" max="${j?1:4}" step=".01" value="${d.crop[j]}"></label>`).join('')}</div>`:''}</section>
  <section class="inspector"><div class="line"><h2>Text layers</h2>${btn('add','+ Add Text')}</div>
  <div id="layers"></div><div id="fields"></div>
  ${article?btn('article','Review article cover'):''}${btn('png','Download PNG ↓')}${i>=6?btn('zip','Download both sizes · ZIP'):''}
  <div class="line">${btn('clear','Clear text')}${btn('restore','Reset text')}</div><div role="status">${esc(warning)}</div></section></div>
  <footer>Text and styling are shared across sizes. Position and size are independent. Text shrinks to fit. Unsupported Riverside characters use Exo 2. Game facts are read-only. Edits last until close.</footer></main>`;
  const cv=surface(wide).cv;
  for(const attr of q('#art').attributes)cv.setAttribute(attr.name,attr.value);
  q('#art').replaceWith(cv);inspect();gallery();q('#tiles').scrollTo(...scroll);bindCanvas()
 }
 async function choose(g){
  const stamp=++epoch;job++;
  const other=g===blank?null:await logo(g.mark);
  if(stamp!==epoch||!staff()||!root.open)return;
  game=g;solo=g===blank;marks=[lion,other];year=g.year;
  for(const n of catalog()){
   const k=token(n);
   if(cache.get(k)?.source!==snapshot(g)){cache.delete(k);thumbs.delete(k)}
  }
  filter='all';wide=0;selection=null;i=mem.get(g.id)??(solo?21:0);
  if(locked(i,g))i=0;
  view()
 }
 function bindCanvas(){
  const cv=q('#art');
  function pointer(ev){
   const r=cv.getBoundingClientRect();
   return [(ev.clientX-r.left)*cv.width/r.width,(ev.clientY-r.top)*cv.height/r.height]
  }
  cv.onkeydown=ev=>{
   const j=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].indexOf(ev.key);
   if(j>=0){ev.preventDefault();move(j,ev.shiftKey?10:1)}
  };
  cv.onpointerdown=ev=>{
   const [x,y]=pointer(ev);
   const t=layers(scene).reverse().find(l=>{
    const a=l.angle||0,dx=x-l.x,dy=y-l.y;
    return l.visible&&Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<=l.max/2&&Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<=l.h/2+5
   });
   if(!t)return;
   selection=t.key;inspect();cv.setPointerCapture(ev.pointerId);drag=[x-t.x,y-t.y]
  };
  cv.onpointermove=ev=>{
   if(!drag||!cv.hasPointerCapture(ev.pointerId))return;
   const [x,y]=pointer(ev).map((v,j)=>v-drag[j]),cx=cv.width/2,cy=cv.height/2;
   const snapX=Math.abs(x-cx)<12,snapY=Math.abs(y-cy)<12;
   cv.parentElement.classList.toggle('cx',snapX);cv.parentElement.classList.toggle('cy',snapY);
   position({x:snapX?cx:x,y:snapY?cy:y})
  };
  cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>{drag=null;cv.parentElement.classList.remove('cx','cy')}
 }
 async function download(both,attach=false){
  if(!valid())return note('Game or access changed. Reopen the game before export.');
  if(photo(i)&&!d.photo)return note('Choose a local photo before downloading.');
  if(!solo&&game.name==='Opponent TBD')return note('Confirm the opponent before exporting a game graphic.');
  if(!(d.ol?ol:lion)||(!solo&&game.mark&&!marks[1]))return note('Official artwork unavailable. Reopen to retry.');
  const headline=layers(scene).find(t=>t.name==='Headline');
  if(headline&&!headline.text.trim()&&headline.visible)return note('Enter a headline or hide the layer.');
  busy=true;const main=q('main');main.inert=true;
  try{
   const files=[];
   for(const w of both?[0,1]:[wide]){
    const cv=surface(w).cv;
    const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));if(!blob)throw Error();
    files.push(['Oakmont-'+ids[i]+(solo?'-Standalone':'')+'-'+cv.width+'x'+cv.height+'.png',blob])
   }
   if(attach){
     if(valid())return article.review({blob:files[0][1],valid,source:root});
     return note("Game or access changed. Reopen before attaching.");
   }
   const [filename,blob]=both?['Oakmont-'+ids[i]+(solo?'-Standalone':'')+'.zip',await pair(files)]:files[0];
   if(!valid())return note('Game changed. Reopen before export.');
   const link=document.createElement('a');link.download=filename;link.href=URL.createObjectURL(blob);
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);note('Download requested · '+filename)
  }catch{note('Export failed. Check the image and available memory.')}finally{busy=false;main.inert=false}
 }
 root.onclick=async ev=>{
  const b=ev.target.closest('[data-a]');if(!b||!staff()||busy)return;
  const [action,...parts]=b.dataset.a.split(':'),v=parts.join(':'),n=Number(v);
  switch(action){
   case 'milestones':return milestones.launch(true);
   case 'close':return root.close();
   case 'solo':return choose(blank);
   case 'game':games=lookup();if(!games.length)return note('No available games. Use Standalone graphic.');
    return choose(games.find(g=>g.id===game.id)||games[0]);
   case 'open':if(!catalog().includes(n)||locked(n,game))return;
    i=n;mem.set(game.id,i);selection=null;wide=0;view();return;
   case 'ratio':wide=n;view(true);return;
   case 'star':
    stars.has(n)?stars.delete(n):stars.add(n);
    try{localStorage.setItem(key,JSON.stringify([...stars].map(j=>ids[j])))}catch{note('Stars available this session only.')}
    gallery();q('[data-a="star:'+n+'"]')?.focus({preventScroll:true});return;
   case 'pick':selection=v;inspect();q('#copy').focus({preventScroll:true});return;
   case 'add':
    selection='new'+(++serial);
    d.custom.push({key:selection,text:'',added:true,name:'Text '+serial,visible:true,align:1,face:4,color:'#ffca74'});
    inspect(true);q('#copy').focus();q('#copy').select();return;
   case 'remove':d.custom=d.custom.filter(t=>t.key!==selection);inspect(true);return;
   case 'color':edit({color:v});inspect();return;
   case 'align':edit({align:n});inspect();return;
   case 'move':move(n);return;
   case 'center':position({x:scene.base.width/2});return;
   case 'reset':{const pos=d.layout[wide].get(selection);if(pos){delete pos.x;delete pos.y}paint(true);return}
   case 'clear':for(const t of layers(scene))if(!t.bound)d.edits.set(t.key,{...d.edits.get(t.key),text:''});inspect(true);return;
   case 'restore':d.edits.clear();d.custom=[];d.layout=[new Map(),new Map()];selection=null;inspect(true);return;
   case 'article':if(article)return download(false,true);return;
   case 'png':case 'zip':return download(action==='zip')
  }
 };
 root.oninput=ev=>{
  if(!staff()||busy)return;
  const t=ev.target,v=t.value;
  if(t.id==='copy')edit({text:v});
  if(t.id==='size'&&+v>=8&&+v<=600)position({size:+v});
  if(t.id==='color'||t.id==='hex'&&/^#[0-9a-f]{6}$/i.test(v)){
   edit({color:v});q(t.id==='color'?'#hex':'#color').value=v
  }
  if(t.dataset.crop!==undefined){d.crop[+t.dataset.crop]=+v;scene=build(i,wide);paint(true)}
 };
 root.onchange=async ev=>{
  if(!staff()||busy)return;
  const t=ev.target,v=t.value;
  if(t.id==='teamMark'){
   if(v==='ol'&&!ol){t.value='lion';return}
   d.ol=v==='ol';thumbs.delete(token());view();q('#teamMark').focus({preventScroll:true});return
  }
  if(t.id==='filter'){filter=v;gallery();return}
  if(t.id==='year'||t.id==='game'){
   games=lookup();
   const g=games.find(g=>t.id==='year'?g.year===v:g.id===v);
   return g?choose(g):choose(blank)
  }
  if(t.dataset.visible){selection=t.dataset.visible;edit({visible:t.checked});inspect()}
  if(t.id==='font')edit({face:+v});
  if(t.id==='size')t.value=Math.round(selected().size);
  if(t.id==='hex')t.value=q('#color').value;
  if(['caption','score','bg'].includes(t.id)){
   d[t.id]=t.id==='bg'?+v:t.checked;scene=build(i,wide);
   if(t.id==='caption'&&t.checked)selection=scene.collect.find(t=>t.name==='Headline')?.key;
   inspect(true)
  }
  if(t.id!=='photo')return;
  const file=t.files[0];if(!file)return;
  const target=d,stamp=++epoch;d.photo=null;scene=build(i,wide);paint(true);
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25000000)throw Error();
   const img=new Image();img.src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)});
   await img.decode();
   if(stamp!==epoch||target!==d||!staff())return;
   if(img.width*img.height>36000000)throw Error();
   d.photo=img;scene=build(i,wide);paint(true);gallery();note('Photo ready · local only')
  }catch{note('Use a valid JPG, PNG or WebP up to 25 MB and 36 MP.')}
 };
 try{
  await (ready??=loadFonts());games=lookup();await choose(article?(games.find(g=>JSON.parse(g.id)[1]===article.gameId)||blank):(games[0]||blank))
 }catch(e){console.error(e);ready=null;root.innerHTML='Studio assets unavailable. '+btn('close','Close')}
}


