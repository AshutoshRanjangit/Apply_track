self.addEventListener('fetch',event=>{
 if(event.request.method==='GET' && event.request.mode==='navigate'){
 event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>ApplyTrack offline</title><main style="max-width:32rem;margin:15vh auto;font:18px system-ui;padding:24px"><h1>You’re offline</h1><p>Connect to the internet to view or save applications.</p><a href="">Try again</a></main>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})))
 }
})
