const http=require('http'),fs=require('fs'),{chromium}=require('playwright-core'),assert=require('assert')
const server=http.createServer((req,res)=>{
 let f=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
 if(!/^(index[.]html|sw[.]js|manifest[.]webmanifest|storage[.]js|storage[.]css|vendor\/supabase[.]js|icons\/[\w.-]+|fonts\/[\w.-]+)$/.test(f)||f.includes('..')||!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'html':'text/html;charset=utf-8','js':'application/javascript','webmanifest':'application/manifest+json','css':'text/css','png':'image/png','woff2':'font/woff2'})[f.split('.').pop()]||'text/plain')
 fs.createReadStream(f).pipe(res)
})
server.listen(0,'127.0.0.1',async()=>{
let b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined})
try{
let url='http://127.0.0.1:'+server.address().port+'/',errors=[]
let c=await b.newContext({viewport:{width:390,height:844},colorScheme:'dark'})
let p=await c.newPage();p.setDefaultTimeout(4500);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack.slice(0,280))})
await p.addInitScript(()=>{localStorage.setItem('p001-onb','1');localStorage.setItem('p001-lang','id')})
await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await p.waitForTimeout(550)
let screenshot=async name=>process.env.PLANNER_CAPTURE && p.screenshot({path:process.env.PLANNER_CAPTURE+'/'+name+'.png'})
await p.locator('#gbtn').click();await p.click('[data-storage=cloud]');await screenshot('storage')
console.log(await p.innerText('#storage'))
await p.click('[data-storage=close]');await c.setOffline(true);await p.reload();await p.waitForTimeout(350);console.log('offline',await p.title(),await p.evaluate(()=>!!window.supabase))
await p.setViewportSize({width:1300,height:880});await p.goto(url+'?tulis=todo');await p.fill('#qc-in','todo Cek planner offline');await p.press('#qc-in','Enter');await p.waitForTimeout(600)
let read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('p001-data')).S.todos.map(t=>t.text))
await p.reload();await p.waitForTimeout(500);assert((await read()).some(x=>x.includes('Cek planner offline')))
await p.click('#set-btn');await p.click('#panel [data-act=gpanel]');await p.click('[data-storage=google]');await screenshot('desk-test')
await p.click('[data-storage=close]');await c.setOffline(false);assert.deepEqual(errors,[])
console.log('PASS offline, settings')
// Exercise the GIS callback with a local stub. No Google credentials or network calls.
const signup=await b.newPage({serviceWorkers:'block',viewport:{width:360,height:800}})
signup.setDefaultTimeout(6000)
signup.on('pageerror',e=>errors.push(e.message))
await signup.route('https://accounts.google.com/**',route=>route.fulfill({contentType:'text/javascript',body:`
let gis
window.google={accounts:{oauth2:{},id:{
 initialize(options){gis=options},
 renderButton(host){
   const btn=document.createElement('button')
   btn.textContent='Google test'
   btn.onclick=()=>gis.callback({credential:'simulated'})
   host.appendChild(btn)
 }
}}}`}))
await signup.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:`
window.supabase={createClient:()=>({auth:{
 onAuthStateChange(){},
 async signInWithIdToken({provider,token,nonce}){
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce))
   const encoded=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
   if(provider!=='google'||token!=='simulated'||encoded!==gis.nonce)throw Error('invalid identity')
   return {data:{session:{user:{id:'test',email:'signup@example.invalid'}}}}
 }
}})}`}))
await signup.goto(url)
await signup.click('#onb-card .planner-gis button')
await signup.waitForSelector('#storage .account')
assert((await signup.innerText('#storage .account')).includes('signup@example.invalid'))
assert.equal(await signup.evaluate(()=>localStorage.getItem('p001-provider')),null)
await signup.click('[data-storage=close]')
await signup.goto(url+'?daftar=1')
await signup.waitForSelector('#storage .planner-gis button')
assert.equal(await signup.locator('#storage [data-storage=signup]').count(),0)
assert.deepEqual(errors,[])
console.log('PASS Google registration UI, nonce and opt-in (simulated)')
// Simulate two browsers with independent local state against the same document.
let row=null, pushed=0
function fake(){
  let callback,change
  const user={id:'fake-account',email:'test@example.invalid'}
  window.supabase={createClient:()=>({
    auth:{onAuthStateChange(fn){callback=fn},async signInWithPassword(){callback('SIGNED_IN',{user});return {data:{session:{user}}}}},
    channel(){return {on(ev,sel,fn){change=fn;return this},subscribe(fn){setTimeout(()=>fn('SUBSCRIBED'),50);return this}}},
    removeChannel(){},from(){let q={};return {select(){return this},eq(k,v){q[k]=v;return this},
      update(data){q.data=data;return this},insert(data){q.insert=true;q.data=data;return this},
      maybeSingle(){return window.testTransport(q)}}}
  })}
  window.fireChange=()=>change()
}
async function device(page){
 page.setDefaultTimeout(6000)
 await page.exposeFunction('testTransport',q=>{
   if(!q.data)return {data:row}
   if(q.insert?row:row.revision!==q.revision)return {data:null}
   row={...q.data,revision:++pushed};return {data:row}
 })
 page.on('dialog',d=>d.accept())
 page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 await page.addInitScript(()=>{localStorage.setItem('p001-onb','1');localStorage.setItem('p001-lang','id')})
 await page.addInitScript({content:'window.fake='+fake.toString()})
 await page.route('**/vendor/supabase.js',r=>r.fulfill({contentType:'text/javascript',body:'window.fake()'}))
 await page.goto(url)
 await page.click('#gbtn');await page.click('[data-storage=cloud]')
 await page.click('#storage summary')
 await page.fill('#storage input[type=email]','test@example.invalid');await page.fill('#storage input[type=password]','example123')
 await page.click('#storage button[type=submit]');await page.click('[data-storage=enable]')
}
let fresh=async()=>{let pg=await b.newPage({serviceWorkers:'block',viewport:{width:1280,height:840}});return pg}
const first=await fresh(),second=await fresh()
await device(first)
let done=pg=>pg.waitForFunction(()=>document.querySelector('#gbtn').dataset.st==='ok')
await done(first)
await first.click('[data-storage=close]')
async function add(pg,what){
 await pg.fill('#qc-in','todo '+what);await pg.press('#qc-in','Enter')
 await pg.waitForFunction(word=>localStorage.getItem('p001-data')?.includes(word),what)
}
await add(first,'Alpha');await first.waitForFunction(()=>JSON.parse(localStorage.getItem('p001-cloud-state')).revision>=2)
assert(row.payload.S.todos.some(t=>t.text.includes('Alpha')))
await device(second);await second.click('[data-storage=pull]');await done(second)
await second.click('[data-storage=close]')
assert(await second.evaluate(()=>localStorage.getItem('p001-data').includes('Alpha')))
await first.context().setOffline(true);await add(first,'Beta')
await add(second,'Gamma')
await second.waitForFunction(()=>JSON.parse(localStorage.getItem('p001-cloud-state')).revision>=3)
await first.context().setOffline(false);await first.waitForFunction(()=>document.querySelector('#gbtn').dataset.st==='error')
assert(!JSON.stringify(row).includes('Beta'))
await first.click('#gbtn');await first.click('[data-storage=pull]');await done(first)
assert(await first.evaluate(()=>localStorage.getItem('p001-data').includes('Gamma')))
await first.click('[data-storage=close]');await add(second,'Delta')
await second.waitForFunction(()=>JSON.parse(localStorage.getItem('p001-cloud-state')).revision>=4)
await first.evaluate(()=>window.fireChange())
await first.waitForFunction(()=>localStorage.getItem('p001-data').includes('Delta'))
assert.deepEqual(errors,[]);console.log('PASS simulated account, initial import, conflict, realtime',pushed)



