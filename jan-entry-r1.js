;(async()=>{
 const start=Date.parse('2027-01-01T05:00:00Z')
 const staff=location.pathname==='/staff.html'
 if(!['www.oakmontlions.com','oakmontlions.com'].includes(location.hostname))throw Error()
 if(location.protocol!=='https:' || location.hostname==='oakmontlions.com'){
   const canonical=new URL(location.href)
   canonical.protocol='https:'
   canonical.hostname='www.oakmontlions.com'
   location.replace(canonical.href)
   return
 }

 const main=document.getElementById('notice')
 function load(src){
   return new Promise((resolve,reject)=>{
     const el=document.createElement('script')
     el.onload=resolve
     el.onerror=reject
     el.src=src
     document.head.append(el)
   })
 }
 function check(){
   if(Date.now()<start)return
   // Never discard an open staff workspace at midnight.
   if(typeof isAdminMode==='function' && isAdminMode())return
   location.reload()
 }
 if(!staff && Date.now()>=start){
   document.querySelector('#legacy').remove()
   document.title='Oakmont Lions Baseball'
   main.innerHTML='<h1>Oakmont Lions Baseball</h1><p>We’re preparing our new home.</p><a href="">Check for updates</a>'
   if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration('/').then(r=>r?.update()).catch(()=>{})
   await load('/identity/visitor.js')
   return
 }
 if(!staff){
   if(!['/','/index.html'].includes(location.pathname)){
     const path=new URL(location.href)
     path.searchParams.set('route',path.pathname.replace(/\/+$/,'')||'/')
     path.pathname='/'
     location.replace(path.href)
     return
   }
   function arm(){
     const left=start-Date.now()
     if(left<=0)return check()
     setTimeout(arm,Math.min(left,3600000))
   }
   arm()
   for(const e of ['focus','pageshow','visibilitychange'])window.addEventListener(e,check)
 }
 if(new URLSearchParams(location.search).get('supabaseEnv')?.trim().toLowerCase()==='qa'||localStorage.getItem('oakmont:supabaseEnv')?.trim().toLowerCase()==='qa')throw Error()
 const view=document.querySelector('#legacy').content
 const scripts=Array.from(view.querySelectorAll('script'),el=>{el.remove();return el.getAttribute('src')})
 const auth=s=>s.includes('supabase')
 const optional=s=>s.includes('cdn.jsdelivr.net')
 const style=document.createElement('link')
 style.rel='stylesheet'
 style.href='/styles.css?v=2026.08.10-build-341'
 document.head.append(style)
 if(staff){
   if(location.search)history.replaceState(null,'','/staff.html')
   for(const s of scripts.filter(auth))await load(s)
   const api=window.ScorebookSupabaseStorage
   if(window.ScorebookSupabase.environment!=='prod')throw Error()
   const client=api.getClient()
   if(!client)throw Error()
   async function verified(){
     const {data,error}=await client.auth.getUser()
     if(error||!data?.user?.email)return false
     const grant=await api.isAdminEmail(data.user.email)
     return !grant.error&&grant.data===true
   }
   if(!await verified()){
     main.innerHTML='<h1>Team Staff Sign In</h1><form method="post"><label>Email<input required type="email" autocomplete="username"></label><label>Password<input required type="password" autocomplete="current-password"></label><button type="submit">Sign In</button></form><p role="status"></p><a href="/">Return to Oakmont Lions</a>'
     const form=main.querySelector('form')
     await new Promise(done=>{
       form.onsubmit=async e=>{
         e.preventDefault()
         const [email,password,button]=form.elements
         if(button.disabled)return
         button.disabled=true
         try{
           const result=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value})
           if(!result.error&&await verified())return done()
           if(!result.error)await client.auth.signOut({scope:'local'})
         }catch{}finally{password.value='';button.disabled=false}
         main.querySelector('[role=status]').textContent='Unable to verify administrator access. Please try again.'
       }
     })
   }
   client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')location.replace('/')})
 }
 document.body.replaceChildren(view)
 document.getElementById('launch-style').remove()
 for(const s of scripts){
   if(staff&&auth(s))continue
   if(s.includes('supabase-storage')&&window.ScorebookSupabase?.environment!=='prod')throw Error()
   try{await load(s)}catch(e){if(!optional(s))throw e}
 }
 if(staff && typeof updateBrowserRouteForView==='function'){
   updateBrowserRouteForView=()=>{}
   history.replaceState(null,'','/staff.html')
 }
})().catch(()=>{
 const msg=document.getElementById('notice')||document.body.appendChild(document.createElement('p'))
 msg.textContent='Oakmont Lions Baseball is temporarily unavailable. Please reconnect and refresh.'
})

