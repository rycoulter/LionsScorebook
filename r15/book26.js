const book26=(()=>{
 let started=false
 function clock(on){
  if(on!==true||started)return false
  started=true
  return true
 }
 function season(games,phase){
  const played=games.some(g=>/^2027-/.test(g.date)&&['active','live','in-progress','final','completed'].includes(g.status))
  return started||played||(phase?.yr===2027&&['regular','completed'].includes(phase.phase))?'2027':'2026'
 }
 const keys={"bat": ["ab", "bb", "cs", "doubles", "dp", "errors", "fc", "fo", "go", "h", "hbp", "hr", "k", "lo", "po", "rbi", "rispAB", "rispH", "roe", "runs", "sac", "sb", "singles", "triples"], "pitch": ["batters", "decision", "earnedRuns", "outs", "sv", "balls", "strikes", "pitches", "h", "hr", "bb", "k", "hbp", "runs"]}
 function load(game,line,players){
  const need=v=>{if(!v)throw Error('Scorebook data unavailable')}
  const number=n=>Number.isSafeInteger(n)&&n>=0&&n<=999
  const point=(x,y)=>[x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
  for(const kind of ['bat','pitch']){
   const edits={}
   for(const [id,[values,marks]] of Object.entries(line[kind])){
    need(players.has(id)&&values.length===keys[kind].length)
    const stats={}
    keys[kind].forEach((k,i)=>{
     const v=values[i]
     if(v===null){need(['rispAB','rispH','sv'].includes(k));return}
     need(k==='decision'?['win','loss','noDecision',''].includes(v):number(v))
     stats[k]=v
    })
    edits[id]={playerId:id,gameId:game.id,stats,sprays:marks.map(([x,y,result],i)=>{
     need(kind==='bat'&&point(x,y)&&['1B','2B','3B','HR','FO','GO','LO','SAC'].includes(result))
     return {x,y,result,id:game.id+'-'+id+'-'+i}
    })}
   }
   game[kind==='bat'?'hittingStatEdits':'pitchingStatEdits']=edits
  }
  game.events=line.plays.map(([scope,playerId,pitcherId,result,inning,outsBefore,outsAfter,rbi,runs,hasRISP,errorOnPlay,x,y,steps,pitches],i)=>{
   const bat=scope==='offense'
   need((bat||scope==='defense')&&players.has(bat?playerId:pitcherId)&&[inning,outsBefore,outsAfter,rbi,runs].every(number))
   need(bat?(!game.hittingStatEdits[playerId]||result==='creditOnly'):!game.pitchingStatEdits[pitcherId])
   need(['GO','K','FO','1B','BB','SB','2B','ROE','FC','SAC','3B','PO','creditOnly'].includes(result))
   const runnerAdvancements=(steps||[]).map(([runnerId,from,to,out,remove])=>{
    need(!bat||players.has(runnerId)&&!game.hittingStatEdits[runnerId])
    return {runnerId,from,to,out,remove}
   })
   return {id:game.id+'-event-'+i,gameId:game.id,scope,playerId,pitcherId,result,inning,outsBefore,outsAfter,rbi,runs,hasRISP,errorOnPlay,
    spray:bat&&point(x,y)?{x,y,zone:sprayZone(x,y)}:null,runnerAdvancements,
    pitches:(pitches||[]).map(([id,type])=>{need(players.has(id)&&!game.pitchingStatEdits[id]);return {pitcherId:id,type}})}
  })
  game.scorebook26=true
  game.publicDetailsHeld=false
 }
 return {load,clock,season}
})()
