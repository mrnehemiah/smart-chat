const CACHE="smart-chat-calling-v54";
const FILES=["./","./index.html","./signup.html","./home.html","./communities.html","./community-room.html","./communities.js?v=2","./community-room.js?v=4","./community.css?v=3","./groups.html","./groups.js?v=1","./groups.css?v=2","./home.js?v=18","./language-runtime.js?v=3","./style.css?v=39",
  "./app-theme.css?v=4","./navigation-3d.css?v=2","./icon-3d.css?v=1","./chat.html","./chat.js?v=17","./calling.js?v=4","./call-screen.css?v=5","./app.js?v=5","./signup.js?v=2","./manifest.webmanifest","./profile.html?v=6","./profile.js?v=6","./profile-features.js?v=4","./settings.html?v=1","./settings.js?v=2","./status.html","./status.js?v=7","./calls.html","./calls.js?v=2","./calls.css?v=1","./linked-devices.html","./linked-devices.js?v=1","./linked-devices.css?v=1","./linked-device-heartbeat.js?v=1"];
const STATIC_ASSET=/\.(?:html|css|js|webmanifest|svg|png|jpe?g|webp|ico|woff2?)$/i;
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("smart-chat-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("push",event=>{
 let payload={};
 try{payload=event.data?event.data.json():{};}catch{payload={body:event.data?.text?.()||""};}
 const title=payload.title||"ZUNE Smart Chat";
 const options={body:payload.body||"Una arifa jipya.",tag:payload.tag||("zune-"+(payload.call_id||payload.conversation_id||Date.now())),renotify:false,data:{url:payload.url||(payload.conversation_id?"./chat.html?id="+encodeURIComponent(payload.conversation_id):"./home.html")}};
 event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"./home.html",self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(windows=>{
  for(const client of windows){if(new URL(client.url).origin===self.location.origin){client.navigate(target);return client.focus();}}
  return self.clients.openWindow(target);
 }));
});
self.addEventListener("fetch",e=>{
 const request=e.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 // Only cache this app's static assets. Never intercept Supabase/API/media requests.
 if(url.origin!==self.location.origin||!STATIC_ASSET.test(url.pathname)||request.headers.has("authorization"))return;
 e.respondWith(fetch(request).then(response=>{
  if(response.ok&&response.type==="basic"&&!response.headers.has("Set-Cookie")){
   const copy=response.clone();
   caches.open(CACHE).then(cache=>cache.put(request,copy));
  }
  return response;
 }).catch(()=>caches.match(request).then(cached=>cached||Response.error())));
});