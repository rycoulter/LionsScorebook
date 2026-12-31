// D04.2 — no retained references to mutable records.
export function readGames(){
 if(!isAdminMode()||accessMode!=="admin"||!supabaseAdminEmail)return [];
 return state.games.filter(g=>g.id).map(source=>{
  // Some legacy statistical readers normalize fields in place.
  const g=structuredClone(source);
  const year=String(g.date||'').slice(0,4), name=g.opponent||'Opponent TBD';
  const final=Boolean(g.opponent?.trim())&&!g.cancelledAt&&!g.canceledAt&&hasFinalScore(g)&&!['active','scheduled','rescheduled','postponed','canceled','cancelled','in-progress','incomplete'].includes(g.status);
  const brand=MatchupImages.teamBrand(name,'opponent',2027);
  const rows=['lions','opponent'].map(key=>{
   if(!final)return [];
   const team=boxScoreTeams(g).find(t=>t.key===key), line=boxScoreLineForTeam(g,team,boxScoreInnings(g));
   const edit=boxScoreLineEditForTeam(g,key)||{},known=v=>/^\d+$/.test(String(v));
   // Match Build 398 public-box-score.js lineTable for committed manual records.
   const bat=g.manualRecord?.stats?.[key]?.bat;
   const h=known(edit.hits)?line.hits:bat?.length
    ? (bat.every(r=>known(r.values?.h))?bat.reduce((sum,r)=>sum+Number(r.values.h),0):'—')
    : boxScoreBattingEvents(g,team).length?line.hits:'—';
   const e=known(edit.errors)||line.errors||(g.events||[]).some(a=>a.scope===(key==='lions'?'defense':'offense')&&a.errorOnPlay===false);
   return [known(edit.runs??edit.totalRuns)?line.runs:Number(g.score[key]),h,e?line.errors:'—'];
  });
  return {id:JSON.stringify([year,g.id]),revision:g.manualRecord?.commitId||g.updatedAt||'',year,date:g.date,time:g.time,venue:g.location,
   side:lionsSide(g),final,rows,name,short:brand.shortName,brandKey:brand.key,mark:brand.key==='d2'?'assets/branding/2027/opponents/D2/d2-monogram.png':brand.key?brand.logo:'',
   color:brand.key?brand.atmosphere:'#617489',status:final?'Final':gameIsPostponed(g)?'Postponed':gameIsFinal(g)?'Incomplete':g.status||'Unknown'};
 });
}
