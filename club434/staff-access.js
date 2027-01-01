;(async()=>{
 const lock=()=>{document.body.removeAttribute('data-starting');document.body.innerHTML='<main style="padding:3rem;background:#03162d;color:white"><h1>Team Staff Sign In</h1><form><label>Email <input required type="email" autocomplete="username"></label> <label>Password <input required type="password" autocomplete="current-password"></label> <button>Sign in</button><p role="status"></p></form><a style="color:white" href="/">Back to Home</a></main>'}
 try{
 if(location.origin!=='https://www.oakmontlions.com'||location.pathname!=='/staff.html'||window.top!==window||ScorebookSupabase.environment!=='prod')throw Error()
 const api=window.ScorebookSupabaseStorage,client=api.getClient()
 const verify=async()=>{
 const u=(await client.auth.getUser()).data.user
 if(!u?.email)return false
 const r=await api.isAdminEmail(u.email)
 return !r.error&&r.data===true
 }
 if(!await verify()){
 lock()
 const form=document.querySelector('main form')
 form.onsubmit=async e=>{
 e.preventDefault()
 const [email,password,btn]=form.elements
 btn.disabled=true
 try{
 const r=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value})
 if(r.error||!await verify())throw Error()
 location.replace('/staff.html')
 }catch{password.value='';form.querySelector('[role=status]').textContent='Staff access unavailable.'}
 finally{btn.disabled=false}
 }
 return
 }
 client.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')location.replace('/')})
 const app=document.createElement('script');app.src='/club434/app.js?v=private434-edits-1';document.body.append(app)
 }catch{lock();document.querySelector('main form').replaceWith('Staff access unavailable.')}
})()