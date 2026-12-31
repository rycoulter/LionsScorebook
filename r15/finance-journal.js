// QA only. Keep this adapter outside the scorebook state, sync queue and offline caches.
window.FinanceJournal=(()=>{
  const cfg=window.ScorebookSupabase;
  const enabled=cfg?.environment==="qa"&&cfg.url==="https://unconfigured.invalid"&&(location.origin==="https://disabled.invalid"&&location.pathname.startsWith("/jan15-isolated/"));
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
      players:p.players.map(({playerId,name,number,included,adjustment,notes})=>({
        playerId,name,number,included,adjustment:cents(adjustment),notes:notes||""}))};
  }
  function allocate(p){
    const data=encode(p),c=data.charges;
    if(![c.umpireGames,c.jerseyCount].every(x=>Number.isInteger(x)&&x>=0&&x<=10000))throw Error("Check quantities.");
    const budget=c.leagueFees+c.playoffFees+c.umpireRate*c.umpireGames+c.jerseyPrice*c.jerseyCount+
      data.customFees.reduce((n,f)=>n+f.amount,0);
    const ids=p.players.filter(x=>x.included).map(x=>x.playerId).sort();
    const split=new Map(ids.map((key,i)=>[key,Math.floor(budget/ids.length)+Number(i<budget%ids.length)]));
    return p.players.map(player=>({...player,base:(split.get(player.playerId)||0)/100}));
  }
  function decode({season,revision,frozen,plan,activity}){
    const voids=new Map(activity.filter(t=>t.reverses).map(t=>[t.reverses,t]));
    const corrected=new Map(activity.filter(t=>t.replaces).map(t=>[t.replaces,t.request_id]));
    const players=plan.players.map(p=>({...p,adjustment:p.adjustment/100,base:p.base/100,paid:0}));
    const transactions=[];
    for(const t of activity){
      const a=t.payload,owner=players.find(p=>p.playerId===t.player_id),cancel=voids.get(t.request_id);
      const common={id:t.request_id,date:a.date,method:a.method,label:a.label,notes:a.notes,category:a.category,
        playerId:t.player_id,playerName:owner?.name,payee:a.payee,operation:t.action,split:!!(t.dues&&t.cash_extra),
        voided:!!cancel,reason:cancel?.payload.reason,corrected:corrected.get(t.request_id),replaces:t.replaces};
      if(t.reverses){
        transactions.push({...common,date:t.recorded_at.slice(0,10),type:"Reversal",target:t.reverses,label:a.reason,amount:0});
        continue;
      }
      if(t.dues){
        if(!cancel)owner.paid=(cents(owner.paid)+t.dues)/100;
        transactions.push({...common,type:"player-payment",amount:t.dues/100});
      }
      if(t.cash_extra||t.purchase)transactions.push({...common,type:"player-contribution",kind:t.purchase?"purchase":"cash",amount:(t.cash_extra+t.purchase)/100});
      if(t.expense)transactions.push({...common,type:"team-expense",amount:t.expense/100});
    }
    const out={season:String(season),revision,frozen,exact:true,charges:convert(plan.charges,n=>Number(n)/100),
      customFees:plan.customFees.map(f=>({...f,amount:f.amount/100})),notes:plan.notes||"",players,transactions,expensePayments:[]};
    if(allocate(out).some((p,i)=>p.base!==players[i].base))throw Error("Unexpected allocation. Reconcile before editing.");
    return out;
  }
  function blank(season){
    return {season,revision:0,exact:true,charges:defaultFinanceCharges(),notes:"",players:[],transactions:[],expensePayments:[],customFees:[]};
  }
  async function call(name,params={}){
    if(!enabled||!navigator.onLine)throw Error("Connect to QA.");
    const client=cfg.getClient();
    const {data,error}=await client.rpc("finance020_"+name,params).abortSignal(AbortSignal.timeout(18000));
    if(error){
      if(error.code==="42501")throw Error("Administrator session expired.");
      if(error.code==="P0001")throw Error(error.message);
      throw Error("QA did not confirm this operation. Refresh to reconcile.");
    }
    return {plans:data.plans.map(decode),roster:data.roster};
  }
  // A retry reuses the same UUID. A different operation must first refresh the season.
  function session(){
    let pending;
    return {
      async read(){const data=await call("read");pending=null;return data},
      async save(plan,operation,details){
        const request={y:Number(plan.season),expected:plan.revision,operation,details};
        const signature=JSON.stringify(request);
        if(pending&&pending.signature!==signature)throw Error("Refresh to reconcile the previous request before changing it.");
        pending??={signature,token:crypto.randomUUID()};
        try{
          const data=await call("save",{...request,token:pending.token});
          pending=null;return data;
        }catch(error){
          if(!/did not confirm|timeout|abort|network|fetch/i.test(error.message))pending=null;
          throw error;
        }
      }
    };
  }
  return {enabled,cents,allocate,encode,decode,blank,session};
})();
