/* 每次发布修改版本号，使离线资源成组更新。缓存只服务当前应用路径。 */
const VERSION='1.2.0-20261230-r2';
const PREFIX=`guanren:${new URL(self.registration.scope).pathname}:`;
const CACHE=PREFIX+VERSION;
const CORE=['./','./index.html','./styles.css','./theme.js','./app.js','./model.js','./legacy-v1.js','./tools.js','./event-export.js','./markdown.js','./incremental-import.js','./import-format.js','./storage.js','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable.png','./assets/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys()) if(key.startsWith(PREFIX)&&key!==CACHE) await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const request=event.request; const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(request.mode==='navigate'&&(url.pathname===new URL(self.registration.scope).pathname||url.pathname===new URL('index.html',self.registration.scope).pathname)) return (await cache.match('./index.html'))||fetch(request);
    const cached=await cache.match(request,{ignoreSearch:true});return cached||fetch(request);
  })());
});
