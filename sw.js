const V="elianart-v2",SHELL=["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","media/logo.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET"||r.headers.has("range"))return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  if(/\.apk$/i.test(u.pathname))return;
  if(r.mode==="navigate"){e.respondWith(fetch(r).then(x=>{if((x.headers.get("content-type")||"").includes("text/html")){const c=x.clone();caches.open(V).then(h=>h.put("index.html",c));}return x;}).catch(()=>caches.match("index.html")));return;}
  if(/\.(mp4|mov|webm)$/i.test(u.pathname))return;
  if(/\/(media|icons)\//.test(u.pathname)){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(x=>{if(x.ok){const c=x.clone();caches.open(V).then(h=>h.put(r,c));}return x;})));}
});
