// 離線 cache：network-first，斷網 fallback 上次 cache（日本街頭訊號弱用）
const C='tyo-v3';
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html'])));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(
    // 自己網站嘅檔一律問 server（ETag 304 好平），唔用 GitHub Pages 嘅 10 分鐘 HTTP cache
    fetch(e.request,e.request.url.startsWith(self.location.origin)?{cache:'no-cache'}:undefined).then(r=>{
      if(r.ok&&(e.request.url.startsWith(self.location.origin)||e.request.url.includes('tile.openstreetmap')||e.request.url.includes('cdnjs'))){
        const cl=r.clone();caches.open(C).then(c=>c.put(e.request,cl));
      }
      return r;
    }).catch(()=>caches.match(e.request))
  );
});
