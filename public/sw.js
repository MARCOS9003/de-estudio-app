const prefix=self.registration.scope+'DE-',key=prefix+'__VERSION__'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(__FILES__.map(f=>new Request(f,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k))))]))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})||fetch(e.request)))}
