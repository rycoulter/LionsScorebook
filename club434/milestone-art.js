// Team D R1 drawing geometry and layer controls, bound to a verified test revision.
async function milestoneArt(root,event,sample,dispatch,back,practice=false){
 const $=id=>root.getElementById(id);
 const mark=new Image();mark.src=milestoneUI.logo;
 root.querySelectorAll('.linked').forEach(s=>s.textContent=event.name+' · '+event.t+' career '+event.goal.split(' ').slice(1).join(' '));
 root.querySelector('.opp').textContent=event.cross.opponent;
 const art=$('art'),templates=['Gold Standard','Night Game','Heritage','Power Split','Cover Story'],gold='#f3b853',navy='#071d38',white='#fff8e9';
let samplePhoto=new Image();samplePhoto.src=sample;
let imageNow=samplePhoto, crops={},photoArea,pending=0;
function crop(){return crops[template+'-'+size]??={zoom:100,px:50,py:imageNow===samplePhoto?(template===4?38:size?42:50):50}}
let template=practice?0:3,size=0,selected=0,layouts={},boxes=[],drag=null;
function base(){
 let w=size===1,style=template,alt=style===2;
 let lines=style===0?[[.315,.444,w?398:625,.53,gold,'Cond'],[.315,.79, w?68:104,.55,white,'Cond'],[.315,.91,w?36:42,.52,gold,'Body'],[.315,.105,w?24:31,.53,white,'Body']]:
 style===1?[[.69,.434,w?345:520,.57,white,'Race'],[.69,.755,w?78:112,.57,gold,'Race'],[.69,.895,w?34:50,.52,white,'Body'],[.69,.105,w?25:32,.53,gold,'Body']]:
 [[.5,.449,w?310:475,.47,navy,'Georgia'],[.5,.765,w?70:114,.8,navy,'Cond'],[.5,.903,w?32:46,.55,navy,'Body'],[.5,.113,w?23:32,.63,navy,'Body']];
 if(style===3)lines=[[.25,.418,w?348:558,.415,gold,'Cond'],[.245,.777,w?86:121,.41,white,'Race'],[.245,.905,w?29:46,.38,gold,'Body'],[.291,.105,25,.345,white,'Body']];
 if(style===4)lines=[[.839,.33,w?300:445,.27,gold,'Cond'],[.358,.842,w?108:163,.63,white,'Cond'],[.839,.59,w?30:39,.266,white,'Body'],[.34,.11,w?20:29,.42,white,'Body']];
 return lines.map(([x,y,fs,width,color,font],i)=>({x:x*100,y:y*100,fs,width,color,font,align:'Center',text:[String(event.t),event.name.toUpperCase(),'CAREER '+event.goal.split(' ').slice(1).join(' ').toUpperCase(),'OAKMONT LIONS   /   BASEBALL CLUB'][i],name:['Achievement','Player','Category','Club'][i]}))
}
const layers=()=>layouts[template+'-'+size]??=base();
function renderArt(canvas,thumb=false){
 const W=1500,H=size?600:1000;canvas.width=thumb?375:W;canvas.height=thumb?H/4:H;
 let c=canvas.getContext('2d');if(thumb)c.scale(.25,.25);else boxes=[];
 let seed=3914,rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function rect(x,y,w,h,co){c.fillStyle=co;c.fillRect(x,y,w,h)}
 function line(x,y,X,Y,co,width){c.strokeStyle=co;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
 function lion(x,y,d,a){c.save();c.globalAlpha=a;c.drawImage(mark,x-d/2,y-d/2,d,d);c.restore()}
 function glow(x,y,r,a){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,'#07142400');rect(0,0,W,H,g)}
 if(template===0){
 rect(0,0,W,H,'#06162b');glow(1130,H*.46,874,'#d88c2dcc');glow(240,H*.55,600,'#193554');
 for(let j=0;j<70;j++)glow(640+rand()*920,rand()*H,90+rand()*250,'#ffc97b0d');
 for(let j=0;j<5;j++)line(900+j*24,0,550+j*24,H,'#f6bb521a',3);
 lion(1140,H*.5,size?575:704,.98);line(45,0,45,H,gold,13);
 for(let i=0;i<1500;i++){let x=rand()*W,y=rand()*H,d=rand()**5*5;c.globalAlpha=rand()*.8;rect(x,y,d,d,gold)}c.globalAlpha=1
 }else if(template===1){
 rect(0,0,W,H,'#05152b');glow(420,H*.55,860,'#1464ac');glow(1280,H*.23,600,'#164273');
 for(let j=0;j<29;j++)line(-200+j*69,H,200+j*69,0,'#c1dbff16',3);
 line(260,H,650,0,gold,95);line(345,H,735,0,gold,7);lion(280,H*.5,size?522:655,1);
 line(702,H*.65,1370,H*.65,'#6d97bc',3)
 }else if(template>=3){
 const split=template===3,L=split?675:0,Q=W-L;
 const z=crop(), im=imageNow, iw=im.naturalWidth||1,ih=im.naturalHeight||1,ratio=Math.max(Q/iw,H/ih)*z.zoom/100;
 const extraX=ratio*iw-Q,extraY=ratio*ih-H;
 if(!thumb)photoArea={extraX,extraY,L};
 rect(0,0,W,H,navy);c.save();c.beginPath();c.moveTo(split?855:0,0);c.lineTo(W,0);c.lineTo(W,H);c.lineTo(L,H);c.closePath();c.clip();
 if(im.naturalWidth)c.drawImage(im,L-extraX*z.px/100,-extraY*z.py/100,iw*ratio,ih*ratio);
 function fade(x,y,X,Y,stops){let g=c.createLinearGradient(x,y,X,Y);for(let [off,color] of stops)g.addColorStop(off,color);rect(0,0,W,H,g)}
 fade(0,0,0,H,[[0,'#05152955'],[.42,'#06162b00'],[.73,split?'#06162b14':'#06162baa'],[1,split?'#071d3888':'#041329ff']]);
 c.restore();
 if(split){
 glow(90,H*.6,680,'#174779');lion(341,H*.47,830,.105);
 line(844,0,664,H,gold,17);line(806,0,626,H,gold,3);lion(99,H*.103,size?92:120,1);
 line(120,H*.682,620,H*.682,gold,4)
 }else{
 fade(0,0,W,0,[[0,'#04172b99'],[.27,'#04172b00'],[.49,'#04172b00'],[.73,'#04172bab'],[1,'#04172bf7']]);
 fade(0,0,0,H*.25,[[0,'#031629c9'],[1,'#03162900']]);
 lion(107,H*.112,size?98:149,1);
 rect(0,H-20,W,20,gold);rect(54,H*.732,10,H*.217,gold);
 line(1100,H*.675,1410,H*.675,gold,5)
 }
 }else{
 rect(0,0,W,H,'#f7ebcd');for(let i=0;i<W;i+=28)rect(i,0,1,H,'#a08a6333');
 c.strokeStyle=navy;c.lineWidth=12;c.strokeRect(20,20,W-40,H-40);c.lineWidth=2;c.strokeRect(36,36,W-72,H-72);
 for(let sign of [-1,1]){let x=750+sign*488;lion(x,H*.43,size?210:310,1);for(let j=-1;j<=1;j++)line(x-106,H*.43+sign*0+(size?130:200)+j*10,x+106,H*.43+(size?130:200)+j*10,navy,4)}
 line(480,H*.184,1020,H*.184,'#a17934',5)
 }
 for(let j=0;j<(thumb?5000:36000);j++){rect(rand()*W,rand()*H,rand()*2,rand()*2,rand()>.5?'#ffffff20':'#00000024')}
 layers().forEach((l,i)=>{
 if(l.hide||!l.text)return;
 let fs=l.fs;const set=()=>{c.font=(['Georgia','Body'].includes(l.font)?'bold ':'')+fs+'px '+l.font+',sans-serif';c.letterSpacing=(i>1&&i<4?4:0)+'px'};
 set();let width=l.width*W;fs=Math.min(fs,fs*width/Math.max(c.measureText(l.text).width,1));set();
 const m=c.measureText(l.text),h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
 let X=l.x*15,Y=l.y*H/100;
 let a=Math.max(12,Math.min(W-12-m.width,X-m.width/2+(l.align==='Center'?0:l.align==='Left'?-(width-m.width)/2:(width-m.width)/2)));
 let y=Math.max(10,Math.min(H-h-15,Y-h/2));c.fillStyle=l.color;c.fillText(l.text,a,y+m.actualBoundingBoxAscent);
 if(!thumb)boxes.push({i,a,y,w:m.width,h})
 });
 c.letterSpacing='1px';c.font='bold 17px Body';let str=practice?'QA TEST  /  FICTIONAL':template>=3&&imageNow===samplePhoto?'CHOOSE PHOTO':'QA  /  2027',m=c.measureText(str).width;rect(W-m-64,H-68,m+24,32,navy);c.fillStyle=white;c.fillText(str,W-m-52,H-45)
}
function refresh(){
 $('templateTitle').textContent=templates[template];$('photoBox').hidden=template<3;
 if(template>=3){let z=crop();for(let k of ['px','py','zoom'])$(k).value=z[k];$('zoomN').textContent=z.zoom+'%';$('px').disabled=false;$('py').disabled=false}
 const t=template;for(let i=0;i<templates.length;i++){template=i;renderArt($('t'+i),true);$('t'+i).parentElement.setAttribute('aria-pressed',i===t)}template=t;
 root.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===size));renderArt(art);if(template>=3){$('px').disabled=photoArea.extraX<.1;$('py').disabled=photoArea.extraY<.1}
 $('layer').innerHTML=layers().map((x,i)=>'<option value="'+i+'">'+x.name+(x.hide?' (hidden)':'')+'</option>').join('');
 $('layer').value=selected;const l=layers()[selected];
 for(let k of ['fs','align','font','color','x','y'])$(k).value=l[k];$('copy').value=l.text;$('hide').textContent=l.hide?'Show layer':'Hide layer'
}
 $('verifiedPhoto').parentElement.hidden=true;
 $('templates').innerHTML=templates.map((t,i)=>'<button data-t="'+i+'"><canvas id="t'+i+'"></canvas>'+t+'</button>').join('');
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;let d=b.dataset;
  if('size'in d){size=+d.size;selected=1;refresh()}
 if('t'in d){template=+d.t;selected=1;refresh()}
 });
 $('back').onclick=()=>{if(confirm('Discard this unsaved artwork and return to recognition?'))back()};
 art.tabIndex=0;
 art.setAttribute('aria-label','Milestone preview. Arrow keys move the selected text. Shift for larger steps.');
 art.onkeydown=e=>{
   const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!delta)return;
   e.preventDefault();
   const l=layers()[selected],step=e.shiftKey?2:.5;
   ['x','y'].forEach((k,i)=>$(k).value=l[k]=Math.max(0,Math.min(100,l[k]+step*delta[i])));
   renderArt(art);
 };
 $('layer').onchange=e=>{selected=+e.target.value;refresh()};
