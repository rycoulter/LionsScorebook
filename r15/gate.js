// Public browser guard. Service independently enforces the launch time and release pin.
window.launchCheck=(async()=>{
 const start=0 // authority is the live release response and marker
 const get=async path=>{
  const r=await fetch(path,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4500)})
  if(r.status!==200)throw Error()
  return r
 }
 const marker=async()=>{if((await(await get('/clubhouse-ready.txt')).text()).trim()!=='oakmont-full434-reviewed-v1')throw Error()}
 try{
  if(window!==top||location.origin!=='https://www.oakmontlions.com'||Date.now()<start)throw Error()
  await marker()
  const r=await get(lionsBase+'lions-public/ready')
  if(!r.headers.get('cache-control')?.includes('no-store')||(await r.json()).release!=='full434-1')throw Error()
  await marker()
  if(Date.now()<start)throw Error()
  return true
 }catch{return false}
})()
addEventListener('load',async()=>{
 if(!await launchCheck){location.replace('/');return}
 const script=document.createElement('script')
 script.src='/r15/identity/visitor.js'
 script.onload=()=>document.documentElement.removeAttribute('data-release-hold')
 script.onerror=()=>location.replace('/')
 document.head.append(script)
},{once:true})
