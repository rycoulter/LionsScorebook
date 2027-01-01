
let sharedVenueDirectory;
function scheduleDirectory() {
  if (!sharedVenueDirectory) {
    const fixture=location.origin==="http://127.0.0.1:4742" && window.ScorebookSupabase?.environment==="prod" && window.fixtureFields;
    sharedVenueDirectory=createVenueDirectory(fixture);
  }
  return sharedVenueDirectory;
}

function showVenueManager(host, store, escape, onClose) {
  const club=host.closest("#club");
  const panel=document.createElement("dialog");
  panel.className="fm";
  panel.setAttribute("aria-label","Manage Fields");
  panel.innerHTML=`
    <div class="ccHero"><h1 class="fmTitle">Field Management</h1></div>
    <div class="fmBar"><button data-op="close" class="fmLink">‹ Back to Schedule</button>
      <button data-op="add" class="fmPrimary">＋ Add Field</button></div>
    <div class="fmTools">
      <label class="fmSearch"><input type="search" aria-label="Search fields or addresses" placeholder="Search fields or addresses…"></label>
      <div class="fmTabs"><button data-op="active">Active</button><button data-op="archived">Archived</button></div>
      <button data-op="refresh" title="Refresh fields" aria-label="Refresh fields">↻</button>
    </div>
    <p role="status"></p>
    <div class="fmHead"><button data-sort="name">Field name ↕</button><button data-sort="address">Address ↕</button><span>Status</span><span>Actions</span></div>
    <section aria-label="Fields"></section>
    <dialog class="fmEditor" aria-labelledby="fmHeading"><form>
      <div class="fmBar"><h2 id="fmHeading"></h2>
        <button type="button" data-op="cancel" aria-label="Close editor"><span>×</span></button></div>
      <label>Field name<input name="venue" maxlength="160" required></label>
      <label>Address (optional)<input name="address" maxlength="400"></label>
      <p role="alert"></p>
      <div class="fmFoot"><span class="fmState"></span><button type="button" data-op="toggle" class="fmLink"></button>
        <button type="button" data-op="cancel">Cancel</button><button class="fmPrimary">Save Field</button></div>
    </form></dialog>`;
  host.append(panel);
  const q=s=>panel.querySelector(s), editor=q(".fmEditor"), form=q("form"), search=q("input");
  const name=form.elements.venue, address=form.elements.address, error=q("[role=alert]");
  let archived=false, editing=null, saving=false, loading=false, changed=false;
  let sort="name", direction=1;
  const status=f=>f.active!==false?"Active":"Archived";
  function render(message="") {
    const locked=loading || saving || !store.writable();
    const note=loading?"Loading fields…":saving?"Saving field…":[message,store.status()].filter(Boolean).join(" ");
    q("[role=status]").textContent=note;
    if(editor.open) error.textContent=note;
    for(const key of ["active","archived"]) q("[data-op="+key+"]").setAttribute("aria-pressed",String(archived===(key==="archived")));
    const query=search.value.trim().toLowerCase();
    const fields=store.all().filter(f=>(f.active===false)===archived && [f.name,f.address].some(v=>(v||"").toLowerCase().includes(query)));
    fields.sort((a,b)=>direction*(a[sort]||"").localeCompare(b[sort]||""));
    q("section").innerHTML=fields.map(f=>{
      const map=f.address && gameLocationMapUrl({location:f.name,locationAddress:f.address});
      return `<div class="fmRow" data-id="${escape(f.id||"")}">
        <b>${escape(f.name)}</b>
        <div class="fmAddress">${escape(f.address||"—")}${map?`<a href="${escape(map)}" target="_blank" rel="noopener noreferrer">Directions</a>`:""}</div>
        <span class="fmState" data-active="${f.active!==false}">${status(f)}</span>
        <div class="fmActions"><button data-op="edit">Edit</button>
          <button data-op="more" aria-expanded="false" aria-label="More actions for ${escape(f.name)}">•••</button>
          <button data-op="toggle" hidden>${archived?"Restore":"Archive"}</button></div></div>`;
    }).join("") || (loading?"":"<p>No fields in this list.</p>");
    panel.querySelectorAll("section button,[data-op=add],form input,form button:not([data-op=cancel])").forEach(el=>el.disabled=locked);
    panel.querySelectorAll("[data-op=cancel],[data-op=close]").forEach(el=>el.disabled=saving);
    q("[data-op=refresh]").disabled=loading || saving;
  }
  async function reload() {
    loading=true;render();
    await store.load();
    loading=false;render();
  }
  function leave(saved) {
    dispose();
    panel.remove();
    if(host.isConnected) onClose(saved,changed);
  }
  async function submit(previous,changes) {
    if(saving || loading || !isAdminMode()) return;
    saving=true;render();
    try {
      const saved=await store.save(previous,changes);
      changed=true;
      saving=false;
      editor.close();
      if(!previous) return leave(saved);
      render("Field saved.");
    } catch(err) {
      saving=false;render(err.message);
    }
  }
  form.onsubmit=ev=>{
    ev.preventDefault();
    submit(editing,{name:name.value,address:address.value});
  };
  search.oninput=()=>render();
  function collapse(){
    const open=q('[aria-expanded="true"]');
    if(!open)return false;
    open.setAttribute("aria-expanded","false");
    open.nextElementSibling.hidden=true;
    return true;
  }
  panel.onclick=ev=>{
    const btn=ev.target.closest("button");
    const expanded=btn?.getAttribute("aria-expanded")==="true";
    collapse();
    if(!btn || saving)return;
    const {op,sort:key}=btn.dataset;
    if(key){
      direction=key===sort?-direction:1;
      sort=key;
      panel.querySelectorAll("[data-sort]").forEach(el=>el.textContent=el.textContent.slice(0,-1)+(el!==btn?"↕":direction===1?"↑":"↓"));
      return render();
    }
    if(op==="close")return leave();
    if(op==="cancel")return editor.close();
    if(op==="refresh")return reload();
    if(op==="active" || op==="archived"){archived=op==="archived";return render()}
    if(op==="more"){
      btn.setAttribute("aria-expanded",String(!expanded));
      btn.nextElementSibling.hidden=expanded;
      return;
    }
    const id=btn.closest("[data-id]")?.dataset.id;
    const f=editor.open?editing:store.all().find(item=>item.id===id);
    if(op==="add" || (op==="edit" && f)){
      editing=op==="add"?null:f;
      name.value=editing?.name||"";
      address.value=editing?.address||"";
      q("#fmHeading").textContent=editing?"Edit Field":"Add Field";
      const toggle=q("form [data-op=toggle]"), badge=q("form .fmState");
      badge.hidden=toggle.hidden=!editing;
      if(editing){
        badge.dataset.active=String(editing.active);
        badge.textContent=status(editing);
        toggle.textContent=editing.active?"Archive field":"Restore field";
      }
      error.textContent="";
      editor.showModal();
      name.focus({preventScroll:true});
    } else if(op==="toggle" && f && confirm((f.active?"Archive ":"Restore ")+f.name+"? Existing games will keep their saved locations.")){
      submit(f,{active:!f.active});
    }
  };
  panel.onkeydown=ev=>{
    if(ev.key!=="Escape" || editor.open || (ev.target===search && search.value))return;
    ev.preventDefault();
    ev.stopPropagation();
    if(!saving && !collapse())leave();
  };
  function cancel(ev){
    if(ev.target!==club || club.classList.contains("more"))return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if(!saving && !collapse())leave();
  }
  editor.oncancel=ev=>{if(saving)ev.preventDefault()};
  const update=()=>navigator.onLine && !saving?reload():render();
  const observer=new MutationObserver(()=>{if(!panel.isConnected || !club.open)dispose()});
  function dispose(){
    observer.disconnect();
    club.removeEventListener("cancel",cancel,true);
    window.removeEventListener("online",update);
    window.removeEventListener("offline",update);
  }
  observer.observe(club,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
  club.addEventListener("cancel",cancel,true);
  window.addEventListener("online",update);
  window.addEventListener("offline",update);
  panel.show();
  q(".fmTitle").tabIndex=-1;
  q(".fmTitle").focus({preventScroll:true});
  club.scrollTop=0;
  reload();
}

// Read-through cache only. Venue writes never join the game sync queue.
function createVenueDirectory(fixture=null) {
  const config=window.ScorebookSupabase;
  const columns="id,name,address,active,updated_at";
  const clean=s=>s.trim().replace(/\s+/g," ");
  const key=s=>clean(s).toLowerCase();
  const duplicate="Field already exists. Check archived fields or choose a more specific name.";
  let owner, list, pending, warning="", verified=false, legacy=false;
  function scope() {
    const email=isAdminMode() && (fixture?"preview":supabaseAdminEmail);
    return email ? "oakmont.production434.venues.v1:"+config.url+":"+email.toLowerCase() : "";
  }
  function read() {
    const id=scope();
    if (id!==owner) {
      owner=id;
      verified=false;
      legacy=false;
      list=null;
      warning="";
      if (id && !fixture) try {
        const records=JSON.parse(localStorage.getItem(id));
        if (Array.isArray(records) && records.every(f=>f?.id && typeof f.name==="string" && typeof f.active==="boolean")) list=records;
      } catch { warning="Field cache unavailable."; }
    }
    return list;
  }
  function remember(id,data) {
    if (!id || id!==scope()) throw Error("Session changed. Reopen Schedule.");
    owner=id;
    list=data;
    legacy=false;
    verified=true;
    warning="";
    if (fixture) fixture.items=data;
    else try { localStorage.setItem(id,JSON.stringify(list)); }
    catch { warning="Unable to cache fields offline."; }
  }
  function table() {
    if (!scope() || !navigator.onLine) throw Error("Connect and sign in as an administrator.");
    return config.getClient().from("venues");
  }
  async function load() {
    read();
    const id=scope();
    if (!id || !navigator.onLine) return;
    if (pending?.id===id) return pending.request;
    if (fixture) {
      remember(id,fixture.items??FIELD_LOCATIONS.map((f,i)=>({...f,id:"sample-"+i,active:true,updated_at:"1"})));
      return;
    }
    const request=(async()=>{
      try {
        const {data,error}=await table().select(columns).order("name");
        if (id!==scope()) return;
        // Only use static names on older installations that have no venues table.
        legacy=error?.code==="PGRST205" || error?.code==="42P01";
        if (error || !data?.length) throw Error();
        remember(id,data);
      } catch {
        if (id===scope()) {verified=false;warning="Directory refresh failed. Check connection and admin access.";}
      }
    })();
    pending={id,request};
    try {await request} finally {if(pending?.request===request)pending=null}
  }
  function all() {
    return read() ?? (legacy || !scope() ? FIELD_LOCATIONS : []);
  }
  function status() {
    const cached=read();
    if (pending && navigator.onLine) return "Loading fields…";
    const reason=!scope()?"Admin sign-in required.":!navigator.onLine?"Offline · changes unavailable.":warning;
    return reason?reason+(cached?" Using last saved fields.":all().length?" Using built-in fields.":" Select Field TBD until a refresh succeeds."):"";
  }
  async function save(previous,changes) {
    const id=scope(), current=read();
    if (!id || !navigator.onLine || !current || !verified || pending) throw Error("Connect and refresh before saving.");
    if (changes.name!==undefined) {
      const name=clean(changes.name);
      if (!name || ["__tbd","field tbd"].includes(key(name))) throw Error("Enter a distinct field name.");
      if (current.some(f=>f.id!==previous?.id && key(f.name)===key(name))) throw Error(duplicate);
      changes={name,address:changes.address.trim()||null};
    }
    let saved;
    if (fixture) {
      if (fixture.fail) throw Error("Preview save failed.");
      saved={id:crypto.randomUUID(),active:true,...previous,...changes,updated_at:new Date().toISOString()};
    } else {
      const query=previous?table().update(changes).eq("id",previous.id).eq("updated_at",previous.updated_at):table().insert(changes);
      const {data,error}=await query.select(columns).maybeSingle();
      if (error?.code==="23505") throw Error(duplicate);
      if (error) throw Error("Save unconfirmed. Refresh before retrying.");
      if (!data) throw Error("Field changed or access expired. Refresh before editing.");
      saved=data;
    }
    const next=[...current.filter(f=>f.id!==saved.id),saved];
    remember(id,fixture?next:next.sort((a,b)=>a.name.localeCompare(b.name)));
    return saved;
  }
  return {load,save,status,all,active:()=>all().filter(f=>f.active!==false),
    writable:()=>Boolean(read() && scope() && verified && navigator.onLine && !pending)};
}
