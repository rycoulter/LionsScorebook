// Retain the January 1 shell until the approved destination and public service agree.
;(async()=>{
 const legacy=()=>{const s=document.createElement('script');s.src='/lion-dec30.js';document.body.append(s)}
 if(location.origin!=='https://www.oakmontlions.com'||Date.now()<Date.parse('2027-01-15T18:00:00Z'))return legacy()
 try{
  const read=async u=>{
   const r=await fetch(u,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)})
   if(r.status!==200)throw Error()
   return r
  }
  const marker=async()=>{if((await(await read('/clubhouse-ready.txt')).text()).trim()!=='oakmont-public-20270115T1800Z-v1')throw Error()}
  await marker()
  const readiness=await read('https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/lions-public/ready')
  if(!readiness.headers.get('cache-control')?.includes('no-store')||(await readiness.json()).release!=='jan15-r5')throw Error()
  const html=await(await read('/r15/index.html')).text()
  if(!html.includes('name="oakmont-release" content="jan15-r5"'))throw Error()
  await marker()
  const url=new URL('/r15/index.html',location.origin)
  url.searchParams.set('from',location.pathname+location.search+location.hash)
  location.replace(url.href)
 }catch{return legacy()}
})()
