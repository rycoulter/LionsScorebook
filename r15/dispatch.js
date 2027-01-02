// Retain the January 1 shell until the approved destination and public service agree.
;(async()=>{
 const legacy=()=>{const s=document.createElement('script');s.src='/lion-dec30.js';document.body.append(s)}
 if(location.origin!=='https://www.oakmontlions.com')return legacy()
 if(location.search==='?lions-hold=1'){history.replaceState(null,'','/');return legacy()}
 try{
  const read=async u=>{
   const r=await fetch(u,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)})
   if(r.status!==200)throw Error()
   return r
  }
  const marker=async()=>{if((await(await read('/clubhouse-ready.txt')).text()).trim()!=='oakmont-full434-reviewed-v1')throw Error()}
  await marker()
  const html=await(await read('/r15/index.html')).text()
  if(!html.includes('name="oakmont-release" content="full434-1"'))throw Error()
  await marker()
  const url=new URL('/r15/index.html',location.origin)
  url.searchParams.set('rev','59e875b8044611eb')
  url.searchParams.set('from',location.pathname+location.search+location.hash)
  location.replace(url.href)
 }catch{return legacy()}
})()
