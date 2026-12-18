'use strict';
// Change this version on each release. Only explicit user requests write Cache Storage.
const key='pelagos:'+self.registration.scope+':';
const version=key+'c5e6b5cb7a82af';
const files=['index.html','portal.js','config.js','hotel.js','hotel.wasm','hotel.pck',
 'hotel.audio.worklet.js','hotel.audio.position.worklet.js','lobby.webp',
 'manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith(key)&&old!==version)await caches.delete(old);
 await self.clients.claim();
})()));
async function processRequest(client,command){
 const post=(event,info)=>client.postMessage({app:'pelagos',event,...info});
 const installed=()=>caches.match('index.html',{cacheName:version}).then(Boolean);
 try{
  if(command==='remove')await caches.delete(version);
  if(command==='save' && !(await installed())){
   const cache=await caches.open(version);
   let done=0;
   // Commit index last so a partial download cannot become the active site.
   for(const name of files.slice().reverse()){
    const response=await fetch(name,{cache:'reload'});
    if(!response.ok || response.redirected || (name!=='index.html' && /text\/html/i.test(response.headers.get('Content-Type')||'')))throw Error(name);
    await cache.put(name,response);
    post('progress',{done:++done,total:files.length});
   }
  }
  post(command,{saved:await installed()});
 }catch(error){
  if(command==='save')await caches.delete(version).catch(()=>{});
  post('error',{saved:command==='remove'});
 }
}
self.addEventListener('message',e=>{
 if(['status','save','remove'].includes(e.data))e.waitUntil(processRequest(e.source,e.data));
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 const name=new URL(req.url).pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html';
 if(!files.includes(name))return;
 event.respondWith((async()=>{
  const index=await caches.match('index.html',{cacheName:version});
  if(index){
   if(name==='index.html')return index;
   const response=await caches.match(name,{cacheName:version});
   if(response)return response;
  }
  return fetch(req);
 })());
});
