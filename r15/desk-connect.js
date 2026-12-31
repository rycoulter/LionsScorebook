const lionsBase='https://oxtikmowvunvicgvvdqa.supabase.co/functions/v1/'
const editorRoute=location.pathname==='/r15/editor.html'
if(!editorRoute){
 const from=new URLSearchParams(location.search).get('from')||'/'
 const url=new URL(from,location.origin)
 if(url.origin!==location.origin||!/^\/(?:index\.html|[a-z0-9-]+(?:\/[a-z0-9-]+)*)?\/?$/i.test(url.pathname)||/^\/(?:staff|r15|editor)(?:\/|$)/i.test(url.pathname))url.href=location.origin+'/'
 history.replaceState(null,'',url.pathname+url.search+url.hash)
}
async function pressRequest(path,options={}){
 if(!editorRoute||!/^\/(?:private\/editor\/(?:session|save|read)|media\/(?:artwork\/[a-f0-9-]{36}(?:\/thumb)?|library|private\/[a-z0-9-]+\/display))$/.test(path))throw Error('Unsupported request')
 const config=window.ScorebookSupabase
 if(config?.environment!=='prod'||new URL(config.url).origin!==new URL(lionsBase).origin)throw Error('Configuration mismatch')
 const {data:{session}}=await config.getClient().auth.getSession()
 if(!session?.access_token||!Number.isFinite(session.expires_at)||session.expires_at*1000<=Date.now())throw Error('Sign in again')
 if(path==='/media/library')options={method:'GET'}
 const headers=new Headers(options.headers)
 headers.set('Authorization','Bearer '+session.access_token)
 if(path==='/private/editor/save'){
  const body=JSON.parse(options.body)
  body.command=crypto.randomUUID()
  options={...options,body:JSON.stringify(body)}
 }
 const send=()=>fetch(lionsBase+'lions-editor'+path,{...options,headers,credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})
 let r
 try{r=await send()}catch(err){
  if((path!=='/private/editor/save'&&!path.startsWith('/media/artwork/'))||!navigator.onLine)throw err
  const again=(await config.getClient().auth.getSession()).data?.session
  if(!again||again.access_token!==session.access_token||session.expires_at*1000<=Date.now())throw err
  r=await send()
 }
 if([401,403].includes(r.status))lockEditor()
 return r
}

