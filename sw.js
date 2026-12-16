// Bump CACHE on every deploy so phones pick up the new files.
const CACHE="subs-v1";
const ASSETS=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
// Stale-while-revalidate: open instantly from cache, refresh in the background. Fonts too, so it works offline.
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;
  const net=fetch(r).then(x=>{if(x.ok||x.type==="opaque"){const c=x.clone();caches.open(CACHE).then(k=>k.put(r,c))}return x});
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net.catch(()=>caches.match("index.html"))}))});
