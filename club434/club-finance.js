// Finance V2. Separate exact-cent Clubhouse journal and isolated legacy comparison lab.
function financeViewModel(plan){
  const active=plan.transactions.filter(t=>!t.voided&&!t.target);
  const summary=calculateFinancialPlanSummary({...plan,transactions:active});
  if(plan.exact){
    const allocated=window.FinanceJournal.allocate(plan);
    summary.playerRows=summary.playerRows.map((p,i)=>{
      const {base,adjustment,duesOverride}=allocated[i],owed=Number((base+adjustment).toFixed(2));
      const balance=Math.max(0,Number((owed-p.paid).toFixed(2)));
      return {...p,base,adjustment,duesOverride,owed,balance,status:owed<=0?"No charge":!balance?"Paid":p.paid?"Partial":"Due"};
    });
    for(const [key,field] of [["expectedTotal","owed"],["outstandingTotal","balance"],["paidTotal","paid"],["sharedTotal","base"]])
      summary[key]=summary.playerRows.reduce((n,p)=>n+Math.round(p[field]*100),0)/100;
  }
  const history=[...plan.transactions,...plan.expensePayments.filter(x=>x.amount>0).map(x=>({...x,type:"team-expense",legacy:true}))]
    .sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
  const extras=active.filter(x=>x.type==="player-contribution");
  const sum=rows=>plan.exact?rows.reduce((n,x)=>n+window.FinanceJournal.cents(x.amount),0)/100:rows.reduce((total,x)=>total+financeNumber(x.amount),0);
  const cash=sum(extras.filter(x=>x.kind==="cash")),support=sum(extras.filter(x=>x.kind==="purchase"));
  const unknown=sum(extras.filter(x=>!["cash","purchase"].includes(x.kind)));
  if(plan.exact)summary.expensesPaidTotal=sum([...active.filter(t=>t.type==="team-expense"),...plan.expensePayments]);
  const movement=summary.paidTotal+cash-summary.expensesPaidTotal;
  const net=plan.exact?Number(movement.toFixed(2)):movement;
  const status=r=>r.included&&r.kind==="Exempt"?"Exempt":!r.included?"Excluded":r.status==="Due"?"Unpaid":r.status==="Paid"?"Paid in full":r.status==="No charge"?"No charge":r.status;
  const players=summary.playerRows.map(r=>({...r,display:status(r),review:r.paid-r.owed>.005||(!r.included&&(r.paid>0||r.owed>0))}));
  return {...summary,players,history,net,cash,support,unknown};
}
function financeSafeCell(value){
  const text=String(value??"");
  return financeCsvCell(typeof value==="string"&&/^[\s\uFEFF]*[=+@-]/.test(text)?"'"+text:text);
}
window.createClubFinance=function({root,setDirty,discard,leave,legacy}){
  const demo=false,seasonalReaders={managed:()=>false};
  const journal=window.FinanceJournal,live=!demo&&journal?.enabled;
  let api,roster=[],busy=false,replaceId=null,legacyPlans=[];
  const writable=()=>demo||live&&!plan?.frozen;
  const tabs=["Overview","Season Planner","Player Dues","Transactions"],statuses=["Paid in full","Partial","Unpaid","Excluded"];
  const types={"player-payment":"Payment","team-expense":"Expense","player-contribution":"Contribution"};
  const e=x=>escapeHtml(String(x??"")),cash=x=>Number(x).toLocaleString("en-US",{style:"currency",currency:"USD"});
  const id=()=>crypto.randomUUID(),copy=structuredClone;
  const host=()=>root.querySelector("#fin"),q=s=>host()?.querySelector(s);
  const button=(action,label,value="",cls="")=>`<button type="button" class="${cls}" data-fin="${action}" data-value="${e(value)}">${label}</button>`;
  const opt=(k,label,v)=>`<option value="${e(k)}" ${k===v?"selected":""}>${e(label)}</option>`;
  const options=(list,v)=>list.map(k=>opt(k,k,v)).join("");
  const line=(k,v)=>`<div class="fLine"><span>${e(k)}</span><b>${e(v)}</b></div>`;
  const field=(k,label,value="",type="text")=>`<label>${label}<input name="${k}" type="${type}" value="${e(value)}"></label>`;
  const money=(k,label,value="")=>`<label>${label}<input name="${k}" inputmode="decimal" value="${e(value)}"></label>`;
  const select=(k,label,html)=>`<label>${label}<select name="${k}">${html}</select></label>`;
  const metrics=items=>`<div class="fMetrics">${items.map(([label,val,key])=>button(key?"status":"tab",`<span>${label}</span><b>${val}</b>`,key||({"Season budget":1,"Dues collected":2,"Outstanding dues":2}[label]??3))).join("")}</div>`;
  const allowed=()=>isAdminMode()&&(demo||!!(navigator.onLine&&email&&email===supabaseAdminEmail));
  let plans=[],year,tab=0,plan,s,draft,version=0,email="",focus,overlay=null,notice="",dirty=false,edit=false;
  let filter={},samples,baseline,unsubscribe;
  const blocked="This view is read only. Verify Clubhouse administrator access and reconnect.";
  const set=(value)=>{dirty=value;setDirty(value||edit)};
  function close(){
    picked.clear();query="";savedDraft=null;api?.close();api=null;roster=[];legacyPlans=[];replaceId=null;busy=false;root.inert=false;filter={};notice="";version++;unsubscribe?.();unsubscribe=null;plans=[];draft=plan=s=baseline=overlay=focus=null;email="";edit=false;dirty=false;
    root.querySelector("aside")?.removeAttribute("inert");
    if(root.open&&host())setDirty(false);
  }
  async function verify(){
    if(demo)return;
    if(!navigator.onLine||!supabaseAdminEmail)throw Error("Online Clubhouse administrator sign-in required.");
    const user=(await supabaseStorage.getClient().auth.getUser()).data.user;
    if(!user?.email||user.email.toLowerCase()!==supabaseAdminEmail.toLowerCase()||!(await supabaseStorage.isAdminEmail(user.email)).data)
      throw Error("Administrator verification failed.");
  }
  function open(){
    tab=0;filter={};grid=true;notice="";year="2027";
    queueMicrotask(load);
    return '<div id="fin" aria-live="polite">Loading finance…</div>';
  }
  async function load(){
    const token=++version;
    if(!host())return;
    host().innerHTML="<p>Loading finance…</p>";
    const previousEmail=supabaseAdminEmail;
    try{
      await verify();
      if(token!==version||!host()||previousEmail!==supabaseAdminEmail)return;
      if(live)api=journal.session();
      const shared=live?await api.read():null;
      const result=demo?{data:samples??=window.financeSamples()}:live?{data:shared.plans}:await supabaseStorage.fetchFinancialPlans();
      if(token!==version||!host()||!isAdminMode())return;
      if(result.error||result.missingTable)throw Error("Shared season plans unavailable in Clubhouse. No changes made.");
      if(!demo&&(previousEmail!==supabaseAdminEmail||!navigator.onLine))throw Error();
      email=supabaseAdminEmail;
      if(!demo&&!unsubscribe){
        const listener=supabaseStorage.getClient().auth.onAuthStateChange((event,session)=>{
          if(!session||session.user.email?.toLowerCase()!==email.toLowerCase())lock();
        });
        unsubscribe=()=>listener.data.subscription.unsubscribe();
      }
      if(live){
        roster=shared.roster;
        const prior=[];
        if(token!==version||!host()||!allowed())return;
        legacyPlans=prior||[];
        notice=shared.notice|| (legacyPlans.length?"Device snapshots found. Review before entering any prior receipts.":"");
      }
      plans=result.data.map(p=>({...p,charges:normalizeFinanceCharges(p.charges)}));
      if(demo)samples=plans;
      if(plans.some(p=>!/^\d{4}$/.test(p.season)||p.players.some(r=>!r.playerId)||new Set(p.players.map(r=>r.playerId)).size!==p.players.length)){
        plans=[];throw Error("Review season or player IDs before using Finance.");
      }
      if(!live&&!demo&&!plans.some(p=>p.season===year))year=plans[0]?.season||year;
      history.replaceState({...history.state,financeHome:true,financeTab:tab,financeYear:year},"",location.href);
      reset();
    }catch(err){
      if(token===version&&host())host().innerHTML=`<h2>Finance</h2><p>${e(["Shared season plans unavailable in Clubhouse. No changes made.","Review season or player IDs before using Finance."].includes(err.message)?err.message:"Connect and sign in as a Clubhouse administrator to load finance.")}</p>${button("refresh","Retry")}${live?"":button("legacy","Existing planner")}${button("exit","Clubhouse")}`;
    }
  }
  function lock(){
    if(!demo&&host()){close();leave()}
  }
  window.addEventListener("offline",lock);
  function reset(){
    step=0;picked.clear();query="";plan=plans.find(p=>p.season===year);
    if(!plan)throw Error("Missing plan");
    draft=plan&&copy(plan);if(demo&&draft){draft.sources??=[];if(savedDraft?.season===year){draft={...draft,...copy(savedDraft),transactions:plan.transactions};draft.players.forEach(p=>p.paid=plan.players.find(r=>r.playerId===p.playerId)?.paid||0);}}baseline=JSON.stringify(plan);s=plan&&financeViewModel(plan);edit=false;set(false);paint();
  }
  const actions=()=>button("payment","Record payment","","gold")+button("contribution","Record contribution")+button("expense","Record expense");
  function paint(){
    if(!host()||!allowed())return;
    const header=root.querySelector(".workspace header > span");
    if(header)header.textContent=year+" Season · Admin";
    const years=[...new Set([...plans.map(p=>p.season),"2027"])].sort().reverse();
    const dirtyText=dirty?" · Unsaved draft":"";
    host().innerHTML=`<div class="fMain">
      <div class="ccHero"><h1>Finance</h1></div><div class="fHead">
      <select aria-label="Season" name="season">${years.map(y=>opt(y,y+" season",year)).join("")}</select>
      ${tab===1?"":`<div class="fActions">${tab===2?button("payment","Record payment","","gold"):actions()}</div>`}</div>
      <div class="fTabs">${tabs.map((t,i)=>button("tab",t,i,i===tab?"chosen":"")).join("")}</div>
      <div class="fNotice"><span role="status">${demo?"Sample data · Memory only · Reload to reset":live?(plan?.frozen?"Clubhouse · Frozen":plan?.revision?"Private · 2027":"Clubhouse · New plan"):"Clubhouse · Read only"}${dirtyText} ${e(notice)}</span>
      ${button("refresh","Refresh")}${demo?"":live?(legacyPlans.length?button("recover","Review device copies"):""):button("legacy","Existing planner")}</div>
      ${(live||demo)&&!plan?.revision&&tab!==1?'<article><h3>No saved season plan</h3><p>Review participants and costs before recording activity.</p>'+button("tab","Season planner",1,"gold")+'</article>':plan?[overview,planner,dues,transactions][tab]():"<p>No saved plan for this season.</p>"}
      ${tab===1&&plan?planBar():`<div class="fMobile">${button("payment","Record payment","","gold")}${button("more","More actions ▾")}</div>`}
      </div>`;
  }
  function movement(){
    return line("Dues collected",cash(s.paidTotal))+line("Extra cash",cash(s.cash))+line("Paid expenses",cash(-s.expensesPaidTotal))+
      line("Non-cash support",cash(s.support))+(s.unknown?line("Unclassified · excluded from net",cash(s.unknown)):"");
  }
  const fees=p=>[
    ["leagueFees","League dues","leagueFees"],["umpireFees","Umpires","umpireRate","umpireGames"],
    ["jerseyFees","Jerseys","jerseyPrice","jerseyCount"],["playoffFees","Playoffs","playoffFees"],
    ...p.customFees.map((x,i)=>["custom:"+x.id,x.label,i])
  ].map(([key,label,unit,qty])=>{
    const rate=typeof unit==="number"?financeNumber(p.customFees[unit].amount):financeNumber(p.charges[unit]);
    const count=qty?financeNumber(p.charges[qty]):1;
    return {key,label,unit,qty,rate,count,total:rate*count};
  });
  function allocation(p,summary){
    return fees(p).map(f=>`<div class="fAllocation"><span>${e(f.label)}</span><progress max="${summary.sharedTotal||1}" value="${f.total}"></progress><b>${cash(f.total)}</b></div>`).join("");
  }
  const byStatus=(p,k)=>p.display===k||(k==="Excluded"&&["No charge","Exempt"].includes(p.display));
  const count=k=>s.players.filter(p=>byStatus(p,k)).length;
  function overview(){
    const pct=s.expectedTotal?Math.round(100*s.paidTotal/s.expectedTotal):0;
    return metrics([["Recorded balance",cash(s.net)],["Dues collected",cash(s.paidTotal)],["Outstanding dues",cash(s.outstandingTotal)],["Paid expenses",cash(s.expensesPaidTotal)]])+
    `<div class="fGrid"><article><h3>Dues collection</h3><div class="fProgress"><b class="fBig">${s.expectedTotal?pct+"%":"—"}</b><progress max="100" value="${Math.min(100,pct)}"></progress></div>
    ${line("Collected of expected",cash(s.paidTotal)+" / "+cash(s.expectedTotal))}
    <div class="fCounts">${["Included",...statuses.slice(0,3)].map((v,i)=>`<span><b>${i?count(v):s.includedCount}</b>${v}</span>`).join("")}</div>
    ${s.players.some(p=>p.review)?"<p>Review excluded payments or credits in Player Dues.</p>":""}${button("tab","View player dues →",2,"link")}</article>
    <article><h3>Budget vs actual</h3>${fees(plan).map(f=>`<div class="fAllocation"><span>${e(f.label)}</span><progress max="${f.total||1}" value="${categorySpent(f.key)}"></progress><b>${cash(categorySpent(f.key))} / ${cash(f.total)}</b></div>`).join("")}<p>Covered (including purchases) / projected</p>${line("Paid expenses",cash(s.expensesPaidTotal))}</article>
    
    <article><h3>Recent transactions</h3>${s.history.slice(0,5).map((t,i)=>button("transaction",`<span>${e(t.date||"Undated")}</span><span>${e(who(t))}</span><b>${amount(t)}</b>`,i,"fRecent")).join("")||"No activity."}
    ${button("tab","View all transactions →",3,"link")}</article><article><h3>Season plan</h3>${line("Projected expenses",cash(s.sharedTotal))+line("Assigned dues",cash(s.expectedTotal))+line("Included players",s.includedCount)+line(demo?"Exempt":"No charge",count(demo?"Exempt":"No charge"))+line("Cash contributions",cash(s.cash))}${button("tab","Review plan →",1,"link")}</article></div>`;
  }
  let step=0,grid=true,query="",picked=new Set(),savedDraft=null;
  const steps=["Budget","Funding","Participants","Review Plan"];
  const cents=n=>Math.round(100*Number(n||0));
  const categorySpent=k=>s.history.filter(t=>!t.target&&!t.voided&&t.category===k&&(t.type==="team-expense"||t.kind==="purchase")).reduce((n,t)=>n+cents(t.amount),0)/100;
  function project(){
    const budget=fees(draft).reduce((a,f)=>a+cents(f.rate)*f.count,0);
    const funding=(draft.sources||[]).reduce((n,x)=>n+cents(x.amount),0),target=cents(draft.reserve);
    const people=journal.allocate(draft);
    if(!demo){
      const dues=people.reduce((n,p)=>n+cents(p.base)+cents(p.adjustment),0);
      return {budget,funding,target,dues,total:dues,net:dues-budget,standard:people.find(p=>p.included)?.base??null,people:people.map(p=>cents(p.base)+cents(p.adjustment)),units:people.filter(p=>p.included).length,fixed:0};
    }
    const weights=people.map(p=>!p.included?0:p.kind==="Reduced"?Number(p.percent??50):p.kind==="Standard"||!p.kind?100:0);
    const units=weights.reduce((n,w)=>n+w,0);
    const fixed=people.reduce((n,p)=>n+(p.included&&p.kind==="Custom"?cents(p.fixed):0),0);
    const rate=draft.manual?cents(draft.rate):units?Math.max(0,Math.ceil((budget+target-funding-fixed)*100/units)):0;
    const amounts=people.map((p,i)=>p.included&&p.kind==="Custom"?cents(p.fixed):Math.round(rate*weights[i]/100));
    const dues=amounts.reduce((n,a)=>n+a,0),total=dues+funding;
    return {budget,funding,target,dues,total,net:total-budget,standard:units?rate/100:null,people:amounts,units:units/100,fixed};
  }
  function calculator(){
    const a=project();
    return `<h3>Dues calculator</h3>${demo?button("auto","Calculate dues","",draft.manual?"":"gold")+button("manual","Set dues","",draft.manual?"gold":""):"<p>Equal shares with optional fixed dues</p>"}
      <div class="fBig">${a.standard===null?"—":cash(a.standard)}</div>Standard dues ${demo?"":"· first included share"}
      ${line("Projected expenses",cash(a.budget/100))+line("Expected funding",demo?cash(a.funding/100):"Untracked")+line("Reserve target",demo?cash(a.target/100):"Untracked")+line("Paying equivalents",a.units)}
      ${demo?line("Fixed dues",cash(a.fixed/100)):""}${line("Player dues",cash(a.dues/100))+line("Projected funding",cash(a.total/100))+line("Projected reserve",cash(a.net/100))}
      ${line(a.net<a.target?"Shortfall":"Surplus",cash(Math.abs(a.net-a.target)/100))}`;
  }
  const num=(key,val,aria)=>`<input aria-label="${e(aria)}" data-model="${key}" inputmode="decimal" value="${e(val??0)}">`;
  function fundingStep(){
    return `<h3>Funding sources</h3>${demo?`<p>Local projection only · Include carryover once. This does not record cash.</p>
    ${draft.sources.map((f,i)=>`<div class="fSource"><input aria-label="Source" data-source="${i}" value="${e(f.name)}">${num("source:"+i,f.amount,"Expected amount")}${button("dropSource","Remove",i)}</div>`).join("")}
    ${button("addSource","+ Add funding source")}<h4>Reserve target</h4>${num("reserve",draft.reserve,"Reserve target")}`:
    `<p>Expected funding, carryover and reserve targets are available in the isolated planner only. This journal tracks received player contributions separately.</p>${movement()}`}`;
  }
  const arrangements=["Standard","Reduced","Custom","Exempt","Not participating"];
  function participants(){
    const amounts=project().people;
    return `<div class="fLine"><h3>Player participation</h3>${button("sync","Review roster")}</div>
      ${demo?"":"<p>Enter total season dues before payments. Blank uses the standard share. Enter 0 for no charge.</p>"}
      ${field("lookup","Search players",query,"search")}
      <div class="fLine">${button("pick","Select shown")}${select("bulk","Selected players",opt("","Choose arrangement","")+options(demo?arrangements:["Included","Not participating"],""))}</div>
      ${draft.players.map((p,i)=>`<div class="fPerson" data-row="${i}" ${visible(p)?"":"hidden"}>
      <label><input type="checkbox" data-pick="${i}" ${picked.has(i)?"checked":""}> ${e(p.name)}</label>
      <select aria-label="Arrangement for ${e(p.name)}" data-kind="${i}">${options(demo?arrangements:["Included","Not participating"],p.included?(demo?p.kind||"Standard":"Included"):"Not participating")}</select>
      <span>${!p.included?"":!demo?`Dues override ($) ${num("duesOverride:"+i,p.duesOverride??(p.adjustment?amounts[i]/100:""),"Dues override for "+p.name)}${p.duesOverride==null&&p.adjustment?"<small>Existing adjustment "+cash(p.adjustment)+" until edited</small>":""}`:p.kind==="Reduced"?`Percent ${num("percent:"+i,p.percent??50,"Percentage")}`:p.kind==="Custom"?`Fixed ${num("fixed:"+i,p.fixed,"Fixed dues")}`:""}</span>
      <b data-dues="${i}">${cash(amounts[i]/100)}</b></div>`).join("")||"<p>Use Review roster to add participants.</p>"}`;
  }
  const visible=p=>String(p.name+" "+p.number).toLowerCase().includes(query.trim().toLowerCase());
  function reviewStep(){
    const a=project();
    return `<h3>Budget summary</h3>${allocation(draft,{sharedTotal:a.budget/100})}
    <h3>Funding summary</h3>${(draft.sources||[]).map(f=>line(f.name,cash(f.amount))).join("")}${line("Player dues",cash(a.dues/100))}
    <h3>Participant summary</h3>${(demo?arrangements:["Included","Not participating"]).map(k=>line(k,draft.players.filter(p=>(!p.included?"Not participating":demo?p.kind||"Standard":"Included")===k).length)).join("")}
    <label>Planning notes<textarea name="notes">${e(draft.notes)}</textarea></label>`;
  }
  function planner(){
    return `<h3>Season planner</h3><div class="fSteps">${steps.map((t,i)=>button("step",t,i,i===step?"gold":"")).join("")}</div>
    ${demo?"<p>Local planning preview · No shared draft or approval</p>":"<p>Saving a plan changes dues assignments directly. No payments are recorded.</p>"}
    <div class="fGrid fWizard"><article>${[budgetStep,fundingStep,participants,reviewStep][step]()}</article>
    <article>${demo&&draft.manual?`<label>Standard dues ${num("rate",draft.rate,"Standard dues")}</label>`:""}<div class="fCalc">${calculator()}</div></article></div>`;
  }
  function planBar(){
    return `<div class="fSave">${button("discard","Discard")}${step?button("step","Back",step-1):""}${demo?button("localDraft","Save draft"):""}${step<3?button("step","Next · "+steps[step+1],step+1,"gold"):button("savePlan",demo?"Approve sample plan":"Review & save plan","","gold")}</div>`;
  }
  function budgetStep(){return `      <div class="fLine"><h3>Season budget</h3>${button("fee","+ Add fee",-1)}</div>
      <div class="fFee fLabels"><span>Expense</span><span>Unit cost</span><span>Qty</span><span>Total</span></div>
      ${fees(draft).map((f,i)=>`<div class="fFee">${button("fee",e(f.label),i,"link")}
        <input aria-label="${e(f.label)} unit cost" inputmode="decimal" data-rate="${i}" value="${f.rate}">
        ${f.qty?`<input aria-label="${e(f.label)} quantity" inputmode="numeric" data-qty="${i}" value="${f.count}">`:"<span>Fixed</span>"}
        <b>${cash(f.total)}</b><small>${cash(f.rate)} × ${f.count}</small>${typeof f.unit==="number"&&!plan.customFees.some(x=>x.id===draft.customFees[f.unit].id)?button("removeFee","Remove",i):""}</div>`).join("")}
        <div class="fTotal">${line("Planned total",cash(financeViewModel(draft).sharedTotal))}</div>`;}

  const who=t=>t.contributor||t.playerName||t.payee||t.label||"Unspecified";
  const kind=t=>t.type==="player-contribution"?({cash:"Cash contribution",purchase:"Non-cash support"}[t.kind]||"Unclassified"):types[t.type]||t.type;
  const amount=t=>t.target?"Reversal":t.voided?"Voided · "+cash(t.amount):e((t.type==="team-expense"?"−":t.type==="player-payment"||t.kind==="cash"?"+":"")+cash(t.amount));
  const jersey=p=>`<b class="fNumber">${e(String(p.number??"").replace(/^#/,""))}</b>`;
  const status=p=>`<span class="fStatus" data-status="${p.display}">${p.display}${p.review?" · Review":""}</span>`;
  function filters(tx){
    return `<div class="fFilters">${field("search",tx?"Search activity":"Search players",filter.search,"search")}
      ${select("type",tx?"Type":"Status",options(tx?["All",...new Set(s.history.map(kind))]:["All",...statuses],filter.type))}
      ${tx?field("from","From",filter.from,"date")+field("to","Through",filter.to,"date")+button("csv","Export CSV","","fCsv"):
        select("sort","Sort",options(["Name","Balance","Number"],filter.sort))+button("sync","Sync roster")}</div>`;
  }
  function dues(){
    return `<div class="fLine"><h3>Player dues · ${cash(s.paidTotal)} / ${cash(s.expectedTotal)}</h3><div>${button("grid","Grid","",grid?"gold":"")}${button("list","List","",grid?"":"gold")}</div></div>`+metrics(statuses.map(k=>[k==="Excluded"?"Excluded / no charge":k,count(k),k]))+`<article><h3>Player dues</h3>${filters(false)}<div class="fRows">${duesRows()}</div></article>`;
  }
  const matches=x=>String(x).toLowerCase().includes((filter.search||"").toLowerCase().trim());
  function duesRows(){
    const rows=s.players.filter(p=>matches(p.name+" "+p.number)&&(!filter.type||filter.type==="All"||byStatus(p,filter.type)))
      .sort((a,b)=>filter.sort==="Balance"?b.balance-a.balance:filter.sort==="Number"?String(a.number).localeCompare(String(b.number),undefined,{numeric:true}):a.name.localeCompare(b.name));
    if(grid)return `<div class="fCards">${rows.map(p=>`<section>${button("detail",jersey(p)+e(p.name),p.playerId,"fIdentity")}${status(p)}${line("Assigned",cash(p.owed))+line("Paid",cash(p.paid))+line("Balance",cash(p.balance))}${p.balance>.005?button("payment","Record payment",p.playerId,"gold"):button("detail","Payment history",p.playerId)}</section>`).join("")||"No matching players."}</div>`;
    return `<p>${rows.length} of ${s.players.length} players · Filtered balance ${cash(rows.reduce((v,p)=>v+p.balance,0))}</p>
      <div class="fPlayer fLabels"><span>Player</span><span>Team fee</span><span>Paid</span><span class="fWide">Extra</span><span>Balance</span><span>Status</span><span class="fWide">Action</span></div>
      ${rows.map(p=>`<div class="fLedger">${button("detail",`<span>${jersey(p)} ${e(p.name)}</span><span>${cash(p.owed)}</span><span>${cash(p.paid)}</span><span class="fWide">${cash(p.contribution)}</span><b>${cash(p.balance)}</b>${status(p)}<small>Paid ${cash(p.paid)} ${p.contribution?" · Extra "+cash(p.contribution):""}</small>`,p.playerId,"fPlayer")}${p.balance>.005?button("payment","Record payment ›",p.playerId,"fWide link"):button("detail","Details ›",p.playerId,"fWide link")}</div>`).join("")||"No matching players."}`;
  }
  function transactions(){
    return metrics([["Opening balance","Untracked"],["Money in",cash(s.paidTotal+s.cash)],["Money out",cash(s.expensesPaidTotal)],["Recorded balance",cash(s.net)]])+
      `<article><h3>Transaction history</h3><p>Whole season above · Non-cash ${cash(s.support)} · Unclassified ${cash(s.unknown)} · Activity may not reconcile to cumulative payments.</p>
      ${filters(true)}<div class="fRows">${txRows()}</div></article>`;
  }
  function filtered(){
    return s.history.filter(t=>matches([who(t),t.label,t.notes,t.category,t.payee].join(" "))&&(!filter.type||filter.type==="All"||filter.type===kind(t))&&
      (!filter.from||t.date>=filter.from)&&(!filter.to||t.date&&t.date<=filter.to));
  }
  function txRows(){
    const rows=filtered();
    return `<p>${rows.length} of ${s.history.length} records · Export uses shown rows</p>
    <div class="fTx fLabels"><span>Date</span><span>Type</span><span>Player / payee</span><span class="fWide">Description</span><span>Amount</span><span>Method</span></div>
    ${rows.map((t,i)=>(!i||rows[i-1].date!==t.date?`<small class="fDate">${e(t.date||"Undated")}</small>`:"")+button("transaction",`<span>${e(t.date||"Undated")}</span><span>${e(kind(t))}</span><span>${e(who(t))}</span><span class="fWide">${e(t.label)}<small>${e(fees(plan).find(f=>f.key===t.category)?.label||t.category||"")}</small></span><b>${amount(t)}</b><span>${e(t.method||"—")}</span>`,s.history.indexOf(t),"fTx")).join("")||"No matching records."}`;
  }
  async function csv(){
    const token=version;
    try{await verify()}catch{lock();return}
    if(!allowed()||token!==version||!host()||tab!==3)return;
    const rows=[["Season","Date","Type","Player or payee","Category","Amount","Notes","Description","Method","Status","Receipt","Reverses","Replaces","Void reason","Active cash effect"],
      ...filtered().map(t=>[year,t.date,kind(t),who(t),t.category,t.type==="team-expense"?-t.amount:t.amount,t.notes,t.label,t.method,t.voided?"Voided":t.target?"Reversal":"Recorded",t.id,t.target,t.replaces,t.reason,t.voided||t.target?0:t.type==="team-expense"?-t.amount:t.type==="player-payment"||t.kind==="cash"?t.amount:0])];
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(financeSafeCell).join(",")).join("\r\n")],{type:"text/csv"}));
    link.download="finance-"+year+"-filtered.csv";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const get=k=>q(".fSheet [name="+k+"]")?.value||"";
  function sheet(title,body,action="",extra=""){
    if(!overlay)focus=document.activeElement;
    overlay=title;edit=false;set(dirty);
    q(".fOverlay")?.remove();
    q(".fMain").inert=true;root.querySelector("aside").inert=true;
    host().insertAdjacentHTML("beforeend",`<div class="fOverlay"><section class="fSheet" aria-labelledby="finTitle" role="region">
      <div class="fLine"><h3 id="finTitle">${e(title)}</h3>${button("close","Close ×")}</div>
      <div class="fBody">${body}</div><div class="fFoot"><div role="alert"></div>${button("close","Cancel")}${extra}${action}</div></section></div>`);
    q(".fSheet button").focus();
  }
  function dismiss(force=false){
    if(!force&&busy)return false;
    if(!force&&edit&&!confirm("Discard this entry?"))return false;
    q(".fOverlay")?.remove();overlay=null;replaceId=null;edit=false;set(dirty);q(".fMain").inert=false;root.querySelector("aside").inert=false;
    focus?.focus({preventScroll:true});return true;
  }
  const error=text=>q(".fFoot [role=alert]").textContent=text;
  const find=key=>s.players.find(p=>p.playerId===key);
  function detail(p){
    const activity=s.history.filter(t=>t.playerId===p.playerId);
    sheet("Payment history",`<h3>${jersey(p)} ${e(p.name)}</h3>${year} · ${status(p)}
    <p>Outstanding balance</p><b class="fBig">${cash(p.balance)}</b>
    ${line("Base fee",cash(p.base??(p.included?s.sharedPerPlayer:0)))}${line("Assigned dues",cash(p.owed))}${line("Dues paid",cash(p.paid))}${line("Extra contributions",cash(p.contribution))}
    ${line("Participation",p.included?"Included":"Excluded")}${p.review?line("Credit for review",cash(Math.max(0,p.paid-p.owed))):""}
    ${p.balance>.005?button("payment","Record payment",p.playerId,"gold")+button("full","Mark paid in full",p.playerId):""}${button("contribution","Record contribution",p.playerId)}
    <h4>Activity</h4>${activity.map(t=>button("transaction",e((t.date||"Undated")+" · "+kind(t))+" "+amount(t),s.history.indexOf(t))).join("")||"No recorded activity."}
    <h4>Dues settings</h4>${p.included?`
    ${money("duesOverride","Dues override ($)",p.duesOverride??(p.adjustment?p.owed:""))}
    <p><small>Fixed season total before payments. Leave blank for standard dues or enter 0 for no charge.</small></p>
    ${p.duesOverride==null&&p.adjustment?`<p data-legacy>Existing adjustment ${cash(p.adjustment)} stays until edited.</p>`:""}
    ${button("standardDues","Use standard dues",p.playerId)}
    <p role="status" data-outstanding></p>`:""}${field("playerNotes","Notes",p.notes)}
    <p>${writable()?"Participation is managed in Season Planner.":blocked}</p>`,writable()?button("adjust","Save changes",p.playerId,"gold"):"");
  }
  const valid=(v,signed=false)=>Number.isFinite(Number(v))&&Math.abs(Number(v))<1e9&&/^-?\d+(\.\d{1,2})?$/.test(v)&&Number.isSafeInteger(Math.round(Number(v)*100))&&(signed||Number(v)>=0);
  function entry(k,pid="",full=false,replacement=null){
    replaceId=replacement;
    const expense=k==="expense",extra=k==="contribution";
    const title="Record "+k+" · "+year;
    sheet(title,`${extra&&demo?select("source","Planned funding source",opt("","Unplanned","")+(plan.sources||[]).map((x,i)=>opt(String(i),x.name,"")).join(""))+field("contributor","Outside contributor · instead of player"):""}${expense?"":select("person",extra?"Contributing player":"Player",opt("","Select player","")+s.players.filter(p=>extra||p.balance>.005).map(p=>opt(p.playerId,p.name+" · "+p.number+" · "+p.playerId.slice(-5),pid)).join(""))}
      ${extra?select("kind","Contribution type",opt("cash","Money received","cash")+opt("purchase","Paid on behalf","cash"))+"<p>Neither kind reduces dues. A purchase is non-cash. Do not enter it again as a team expense.</p>":""}
      ${expense||extra?select("category","Category",opt("other","Other / unplanned","other")+fees(plan).map(f=>opt(f.key,f.label,"")).join("")):""}
      ${expense?field("payee","Payee"):""}${field("date","Date",todayValue().startsWith(year+"-")?todayValue():"","date")}
      ${money("amount","Amount (USD)",full?find(pid).balance.toFixed(2):"")}
      ${k==="payment"?button("use","Use full balance"):""}
      ${select("method","Method",options(demo?["Cash","Venmo","CashApp","Other"]:["Cash","Venmo","Other"]))}
      ${field("label","Description")}${field("memo","Notes / reference (optional)")}
      <div class="fPreview"></div><p>${demo?"Sample only · No actual payments":live?(replaceId?"Replacement for "+replaceId:"Private record only · No payment processing"):blocked}</p>`,
      writable()?button("post","Save "+k,k,"gold"):"",writable()?button("again","Save & add another",k):"");
    q(".fSheet").dataset.entry=k;estimate();
  }
  function estimate(){
    const k=q(".fSheet").dataset.entry,n=Number(get("amount"))||0,p=find(get("person"));
    if(k==="payment"){
      const before=p?.balance||0;
      q(".fPreview").innerHTML=(p?line("Assigned dues",cash(p.owed)):"")+line("Balance before",cash(before))+line("Paid after",cash((p?.paid||0)+Math.min(n,before)))+line("Balance after",cash(Math.max(0,before-n)))+
        (n-before>.005?`<p>Extra ${cash(n-before)} · ${live?"Confirm a linked cash contribution on save.":"Record only the balance, then a separate contribution."}</p>`:"");
      return;
    }
    const category=get("category"),budget=fees(plan).find(f=>f.key===category)?.total||0;
    const covered=s.history.filter(t=>!t.voided&&!t.target&&t.category===category&&(t.type==="team-expense"||t.kind==="purchase")).reduce((v,t)=>v+Number(t.amount),0);
    const cashGift=k==="contribution"&&get("kind")==="cash";
    q("[name=category]").closest("label").hidden=cashGift;
    q(".fPreview").innerHTML=line("Recorded balance after",cash(s.net+(cashGift?n:k==="expense"?-n:0)))+(cashGift?line("Cash received",cash(n)):line("Planned",cash(budget))+line("Paid or covered",cash(covered))+line("Remaining after",cash(budget-covered-n)));
    return !cashGift&&n+covered>budget+.005;
  }
  async function send(operation,details,again=false){
    if(!live||busy||!allowed()||!writable())return;
    const token=version;
    busy=true;root.inert=true;
    const status=overlay?q(".fFoot [role=alert]"):q(".fNotice span");
    status.textContent="Saving…";
    try{
      await verify();
      if(token!==version||!allowed())return;
      const shared=await api.save(plan,operation,details);
      if(token!==version||!host()||!allowed())return;
      if(overlay)dismiss(true);
      plans=shared.plans;roster=shared.roster;
      notice="Saved and verified.";replaceId=null;reset();
      if(again)entry(operation);
    }catch(err){
      if(token!==version)return;
      if(!allowed()||/session expired|verification failed|sign-in required/i.test(err.message)){lock();return}
      status.textContent=err.message+" Draft retained. Check shared activity before retrying.";
    }finally{if(token===version){busy=false;root.inert=false}}
  }
  function commit(next){
    if(live)return send("plan",journal.encode(next));
    if(!demo||!navigator.onLine||JSON.stringify(plan)!==baseline){
      const msg="Offline or stale plan. Changes retained. Reconnect or discard and refresh.";
      if(overlay)error(msg);else alert(msg);return false;
    }
    if(overlay)dismiss(true);
    if(next===draft)savedDraft=null;
    next.revision=(plan.revision||0)+1;
    if(plans.includes(plan))plans[plans.indexOf(plan)]=next;else plans.push(next);notice="Updated in this sample session only.";reset();return true;
  }
  function post(k,again){
    if(!writable()||q(".fSheet")?.dataset.entry!==k)return;
    const date=get("date"),amount=Number(get("amount")),p=find(get("person")),expense=k==="expense";
    if(!["Cash","Venmo","Other",...(demo?["CashApp"]:[])].includes(get("method")))return error("Choose a payment method.");
    if(!date||!date.startsWith(year+"-")||!q("[name=date]").checkValidity())return error("Choose a valid date in "+year+".");
    if(!valid(get("amount"))||amount<=0)return error("Enter a positive amount with up to two decimals.");
    const outside=demo&&k==="contribution"&&get("contributor").trim();
    if(outside&&p)return error("Choose one contributor only.");
    if(!expense&&!p&&!outside)return error("Select a player.");
    if(expense&&!get("payee").trim())return error("Enter a payee.");
    if(s.history.some(t=>!t.voided&&!t.target&&t.date===date&&t.amount===amount&&t.type===(expense?"team-expense":"player-"+k)&&(expense?t.payee===get("payee").trim():outside?t.contributor===outside:t.playerId===p.playerId))&&!confirm("Matching activity already recorded. Confirm a separate receipt?"))return;
    if(!live&&k==="payment"&&(p.balance<=.005||amount>Number(p.balance.toFixed(2))))return error("Enter only the outstanding dues or less.");
    const overBudget=!!estimate();
    if(overBudget&&!confirm("Cost exceeds the plan. Continue without changing the budget?"))return;
    if(live){
      if(k==="payment"&&p.balance<=0)return error("No dues remain.");
      const split=k==="payment"&&amount>p.balance;
      if(split&&!confirm("Save one linked payment of "+cash(p.balance)+" dues and "+cash(amount-p.balance)+" extra cash?"))return;
      return send(k,{date,amount:journal.cents(amount),playerId:p?.playerId,kind:get("kind"),
        category:get("kind")==="cash"?"":get("category"),payee:get("payee").trim(),method:get("method"),
        label:get("label"),notes:get("memo"),split,overBudget,replaces:replaceId},again);
    }
    const next=copy(plan);
    if(k==="payment")next.players.find(r=>r.playerId===p.playerId).paid=Number((p.paid+amount).toFixed(2));
    next.transactions.unshift({id:id(),date,amount,contributor:outside,source:get("source"),type:expense?"team-expense":"player-"+k,playerId:p?.playerId,playerName:p?.name,
      kind:get("kind"),category:get("kind")==="cash"?"":get("category"),payee:get("payee"),method:get("method"),label:get("label"),notes:get("memo")});
    if(commit(next)&&again)entry(k);
  }
  function mark(){
    set(true);q(".fNotice span").textContent="Unsaved draft · "+(demo?"Memory only":live?"Clubhouse · Not yet saved":"Review only");
    q(".fCalc").innerHTML=calculator();
    const a=project();
    if(q(".fTotal"))q(".fTotal").innerHTML=line("Planned total",cash(a.budget/100));
    host().querySelectorAll("[data-dues]").forEach(el=>el.textContent=cash(a.people[el.dataset.dues]/100));
  }
  function fee(i){
    const f=fees(draft)[i],custom=!f||typeof f.unit==="number";
    sheet(f?"Edit fee":"Add fee",(custom?field("feeName","Expense name",f?.label):line("Category",f.label))+
      money("rate",f?.qty?"Unit cost":"Fixed amount",f?.rate)+(f?.qty?field("qty","Quantity",f.count):"")+'<div class="fPreview"></div>',
      button("applyFee","Apply to draft",i,"gold"));
    const update=()=>q(".fPreview").innerHTML=line("Line total",cash(financeNumber(get("rate"))*financeNumber(get("qty")||1)));
    q(".fSheet").oninput=update;update();
  }
  function applyFee(i){
    const f=fees(draft)[i],label=get("feeName").trim();
    if(!valid(get("rate"))||f?.qty&&(!/^\d+$/.test(get("qty"))||Number(get("qty"))>10000))return error("Check amount and whole quantity.");
    if(!f||typeof f.unit==="number"){
      if(!label||fees(draft).some((x,j)=>i!==j&&x.label.toLowerCase()===label.toLowerCase()))return error("Use a unique fee name.");
      if(f&&f.label!==label&&s.history.some(t=>t.category===f.key))return error("Preserve the original category for its linked activity.");
      if(f)Object.assign(draft.customFees[f.unit],{label,amount:Number(get("rate"))});
      else draft.customFees.push({id:id(),label,amount:Number(get("rate"))});
    }else{
      draft.charges[f.unit]=Number(get("rate"));if(f.qty)draft.charges[f.qty]=Number(get("qty"));
    }
    dismiss(true);set(true);paint();
  }
  function review(){
    if(demo){
      const a=project();
      if(a.people.some(n=>n>=1e11))return alert("Check projected amounts.");
      journal.allocate(draft).forEach((p,i)=>draft.players[i].adjustment=(a.people[i]-cents(p.base))/100);
    }
    const a=financeViewModel(draft);
    if(live&&legacyPlans.some(x=>String(x.season)===year)&&!plan.revision)return alert("Preserved device plan found. Reconcile before starting this season.");
    if(!a.includedCount||q('[aria-invalid="true"]'))return alert("Check all fees and include at least one player.");
    let unsafe=false;
    const impacts=a.players.map((p,i)=>{
      const old=find(p.playerId)||{balance:0,owed:0};
      if((old.duesOverride??null)===(p.duesOverride??null)&&old.owed===p.owed&&old.included===p.included&&!p.review&&p.owed>=0)return "";
      if(p.owed<0||p.paid-p.owed>.005||!p.included&&(p.paid||p.adjustment))unsafe=true;
      return line(p.name+(p.duesOverride!=null?" · Fixed":old.duesOverride!=null?" · Standard":"")+(p.review?" · Review":""),cash(old.balance)+" → "+cash(p.balance));
    }).join("");
    sheet("Review season plan",line("Budget",cash(s.sharedTotal)+" → "+cash(a.sharedTotal))+line("Share",cash(s.sharedPerPlayer)+" → "+cash(a.sharedPerPlayer))+
      "<h4>Balance changes</h4>"+(impacts||"No balance changes.")+"<p>"+(unsafe?"Resolve credits and excluded payments before saving.":writable()?"No activity will change.":blocked)+"</p>",
      writable()&&!unsafe?button("confirmPlan",demo?"Confirm sample plan":"Confirm season plan","","gold"):"");
  }
  function navigate(next,y=year,push=true){
    if(y!=="2027"||!Number.isInteger(next)||next<0||next>3)return false;if((dirty||edit)&&!discard())return false;
    if(overlay)dismiss(true);
    year=y;tab=next;filter={};notice="";reset();root.scrollTop=0;
    if(push)history.pushState({...history.state,financeTab:tab,financeYear:year},"",location.href);
    return true;
  }
  window.addEventListener("popstate",ev=>{
    if(!host()||!allowed())return;
    if(busy){ev.stopImmediatePropagation();return}
    if(!ev.state?.financeHome&&ev.state?.financeTab===undefined){
      if(discard())leave();
      else{ev.stopImmediatePropagation();history.pushState({financeTab:tab,financeYear:year},"",location.href)}
      return;
    }
    ev.stopImmediatePropagation();
    if(overlay){dismiss();return}
    if(!navigate(ev.state?.financeTab||0,ev.state?.financeYear||year,false))history.pushState({financeTab:tab,financeYear:year},"",location.href);
  },true);
  root.addEventListener("keydown",ev=>{
    if(!host()||ev.key!=="Escape"||(!overlay&&!root.classList.contains("more")))return;
    ev.preventDefault();ev.stopPropagation();
    if(overlay)dismiss();else root.querySelector('[data-do="more"]')?.click();
  },true);
  root.addEventListener("input",ev=>{
    const t=ev.target;
    if(!host()?.contains(t)||!allowed())return;
    if(overlay&&t.name==="duesOverride"){
      const person=find(q('[data-fin="standardDues"]').dataset.value);
      t.dataset.changed="1";
      const old=q("[data-legacy]");if(old)old.hidden=true;
      const value=t.value===""?person.base:Number(t.value);
      q("[data-outstanding]").textContent=t.value!==""&&!valid(t.value)?"Enter a nonnegative amount with up to two decimals.":value<person.paid?"Dues cannot be less than payments received.":"After saving · Dues "+cash(value)+" · Remaining "+cash(value-person.paid);
    }
    if(overlay){edit=true;setDirty(true);if(q(".fSheet").dataset.entry)estimate();return}
    if(tab===1){
      if(t.name==="lookup"){
        query=t.value;
        host().querySelectorAll("[data-row]").forEach(row=>row.hidden=!visible(draft.players[row.dataset.row]));
        picked.clear();host().querySelectorAll("[data-pick]").forEach(x=>x.checked=false);return;
      }
      if(t.dataset.pick!==undefined){const i=+t.dataset.pick;if(t.checked)picked.add(i);else picked.delete(i);return}
      if(t.dataset.source!==undefined&&demo)draft.sources[t.dataset.source].name=t.value;
      else if(t.dataset.model){
        const [key,i]=t.dataset.model.split(":");
        const ok=((key==="duesOverride"&&t.value==="")||valid(t.value))&&(key!=="percent"||(+t.value>0&&+t.value<100&&Number.isInteger(+t.value)));
        t.setAttribute("aria-invalid",String(!ok));
        if(!ok){set(true);return}
        if(key==="source")draft.sources[i].amount=+t.value;
        else if(key==="duesOverride"){
          draft.players[i].duesOverride=t.value===""?null:+t.value;
          draft.players[i].adjustment=0;
          t.parentElement.querySelector("small")?.remove();
        }
        else if(i!==undefined)draft.players[i][key]=+t.value;
        else draft[key]=+t.value;
      }
      else if(t.name==="notes")draft.notes=t.value;
      else if(t.dataset.member!==undefined)draft.players[t.dataset.member].included=t.checked;
      else if(t.dataset.qty!==undefined||t.dataset.rate!==undefined){
        const f=fees(draft)[t.dataset.rate??t.dataset.qty],qty=t.dataset.qty!==undefined;
        const ok=valid(t.value)&&(!qty||/^\d+$/.test(t.value)&&Number(t.value)<=10000);t.setAttribute("aria-invalid",String(!ok));
        if(!ok){set(true);q(".fNotice span").textContent="Unsaved · Correct the highlighted fee.";return}
        if(typeof f.unit==="number")draft.customFees[f.unit].amount=Number(t.value);
        else draft.charges[qty?f.qty:f.unit]=Number(t.value);
        const row=fees(draft)[t.dataset.rate??t.dataset.qty];
        t.closest(".fFee").querySelector("b").textContent=cash(row.total);
        t.closest(".fFee").querySelector("small").textContent=cash(row.rate)+" × "+row.count;
      }else return;
      mark();
    }else if(["search","from","to","type","sort"].includes(t.name)){
      filter[t.name]=t.value;q(".fRows").innerHTML=tab===2?duesRows():txRows();
    }
  });
  root.addEventListener("change",ev=>{
    const t=ev.target;
    if(host()?.contains(t)&&allowed()&&tab===1&&!overlay&&(t.name==="bulk"||t.dataset.kind!==undefined)){
      if(!t.value)return;
      const ids=t.name==="bulk"?[...picked]:[+t.dataset.kind];
      if(!ids.length||q('[aria-invalid=true]')){alert("Select players and correct invalid amounts first.");t.value=t.name==="bulk"?"":draft.players[ids[0]].included?(demo?draft.players[ids[0]].kind||"Standard":"Included"):"Not participating";return}
      if(ids.some(i=>draft.players[i].paid>0&&["Not participating","Exempt"].includes(t.value))){
        alert("Preserve existing payments. Review player balances first.");paint();return;
      }
      if(t.value==="Not participating"&&ids.some(i=>draft.players[i].duesOverride!=null)){
        alert("Clear the dues override before excluding this player.");paint();return;
      }
      ids.forEach(i=>{
        const p=draft.players[i];p.included=t.value!=="Not participating";
        if(!p.included)p.adjustment=0;
        if(demo)p.kind=t.value;
      });
      picked.clear();set(true);paint();return;
    }
    if(host()?.contains(ev.target)&&ev.target.name==="season"&&!navigate(tab,ev.target.value))ev.target.value=year;
  });
  let reviewedRoster=null,reviewSeq=0;
  root.addEventListener("click",async ev=>{
    const b=ev.target.closest("[data-fin]");
    if(busy||!b||!host()?.contains(b)||!isAdminMode())return;
    if(live&&plan?.frozen&&["savePlan","confirmPlan","post","again","adjust","void","replace"].includes(b.dataset.fin))return;
    const k=b.dataset.fin,v=b.dataset.value;
    if(k==="exit"){root.querySelector('[data-do="dash"]').click();return}
    if(k==="legacy"&&!live){
      if(!demo&&discard())verify().then(()=>{if(host()&&isAdminMode())legacy(year)}).catch(()=>alert("Sign in as a Clubhouse administrator."));
      return;
    }
    if(k==="refresh"){if(discard()){set(false);notice="";load()}return}
    if(!allowed())return;
    if(live&&k==="recover"){
      sheet("Device snapshots","<p>Preserved separately. Do not replay receipts. Compare cumulative dues and review all contributions, dates and expenses before any migration.</p>"+
        legacyPlans.map((p,i)=>line("Copy "+(i+1)+" · "+(p.season||"Unknown"),(p.players?.length||0)+" player rows")).join(""),
        button("downloadLegacy","Export private backup","","gold"));return;
    }
    if(k==="downloadLegacy"&&live&&legacyPlans.length){
      const token=version;
      verify().then(()=>{
        if(!allowed()||token!==version||!host()||!confirm("Download a private financial backup to this device? Store securely."))return;
        const link=document.createElement("a");link.download="finance-recovery.json";
        link.href=URL.createObjectURL(new Blob([JSON.stringify(legacyPlans)],{type:"application/json"}));
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      }).catch(lock);return;
    }
    if(k==="tab"){navigate(+v);return}
    if(!plan)return;
    if(k==="close"){dismiss();return}
    if(k==="grid"||k==="list"){grid=k==="grid";paint();return}
    if(tab===1&&!overlay&&["removeFee","pick","localDraft","step","auto","manual","addSource","dropSource"].includes(k)){
      if(q('[aria-invalid=true]'))return alert("Correct highlighted amounts. Use whole percentages from 1 to 99.");
      if(k==="step"){step=+v;paint();q(".fSteps").scrollIntoView({block:"start"});return}
      if(k==="pick"){host().querySelectorAll("[data-row]:not([hidden]) [data-pick]").forEach(t=>{t.checked=true;picked.add(+t.dataset.pick)});return}
      if(k==="removeFee"){
        const f=fees(draft)[+v];
        if(typeof f.unit!=="number"||plan.customFees.some(x=>x.id===draft.customFees[f.unit].id))return;
        draft.customFees.splice(f.unit,1);
      }else if(!demo)return;
      else if(k==="localDraft"){
        savedDraft=copy(draft);set(false);notice="Local sample draft · Resets on reload";paint();return;
      }else if(k==="addSource")draft.sources.push({name:"",amount:0});
      else if(k==="dropSource")draft.sources.splice(+v,1);
      else {draft.rate??=project().standard??0;draft.manual=k==="manual"}
      set(true);paint();return;
    }
    if(k==="discard"){savedDraft=null;reset();return}
    if(k==="fee"){if(q('[aria-invalid=true]'))return alert("Correct the highlighted fee first.");fee(+v);return}
    if(k==="applyFee"){applyFee(+v);return}
    if(k==="savePlan"){review();return}
    if(k==="confirmPlan"){commit(draft);return}
    if(k==="status"){filter.type=filter.type===v?"All":v;paint();return}
    if(k==="csv"){csv();return}
    if(k==="sync"&&q("[aria-invalid=true]"))return alert("Correct the highlighted fee first.");
    if(k==="sync"&&writable()){
      const token=++reviewSeq,yr=year,editing=draft;
      reviewedRoster=null;
      if(live&&seasonalReaders.managed(yr)){
        let rows;
        try{rows=await seasonalReaders.members(yr,"finance")}catch{return alert("Seasonal roster unavailable. No changes made.")}
        if(token!==reviewSeq||draft!==editing||yr!==year||!writable()||!isAdminMode()||!b.isConnected)return;
        reviewedRoster={yr,editing,rows}
      }
      const additions=(live?(seasonalReaders.managed(year)?reviewedRoster.rows:roster):window.financeSampleCandidates(year)).filter(r=>!draft.players.some(p=>p.playerId===r.playerId));
      sheet("Roster sync","<p>Existing snapshots stay unchanged. "+(live?"Select roster members to add. Set dues inclusion separately in the planner.":"New players start excluded unless checked.")+"</p>"+
        (additions.map((p,i)=>`<label class="fLine">${e(p.number+" "+p.name)} ${live?(p.active?"":"(inactive)")+" · Add "+e(p.playerId.slice(-6)):"· Include"}<input type="checkbox" data-add="${i}"></label>`).join("")||"No new players."),
        additions.length?button("rosterDraft","Add to draft","","gold"):"");
      return;
    }
    if(k==="rosterDraft"&&writable()){
      if(live&&seasonalReaders.managed(year)){
        const review=reviewedRoster
        if(review?.yr!==year||review.editing!==draft)return;
        let latest
        try{latest=await seasonalReaders.members(year,"finance")}catch{return alert("Recheck seasonal roster before adding.")}
        if(!b.isConnected||reviewedRoster!==review||draft!==review.editing||year!==review.yr||!allowed()||!writable())return
        if(JSON.stringify(latest)!==JSON.stringify(review.rows))return alert("Seasonal roster changed. Reopen roster review.")
      }
      const additions=(live?(seasonalReaders.managed(year)?reviewedRoster.rows:roster):window.financeSampleCandidates(year)).filter(r=>!draft.players.some(p=>p.playerId===r.playerId));
      additions.forEach((r,i)=>{
        const checked=q('[data-add="'+i+'"]').checked;
        if(!live||checked)draft.players.push({...r,paid:0,adjustment:0,notes:"",included:!live&&checked});
      });
      dismiss(true);set(true);tab=1;paint();return;
    }
    if(k==="sync"){
      sheet("Roster sync",line("Stored participants",plan.players.length)+"<p>Season membership must be reviewed in an editable Clubhouse plan. No records changed.</p>");return;
    }
    if(k==="standardDues"){
      const input=q(".fSheet [name=duesOverride]");
      input.value="";input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();return;
    }
    if(k==="adjust"){
      const p=find(v),next=copy(plan),row=next.players.find(x=>x.playerId===v);
      if(row.included&&q(".fSheet [name=duesOverride]")?.dataset.changed){
        const raw=get("duesOverride");
        if(raw!==""&&!valid(raw))return error("Enter a nonnegative amount with up to two decimals.");
        row.duesOverride=raw===""?null:Number(raw);
        row.adjustment=0;
      }
      row.notes=get("playerNotes");
      const a=financeViewModel(next).players.find(x=>x.playerId===v);
      if(a.owed<0||a.owed+.005<p.paid||(!row.included&&row.adjustment!==p.adjustment))return error("Review participation and payments first.");
      if(confirm("Change balance from "+cash(p.balance)+" to "+cash(a.balance)+"?"))commit(next);return;
    }
    if(k==="use"){const p=find(get("person"));if(!p)return error("Select a player first.");q("[name=amount]").value=p.balance.toFixed(2);edit=true;setDirty(true);estimate();return}
    if(k==="post"||k==="again"){post(v,k==="again");return}
    if(edit&&!confirm("Discard this entry?"))return;
    if(dirty&&["payment","expense","contribution","more"].includes(k))return alert("Save or discard the plan before recording activity.");
    if((live||demo)&&!plan.revision&&["payment","expense","contribution","more"].includes(k)){
      alert("Review roster participation and save your season plan first.");return;
    }
    if(k==="detail")detail(find(v));
    if(live&&k==="void"){
      const reason=get("reason").trim();
      if(!reason||reason.length>500)return error("Enter a reason up to 500 characters.");
      if(confirm("Reverse the entire receipt including any linked portions? The original stays in history."))send("void",{target:v,reason});
      return;
    }
    if(live&&k==="replace"){
      const t=s.history[+v];entry(t.operation,t.playerId,false,t.id);return;
    }
    if(k==="transaction"){
      const t=s.history[+v];
      sheet("Transaction details",line("Date",t.date||"Undated")+line("Type",kind(t))+line("Player / payee",who(t))+
        line("Amount",amount(t))+line("Category",fees(plan).find(f=>f.key===t.category)?.label||t.category||"—")+
        (t.source?line("Funding source",plan.sources?.[t.source]?.name||"Unlinked"):"")+line("Method",t.method||"—")+line("Description",t.label||"—")+line("Notes",t.notes||"—")+line("Status",t.target?"Reversal":t.voided?"Voided":t.legacy?"Legacy":"Recorded")+
        (live?line("Receipt",t.id)+(t.split?"<p>Linked dues and extra cash · Both portions reverse together.</p>":"")+
         (t.reason?line("Void reason",t.reason):"")+(t.target?line("Reverses",t.target):"")+
         (t.replaces?line("Replaces",t.replaces):"")+(t.corrected?line("Replacement",t.corrected):"")+
         (writable()&&t.club27&&!t.target&&!t.voided?field("reason","Reason for void"):""):"<p>Corrections available in authenticated Clubhouse only.</p>"),
         live&&writable()&&t.club27&&!t.target&&!t.corrected?(t.voided?button("replace","Record replacement",v,"gold"):button("void","Void whole receipt",t.id)):"");
    }
    if(k==="more")sheet("More actions",button("contribution","Record contribution")+button("expense","Record expense"));
    if(["full","payment","expense","contribution"].includes(k))entry(k==="full"?"payment":k,v,k==="full");
  });
  return {open,close,busy:()=>busy,escape:()=>{if(!overlay)return false;dismiss();return true}};
};