let backupData=''
const hybrid=await fresh()
await hybrid.addInitScript(()=>{
 localStorage.setItem('p001-provider','local')
 localStorage.setItem('p001-g',JSON.stringify({email:'test@example.invalid',token:'test-only',exp:Date.now()+360000}))
})
await hybrid.route('https://accounts.google.com/**',r=>r.abort())
await hybrid.route('https://www.googleapis.com/**',async r=>{
 let req=r.request()
 if(req.method()==='GET')return r.fulfill({json:{files:[]}})
 if(req.url().includes('/upload/'))backupData=req.postData()
 return r.fulfill({json:{id:'example'}})
})
await device(hybrid)
await hybrid.click('[data-storage=pull]');await done(hybrid)
await hybrid.click('[data-storage=hybrid]');await hybrid.click('[data-storage=enable]')
await hybrid.waitForFunction(()=>JSON.parse(localStorage.getItem('p001-cloud-state')).backup===4)
assert(backupData.includes('planner-fake-account.json')&&backupData.includes('Delta')&&!backupData.includes('data.json'))
await hybrid.click('[data-storage=local]');await hybrid.click('[data-storage=enable]');await add(hybrid,'LocalOnly')
await hybrid.waitForTimeout(1800);assert(!JSON.stringify(row).includes('LocalOnly'))
assert.deepEqual(errors,[]);console.log('PASS hybrid backup and local-only switch')

}catch(e){console.error(e);process.exitCode=1}finally{await b.close();server.close()}})
