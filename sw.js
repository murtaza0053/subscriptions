// Bump CACHE on every deploy so phones pick up the new files.
const CACHE="subs-v10";
const ASSETS=["./","index.html","gmail.js","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
// Stale-while-revalidate for the app's own files and Google Fonts only; Gmail API calls must never be cached.
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||!(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)))return;
  const net=fetch(r).then(x=>{if(x.ok||x.type==="opaque"){const c=x.clone();caches.open(CACHE).then(k=>k.put(r,c))}return x});
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>{if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net.catch(()=>caches.match("index.html"))}))});
