const CACHE='chess-studio-assets-v9';
const ASSETS=['./','index.html','style.css','engine.js','app.js','appearance.js','stockfish-client.js',
 'enhancements.js','openings.json','stockfish-19-lite-single.js','stockfish-19-lite-single.wasm',
 'manifest.webmanifest','icon-192.png','icon-512.png','Copying.txt','OPENINGS-LICENSE.txt'];
const urls=ASSETS.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(urls.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('chess-studio-assets-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
});
self.addEventListener('fetch',event=>{
 let req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 let clean=new URL(url.pathname,url.origin).href;
 let optional=/\/stockfish-19-single\.(js|wasm)$/.test(url.pathname);
 if(!urls.includes(clean)&&!optional&&req.mode!=='navigate')return;
 if(!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
 event.respondWith((async()=>{
  let cache=await caches.open(CACHE);
  if(/\.(wasm|png)$/.test(url.pathname)||url.pathname.endsWith('/openings.json')){
   let stored=await cache.match(clean);if(stored)return stored
  }
  try{
   let response=await fetch(req);
   if(response.ok&&(urls.includes(clean)||optional))try{await cache.put(clean,response.clone())}catch{}
   return response
  }catch{
   return await cache.match(clean)||await cache.match(new URL('index.html',self.registration.scope).href)||Response.error()
  }
 })())
});







