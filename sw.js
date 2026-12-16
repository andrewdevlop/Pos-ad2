/* MOKAT POS OFFLINE-FIRST APP SHELL
 * POS opens from the installed PWA cache first; network is only used for missing assets
 * and explicit cloud backup / QR publishing actions initiated by the user.
 */
const CACHE='jawara-pos-v11-role-header-icons';
const APP_SHELL=[
  './','./index.html','./owner.html','./qr.html',
  './manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./logo-jawara.png','./logo-mokat.png','./logo-jawara.png'
];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // Cache each asset independently so one optional/missing file cannot block installation.
    await Promise.all(APP_SHELL.map(async url=>{try{const response=await fetch(url,{cache:'reload'});if(response.ok)await cache.put(url,response);}catch(_){}}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('jawara-pos-')&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return; // POST backup / QR orders always go directly to Apps Script.
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return; // Google APIs and other external services are never cached.
  const isNavigation=request.mode==='navigate';
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const key=request.url;
    // Installed POS navigation is cache-first: it does not wait for Netlify/network at launch.
    if(isNavigation){
      const cached=await cache.match(request)||await cache.match('./index.html');
      if(cached){
        // Refresh the cached page quietly in the background for the next launch.
        fetch(request).then(response=>{if(response&&response.ok)cache.put(request,response.clone());}).catch(()=>{});
        return cached;
      }
      try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;}
      catch(_){return new Response('MOKAT POS belum pernah dibuka online pada perangkat ini. Sambungkan internet sekali untuk memasang aplikasi.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
    }
    const cached=await cache.match(request);
    if(cached)return cached;
    try{
      const response=await fetch(request);
      if(response&&response.ok&&response.type==='basic')await cache.put(request,response.clone());
      return response;
    }catch(_){return new Response('',{status:503,statusText:'Offline'});}
  })());
});
