const identityClock=(()=>{
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const wall=t=>fmt.format(t).replace(' ','T')
function et(s){if(!s)return NaN;let z=Date.parse(s+'Z'),m=[4,5].map(x=>z+x*3600000).filter(t=>isFinite(t)&&wall(t)===s);return m.length===1?m[0]:NaN}
function span(d){let a=et(d.start),b=et(d.launch),c=d.end?et(d.end):Infinity;return {a,b,c,valid:a<b&&b<c&&[d.name,d.title,d.copy,d.welcome].every(s=>s.trim())&&!!d.support.trim()&&(!d.end||c>b+9000)}}
function stateAt(d,t,mode='',hold=0){
 let {a,b,c,valid}=span(d),status=!valid?'Invalid draft':!Number.isFinite(t)?'Time unavailable':mode==='off'?'Disabled':t>=c?'Completed':mode==='pause'?'Paused':mode==='manual'?'Manual':t<a?'Scheduled':t>=b?'Launched':'Active'
 let time=['Paused','Manual'].includes(status)?hold:t,show=['Active','Paused','Manual','Launched'].includes(status)
 let progress=Math.min(1,Math.max(0,(time-a)/(b-a)))||0
 return {status,phase:!show||time>=b+9000?'site':time>=b?'reveal':'teaser',progress,elapsed:time-b,seconds:show?(b-time)/1000:0,date:time,label:valid?wall(b).replace('T',' · ')+' ET':'',d}
}

function effective(d,n,m,h,release){
 const x=stateAt(d,n,m,h),{b}=span(d)
 if(x.phase==='teaser')return 'Teaser'
 if(!release||n<b)return 'Existing site'
 return x.phase==='reveal'&&n<b+9000?'Reveal eligible':'Home'
}
return {et,wall,span,stateAt,effective}})()