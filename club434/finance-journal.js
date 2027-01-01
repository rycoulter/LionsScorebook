window.FinanceJournal=(()=>{
const enabled=location.origin==="https://www.oakmontlions.com"&&location.pathname==="/staff.html"&&window.ScorebookSupabase?.environment==="prod";
  const cents=value=>{
    const raw=String(value??0);
    if(!/^-?\d{1,9}(\.\d{1,2})?$/.test(raw))throw Error("Use amounts with up to two decimal places.");
    return Math.round(Number(raw)*100);
  };
  const rates=["leagueFees","playoffFees","umpireRate","jerseyPrice"];
  const convert=(charges,fn)=>Object.fromEntries([...rates.map(k=>[k,fn(charges[k])]),
    ["jerseyCount",Number(charges.jerseyCount)],["umpireGames",Number(charges.umpireGames)]]);
  function encode(p){
    return {charges:convert(p.charges,cents),notes:p.notes||"",
      customFees:p.customFees.map(({id,label,amount})=>({id,label,amount:cents(amount)})),
      players:p.players.map(({playerId,name,number,included,adjustment,duesOverride,notes})=>({
        playerId,name,number,included,adjustment:cents(adjustment),duesOverride:duesOverride==null?null:cents(duesOverride),notes:notes||""}))};
  }
  function allocate(p){
    const data=encode(p),c=data.charges;
    if(![c.umpireGames,c.jerseyCount].every(x=>Number.isInteger(x)&&x>=0&&x<=10000))throw Error("Check quantities.");
    const budget=c.leagueFees+c.playoffFees+c.umpireRate*c.umpireGames+c.jerseyPrice*c.jerseyCount+
      data.customFees.reduce((n,f)=>n+f.amount,0);
    const ids=p.players.filter(x=>x.included).map(x=>x.playerId).sort();
    const split=new Map(ids.map((key,i)=>[key,Math.floor(budget/ids.length)+Number(i<budget%ids.length)]));
    return p.players.map(player=>{
      const base=split.get(player.playerId)||0;
      if(player.duesOverride!=null)check(player.included&&typeof player.duesOverride==="number"&&cents(player.duesOverride)>=0);
      return {...player,base:base/100,adjustment:player.duesOverride==null?player.adjustment:(cents(player.duesOverride)-base)/100};
    });
  }
  // Only the existing single 2027 Finance row. Never recreate a missing plan.
  const same=(a,b)=>JSON.stringify(a,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v)===JSON.stringify(b,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v)
  function check(ok){if(!ok)throw Error("Refresh and reconcile the 2027 plan before saving.")}
  function projection(row){
    check(row?.season===2027&&row.id&&row.updated_at&&Array.isArray(row.players)&&Array.isArray(row.transactions)&&Array.isArray(row.expense_payments)&&Array.isArray(row.custom_fees))
    const plan={season:"2027",revision:row.updated_at,exact:true,charges:normalizeFinanceCharges(row.charges),
      customFees:row.custom_fees,notes:row.notes||"",players:row.players.map(x=>({...x,adjustment:x.adjustment??0,paid:x.paid??0})),
      expensePayments:row.expense_payments,transactions:row.transactions}
    check(new Set(plan.players.map(p=>p.playerId)).size===plan.players.length)
    for(const p of plan.players)check(p.playerId&&p.name&&typeof p.included==="boolean"&&cents(p.paid)>=0)
    allocate(plan)
    return plan
  }
  function changes(row,operation,d){
    const p=projection(row), players=structuredClone(row.players),tx=structuredClone(row.transactions)
    if(operation==="plan"){
      check(d.players.length===players.length&&new Set(d.players.map(x=>x.playerId)).size===players.length)
      const charges={...row.charges,...convert(d.charges,v=>v/100)}
      const updated=players.map(r=>{
        const x=d.players.find(i=>i.playerId===r.playerId)
        check(x&&typeof x.included==="boolean"&&Number.isSafeInteger(x.adjustment))
        const next={...r,...(cents(r.adjustment??0)!==x.adjustment?{adjustment:x.adjustment/100}:{}),included:x.included,...((r.notes||"")!==x.notes?{notes:x.notes}:{})}
        if(x.duesOverride==null)delete next.duesOverride
        else {
          check(x.included&&Number.isSafeInteger(x.duesOverride)&&x.duesOverride>=cents(r.paid))
          next.duesOverride=x.duesOverride/100
        }
        return next
      })
      const out={players:updated,charges,notes:d.notes,custom_fees:d.customFees.map(x=>({...row.custom_fees.find(c=>c.id===x.id),...x,amount:x.amount/100}))}
      const calc=allocate(projection({...row,...out}))
      // Keep the old read-only breakdown accurate after a new split.
      calc.forEach((x,i)=>{if(x.duesOverride!=null)updated[i].adjustment=x.adjustment})
      check(calc.every(x=>cents(x.base)+cents(x.adjustment)>=Math.max(0,cents(x.paid))))
      return out
    }
    const id=crypto.randomUUID()
    if(operation==="void"){
      const rows=tx.filter(x=>x.id===d.target)
      check(rows.length&&d.reason?.trim()&&rows.every(x=>x.club27&&!x.target&&!x.voided))
      for(const x of rows){
        if(x.type==="player-payment"){
          const r=players.find(r=>r.playerId===x.playerId)
          check(r&&cents(r.paid)>=cents(x.amount))
          r.paid=(cents(r.paid)-cents(x.amount))/100
        }
        x.voided=true;x.reason=d.reason
      }
      tx.push({id,club27:true,date:new Date().toISOString().slice(0,10),target:d.target,type:"Reversal",label:d.reason,amount:0})
    }else{
      check(["payment","contribution","expense"].includes(operation)&&/^2027-\d\d-\d\d$/.test(d.date)&&new Date(d.date).toISOString().slice(0,10)===d.date&&Number.isSafeInteger(d.amount)&&d.amount>0)
      const person=players.find(r=>r.playerId===d.playerId)
      check(operation==="expense"?!!d.payee?.trim():!!person)
      if(d.replaces){
        const corrected=tx.filter(x=>x.id===d.replaces)
        check(corrected.length&&corrected.every(x=>x.club27&&x.voided&&!x.corrected&&x.operation===operation))
        corrected.forEach(x=>x.corrected=id)
      }
      const line={...d,id,club27:true,operation,playerName:person?.name||""}
      if(operation==="payment"){
        const r=allocate(p).find(r=>r.playerId===person.playerId)
        const due=Math.max(0,cents(r.base)+cents(r.adjustment)-cents(r.paid))
        check(r.included&&due>0&&(d.amount<=due||d.split===true))
        const paid=Math.min(due,d.amount)
        person.paid=(cents(r.paid)+paid)/100
        tx.push({...line,type:"player-payment",amount:paid/100})
        if(d.amount>paid)tx.push({...line,type:"player-contribution",amount:(d.amount-paid)/100,kind:"cash"})
      }else tx.push({...line,type:operation==="expense"?"team-expense":"player-contribution",amount:d.amount/100})
    }
    return {players,transactions:tx}
  }
  function session(){
    let saved,identity,revoked=false,revision
    const client=window.ScorebookSupabaseStorage.getClient()
    const key="oakmont:club27:pending"
    async function call(cmd){
      check(enabled&&navigator.onLine&&!revoked)
      const u=await client.auth.getUser()
      check(!u.error&&u.data.user?.id&&(!identity||identity===u.data.user.id))
      identity=u.data.user.id
      check(!revoked)
      const r=await client.rpc("club27_finance",{cmd})
      check(!revoked&&!r.error&&Array.isArray(r.data?.members)&&Number.isInteger(r.data.rev)&&(!cmd.request||cmd.request===r.data.request))
      return r.data
    }
    function load(r){
      const plan=projection(r.row)
      check(r.members.every(x=>plan.players.some(p=>p.playerId===x.id)))
      saved=structuredClone(r.row);revision=r.rev
      return {plans:[plan],roster:r.members.map(x=>({playerId:x.id,name:x.name,number:x.number}))}
    }
    const exclusive=fn=>navigator.locks.request('oakmont-club27-save',fn)
    return {read:()=>exclusive(async()=>{
      const request=localStorage.getItem(key)
      const r=await call(request?{op:"resolve",request}:{op:"read"})
      const result=load(r)
      if(request){
        check(["confirmed","cancelled"].includes(r.status))
        result.notice=r.status==="confirmed"?"Previous save confirmed. Review before adding another.":"Previous change was not applied. Review before re-entering."
        localStorage.removeItem(key)
      }
      return result
    }),close(){revoked=true;saved=null},save:(plan,op,d)=>exclusive(async()=>{
      check(!localStorage.getItem(key)&&saved&&plan.season==="2027"&&saved.updated_at===plan.revision)
      const before=saved,patch=JSON.parse(JSON.stringify(changes(before,op,d)))
      const request=crypto.randomUUID()
      localStorage.setItem(key,request)
      saved=null
      const res=await call({op:"save",overrideVersion:1,request,patch,id:before.id,version:before.updated_at,roster:revision})
      check(res.status==="confirmed"&&res.row.updated_at!==before.updated_at)
      const fresh=await call({op:"read"})
      check(same(fresh.row,{...before,...patch,updated_at:res.row.updated_at}))
      const result=load(fresh)
      localStorage.removeItem(key)
      return result
    })}
  }
  return {enabled,cents,allocate,encode,session}
})();