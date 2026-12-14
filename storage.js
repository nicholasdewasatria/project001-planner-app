// Local-first provider switch. All remote writes use a revision precondition.
window.createPlannerStorage = function (app) {
  const {L, snapshot, google, key, esc} = app
  const pref = 'p001-provider', metaKey = 'p001-cloud-state'
  const db = window.supabase?.createClient('https://ygzjgsrrqtdqdgsaaypt.supabase.co',
    'sb_publishable_ZL5z2QVOkziAPRLU_6T-Ug_Yoz-ygTo',
    {auth:{storageKey:'p001-sb-auth',detectSessionInUrl:false}})
  const dialog = document.getElementById('storage')
  const names = {local:L('Perangkat ini','This device'), google:'Google Drive', cloud:'Supabase', hybrid:'Hybrid'}
  let installPrompt
  window.addEventListener('beforeinstallprompt',e=>{installPrompt=e})
  window.addEventListener('appinstalled',()=>{installPrompt=null;if(dialog.open)draw()})
  const hints = {
    local:L('Simpan di sini tanpa sinkronisasi.','Keep data here without syncing.'),
    google:L('Gunakan Drive, Sheets, dan Kalender seperti biasa.','Use Drive, Sheets and Calendar as before.'),
    cloud:L('Sinkronkan semua bagian Planner antarperangkat.','Sync all Planner sections across devices.'),
    hybrid:L('Supabase dengan cadangan terpisah di Drive.','Supabase with a separate backup on Drive.')
  }
  const current = () => localStorage.getItem(pref) || (google.email?'google':'local')
  const cloud = m => m==='cloud'||m==='hybrid'
  let mode=current(), selected=mode, session, busy=false, queued=false, timer, channel, conflict, message='', backupLogin=false
  const table=()=>db.from('planner_documents')
  const readMeta=()=>JSON.parse(localStorage.getItem(metaKey)||'{}')
  const fingerprint=async doc=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify([doc.S,doc.budget,doc.nodaily,doc.set]))))).join('.')
  function status(msg, state='off'){
    message=msg
    const b=document.getElementById('gbtn')
    b.dataset.st=state
    b.title=names[mode]+' · '+msg
    b.setAttribute('aria-label',L('Penyimpanan','Storage')+' · '+b.title)
    const info=dialog.querySelector('[role=status]')
    if(info) info.textContent=b.title
  }
  // GIS returns a signed identity token. Only Supabase verifies it and creates the account.
  // Drive/Calendar use the separate, optional authorization flow in index.html.
  let gisInit, rawNonce
  async function googleButton(host){
    if(!host || !db)return
    try {
      if(!navigator.onLine)throw Error('offline')
      await app.loadGoogle()
      if(!host.isConnected)return
      if(!gisInit)gisInit=(async()=>{
        rawNonce=crypto.randomUUID()+crypto.randomUUID()
        const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(rawNonce))
        const nonce=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
        window.google.accounts.id.initialize({client_id:app.googleId,nonce,auto_select:false,
          callback:async response=>{
            if(busy||session||!response.credential)return
            busy=true
            const target=dialog.open && selected==='hybrid'?'hybrid':'cloud'
            try {
              const {data,error}=await db.auth.signInWithIdToken({provider:'google',token:response.credential,nonce:rawNonce})
              if(error||!data?.session)throw Error('signin')
              session=data.session
              app.finishWelcome()
              selected=target
              status(L('Masuk berhasil. Pilih Aktifkan untuk menyinkronkan data.','Signed in. Choose Enable to sync your data.'))
              draw()
              if(!dialog.open)dialog.showModal()
              if(cloud(mode)&&readMeta().owner===session.user.id){listen();queue(150,true)}
            }catch{
              const msg=L('Google belum bisa masuk. Periksa koneksi dan coba lagi.','Google sign-in failed. Check your connection and try again.')
              status(msg,'error')
              if(!dialog.open)app.notify(msg)
            }finally{busy=false}
          }})
      })()
      await gisInit
      if(!host.isConnected)return
      host.replaceChildren()
      window.google.accounts.id.renderButton(host,{theme:'outline',size:'large',shape:'pill',text:'continue_with',
        width:Math.max(200,Math.min(350,Math.floor(host.clientWidth))),locale:L('id','en')})
    }catch{
      gisInit=null
      host.textContent=L('Sambungkan internet dan coba lagi.','Connect to the internet and try again.')
    }
  }
  function draw(){
    const button=(id,text,primary=false)=>'<button type="button" data-storage="'+id+'" class="'+(primary?'primary':'')+'">'+text+'</button>'
    const options=Object.keys(names).map(id=>'<button type="button" class="row choice" aria-pressed="'+(id===selected)+'" data-storage="'+id+'"><span><b>'+names[id]+'</b><small>'+hints[id]+'</small></span></button>').join('')
    let actions=''
    if(cloud(selected)){
      if(!db) actions=L('Muat ulang saat online.','Reload while online.')
      else if(!session) actions='<section class="planner-access"><b>'+L('Daftar atau masuk','Sign up or sign in')+'</b><small>'+L('Pakai akun Google. Tidak perlu izin Drive atau Kalender.','Use Google. No Drive or Calendar access required.')+'</small><div class="planner-gis"></div><details><summary>'+L('Sudah punya akun email dan kata sandi?','Already have an email and password?')+'</summary><form><input required type="email" placeholder="Email" aria-label="Email" autocomplete="email"><input required type="password" minlength="6" placeholder="'+L('Kata sandi','Password')+'" aria-label="Password" autocomplete="current-password"><div class="actions"><button class="primary" type="submit">'+L('Masuk','Sign in')+'</button></div></form></details></section>'
      else {
        actions='<section class="account"><b>'+esc(session.user.email)+'</b><small>'+names[selected]+'</small>'
        if(selected==='hybrid') actions+='<small>Drive · '+esc(google.email||'—')+'</small>'
        if(selected==='hybrid'&&(!google.email||!app.valid())) actions+=button('link',L('Hubungkan Google Drive','Connect Google Drive'))
        else if(conflict && selected===mode) actions+='<p>'+L('Versi berbeda. Unduh salinan sebelum memilih.','Versions differ. Download copies before choosing.')+'</p><div class="actions">'+button('download',L('Unduh keduanya','Download both'))+button('pull',L('Pakai cloud','Use cloud'))+button('push',L('Pakai perangkat','Use device'))+'</div>'
        else actions+='<div class="actions">'+button('enable',mode===selected?L('Sinkronkan sekarang','Sync now'):L('Aktifkan','Enable'),true)+'</div>'
        actions+=button('logout',L('Keluar dari Supabase','Sign out of Supabase'))+'</section>'
      }
    } else if(selected==='google'&&mode==='google') actions=button('drive',L('Kelola Google Drive','Manage Google Drive'),true)
    else if(selected!==mode) actions=button('enable',L('Gunakan','Use')+' '+names[selected],true)
    dialog.innerHTML='<header class="row"><h2>'+L('Penyimpanan','Storage')+'</h2>'+button('close','×')+'</header><p role="status"></p>'+options+actions
    dialog.querySelector('[role=status]').textContent=names[mode]+' · '+message
    if(installPrompt)dialog.insertAdjacentHTML('beforeend','<div class="actions">'+button('install',L('Instal Planner','Install Planner'))+'</div>')
    dialog.querySelector('form')?.addEventListener('submit',e=>{e.preventDefault();login()})
    googleButton(dialog.querySelector('.planner-gis'))
  }
  function open(target){selected=target||mode;draw();dialog.showModal()}
  async function login(){
    const form=dialog.querySelector('form')
    if(!form.reportValidity()||busy)return
    const [email,pass]=form.querySelectorAll('input')
    busy=true
    try{
      const {data,error}=await db.auth.signInWithPassword({email:email.value.trim(),password:pass.value})
      if(error)throw error
      session=data.session
      status(session?L('Berhasil masuk.','Signed in.'):L('Periksa email konfirmasi.','Check your confirmation email.'))
      draw()
      if(session&&cloud(mode)&&readMeta().owner===session.user.id){listen();queue(150,true)}
    }catch(e){status(e.message,'error')}finally{busy=false}
  }
  function stop(){ clearTimeout(timer);if(channel) db.removeChannel(channel);channel=null;conflict=null }
  function switchTo(m){
    stop();mode=m;localStorage.setItem(pref,m);app.stopDrive()
    status(L('Aktif','Active'));draw()
  }
  function listen(){
    if(channel||!session||!cloud(mode))return
    channel=db.channel('planner-'+session.user.id).on('postgres_changes',
      {event:'*',schema:'public',table:'planner_documents',filter:'owner=eq.'+session.user.id},
      ()=>queue(250,true)).subscribe(s=>{if(s==='SUBSCRIBED')queue(300,true)})
  }
  let needPull=false
  function queue(delay=1400, pull=false){
    if(!cloud(mode))return
    needPull ||= pull
    clearTimeout(timer);timer=setTimeout(()=>{const read=needPull;needPull=false;sync(read)},delay)
  }
  function download(doc,place){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'}))
    a.download='planner-'+place+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  async function backup(doc,meta){
    if(mode!=='hybrid'||meta.backup===meta.revision)return
    if(!google.email||google.email!==meta.drive||!app.valid())throw Error(L('Supabase tersinkron. Hubungkan ulang Drive untuk cadangan.','Supabase synced. Reconnect Drive to back up.'))
    await app.backup(doc,meta.owner)
    meta.backup=meta.revision;localStorage.setItem(metaKey,JSON.stringify(meta))
  }
  async function sync(pull=true,choice=''){
    if(!cloud(mode)||mode!==current())return
    if(busy){queued=true;return}
    if(!navigator.onLine)return status(L('Offline. Perubahan menunggu koneksi.','Offline. Changes are queued.'),'offline')
    const meta=readMeta()
    if(!session||session.user.id!==meta.owner)return status(L('Masuk dengan akun yang terhubung.','Sign in to the linked account.'),'expired')
    if(conflict&&!choice)return
    busy=true
    try{
      const local=snapshot(), hash=await fingerprint(local)
      if(!pull&&hash===meta.hash&&message&&document.getElementById('gbtn').dataset.st==='ok')return
      status(L('Menyinkronkan…','Syncing…'),'busy')
      const {data:remote,error}=await table().select('*').eq('owner',meta.owner).maybeSingle()
      if(error)throw error
      if(mode!==current()||readMeta().owner!==meta.owner)return
      const version=remote?.revision||0
      if(choice&&conflict?.revision!==version)choice=''
      const different=remote&&await fingerprint(remote.payload)!==hash
      if(!choice&&different&&version!==meta.revision&&hash!==meta.hash){
        conflict=remote
        status(L('Pilih versi di menu Penyimpanan.','Choose a version in Storage.'),'error')
        if(dialog.open)draw()
        else app.notify(L('Dua versi data. Buka Penyimpanan untuk memilih.','Two versions found. Open Storage to choose.'))
        return
      }
      let doc=local
      if(different&&(choice==='pull'||(!choice&&hash===meta.hash&&version!==meta.revision))){
        if(await fingerprint(snapshot())!==hash){queued=true;return}
        if(!choice&&(app.editing()||document.activeElement?.matches('input,textarea,[contenteditable=true]'))){queue(3000,true);return}
        doc=remote.payload
        app.replace(doc)
        meta.hash=await fingerprint(snapshot())
        meta.revision=version
      }else if(!remote||different){
        if(!remote&&meta.revision)throw Error(L('Dokumen cloud tidak ditemukan.','Cloud document missing.'))
        const op=remote?table().update({payload:local}).eq('owner',meta.owner).eq('revision',version):table().insert({payload:local})
        const saved=await op.select('revision').maybeSingle()
        if(saved.error||!saved.data){
          if(!saved.error||saved.error.code==='23505'){queued=true;return}
          throw saved.error
        }
        meta.hash=hash;meta.revision=saved.data.revision
      }else{meta.hash=hash;meta.revision=version}
      if(mode!==current()||readMeta().owner!==meta.owner)return
      conflict=null
      localStorage.setItem(metaKey,JSON.stringify(meta))
      await backup(doc,meta)
      status(L('Tersinkron','Synced')+' · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),'ok')
      if(dialog.open&&choice)draw()
    }catch(e){status(e.message||L('Coba lagi','Try again'),'error')}
    finally{busy=false;if(queued){queued=false;queue(450,true)}}
  }
  dialog.addEventListener('click',async e=>{
    const id=e.target.closest('[data-storage]')?.dataset.storage
    if(!id)return
    if(id==='close')return dialog.close()
    if(id==='install'&&installPrompt){const request=installPrompt;installPrompt=null;await request.prompt();return draw()}
    if(busy||app.driveBusy())return status(L('Tunggu sinkronisasi selesai.','Wait for sync to finish.'))
    if(Object.hasOwn(names,id)){selected=id;return draw()}
    if(id==='drive'){dialog.close();return app.manage()}
    if(id==='link'){backupLogin=true;return app.connect()}
    if(id==='logout'){
      if(!confirm(L('Keluar? Salinan data tetap di perangkat ini.','Sign out? A local copy will remain.')))return
      if(cloud(mode))switchTo('local')
      const {error}=await db.auth.signOut({scope:'local'})
      if(error)return status(L('Gagal keluar. Coba lagi.','Could not sign out. Try again.'),'error')
      window.google?.accounts?.id?.disableAutoSelect?.()
      session=null;draw();return
    }
    if(id==='download'){download(snapshot(),'local');download(conflict.payload,'cloud');return}
    if(id==='push'||id==='pull'){
      if(!confirm(id==='push'?L('Ganti seluruh data cloud dengan salinan lokal?','Replace all cloud data with this device copy?'):L('Ganti seluruh data lokal dengan salinan cloud?','Replace all device data with the cloud copy?')))return
      download(id==='push'?conflict.payload:snapshot(),'backup')
      return sync(true,id)
    }
    if(id!=='enable')return
    if(selected!==mode||cloud(selected)&&readMeta().owner!==session.user.id){
      if(cloud(selected)){
        if(!confirm(L('Sinkronkan semua data lokal, termasuk keuangan, ke ','Sync all local data, including finances, to ')+session.user.email+(selected==='hybrid'?' + Drive ('+google.email+')':'')+'?'))return
        const meta=readMeta()
        localStorage.setItem(metaKey,JSON.stringify({...(meta.owner===session.user.id?meta:{}),owner:session.user.id,drive:selected==='hybrid'?google.email:null,backup:0}))
      }
      if(selected==='google'){
        const account=google.email?' ('+google.email+')':''
        if(!confirm(L('Lanjutkan sinkronisasi Drive','Resume Drive sync')+account+'? '+L('Salinan lokal akan diunduh sebelum berpindah.','A local copy will download before switching.')))return
        download(snapshot(),'before-drive')
      }
      switchTo(selected)
    }
    if(mode==='google'){dialog.close();return google.email&&app.valid()?app.syncGoogle():app.manage()}
    if(cloud(mode)){listen();await sync()}
    else dialog.close()
  })
  addEventListener('online',()=>{
    queue(100,true)
    document.querySelectorAll('.planner-gis:not(:has(iframe))').forEach(googleButton)
  })
  addEventListener('offline',()=>{if(cloud(mode))status(L('Offline. Perubahan disimpan lokal.','Offline. Changes saved locally.'),'offline')})
  addEventListener('visibilitychange',()=>{if(!document.hidden)queue(300,true)})
  addEventListener('storage',e=>{if(e.key===pref&&current()!==mode){stop();status(L('Mode berubah di tab lain. Muat ulang.','Mode changed in another tab. Reload.'),'error')}})
  if(db)db.auth.onAuthStateChange((event,s)=>{
    session=s
    if(!s){stop();if(cloud(mode))status(L('Masuk untuk sinkronisasi','Sign in to sync'),'expired')}
    else if(cloud(mode)&&s.user.id===readMeta().owner){setTimeout(()=>{listen();queue(150,true)},0)}
    if(dialog.open&&event==='INITIAL_SESSION')draw()
  })
  status(mode==='google'?app.driveStatus():L('Aktif','Active'))
  return {open,queue,googleButton,google:()=>current()==='google'&&mode==='google',cloud:()=>cloud(mode),name:()=>names[mode],
    cancelLink(){backupLogin=false},
    driveStatus(msg,state){if(mode==='google')status(msg,state)},
    connected(){if(backupLogin){backupLogin=false;draw();if(mode==='hybrid')queue(100,true);return false}
      if(cloud(mode))return false
      mode='google';localStorage.setItem(pref,mode);return true},
    disconnected(){if(mode==='google')switchTo('local')},
    reset(){if(cloud(mode))switchTo('local')}}
}
