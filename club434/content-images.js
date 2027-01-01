// QA only. The loopback processor validates the staff session independently.
window.contentImages=(()=>{
  const journal=window.ContentPublishing;
  if(!journal)return;
  const esc=v=>escapeHtml(String(v??""));
  const url=(id,variant="display")=>window.photoShelf?.url(id)||legacyUrl(id,variant);
  const legacyUrl=(id,variant)=>/^[a-f0-9-]{36}$/.test(id)?
    "https://oxtikmowvunvicgvvdqa.supabase.co/storage/v1/object/public/editorial-public-021/"+id+"/"+variant+".webp":"";
  const image=(a,size="thumb")=>`<img loading="lazy" src="${url(a.id,size)}" alt="${esc(a.alt)}">`;
  const button=(action,text,id="")=>`<button type="button" data-image="${action}" data-id="${esc(id)}">${text}</button>`;
  const field=(key,label,v="",type="text",required=true)=>`<label>${label}<input name="${key}" type="${type}" value="${esc(v)}" ${required?"required":""}></label>`;
  async function open(host,authorize,pick){
    const d=document.createElement("dialog");
    d.className="cmPreview cmLibrary";d.setAttribute("aria-label","Photo library");
    host.append(d);
    let library,working=false,dirty=false,blob,album,seen;
    const q=s=>d.querySelector(s),message=t=>q("[role=status]").textContent=t;
    function cancel(){
      if(working||dirty&&!confirm("Discard these unsaved photo details?"))return;
      d.close();
    }
    d.oncancel=ev=>{ev.preventDefault();cancel()};
    d.onclose=()=>{if(blob)URL.revokeObjectURL(blob);d.remove()};
    d.oninput=()=>dirty=true;
    d.innerHTML=button("close","Close ×")+'<p role="status">Loading photos…</p><section></section>';
    d.showModal();
    const body=q("section");
    function show(){
      dirty=false;seen=null;album=null;
      if(blob)URL.revokeObjectURL(blob);
      body.innerHTML=`<h3>Photo library · ${library.assets.length} / 10</h3>
        <p>Existing artwork is retained. Use Media Management for new uploads.</p>${button("album","New gallery")}${button("manifest","Export references")}
        <div class="cmPhotos">${library.assets.map(a=>`<section>${a.approved?image(a):"<p>Private staging</p>"}<p>${esc(a.alt)}</p>
         ${a.approved?(pick?button("pick","Use cover",a.id):"Approved"):"Private · Processing unavailable"}</section>`).join("")}</div>
        <h3>Galleries</h3>${library.albums.map(l=>button("album",esc(l.title)+" · "+l.season+(l.published?" · Public":" · Private"),l.id)).join("")||"No galleries yet."}`;
    }
    const load=async()=>{library=await journal.rpc("library");if(d.isConnected)show()};
    async function fileRequest(){throw Error("Existing artwork is retained. Use Media Management for new uploads.")}
    async function run(operation){
      if(working)return;
      working=true;body.inert=true;message("Checking access…");
      try{
        await authorize();
        if(!d.isConnected)return;
        message("Working…");await operation();message("");
      }catch(err){message(err.message)}
      finally{working=false;body.inert=false}
    }
    d.onclick=async ev=>{
      const b=ev.target.closest("[data-image]");
      if(!b||working)return;
      const {image:action,id}=b.dataset;
      if(action==="close")return cancel();
      if(action==="list"){if(!dirty||confirm("Discard changes?"))show();return}
      if(action==="pick"){pick(id);return d.close()}
      const back=button("list","Back to library");
      if(["stage","upload","review","approve","discard"].includes(action))return message("Existing artwork is retained. Use Media Management for new uploads.");
      if(action==="album"){
        album=library.albums.find(x=>x.id===id)||{id:crypto.randomUUID(),revision:0,images:[],season:currentLeagueSeason()};
        body.innerHTML=`<h3>Gallery details</h3><form>${field("title","Gallery title",album.title)}${field("season","Season",album.season,"number")}
        <p>Enter a unique position for each photo to include. Leave others blank. The first image is the gallery cover.</p>
        <div class="cmPhotos">${library.assets.filter(a=>a.approved).map(a=>'<section>'+image(a)+field(a.id,a.alt,album.images.indexOf(a.id)+1||"","number",false)+'</section>').join("")}</div>
        ${button("private",album.published?"Unpublish gallery":"Save privately")}${button("public","Publish gallery")}${back}</form>`;
        q("form").onsubmit=e=>e.preventDefault();return;
      }
      if(q("form")&&!q("form").reportValidity())return;
      await run(async()=>{
        if(action==="manifest"){
          const snapshot=await journal.rpc("library");
          if(!d.isConnected)return;
          const link=document.createElement("a");
          link.download="qa-photo-references.json";
          link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:"application/json"}));
          link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
          return;
        }
        if(action==="review"){
          const a=library.assets.find(x=>x.id===id);
          const data=await (await fileRequest("review",id)).blob();
          if(!d.isConnected)return;
          blob=URL.createObjectURL(data);seen=id;
          body.innerHTML=`<h3>Private preview</h3><img src="${blob}" alt="${esc(a.alt)}"><p>${esc(a.alt)} · ${a.width} × ${a.height}</p>
          <p>${esc(a.caption)}</p><p>Rights · ${esc(a.rights)}</p>${button("approve","Approve public image",id)}${button("discard","Discard staged copy",id)}${back}`;
          return;
        }
        if(action==="upload"){
          const {photo,...info}=Object.fromEntries(new FormData(q("form")));
          if(photo.size>8000000)throw Error("Maximum upload is 8 MB.");
          await fileRequest("stage","",info,photo);
        }else if(action==="approve"||action==="discard"){
          if(seen!==id||!confirm(action==="approve"?"Make these derivatives permanently public? Hiding a gallery will not revoke image links.":"Remove this private staged copy? Keep your original file."))return;
          await fileRequest(action,id);
        }else if(action==="private"||action==="public"){
          const form=new FormData(q("form"));
          const order=library.assets.filter(a=>a.approved&&form.get(a.id)).map(a=>[a.id,Number(form.get(a.id))]).sort((a,b)=>a[1]-b[1]);
          if(!order.length||order.some((x,i)=>x[1]<1||x[1]===order[i-1]?.[1]))throw Error("Assign distinct positive positions.");
          if(!confirm(action==="public"?"Publish this gallery?":"Keep this gallery private? Linked article covers remain public."))return;
          await journal.rpc("album",{a:album.id,expected:album.revision,label:form.get("title"),y:Number(form.get("season")),visible:action==="public",images:order.map(x=>x[0])});
        }
        await load();if(action==="public"||action==="private")await journal.invalidate();
      });
    };
    await run(load);
  }
  let stamp=0;
  async function galleries(){
    const n=++stamp;
    const el=document.querySelector("#publicMedia .mt-gallery");
    if(!el)return;
    el.replaceChildren();
    if(!navigator.onLine)return;
    try{
      const list=await journal.rpc("galleries");
      if(n!==stamp)return;
      const year=document.querySelector("#publicMedia .mt-head select")?.value;
      el.innerHTML=list.filter(l=>!year||String(l.season)===year).map(l=>`<h2>${esc(l.title)} · ${l.season}</h2><div class="mt-grid">
       ${l.images.map(a=>`<figure><a href="${url(a.id)}" target="_blank" rel="noopener">${image(a)}</a><figcaption>${esc(a.caption)}</figcaption></figure>`).join("")}</div>`).join("");
    }catch{el.replaceChildren()}
  }
  return {open,galleries,url};
})();
