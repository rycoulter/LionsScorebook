// No story data in the static reader. Require the signed-out projection and the approved body.
const SeasonFeature=(()=>{
 const id='oakmont-2027-season',pin='19120e3aecf9f0436afd06ee4ab74824a6ae6f83386b2eea249b78c8af9c03c7'
 async function upgrade(root,row,valid){
  const target=root.querySelector('[data-season-review]')
  if(!target||!row?.feature||row.id!==id||row.status!=='published'||!valid())return
  const raw=sanitizeNewsBodyHtml(row.bodyHtml)
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('')
  if(hash!==pin||!valid()||!target.isConnected||!root.contains(target))return
  const src=document.createElement('template');src.innerHTML=raw
  const tokens=[[0, -1], [1, -1], [2, -1], [3, -1], [4, -1], [5, -1], [6, -1], [7, -1], [8, 0], [8, 1], [8, 2], [9, 0], [9, 1], [9, 2], [10, -1], [11, -1], [12, -1], [13, -1], [14, -1], [16, 0], [23, 0], [15, 0], [15, 1], [15, 2], [31, 0], [31, 1], [31, 2], [32, -1], [33, 0], [33, 1], [34, 0], [34, 1], [34, 2], [34, 3], [34, 4], [34, 5], [35, 0], [35, 1], [35, 2], [35, 3], [35, 4], [35, 5], [36, 0], [36, 1], [37, -1], [38, -1], [39, -1], [40, -1], [41, 0], [41, 1], [41, 2], [42, -1], [43, -1], [44, 0], [44, 1], [45, 0], [45, 1], [45, 2], [46, 0], [46, 1], [46, 2], [47, 0], [47, 1], [47, 2], [48, 0], [48, 1], [48, 2], [49, -1], [50, 0], [50, 1], [50, 2], [51, -1], [52, -1], [53, -1], [54, 0], [54, 1], [54, 2], [55, -1], [56, 0], [56, 1], [57, 0], [57, 1], [57, 2], [57, 3], [57, 4], [57, 5], [58, -1], [59, 0], [59, 1], [59, 2], [60, -1], [61, -1], [62, -1], [63, -1], [64, -1], [65, -1], [66, -1], [67, 0], [67, 1], [17, 0], [17, 1], [17, 2], [18, 0], [18, 1], [18, 2], [19, 0], [19, 1], [19, 2], [20, 0], [20, 1], [20, 2], [21, 0], [21, 1], [21, 2], [22, 0], [22, 1], [22, 2], [24, 0], [24, 1], [24, 2], [25, 0], [25, 1], [25, 2], [26, 0], [26, 1], [26, 2], [27, 0], [27, 1], [27, 2], [28, 0], [28, 1], [28, 2], [29, 0], [29, 1], [29, 2]].map(([i,j])=>{const p=src.content.children[i];return (j<0?p:p.children[j]).textContent})
  const feature=document.createElement('div');feature.id='oakAhead'
  feature.innerHTML="<article>\n<img class=\"cover26\" src=\"features/ASSET_5.webp\" alt=\"Oakmont Lions team photo from the 2026 season\">\n<div class=\"credit\">@@0@@</div>\n<div class=\"paper\">\n<small>@@1@@</small>\n<h1>@@2@@</h1>\n<p class=\"intro\">@@3@@</p>\n<p>@@4@@</p>\n<p>@@5@@</p>\n<p>@@6@@</p>\n<div class=\"feature\"><small>@@7@@</small>\n<div class=\"pair26\"><div><small>@@8@@</small><strong>@@9@@</strong><span>@@10@@</span></div><div><small>@@11@@</small><strong>@@12@@</strong><span>@@13@@</span></div></div></div>\n<p>@@14@@</p>\n<h2>@@15@@</h2>\n<p>@@16@@</p>\n<p>@@17@@</p>\n<div class=\"feature\"><small>@@18@@</small>\n<div class=\"tabs26\"><button class=\"cursor-interaction\" aria-pressed=\"true\">@@19@@</button><button class=\"cursor-interaction\" aria-pressed=\"false\">@@20@@</button></div>\n<div class=\"record26\"><small>@@21@@</small><b>@@22@@</b><b>@@23@@</b></div>\n<div id=\"seasonRows\" aria-live=\"polite\"></div></div>\n<p>@@24@@<strong>@@25@@</strong>@@26@@</p>\n<p>@@27@@</p>\n<div class=\"feature\"><small>@@28@@</small><h3>@@29@@</h3>\n<div class=\"line26\"><div><b>@@30@@</b><span>@@31@@</span></div><div><b>@@32@@</b><span>@@33@@</span></div><div><b>@@34@@</b><span>@@35@@</span></div></div>\n<hr style=\"border:0;border-top:1px solid #354a64;margin:18px 0\">\n<div class=\"line26\"><div><b>@@36@@</b><span>@@37@@</span></div><div><b>@@38@@</b><span>@@39@@</span></div><div><b>@@40@@</b><span>@@41@@</span></div></div></div>\n<p><strong>@@42@@</strong>@@43@@</p>\n<p>@@44@@</p>\n<div class=\"pull26\">@@45@@</div>\n<h2>@@46@@</h2>\n<p>@@47@@</p>\n<p>@@48@@<strong>@@49@@</strong>@@50@@</p>\n<p>@@51@@</p>\n<p>@@52@@</p>\n<div class=\"feature\"><small>@@53@@</small><h3>@@54@@</h3>\n<div class=\"record26\"><small>@@55@@</small><b>@@56@@</b><b>@@57@@</b></div>\n<div class=\"record26\">@@58@@<b>@@59@@</b><b>@@60@@</b></div>\n<div class=\"record26\">@@61@@<b>@@62@@</b><b>@@63@@</b></div>\n<div class=\"record26\">@@64@@<b>@@65@@</b><b>@@66@@</b></div></div>\n<h2>@@67@@</h2>\n<p>@@68@@<strong>@@69@@</strong>@@70@@</p>\n<p>@@71@@</p>\n<p>@@72@@</p>\n<h2>@@73@@</h2>\n<p>@@74@@<strong>@@75@@</strong>@@76@@</p>\n<p>@@77@@</p>\n<div class=\"feature\"><small>@@78@@</small><h3>@@79@@</h3>\n<div class=\"line26\"><div><b>@@80@@</b><span>@@81@@</span></div><div><b>@@82@@</b><span>@@83@@</span></div><div><b>@@84@@</b><span>@@85@@</span></div></div></div>\n<p>@@86@@</p>\n<p>@@87@@<strong>@@88@@</strong>@@89@@</p>\n\n<p>@@90@@</p>\n<h2>@@91@@</h2>\n<p>@@92@@</p>\n<p>@@93@@</p>\n<p>@@94@@</p>\n<p><strong>@@95@@</strong></p>\n<p class=\"sources26\">@@96@@</p>\n</div>\n<footer><img src=\"assets/branding/2027/ol-clubhouse-40062031.svg\" alt=\"Interlocking OL\">@@97@@<span>@@98@@</span></footer>\n</article>"
  const walk=document.createTreeWalker(feature,NodeFilter.SHOW_TEXT)
  while(walk.nextNode())walk.currentNode.data=walk.currentNode.data.replace(/@@(\d+)@@/g,(_,i)=>tokens[Number(i)])
  feature.querySelector('h1').textContent=row.title
  const rows=feature.querySelector('#seasonRows'),buttons=[...feature.querySelectorAll('.tabs26 button')]
  const note=document.createElement('p')
  note.className='sources26'
  note.textContent='Source: NABA regular-season team tables. Pitching covers 23 games in 2025 and 24 in 2026. Batting covers 24 in each year. Recorded player lines are incomplete. Overall records include playoffs.'
  rows.after(note)
  const values=tokens.slice(-36)
  const draw=i=>{
    if(!valid()){feature.remove();return}
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    rows.replaceChildren()
    for(let k=i*18;k<i*18+18;k+=3){
      const line=document.createElement('div');line.className='record26';line.append(values[k])
      for(const text of values.slice(k+1,k+3)){const n=document.createElement('b');n.textContent=text;line.append(n)}
      rows.append(line)
    }
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>draw(i)))
  draw(0)
  const focus=target.contains(document.activeElement)
  target.replaceWith(feature)
  const h=feature.querySelector('h1');h.tabIndex=-1
  if(focus)h.focus({preventScroll:true})
 }
 return {id,upgrade}
})()

