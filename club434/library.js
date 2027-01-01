(()=>{
const e=x=>escapeHtml(String(x??"")), btn=(cmd,label,c="")=>`<button type="button" class="${c}" data-mm="${cmd}">${label}</button>`;
const base="https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/club434-media/"
const photos=[],albums=[],previews=Object.create(null)
let pending=[],epoch=0,feed=0,seasons=[],games=[],index=new Map()
function choices(lib){
 const rows=state.games.filter(g=>g.id&&g.date)
 const yr=String(publicSeasonYear())
 seasons=[...new Set([yr,...rows.map(g=>g.date.slice(0,4)),...lib.photos.map(p=>String(p.season)),...lib.albums.map(a=>String(a.working.season))])]
 index=new Map()
 for(const g of rows){
 const stem=g.date+" · "+g.opponent+(g.time?" · "+g.time:"")
 let name=stem,i=1
 while(index.has(name))name=stem+" · "+(++i)
 index.set(name,g.id)
 }
 for(const p of [...lib.photos,...lib.albums.map(a=>a.working)])if(p.game&&![...index.values()].includes(p.game))index.set(p.season+" · Unavailable game "+p.game,p.game)
 games=["Season only",...index.keys()]
}
const byYear=y=>games.filter((g,i)=>!i||g.startsWith(String(y)))
const toGame=name=>index.get(name)||null
const label=id=>[...index.keys()].find(n=>index.get(n)===id)||games[0]
function check(n){if(n!==epoch||!isAdminMode())throw Error("Reopen with a staff session.")}
async function send(path,opt){
 const generation=epoch,client=window.ScorebookSupabase.getClient()
 const rpc=async(op,payload)=>{
  check(generation)
  const {data,error}=await client.rpc("club434_media",{op,payload})
  check(generation)
  if(error||!data)throw Error("Media save or read unconfirmed. Refresh the library before retrying.")
  return data
 }
 if(!navigator.onLine)throw Error("Reconnect to Clubhouse.")
 const [op,id]=path.split("/")
 const unpack=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0))
 if(op==="private"){
  let offset=0,parts=[],size
  do{
   const r=await rpc(op,{id,offset}),b=unpack(r.data)
   if(!b.length||r.size>16000000||(size&&size!==r.size))throw Error("Incomplete photo")
   size=r.size;parts.push(b);offset+=b.length
  }while(offset<size)
  if(offset!==size)throw Error("Invalid photo")
  return new Response(new Blob(parts,{type:"image/png"}))
 }
 if(op==="upload"){
  let r=await rpc("status",{id})
  const b=new Uint8Array(await opt.body.arrayBuffer())
  while(!r.done){
   const offset=r.offset,end=Math.min(offset+196608,b.length)
   if(!Number.isInteger(offset)||offset<0||offset>=end)throw Error("Check upload")
   let s=""
   for(let j=offset;j<end;j+=8192)s+=String.fromCharCode(...b.subarray(j,Math.min(end,j+8192)))
   r=await rpc("chunk",{id,offset,data:btoa(s)})
   if(r.offset!==end)throw Error("Upload position changed")
  }
  if(r.thumbnail)return Response.json(r)
  const image=await createImageBitmap(opt.body)
  try{
   const canvas=document.createElement('canvas'),scale=Math.min(1,148/Math.max(image.width,image.height))
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
   const small=await new Promise(done=>canvas.toBlob(done,'image/png'))
   if(!small||small.size>98000)throw Error('Thumbnail unavailable')
   const bytes=new Uint8Array(await small.arrayBuffer())
   let binary=''
   for(let j=0;j<bytes.length;j+=8192)binary+=String.fromCharCode(...bytes.subarray(j,j+8192))
   await rpc('thumbnail',{id,data:btoa(binary)})
  }finally{image.close()}
  return Response.json(r)
 }
 return Response.json(await rpc(op,id?{id}:JSON.parse(opt.body)))
}
function clear(){
 epoch++;pending=[]
 for(const url of Object.values(previews))URL.revokeObjectURL(url)
 for(const id of Object.keys(previews))delete previews[id]
 photos.length=albums.length=0
}
addEventListener("pagehide",clear)
const gallerySnapshots=new WeakMap()
// Keep only a public locator and return position in the Media history entry.
function albumKey(a){
 return JSON.stringify([a.season,a.id||a.images[0].id])
}
function resetPublic(root){
 delete root.dataset.album
 gallerySnapshots.delete(root)
 root.querySelector("dialog[open]")?.close()
 root.replaceChildren()
}
window.photoShelf={load:reload,clear,url:id=>previews[id],async public(root,year){
 const n=++feed
 function unavailable(){
   resetPublic(root)
   root.textContent="Photo galleries unavailable."
   if(history.state?.mediaAlbum||history.state?.mediaReturn){
     history.replaceState({...history.state,mediaAlbum:null,mediaReturn:null},"")
     const heading=document.querySelector("#publicMedia h1")
     heading.tabIndex=-1
     heading.focus()
   }
 }
 if(!navigator.onLine)return unavailable()
 try{
 const r=await fetch(base+"galleries",{cache:"no-store",credentials:"omit",redirect:"error"})
 if(!r.ok)throw Error()
 const rows=await r.json()
 if(n!==feed||!root.isConnected)return
 const published=rows.filter(a=>!year||year==="all"||String(a.season)===String(year))
   .map(a=>({...a,images:a.images.filter(p=>/^[a-f0-9-]{36}$/.test(p.id))}))
   .filter(a=>a.images.length)
 // A late history refresh must not reset an open gallery or reload its images.
 const snapshot=JSON.stringify(published)
 const key=history.state?.mediaAlbum
 const selected=key ? published.findIndex(a=>albumKey(a)===key) : -1
 const back=history.state?.mediaReturn
 if(key && selected<0)history.replaceState({...history.state,mediaAlbum:null},"")
 if(!back && selected===Number(root.dataset.album??-1) && gallerySnapshots.get(root)===snapshot&&root.querySelector(".pg-meta")){
   root.querySelectorAll(".pg-meta").forEach((el,i)=>{
     el.innerHTML=metadata(published[Number(root.dataset.album??i)])
   })
   return
 }
 resetPublic(root)
 gallerySnapshots.set(root,snapshot)
 if(selected>=0)return renderAlbum(root,published,selected)
 if(published.length)renderCollections(root,published)
 else root.textContent="No photo galleries for this selection."
 if(back||key){
   history.replaceState({...history.state,mediaReturn:null},"")
   const index=published.findIndex(a=>albumKey(a)===back?.key)
   const card=root.querySelectorAll(".pg-card")[index]
   const heading=document.querySelector("#publicMedia h1")
   heading.tabIndex=-1
   const target=card||heading
   target.focus({preventScroll:true})
   window.scrollTo({top:card?back.top:0,behavior:"instant"})
 }
 }catch{if(n===feed)unavailable()}
}}

