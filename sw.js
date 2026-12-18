const CACHE_NAME='smart-chat-shell-v28';
const SHELL=['./','./index.html','./style.css','./app.bundle.js','./manifest.webmanifest','./icons/icon.svg'];
const CORE_ASSETS=['./index.html','./style.css','./app.js'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('smart-chat-shell-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url);if(url.origin!==self.location.origin)return;
 const isCore=CORE_ASSETS.some(path=>new URL(path,self.registration.scope).pathname===url.pathname);
 if(req.mode==='navigate'||isCore){
  event.respondWith(fetch(req,{cache:'no-store'}).then(res=>{
   if(res.ok){const copy=res.clone();caches.open(CACHE_NAME).then(cache=>cache.put(req,copy))}
   return res;
  }).catch(()=>caches.match(req).then(cached=>cached||caches.match('./index.html'))));
  return;
 }
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(res=>{
  if(res.ok){const copy=res.clone();caches.open(CACHE_NAME).then(cache=>cache.put(req,copy))}
  return res;
 })));
});
self.addEventListener('notificationclick',event=>{event.notification.close();const target=new URL('./',self.registration.scope).href;event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{const win=list.find(c=>c.url.startsWith(self.registration.scope));if(win){win.focus();return win.navigate(target)}return self.clients.openWindow(target)}))});