for(let k of ['copy','fs','font','color','align','x','y'])$(k).oninput=e=>{
 let v=e.target.value;if(k==='fs')v=Math.max(14,Math.min(740,+v));if(k==='x'||k==='y')v=+v;
 layers()[selected][k==='copy'?'text':k]=v;renderArt(art);$('message').textContent='Private changes · Text fits its box automatically.'
};
$('add').onclick=()=>{layers().push({...base()[2],name:'Custom '+(layers().length-3),text:'NEW TEXT',x:50,y:58,fs:40});selected=layers().length-1;refresh();$('copy').select()};
$('hide').onclick=()=>{layers()[selected].hide=!layers()[selected].hide;refresh()};
$('default').onclick=()=>{layouts[template+'-'+size]=base();selected=0;refresh()};
function point(e){let r=art.getBoundingClientRect();return [(e.clientX-r.left)/r.width*1500,(e.clientY-r.top)/r.height*art.height]}
art.onpointerdown=e=>{let [x,y]=point(e),b=boxes.slice().reverse().find(b=>x>b.a-10&&x<b.a+b.w+10&&y>b.y-12&&y<b.y+b.h+12);if(!b){if(template>=3&&x>=photoArea.L){drag={x,y,photo:true,...crop()};art.setPointerCapture(e.pointerId)}return}selected=b.i;let l=layers()[selected];drag={x,y,a:l.x,b:l.y};art.setPointerCapture(e.pointerId);refresh()};
art.onpointermove=e=>{if(!drag)return;let [x,y]=point(e),l=layers()[selected],clamp=n=>Math.min(100,Math.max(0,n));if(drag.photo){const z=crop();if(photoArea.extraX>.1)z.px=clamp(drag.px-(x-drag.x)*100/photoArea.extraX);if(photoArea.extraY>.1)z.py=clamp(drag.py-(y-drag.y)*100/photoArea.extraY);$('px').value=z.px;$('py').value=z.py;renderArt(art);return}l.x=clamp(drag.a+(x-drag.x)/15);l.y=clamp(drag.b+(y-drag.y)*100/art.height);$('x').value=l.x;$('y').value=l.y;renderArt(art)};
art.onpointercancel=art.onpointerup=()=>{drag=null;refresh()};
 $('upload').onclick=()=>$('file').click();