// Published snapshots only. Never consult the staff library for public captions or photos.
function description(value){
 const text=String(value||"").trim()
 return /\.(?:jpe?g|png|webp|heic|heif|avif|gif|tiff?|bmp|dng)(?:[?#].*)?$/i.test(text)
   || /^(?:IMG|DSC[NF]?|PXL|PHOTO|DCIM|MVIMG)[_ -]*\d[\w.-]*$/i.test(text) ? "" : text
}
function picture(p,large=false,eager=false){
 const alt=description(p.alt)||description(p.caption)
 return '<img '+(large||eager?'':'loading="lazy" ')+'decoding="async" src="'+base+'public/'+p.id+'/'+(large?'display':'thumb')+'" alt="'+e(alt)+'">'
}
function metadata(a){
 const game=a.game&&state.games.find(g=>g.id===a.game)
 const count=a.images.length
 return e([a.season,game?.opponent&&"vs "+game.opponent,count+" photo"+(count===1?"":"s")].filter(Boolean).join(" · "))
}
function watchThumbnails(root){
 for(const img of root.querySelectorAll(".pg-frame img")){
   const frame=img.parentElement
   const note=document.createElement("span")
   note.className="pg-note"
   note.textContent="Loading photo…"
   frame.append(note)
   const ready=()=>{note.remove()}
   const failed=()=>{
     note.textContent="Photo unavailable"
     img.hidden=true
   }
   img.onload=ready
   img.onerror=failed
   if(img.complete)img.naturalWidth?ready():failed()
 }
}
function renderCollections(root,rows){
 delete root.dataset.album
 root.innerHTML='<h2>Photo galleries</h2><div class="pg-cards">'+rows.map((a,i)=>{
   const cover=a.images.find(p=>p.id===a.cover)||a.images[0]
   return '<button class="pg-card" type="button"><span class="pg-frame">'+picture(cover,false,i<3)+'</span>'+
     '<span class="pg-copy"><span class="pg-meta">'+metadata(a)+'</span><strong>'+e(a.title)+'</strong>'+
     '<span class="pg-link">View gallery <span aria-hidden="true">→</span></span></span></button>'
 }).join("")+'</div>'
 watchThumbnails(root)
 root.querySelectorAll(".pg-card").forEach((button,i)=>{
   button.onclick=()=>{
       const key=albumKey(rows[i])
       history.replaceState({...history.state,mediaReturn:{key,top:window.scrollY}},"")
       history.pushState({...history.state,mediaReturn:null,mediaAlbum:key},"")
       renderAlbum(root,rows,i)
     }
 })
}
function renderAlbum(root,rows,i){
 root.dataset.album=i
 const a=rows[i]
 root.innerHTML='<button type="button" class="pg-back">← Back to Media</button><h2 tabindex="-1">'+e(a.title)+'</h2>'+
  '<p class="pg-meta">'+metadata(a)+'</p><div class="pg-grid pg-size-'+Math.min(4,a.images.length)+'">'+
  a.images.map((p,j)=>'<button type="button" class="pg-frame" aria-haspopup="dialog" aria-label="Open photo '+(j+1)+' of '+a.images.length+
    e(description(p.alt)||description(p.caption)?": "+(description(p.alt)||description(p.caption)):"")+'">'+picture(p)+'</button>').join("")+'</div>'
 root.querySelector(".pg-back").onclick=()=>history.back()
 watchThumbnails(root)
 root.querySelectorAll(".pg-frame").forEach((tile,j)=>tile.onclick=()=>viewPhoto(root,a,j))
 root.querySelector("h2").focus({preventScroll:true})
 window.scrollTo({top:0,behavior:"instant"})
}
function viewPhoto(root,album,index){
 const dialog=document.createElement("dialog")
 dialog.className="pg-view"
 dialog.setAttribute("aria-label",album.title)
 dialog.innerHTML='<div class="pg-bar"><strong>'+e(album.title)+'</strong><button autofocus type="button" aria-label="Close photo">Close ×</button></div>'+
  '<div class="pg-stage"></div><div class="pg-nav"><button type="button" aria-label="Previous photo">←</button>'+
  '<span aria-live="polite" aria-atomic="true"></span><button type="button" aria-label="Next photo">→</button></div>'
 const [close,prev,next]=dialog.querySelectorAll("button")
 const stage=dialog.querySelector(".pg-stage"),info=dialog.querySelector(".pg-nav span")
 const total=album.images.length
 function show(delta){
   index=(index+delta+total)%total
   const p=album.images[index],caption=description(p.caption),credit=String(p.credit||"").trim()
   stage.innerHTML=picture(p,true)
   const img=stage.firstChild
   img.onerror=()=>{if(stage.firstChild===img)stage.textContent="Photo unavailable"}
   info.innerHTML='<b>'+(index+1)+' / '+total+'</b>'+(caption?'<span>'+e(caption)+'</span>':'')+
     (credit?'<small>Photo by '+e(credit)+'</small>':'')
   info.scrollTop=0
 }
 close.onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 prev.hidden=next.hidden=total===1
 prev.onclick=()=>show(-1)
 next.onclick=()=>show(1)
 dialog.onkeydown=ev=>{
   if(total===1||ev.altKey||ev.ctrlKey||ev.metaKey)return
   if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){
     ev.preventDefault()
     show(ev.key==="ArrowLeft"?-1:1)
   }
 }
 let start
 stage.ontouchstart=ev=>{start=ev.touches.length===1?ev.touches[0]:null}
 stage.ontouchcancel=()=>{start=null}
 stage.ontouchend=ev=>{
   if(!start||total===1)return
   const end=ev.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY
   start=null
   if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)show(dx<0?1:-1)
 }
 root.append(dialog)
 show(0)
 dialog.showModal()
}
async function api(op,data){
 const r=await send(op,{method:"POST",cache:"no-store",headers:{"Content-Type":data instanceof Blob?"image/png":"application/json"},body:data instanceof Blob?data:JSON.stringify(data||{})})
 if(!r.ok)throw Error(r.status===409?"Conflict, duplicate or pilot full. Reload to review.":r.status===422?"Invalid image or derivative too large.":"Media request failed. Check status before retry.")
 return r.json()
}
async function reload(){
 const generation=epoch,lib=await api("library");check(generation);choices(lib);pending=lib.pending
 const items=await Promise.all(lib.photos.map(async p=>{
 if(!previews[p.id]){
 const r=await send("private/"+p.id+"/display",{headers:{},cache:"no-store"})
 if(!r.ok)throw Error("Private preview unavailable")
 const bytes=await r.blob();check(generation);previews[p.id]=URL.createObjectURL(bytes)
 }
 return {...p,season:String(p.season),game:label(p.game)}
 }))
 check(generation);for(const id of Object.keys(previews))if(!items.some(p=>p.id===id)){URL.revokeObjectURL(previews[id]);delete previews[id]}photos.splice(0,photos.length,...items)
 const adapt=w=>({...w,season:String(w.season),game:label(w.game)})
 albums.splice(0,albums.length,...lib.albums.map(a=>({...adapt(a.working),id:a.id,rev:a.rev,live:a.live&&adapt(a.live),pending:a.live&&JSON.stringify({...a.live,images:undefined})!==JSON.stringify(a.working)})))
}
async function persist(route,data,d){
 try{await api(route,data);await reload();d.close();refresh()}catch(err){alert(err.message)}
}
function sourceDimensions(a,type){
 const v=new DataView(a.buffer),u16=i=>v.getUint16(i,true),u24=i=>u16(i)+65536*a[i+2]
 if(type==="image/png")return [v.getUint32(16),v.getUint32(20)]
 if(type==="image/webp"){
 const code=String.fromCharCode(...a.slice(12,16))
 if(code==="VP8X"&&!(a[20]&2))return [1+u24(24),1+u24(27)]
 if(code==="VP8 ")return [u16(26)&16383,u16(28)&16383]
 if(code==="VP8L")return [1+(u16(21)&16383),1+((v.getUint32(21,true)>>>14)&16383)]
 }
 if(type==="image/jpeg"){
 let i=2
 while(i+9<=a.length&&a[i]===255){
 while(a[i]===255)i++
 const marker=a[i++],length=v.getUint16(i)
 if([192,193,194].includes(marker))return [v.getUint16(i+5),v.getUint16(i+3)]
 if(length<2||marker===218)break
 i+=length
 }
 }
 throw Error("Unsupported image header. Export as still JPEG or PNG.")
}
async function normalize(f){
 if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>8000000||!f.size)throw Error("Use JPEG, PNG or WebP under 8 MB. Export HEIC/HEIF as JPEG.")
 const input=new Uint8Array(await f.arrayBuffer()),sig=String.fromCharCode(...input.slice(0,12))
 if(!(f.type==="image/jpeg"&&input[0]===255&&input[1]===216&&input[2]===255||f.type==="image/png"&&sig.slice(1,4)==="PNG"||f.type==="image/webp"&&sig.startsWith("RIFF")&&sig.endsWith("WEBP")))throw Error("File type mismatch")
 const text=new TextDecoder("latin1").decode(input)
 if(f.type==="image/png"&&text.includes("acTL")||f.type==="image/webp"&&text.includes("ANIM"))throw Error("Animated images are unsupported")
 const [w,h]=sourceDimensions(input,f.type)
 if(!w||!h||w*h>32000000)throw Error("Invalid image or more than 32 megapixels")
 const b=await createImageBitmap(f,{imageOrientation:"from-image"})
 try{
 if(b.width*b.height>32000000)throw Error("Image exceeds 32 megapixels")
 const c=document.createElement("canvas"),scale=Math.min(1,1600/Math.max(b.width,b.height))
 c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale))
 const ctx=c.getContext("2d",{colorSpace:"srgb"})
 ctx.imageSmoothingQuality="high"
 ctx.drawImage(b,0,0,c.width,c.height)
 const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"))
 if(!blob||blob.size>16000000)throw Error("Normalized image exceeds 16 MB. Resize and retry.")
 return blob
 }finally{b.close()}
}
const photo=id=>photos.find(p=>p.id===id);
const refs=id=>[...new Set(photo(id).refs.filter(r=>r.slot!=="history").map(r=>r.source==="news"?"Article · "+(r.owner_id):"Gallery · "+albums.find(x=>x.id===r.owner_id)?.title))];
const visible=id=>photo(id).refs.some(r=>r.slot==="live");
const tag=live=>`<span class="flag ${live?"live":""}">${live?"Published":"Draft"}</span>`;
const img=id=>`<img src="${e(previews[id])}" alt="${e(photo(id)?.alt)}">`;
const select=(key,label,opts,v)=>`<select aria-label="${label}" name="${key}">${opts.map(x=>`<option ${x===v?"selected":""}>${e(x)}</option>`).join("")}</select>`;
const input=(name,label,value,required="")=>`<label>${label}<input name="${name}" ${required} maxlength="${name==="credit"?160:250}" value="${e(value)}"></label>`;
const association=x=>`<div class="pair"><label>Season${select("yr","Season",seasons,x.season)}</label><label>Game${select("gm","Game",byYear(x.season),x.game)}</label></div>`;
let tab=location.search.includes("gallery")?"Galleries":"Photo Library",host;
window.addEventListener("beforeunload",event=>{
 if([...document.querySelectorAll(".modalMedia[open]")].some(d=>d.unsaved?.())){event.preventDefault();event.returnValue=true}
});
function modal(parent,title,body){
 const d=document.createElement("dialog");d.className="mm modalMedia";parent.append(d);
 d.setAttribute("aria-label",title);
 d.innerHTML=`<header><h2>${e(title)}</h2>${btn("close","Close ×")}</header><div class="inside">${body}</div>`;
 d.onclose=()=>d.remove();d.oninput=ev=>ev.stopPropagation();
 d.onchange=ev=>{if(ev.target.name==="yr")d.querySelector("[name=gm]").outerHTML=select("gm","Game",byYear(ev.target.value),games[0])};
 const dismiss=ev=>{
   ev.preventDefault();ev.stopPropagation();
   if(!d.unsaved?.()||confirm("Discard unsaved changes or stop unfinished uploads?"))d.close()
 };
 d.oncancel=dismiss;
 d.querySelector("header button").onclick=dismiss;
 d.showModal();return d
}
const action=(el,fn)=>el.onclick=ev=>{const cmd=ev.target.closest("[data-mm]")?.dataset.mm;if(cmd&&cmd!=="close"){ev.stopPropagation();fn(...cmd.split(":"))}};
function grid(root,pick){
 const gallery=!pick&&tab==="Galleries";
 root.innerHTML=`<div class="filters"><input type="search" aria-label="Search library" placeholder="Search ${gallery?"galleries":"photos, credits or games"}…">${select("years","Filter season",["All seasons",...seasons])}${select("vis","Visibility",["All statuses","Published","Draft"])}</div><div class="result" aria-live="polite"></div><div class="tiles"></div>`;
 function update(){
 const [needle,y,v]=Array.from(root.querySelectorAll("input,select"),x=>x.value);
 const rows=(gallery?albums:photos).filter(x=>(y==="All seasons"||y===x.season)&&(v==="All statuses"||(v==="Published")===!!(gallery?x.live:visible(x.id)))&&[x.caption,x.title,x.credit,x.alt,x.game].join(" ").toLowerCase().includes(needle.toLowerCase()));
 root.querySelector(".result").textContent=rows.length+" "+(gallery?"galleries":"photos")+(rows.length?"":" · Try a different search or filter");
 root.querySelector(".tiles").innerHTML=rows.map(x=>btn("item:"+x.id,`<span class="frame">${img(gallery?x.cover:x.id)}${tag(gallery?x.live:visible(x.id))}</span><strong>${e(x.title||x.caption)}</strong><small>${x.season} · ${gallery?x.ids.length+" photos"+(x.pending?" · Draft edits":""):e(x.game)}</small>`,"tile")).join("");
 }
 root.oninput=ev=>{ev.stopPropagation();update()};update();
 action(root,(_,id)=>pick?pick(id):gallery?builder(albums.find(a=>a.id===id)):details(photo(id)))
}
window.photoShelf.saveGraphic=async(blob,id,title,date,gameId,valid)=>{
 const generation=epoch;
 const guard=()=>{check(generation);if(!valid())throw Error("Reopen the draft.")};
 const season=Number(date.slice(0,4));
 if(!season||!seasons.includes(String(season))||(gameId&&!state.games.some(g=>g.id===gameId&&g.date?.startsWith(season+"-"))))throw Error("Check the article date.");
 const png=await normalize(blob);
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await png.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("");
 const caption=title.slice(0,250);
 guard();
 const receipt=await api("reserve",{id,sha,sourceBytes:blob.size,normalizedBytes:png.size,caption,alt:caption,season,game:gameId||null});
 guard();
 await api("upload/"+id,png);
 guard();
 if(!(await api("status/"+id)).done)throw Error("Save not confirmed.");
 guard();await reload();guard();
 if(!photo(id)||!previews[id])throw Error("Check the saved image in the library.");
 return id;
};
window.mediaPicker=(parent,pick,legacy,article)=>{
 const d=modal(parent,"Choose article cover",'<p>A draft image becomes visible when the article is published.</p><button type="button" class="old-art">Existing artwork</button><section></section>');
 if(article){
   const intro=d.querySelector(".inside p");
   intro.textContent="Private draft · "+article.context;
   const create=document.createElement("button");
   create.type="button";create.className="cmGold";create.textContent="Create in Creative Studio →";
   create.onclick=()=>{d.close();article.create()};
   intro.after(create);
 }
 d.querySelector(".old-art").onclick=()=>{d.close();legacy(pick)};
 grid(d.querySelector("section"),id=>{d.close();pick(id)})
};
window.renderMedia=el=>{
 host=el;
 host.innerHTML=`<div class="ccHero"><h1>Media Management</h1></div><section class="mm"><div class="note">10-photo pilot</div><div class="tools"><nav>${["Photo Library","Galleries","Videos"].map(t=>btn("tab:"+t,t,t===tab?"active":"")).join("")}</nav>${btn("add",tab==="Galleries"?"+ New gallery":"+ Upload photos","cmGold")}</div><section class="library"></section></section>`;
 action(el.querySelector(".tools"),(k,t)=>{
 if(k==="add")return tab==="Galleries"?builder():upload();
 if(t==="Videos"){window.openVideoTab=true;document.querySelector("#clubMenu [data-do=highlights]").click();return}
 tab=t;refresh()
 });grid(el.querySelector(".library"))
};
function refresh(){if(host.isConnected&&host.querySelector(".library"))renderMedia(host)}
function details(p){
 const used=refs(p.id);
 const d=modal(host,"Photo details",`<div class="split"><section>${img(p.id)}<p>${tag(visible(p.id))}</p><h3>Used in · ${used.length}</h3>${used.map(u=>"<p>"+e(u)+"</p>").join("")||"No references"}${used.length?"<p>Remove all article and gallery references before archiving.</p>":""}</section><form>${input("caption","Caption",p.caption,"required")}${input("alt","Alt text",p.alt,"required")}${input("credit","Photo credit (optional, 160 characters)",p.credit)}${association(p)}<footer><button type="button" data-mm="delete" ${used.length?"disabled":""}>Archive</button><button class="cmGold">Save changes</button></footer></form></div>`);
 const f=d.querySelector("form");
 const initial=JSON.stringify([...new FormData(f)]);
 d.unsaved=()=>initial!==JSON.stringify([...new FormData(f)]);
 f.onsubmit=ev=>{ev.preventDefault();if(!f.caption.value.trim()||!f.alt.value.trim())return alert("Enter caption and alt text.");persist("edit",{id:p.id,rev:p.rev,caption:f.caption.value.trim(),alt:f.alt.value.trim(),credit:f.credit.value,season:+f.yr.value,game:toGame(f.gm.value)},d)};
 action(d,()=>{if(!refs(p.id).length&&confirm("Archive this photo?")){persist("edit",{id:p.id,rev:p.rev,archive:true},d)}})
}
function builder(old){
 const a=structuredClone(old||{id:crypto.randomUUID(),title:"",season:seasons[0],game:games[0],ids:[]});
 const d=modal(host,old?"Edit gallery":"New gallery",`<div class="split"><section>${input("album","Gallery title",a.title)}${association(a)}<h3>Selected photos</h3><p>Choose a featured image and arrange the order.</p><div class="order"></div></section><section><h3>Photo library</h3><div class="browse"></div><div class="choose"></div><div class="pages"></div></section></div><div class="manage">Private gallery · Publishing is off</div><footer>${btn("preview","Preview")}${btn("draft","Save draft","cmGold")}</footer>`);
 d.classList.add("builder");
 d.append(d.querySelector("footer"));
 const q=s=>d.querySelector(s);
 const snapshot=()=>JSON.stringify([q("[name=album]").value,q("[name=yr]").value,q("[name=gm]").value,a.ids,a.cover]);
 const initial=snapshot();d.unsaved=()=>snapshot()!==initial;
 const controls=q(".browse"), size=12;
 const year=q("[name=yr]");
 let page=0;
 controls.innerHTML='<input type="search" aria-label="Search available photos" placeholder="Search photos or credits…">'+
   '<div class="scope">'+select("availableYear","Available season",["All seasons",...seasons],year.value)+
   select("availableGame","Available game",["All games",...games],"All games")+'</div>'+
   btn("all","Full library")+btn("match","Match gallery")+'<p aria-live="polite"></p>';
 const filterYear=q("[name=availableYear]"),filterGame=q("[name=availableGame]"),search=controls.querySelector("input");
 function scope(all){
   filterYear.value=all?"All seasons":year.value;
   const current=q("[name=gm]").value;
   filterGame.value=all||current===games[0]?"All games":current;
   search.value="";page=0;available()
 }
 function available(){
   const term=search.value.toLowerCase().trim();
   const matches=photos.filter(p=>(filterYear.value==="All seasons"||filterYear.value===p.season)
     &&(filterGame.value==="All games"||filterGame.value===p.game)
     &&[p.caption,p.credit,p.alt,p.game].join(" ").toLowerCase().includes(term));
   const start=page*size,end=Math.min(start+size,matches.length);
   controls.querySelector("p").textContent=matches.length?(start+1)+"–"+end+" of "+matches.length+" photos · "+a.ids.length+" selected":"No matches · Try Full library";
   q(".choose").innerHTML=matches.slice(start,end).map(p=>btn("toggle:"+p.id,img(p.id)+e(p.caption),a.ids.includes(p.id)?"chosen":"")).join("");
   q(".choose").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.classList.contains("chosen")));
   q(".pages").innerHTML=(page?btn("prev","Previous"):"")+(end<matches.length?btn("next","Next photos"):"")
 }
 controls.oninput=ev=>{ev.stopPropagation();page=0;available()};
 d.addEventListener("change",ev=>{if(["yr","gm"].includes(ev.target.name))scope(false)});
 scope(false);
 function render(){
 available();
 q(".order").innerHTML=a.ids.map((id,i)=>`<div>${img(id)}${btn("star:"+id,id===a.cover?"★ Featured":"☆ Feature",id===a.cover?"chosen":"")}${i?btn("up:"+i,"↑ Move"):""}${btn("toggle:"+id,"Remove")}</div>`).join("")||"Select photos from the library."
 }
 render();
 action(d,(k,id)=>{
 if(k==="match"||k==="all")return scope(k==="all");
 if(k==="prev"||k==="next"){
   page+=k==="next"?1:-1;available();
   search.focus({preventScroll:true});controls.scrollIntoView({block:"start"});return
 }
 if(k==="toggle"){a.ids=a.ids.includes(id)?a.ids.filter(x=>x!==id):a.ids.concat(id);if(!a.ids.includes(a.cover))a.cover=a.ids[0];return render()}
 if(k==="star"){a.cover=id;return render()}
 if(k==="up"){a.ids.splice(id-1,0,...a.ids.splice(+id,1));return render()}
 if(k==="hide"){if(!confirm("Unpublish and discard unsaved changes?"))return;Object.assign(a,old)}else{
 a.title=q("[name=album]").value.trim();a.season=q("[name=yr]").value;a.game=q("[name=gm]").value;
 if(!a.title||!a.ids.length)return alert("Add a gallery title and at least one photo.");
 if(k==="preview")return modal(host,a.title,`<p>Public preview · ${e(a.season)} · ${e(a.game)}</p>${img(a.cover)}<div class="choose">${a.ids.map(i=>"<figure>"+img(i)+e(photo(i).caption)+"</figure>").join("")}</div>`);
 if(k==="publish"&&!confirm("Publish to the public Media Center?"))return
 }
 if(k!=="draft")return
 persist("gallery",{id:a.id,rev:a.rev||0,mode:k,work:{ids:a.ids,cover:a.cover,season:+a.season,game:toGame(a.game),title:a.title}},d)
 })
}
function upload(){
 const d=modal(host,"Upload photos",`<p>${pending.length?pending.length+" pending · Reselect the original files to resume. ":""}10 total including reservations.</p>${pending.map((p,i)=>btn("cancel:"+i,"Cancel unfinished upload · "+e(p.caption))).join("")}<p> Select up to 50 still images.</p>${association({season:seasons[0]})}<div class="drop"><input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Choose photos"><p>JPEG, PNG or WebP · Up to 8 MB each. Export HEIC/HEIF as JPEG first.</p></div><div class="queue" aria-live="polite"></div><footer>${btn("run","Upload","cmGold")}</footer>`);
 const jobs=[],q=s=>d.querySelector(s);let busy=false;
 d.unsaved=()=>jobs.some(j=>j.step<4);
 const draw=()=>{
 q(".queue").innerHTML=jobs.map((j,i)=>`<div><strong>${e(j.name)}</strong> · ${e(j.state)}<progress max="4" value="${j.step}"></progress>${!busy&&j.step<4?btn("remove:"+i,"Remove"):""}</div>`).join("");
 d.querySelectorAll("select,input,[data-mm]:not([data-mm=close])").forEach(el=>el.disabled=busy);
 q("[data-mm=run]").disabled=busy||!jobs.some(j=>j.step<4)
 };
 function add(files){
 if(jobs.length+files.length>50)return alert("Select up to 50 files.");
 for(const f of files)jobs.push({file:f,name:f.name||photo(f).caption,state:"Queued",step:0});
 draw()
 }
 q("[type=file]").onchange=ev=>{add([...ev.target.files]);ev.target.value=""};draw();
 action(d,async(k,i)=>{
 if(k==="cancel"&&!busy){
 const item=pending[Number(i)]
 if(!item||!confirm("Remove only this unfinished upload?"))return
 busy=true
 try{await api("cancel",{id:item.id,sha:item.sha});await reload();d.close();refresh()}catch{alert("Refresh the library before retrying.")}finally{busy=false}
 return
 }
 if(k==="remove"){jobs.splice(i,1);return draw()}
 busy=true;
 for(const j of jobs.filter(x=>x.step<4)){
 try{
 j.step=1;j.state="Normalizing";draw()
 const blob=await normalize(j.file)
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("")
 const interrupted=pending.find(x=>x.sha===sha)
 if(interrupted&&!j.op){
 if(!confirm("Resume the pending upload with its original caption and associations?"))throw Error("Pending upload retained")
 j.op=interrupted
 }
 j.op??={id:crypto.randomUUID(),sha,sourceBytes:j.file.size,normalizedBytes:blob.size,caption:j.name.slice(0,250),alt:j.name.slice(0,250),season:+q("[name=yr]").value,game:toGame(q("[name=gm]").value)}
 if(!d.open)return
 const prior=await api("reserve",j.op)
 j.step=2;j.state="Processing";draw()
 await api("upload/"+j.op.id,blob)
 j.step=3;j.state="Checking receipt";draw()
 if(!(await api("status/"+j.op.id)).done)throw Error("Pending")
 await reload()
 j.step=4;j.state="Private draft added";draw()
 }catch(err){j.state=err.message;j.step=0;draw()}
 if(!d.open)return
 }
 busy=false;draw()
 });
 d.addEventListener("close",refresh)
}
})();





