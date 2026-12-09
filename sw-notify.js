/* sw-notify.js — avisa de productos nuevos aunque la app esté cerrada (Chrome/Android, app instalada).
   Se activa agregando UNA línea al inicio de sw.js:   importScripts('sw-notify.js');            */
const EA_META='ea-meta';
async function eaGet(){try{const c=await caches.open(EA_META),r=await c.match('meta');return r?await r.json():null;}catch(e){return null;}}
async function eaPut(m){try{const c=await caches.open(EA_META);await c.put('meta',new Response(JSON.stringify(m)));}catch(e){}}
async function eaCheck(){
  const m=await eaGet();if(!m||!m.gh||!Array.isArray(m.seen))return;
  let d;
  try{
    const r=await fetch('https://api.github.com/repos/'+m.gh.o+'/'+m.gh.r+'/contents/'+String(m.gh.p||'index.html').split('/').map(encodeURIComponent).join('/'),{headers:{Accept:'application/vnd.github.raw+json'},cache:'no-cache'});
    if(!r.ok)return;
    const x=(await r.text()).match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);if(!x)return;
    d=JSON.parse(x[1]);
  }catch(e){return;}
  if(!d||!Array.isArray(d.items))return;
  const fresh=d.items.filter(i=>i.ok&&!m.seen.includes(i.id));
  if(!fresh.length)return;
  m.seen=[...new Set([...m.seen,...d.items.map(i=>i.id)])];await eaPut(m);
  const f=fresh[0],n=fresh.length,pr=f.price>0?' · $'+Number(f.price).toFixed(2):'';
  const raw=u=>/^media\//.test(u||'')?'https://raw.githubusercontent.com/'+m.gh.o+'/'+m.gh.r+'/HEAD/'+u:u;
  const o={body:f.name+(n>1?' y '+(n-1)+' más':'')+pr+' 🌹',icon:f.img?raw(f.img):'./icons/icon-192.png',badge:'./icons/icon-192.png',tag:'ea-nuevo',renotify:true,silent:false,vibrate:[120,60,120],data:{id:f.id}};
  if(f.img)o.image=raw(f.img);
  await self.registration.showNotification(n>1?'✨ ¡'+n+' novedades en Elian Art’s!':'✨ ¡Nuevo en Elian Art’s!',o);
}
self.addEventListener('periodicsync',e=>{if(e.tag==='ea-nuevos')e.waitUntil(eaCheck());});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='ea-meta')e.waitUntil(eaPut(e.data.meta));});
