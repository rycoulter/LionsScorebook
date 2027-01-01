// D04 / Team D V9 canvas geometry and vector lettering. Adapted with design authorization.
export const names=['Game Day','Final','Power Column','Score Rail','Press Clipping','Diamond Cut','Matchup','Photo Feature','Team Bulletin','Home Field','Club Press','Scoreboard','Gold Standard','Blue Diamond','','Ghost Rivalry','Gold Stitch','','Floodlights','Firebreak','Eclipse','Afterglow Lion'];
export const ids='B10-G B10-F P01 P02 P03 P04 01 02 03 04 05 06 07 08 - 10 11 - 10A 10B 10C 12A'.split(' ');
export const photo=i=>[2,3,4,5,7,9].includes(i), locked=(i,g)=>!g.final&&(i>=1&&i<=5||i===11);
export const faces=['W01 · Anybody','M02 · Exo 2','J03 · Riverside','M06 · Racing Sans One','Barlow Condensed','Inter'];
const approved=[
['d2','Pittsburgh','D2','#4A90D6','#C43737'],
['eagles','South Side','Eagles','#C52232','#121212'],
['ducks','South Oakland','Ducks','#39855A','#EFCB4C'],
['devils','South Hills','Devils','#8A052A','#FCBD11'],
['bandidos','BiscuitvilleTownSquare','Bandidos','#B10836','#241F21'],
['turtles','Bauerstown','Turtles','#27865C','#F3CD4C'],
['wolves','Sheraden','Wolves','#367CD4','#111820']];
const alphabet={'/':'0,100 60,0',
A:'0,100 0,14 14,0 46,0 60,14 60,100/0,54 60,54',
B:'0,0 47,0 60,13 60,36 46,49 0,49/46,49 60,62 60,87 47,100 0,100 0,0',
C:'60,24 60,13 47,0 13,0 0,13 0,87 13,100 47,100 60,87 60,76',
D:'0,0 44,0 60,16 60,84 44,100 0,100 Z',
E:'60,0 0,0 0,100 60,100/0,49 46,49',F:'60,0 0,0 0,100/0,49 45,49',
G:'60,19 60,13 47,0 13,0 0,13 0,87 13,100 47,100 60,87 60,52 37,52',
H:'0,0 0,100/60,0 60,100/0,49 60,49',I:'0,0 32,0/16,0 16,100/0,100 32,100',
J:'60,0 60,86 46,100 13,100 0,87 0,74',K:'0,0 0,100/57,3 0,61/23,38 57,97',
L:'0,0 0,100 57,100',M:'0,100 0,0 30,54 60,0 60,100',N:'0,100 0,0 60,100 60,0',
O:'13,0 47,0 60,13 60,87 47,100 13,100 0,87 0,13 Z',
P:'0,100 0,0 47,0 60,13 60,40 47,53 0,53',Q:'13,0 47,0 60,13 60,87 47,100 13,100 0,87 0,13 Z/38,74 63,100',
R:'0,100 0,0 47,0 60,13 60,38 47,51 0,51/30,51 57,97',
S:'60,18 60,13 47,0 13,0 0,13 0,35 14,49 46,49 60,63 60,87 47,100 13,100 0,87 0,82',
T:'0,0 60,0/30,0 30,100',U:'0,0 0,87 13,100 47,100 60,87 60,0',V:'0,0 0,35 26,100 34,100 60,35 60,0',
W:'0,0 0,100 30,51 60,100 60,0',X:'3,3 57,97/57,3 3,97',Y:'0,0 0,19 30,53 60,19 60,0/30,53 30,100',Z:'0,0 60,0 0,100 60,100',
0:'13,0 47,0 60,13 60,87 47,100 13,100 0,87 0,13 Z',1:'0,14 16,0 16,100/0,100 32,100',
2:'0,18 0,13 13,0 47,0 60,13 60,37 0,81 0,100 60,100',
3:'0,0 47,0 60,13 60,36 46,49 21,49/46,49 60,62 60,87 47,100 0,100',
4:'0,0 0,59 60,59/51,0 51,100',5:'60,0 0,0 0,47 47,47 60,60 60,87 47,100 0,100',
6:'60,0 13,0 0,13 0,87 13,100 47,100 60,87 60,61 47,48 0,48',7:'0,0 60,0 18,100',
8:'13,0 47,0 60,13 60,36 47,49 13,49 0,36 0,13 Z/13,49 0,62 0,87 13,100 47,100 60,87 60,62 47,49',
9:'0,100 47,100 60,87 60,13 47,0 13,0 0,13 0,39 13,52 60,52',
'.':'0,99 0,100',':':'0,26 0,27/0,89 0,90',';':'0,26 0,27/0,89 0,102','-':'0,50 35,50',"'":'0,0 0,16','!':'0,0 0,64/0,100 0,99','?':'0,14 14,0 47,0 60,13 60,32 30,58 30,65/30,99 30,100'};
function letter(ch,j){if(j===5){if(ch==='A')return '2,97 25,0 35,0 58,97/10,64 50,64';if(ch==='I')return '6,0 6,100';if(ch==='O')return '8,0 52,0 60,8 60,92 52,100 8,100 0,92 0,8 Z';if(ch==='S')return '60,16 60,8 52,0 8,0 0,8 0,36 60,64 60,92 52,100 8,100 0,92 0,84'}return alphabet[ch]||alphabet['?']}
function shape(t,i,c){let x=0,items=[],s=i===3?.82:1.07,slant=i===3?0:.21;for(let l of t){if(l===' '){x+=36;continue}let width='I1'.includes(l)?(l==='I'&&i===5?12:32):'.:;!\''.includes(l)?1:l==='-'?35:60;let stencil={N:'M-12 -12H12L48 59V-12H72V112H48L12 41V112H-12Z',M:'M-12 -12H12L30 26L48 -12H72V112H49V41L34 72H26L11 41V112H-12Z',K:'M-12 -12H12V36L46 -12H74L34 43L74 112H46L18 62L12 71V112H-12Z',X:'M-12 -12H15L30 22L45 -12H72L45 50L72 112H45L30 78L15 112H-12L15 50Z'};if(stencil[l])items.push([x,new Path2D(stencil[l]),true]);else items.push([x,new Path2D('M'+letter(l,i).replaceAll('/',' M'))]);x+=width+(i===3?39:37)}
return {width:(x-15)*s+slant*126,draw(){c.save();c.transform(s,0,-slant,1,12*s+slant*112,13);c.lineWidth=i===3?26:23;c.lineJoin='bevel';c.lineCap='square';for(let [xx,path,solid] of items){c.save();c.translate(xx,0);if(solid)c.fill(path);else c.stroke(path);c.restore()}c.restore()}}}
const N='#03162d',Y='#e2ac51',C='#f6f2e8',D='#08101e';
let cloudImage;
function layer(k,club){
const hue=club[3],tint=(a)=>'#'+[1,3,5].map(n=>Math.round(255*a+(1-a)*parseInt(hue.slice(n,n+2),16)).toString(16).padStart(2,'0')).join('');
const cv=document.createElement('canvas');cv.width=1500;cv.height=1000;
let c=cv.getContext('2d'),seed=1009,rnd=()=> (seed=seed*16807%2147483647)/2147483647;
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function circ(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function line(col,w,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function poly(col,...p){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=col;c.fill()}
function fade(...stops){let g=c.createLinearGradient(0,0,0,1000);for(let [y,col] of stops)g.addColorStop(y,col);rect(0,0,1500,1000,g)}
function speckle(count){for(let i=0;i<count;i++)rect(rnd()*1500,rnd()*1000,1+3*rnd(),1+rnd(),rnd()<.5?'#fff2':'#0002')}
rect(0,0,1500,1000,N);

seed+=k*53;
function glow(x,y,w,h,col,opacity){c.save();c.translate(x,y);c.scale(w,h);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.globalAlpha=opacity;rect(-1,-1,2,2,g);c.restore()}
function smoke(x,y,width,height,col,amt,angle=0){const m=document.createElement('canvas');m.width=1000;m.height=680;let a=m.getContext('2d');a.drawImage(cloudImage,0,0,1000,680);a.globalCompositeOperation='source-in';let g=a.createRadialGradient(500,340,10,500,340,535);g.addColorStop(0,col);g.addColorStop(1,col+'00');a.fillStyle=g;a.fillRect(0,0,1000,680);c.save();c.globalCompositeOperation='screen';c.globalAlpha=amt;c.translate(x,y);c.rotate(angle);c.drawImage(m,-width/2,-height/2,width,height);c.restore()}
function dots(x,y,w,h,col){for(let i=-w;i<=w;i+=15)for(let j=-h;j<=h;j+=15){let z=1-(i/w)**2-(j/h)**2;if(z>0)circ(x+i,y+j+((i+w)%30?7:0),z*5.6,col)}}
function sparks(col,n){for(let i=0;i<n;i++){let x=rnd()*1500,y=rnd()*980,len=2+Math.pow(rnd(),8)*28;c.globalAlpha=rnd()*.9;line(col,rnd()*2+.5,x,y,x+len*.6,y-len)}c.globalAlpha=1}
rect(0,0,1500,1000,'#051224')
if(k===0){
glow(360,260,920,680,'#da8119',.89);glow(1400,50,810,730,'#ffaf31',.72);
smoke(312,240,1850,1380,'#ffbd51',.91,-.3);smoke(1340,60,1360,1070,'#ef962d',.93,.7);
for(let x of [-220,135,1110,1390,1480]){poly('#060f2073',x,0,x+110,0,x-380,1000,x-490,1000);line('#f9c26495',2,x+114,0,x-376,1000)}
dots(40,80,570,660,'#060f2266');dots(1430,320,375,550,'#06142c77');sparks('#ffce7f',730);
}
if(k===1){
rect(0,0,1500,1000,'#00173286')
glow(80,124,640,660,'#699de1',.55);glow(1400,120,610,680,'#bdcffb',.45);smoke(124,312,1400,1230,'#71a6e5',.7);smoke(1320,361,1690,940,'#a4bee1',.6,-.36);
for(let x of [126,1370]){glow(x,106,310,180,'#f0faff',.9);glow(x,106,680,15,'#b9e5ff',.9)}
for(let j=0;j<1050;j++){let x=rnd()*1600,y=rnd()*900,l=6+rnd()*54;c.globalAlpha=.06+rnd()*.24;line('#b3d6f8',rnd()*1.9,x,y,x-l*.44,y+l)}c.globalAlpha=1
}
if(k===2){
glow(830,40,1150,890,'#24536a',.94);smoke(1383,45,2100,1300,'#b1dce1',.44,-.39);
for(let x=0;x<1500;x+=43)line('#bddcea22',1.3,x,0,x,1000);for(let j=0;j<1000;j+=43)line('#bddcea22',1.3,0,j,1500,j)
for(let side of [0,1]){c.save();if(side){c.translate(1500,1000);c.rotate(Math.PI)}let rag=[];for(let x=1620;x>-40;x-=6)rag.push(x,395-.35*x+Math.sin(x/95)*20+rnd()*15+Math.sin(x/20)*4);poly('#f2ead1',-50,-80,1620,-80,...rag);c.translate(-12,-18);poly('#be832d',-50,-80,1620,-80,...rag);dots(0,0,600,440,'#0a152a66');c.restore()}
for(let x=-120;x<1800;x+=14)line('#b3d1df30',1,x,0,x-300,1000)
}
if(k===3){
glow(180,238,750,790,'#e88d1a',.93);glow(1320,330,690,720,hue,1)
for(let j=0;j<2;j++){let x=j?1270:170,col=j?hue:'#ffaf37';smoke(x,213,1450,1160,col,1,j?.57:-.61);smoke(x,270,1230,1260,j?tint(.29):'#fee29e',.87,j?-1:1.9);glow(x,313,690,48,col,.44)}
for(let i=0;i<1700;i++){let right=i%2,x=right?1450:50,y=360;let u=rnd()*620,v=rnd()*980-490;c.globalAlpha=rnd()*.72;let d=rnd()**8*.19;line(right?tint(.56):'#ffcc57',.7+rnd()*2,x+(right?-u:u),y+v,x+(right?-u:u)*(1+d),y+v*(1+d)+1.6)}c.globalAlpha=1;
poly('#03162d99',846,0,905,0,514,1000,455,1000);line('#e6b262',6,856,0,465,1000);line(tint(.44),2,902,0,511,1000)
}
fade([0,'#03081412'],[.32,'#020a170d'],[.55,'#030e20b0'],[.85,'#030d20d5'],[1,'#030a19dd']);speckle(87000);return cv}

function clean(im){
let v=document.createElement('canvas');v.width=900;v.height=900;let c=v.getContext('2d'),s=Math.min(900/im.naturalHeight,900/im.naturalWidth);c.drawImage(im,0,0,s*im.naturalWidth,s*im.naturalHeight);let d=c.getImageData(0,0,900,900).data,l=900,t=900,r=0,b=0;for(let i=3;i<d.length;i+=4)if(d[i]>32){let j=i>>2,x=j%900,y=Math.floor(j/900);l=Math.min(x,l);t=Math.min(y,t);r=Math.max(r,x);b=Math.max(b,y)}
return [v,l,t,r-l+1,b-t+1]}
const family=['d04exo','','d04racing','','','','d04any','','','d04barlow','d04inter'];
export const defaults=i=>[0,1,i<9?2:5,i<9?3:4,1];
const codes=[6,0,5,2,9,10];
const plates=new Map(),normalized=new WeakMap();
export async function loadFonts(){
 const paths=[[0,'exo2.ttf',{variationSettings:"'wght' 900"}],[2,'racingsansone.ttf',{}],[6,'anybody.ttf',{variationSettings:"'wght' 900, 'wdth' 113"}],[9,'barlow-condensed/barlow-condensed-latin-800-normal.woff2',{}],[10,'inter/inter-latin-wght-normal.woff2',{weight:'100 900'}]];
 cloudImage=new Image();cloudImage.src=new URL('assets/backgrounds/v9-cloud-mask.png',document.baseURI);
 await Promise.all([cloudImage.decode(),...paths.map(async ([i,path,opts])=>{
  const url=i>=9?new URL('assets/fonts/v8/'+path,document.baseURI):new URL('./fonts/'+path,import.meta.url);
  document.fonts.add(await new FontFace(family[i],'url("'+url+'")',opts).load());
 })]);
}
function plate(n){
 if(!plates.has(n))plates.set(n,layer(n,approved[0]));
 return plates.get(n)
}
function normalize(im){
 if(!normalized.has(im))normalized.set(im,clean(im));
 return normalized.get(im);
}
function neutral(name){
 const v=document.createElement('canvas');v.width=720;v.height=360;
 const c=v.getContext('2d');c.fillStyle='#f6f2e8';c.font='134px d04barlow';c.textAlign='center';c.fillText(name.toUpperCase(),360,229,675);return [v,0,0,720,360]
}
function prepare(s){
 const g=s.game;
 const club=approved.find(a=>a[0]===g.brandKey)||['other',g.name,g.short,g.color,'#dee3ee'];
 const marks={lion:s.marks[0]?normalize(s.marks[0]):neutral('Lions'),[club[0]]:s.marks[1]?normalize(s.marks[1]):neutral(g.short)};
 let cross;
 return {club,marks,backdrop:()=>cross??=layer(3,club)}
}
const context=new WeakMap();
export function draw(canvas,mode,s,wide=false,scale=1){
 if([14,17].includes(mode))throw Error('Retired design');
 const gamedata=s.game;
 if(locked(mode,gamedata))throw Error('Confirmed score required');
 if(!context.has(gamedata))context.set(gamedata,prepare(s));
 const {club,marks,backdrop}=context.get(gamedata);
 const cv=scale===1?canvas:document.createElement('canvas');
 const head=s.head.trim()||(s.caption?' ':''),image=s.image;
 const [z,x,y]=s.crops[mode],crop={z:z*100,x:x*100,y:y*100};
 const [wm,hd,labels,headline,score]=s.styles[mode].map(i=>codes[i]);
 const fonts={6:wm,0:hd,5:labels,2:headline,7:score};
 const stat=i=>gamedata.rows[Math.floor(i/3)][i%3]??'—';
 const bg=s.bg??([0,5,6].includes(mode)?3:({2:0,3:1,4:2,7:1,8:0})[mode]);
 const background=()=>bg===3?backdrop():plate(bg);
 const counts={};
 function type(c,i,t,x,y,max,h,color){
  const fixedVS=(mode===6||mode===13)&&!wide&&t==='VS'&&y<500;
  if(s.solo)t=s.tile?(i===6?'Club news':i===2?'Open Tryouts':'Learn more'):'';
  if(i===2&&!t.trim())t='';
  if(!s.collect||fixedVS)return ink(c,fonts[i]??i,t,x,y,max,h,color);
  const m=c.getTransform(),scale=Math.hypot(m.a,m.b),face=fonts[i]??i;
  // Match fields by function. A VS emblem, Final label or footer never shifts a score.
  const kind=mode===6&&y>400&&x===750&&i!==2?'result'+i:
   mode===11&&t==='Final'?'final':i===5&&mode===13?'footer':'role'+i;
  const key=kind+':'+(counts[kind]=(counts[kind]||0)+1);
  const layer={key,text:String(t),face:codes.indexOf(face),color,visible:true,align:1,
   bound:!s.solo&&(i===7||mode<6&&i===5&&t.toUpperCase()!=='VS'||mode===6&&i===5&&t!=='VS'||mode===11&&i===5&&t!=='Final'),
   name:({2:'Headline',6:'Wordmark',0:'Heading',7:'Result',5:'Label'})[i],
   x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f,max:max*scale,size:h*scale,angle:Math.atan2(m.b,m.a),
   native(ctx){ctx.save();ctx.setTransform(m);ink(ctx,face,String(t),x,y,max,h,color);ctx.restore()}};
  s.collect.push(layer);
  if(s.native&&t)ink(c,face,String(t),x,y,max,h,color);
 }
 function game(cv,k){
let [key,city,team,hue,accent]=club;cv.width=1080;cv.height=1350;let c=cv.getContext('2d'),gold='#f2bd60',navy='#051326';
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function text(f,t,x,y,w,h,col){type(c,f,t,x,y,w,h,col)}
function mark(id,x,y,w,h){let [im,l,t,a,b]=marks[id],z=Math.min(w/a,h/b);c.drawImage(im,l,t,a,b,x-a*z/2,y-b*z/2,a*z,b*z)}
box(0,0,1080,1350,navy);c.drawImage(backdrop(),-140,213,1360,907);
let g=c.createLinearGradient(0,210,0,1100);for(let [at,col] of [[0,navy],[.2,'#05132612'],[.62,'#05132600'],[1,navy]])g.addColorStop(at,col);box(0,210,1080,920,g)
box(0,0,540,18,Y);box(540,0,540,18,hue)
text(6,'Oakmont Lions',540,107,723,54,gold);box(61,104,83,5,Y);box(936,104,83,5,Y);
text(0,'Game Day',540,274,960,179,C);
mark('lion',267,632,382,405);mark(key,817,632,390,408)
c.save();c.translate(540,633);c.rotate(Math.PI/4);box(-56,-56,112,112,N);c.restore();text(5,'VS',540,633,94,46,C)
text(5,'Oakmont',268,935,397,47,gold);if(key==='bandidos'){text(5,'Biscuitville',816,899,446,35,C);text(5,'Town Square',816,946,446,35,C)}else text(5,city,816,935,462,47,C)
text(5,'Lions',268,1047,438,107,C);text(5,team,816,1047,465,107,C)
box(59,1150,445,7,Y);box(576,1150,445,7,hue);box(576,1164,445,4,accent);
text(6,s.seasonLabel,540,1253,815,66,C)
}
function finalCard(cv,i){let k=i,a=stat(0),b=stat(3);
let [key,city,team,hue,accent]=club;cv.width=1080;cv.height=1350;let c=cv.getContext('2d'),gold='#f2bd60',navy='#051326';
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function text(f,t,x,y,w,h,col){type(c,f,t,x,y,w,h,col)}
function mark(id,x,y,w,h){let [im,l,t,a,b]=marks[id],z=Math.min(w/a,h/b);c.drawImage(im,l,t,a,b,x-a*z/2,y-b*z/2,a*z,b*z)}
box(0,0,1080,1350,navy);c.drawImage(backdrop(),-140,213,1360,907);
let g=c.createLinearGradient(0,210,0,1100);for(let [at,col] of [[0,navy],[.2,'#05132612'],[.62,'#05132600'],[1,navy]])g.addColorStop(at,col);box(0,210,1080,920,g)
box(0,0,540,18,Y);box(540,0,540,18,hue)
text(6,'Oakmont Lions',540,107,723,54,gold);box(61,104,83,5,Y);box(936,104,83,5,Y);

text(0,'Final',540,267,920,172,C)
mark('lion',267,581,355,351);mark(key,813,581,355,351)
let headline=head,offset=headline?55:0
text(5,'Lions',267,842,432,70,C);text(5,team,813,842,445,70,C)
box(55,920,424,7,Y);box(601,920,424,7,hue);box(601,934,424,4,accent)
let h=Math.max(a,b)>9?230:286
text(7,String(a),267,1119-offset/2,425,h-offset,C)
text(7,String(b),813,1119-offset/2,425,h-offset,C)
box(490,1107-offset/2,100,21,Y)
if(headline)text(2,headline,540,1284,970,65,gold)
}
function poster(cv,k){
let [key,city,team]=club,headline=head;
let W=cv.width=k<2?1080:1500,H=cv.height=k<2?1350:1000,c=cv.getContext('2d'),back=background(),gold='#efb449',cream='#faf2da'
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function text(f,t,x,y,w,h,col){type(c,f,t,x,y,w,h,col)}
function path(points){c.beginPath();for(let [x,y] of points)c.lineTo(x,y);c.closePath()}
function cut(points,col){path(points);c.fillStyle=col;c.fill()}
function logo(name,x,y,w,h){let [im,l,t,a,b]=marks[name==='d2'?key:name],s=Math.min(w/a,h/b);c.drawImage(im,l,t,a,b,x-a*s/2,y-b*s/2,a*s,b*s)}
function photo(x,y,w,h){
let im=image,m=crop,z=Math.max(w/im.width,h/im.height)*m.z/100,a=w/z,b=h/z
c.drawImage(im,Math.max(0,(im.width-a)*m.x/100),Math.max(0,(im.height-b)*m.y/100),a,b,x,y,w,h)}
function table(x,y,w){c.save();c.translate(x,y);c.scale(w/690,w/690)
box(0,0,690,300,'#031329eb');for(let i=0;i<3;i++)text(5,'RHE'[i],365+128*i,34,60,38,Y);
for(let i=0;i<2;i++){let yy=125+112*i;box(17,yy-53,656,2,'#a6b4c87a');logo(i?'d2':'lion',71,yy,91,90);text(5,i?team:'Lions',205,yy,145,43,C);
for(let j=0;j<3;j++)text(7,String(stat(3*i+j)),365+j*128,yy,91,67,j?C:gold)}
c.restore()}
box(0,0,W,H,N);let s=Math.max(W/1500,H/1000);c.drawImage(back,(W-1500*s)/2,0,s*1500,s*1000)
if(k===0){
box(0,0,1080,93,'#041326aa');box(0,0,42,H,Y);box(90,93,565,1149,cream);photo(96,99,553,1137);text(6,'Oakmont Lions',370,51,544,40,C);
box(593,204,487,172,N);text(0,'Final',824,285,406,126,cream);
for(let i=0;i<2;i++){let y=608+i*413;box(684,y-193,346,386,i?C:gold);logo(i?'d2':'lion',857,y-109,209,139);text(5,i?team:'Lions',857,y+3,288,43,N);text(7,String(stat(3*i)),857,y+107,274,132,N)}
if(headline)text(2,headline,542,1291,912,76,C);else {box(90,1282,900,6,Y)}
}
if(k===1){
box(334,0,746,199,'#04132699');box(0,0,334,H,cream);box(334,0,12,H,Y);
for(let j=0;j<12;j++)box(10+j*28,0,1,H,'#b6945b38');
text(5,'Lions',166,87,246,49,N);logo('lion',165,287,221,250);text(7,String(stat(0)),165,527,211,190,N);text(5,team,166,850,278,49,N);logo('d2',166,1009,231,189);text(7,String(stat(3)),166,1220,250,165,N)
text(6,'Oakmont Lions',705,100,628,72,cream);photo(388,199,692,headline?943:1151);box(374,199,14,headline?943:1151,gold);
box(0,667,435,118,gold);text(0,'Final',208,725,345,86,N);if(headline)text(2,headline,710,1245,623,124,cream)
}
if(k===2){
c.save();c.translate(750,500);c.rotate(-.048);c.translate(-750,-500);
let seed=921,rand=()=> (seed=seed*16807%2147483647)/2147483647,rough=[];for(let x=1350;x>=130;x-=8)rough.push([x,889+rand()*16+Math.sin(x/29)*6])
cut([[122,97],[1360,97],[1360,886],...rough],cream);
box(140,114,1200,751,N);c.drawImage(back,140,114,1200,751);box(660,114,680,751,'#04132699');
photo(140,114,508,751);let rip=[];for(let y=865;y>=114;y-=6)rip.push([630+Math.sin(y*.04)*10+rand()*13,y]);
cut([[661,114],[661,865],...rip],cream);box(657,114,9,751,gold);
text(6,'Oakmont Lions',992,185,544,44,C);text(0,'Final',1000,328,579,122,cream);table(697,459,609);
box(664,766,676,99,gold);if(headline)text(2,headline,999,815,559,54,N);else {logo('lion',891,814,75,84);text(5,'vs',999,814,60,32,N);logo('d2',1117,815,107,76)};c.restore()
}
if(k===3){
for(let [d,col] of [[-49,cream],[-27,N],[-12,gold]])cut([[1103+d,0],[1500,0],[1500,1000],[1130+d,1000],[743+d,518]],col)
c.save();path([[1103,0],[1500,0],[1500,1000],[1130,1000],[743,518]]);c.clip();photo(743,0,757,1000);c.restore();
cut([[0,33],[956,33],[903,179],[0,179]],N);text(6,'Oakmont Lions',461,106,771,72,gold);text(0,'Final',395,349,640,189,C);
table(49,543,672);box(50,869,797,6,gold);if(headline)text(2,headline,442,930,748,60,C);else {text(5,'Lions',168,928,186,42,C);text(7,stat(0)+' - '+stat(3),418,928,158,54,gold);text(5,team,656,928,235,42,C)}
}}
function newsCover(cv){
let H=cv.height=wide?600:1000;cv.width=1500;let c=cv.getContext('2d'),[key,,team]=club,headline=head,sub=s.subs[mode]||"";
c.drawImage(background(),0,(1000-H)/2,1500,H,0,0,1500,H);c.fillStyle='#02102566';c.fillRect(0,0,1500,H)
function mark(id,x,y,w,h){let [im,l,t,a,b]=marks[id],s=Math.min(w/a,h/b);c.drawImage(im,l,t,a,b,x-a*s/2,y-b*s/2,a*s,b*s)}
function lines(x,y,w,h){let words=headline.trim().split(/ +/),idx=1;for(let j=2;j<words.length;j++)if(Math.abs(words.slice(0,j).join(' ').length-headline.length/2)<Math.abs(words.slice(0,idx).join(' ').length-headline.length/2))idx=j;
if(headline.length>(mode===6&&!wide?16:10)&&words.length>1){type(c,2,words.slice(0,idx).join(' '),x,y-h*.265,w,h*.46,C);type(c,2,words.slice(idx).join(' '),x,y+h*.265,w,h*.46,C)}else type(c,2,headline,x,y,w,h*.78,C)}
if(mode===6){
let x=wide?750:750,score=s.withScore!==false&&gamedata.final
type(c,6,'Oakmont Lions',x,H*.083,735,H*.058,Y)
for(let [id,p] of [['lion',wide?222:391],[key,wide?1278:1109]])mark(id,p,wide?300:334,wide?338:480,wide?380:390)
if(!wide)type(c,5,'VS',750,338,129,70,C)
lines(x,wide?H*.45:693,wide?660:1340,wide?245:250)
type(c,5,'Lions',wide?222:382,H*.907,wide?360:400,H*.065,Y);type(c,5,team,wide?1278:1118,H*.907,wide?360:400,H*.065,Y)
type(c,score?7:5,score?stat(0)+' - '+stat(3):'VS',750,wide?481:906,wide?455:275,wide?106:65,Y)
}else{
let photo=mode===7,edge=photo?715:549,x=(edge+1500)/2,w=1500-edge-120;
if(photo){let im=image,m=crop,z=Math.max(edge/im.width,H/im.height)*m.z/100,a=edge/z,b=H/z;c.drawImage(im,(im.width-a)*m.x/100,(im.height-b)*m.y/100,a,b,0,0,edge,H);c.fillStyle=Y;c.fillRect(edge,0,9,H);mark('lion',x,H*.163,190,H*.21)}
else{mark('lion',285,H*.5,463,H*.78);c.fillStyle=Y;c.fillRect(edge,H*.18,5,H*.64)}
type(c,6,'Oakmont Lions',x,H*(photo?.336:.195),w,H*.055,Y);lines(x,H*(photo?.59:.49),w,H*(photo?.35:.43));c.fillStyle=Y;c.fillRect(x-w*.46,H*.813,w*.92,5);type(c,5,sub,x,H*.895,w,H*.053,C)
}}
function cover(cv,j,row,wide){
let [title,k,r,a]=row,[key,city,team,hue]=club,H=wide?600:1000,W=1500;cv.width=W;cv.height=H;let c=cv.getContext('2d');
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function logo(id,x,y,w,h){let [im,l,t,b,d]=marks[id],z=Math.min(w/b,h/d);c.drawImage(im,l,t,b,d,x-b*z/2,y-d*z/2,b*z,d*z)}
function t(i,s,x,y,w,h,col){type(c,i,String(s),x,y,w,h,col)}
function titleBlock(x,y,w,h,col){
if(!title)return t(2,'',x,y,w,h*.84,col)
let words=title.trim().split(/ +/),n=Math.min(words.length,title.length>33?3:title.length>13?2:1),lines=[]
while(n>1){let target=words.join(' ').length/n,at=1;while(at<words.length-n+1&&Math.abs(words.slice(0,at+1).join(' ').length-target)<Math.abs(words.slice(0,at).join(' ').length-target))at++;lines.push(words.splice(0,at).join(' '));n--}lines.push(words.join(' '))
let height=h/lines.length*.84
for(let l of lines){let z=document.createElement('canvas').getContext('2d');z.font=(fonts[2]===10?'800 ':'')+'200px '+(family[fonts[2]]||family[10]);let m=z.measureText(l.toUpperCase());height=Math.min(height,w*(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)/Math.max(m.width,1))}
lines.forEach((s,i)=>t(2,s,x,y+(i-(lines.length-1)/2)*height*1.19,w,height,col))}
let gold='#efb644',paper='#f6f1e3'
if(j>=12){
let seed=2357,rand=()=> (seed=seed*16807%2147483647)/2147483647
function stroke(col,weight,...points){c.strokeStyle=col;c.lineWidth=weight;c.beginPath();for(let p=0;p<points.length;p+=2)c.lineTo(points[p],points[p+1]);c.stroke()}
function flare(x,y,w,h,color){c.save();c.translate(x,y);c.scale(w,h);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');rect(-1,-1,2,2,g);c.restore()}
function fog(x,y,w,h,col,opacity){let m=document.createElement('canvas');m.width=740;m.height=500;let b=m.getContext('2d');b.drawImage(cloudImage,0,0,740,500);b.globalCompositeOperation='source-in';b.fillStyle=col;b.fillRect(0,0,740,500);b.globalCompositeOperation='destination-in';b.save();b.scale(370,250);let mask=b.createRadialGradient(1,1,.38,1,1,1);mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0');b.fillStyle=mask;b.fillRect(0,0,2,2);b.restore();c.save();c.globalAlpha=opacity;c.globalCompositeOperation='screen';c.drawImage(m,x,y,w,h);c.restore()}
function grain(n){for(let i=0;i<n;i++){c.fillStyle=rand()<.5?'#fff2':'#0002';c.fillRect(rand()*1500,rand()*H,rand()*3,rand()*2)}}
function disc(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function seam(side,depth,bend,high,step,thread,glint){
const px=y=>side*(depth+bend*(y/high)**2)
c.save();c.lineCap='round'
for(let [off,width,tint] of [[0,10,'#01040c99'],[side*6,2,'#ffe8aa77'],[-side*6,2,'#ffe8aa55']]){
c.beginPath();for(let y=-high;y<=high;y+=2)c.lineTo(px(y)+off,y);c.strokeStyle=tint;c.lineWidth=width;c.stroke()}
for(let y=-high;y<high;y+=step){
c.save();c.translate(px(y),y);c.rotate(-Math.atan(side*2*bend*y/(high*high)));c.scale(step/36,step/36)
for(let d of [-1,1]){
let x=d*27,b=side*17;disc(x,b,9,'#e0c48a44');disc(x,b-1,7,'#03060d')
stroke('#0007',12,x,b,0,3);stroke(thread,8,x,b,0,0);stroke(glint,2,x,b-2,0,-2)}
c.restore()}c.restore()}
function dust(count,curve,spread){
c.save();c.globalCompositeOperation='lighter'
for(let n=0;n<count;n++){let x=rand()*W,y=curve(x)+(rand()+rand()+rand()-1.5)*spread*(.1+rand()**2),d=.45+rand()**5*3.6;c.globalAlpha=.19+rand()*.65
if(n%83===0)flare(x,y,d*5,d*5,'#e39236a0');rect(x,y,d,d*.87,n%3?'#bc792c':'#ffe3a2')}c.restore()}
function teamline(x,y,w,h){t(5,'Lions   /   '+team,x,y,w,h,paper)}
if(j>=18&&j<=20){
let banks=j===18,fire=j===19,halo=j===20,vs=H*.343,mid=750
rect(0,0,W,H,'#020917')
for(let side of [0,1]){
let dir=side?-1:1,col=side?hue:'#ed9b29',pale=side?'#a8d9ff':'#ffe1a1',x=side?(key==='d2'?1138:1160):340,y=H*(banks?.405:.36)
c.save();c.beginPath();c.moveTo(side?1500:0,0);c.lineTo(fire?868:750,0);c.lineTo(fire?528:750,H);c.lineTo(side?1500:0,H);c.clip()
flare(x,y,810,H*.85,col+(fire?'c5':'80'))
if(banks){
flare(x,H*.09,735,442,'#6199c099');fog(x-650,-H*.4,1300,H*1.29,'#c7e8ff',.68)
}else if(fire){
fog(x-740,-H*.58,1450,H*1.85,col,.95);flare(750,vs,515,H*.54,col+'cc')
}else{
let radius=wide?290:378
flare(x,y,radius*1.26,radius*1.26,col+'ff')
for(let n=0;n<6;n++){c.beginPath();c.arc(x,y,radius+n*14,0,7);c.strokeStyle=n===0?pale:n===2?col+'a6':pale+'38';c.lineWidth=n===0?6:2;c.shadowColor=col;c.shadowBlur=n===0?24:0;c.stroke()}
c.shadowBlur=0;disc(x,y,radius-5,'#020b1acc')
fog(x-670,y-490,1300,970,col,.5)
}
c.save();c.globalAlpha=banks?.78:fire?.72:.79;
let w=halo?(wide?545:666):fire?826:765,h=halo?(wide?484:649):wide?574:706
if(side&&key==='d2')w=halo?(wide?501:641):644
c.filter='saturate('+(banks?.72:fire?.87:.58)+')'
logo(side?key:'lion',x,y,w,h);c.restore()
if(banks){
let lx=side?1403:97,ly=H*.083
c.save();c.globalCompositeOperation='screen'
for(let n=0;n<6;n++){let p=lx+dir*(n-2)*24;let g=c.createLinearGradient(p,ly,p+dir*302,H*.59);g.addColorStop(0,'#dcf1ff65');g.addColorStop(1,'#639eff00');c.beginPath();c.moveTo(p,ly);c.lineTo(p+dir*(n*100+111),H*.704);c.lineTo(p+dir*(n*131+330),H*.686);c.fillStyle=g;c.fill()}
flare(lx,ly,436,255,'#7cc1ffde');flare(lx,ly,580,9,'#b7d8ffaf')
c.translate(lx,ly);c.rotate(dir*.245);for(let u=-3;u<=3;u++)for(let v=-1;v<2;v++){flare(u*22,v*20,39,35,'#b4c5ff9a');disc(u*22,v*20,6.5,'#ffffff')}
c.restore();fog(x-742,H*.273,1450,H*.57,'#759cc2',.58)
}else if(fire){
fog(750-530,H*-.21,1060,H*1.26,col,.95)
for(let n=0;n<1800;n++){let yy=rand()*H*.8,xx=868-340*yy/H-dir*(rand()**3*592),len=rand()**11*51+1;c.globalAlpha=rand()*.9;stroke(rand()<.3?paper:col,rand()*3+.2,xx,yy,xx-dir*len,yy-len*(.32+rand()))}c.globalAlpha=1
}else{
flare(x-dir*(wide?290:378),y,346,10,pale+'df');fog(x-643,H*.26,1280,H*.55,col,.66)}
let shade=c.createLinearGradient(0,0,0,H);for(let [a,s] of [[0,'#02091170'],[.32,'#02091104'],[.49,'#020b1982'],[.665,'#020a19e5'],[1,'#010813ff']])shade.addColorStop(a,s);rect(0,0,W,H,shade);c.restore()}
if(fire){
c.save();c.translate(750,vs);c.rotate(Math.atan(340/H));flare(0,0,84,H*.53,'#f79820d9');flare(0,0,12,H*.37,'#fff2c9ff');stroke('#fff6df',4,0,-H*.178,0,H*.18);c.restore()
}else if(banks){stroke('#a5c9e987',2,750,H*.175,750,H*.522);flare(750,vs,230,H*.417,'#8ac6ff69')}
else{flare(750,vs,384,222,'#1e44839c');stroke('#ebba65b0',3,566,vs,934,vs)}
flare(750,H*.044,587,H*.203,'#010714fa');flare(750,H*.088,484,H*.138,'#030815aa');flare(mid,vs,300,8,'#fff3d5c7');flare(mid,vs,86,75,'#ffe1a499')
dust(fire?2500:780,x=>H*(.52+.041*Math.cos(x/200)),H*.48);grain(16000)
t(6,'Oakmont Lions',750,H*.093,664,H*.059,'#ffcd6d')
c.save();c.translate(mid,vs);c.rotate(Math.PI/4);if(wide)c.scale(.77,.77);rect(-56,-56,112,112,gold);rect(-50,-50,100,100,'#050e1c');c.restore()
t(5,'VS',mid,vs,wide?58:79,wide?32:41,paper)
titleBlock(750,H*.688,1292,H*.353,paper)
teamline(750,H*.925,619,H*.047);rect(210,H*.923,219,5,gold);rect(1071,H*.923,219,5,hue)
}else if(j===15){
rect(0,0,W,H,'#030a16')
for(let side of [0,1]){let x=side?(key==='d2'?1140:1234):248,col=side?hue:'#de962b'
c.save();c.beginPath();c.moveTo(side?W:0,0);c.lineTo(870,0);c.lineTo(630,H);c.lineTo(side?W:0,H);c.clip()
flare(x,H*.36,790,H*.86,col+'77');fog(x-820,-H*.44,1700,H*1.43,col,.64)
c.globalAlpha=.54;c.filter='saturate(0.68)';logo(side?key:'lion',x,H*.424,side?(key==='d2'?707:940):902,wide?763:968);c.filter='none';c.globalAlpha=1
let shade=c.createLinearGradient(0,0,0,H);for(let [a,s] of [[0,'#020911bd'],[.32,'#02091125'],[.61,'#020b19cc'],[1,'#010813f9']])shade.addColorStop(a,s);rect(0,0,W,H,shade);c.restore()}
stroke('#050c18',20,830.4,H*.165,667,H*.845);stroke('#eed188',3,830.4,H*.165,667,H*.845)
flare(787,H*.345,395,8,'#ffc96eca');flare(787,H*.345,70,70,'#ffc96ea9')
dust(1800,x=>H*(.42+.17*Math.cos(x/230)),H*.59);grain(29000)
flare(750,H*.708,820,H*.35,'#030913ff')
t(6,'Oakmont Lions',750,H*.097,708,H*.063,gold)
c.save();c.translate(787,H*.345);c.rotate(Math.PI/4);if(wide)c.scale(.74,.74);rect(-53,-53,106,106,gold);rect(-48,-48,96,96,'#050e1c');c.restore();t(5,'VS',787,H*.345,wide?57:80,wide?29:39,paper)
titleBlock(750,H*(wide?.672:.667),1310,H*(wide?.335:.377),paper)
teamline(750,H*.925,618,H*.046);rect(195,H*.924,206,4,gold);rect(1099,H*.924,206,4,hue)
}else if(j===16){
rect(0,0,W,H,'#050c15');flare(750,H*.12,1005,H*1.06,'#193758')
fog(-150,-H*.55,1800,H*1.73,'#62849c',.26)
for(let n=0;n<43000;n++){let x=rand()*1500,y=rand()*H,s=rand()*4+1;rect(x,y,s,1.6,'#00000048');rect(x,y+1.6,s,1,'#c2d4df25')}
for(let side of [-1,1]){c.save();c.translate(750,H/2);seam(side,538,278,H*.6,wide?29:38,'#b67b31','#ffdb89');c.restore()}
flare(750,H*.15,345,H*.23,'#ce923c42');logo('lion',750,H*.162,H*.22,H*.235)
for(let side of [-1,1]){rect(750+side*253-94,H*.172,188,3,'#d8ad66');disc(750+side*368,H*.172,5,gold)}
t(6,'Oakmont Lions',750,H*.346,735,H*.062,gold)
titleBlock(750,H*.597,991,H*.343,paper)
rect(546,H*.819,408,3,'#af874c');teamline(750,H*.9,693,H*.054)
}else if(j===17||j===21){
let bx=wide?330:750,by=wide?300:291,rad=wide?192:174
rect(0,0,W,H,'#030813');flare(bx,by,745,532,'#984708aa')
fog(bx-900,by-564,1790,1120,'#d2771a',.73)
let path=x=>by+32-(x-bx)*.22+Math.sin((x-bx)/241)*95
for(let n=0;n<14;n++){let off=(rand()-.5)*144;c.beginPath();for(let x=0;x<=W;x+=6)c.lineTo(x,path(x)+off*Math.cos(x/418));c.strokeStyle='#da933837';c.lineWidth=rand()*2;c.stroke()}
dust(12500,path,420);dust(3200,path,98)
flare(bx,by,rad*1.46,rad*1.46,'#ffbe43')
if(j===21){let size=wide?458:367;flare(bx,by,size*.75,size*.72,'#ffb537c0');c.save();c.shadowColor='#ffb83a';c.shadowBlur=22;logo('lion',bx,by,size,size);c.restore();flare(bx-size*.30,by-size*.344,110,7,'#ffeaaacb');flare(bx-size*.30,by-size*.344,34,34,'#fff6dbbf')}else{
c.save();c.translate(bx,by);c.scale(rad/190,rad/190);c.rotate(-.4)
disc(0,0,193,'#efb459');c.beginPath();c.arc(0,0,190,0,7);c.clip()
let hide=c.createRadialGradient(-65,-99,5,-57,-84,296)
for(let [at,col] of [[0,'#fff5de'],[.37,'#edd7ac'],[.64,'#9e7547'],[.85,'#33261e'],[1,'#070c13']])hide.addColorStop(at,col)
rect(-200,-200,400,400,hide)
for(let n=0;n<8600;n++)rect(rand()*400-200,rand()*400-200,rand()*2,rand()*2,rand()<.5?'#fff5':'#22100238')
c.scale(.46,.46);for(let d of [-1,1])seam(d,151,231,414,31,'#842d1e','#e68a4f')
c.restore();flare(bx-rad*.66,by-rad*.76,136,9,'#ffeaaaee');flare(bx-rad*.66,by-rad*.76,49,49,'#fff6dbe9')}
let x=wide?1008:750
if(wide){let g=c.createLinearGradient(482,0,1270,0);g.addColorStop(0,'#04081200');g.addColorStop(.28,'#040812cc');g.addColorStop(1,'#040812ef');rect(482,0,1018,H,g)}
else{let g=c.createLinearGradient(0,441,0,H);g.addColorStop(0,'#02091600');g.addColorStop(.35,'#040914d6');g.addColorStop(1,'#030815ee');rect(0,441,W,H-441,g)}
t(6,'Oakmont Lions',x,H*(wide?.14:.063),wide?675:630,H*.058,gold)
titleBlock(x,H*(wide?.499:.686),wide?839:1280,H*(wide?.46:.349),paper)
teamline(x,H*(wide?.87:.927),536,H*.048)
for(let d of [-1,1])rect(x+d*325-33,H*(wide?.87:.927),66,4,gold)
}else if(j===12){c.save();c.translate(1500,0);c.scale(-1,1);
rect(0,0,W,H,'#061224');flare(1190,H*.53,850,H,'#b56a0e');fog(550,-230,1540,1410,'#ffb427',.93);fog(410,-300,1300,1300,'#ffdb7b',.7)
for(let q=0;q<62;q++){let x=rand()*800+815;c.globalAlpha=rand()*.52;stroke('#ffcd6f',rand()**5*20+1,x,0,x-H*.43,H)}c.globalAlpha=1
c.save();c.translate(1212,H*.5);c.scale(-1,1);logo('lion',0,0,wide?585:701,wide?660:876);c.restore()
fog(730,H*.72,1100,500,'#f7b339',.7)
let g=c.createLinearGradient(0,0,1010,0);g.addColorStop(0,'#041324');g.addColorStop(.69,'#05152af2');g.addColorStop(1,'#04142600');rect(0,0,W,H,g)
for(let i=0;i<1040;i++){let x=725+rand()*800,y=rand()*H,d=rand()**6*42;c.globalAlpha=rand();stroke('#ffdf8e',1+rand()*3,x,y,x+d*.55,y-d)}c.globalAlpha=1;grain(24000)
for(let s of [-1,1])for(let i=0;i<3;i++){let y=s===1?H:0;stroke(gold,11,60+41*i,y,88+i*41,y+s*64)}
c.restore();t(6,'Oakmont Lions',1040,H*.178,714,H*.066,gold)
titleBlock(1040,H*.50,776,H*.47,paper)
rect(701,H*.785,678,4,gold)
t(5,'Lions  /  '+team,1040,H*.864,634,H*.053,paper)
}else if(j===13){
c.drawImage(plate(1),0,0,W,H);rect(0,0,W,H,'#020d21a8')
let cy=H*(wide?.44:.34),rx=wide?352:399,ry=H*.225
flare(750,cy,873,H*.73,'#28577ddb');flare(750+rx,cy,454,367,hue+'c9')
for(let i=0;i<3;i++){let x=rx+32*i,y=ry+17*i;c.save();c.shadowBlur=i===0?24:0;c.shadowColor='#6bcaff';stroke(['#dbf4ff','#90cfff83','#8ebdfa44'][i],i?2:6,750-x,cy,750,cy-y,750+x,cy,750,cy+y,750-x,cy);c.restore()}
for(let side of [-1,1]){
let x=750+side*rx;stroke('#9be1ff88',2,x,cy,x+side*490,cy);flare(x,cy,270,17,'#99d8ff');flare(x,cy,35,35,'#ffffff')
for(let i=0;i<3;i++){let r=rx+107+i*31;stroke('#9bd9ff99',6,750+side*r,cy-25,750+side*(r-39),cy,750+side*r,cy+25)}}
fog(-520,-240,1070,1020,'#91cfff',.63);fog(1000,-190,1000,1100,'#a0cafa',.61)
grain(20000)
if(wide){logo('lion',192,cy,260,274);logo(key,1308,cy,260,274);flare(750,cy,518,202,'#021122fe');titleBlock(750,cy,704,194,C)}
else{logo('lion',578,cy,219,232);logo(key,922,cy,219,232);t(5,'VS',750,cy,84,51,gold);titleBlock(750,H*.756,1324,275,C)}
t(6,'Oakmont Lions',750,H*(wide?.092:.061),536,H*.041,gold)
for(let d of [-1,1])rect(750+d*364-69,H*.948,138,4,gold)
t(5,wide?'Lions  /  '+team:'Game Recap',750,H*.947,495,H*.038,C)
}else{
let g=c.createLinearGradient(0,0,0,H);for(let [p,col] of [[0,'#06162c'],[.35,'#172f4c'],[.57,'#bd663c'],[.709,'#ffbf59'],[.71,'#934b2b'],[1,'#051425']])g.addColorStop(p,col);rect(0,0,W,H,g)
fog(-200,-320,1800,H*.97,'#daa887',.38);flare(750,H*.664,790,H*.31,'#ffa430')
for(let i=0;i<123;i++){let x=rand()*1500,y=H*(.45+rand()*.205);stroke('#ffcd791f',rand()*6,x,y,x+rand()*243,y-6)}
c.fillStyle='#ffe5a3';c.beginPath();c.arc(750,H*.706,H*.124,0,7);c.fill()
for(let n=0;n<3;n++){let top=H*(.643+n*.034);c.beginPath();c.moveTo(0,.725*H);for(let x=0;x<=1502;x+=2){let y=top-(.05*Math.cos(x/240)+.018*Math.sin(x/66+n)+rand()*.012)*H;c.lineTo(x,y)}c.lineTo(1500,.727*H);c.fillStyle=['#ac5538','#713936','#1e2434'][n];c.fill()}
let y=H*.696;rect(0,y,W,12,'#07182b')
for(let x=-150;x<1500;x+=360){rect(x-8,y,19,H*.095,N);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+180,y-H*.175,x+360,y);c.strokeStyle=N;c.lineWidth=9;c.stroke();for(let u=1;u<15;u++){let b=u/15;rect(x+b*360,y-.35*H*b*(1-b),4,.35*H*b*(1-b))}}
for(let i=0;i<2200;i++){let q=rand()**1.4,x=750+(rand()-.5)*(128+q*560),yy=H*(.728+.272*q);c.globalAlpha=rand()*(1-q)*.84;rect(x,yy,rand()*83,rand()*4,'#ffb945')}c.globalAlpha=1;
for(let side of [0,1])for(let x=0;x<589;x+=3){let d=x/589,b=.38*(1-d)**1.5+rand()*.025;rect(side?1497-x:x,H*(1-b),4,H*b,N)}
grain(42000);t(6,'Oakmont Lions',750,H*.10,618,H*.066,gold)
titleBlock(750,H*.326,1344,H*.316,paper)
logo('lion',750,H*.87,H*.208,H*.211);t(5,'Oakmont',750-H*.277,H*.883,H*.272,H*.05,paper);t(5,team,750+H*.277,H*.883,H*.272,H*.05,paper)
}
}else if(j===9){

let im=image,fh=H*(wide?.54:.59),scale=Math.max(W/im.width,fh/im.height)*crop.z/100,sw=W/scale,sh=fh/scale
rect(0,0,W,H,N);c.drawImage(im,(im.width-sw)*crop.x/100,(im.height-sh)*crop.y/100,sw,sh,0,0,W,fh)
let g=c.createLinearGradient(0,0,0,fh);g.addColorStop(0,'#03162d55');g.addColorStop(.32,'#03162d08');g.addColorStop(.9,'#03162d00');g.addColorStop(1,'#03162d77');rect(0,0,W,fh,g)

rect(0,fh-6,750,9,gold);rect(750,fh-6,750,9,s.solo?gold:hue)
let mid=(fh+H)/2;logo('lion',161,mid,237,wide?207:256);if(!s.solo)logo(key,1339,mid,240,wide?207:256)
titleBlock(750,mid-H*.04,863,(H-fh)*.62,paper)
t(6,'Oakmont Lions',750,H*.942,639,H*.044,gold)
}else if(j===10){
rect(0,0,W,H,paper);for(let i=0;i<1500;i+=23)rect(i,0,1,H,'#684f2a12')
c.fillStyle=gold;c.beginPath();c.moveTo(0,0);c.lineTo(540,0);c.lineTo(381,H);c.lineTo(0,H);c.fill();c.translate(-23,0);c.fillStyle=N;c.fill();c.translate(23,0)
logo('lion',204,H*.48,355,H*.61);t(6,'Oakmont Lions',995,H*.15,748,H*.073,N);rect(594,H*.26,801,7,gold)
titleBlock(987,H*.54,889,H*.448,N);rect(528,H*.816,867,4,N);t(5,'Oakmont  /  '+(key==='bandidos'?'Biscuitville Town Square':city),963,H*.902,827,H*.047,N)
}else{
c.drawImage(backdrop(),0,(1000-H)/2,W,H,0,0,W,H);rect(0,0,W,H,'#04122688')
let x=wide?405:750
t(6,'Oakmont Lions',x,H*.12,wide?611:790,H*.064,gold)
titleBlock(x,H*(wide?.49:.366),wide?695:1360,H*(wide?.478:.31),C)
if(wide)t(5,'Final',x,524,366,47,gold)
for(let i=0;i<2;i++){let xx=wide?829:124+i*641,yy=wide?76+235*i:605,b=wide?586:610,d=wide?210:278;rect(xx,yy,b,d,N);rect(xx,yy,b,10,i?hue:gold);logo(i?key:'lion',xx+111,yy+d*.53,165,d*.72);t(5,i?team:'Lions',xx+316,yy+d*.54,218,46,C);t(7,i?a:r,xx+b-85,yy+d*.53,127,d*.55,gold)}
if(!wide)t(5,'Final',750,941,350,40,gold)}
}
 if(photo(mode)&&!image){
  cv.width=mode<4?1080:1500;cv.height=mode<4?1350:wide?600:1000;
  const c=cv.getContext('2d');c.fillStyle=N;c.fillRect(0,0,cv.width,cv.height);
  type(c,0,'Choose a local photo',cv.width/2,cv.height/2,cv.width*.8,90,Y)
 }else if(mode===0)game(cv,0);
 else if(mode===1)finalCard(cv,0);
 else if(mode<6)poster(cv,mode-2);
 else if(mode<9)newsCover(cv);
 else cover(cv,mode,[head,0,stat(0),stat(3)],wide);
 if(cv!==canvas){
  canvas.width=Math.round(cv.width*scale);canvas.height=Math.round(cv.height*scale);
  canvas.getContext('2d').drawImage(cv,0,0,canvas.width,canvas.height);cv.width=1
 }
}


 function ink(c,i,t,x,y,max,h,color,align=1){let v=i===3||i===5;t=(i===8?t:t.toUpperCase()).replace(/[–—]/g,'-').replace(/’/g,"'");if(v&&[...t].some(ch=>ch!==' '&&!Object.hasOwn(alphabet,ch))){i=0;v=false}c.save();c.fillStyle=c.strokeStyle=color;c.font=(i===10?'800 ':'')+'200px '+(family[i]||family[10]);let m=c.measureText(t),path=v?shape(t,i,c):null,w=v?path.width:m.actualBoundingBoxLeft+m.actualBoundingBoxRight,hh=v?126:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
let k=Math.min(max/Math.max(w,1),h/Math.max(1,hh));c.translate(x-w*k/2+(align-1)*(max-w*k)/2,y-hh*k/2);c.scale(k,k);if(v)path.draw();else c.fillText(t,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);c.restore()}

// Editing is composited after the native artwork. Never paint handles into the export.
export function composite(canvas,base,layers){
 canvas.width=base.width;canvas.height=base.height;
 const c=canvas.getContext('2d');c.drawImage(base,0,0);
 for(const t of layers){
  if(!t.visible||!t.text.trim())continue;
  if(t.native&&!t.changed){t.native(c);continue}
  const lines=t.text.split('\n'),gap=t.size*1.12;
  c.save();c.translate(t.x,t.y);c.rotate(t.angle||0);
  lines.forEach((line,i)=>{if(line.trim())ink(c,codes[t.face],line,0,(i-(lines.length-1)/2)*gap,t.max,t.size,t.color,t.align)});
  c.restore();
 }
}
