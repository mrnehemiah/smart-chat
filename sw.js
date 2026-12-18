const CACHE="smart-chat-calling-v24";
const FILES=["./","./index.html","./signup.html","./home.html","./chat.html","./style.css?v=28","./chat.js?v=12","./app.js?v=5","./signup.js?v=2","./home.js?v=4","./manifest.webmanifest","./profile.html?v=6","./profile.js?v=6","./profile-features.js?v=4","./settings.html?v=1","./settings.js?v=2","./status.html?v=3","./status.js?v=7","./calls.html","./calls.js?v=1","./style.css?v=29"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("smart-chat-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r}).catch(()=>caches.match(e.request)))});
