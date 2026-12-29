// Release configuration. January 15 Eastern standard time, 24-hour HH:mm.
;(() => {
  const config = { enabled: true, easternTime: '13:00' }
  if (!config.enabled || window !== top || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(config.easternTime)) return
  const siteAt = Date.parse('2027-01-15T' + config.easternTime + ':00-05:00')
  const end = Date.parse('2026-12-30T17:00:00Z')
  const start = Date.parse('2026-12-29T15:45:00Z')
  const span = end - start
  const root = new URL('../', document.currentScript.src)
  if (!Number.isFinite(end)) return
  if (!(span > 0)) return
  let waiting, launched = false
  function checkStart() {
    if (launched) return
    clearTimeout(waiting)
    const now = Date.now()
    launched = true
    for (const ev of ['pageshow','visibilitychange','focus']) window.removeEventListener(ev,checkStart,true)
    present(now)
  }
  for (const ev of ['pageshow','visibilitychange','focus']) window.addEventListener(ev,checkStart,true)
  checkStart()
  function present(arrived) {
    const box = document.createElement('dialog')
    box.setAttribute('aria-label','Oakmont Lions website launch')
    box.id = 'identity-visitor'
    box.style.cssText = 'position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;border:none;padding:0;background:#040e19;overflow:hidden;color:white'
    const frame = document.createElement('iframe')
    frame.title = 'Oakmont Lions website and identity reveal'
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;visibility:hidden'
    const status = document.createElement('p')
    status.style.cssText = 'padding:2rem;color:white'
    status.setAttribute('role','status')
    status.textContent = 'Preparing the Oakmont Lions reveal…'
    let timer, raf, render, broken = false
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    function finish(remember) {
      if (!box.isConnected || Date.now() < end) return
      // No approval marker or redirect to an unfinished site.
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      box.close()
      box.remove()
      for (const event of ['storage','pageshow','visibilitychange','focus']) window.removeEventListener(event,wake,true)
      const focus = () => {
        const h = [...document.querySelectorAll('.oh-mast h1,main h1, [data-lions-v8] h1,main')].find(el=>el.getClientRects().length)
        if (h && document.activeElement === document.body) {
          h.tabIndex = -1
          h.focus({preventScroll:true})
        }
      }
      focus()
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',focus,{once:true})
    }
    function wake() {
      if (!box.isConnected) return
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      const ms = Date.now() - end

      if (broken) {
        if (ms >= 0) { status.textContent='The Lions. Reimagined. Website coming soon. Refresh to see the logo.'; return }
        status.textContent = 'The new Lions logo arrives December 30 at noon Eastern. Refresh for the countdown.'
      } else if (render) {
        try { render(ms) } catch { fail(); return }
      }
      if (!box.isConnected) return
      if (!broken && render && ms >= 0 && arrived < end && !reduced.matches && ms < 2600) {
        raf = requestAnimationFrame(wake)
      } else timer = setTimeout(wake, ms < 0 ? Math.min(1000,-ms) : 1000)
    }
    function fail() {
      clearTimeout(timeout)
      broken = true
      frame.remove()
      status.hidden = false
      wake()
    }
    box.oncancel = event => event.preventDefault()
    frame.onload = async () => {
      try {
        const fan = frame.contentWindow, doc = fan.document
        if (!fan.display) throw Error()
        const fit = doc.createElement('style')
        fit.textContent = "body.public[data-phase] #scene{\n inset:0;overflow:auto;outline:none;\n padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)\n}\nbody.public #scene #leave{\n display:block;position:static;min-height:48px;margin:22px 0 0;padding:12px 20px;\n background:#d6a151!important;color:#03162d;opacity:1;\n font:700 15px/1.25 Inter,sans-serif;border-radius:8px;border:0;letter-spacing:.01em\n}\nbody.public #scene #leave:focus-visible{outline:3px solid #f4f1ea;outline-offset:4px}\nbody.public #scene #leave[hidden]{visibility:hidden;pointer-events:none}\nbody.public[data-phase=teaser] #scene .foot{display:none}\nbody.public[data-phase=teaser] #scene .lit{\n mask-image:linear-gradient(152deg,#000 0%,#000e calc(var(--litEnd) - 37%),transparent var(--litEnd)),radial-gradient(ellipse 48% 35% at 65% 74%,rgba(0,0,0,var(--shade)),#000);\n mask-composite:intersect\n}\n@media(max-width:700px){\n #scene .hero{flex:1 0 auto}\n #scene .art{height:min(33svh,320px)}\n #scene .lion{width:min(82%,31svh)}\n #scene .copy{padding:0 6vw 14px}\n body.public #scene #leave{width:100%;margin-top:16px}\n #scene .mast{font-size:clamp(16px,5.5vw,22px);padding:14px 6vw;white-space:nowrap}\n #scene .description{margin-bottom:12px}\n}\n@media(max-height:720px) and (max-width:700px){\n #scene .art{height:28svh}\n #scene .lion{width:26svh}\n #scene .mast{padding-block:10px}\n #scene .kicker{margin-bottom:7px}\n #scene .timer-label{margin-bottom:5px}\n #scene .description{font-size:13px}\n}\n@media(orientation:landscape) and (min-width:540px) and (max-height:540px){\n #scene .mast{padding:6px 4%;font-size:18px;flex:none}\n #scene .hero{display:grid;grid-template-columns:54% 46%;flex:1 0 auto;min-height:0;align-items:center}\n #scene .art{position:absolute;inset:0 0 0 52%;height:auto;width:auto;display:grid;place-items:center}\n #scene .lion{width:min(40vw,68vh);max-height:none}\n #scene .copy{max-width:100%;min-width:0;padding:4px 0 10px 7%}\n #scene .kicker{font-size:10px;margin-bottom:5px}\n #scene h1{font-size:clamp(31px,10.6vh,62px);margin:0 0 7px}\n #scene .description{font-size:13px;line-height:1.3;margin-bottom:8px}\n #scene .timer-label{font-size:10px;margin-bottom:4px}\n #scene .timer{grid-template-columns:repeat(4,1fr);gap:4px;max-width:340px}\n #scene .timer strong{font-size:clamp(27px,9vh,50px);line-height:1}\n #scene .timer span{font-size:13px;margin-top:3px;line-height:1.05}\n #scene .foot{padding:0 4% 6px;font-size:11px;flex:none}\n body.public #scene #leave{margin-top:11px;padding:10px 15px;min-height:44px;font-size:14px;width:auto}\n}\nbody.public #scene #leave[hidden]{display:none}\nbody.public[data-phase=teaser] #scene{padding-bottom:calc(56px + env(safe-area-inset-bottom))}\n#scene .maintenance{\n margin:18px 0 0;max-width:420px;color:#deddd8;font:400 15px/1.45 Inter,sans-serif;text-wrap:pretty\n}\nbody.public[data-phase=reveal] #scene .copy:not(:has(button))::after{content:\"\";display:block;height:70px}\n@media(max-width:700px){\n #scene .maintenance{margin-top:14px;font-size:14px;line-height:1.4}\n body.public[data-phase=reveal] #scene .copy:not(:has(button))::after{height:64px}\n}\n@media(orientation:landscape) and (min-width:540px) and (max-height:540px){\n body.public[data-phase=teaser] #scene{padding-bottom:env(safe-area-inset-bottom)}\n #scene .maintenance{margin-top:11px;font-size:13px;line-height:1.35}\n body.public[data-phase=reveal] #scene .copy:not(:has(button))::after{height:55px}\n}\n" + '\n@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}'
        doc.head.append(fit)
        const scene = doc.querySelector('#scene'), action = doc.querySelector('#leave')
        const marker = doc.createElement('span')
        marker.id = 'leave'
        marker.hidden = true
        action.replaceWith(marker)
        doc.querySelector('#enter').remove()
        doc.title='Oakmont Lions | Logo reveal'
        const tagline=doc.querySelector('.reveal-copy .kicker'); if(tagline)tagline.textContent='Oakmont Lions Baseball'
        action.textContent = 'CHECK FOR UPDATES →'
        let checking=false,ready=false
        const message = doc.createElement('p')
        message.setAttribute('role','status')
        message.className='maintenance'
        async function availability(enter=false) {
          if (checking || Date.now()<siteAt || !box.isConnected) return
          checking=true
          const controller=new AbortController(),limit=setTimeout(()=>controller.abort(),4500)
          try {
            const res=await fetch(new URL('clubhouse-ready.txt',root),{credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal})
            if(res.status!==200 || (await res.text()).trim()!=='oakmont-public-20270115T1800Z-v1') throw Error()
            if(Date.now()<siteAt || !action.isConnected || !box.isConnected)return
            if(enter && ready) {
              for(const store of ['localStorage','sessionStorage']){
                try{window[store].setItem('oakmont.identity.'+root.pathname+siteAt,'entered');break}catch{}
              }
              location.reload()
              return
            }
            ready=true
            action.textContent='ENTER THE NEW WEBSITE →'
            message.textContent='The new site is ready.'
          } catch {
            ready=false
            message.textContent='We’re putting the finishing touches on our new home. Please check back soon.'
            action.textContent='CHECK FOR UPDATES →'
          } finally {
            clearTimeout(limit)
            checking=false
          }
        }
        action.onclick=()=>availability(true)
        scene.tabIndex = -1
        const note = doc.createElement('p')
        note.className = 'maintenance'
        note.textContent = 'December 30, 2026 · Noon Eastern'
        doc.querySelector('.timer-label').textContent='New logo reveal'
        doc.querySelector('.timer').setAttribute('aria-label','Time until the new logo reveal')
        doc.querySelector('.teaser-copy').append(note)
        doc.querySelector('.timer').setAttribute('role','timer')
        doc.addEventListener('keydown', e => {
          if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation() }
          if (e.key === 'Enter' && action.isConnected && !e.repeat) { e.preventDefault(); action.click() }
        },true)
        await Promise.all([...doc.images].map(i=>i.decode()))
        if (!box.isConnected || broken) return
        clearTimeout(timeout)
        const d = {title:'A new era is coming.',copy:'The new look of Oakmont Lions Baseball.',welcome:'THE LIONS. REIMAGINED.',support:'Website coming soon. January 15, 2027 at 1 PM Eastern.'}
        let previous
        render = ms => {
          const state = Date.now()>=siteAt ? 'handoff' : ms < 0 ? 'teaser' : arrived < end && !reduced.matches && ms < 2600 ? 'sweep' : 'hold'
          const progress = Math.min(.9999,Math.max(0,1+ms/span))
          if (previous !== state) {
            if (state === 'handoff') {
              marker.remove()
              doc.querySelector('.copy').append(message,action)
              availability()
            } else if (action.isConnected) action.replaceWith(marker)
          }
          fan.display({phase:ms < 0?'teaser':'reveal',seconds:Math.max(0,-ms/1000),elapsed:state==='handoff'||state==='hold'?5000:ms,progress,d,label:'',playing:false})
          const x = Math.max(0,(progress-.72)/.28)
          doc.body.style.setProperty('--shade',1-.25*x*x*(3-2*x))
          if (previous !== state) {
            previous=state
            frame.style.visibility='visible'
            status.hidden=true
            const target=state==='handoff'?action:scene
            target.focus({preventScroll:true})
            if (state==='handoff') action.scrollIntoView({block:'nearest'})

          }
        }
        wake()
      } catch { fail() }
    }
    frame.src = new URL('identity/fan.html',root)
    box.append(status,frame)
    document.body.append(box)
    box.showModal()
    const timeout = setTimeout(fail,9000)
    for (const event of ['storage','pageshow','visibilitychange','focus']) window.addEventListener(event,wake,true)
    wake()
  }
})()
