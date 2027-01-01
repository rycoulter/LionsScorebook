// Historical NABA IDs have no implied relationship to roster or account IDs.
const lionsLeaders = (() => {
  const note = '<p class="historyNote">* NABA’s available Lions statistics begin in 2019.</p>';
  const callout = `<div class="archiveLink"><div><h2>Lions All Time Leaders</h2>
    <p>Career and single-season Top 10</p>${note}</div>
    <button data-stat-tab="leaders">Explore Lions All Time Leaders →</button></div>`;
  if (typeof lionsArchive === 'undefined') {
    return {callout,mount(content){
      content.innerHTML=`<section class="la"><h2>Lions All Time Leaders</h2>${note}
        <p role="status">The archive is unavailable. Please reload when connected.</p></section>`;
    }};
  }
  const metrics = {
    Batting: {H:'Hits',AVG:'Batting average',RBI:'Runs batted in',HR:'Home runs','2B':'Doubles','3B':'Triples',SB:'Stolen bases',R:'Runs',BB:'Walks',G:'Games played'},
    Pitching: {SO:'Strikeouts',W:'Wins',INN:'Innings pitched',SV:'Saves',CG:'Complete games',GS:'Starts',ERA:'ERA',WHIP:'WHIP'}
  };
  const columns = {
    Batting:'AB H RBI AVG HR SB G PA R 2B 3B BB SO HBP SacB SacF CS OBP SLG OPS',
    Pitching:'INN SO W ERA WHIP G GS CG SV L H ER BB BF R HR HBP IBB BK SHO SVO PC OBA'
  };
  const years = Array.from({length:8},(_,i)=>2019+i);
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const name = x => escape(x.Name.split(', ').reverse().join(' '));
  const uid = x => x.ID+'-'+(x.Year||'');
  const rateKey=k=>k==='ERA'||k==='WHIP';
  const minOuts=p=>p==='career'?75:42;
  function rate(x,k){
    const ip=/^(0|[1-9]\d*)(?:\.([012]))?$/.exec(String(x?.INN??'').trim());
    if(!ip)return null;
    const outs=3*Number(ip[1])+Number(ip[2]||0);
    if(!Number.isSafeInteger(outs)||!outs)return null;
    const inputs=(k==='ERA'?[x.ER]:[x.H,x.BB]).map(v=>String(v??'').trim());
    if(inputs.some(v=>!/^\d+$/.test(v)))return null;
    const n=inputs.reduce((a,v)=>a+BigInt(v),0n)*(k==='ERA'?21n:3n),d=BigInt(outs);
    const hundredths=(200n*n+d)/(2n*d);
    return {n,d,outs,text:String(hundredths/100n)+'.'+String(hundredths%100n).padStart(2,'0')};
  }
  function compareRate(a,b,k){
    const x=rate(a,k),y=rate(b,k),diff=x.n*y.d-y.n*x.d;
    return diff<0n?-1:diff>0n?1:0;
  }
  const stat = (x,k) => rateKey(k)?rate(x,k)?.text??'—':k==='AVG' ? average(x) : escape(x?.[k]?.trim() || '—');
  const rows = (d,scope='career') => lionsArchive[d+'-'+scope];
  const people = new Map();
  for(const d of Object.keys(metrics)) for(const scope of ['career','regular','playoffs']){
    for(const x of rows(d,scope)) if(!people.has(x.ID)) people.set(x.ID,x);
  }
  function value(x,k){
    if(rateKey(k)){const r=rate(x,k);return r?Number(r.n)/r.outs:0}
    if(k==="AVG") return validRatio(x)?x.H/x.AB:0;
    const raw = x?.[k]?.trim();
    if(!raw) return 0;
    if(k!=='INN') return Number(raw);
    const [whole,outs='0'] = raw.split('.');
    return Number(whole)*3+Number(outs);
  }
  const minimum = period => period==='career'?100:40;
  function validRatio(x){
    return /^\d+$/.test(x?.H?.trim()) && /^\d+$/.test(x?.AB?.trim()) && +x.AB>0;
  }
  function average(x){
    if(!validRatio(x)) return '—';
    const published=x.AVG?.trim();
    return /^(?:0?|1)\.\d{3}$/.test(published)?published:(x.H/x.AB).toFixed(3).replace(/^0/,'');
  }
  function records(d,k,period){
    const eligible=x=>rateKey(k)?rate(x,k)?.outs>=minOuts(period):k==='AVG'?validRatio(x)&&+x.AB>=minimum(period):value(x,k)>0;
    const compare=(a,b)=>rateKey(k)?compareRate(a,b,k):k==='AVG'?b.H*a.AB-a.H*b.AB:value(b,k)-value(a,k);
    const data=rows(d,period==='career'?'career':'regular')
      .filter(x=>period==='career'||period==='single'||String(x.Year)===period)
      .sort((a,b)=>Number(eligible(b))-Number(eligible(a))||(eligible(a)?compare(a,b):0)
        ||a.Name.localeCompare(b.Name)||(a.Year||0)-(b.Year||0));
    let place;
    return data.map((x,i)=>{
      if(!eligible(x)) return x;
      const same=t=>t&&eligible(t)&&compare(t,x)===0;
      if(!same(data[i-1])) place=i+1;
      return {...x,rank:place,tied:place!==i+1||!!same(data[i+1])};
    });
  }
  const rank=(d,k,p)=>records(d,k,p).filter(x=>x.rank);
  const annual = (d,id,scope='regular') => rows(d,scope).filter(x=>x.ID===id).sort((a,b)=>a.Year-b.Year);
  function span(d,x){
    if(x.Year) return x.Year+' season';
    const a=annual(d,x.ID);
    if(!a.length) return 'No annual line';
    return a.length===1?a[0].Year+' season':a[0].Year+'–'+a.at(-1).Year+' · '+a.length+' seasons';
  }
  const link = (key,text) => `<a href="${escape(lionsArchive.sources[key])}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const switches = (field,keys,current) => `<div class="switch">${keys.map(k=>
    `<button data-${field}="${k}" aria-pressed="${k===current}">${k}</button>`).join('')}</div>`;
  const select = (field,label,options,current) => `<select data-${field} aria-label="${label}">${Object.entries(options)
    .map(([k,t])=>`<option value="${k}" ${k===current?'selected':''}>${t}</option>`).join('')}</select>`;
  const disciplines = Object.keys(metrics);
  let board='Batting',metric='H',period='career',query='',pick='',outside='',chart,trend,scope,highlight;
  function leaders(){ return rank(board,metric,period).filter(x=>x.rank<=10); }
  function open(x,external=false){
    pick=x&&!external?uid(x):'';
    outside=external?uid(x):'';
    chart=board;
    trend=metric;
    scope='regular';
    highlight=x?.Year;
  }
  open(null);
  function featured(x){
    const d=board,k=metric,line=x,avg=k==='AVG';
    const label=period==='career'?'Career':'Single Season';
    const pos=x.rank?(x.tied?'Tied ':'')+'#'+x.rank+' '+label:avg||rateKey(k)?'Unqualified':'Unranked';
    const support=d==='Pitching'?['INN','W','SO','ERA']:avg?['H','AB','RBI']:['H','AVG','RBI','SB'];
    return `<div class="career"><div class="portrait"><img alt="" src="assets/branding/2027/lions-head.svg">
      <div class="split"><small class="tag">${x.Year||'Career'} · ${d}</small><span class="miniRank">${pos}</span></div>
      <div class="big">${stat(line,k)}</div><small>${metrics[d][k]} · Regular season</small>
      <h2>${name(x)}</h2><div class="muted">${span(d,x)}${avg?' · '+minimum(period)+' AB minimum':''}</div></div>
      <div class="figures">${support.filter(t=>t!==k).slice(0,3).map(t=>`<div><div class="number">${stat(line,t)}</div><small>${t}</small></div>`).join('')}</div>
      <button class="jump" data-jump>View ${name(x).split(' ')[0]}’s ${x.Year?x.Year+' season':'seasons'} →</button></div>`;
  }
  function detail(x){
    const post=scope==='playoffs',a=annual(chart,x.ID,scope),total=rows(chart).find(z=>z.ID===x.ID);
    const cols=[...new Set([trend,...columns[chart].split(' ')])];
    const max=Math.max(1,...a.map(t=>value(t,trend)));
    const bars=(post?[2023,2026]:years).map(y=>{
      const t=a.find(r=>r.Year===y),v=value(t,trend),missing=stat(t,trend)==='—';
      return `<button data-year="${y}" ${missing?'disabled':''} aria-pressed="${highlight===y}" aria-label="${y} · ${missing?'unavailable':stat(t,trend)} ${metrics[chart][trend]}" class="${v===max?'peak':''}">
        <b>${stat(t,trend)}</b><i style="height:${1+80*v/max}px"></i>${y}</button>`;
    }).join('');
    const table=`<div class="chart">${bars}</div>
      <div class="scroll" tabindex="0" role="region" aria-label="Year-by-year statistics"><table>
      <thead><tr><th>Season</th>${cols.map(k=>'<th>'+k+'</th>').join('')}</tr></thead>
      <tbody>${a.concat(period==='career'&&!post&&total?[total]:[]).map(r=>`<tr data-line="${r.Year||'total'}" class="${!r.Year?'sum':highlight===r.Year?'active':''}">
        <td>${r.Year?link(chart+'-Summer_'+r.Year+'-'+scope+'-1',r.Year):'Total'}</td>
        ${cols.map(k=>`<td class="${k===trend?'hot':''}">${stat(r,k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p>Choose a bar to highlight a season. Scroll for more stats ↔ · Year links open NABA.</p>`;
    return `<section class="detail" tabindex="-1" aria-label="${name(x)} year by year">
      <h3>${name(x)} <span> / Year by year</span></h3>
      <div class="split">${switches('chart',disciplines,chart)}${switches('scope',['Regular','Playoffs'],post?'Playoffs':'Regular')}
      ${select('trend','Performance chart metric',metrics[chart],trend)}</div>
      ${a.length?table:`<p>No ${chart.toLowerCase()} rows for ${name(x)} in this selection.</p>`}
      ${post?'<p>Playoff tables are available for 2023 and 2026 only.</p>':''}
      ${['748319','782741'].includes(x.ID)?'<p class="warning">2022 name check pending · two similar NABA entries remain separate.</p>':''}</section>`;
  }

  function mount(content){
    open(null);
    const root=document.createElement('section');
    root.className='la';
    content.append(root);
    root.innerHTML=`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="laTexture"><feTurbulence type="fractalNoise" baseFrequency=".52" numOctaves="4" stitchTiles="stitch"/></filter></svg>
      <div class="intro split"><div><small class="tag">Top 10 by category</small><h2>Lions All Time Leaders</h2>${note}</div>
      <button data-sources>2019–2026 · Sources ↓</button></div>
      <div class="tools"><div data-categories></div><div data-metrics></div>
      <div class="switch periods" role="group" aria-label="Record period"></div>
      <input type="search" aria-label="Find a player" placeholder="Search players…"><button data-reset>Reset</button></div>
      <div class="qual" role="status" hidden></div><div class="results" hidden></div><div class="layout"></div>
      <details><summary>Archive coverage &amp; sources</summary>
      <p>Rankings reflect available published statistics only. All ${people.size} NABA IDs are searchable regardless of roster membership. Earlier seasons are outside this archive.</p>
      <p>2019 has nine games in batting, 20 regular-season score entries and no pitching table. Postseason rows are separate, available only for 2023 and 2026. A dash means unavailable. Some seasons omit entire categories. Zeros are shown as published. Innings use baseball notation.</p>
      <p>Counting stats use positive counts only. AVG requires recorded hits (including zero) and at least 100 career or 40 season AB. Ties share rank, including all ties at tenth. Single-season records compare individual player-seasons. NABA IDs 748319 and 782741 remain separate pending review of reversed names.</p>
      <p>${['Batting-ALL-regular-1','Pitching-ALL-regular-1','Batting-Summer_2023-playoffs-1','Batting-Summer_2026-playoffs-1','2019 scores'].map((key,i)=>link(key,['Batting','Pitching','2023 playoffs','2026 playoffs','2019 scores'][i])).join(' · ')}</p></details>`;
    const find=s=>root.querySelector(s);
    const input=find('input');
    input.value=query;
    function controls(){
      find('[data-categories]').innerHTML=switches('discipline',disciplines,board);
      find('[data-metrics]').innerHTML=select('metric','Record category',metrics[board],metric);
      find('.periods').innerHTML=Object.entries({career:'Career',single:'Single Season'})
        .map(([v,t])=>`<button data-period="${v}" aria-pressed="${v===period}">${t}</button>`).join('');
    }
    function draw(){
      const all=records(board,metric,period),list=all.filter(x=>x.rank<=10);
      const selected=all.find(x=>uid(x)===(outside||pick)),focus=selected||list[0];
      const card=focus?featured(focus):'';
      const avg=metric==='AVG',qual=find('.qual');
      qual.hidden=!avg&&!rateKey(metric);
      qual.innerHTML=rateKey(metric)?`<div><small class="tag">Qualification</small> <strong>Minimum ${minOuts(period)/3} IP · ${period==='career'?'Career':'Single Season'}</strong></div>
        <div><strong>${all.filter(x=>x.rank).length} qualifying ${period==='career'?'players':'player-seasons'}</strong>
        <div>${metric==='ERA'?'Seven-inning ERA':'Hits + walks per inning'} · Lowest first · Exact ratios break rounding ties.</div></div>`:avg?`<div><small class="tag">Qualification</small> <strong>${period==='career'?'Minimum 100 career at-bats':'Minimum 40 at-bats in a single season'}</strong></div>
        <div><strong>${all.filter(x=>x.rank).length} qualifying ${period==='single'?'player-seasons · All seasons':'players · Career'}</strong>
        <div>Ranked by exact H ÷ AB. Only equal ratios tie. AVG displays to three decimals.</div></div>`:'';
      const expanded=selected?`<div class="inline">${card}</div>${detail(selected)}`:'';
      const q=query.trim().toLowerCase(),results=find('.results');
      const matches=all.filter(x=>x.ID===q||name(x).toLowerCase().includes(q)||x.Name.toLowerCase().includes(q));
      results.hidden=!q;
      results.innerHTML=q?`<div class="split"><small class="tag" role="status">Player archive · ${matches.length} matches</small><button data-clear>Clear search</button></div>
        <div class="hits">${matches.map(x=>`<button data-find="${uid(x)}" class="${selected&&uid(selected)===uid(x)?'active':''}">${name(x)}<span>${span(board,x)} · ${stat(x,metric)} ${metric}${avg?' · '+stat(x,'AB')+' AB'+(x.rank?'':' · Unqualified'):''} · ID ${x.ID}</span></button>`).join('')||'No matching players.'}</div>`:'';
      const info=board==='Pitching'?'Pitching starts in 2020.':'2019 batting covers nine games.';
      const title=period==='career'?'Career':'Single season';
      find('.layout').innerHTML=`<aside aria-live="polite">${card}<div class="coverage"><small class="tag">Archive coverage</small><p>Regular season · 2019–2026<br>${info} Earlier seasons are outside this archive. Rankings reflect available records only.</p></div></aside>
        <section class="board">${outside?`<div class="outside"><button class="entry" aria-expanded="true" data-clear><span class="first">★</span><strong>${name(selected)} · Archive</strong><span class="toggle">×</span></button>${expanded}</div>`:''}
        <div class="split"><h2 class="heading">${title} ${metrics[board][metric]}</h2><span class="muted">${list.length>10?'Top 10 + ties':list.length<10?list.length+' leaders':'Top 10'} · Regular season</span></div>
        ${list.length?`<div class="entry label"><span>RK</span><span>PLAYER</span><span></span><span>${metric}</span><span></span></div>`:`<div class="empty">${avg?'No players reached '+minimum(period)+' AB.':'No recorded leader for this selection.'} ${info}</div>`}
        ${list.map(x=>`<button class="entry" aria-expanded="${uid(x)===pick}" data-pick="${uid(x)}">
          <span class="rank ${x.rank===1?'first':''}">${x.rank}</span><span><strong>${name(x)}</strong><em>${span(board,x)}${rateKey(metric)?' · '+stat(x,'INN')+' IP':avg?' · '+x.H+' H / '+x.AB+' AB':''}</em></span>
          <span class="track"><i style="width:${rateKey(metric)?100*(11-x.rank)/10:100*value(x,metric)/(value(list[0],metric)||1)}%"></i></span>
          <span class="value">${stat(x,metric)}</span><span class="toggle">${uid(x)===pick?'−':'+'}</span></button>${uid(x)===pick?expanded:''}`).join('')}</section>`;
    }
    function jump(el){
      el.focus({preventScroll:true});
      el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    }
    input.oninput=()=>{query=input.value;if(outside)open(null);draw()};
    root.onchange=e=>{
      const {dataset:d,value:v}=e.target;
      if('trend' in d){trend=v;highlight=null;draw();find('[data-trend]').focus();return}
      if('metric' in d) metric=v;
      else return;
      open(null);draw();
    };
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const d=b.dataset;
      let target;
      if('sources' in d){find('details').open=true;jump(find('summary'));return}
      if('jump' in d){open(records(board,metric,period).find(x=>uid(x)===(pick||outside))||leaders()[0],!!outside);draw();jump(find('.detail'));return}
      if(d.year){
        highlight=highlight===+d.year?null:+d.year;
        root.querySelectorAll('[data-year]').forEach(t=>t.setAttribute('aria-pressed',+t.dataset.year===highlight));
        root.querySelectorAll('[data-line]').forEach(t=>t.classList.toggle('active',+t.dataset.line===highlight));
        return;
      }
      if(d.period){
        // Obsolete By Year actions return to the default archive scope.
        period=d.period==='single'?'single':'career';
        controls();open(null);target='[data-period="'+period+'"]';
      }else if(d.discipline || 'reset' in d){
        board=d.discipline||'Batting';metric=Object.keys(metrics[board])[0];
        if(!d.discipline){query=input.value='';period='career'}
        controls();open(null);target='[data-discipline="'+board+'"]';
      }else if(d.find){
        const match=records(board,metric,period).find(x=>uid(x)===d.find);
        open(match,!(match.rank<=10));draw();jump(find('.entry[aria-expanded=true]'));return;
      }else if('clear' in d){
        query=input.value='';if(outside)open(null);target='input';
      }else if(d.pick){
        open(d.pick===pick?null:leaders().find(x=>uid(x)===d.pick));target='[data-pick="'+d.pick+'"]';
      }else if(d.chart){
        chart=d.chart;trend=chart===board?metric:Object.keys(metrics[chart])[0];highlight=null;target='[data-chart="'+chart+'"]';
      }else if(d.scope){
        scope=d.scope.toLowerCase();highlight=null;target='[data-scope="'+d.scope+'"]';
      }else return;
      draw();
      const el=find(target);
      if(d.pick&&pick)jump(el);else el.focus();
    };
    controls();draw();
  }
  return {callout,mount,rank,value,rate};
})();
