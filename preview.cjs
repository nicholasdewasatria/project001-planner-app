const http=require('http'),fs=require('fs')
const server=http.createServer((req,res)=>{
 let f=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
 if(!/^(index[.]html|sw[.]js|manifest[.]webmanifest|storage[.]js|storage[.]css|vendor\/supabase[.]js|icons\/[\w.-]+|fonts\/[\w.-]+)$/.test(f)||f.includes('..')||!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'html':'text/html;charset=utf-8','js':'application/javascript','webmanifest':'application/manifest+json','css':'text/css','png':'image/png','woff2':'font/woff2'})[f.split('.').pop()]||'text/plain')
 fs.createReadStream(f).pipe(res)
})
server.listen(4173,'127.0.0.1',()=>console.log('Planner http://127.0.0.1:4173/'))
