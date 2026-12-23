const CACHE='pijamando-shell-v5';
const CORE_ASSETS=['/','/index.html','/style.css','/app.js','/manifest.webmanifest','/icon.svg'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(CORE_ASSETS.map(async path=>{
      try {
        const response=await fetch(path,{cache:'reload'});
        if(response.ok) await cache.put(path,response);
      } catch(error) {
        console.warn('Não foi possível armazenar',path,error);
      }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('pijamando-shell-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin) return;
  if(url.pathname.startsWith('/rest/')||url.pathname.startsWith('/auth/')) return;
  event.respondWith((async()=>{
    const cached=await caches.match(request);
    if(cached) return cached;
    try {
      const response=await fetch(request);
      if(response.ok&&['style','script','image','font'].includes(request.destination)){
        const cache=await caches.open(CACHE);
        cache.put(request,response.clone()).catch(()=>{});
      }
      return response;
    } catch(error) {
      if(request.mode==='navigate') return (await caches.match('/index.html'))||Response.error();
      return Response.error();
    }
  })());
});
