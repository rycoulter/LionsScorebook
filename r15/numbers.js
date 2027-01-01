function oakNumbers(host){
 const games=statsGamesForSeason('2026','all')
 if(!host||games.length!==28||!games.every(g=>g.scorebook26&&g.status==='final'))return
 const marks=games.flatMap(g=>sprayEventsForGame(g).map(({event:e})=>({result:e.result,...e.spray})))
 const final=games.filter(g=>['2026-07-19','2026-07-25'].includes(g.date))
 if(final.length!==3||marks.length!==384)return
 const rows=rosterStatPlayerRows().map(player=>({player,hit:statsForPlayerInGames(player.id,final),gp:gamesPlayedForPlayerInGames(player.id,final),spotlightGameCount:3}))
 const star=playerSpotlightSelection(rows).row,hot=hotBatRows(rows)
 if(!star||hot.length!==3)return
 const line=star.hit,rate=(n,ok)=>formatNullableRate(n,ok),name=r=>escapeHtml(r.player.name)
 const cells=pairs=>'<dl>'+pairs.map(([n,v])=>'<div><dt>'+n+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
 const h=teamStats('2026','all'),p=teamPitchingStats('2026','all')
 const records=host.querySelector('.wc-record')
 records.insertAdjacentHTML('beforeend',cells([['Hits',h.h],['At bats',h.ab],['Strikeouts pitched',p.k],['Innings pitched',Math.floor(p.outs/3)+'.'+p.outs%3]])+'<div class="coverage">Team scores include all 28 finals. Listed players have batting records in 28 games and pitching records in 27. The July 25 road game at Pittsburgh D2 has no listed pitching line.</div>')
 const counts=[0,0,0,0],colors=['#6eeac1','#ff8580','#ffdc76','#bbadff']
 const dots=marks.map(({x,y,result})=>{
 const kind=result==='SAC'?2:eventRules[result]?.hit?0:eventRules[result]?.out?1:3
 counts[kind]++
 return '<g transform="translate('+x+' '+y+')" stroke="'+colors[kind]+'" stroke-width=".34" fill="'+colors[kind]+'">'+['<circle r=".52"/>','<path d="M-.45 -.45L.45 .45M-.45 .45L.45 -.45"/>','<path d="M0 -.7L.65 .5H-.65Z"/>','<path d="M0 -.8L.65 0L0 .8L-.65 0Z"/>'][kind]+'</g>'
 }).join('')
 const field=document.createElement('div')
 sprayField.paint(field,marks,'heat',true)
 const heat=field.querySelector('canvas')
 heat.className='heat26'
 heat.setAttribute('aria-hidden','true')
 const coverage=games.filter(g=>sprayEventsForGame(g).length).length
 records.insertAdjacentHTML('afterend','<p>Over the last three games, the Lions faced the Eagles, the Ducks and Pittsburgh D2. Hot Bats weighs production at the plate and on the bases, so batting average alone doesn’t decide the order.</p>'+
 '<section class="wc-record spotlight"><small>Player Spotlight · July 19–25, 2026</small><h3>#'+escapeHtml(String(star.player.number))+' '+name(star)+'</h3>'+cells([['H–AB',line.h+'–'+line.ab],['OBP',rate(line.obp,line.pa>0)],['RBI',line.rbi],['SB',line.sb]])+
 '<h3>Hot Bats</h3><table><thead><tr><th>Player</th><th>AVG</th><th>OPS</th><th>RBI</th></tr></thead><tbody>'+hot.map(r=>'<tr><td>'+name(r)+'</td><td>'+rate(r.hit.avg,r.hit.ab>0)+'</td><td>'+rate(r.hit.ops,r.hit.pa>0)+'</td><td>'+r.hit.rbi+'</td></tr>').join('')+'</tbody></table></section>'+
 '<p>Where did the Lions put the ball in play? Look for the busiest spots on the heatmap, then switch to the spray chart to see which balls got through for hits.</p>'+
 '<section class="wc-record contact"><small>2026 · '+marks.length+' tracked balls in '+coverage+' of 28 games</small><h3>Where the ball went</h3><div class="modes"><button type="button" aria-pressed="true">Heatmap</button><button type="button" aria-pressed="false">Spray chart</button></div>'+
 '<div class="field26"><img src="assets/branding/oakmont-field-v6-legacy-compatible.svg" alt="Baseball field"><svg hidden aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">'+dots+'</svg></div>'+
 '<div aria-live="polite"><div class="legend26"><strong>Contact density · '+marks.length+' tracked</strong><span class="sf-low">Low</span><span class="sf-mid">Moderate</span><span class="sf-high">High</span></div><div class="legend26" hidden>'+counts.map((n,i)=>'<span style="color:'+colors[i]+'">'+['●','×','▲','◆'][i]+' '+n+' '+['hits','outs','sacrifices','other'][i]+'</span>').join('')+'</div></section><p>On the Stats page, you can narrow the view to one hitter or a single game.</p>')
 host.querySelector(".field26 svg").before(heat)
 oakToggle(host)
}
function oakToggle(host){
 const buttons=host.querySelectorAll('.modes button')
 buttons.forEach((b,i)=>b.onclick=()=>{
  buttons.forEach((v,k)=>v.setAttribute('aria-pressed',String(i===k)))
  for(const sel of ['.field26 .heat26,.field26 svg','.legend26'])host.querySelectorAll(sel).forEach((v,k)=>v.toggleAttribute('hidden',i!==k))
 })
}
