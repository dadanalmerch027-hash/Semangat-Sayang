const V='ss-v11',VA='ss-audio-v1',FILES=['./','./index.html','./manifest.json','./lyrics.js','./online.js','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./icon-maskable-512.png'],fl=new Set();
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==VA).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const rq=e.request;if(rq.method!=='GET')return;
  if(new URL(rq.url).pathname.startsWith('/api/'))return;
  if(new URL(rq.url).pathname.includes('/audio/')){e.respondWith((async()=>{
    const c=await caches.open(VA),k=new Request(rq.url),r=await c.match(k);
    if(!r){if(!fl.has(k.url)){fl.add(k.url);e.waitUntil(c.add(k).catch(()=>{}).finally(()=>fl.delete(k.url)))}return fetch(rq)}
    const rg=rq.headers.get('range');if(!rg)return r;
    const b=await r.blob(),m=/bytes=(\d*)-(\d*)/.exec(rg),s=+m[1]||0,n=Math.min(m[2]?+m[2]+1:b.size,b.size);
    return new Response(b.slice(s,n),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':`bytes ${s}-${n-1}/${b.size}`,'Content-Length':n-s,'Accept-Ranges':'bytes'}})})());return}
  e.respondWith(fetch(rq).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(rq,c));return r}).catch(()=>caches.match(rq).then(r=>r||caches.match('./index.html'))));
});

self.addEventListener('push',e=>{e.waitUntil((async()=>{
  let d={};try{d=e.data?e.data.json():{}}catch(_){}
  const cl=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  if(cl.some(c=>c.visibilityState==='visible')){cl.forEach(c=>c.postMessage({push:d}));return}
  await self.registration.showNotification(d.title||'Semangat Sayang 💖',{body:d.body||'',icon:'icon-192.png',badge:'favicon-32.png',tag:d.tag||'ss',renotify:true,data:{url:d.url||'./index.html'}})
})())});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
  const cl=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const c of cl){if('focus' in c)return c.focus()}
  return self.clients.openWindow((e.notification.data&&e.notification.data.url)||'./index.html')
})())});
