;(async()=>{
 const lock=()=>{document.body.removeAttribute('data-starting');document.body.innerHTML="<main id=\"lionsGate\"><div class=\"entry-grid\"><div class=\"brand\"><img src=\"assets/branding/2027/lions-head.svg\" alt=\"\"><strong class=\"team\">Oakmont Lions</strong><div class=\"sport\">Baseball</div></div><section class=\"access\" aria-labelledby=\"gateTitle\"><div class=\"tag\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"10\" width=\"14\" height=\"11\" rx=\"2\"/><path d=\"M8 10V7a4 4 0 0 1 8 0v3M12 15v2\"/></svg>Team staff</div><h1 id=\"gateTitle\">Clubhouse sign in</h1><form method=\"post\"><label for=\"gateEmail\">Email address</label><input id=\"gateEmail\" type=\"email\" required autocomplete=\"username\" autocapitalize=\"none\" spellcheck=\"false\" placeholder=\"you@example.com\"><label for=\"gatePassword\">Password</label><div class=\"pwd\"><input id=\"gatePassword\" type=\"password\" required autocomplete=\"current-password\" placeholder=\"Enter your password\"><button class=\"eye\" type=\"button\" aria-label=\"Show password\" aria-pressed=\"false\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M2 12Q12 -3 22 12Q12 27 2 12Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M3 3L21 21\"/></svg></button></div><button type=\"submit\">Sign in <svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M4 12H20M13 5L20 12L13 19\"/></svg></button><p role=\"status\" aria-live=\"polite\"></p></form><div class=\"return\"><a href=\"/\"><svg aria-hidden=\"true\" viewBox=\"0 0 24 24\"><path d=\"M4 12H20M11 5L4 12L11 19\"/></svg>View public homepage</a></div></section></div></main>"}
 try{
 if(location.origin!=='https://www.oakmontlions.com'||location.pathname!=='/staff.html'||window.top!==window||ScorebookSupabase.environment!=='prod')throw Error()
 const api=window.ScorebookSupabaseStorage,client=api.getClient()
 const verify=async()=>{
 const u=(await client.auth.getUser()).data.user
 if(!u?.email)return false
 const r=await api.isAdminEmail(u.email)
 return !r.error&&r.data===true
 }
 const hint=value=>{try{
  if(value)localStorage.setItem('oakmont.club.link','1')
  else localStorage.removeItem('oakmont.club.link')
  return localStorage.getItem('oakmont.club.link')==='1'
 }catch{return false}}
 const requested=location.hash==='#clubhouse'
 if(!await verify()){
 hint(false)
 lock()
 const form=document.querySelector('main form')
 const eye=form.querySelector('.eye');eye.onclick=()=>{const p=form.querySelector('#gatePassword'),show=p.type==='password';p.type=show?'text':'password';eye.setAttribute('aria-pressed',String(show));eye.setAttribute('aria-label',show?'Hide password':'Show password')}
 form.onsubmit=async e=>{
 e.preventDefault()
 const [email,password]=form.querySelectorAll('input'),btn=form.querySelector('[type=submit]');if(btn.disabled)return;form.querySelector('[role=status]').textContent=''
 btn.disabled=true
 try{
 const r=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value})
 if(r.error||!await verify())throw Error()
 const shortcut=hint(true);location.replace(requested||!shortcut?'/staff.html#clubhouse':'/')
 }catch{password.value='';form.querySelector('[role=status]').textContent='Staff access unavailable.'}
 finally{btn.disabled=false}
 }
 return
 }

 const shortcut=hint(true)
 client.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'){hint(false);location.replace('/')}})
 if(!requested&&shortcut){location.replace('/');return}
 // Reuse the original verified Clubhouse entry. Let the app finish restoring any active game.
 const finishEntry=()=>document.documentElement.removeAttribute('data-club-loading')
 document.documentElement.setAttribute('data-club-loading','')
 const app=document.createElement('script')
 app.onerror=finishEntry
 app.src='/club434/app.js?v=private434-edits-1'
 app.onload=()=>{
  const until=Date.now()+30000
  const timer=setInterval(()=>{
   if(Date.now()>until||document.querySelector('#club[open]')||['score','lineupSetup'].includes(currentView)){clearInterval(timer);finishEntry();return}
   const entry=document.querySelector('[data-club-entry]:not([hidden])')
   if(!entry||document.body.hasAttribute('data-starting')||!supabaseAdminEmail||accessMode!=='admin')return
   clearInterval(timer)
   try{if(currentView==='home')entry.click()}finally{finishEntry()}
  },100)
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('[data-v8-view="home"],[data-view="home"]')
  if(!link||link.closest('#club')||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return
  event.preventDefault();event.stopImmediatePropagation();location.replace('/')
 },true)
 document.body.append(app)
 }catch{lock();document.querySelector('main form').replaceWith('Staff access unavailable.')}
})()