$('resetCrop').onclick=()=>{delete crops[template+'-'+size];refresh()};
$('sample').onclick=()=>{pending++;$('verifiedPhoto').checked=false;imageNow=samplePhoto;$('verifiedPhoto').parentElement.hidden=true;crops={};$('fileName').textContent='Choose your own JPG, PNG or WebP';refresh()};
for(let k of ['zoom','px','py'])$(k).oninput=()=>{crop()[k]=+$(k).value;refresh()};
$('file').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;let seq=++pending; e.target.value='';
 const url=URL.createObjectURL(f),pic=new Image();pic.src=url;
 try{if(!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error();await pic.decode();if(seq!==pending)return;
 $('verifiedPhoto').checked=false;imageNow=pic;$('verifiedPhoto').parentElement.hidden=false;crops={};$('fileName').textContent=f.name+' · '+pic.naturalWidth+' × '+pic.naturalHeight+' · Local only';refresh()}
 catch{if(seq===pending)$('fileName').textContent='Unable to open this image. Try a JPG, PNG or WebP. Previous picture retained.'}finally{URL.revokeObjectURL(url)}
};
 await Promise.all([samplePhoto.decode(),mark.decode(),...['Cond','Race','Exo','Any','Body'].map(n=>document.fonts.load('40px '+n))]);
 refresh();
 $('export').onclick=async()=>{
   if(template>=3&&(imageNow===samplePhoto||!$('verifiedPhoto').checked)){$('message').textContent='Verify the replacement photo before use.';return}
   const title=templates[template]+' · 1500 × '+art.height;
   const filename=[practice?'QA-TEST':'QA',event.name,event.t,templates[template],'1500x'+art.height].join('-').replaceAll(' ','-')+'.png';
   const url=art.toDataURL('image/png');
   try{
     await dispatch({op:'export',key:event.key});
     if(!$('export')?.isConnected)return;
     const a=document.createElement('a');a.download=filename;a.href=url;a.click();$('message').textContent='QA PNG downloaded. Downloads cannot be recalled.';
   }catch(err){$('message').textContent=err.message}
 };
}
