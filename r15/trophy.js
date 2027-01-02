window.LionsTrophy=(()=>{
 const rules={"Games": [50, 100, 150, 200], "Hits": [25, 50, 100, 150, 200], "Runs": [50, 100, 150], "RBI": [50, 100, 150], "Doubles": [20, 40, 60], "Triples": [5, 10, 15, 20], "Home-runs": [5, 10, 15, 20], "Stolen-bases": [25, 50, 75, 100], "Walks": [25, 50, 75, 100], "Appearances": [20, 40, 60], "Starts": [10, 20, 30], "Innings": [50, 100, 150, 200], "Strikeouts": [25, 50, 100, 150, 200], "Wins": [5, 10, 15, 20], "Complete-games": [5, 10, 15, 20], "Saves": [3, 5, 10, 15], "Shutouts": [3, 5, 10, 15]}
 const label=k=>k.replaceAll('-',' ')
 function markup(v){
  const years=Array.isArray(v.years)?[...new Set(v.years)].filter(y=>Number.isInteger(y)&&y>=2019&&y<=2027).sort():[]
  const cups=new Map(years.map(year=>[year+'AA',{year,division:'AA'}]))
  for(const c of Array.isArray(v.championships)?v.championships:[]){
   if(c&&Number.isInteger(c.year)&&c.year>=1900&&c.year<=2027&&['A','AA'].includes(c.division))cups.set(c.year+c.division,c)
  }
  const cards=[...cups.values()].sort((a,b)=>b.year-a.year||a.division.localeCompare(b.division)).map(c=>'<div class="cupCard"><img alt="" src="/club434/case/NABA-AA-Champion.png"><div><strong>'+c.year+'</strong>NABA '+c.division+' Champion</div></div>').join('')
  const groups=[0,1].map(p=>{
   const rows=Object.keys(rules).slice(p?9:0,p?17:9).map(k=>{
    const m=v.medals?.[k]
    if(!Array.isArray(m?.items)||(m.total!==null&&!Number.isSafeInteger(m.total)))return ''
    const levels=rules[k].filter(n=>m.total===null?m.items.some(i=>['owner','automatic'].includes(i.basis)&&i.tier===n):n*(k==='Innings'?3:1)<=m.total&&m.items.some(i=>i.tier===n))
    if(!levels.length)return ''
    const n=levels.at(-1)
    return '<button type="button" data-art="'+k+'-'+n+'" data-steps="'+levels.join(' · ')+'"><img width="80" height="80" src="/club434/case/Badges/'+k+'-'+n+'.png" alt=""><span>'+n+' '+label(k)+'</span></button>'
   }).join('')
   return rows?'<h3>'+(p?'Pitching':'Batting')+'</h3><div class="case-grid">'+rows+'</div>':''
  }).join('')
  if(!groups&&!cards)return ''
  return '<details class="career-case"><summary>Trophy Case</summary>'+(cards?'<h3>Championships</h3><div class="cupGrid">'+cards+'</div>':'')+groups+'<dialog aria-labelledby="case-heading"><button type="button" class="dismiss">Close</button><img alt=""><h3 id="case-heading"></h3><p></p></dialog></details>'
 }
 function bind(panel){
  const dlg=panel?.querySelector('.career-case dialog')
  if(!dlg)return
  dlg.querySelector('.dismiss').onclick=()=>dlg.close()
  for(const b of panel.querySelectorAll('button[data-art]'))b.onclick=()=>{
   dlg.querySelector('img').src='/club434/case/Detail/'+b.dataset.art+'.png'
   dlg.querySelector('h3').textContent=b.textContent
   dlg.querySelector('p').textContent='Verified levels · '+b.dataset.steps
   dlg.showModal()
  }
 }
 return {markup,bind}
})()