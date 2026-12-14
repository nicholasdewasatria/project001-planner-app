/* Cache satu versi aset Planner. Naikkan versi cache saat merilis perubahan. */
const PREFIX='p001-planner-'+new URL(self.registration.scope).pathname+'-';
const CACHE=PREFIX+'322-1';
const ASSETS = ['./storage.js','./storage.css','./vendor/supabase.js','./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './fonts/inter-latin-300.woff2', './fonts/inter-latin-400.woff2', './fonts/inter-latin-500.woff2', './fonts/inter-latin-600.woff2', './fonts/inter-latin-700.woff2'];

self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE)
  await c.addAll(ASSETS.map(a=>new Request(new URL(a,self.registration.scope),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=new URL(e.request.url)
  if(!url.href.startsWith(self.registration.scope))return
  url.search='';url.hash=''
  if(!ASSETS.some(a=>new URL(a,self.registration.scope).href===url.href))return
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(url.href))||fetch(e.request)))
})
