// Transitional worker. Retain legacy caches and all draft stores. No forced takeover.
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
 if(e.request.mode === 'navigate' && new URL(e.request.url).origin === self.location.origin)
   e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>new Response('Oakmont Lions Baseball is offline. Reconnect and refresh this page.',{headers:{'Content-Type':'text/plain;charset=utf-8'}})))
})
