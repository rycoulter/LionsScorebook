// Only an explicitly committed final enters the game queue.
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
    const mismatch=result&&keys.every(k=>complete[k])&&keys.some(k=>totals[k]!==Number(data[k].score));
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

// Pure, opt-in readers for isolated compatibility tests. No draft lookup or live binding.
function scoreLineProjection(game,line){
  const model=scoreDraftModel(),home=lionsSide(game)==="home"?"lions":"opponent";
  const d=model.decode({version:2,line},game.id,home);
  const rows=boxScoreTeams(game).map(t=>{
    const r=d[t.key];
    return {...t,cells:r.runs.map(v=>v||"—"),runs:gameIsFinal(game)?game.score?.[t.key]??"—":"—",hits:r.hits||"—",errors:r.errors||"—"};
  });
  return {innings:d.lions.runs.map((_,i)=>i+1),rows,confirmed:d.innings};
}

function scoreDraftStore(){
  // Read, compare and mutate in one transaction. Random revisions prevent ABA after discard.
  return (key,authorized,expected,proposal)=>new Promise((resolve,reject)=>{
    const request=indexedDB.open("oakmont.production434.manualDrafts",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("drafts");
    let stopped=false;
    request.onerror=request.onblocked=()=>{stopped=true;reject(Error("storage"))};
    request.onsuccess=()=>{
      if(stopped){request.result.close();return}
      const db=request.result,write=expected!==undefined;
      const tx=db.transaction("drafts",write?"readwrite":"readonly"),store=tx.objectStore("drafts");
      let row,reason="storage";
      tx.oncomplete=()=>resolve(row);
      tx.onabort=()=>reject(Error(reason));
      const get=store.get(key);
      get.onsuccess=()=>{
        if(!authorized()){reason="access";tx.abort();return}
        row=get.result;
        if(!write)return;
        if((row?.revision??null)!==expected){reason="conflict";tx.abort();return}
        if(proposal===null){store.delete(key);row=null;return}
        const now=Date.now();
        if(!proposal.line||proposal.line.version!==2||proposal.line.gameId!==key.at(-1)){reason="format";tx.abort();return}
        row={...proposal,version:3,revision:crypto.randomUUID(),created:row?.created||now,updated:now};
        store.put(row,key);
      };
      db.close();
    };
  });
}

// Only committed facts go into game_data. The original events remain intact.
function applyManualRecord(game, record) {
  const next=deepClone(game);
  next.manualRecord=structuredClone(record);
  next.score={...next.score};
  next.boxScoreLineEdits={};
  for(const [k,row] of Object.entries(record.line.rows)){
    next.score[k]=row.score;
    const line={runs:row.score,runsByInning:{}};
    for(const field of ["hits","errors"])if(row[field]!=null)line[field]=row[field];
    row.halves.forEach((h,i)=>{if(h.state==="played")line.runsByInning[i+1]=h.runs});
    next.boxScoreLineEdits[k]=line;
  }
  syncScoreBySide(next);
  next.hittingStatEdits={};
  next.pitchingStatEdits={};
  for(const kind of ["bat","pitch"])for(const r of record.stats.lions[kind]){
    const stats={};
    for(const [k,v] of Object.entries(r.values)){
      if(v===""||["position","ip","decision"].includes(k))continue;
      stats[k]=Number(v);
    }
    const entry={gameId:next.id,playerId:r.id,updatedAt:record.updatedAt,manualAppearance:true,stats};
    if(kind==="pitch"){
      if(r.outs!=null)stats.outs=r.outs;
      if(r.values.decision==="SV")stats.sv=1;
      if(["W","L"].includes(r.values.decision))stats.decision=r.values.decision==="W"?"win":"loss";
      next.pitchingStatEdits[r.id]=entry;
    }else{
      entry.position=r.values.position||"";
      entry.sprays=r.points.map((p,i)=>({...p,order:i+1}));
      next.hittingStatEdits[r.id]=entry;
    }
  }
  next.status="completed";
  next.completedAt ||= record.updatedAt;
  next.scoringSource="manual";
  return next;
}

function manualConflict(g){
  if(!g?.manualRecord)return false;
  const job=state.completedGameSyncQueue?.find(j=>j.gameId===g.id);
  return !!job&&[job.lastError,g.sync?.lastError].some(x=>/Game version changed|Game unavailable\. Review the schedule/.test(x||""));
}
function manualSaveStatus(g){
  if(manualConflict(g))return "Version conflict · Review both versions";
  if(!g?.manualRecord)return "Device only";
  if(queuedCompletedGameIds().includes(g.id)||g.sync?.status!=="synced")
    return g.sync?.lastError?"Sync failed · Retry":"Saved locally · Sync pending";
  return "Saved · Shared game verified";
}

window.createScoreWorkspace=({root,dirty,back})=>{
  const env=window.ScorebookSupabase;
  if(env?.environment!=="prod"||env.url!=="https://oxtikmowvunvicgvvdqa.supabase.co")return null;
  const model=scoreDraftModel(),store=scoreDraftStore();
  const e=v=>escapeHtml(String(v??""));
  const selected=id=>state.games.find(g=>g.id===id);
  let identity,checking,epoch=0,active=null,expiry,listener;
  const trusted=user=>user&&identity===user&&Date.now()<user.until&&isAdminMode()&&supabaseAdminEmail===user.email;
  function lock(){
    epoch++;identity=checking=null;clearTimeout(expiry);
    if(active){active.host.innerHTML='<button data-do="manualBack">Back to Game Center</button><p>Draft locked. Reopen after staff verification.</p>';active=null;dirty(false)}
    root.querySelectorAll("[data-manual]").forEach(b=>b.remove());
  }
  async function verify(){
    const email=supabaseAdminEmail;
    if(!isAdminMode()||!email)throw Error("access");
    if(!navigator.onLine){if(trusted(identity))return identity;throw Error("access")}
    if(checking)return checking;
    const client=env.getClient(),stamp=epoch;
    if(!listener)listener=client.auth.onAuthStateChange((event,session)=>{
      if(event==="SIGNED_OUT"||identity&&identity.uid!==session?.user?.id)lock();
    });
    checking=(async()=>{
      const {data,error}=await client.auth.getUser();
      const session=(await client.auth.getSession()).data?.session;
      const uid=data?.user?.id,until=session?.expires_at*1000;
      const approved=await supabaseStorage.isAdminEmail(email);
      if(error||!uid||uid!==session?.user?.id||data.user.email?.toLowerCase()!==email.toLowerCase()||
         !(until>Date.now())||approved.error||!approved.data||stamp!==epoch||!isAdminMode()||email!==supabaseAdminEmail){
        if(epoch===stamp)lock();throw Error("access");
      }
      if(!identity||identity.uid!==uid)identity={uid,email};
      identity.until=until;clearTimeout(expiry);expiry=setTimeout(lock,until-Date.now());
      return identity;
    })();
    try{return await checking}finally{if(stamp===epoch)checking=null}
  }
  const keyFor=(user,id)=>[env.url,location.pathname.split("/")[1],user.uid,id];
  async function digest(g){
    const bytes=new TextEncoder().encode(seasonControl.canonical(g));
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
  }
  async function badge(button,id){
    if(!button)return;
    try{
      const user=await verify();
      const row=await store(keyFor(user,id),()=>trusted(user));
      if(!button.isConnected||!trusted(user))return;
      const game=selected(id);
      if(game?.manualRecord){
        button.hidden=false;
        button.textContent=(row?.pending?"Review Changes":"Edit Game Record")+" · "+manualSaveStatus(game);
        return;
      }
      if(row){
        button.hidden=false;
        const f=row.final;
        if(!model.eligible(selected(id))||row.base!==await digest(selected(id))){
          button.textContent="Review local conflict";return;
        }
        button.textContent=f?"Device final "+f.line.rows.lions.score+"–"+f.line.rows.opponent.score+" · "+(row.pending?"Review Changes":f.stats.lions.bat.length||f.stats.lions.pitch.length?"Edit Game Record":"Complete Game Stats"):"Continue Scoring"}
    }catch{/* No private hint without a verified account. */}
  }
  function close(){active=null}
  function check(){if(identity&&!trusted(identity))lock()}
  async function open(host,id,number,fromReview=false){
    const view={host,id,busy:false};active=view;
    const valid=()=>active===view&&host.isConnected;
    const q=s=>host.querySelector(s);
    const nav='<button type="button" data-do="manualBack">‹ Back to '+(fromReview?'Game Review':'Game Center')+'</button>';
    host.innerHTML=nav+"<p role=status>Checking staff access…</p>";
    let user,saved,base,data,openedVersion,archives=[];
    try{
      user=await verify();
      if(!valid()||!trusted(user))return;
      saved=await store(keyFor(user,id),()=>valid()&&trusted(user));
      archives=saved?.archives||[];
      openedVersion=completedRowVersions.get(id);
      base=await digest(selected(id));
    }catch(error){
      if(valid())host.innerHTML=nav+"<p>"+(error.message==="access"?"Sign in online as approved staff before opening drafts.":"Device storage unavailable. Reopen after checking access.")+"</p>";
      return;
    }
    if(!valid()||!trusted(user))return;
    const game=selected(id);
    if(!game){host.innerHTML=nav+"<p>Game unavailable.</p>";return}
    const gameYear=String(game.date||'').slice(0,4)
    let scoped=null,missingRoster=false
    if(seasonalReaders.managed(gameYear)){
      try{scoped=await seasonalReaders.members(gameYear,'score')}catch{scoped=[];missingRoster=true}
      if(!valid()||!trusted(user))return
    }
    const home=lionsSide(game)==="home"?"lions":"opponent",away=home==="lions"?"opponent":"lions";
    const brand={lions:MatchupImages.displayBrand("Oakmont Lions","lions"),opponent:MatchupImages.displayBrand(game.opponent,"opponent")};
    const name=k=>e(brand[k].shortName);
    const side=k=>home===k?"Home":"Away";
    let deviceRevision=saved?.revision??null;
    const shared=game.manualRecord;
    if(shared&&(!saved||(!saved.pending&&saved.final?.commitId!==shared.commitId))){
      saved={version:3,base,line:shared.line,stats:shared.stats,final:shared,updated:Date.parse(shared.updatedAt)};
    }
    if(shared&&saved?.final?.commitId===shared.commitId)saved.base=base;
    try{
      data=model.decode(saved,id,home);
      if(!saved&&gameIsFinal(game)){
        for(const k of model.keys)data[k].score=String(game.score?.[k]??"");
      }
      if(saved?.version===3){
        if(saved.final)model.decode({version:2,line:saved.final.line},id,home);
        for(const s of [saved.stats,...(saved.final?[saved.final.stats]:[])])
          for(const k of model.keys)for(const group of ["bat","pitch"])
            if(!Array.isArray(s[k][group])||!s[k][group].every(r=>r.id&&r.values&&Array.isArray(r.points)))throw Error("Invalid stats");
      }
    }
    catch{host.innerHTML=nav+"<p>Incompatible draft. Original preserved.</p>";return}
    let stale=!!(saved&&saved.base!==base)||!model.eligible(game),changed=false;
    const team=k=>`<div class="sgTeam">${MatchupImages.logoMarkup(brand[k],k==="lions"?"left":"right")}<b>${name(k)}</b><small>${side(k)}</small></div>`;
    const input=(k,field,value)=>`<input type="text" autocomplete="off" inputmode="numeric" placeholder="—" data-cell="${k}.${field}" aria-label="${name(k)} ${side(k)} ${Number.isInteger(field)?"inning "+(field+1):field}" value="${e(value)}">`;
    // Score provenance is private draft state. Every established final starts locked.
    const established=()=>!!saved?.final||gameIsFinal(game);
    data.follow=Object.fromEntries(model.keys.map(k=>[k,!established()&&
      (saved?.follow?.[k]??(data[k].score===""))]));
    function lineTotals(skipLast=false){
      const totals={};
      for(const k of model.keys){
        const cells=k===home&&skipLast?data[k].runs.slice(0,-1):data[k].runs;
        if(!cells.every(v=>model.number(v)))return null;
        totals[k]=cells.reduce((n,v)=>n+Number(v),0);
      }
      return totals;
    }
    function xReason(){
      const last=data[home].runs.at(-1);
      if(last&&last!=="X")return "Clear the final home half first. Keep played walk-off runs.";
      const totals=lineTotals(true);
      if(totals&&totals[home]<=totals[away])return "X requires a home lead after the last away half.";
      if(model.keys.every(k=>model.number(data[k].score))&&
        Number(data[home].score)<=Number(data[away].score)&&
        (!totals||model.keys.every(k=>!data.follow[k])))return "X requires a home win.";
      return totals||model.keys.every(k=>model.number(data[k].score))?"":"Enter all other halves or a winning home result before X.";
    }
    function reconcileLine(){
      const skipped=data[home].runs.at(-1)==="X";
      const totals=lineTotals(skipped);
      if(!totals||skipped&&totals[home]<=totals[away]||model.keys.some(k=>totals[k]>99))return;
      for(const k of model.keys){
        if(!established()&&data.follow[k]){
          data[k].score=String(totals[k]);
          q('[data-cell="'+k+'.score"]').value=data[k].score;
        }
      }
      if(model.canConfirm(data,home))data.innings=String(data.lions.runs.length);
    }

    const scoreField=k=>`<label class="sgScore">${name(k)} · ${side(k)}${input(k,"score",data[k].score)}</label>`;
    host.innerHTML=`<div class="ccHero sgTop"><h1>Game Review</h1><span class="sgState"></span></div>${nav}
      <div class="sgAlert" role="alert"></div>
      <div id="sgHead"></div><div class="sgBody"><div>
      <article id="sgResult" tabindex="-1"><h3>Game result</h3>
      <div class="sgMeta"><span>Game status<b>${e(game.status==="scheduled"?"Scheduled":gameStatusLabel(game))}</b></span>
      <span>Date<b>${e(formatGameDateWithYear(game.date))} ${e(number)}</b></span><span>Venue<b>${e(scheduleVenue(game))}</b></span></div>
      <div class="sgHero gd-match" style="${matchupTints(brand.lions,brand.opponent)}"><div class="gd-cloud"></div><div class="gd-cloud gd-rival"></div>
      ${team("lions")}<div class="sgPair">${scoreField("lions")}<span>–</span>${scoreField("opponent")}</div>${team("opponent")}
      <output id="sgOutcome"></output></div></article>
      <article id="sgLine" tabindex="-1"><h3>Line score <small>(optional)</small></h3>
      <div class="sgScroll" tabindex="0" role="region" aria-label="Line score by inning"></div>
      <p id="sgTotals" role="status"></p>
      <div class="sgTools"><button data-delta="1">Add Inning</button><button data-delta="-1">Remove Last Inning</button>
      <button id="sgX" aria-describedby="sgWhy">Home did not bat · X</button></div>
      <p id="sgWhy"></p><p id="sgLength" role="status"></p>
      <p>— Unknown &nbsp; · &nbsp; 0 Confirmed zero &nbsp; · &nbsp; X Last home half not played</p></article></div>
      <div><article><h3>Entry status</h3><p>Game result <b id="sgRS"></b></p><p>Line score <b id="sgLS"></b></p></article>
      <article><h3>Save &amp; sync</h3><p>Drafts stay private. Save a final to update this game. Blank stats use available live values. Zero overrides them.</p>

      </article></div></div>
      <article id="sgStats"></article>
      <article><h3>Milestone coverage</h3>
      <p>Saved player lines count automatically. Confirm a complete list to mark unlisted players as absent. Otherwise their totals stay under review.</p>
      <label><input type="checkbox" style="width:18px;height:18px" id="sgAllBat"> All Lions batters entered</label>
      <label><input type="checkbox" style="width:18px;height:18px" id="sgAllPitch"> All Lions pitchers entered</label></article>
      <div class="sgBar"><div class="vStatus"><span id="sgNotice" role="status"></span><small id="sgLocal"></small></div>
      <button hidden id="sgCompare">Compare versions</button><button hidden id="sgArchive">View retained edits</button><button id="sgRetry">Retry game save</button><button id="sgReload">Reload draft</button>
      <button id="sgDiscard">Discard draft</button><button id="sgSave">Save Draft</button>
      <button id="vReview" class="gold">Review game →</button><button id="sgCommit">Save Final Score &amp; Continue</button>
      <button id="sgReturn">Save Final Score &amp; Return</button>
      </div>`;
    const notice=q("#sgNotice"),alertBox=q(".sgAlert");

    const stats=structuredClone(saved?.stats??{lions:{bat:[],pitch:[]},opponent:{bat:[],pitch:[]}});
    let section="bat",sideKey="lions",all=false;
    const kinds=["bat","pitch"];
    const rows=()=>stats[sideKey][section==="spray"?"bat":section];
    const fields={bat:[{key:"position",label:"POS"},...bulkHittingStatFields],pitch:bulkPitchingStatFields};
    const results=["1B","2B","3B","HR","GO","FO","LO","SAC","ROE","FC","OUT"];
    const opt=(v,label,selected)=>`<option value="${e(v)}" ${v===selected?"selected":""}>${e(label)}</option>`;
    const present=v=>v!=null&&v!=="";
    const outs=v=>!present(v)?null:/^\d{1,2}(?:\.[012])?$/.test(v)?parsePitchingOuts(v):NaN;
    function issues(){
      const bad=[],review=[],notes=[],pitchProblems=[],pitchFlags=new Map();
      for(const k of model.keys){
        const {bat,pitch}=stats[k];
        for(const kind of kinds)for(const r of stats[k][kind]){
          const s=r.values;
          for(const {key,label} of fields[kind]){
            if(!present(s[key])||["position","decision"].includes(key))continue;
            if(key==="ip"?!Number.isFinite(outs(s.ip)):!model.number(s[key],999)){
              bad.push(r.name+" · invalid "+label);
              if(kind==="pitch"&&k===sideKey)pitchProblems.push(r.name+" · "+(key==="ip"?"IP must end in .0, .1 or .2.":"Invalid "+label));
            }
          }
          if(kind==="pitch"){
            const flag=(key,reason)=>{
              const message=r.name+" · "+reason;
              review.push(message);
              if(k!==sideKey)return;
              pitchProblems.push(message);
              if(!pitchFlags.has(r))pitchFlags.set(r,new Set());
              pitchFlags.get(r).add(key);
            };
            r.outs=outs(s.ip);
            if(+s.earnedRuns>+s.runs&&present(s.runs))flag("earnedRuns","ER exceeds R");
            if(+s.sv>1||+s.sv>0&&["W","L"].includes(s.decision)||s.decision==="SV"&&s.sv==="0")flag("sv","conflicting save decision");
            if(r.outs!=null&&+s.k>r.outs)notes.push(r.name+" · K exceeds outs. Check uncaught third strikes.");
            if(+s.hr>+s.h&&present(s.h))flag("hr","HR exceeds H");
            if(present(s.pitches)&&Number(s.balls||0)+Number(s.strikes||0)>+s.pitches)flag("pitches","check pitch count");
          }else{
            const coverage=contacts(r);
            if(coverage.conflict)review.push(r.name+" · H + K + GO + FO + LO + ROE + FC ("+coverage.used+") exceeds AB ("+s.ab+"). Check outcomes. SAC is separate.");
            if(coverage.extra)notes.push(r.name+" · unmatched spray markers, check chart");
            if(parts.some(k=>present(s[k]))){
              if(present(s.h)&&+s.h!==+breakdown(s))notes.push(r.name+" · H "+s.h+" vs hit breakdown "+breakdown(s));
              if(parts.some(k=>!present(s[k])))notes.push(r.name+" · Partial hit breakdown");
            }

            if(present(s.ab)&&Number(s.h||0)+Number(s.k||0)>+s.ab)review.push(r.name+" · check AB against hits and K");
            if(present(s.h)&&["singles","doubles","triples","hr"].reduce((n,f)=>n+Number(s[f]||0),0)>+s.h)review.push(r.name+" · check hit breakdown");
            const hits=r.points.filter(p=>results.slice(0,4).includes(p.result)).length;
            if(present(s.h)&&hits!==+s.h)notes.push(r.name+" · "+hits+" of "+s.h+" hits plotted (optional)");
          }
        }
        const priorChecks=review.length;
        for(const decision of ["W","L","SV"]){
          const count=pitch.filter(r=>r.values.decision===decision||decision==="SV"&&+r.values.sv>0).length;
          const margin=Number(data[k].score)-Number(data[model.keys.find(x=>x!==k)].score);
          if(count>1||count&&model.analyze(data,home).result&&(decision==="L"?margin>=0:margin<=0))review.push(k+" · check "+decision+" decision");
        }
        if(k===sideKey)pitchProblems.push(...review.slice(priorChecks));
        if(pitch.length&&data.innings&&pitch.every(r=>r.outs!=null)){
          const expected=3*(Number(data.innings)-(k===away&&data[home].runs.at(-1)==="X"?1:0));
          if(pitch.reduce((n,r)=>n+r.outs,0)!==expected)notes.push(k+" · verify defensive outs, including walk-offs");
        }
        if(bat.length&&present(data[k].score)&&bat.every(r=>present(r.values.runs))&&bat.reduce((n,r)=>n+Number(r.values.runs),0)!==+data[k].score)notes.push(k+" · batting runs differ from result");
      }
      return {bad,review,notes,pitchProblems,pitchFlags};
    }
    // Carry a starter separately. Reopened results need a fresh credit decision.
    if(saved?.final&&!gameIsFinal(game)){
      for(const team of model.keys){
        const proof=stats[team].pitchCredit;
        if(proof){delete proof.confirmed;delete proof.withheld}
      }
    }
    function credit(k){
      const team=stats[k],proof=team.pitchCredit;
      const result=pitchingCredit(data,home,k,team.pitch,proof,model.analyze(data,home),stats[k==="lions"?"opponent":"lions"].bat);
      if(!proof)return result;
      if(result.blocked)proof.recheckSHO=true;
      if(proof){
        if(!result.starter)delete proof.starter;
        if(!result.confirmed)delete proof.confirmed;
        if(proof.withheld!==result.signature)delete proof.withheld;
      }
      for(const row of team.pitch){
        const v=row.values;
        delete v.gs;delete v.cg;delete v.sho;
        if(result.starter)v.gs=row===result.starter?"1":"0";
        if(result.confirmed){
          v.cg="1";
          if(result.shutout||Number(v.runs)>0&&v.runs!=="")v.sho=result.shutout?"1":"0";
        }
      }
      return result;
    }
    function showCredit(teams,problems){
      if(section==="review"){
        q("#pitchSummary").innerHTML=model.keys.map((k,i)=>`<div class="pcBox"><strong>${name(k)} · ${e(teams[i].starter?.name||"No starter")}</strong>
          <p>${e(teams[i].message)}</p><button data-edit-pitch="${k}">Edit pitching · ${name(k)}</button></div>`).join("");
      }else if(section==="pitch"){
        const r=teams[model.keys.indexOf(sideKey)],team=stats[sideKey];
        q("#pcStarter").textContent="Starter · "+(r.starter?.name||"Not selected");
        const score=k=>(k==="lions"?"Oakmont":game.opponent)+" "+(present(data[k].score)?data[k].score:"—");
        q("#pcContext").textContent=(data.innings?data.innings+" innings":"Length unconfirmed")+" · "+model.keys.map(score).join(", ");
        // This comparison is for display only. Verified outs come only from the scorer.
        const values=team.pitch.map(row=>outs(row.values.ip));
        const complete=values.length>0&&values.every(Number.isFinite);
        const n=complete?values.reduce((a,b)=>a+b,0):null,match=complete&&n>0&&String(n)===team.pitchCredit?.outs;
        const badge=q("#pcMatch");
        badge.classList.toggle("matched",match);
        badge.textContent=match?"✓ "+n+" outs match":complete?n+" outs entered":"IP incomplete";
        const [title,...detail]=r.message.split(" · ");
        const check=problems.length>0;
        const status=q("#creditStatus");
        const heading=check?"Check pitching entries":detail.length?title:"Review pitching credits";
        const reason=check?problems.join(" "):detail.length?detail.join(" · "):title;
        status.innerHTML=`<b>${e(heading)}</b><div>${e(reason)}</div>`;
        const yes=q("#confirmPitch");
        yes.hidden=check||!r.can||(r.confirmed&&!r.recheck);
        yes.textContent=r.recheck?"Reconfirm shutout":"Confirm credit";
        q("#holdPitch").hidden=!r.can||check&&!r.confirmed;
        q("#holdPitch").textContent=r.confirmed?"Withdraw credit":"Withhold";
      }
    }
    function chooseCredit(t,d){
      const team=stats[sideKey],proof=team.pitchCredit??={};
      if(d.starter!==undefined){
        const row=team.pitch[Number(d.starter)];
        proof.starter=proof.starter===row.id?null:row.id;
        renderStats();update(true);
        q('[data-starter="'+d.starter+'"]').focus({preventScroll:true});
      }else{
        const c=credit(sideKey);
        if(!c.can)return;
        delete proof.confirmed;delete proof.withheld;
        if(t.id==="confirmPitch"&&!c.blocked)delete proof.recheckSHO;
        proof[t.id==="confirmPitch"?"confirmed":"withheld"]=c.signature;
        update(true);q("#creditStatus").focus({preventScroll:true});
      }
    }

    const parts=["singles","doubles","triples","hr"];
    const options=()=>sideKey==="lions"?(scoped??rosterStatPlayerRows()).filter(p=>p.active!==false&&!rows().some(r=>r.id===p.id)):[];
    const jersey=p=>p.number??p.jerseyNumber??"";
    const canEdit=()=>valid()&&trusted(user)&&!view.busy&&!stale;
    let lastMove,drag,focusGrid=fromReview,primary="result";
    function breakdown(s){
      const values=parts.map(k=>s[k]).filter(present);
      return values.length&&values.every(v=>model.number(String(v),999))?String(values.reduce((a,b)=>a+Number(b),0)):"";
    }
    function automatic(r){
      if(r.hitMode)return r.hitMode==="auto"&&String(r.values.h??"")===breakdown(r.values);
      return !present(r.values.h)&&!parts.some(k=>present(r.values[k]))&&
        !(sideKey==="lions"&&game.events?.some(ev=>ev.scope!=="defense"&&playerIdMatches(playerIdAliasSet(r.id),ev.playerId)));
    }
    function contacts(r){
      const s=r.values,slots=[],n=k=>model.number(String(s[k]),999)?Number(s[k]):0;
      function add(type,count){for(let i=0;i<count;i++)slots.push({type,index:-1})}
      parts.forEach((k,i)=>add(results[i],n(k)));
      const hits=Math.max(slots.length,n("h"));
      add("Hit?",hits-slots.length);
      for(const k of ["go","fo","lo","roe","fc"])add(k.toUpperCase(),n(k));
      // DP can describe another outcome. SAC is outside AB.
      const used=slots.length+n("k");
      const conflict=present(s.ab)&&model.number(String(s.ab),999)&&used>n("ab");
      if(conflict)return {slots:[],count:0,extra:r.points.length,conflict:true,used};
      if(present(s.ab)&&present(s.h))add("Out?",n("ab")-used);
      add("SAC",n("sac"));
      r.points.forEach((p,index)=>{
        const free=t=>slots.find(x=>x.index<0&&x.type===t);
        const slot=free(p.result)||free(results.slice(0,4).includes(p.result)?"Hit?":["OUT","GO","FO","LO"].includes(p.result)?"Out?":"");
        if(slot)slot.index=index;
      });
      const count=slots.filter(x=>x.index>=0).length;
      return {slots,count,extra:r.points.length-count};
    }
    function paintChartProgress(){
      const total=q("[data-chart-sum]");
      if(!total)return;
      let placed=0,expected=0,flagged=0;
      const list=rows();
      for(const b of host.querySelectorAll("[data-chart]")){
        const r=list[+b.dataset.chart],{slots,count,extra,conflict}=contacts(r);
        const n=slots.length;
        placed+=count;expected+=n;
        if(conflict||extra)flagged++;
        const state=conflict||extra?"check":!n?"open":count===n?"complete":count?"partial":"waiting";
        const label=conflict?"Check AB":extra?"Check":n?count+" / "+n:"Open";
        const hint=conflict?"At-bat outcomes exceed AB. Check hits, K, GO, FO, LO, ROE and FC.":
          extra?extra+" unmatched. "+count+" of "+n+" placed":n?count+" of "+n+" placed":"No suggested contacts";
        b.closest("tr").classList.toggle("vConflict",!!conflict);
        b.dataset.coverage=state;
        b.textContent=label;
        b.title=r.name+" · "+hint+" · Alt S";
        b.setAttribute("aria-label",r.name+" spray chart, "+hint);
      }
      total.textContent=list.length?placed+" / "+expected:"—";
      total.title=placed+" matched of "+expected+" suggested contacts"+(flagged?" · "+flagged+" rows need review":"");
    }
    function focusCell(i,key){
      const el=q(`[data-row="${i}"][data-stat="${key}"]`);
      el?.focus();el?.select?.();
    }
    function popup(html,anchor){
      const dialog=document.createElement("dialog");
      dialog.className="vDialog";dialog.innerHTML=html;host.append(dialog);
      dialog.onclose=()=>dialog.remove();
      dialog.onclick=ev=>{
        ev.stopPropagation();
        if(ev.target===dialog||ev.target.closest("[data-close]"))dialog.close();
      };
      dialog.oncancel=ev=>ev.stopPropagation();
      dialog.showModal();
      if(anchor){
        dialog.classList.add("vOrder");
        const b=anchor.getBoundingClientRect();
        dialog.style.cssText=`margin:0;left:${Math.max(4,Math.min(innerWidth-dialog.offsetWidth-5,b.right+165))}px;top:${Math.max(4,Math.min(innerHeight-dialog.offsetHeight-6,b.top))}px`;
      }
      return dialog;
    }
    function build(){
      const pool=options(),selected=[];
      const box=popup(`<section><h3>${section==="bat"?"Build lineup":"Add pitchers"}</h3>Pick in appearance order. Existing rows stay in place.
        <input placeholder="Find by name or number" aria-label="Find player">
        <div class="vPool">${pool.map((p,i)=>`<label><input type="checkbox" value="${i}"><b>${e(jersey(p))}</b> ${e(p.name)} <output></output></label>`).join("")||"No eligible players left"}</div>
        <button data-close>Cancel</button> <button class="gold" disabled>Add selected</button></section>`);
      const add=box.querySelector(".gold");
      box.oninput=({target:t})=>{
        if(t.type==="checkbox"){
          const p=pool[+t.value];
          if(t.checked)selected.push(p);else selected.splice(selected.indexOf(p),1);
          box.querySelectorAll("output").forEach((o,i)=>o.textContent=selected.indexOf(pool[i])+1||"");
          add.disabled=!selected.length;add.textContent="Add selected ("+selected.length+")";
        }else box.querySelectorAll("label").forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(t.value.toLowerCase()));
      };
      add.onclick=()=>{
        if(!canEdit())return;
        const first=rows().length;
        for(const p of selected)rows().push({id:p.id,name:p.name,number:jersey(p),values:{},points:[]});
        box.close();lastMove=null;renderStats();update(true);focusCell(first,section==="bat"?"ab":"ip");
      };
    }
    function move(i,j,reverse=false){
      const list=rows();
      if(!canEdit()||!list[i]||!list[j]||i===j)return;
      lastMove=reverse?null:{list,i:j,j:i};
      list.splice(j,0,list.splice(i,1)[0]);
      renderStats();update(true);q(`[data-order="${j}"]`).focus();
    }
    function order(i,anchor){
      const list=rows();
      const box=popup(`<section><button data-close style="float:right">×</button><h3>${e(list[i].name)}</h3>Move to ${section==="bat"?"batting":"pitching"} spot
        <div class="vSpots">${list.map((r,j)=>`<button data-to="${j}" class="${i===j?"gold":""}">${j+1}</button>`).join("")}</div>
        <button data-to="${i-1}" ${i?"":"disabled"}>↑ Move up</button> <button data-to="${i+1}" ${i===list.length-1?"disabled":""}>↓ Move down</button>
        <p>Stats and markers stay with the player.</p><button data-remove>Remove row</button></section>`,anchor);
      box.querySelectorAll("[data-to]").forEach(b=>b.onclick=()=>{box.close();move(i,+b.dataset.to)});
      box.querySelector("[data-remove]").onclick=()=>{
        if(!canEdit()||!confirm("Remove this appearance and any associated marks?"))return;
        list.splice(i,1);lastMove=null;box.close();renderStats();update(true);
      };
    }
    function stopDrag(){
      if(!drag)return;
      cancelAnimationFrame(drag.frame);drag=null;
      host.querySelectorAll(".vTarget").forEach(t=>t.classList.remove("vTarget"));
    }
    host.onpointerdown=ev=>{
      const grip=ev.target.closest("[data-grip]");
      if(!grip||!canEdit()||!ev.isPrimary||ev.button!==0)return;
      ev.preventDefault();grip.setPointerCapture(ev.pointerId);
      const pane=q(".vSheet"),i=+grip.dataset.grip;
      drag={i,j:i,y:ev.clientY};
      const tick=()=>{
        if(!drag||!pane.isConnected)return;
        const b=pane.getBoundingClientRect(),y=drag.y;
        pane.scrollTop+=y<b.top+85?-9:y>b.bottom-65?9:0;
        let best=Infinity;
        pane.querySelectorAll("tbody tr").forEach((tr,j)=>{
          const rect=tr.getBoundingClientRect(),distance=Math.abs(y-rect.top-rect.height/2);
          if(distance<best){best=distance;drag.j=j}
          tr.classList.remove("vTarget");
        });
        pane.querySelectorAll("tbody tr")[drag.j].classList.add("vTarget");
        drag.frame=requestAnimationFrame(tick);
      };
      grip.onpointermove=e=>{if(drag)drag.y=e.clientY};
      grip.onlostpointercapture=grip.onpointercancel=stopDrag;
      grip.onpointerup=e=>{
        if(!drag)return;
        const j=drag.j;stopDrag();
        if(e.clientX>=0&&e.clientX<innerWidth&&e.clientY>=0&&e.clientY<innerHeight)move(i,j);
      };
      tick();
    };
    function highlightStat({target:t}){
      t.closest(".vSheet").querySelectorAll("th[data-key]").forEach(th=>th.classList.toggle("lit",th.dataset.key===t.dataset.stat));
    }
    host.onkeydown=ev=>{
      if(ev.key==="Escape"&&drag){ev.preventDefault();stopDrag();return}
      if(!canEdit()||!ev.target.closest(".vSheet tbody"))return;
      const t=ev.target,i=+t.closest("tr").dataset.index;
      if(ev.altKey&&["ArrowUp","ArrowDown"].includes(ev.key)){
        ev.preventDefault();move(i,i+(ev.key==="ArrowDown"?1:-1));
      }else if(ev.altKey&&ev.key.toLowerCase()==="s"&&section==="bat"){
        ev.preventDefault();openChart(i);
      }else if(ev.key==="Enter"&&t.dataset.stat){
        ev.preventDefault();ev.stopPropagation();focusCell(i+(ev.shiftKey?-1:1),t.dataset.stat);
      }else if(ev.key==="Tab"&&t.dataset.stat){
        const cells=Array.from(q(".vSheet").querySelectorAll("[data-stat]")),next=cells[cells.indexOf(t)+(ev.shiftKey?-1:1)];
        if(next){ev.preventDefault();next.focus();next.select?.()}
      }
    };


    function openChart(i,navOrigin=false){
      const r=rows()[i];
      if(!r)return;
      const next=rows()[i+1],names={"1B":"Single","2B":"Double","3B":"Triple",HR:"Home run",GO:"Groundout",FO:"Flyout",LO:"Lineout",SAC:"Sacrifice",ROE:"Reached on error",FC:"Fielder’s choice",OUT:"Out","Hit?":"Hit","Out?":"Out"};
      const icons={close:"M6 6l12 12M18 6L6 18",add:"M12 4v16M4 12h16",undo:"M8 4L3 9l5 5M4 9h10a7 7 0 0 1 0 14",remove:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",yes:"M4 12l5 5L20 6",right:"M4 12h16m-6-6 6 6-6 6",edit:"M4 15L16 3l5 5-12 12-6 1zM13 6l5 5"};
      const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
      const tone=code=>results.slice(0,4).includes(code)?"vHit":"vOut";
      const box=popup(`<section>
        <div class="scHead">
          ${present(jersey(r))?`<span class="scNumber">${e(jersey(r))}</span>`:""}
          <div class="scPlayer"><span>Spray chart</span><strong id="scName">${e(r.name)}</strong></div>
          <div class="scStats">${["ab","runs","h","rbi","bb","k"].map(k=>`<span>${k}<b>${present(r.values[k])?e(r.values[k]):"—"}</b></span>`).join("")}</div>
          <button data-close aria-label="Cancel and close">${icon("close")}</button>
        </div>
        <div class="scBody">
          <div>
            <div class="scHeading" aria-live="polite"><div class="scRow"><strong id="scTask"></strong><span id="scSuggested">Suggested</span></div><div id="scHint"></div></div>
            <div class="scBoard"><div id="manualField" role="group" tabindex="0" aria-label="Spray field. Arrow keys aim, Shift moves faster. Enter or Space places a marker." aria-describedby="scHint"></div></div>
          </div>
          <div class="scSide">
            <div class="scHeading"><div class="scRow"><strong>From batting</strong><span id="scCount" aria-live="polite"></span></div><div class="scMeter"><div></div></div></div>
            <div class="vSlots"></div><div id="scNote" role="status"></div>
            <div class="scControls">
              <div class="scInputs">
                <label>Result<select id="outcome">${["",...results].map(v=>opt(v,v==="OUT"?"Out · unclassified":v?names[v]+" · "+v:"Choose result","")).join("")}</select></label>
                <label>Inning<select id="markInning"><option value="">Unknown</option>${data.lions.runs.map((_,j)=>opt(j+1,j+1)).join("")}</select></label>
              </div>
              <div class="scTools">
                <button id="newPoint">${icon("add")}New marker</button>
                <button id="undoPoint">${icon("undo")}Undo</button>
                <button id="deletePoint">${icon("remove")}Remove</button>
              </div>
            </div>
          </div>
        </div>
        <div class="scFoot"><button data-close>Cancel</button><span>${next?"Next up · "+e(next.name):""}</span>
          <button id="vReturn">Save &amp; return</button>
          <button class="gold" id="vNext" ${next?"":"disabled"}>${next?"Save &amp; next batter"+icon("right"):"End of lineup"}</button>
        </div>
      </section>`);
      box.classList.add("vChart");
      box.setAttribute("aria-label","Spray chart for "+r.name);
      const get=s=>box.querySelector(s),field=get("#manualField"),result=get("#outcome"),inning=get("#markInning");
      let points=structuredClone(r.points),previous,index=-1,choice,aim,conflict,slots,returnRow=i;
      // Keep the modal transactional. Only the two save actions change the batting row's marker list.
      box.addEventListener("close",()=>{
        if(!canEdit()||host.querySelector('dialog[open]'))return;
        if(document.activeElement!==document.body&&!host.contains(document.activeElement))return;
        const trigger=navOrigin&&returnRow===i&&q('[data-section="spray"]');
        if(trigger)trigger.focus();else focusCell(returnRow,"ab");
      });
      function cursor(){
        const c=get(".scCursor");
        c.style.left=aim.x+"%";c.style.top=aim.y+"%";
      }
      function draw(){
        const info=contacts({...r,points}),{count,extra}=info,p=points[index];
        slots=info.slots;
        conflict=!!info.conflict;
        const adding=choice===-1,active=p?-1:choice??slots.findIndex(x=>x.index<0),type=slots[active]?.type;
        const suggested=type==="Out?",code=suggested?"OUT":type;
        result.value=p?.result??(results.includes(code)?code:"");
        inning.value=p?.inning??"";
        get("#scTask").textContent=p?"Edit marker "+(index+1):conflict?"Check batting":adding?"New marker":
          suggested?"Place the out":type?"Place "+names[type]:slots.length?"All contacts placed":"No suggested contacts";
        get("#scSuggested").hidden=!suggested;
        get("#scCount").textContent=conflict?"Check AB":slots.length?count+" of "+slots.length+" placed":"No suggestions";
        get(".scMeter div").style.width=(slots.length?100*count/slots.length:0)+"%";
        get("#scHint").textContent=p?"Click the field to move this marker, or change its details.":
          conflict?"Outcomes exceed at-bats. Review AB before plotting.":suggested?"Click the field to confirm the out. Out type is optional.":
          adding||type==="Hit?"?"Choose a result, then click the field.":type?"Click the field to mark the ball’s location.":
          points.length?"Select a marker to edit it, or use New marker.":"Use New marker to add a contact manually.";
        aim={x:p?.x??50,y:p?.y??47};
        field.innerHTML=points.map((s,j)=>`<button data-mark="${j}" class="${tone(s.result)}" aria-pressed="${j===index}" aria-label="Edit marker ${j+1}, ${e(names[s.result]||s.result)}" style="left:${Number(s.x)}%;top:${Number(s.y)}%">${j+1}</button>`).join("")+'<i class="scCursor"></i>';
        cursor();
        const matched=new Set(slots.map(x=>x.index));
        let pending=points.length;
        function card(j,k,n){
          const done=j>=0,current=done?j===index:n===active,key=done?points[j].result:k;
          const status=done?(current?icon("edit")+"Editing":icon("yes")+"Placed"):current?"Place next":"Waiting";
          return `<button ${n==null?'data-extra="'+j+'"':'data-slot="'+n+'"'} aria-current="${current}">
            <b class="${done?tone(key):"scWait"}">${done?j+1:++pending}</b>${e(names[key]||key)}
            ${key==="OUT"||!results.includes(key)?"":"<small>"+e(key)+"</small>"}<span>${status}</span></button>`;
        }
        const list=get(".vSlots");
        list.innerHTML=slots.map((x,n)=>card(x.index,x.type,n)).join("")+points.map((s,j)=>matched.has(j)?"":card(j,s.result)).join("");
        const selected=list.querySelector('[aria-current="true"]');
        if(selected)list.scrollTop=selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2;
        get("#scNote").textContent=extra?extra+" unmatched · Check against batting.":"";
        get("#deletePoint").disabled=!p;
        get("#undoPoint").disabled=!previous;
        get("#newPoint").disabled=conflict;
        result.disabled=inning.disabled=conflict&&!p;
      }
      function choose(j=-1,n){
        index=j;choice=n;draw();
      }
      function edit(fn){
        previous=structuredClone(points);fn();choose();
      }
      const clamp=n=>Math.min(96,Math.max(4,Math.round(n)));
      function place(x,y){
        if(!canEdit()||conflict&&index<0)return;
        if(!result.value)return result.focus();
        const target=index<0?points.length:index;
        edit(()=>points[target]={...points[target],result:result.value,inning:Number(inning.value)||null,x:clamp(x),y:clamp(y)});
      }
      field.onkeydown=ev=>{
        if(ev.target!==field)return;
        const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[ev.key];
        if(move){
          ev.preventDefault();
          const step=ev.shiftKey?5:1;
          aim={x:clamp(aim.x+move[0]*step),y:clamp(aim.y+move[1]*step)};cursor();
        }else if(ev.key==="Enter"||ev.key===" "){
          ev.preventDefault();if(!ev.repeat)place(aim.x,aim.y);
        }
      };
      get("section").onclick=ev=>{
        if(!canEdit())return;
        if(ev.target===field){
          const b=field.getBoundingClientRect();
          return place(100*(ev.clientX-b.left)/b.width,100*(ev.clientY-b.top)/b.height);
        }
        const t=ev.target.closest("button");
        if(!t)return;
        const {slot,mark,extra}=t.dataset;
        if(slot!=null||mark!=null||extra!=null){
          if(slot!=null)choose(slots[+slot].index,+slot);
          else choose(Number(mark??extra));
          field.focus({preventScroll:true});
        }else if(t.id==="newPoint"){
          choose(-1,-1);result.focus();
        }else if(t.id==="deletePoint"&&index>=0){
          edit(()=>points.splice(index,1));field.focus();
        }else if(t.id==="undoPoint"&&previous){
          points=previous;previous=null;choose();field.focus();
        }else if(t.id==="vReturn"||t.id==="vNext"&&next){
          const diff=JSON.stringify(points)!==JSON.stringify(r.points);
          returnRow=i+Number(t.id==="vNext");
          r.points=points;box.close();update(diff);focusCell(returnRow,"ab");
        }
      };
      result.onchange=()=>{
        if(!canEdit())return;
        if(index>=0){
          if(result.value)edit(()=>points[index].result=result.value);
          else result.value=points[index].result;
        }else{
          get("#scSuggested").hidden=true;
          get("#scTask").textContent=result.value?"Place "+names[result.value]:"New marker";
          get("#scHint").textContent=result.value?"Click the field to place this marker.":"Choose a result, then click the field.";
        }
      };
      inning.onchange=()=>{if(index>=0&&canEdit())edit(()=>points[index].inning=Number(inning.value)||null)};
      draw();
    }
    const positions=["","P","C","1B","2B","3B","SS","LF","CF","RF","DH","EH","PH","PR"];
    function positionSelect(r,i){
      const value=r.values.position??"";
      const choices=positions.includes(value)?positions:[...positions,value];
      return `<select data-row="${i}" data-stat="position" aria-label="${e(r.name)} POS" title="${e(value||"Position")}">${choices.map(v=>opt(v,v||"—",value)).join("")}<option data-multiple>Multiple…</option></select>`;
    }
    function multiPosition(row,t){
      t.value=row.values.position??"";
      const selected=t.value?t.value.split("/"):[],options=[...new Set([...positions.slice(1),...selected])];
      const dialog=popup(`<section><h3>Positions · ${e(row.name)}</h3>
        <p>Select in appearance order.</p><div class="vPositions">${options.map((v,i)=>`<label><input type="checkbox" value="${i}" ${selected.includes(v)?"checked":""}> ${e(v)}</label>`).join("")}</div>
        <output></output><button data-close>Cancel</button> <button class="gold">Apply positions</button></section>`);
      const show=()=>dialog.querySelector("output").textContent=selected.join("/")||"—";
      show();
      dialog.oninput=({target:b})=>{
        const value=options[+b.value];
        if(b.checked)selected.push(value);else selected.splice(selected.indexOf(value),1);
        show();
      };
      dialog.querySelector(".gold").onclick=()=>{
        if(!canEdit())return;
        row.values.position=selected.join("/");
        dialog.close();renderStats();update(true);focusCell(+t.dataset.row,"position");
      };
    }

    function sheet(list){
      const bat=section==="bat";
      const groups=bat?{"Batting line":"ab runs h rbi","Hit breakdown":"singles doubles triples hr","Plate outcomes":"bb k hbp sac","Bases & defense":"sb cs errors"}:
        {"Pitching line":"ip h runs earnedRuns bb k","Batters":"hr hbp batters","Pitch count":"pitches strikes balls","Result":"decision sv"};
      const keys=Object.values(groups).join(" ").split(" ");
      const extra=fields[section].filter(f=>!keys.includes(f.key)&&f.key!=="position");
      if(all&&bat)groups.Other=extra.map(f=>f.key).join(" ");
      const cols=Object.values(groups).join(" ").split(" ").map(k=>fields[section].find(f=>f.key===k));
      const cell=(r,i,{key,label})=>{
        const attr=`data-row="${i}" data-stat="${key}" aria-label="${e(r.name)} ${label}"`;
        return `<td>${key==="decision"?`<select ${attr}>${["","W","L","SV"].map(v=>opt(v,v||"—",r.values[key])).join("")}</select>`:
          `<input ${attr} inputmode="${key==="ip"?"decimal":"numeric"}" value="${e(r.values[key]??"")}" placeholder="—">`}</td>`;
      };
      return `<div class="sgTools vStatTools"><h3>${bat?"Batting":"Pitching"} stats</h3>
        <select id="sgSide" aria-label="Team">${model.keys.map(k=>opt(k,nameText(k),sideKey)).join("")}</select>
        <span>${list.length} appearance${list.length===1?"":"s"}</span>
        <button id="allStats">${bat?(all?"Collapse details":"Show all fields"):(all?"Hide credits":"Show credits")}</button>
        ${sideKey==="lions"?`<button class="gold" id="vBuild">＋ ${bat?"Build lineup":"Add pitchers"}</button>`:'<input id="guest" placeholder="Opponent name (optional)"><button id="addRow">Add appearance</button>'}
        ${lastMove?.list===list?'<button id="vUndo">Undo move</button>':""}</div>
        ${missingRoster&&sideKey==="lions"?"Roster unavailable. Recorded entries remain editable.":""}
        <div class="sgScroll vSheet ${bat?"vBat":"vPitch"}">
        <table style="--stat-count:${cols.length}" aria-label="${bat?"Batting":"Pitching"} entry">
        <colgroup><col class="vIdentity">${cols.map(f=>f.key==="decision"?'<col class="vDecision">':"<col>").join("")}${bat?'<col class="vSpray">':""}</colgroup>
        <thead><tr><th>${bat?"Lineup":"Pitchers"}</th>${Object.entries(groups).map(([g,k])=>`<th colspan="${k.split(" ").length}">${g}</th>`).join("")}${bat?'<th class="vSpray" rowspan="2">Spray chart</th>':""}</tr>
        <tr><th><div class="vLabels"><span>Order</span><span>Player</span><span>${bat?"POS":"Starter"}</span></div></th>${cols.map(f=>`<th data-key="${f.key}">${f.label}</th>`).join("")}</tr></thead>
        <tbody>${list.map((r,i)=>`<tr data-index="${i}"><th><div class="vPlayer"><span data-grip="${i}">⠿</span><button data-order="${i}" aria-label="Move ${e(r.name)}">${i+1}</button>
          <b>${e(jersey(r))}</b><span title="${e(r.name)}">${e(r.name)}</span>
          ${bat?positionSelect(r,i):
          `<button data-starter="${i}" aria-pressed="${stats[sideKey].pitchCredit?.starter===r.id}">Starter</button>`}</div>
          ${!bat&&all?`<small data-credit="${i}"></small>`:""}</th>
          ${cols.map(f=>cell(r,i,f)).join("")}${bat?`<td><button data-chart="${i}"></button></td>`:""}</tr>`).join("")}</tbody>
        <tfoot><tr><th>Team totals</th>${cols.map(f=>`<td data-sum="${f.key}"></td>`).join("")}${bat?"<td data-chart-sum></td>":""}</tr></tfoot></table></div>
        <div class="vKeys">
          <span><kbd>Tab</kbd> Next stat</span><span><kbd>Enter</kbd> Next ${bat?"batter":"pitcher"}</span>
          ${bat?"<span><kbd>Alt S</kbd> Spray chart</span>":""}<span><kbd>Alt ↑ ↓</kbd> Move ${bat?"batter":"pitcher"}</span>
          <span><b>—</b> Unknown or live fallback</span><span><b>0</b> Confirmed zero</span>
        </div>
        ${bat?"<p>Select an order number to move a player.</p>":""}
        ${sideKey==="opponent"?"<p>Opponent entries replace that live section.</p>":""}`;
    }

    function renderStats(){
      host.classList.toggle("vFocus",focusGrid);
      const header=`<div class="vBanner" style="${matchupTints(brand.lions,brand.opponent)}">${[away,home].map(k=>`<div>${MatchupImages.logoMarkup(brand[k],k==="lions"?"left":"right")}<span>${side(k)} · ${name(k)}</span><b data-score="${k}"></b></div>`).join("")}</div><div class="vTabs">
        <button data-section="result">Game result</button><button data-section="line">Line score</button>
        ${["bat","pitch","spray","review"].map((v,i)=>`<button data-section="${v}" aria-pressed="${focusGrid&&section===v}">${["Batting","Pitching","Spray chart","Review game"][i]}</button>`).join("")}</div>`;
      let body=section==="review"?"":sheet(rows());

      if(section==="pitch")body+=`<div class="pcBox vCredits">
        <div><strong>Pitching credits</strong><div id="pcStarter"></div><div id="pcContext"></div></div>
        <div>
          <label for="verifiedOuts">Verified defensive outs</label>
          <div class="vProof">
            <input id="verifiedOuts" inputmode="numeric" maxlength="3" placeholder="—" value="${e(stats[sideKey].pitchCredit?.outs??"")}" aria-describedby="pcMatch">
            <span id="pcMatch"></span>
          </div>
        </div>
        <div>
          <div id="creditStatus" tabindex="-1" role="status"></div>
          <button id="confirmPitch" class="gold" hidden>Confirm credit</button>
          <button id="holdPitch" hidden>Withhold</button>
        </div>
      </div>
      <p class="vIPHint">IP uses baseball notation · 4.2 = 14 outs. Select Starter again to clear. Include appearances with zero outs.</p>`;
      if(section==="review")body+='<div id="pitchSummary"></div>';
      q("#sgHead").innerHTML=header;
      for(const tab of q("#sgHead").querySelectorAll("[data-section]"))
        tab.setAttribute("aria-pressed",String(tab.dataset.section===(focusGrid?section:primary)));
      q("#sgStats").innerHTML=body+'<div id="sgReview"></div>';
      q(".vSheet")?.addEventListener("focusin",highlightStat);
      q("#verifiedOuts")?.addEventListener("focus",ev=>ev.target.select());
    }
    function nameText(k){return k==="lions"?"Oakmont":game.opponent+" (optional)"}
    const creditDetails=team=>{
      const proof=team.pitchCredit||{};
      const starter=team.pitch.find(r=>r.id===proof.starter)?.name||"—";
      return "Starter "+starter+", outs "+(proof.outs??"—")+", "+(proof.confirmed?"confirmed":proof.withheld?"withheld":proof.recheckSHO?"review shutout":"unconfirmed");
    };
    const describe=o=>Object.entries(o||{}).filter(([,v])=>v!==""&&v!=null).map(([k,v])=>k+" "+(typeof v==="object"?JSON.stringify(v):v)).join(", ")||"—";
    const marks=ps=>ps.map(p=>p.result+" @ "+p.x+"%, "+p.y+"%"+(p.inning?" (inning "+p.inning+")":"")).join("; ")||"—";
    const lineValues=r=>[r.score,r.hits,r.errors,...r.runs];
    function summarize(){
      const teams=model.keys.map(credit);
      const {bad,review,notes,pitchProblems,pitchFlags}=issues();
      showCredit(teams,pitchProblems);
      host.querySelectorAll("[data-sum]").forEach(td=>{
        const k=td.dataset.sum,values=rows().map(r=>r.values[k]).filter(present);
        const n=values.reduce((s,v)=>s+(k==="ip"?outs(v):Number(v)),0);
        const incomplete=section==="pitch"&&values.length<rows().length;
        const unknown=incomplete||!values.length||!Number.isFinite(n)||k==="position";
        td.textContent=k==="decision"?"":unknown?"—":k==="ip"?Math.floor(n/3)+"."+n%3:n;
        td.dataset.partial=String(values.length<rows().length||k==="h"&&section==="bat"&&rows().some(r=>automatic(r)&&parts.some(key=>!present(r.values[key]))));
      });
      const summary=model.keys.map(k=>nameText(k)+" · "+stats[k].bat.length+" batters · "+stats[k].pitch.length+" pitchers").join(" / ");
      const changes=[];
      if(saved?.final){
        const old=saved.final;
        if((old.line.confirmedInnings??"").toString()!==data.innings)changes.push("Game length "+(old.line.confirmedInnings??"—")+" → "+(data.innings||"—"));
        for(const k of model.keys){
          const before=lineValues(model.decode({version:2,line:old.line},id,home)[k]),after=lineValues(data[k]);
          for(let i=0;i<Math.max(before.length,after.length);i++)
            if(before[i]!==after[i])changes.push(nameText(k)+" "+(["Runs","Hits","Errors"][i]||"Inning "+(i-2))+" "+(before[i]||"—")+" → "+(after[i]||"—"));
          for(const kind of kinds){
            const prior=old.stats[k][kind];
            if(kind==="pitch"&&JSON.stringify(stats[k].pitchCredit)!==JSON.stringify(old.stats[k].pitchCredit))changes.push(nameText(k)+" · pitching credits "+creditDetails(old.stats[k])+" → "+creditDetails(stats[k]));
            for(const [i,r] of stats[k][kind].entries()){
              const prev=prior.find(x=>x.id===r.id);
              if(!prev||prior[i]?.id!==r.id)changes.push(nameText(k)+" "+r.name+" "+kind+" order "+(prev?prior.indexOf(prev)+1:"New")+" → "+(i+1));
              if(kind==="bat"&&prev&&automatic(prev)!==automatic(r))changes.push(r.name+" H "+(automatic(r)?"Manual → Automatic":"Automatic → Manual"));
              for(const f of fields[kind])if((prev?.values[f.key]??"")!==(r.values[f.key]??""))changes.push(r.name+" "+f.label+" "+(prev?.values[f.key]||"—")+" → "+(r.values[f.key]||"—"));

              if(kind==="bat"&&JSON.stringify(prev?.points||[])!==JSON.stringify(r.points))changes.push(r.name+" spray "+marks(prev?.points||[])+" → "+marks(r.points));
            }
            for(const r of prior)if(!stats[k][kind].some(x=>x.id===r.id))changes.push(nameText(k)+" "+r.name+" "+kind+" removed "+describe(r.values)+" "+marks(r.points));
          }
        }
      }
      q("#sgReview").textContent=[summary,...bad,...review,...notes,changes.length?"Changes · "+changes.join(", "):"",section==="review"?data.lions.score+"–"+data.opponent.score+" · "+q("#sgOutcome").textContent+" · "+q("#sgTotals").textContent:""].filter(Boolean).join("\n");
      return {bad,review,changes,pitchFlags};
    }
    function statsAction(ev){
      const t=ev.target.closest("button")||ev.target,d=t.dataset;
      const list=rows();
      let edited=false;
      if(d.editPitch){focusGrid=true;sideKey=d.editPitch;section="pitch";renderStats();update();q("#sgSide").focus();return}
      if(d.starter!==undefined||t.id==="confirmPitch"||t.id==="holdPitch")return chooseCredit(t,d);
      if(d.section){
        if(d.section==="spray"){
          if(!stats[sideKey].bat.length)return window.alert("Add a batter first.");
          focusGrid=true;section="bat";renderStats();update();openChart(0,true);return;
        }
        focusGrid=!["line","result"].includes(d.section);
        if(focusGrid)section=d.section;else primary=d.section;
        renderStats();update();
        q('[data-section="'+d.section+'"]').focus({preventScroll:true});
        q(".sgTop").scrollIntoView({block:"start"});
        return;
      }
      if(t.id==="vBuild")return build();
      if(t.id==="vUndo")return move(lastMove.i,lastMove.j,true);
      if(d.order!=null)return order(+d.order,t);
      if(d.chart!=null)return openChart(+d.chart);
      if(t.id==="allStats")all=!all;
      else if(t.id==="addRow"&&sideKey==="opponent"){
        list.push({id:crypto.randomUUID(),name:q("#guest").value.trim()||"Opponent "+(list.length+1),values:{},points:[]});edited=true;
      }else return;
      renderStats();update(edited);
    }

    function line(){
      const cols=data.lions.runs.map((_,i)=>"<th>"+(i+1)+"</th>").join("");
      q(".sgScroll").innerHTML=`<table><thead><tr><th>Team</th>${cols}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>
        ${[away,home].map(k=>`<tr><th scope="row">${name(k)}<small>${side(k)}</small></th>${data[k].runs.map((v,i)=>"<td>"+input(k,i,v)+"</td>").join("")}<td id="sg-${k}"></td><td>${input(k,"hits",data[k].hits)}</td><td>${input(k,"errors",data[k].errors)}</td></tr>`).join("")}</tbody></table>`;
    }
    function update(edit=false){
      if(edit){changed=true;dirty(true);notice.textContent="Unsaved changes"}
      const a=model.analyze(data,home);
      const last=data[home].runs.at(-1),skipped=last==="X";
      const why=xReason();
      q("#sgX").disabled=stale||!!why&&!skipped;
      q("#sgX").textContent=skipped?"Undo X":"Home did not bat · X";
      q("#sgWhy").textContent=skipped?"Last home half marked unplayed.":why;
      q("#sgLength").textContent=data.innings?data.innings+" innings · "+(a.full?"All halves recorded":"Partial line"):
        "Length stays unconfirmed until all halves are recorded.";
      if(skipped&&why)q("#sgWhy").textContent=why;
      q(".sgState").textContent=stale?"Review required":changed?"Unsaved draft":saved?"Saved device draft":"Not entered";
      q("#sgOutcome").textContent=a.outcome||"Enter both scores";
      q("#sgOutcome").dataset.result=a.outcome;
      q("#sgRS").textContent=a.result?"Entered":model.keys.some(k=>data[k].score!=="")?"Partial":"Not entered";
      q("#sgLS").textContent=a.mismatch?"Needs attention":a.full?"Entered":model.keys.some(k=>data[k].runs.some(v=>v!=="")||data[k].hits||data[k].errors)?"Partial":"Not entered";
      q("#sgReload").hidden=!saved&&!stale;
      q('[data-delta="-1"]').disabled=stale||data.lions.runs.length<=1;
      q('[data-delta="1"]').disabled=stale||data.lions.runs.length>=99;
      for(const k of model.keys)q("#sg-"+k).textContent=a.totals[k]??"—";
      q("#sgTotals").textContent=a.invalid.length?"Check highlighted entries. Use whole numbers or leave blank.":
        a.mismatch?"Mismatch · Proposed "+data.lions.score+"–"+data.opponent.score+" vs line "+a.totals.lions+"–"+a.totals.opponent+". Review both sections. Scores unchanged.":
        !a.full?model.canConfirm(data,home)?"All halves entered.":"R shows known subtotals only.":a.result?"Run totals match the proposal.":"Enter a result to compare totals.";
      host.querySelectorAll("[data-cell]").forEach(el=>el.setAttribute("aria-invalid",String(a.invalid.includes(el.dataset.cell))));
      q("#sgSave").disabled=stale||!changed||!!a.invalid.length||view.busy;
      const report=summarize();
      for(const k of model.keys)q(`[data-score="${k}"]`).textContent=data[k].score||"—";
      paintChartProgress();
      host.querySelectorAll("[data-credit]").forEach(b=>{
        const v=rows()[+b.dataset.credit].values;
        b.innerHTML=["gs","cg","sho"].map(k=>k.toUpperCase()+" <b>"+e(v[k]??"—")+"</b>").join("　");
      });
      host.querySelectorAll("input[data-stat]").forEach(t=>{
        t.classList.toggle("zero",t.value==="0");
        const invalid=!!t.value&&!(t.dataset.stat==="ip"?Number.isFinite(outs(t.value)):model.number(t.value,999));
        const flagged=report.pitchFlags.get(rows()[+t.dataset.row])?.has(t.dataset.stat);
        t.setAttribute("aria-invalid",String(!!flagged||invalid));
      });

      const f=saved?.final?.line.rows;
      const local=selected(id);
      q("#sgLocal").textContent=changed?"Unsaved edits · No confirmation for these changes":(f?"Final "+f.lions.score+"–"+f.opponent.score+(saved.pending?" · Draft changes":"")+" · ":"")+manualSaveStatus(local);
      const conflict=manualConflict(local);
      q("#sgRetry").hidden=conflict||!queuedCompletedGameIds().includes(id);
      q("#sgCompare").hidden=!conflict;
      q("#sgArchive").hidden=!archives.length;
      const entering=focusGrid&&section!=="review";
      q("#vReview").hidden=!entering;
      q("#sgReturn").hidden=entering;
      q("#sgCommit").classList.toggle("gold",!entering);
      if(stale||notice.textContent.startsWith("Save not confirmed")){
        q("#sgLocal").textContent=stale?"Conflict · Save not confirmed. Reload before continuing.":"Keep this view open. Retry Save Draft.";
        q(".sgState").textContent=stale?"Conflict":"Save not confirmed";
      }else if(saved?.pending&&!changed)q("#sgLocal").textContent="Device draft · Not submitted";
      if(stale)notice.textContent="Game or draft changed. Your edits have not been confirmed.";
      q("#sgRetry").disabled=changed||stale;
      q("#sgDiscard").hidden=!saved||!!f;
      q("#sgSave").disabled||=!!report.bad.length;
      q("#sgCommit").textContent=f?"Save Game Record":"Save Final Score & Continue";
      q("#sgReturn").textContent=f?"Save Record & Return":"Save Final Score & Return";
      q("#sgCommit").disabled=q("#sgReturn").disabled=stale||view.busy||!a.result||!!a.invalid.length||a.mismatch||!!report.bad.length||!!report.review.length;
      if(conflict){
        for(const key of ["sgCommit","sgReturn","sgSave"])q("#"+key).disabled=true;
        host.querySelectorAll(".sgBody input,.sgBody select,.sgBody textarea,.sgBody button:not([data-section])").forEach(el=>el.disabled=true);
        q("#sgHead").querySelectorAll("input,select,[data-delta]").forEach(el=>el.disabled=true);
      }
      if(f&&!stale&&!notice.textContent.startsWith("Save not confirmed"))q(".sgState").textContent=changed?"Unsaved changes":saved.pending?"Draft over device final":manualSaveStatus(local);
      if(a.result&&!a.full&&!model.canConfirm(data,home)&&!a.invalid.length)
        q("#sgTotals").textContent="Partial line · Lions "+(a.totals.lions??"—")+" of "+data.lions.score+" · Opponent "+(a.totals.opponent??"—")+" of "+data.opponent.score+". Subtotals never replace the result.";
      if(stale){
        alertBox.textContent="Game or draft changed. Your proposal has not been applied. Review Game Center or reload the device draft.";
        host.querySelectorAll("input,select,[data-delta],#sgX").forEach(el=>el.disabled=true);
      }
    }
    function size(n){
      if(model.keys.some(k=>stats[k].bat.some(r=>r.points.some(p=>p.inning>n)))||!model.resize(data,n)){
        q("#sgLength").textContent="Review and clear the last inning before removing it. Entered values are protected.";
        return false;
      }
      line();return true;
    }
    async function compareVersions(historyOnly){
      if(!trusted(user)||view.busy||!valid())return;
      const local=selected(id),commit=local?.manualRecord?.commitId;
      const safe=()=>valid()&&trusted(user)&&selected(id)?.manualRecord?.commitId===commit;
      const held=()=>safe()&&manualConflict(selected(id))&&!activeCompletedGameSyncs.has(id)&&
        state.completedGameSyncQueue.some(j=>j.gameId===id&&j.owner===user.email);
      const read=async()=>{
        if(!navigator.onLine||await verify()!==user||!held())throw Error("comparison");
        const {data:r,error}=await readManualGameForComparison(id);
        if(error||!held()||r?.id!==id||!r.updated_at||!r.is_final||r.status!=="completed"||
           r.game_data?.id!==id||!r.game_data.manualRecord?.commitId||!model.eligible(r.game_data)||
           r.game_data.date!==local.date||r.game_data.opponent!==local.opponent||lionsSide(r.game_data)!==lionsSide(local))throw Error("comparison");
        return r;
      };
      const render=(target,m)=>{
        const add=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;target.append(el)};
        for(const side of model.keys){
          const line=model.decode({version:2,line:m.line},id,home)[side];
          add("h4",(side==="lions"?"Lions":"Opponent")+" · "+line.score+" runs");
          add("p",line.runs.map(n=>n===""?"—":n).join(" / ")+" · H "+(line.hits||"—")+" · E "+(line.errors||"—"));
          for(const group of ["bat","pitch"])for(const row of m.stats[side][group]){
            add("strong",(row.name||"Unassigned")+" · "+(group==="bat"?"Batting":"Pitching"));
            add("p",Object.entries(row.values).map(([k,v])=>k.toUpperCase()+" "+(v===""||v==null?"—":v)).join(" · ")+(group==="bat"?" · Spray markers "+row.points.length:""));
          }
        }
      };
      view.busy=true;
      let box;
      try{
        const latest=historyOnly?null:await read();
        if(!safe())return;
        box=document.createElement("dialog");box.className="vDialog";box.id="sgVersions";
        box.setAttribute("aria-labelledby","sgVersionsTitle");
        box.innerHTML='<section><h2 id="sgVersionsTitle"></h2><p></p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px;overflow-wrap:anywhere"></div><form method="dialog"><button value="cancel" autofocus>Close</button></form></section>';
        const col=(title,m)=>{const el=document.createElement("article");el.innerHTML="<h3></h3>";el.firstChild.textContent=title;render(el,m);box.querySelector("div").append(el)};
        box.querySelector("h2").textContent=historyOnly?"Retained edits":"Shared game changed";
        box.querySelector("p").textContent=historyOnly?"Device copies only. Re-enter any changes you still need.":"Keep your edits for reference and start from the latest shared game. Nothing will be uploaded. Re-enter only the corrections still needed.";
        if(historyOnly)for(const item of archives)col("Device · "+new Date(item.updatedAt).toLocaleString(),item);
        else{
          col("On this device",local.manualRecord);col("Shared game",latest.game_data.manualRecord);
          box.querySelector("form").insertAdjacentHTML("beforeend",' <button class="gold" value="latest">Keep edits &amp; load shared game</button>');
        }
        host.append(box);
        const use=await new Promise(resolve=>{box.onclose=()=>resolve(box.returnValue==="latest");box.showModal()});
        if(!use||historyOnly||!held())return;
        const check=await read();
        if(check.updated_at!==latest.updated_at||await digest(check.game_data)!==await digest(latest.game_data)||
          await digest(selected(id))!==base||!held()||completedRowVersions.get(id)!==openedVersion)throw Error("comparison");
        const current=normalizeGame(structuredClone(check.game_data)),final=current.manualRecord;
        model.decode({version:2,line:final.line},id,home);
        const nextBase=await digest(current);
        if(!held()||saved?.final?.commitId!==commit||!deviceRevision)throw Error("comparison");
        const key=keyFor(user,id),copy=await store(key,held,deviceRevision,{base:nextBase,final,line:final.line,stats:final.stats,pending:false,archives:[local.manualRecord,...archives]});
        if(!held()||copy.archives[0].commitId!==commit)throw Error("comparison");
        state.games[state.games.findIndex(g=>g.id===id)]=current;
        markGameSyncSucceeded(current);dequeueCompletedGameSync(id);pendingSharedGameIds.delete(id);
        completedRowVersions.set(id,check.updated_at);
        saveStateWithOptions({markLiveGamesDirty:false});await storage.flush?.();
        if(valid()&&trusted(user)){dirty(false);await open(host,id,number,fromReview)}
      }catch{
        if(valid()&&trusted(user))notice.textContent="Could not confirm the latest shared game. Check the device copy and compare again. No upload made.";
      }finally{box?.remove();view.busy=false;if(valid()&&trusted(user))update()}
    }



    async function saveNotice(){
      const game=selected(id),commitId=game?.manualRecord?.commitId;
      if(manualConflict(game))return "Shared game changed. Your correction was not applied. Compare versions before editing.";
      if(!game?.sync?.lastError||!queuedCompletedGameIds().includes(id))return manualSaveStatus(game);
      try{
        const row=await store(keyFor(user,id),()=>valid()&&trusted(user));
        if(commitId&&row?.final?.commitId===commitId&&row.revision===deviceRevision&&selected(id)?.manualRecord?.commitId===commitId)
          return queuedCompletedGameIds().includes(id)?"Saved on this device. We couldn't sync this game. Your changes are safe. Retry when ready.":manualSaveStatus(selected(id));
      }catch{}
      return "Sync failed. Keep this screen open and check the device draft before retrying.";
    }
    async function write(remove,commit=false,leave=false){
      if(remove&&saved?.final)return;
      const report=summarize(),a=model.analyze(data,home);
      if(!remove&&report.bad.length)return;
      if(commit&&(a.invalid.length||a.mismatch))return;
      if(commit){
        if(!a.result||report.review.length)return;
        const old=saved?.final?.line.rows||(gameIsFinal(game)?{lions:{score:game.score.lions},opponent:{score:game.score.opponent}}:null);
        if(old){
          const changes=report.changes.slice();
          if(+data.lions.score!==+old.lions.score||+data.opponent.score!==+old.opponent.score)
            changes.unshift("Final "+old.lions.score+"–"+old.opponent.score+" → "+data.lions.score+"–"+data.opponent.score);
          if(changes.length){
            const box=document.createElement("dialog");
            box.className="vDialog";box.id="sgCorrection";box.setAttribute("aria-labelledby","sgCorrectionTitle");
            box.innerHTML='<section><h2 id="sgCorrectionTitle">Review corrections</h2><ul></ul><form method="dialog"><button value="cancel" autofocus>Cancel</button> <button class="gold" value="save">Save Corrections</button></form></section>';
            for(const text of changes){const li=document.createElement("li");li.textContent=text;box.querySelector("ul").append(li)}
            host.append(box);
            const accepted=await new Promise(resolve=>{
              box.onclose=()=>resolve(box.returnValue==="save");
              box.showModal();
            });
            box.remove();
            if(!accepted||!valid()||!trusted(user))return;
          }
        }
      }
      if(view.busy||!trusted(user)||!valid())return;
      if(remove&&!confirm("Discard this device draft and unsaved edits?"))return;
      if(!remove&&(stale||model.analyze(data,home).invalid.length))return;
      view.busy=true;host.inert=true;
      const expected=deviceRevision;
      try{
        if(await verify()!==user||!valid())return;
        const current=selected(id);
        if(!remove&&(manualConflict(current)||!model.eligible(current)||await digest(current)!==base||openedVersion!==completedRowVersions.get(id))){stale=true;return}
        const key=keyFor(user,id),can=()=>trusted(user)&&valid();
        const line=remove?null:model.encode(data,id,home);
        const final=commit?{version:1,commitId:crypto.randomUUID(),updatedAt:new Date().toISOString(),
          line,coverage:{bat:q("#sgAllBat").checked,pitch:q("#sgAllPitch").checked},stats:structuredClone(stats),lineStatus:a.full?"confirmed":"partial"}:saved?.final;
        const result=await store(key,can,expected,remove?null:{base,line,stats,final,archives,pending:!commit,follow:commit?undefined:data.follow});
        const read=await store(key,can);
        if(!can())return;
        if(read?.revision!==result?.revision)throw Error("conflict");
        deviceRevision=read?.revision??null;
        saved=read;changed=false;dirty(false);
        if(commit){
          if(await digest(selected(id))!==base||openedVersion!==completedRowVersions.get(id)||!can()){stale=true;return}
          const next=applyManualRecord(selected(id),final);
          state.games[state.games.findIndex(g=>g.id===id)]=next;
          markSharedGamesDirty(id);markGameSyncPending(next);
          queueCompletedGameSync(id);
          saveStateWithOptions({markLiveGamesDirty:false});
          base=await digest(selected(id));
          await storage.flush?.();
          if(can()&&navigator.onLine)await processCompletedGameSyncQueue("manual-record",id);
          if(!can())return;
          if(selected(id)?.manualRecord?.commitId!==final.commitId){stale=true;return}
          openedVersion=completedRowVersions.get(id);
          base=await digest(selected(id));
        }
        if(remove||(leave&&!queuedCompletedGameIds().includes(id))){view.busy=false;back();return}
        if(commit){
          if(!queuedCompletedGameIds().includes(id))section="bat";
          renderStats();
          q(queuedCompletedGameIds().includes(id)?"#sgNotice":"#sgStats").scrollIntoView({block:"start"});
        }
        notice.textContent=commit?await saveNotice():"Saved on this device · "+new Date(saved.updated).toLocaleTimeString();
      }catch(err){
        if(err.message==="conflict")stale=true;
        notice.textContent="Save not confirmed. Keep this view open and check access or device storage.";
      }finally{view.busy=false;host.inert=false;if(valid())update()}
    }
    line();renderStats();update();
    if(!stale)notice.textContent=queuedCompletedGameIds().includes(id)?manualSaveStatus(selected(id)):saved?"Restored record · "+new Date(saved.updated).toLocaleString():"No draft saved";
    host.oninput=({target:t})=>{
      if(t.id==="sgAllBat"||t.id==="sgAllPitch")return;
      if(!trusted(user)||stale)return;
      if(t.id==="verifiedOuts"){
        (stats[sideKey].pitchCredit??={}).outs=t.value;update(true);return;
      }
      if(t.dataset.stat){
                const row=rows()[+t.dataset.row],key=t.dataset.stat;
        if(key==="position"){
          if(t.selectedOptions[0]?.hasAttribute("data-multiple"))return multiPosition(row,t);
          t.title=t.value||"Position";
        }
        const derive=section==="bat"&&parts.includes(key)&&automatic(row);
        row.values[key]=t.value;
        if(derive||(section==="bat"&&key==="h"&&!t.value)){
          row.hitMode="auto";
          row.values.h=breakdown(row.values);
          q('[data-stat="h"][data-row="'+t.dataset.row+'"]').value=row.values.h;
          if(key==="h"&&t.value)t.select();
        }else if(section==="bat"&&key==="h")row.hitMode="manual";

        update(true);return;
      }
      if(t.id==="sgSide"){
        sideKey=t.value;
        renderStats();update();return;
      }
      if(!t.dataset.cell)return;
      const [k,f]=t.dataset.cell.split(".");
      if(/^\d+$/.test(f))data[k].runs[f]=t.value;
      else data[k][f]=t.value;
      if(f==="score")data.follow[k]=!established()&&t.value==="";
      if(/^\d+$/.test(f)||f==="score")reconcileLine();

      update(true);
    };
    host.onclick=async ev=>{
      if(ev.target.closest("#sgStats,#sgHead")&&!stale&&trusted(user)&&!view.busy)return statsAction(ev);
      const b=ev.target.closest("button");
      if(!b||b.dataset.do||!trusted(user)||view.busy)return;
      const {delta}=b.dataset;
      if(b.id==="sgCompare"||b.id==="sgArchive")return compareVersions(b.id==="sgArchive");
      if(b.id==="sgRetry"){
        if(manualConflict(selected(id)))return;
        view.busy=true;host.inert=true;
        try{
          const queued=selected(id)?.manualRecord?.commitId;
          await syncCompletedGame(id);
          if(queued&&queued===selected(id)?.manualRecord?.commitId&&!queuedCompletedGameIds().includes(id)&&await digest(selected(id))===base)
            openedVersion=completedRowVersions.get(id);
          notice.textContent=await saveNotice()
        }
        finally{host.inert=false;view.busy=false;if(valid())update()}
        return;
      }
      if(b.id==="vReview"){q('[data-section="review"]').click();return}
      if(b.id==="sgDiscard")return write(true);
      if(b.id==="sgReload"){
        if(!changed||confirm("Discard unsaved edits and reload the device draft?")){dirty(false);open(host,id,number)}
        return;
      }
      if(stale)return;
      if(b.id==="sgCommit"||b.id==="sgReturn")return write(false,true,b.id==="sgReturn");
      if(b.id==="sgSave")return write(false);
      if(delta){
        const n=data.lions.runs.length+Number(delta);
        if(data[home].runs.at(-1)==="X"){q("#sgLength").textContent="Undo X before changing innings.";return}
        if(!size(n))return;

        q(".sgScroll").scrollLeft=q(".sgScroll").scrollWidth;
      }else if(b.id==="sgX"){
        const cells=data[home].runs;
        if(cells.at(-1)!==""&&cells.at(-1)!=="X"){notice.textContent="Clear the last home run cell before marking X.";return}
        cells[cells.length-1]=cells.at(-1)==="X"?"":"X";line();q('[data-cell="'+home+"."+(cells.length-1)+'"]').scrollIntoView({block:"nearest",inline:"nearest"});
      }else return;
      if(delta)data.innings="";
      reconcileLine();
      update(true);
    };
    q(fromReview?"[data-section=bat]":"#sgResult").focus({preventScroll:true});
  }
  return {open,close,check,badge,eligible:model.eligible,busy:()=>!!active?.busy};
};


// Optional scoring evidence. A scheduled inning count is never proof of outs.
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

