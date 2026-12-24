// node bench.mjs page.html [query] : opens a painting page in Edge; the page saves pictures by POSTing them to /save/NAME, then sets window.done
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const [,,page,query='',limit='50']=process.argv,PORT=8900+process.pid%600,DBG=PORT+1000;
const T={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);
 if(q.method==='POST'){const b=[];q.on('data',d=>b.push(d)).on('end',()=>{const f='out/'+path.basename(u),d=Buffer.concat(b);fs.writeFileSync(f,d);console.log('saved',f,Math.round(d.length/1024)+' KB');r.end()});return}
 const f='.'+u;if(u.includes('..')||!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.writeHead(404).end();r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(fs.readFileSync(f))});
await new Promise(r=>srv.listen(PORT,r));
const dir=process.cwd()+'/edge'+PORT,br=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+dir,'--no-first-run','--ignore-gpu-blocklist','--disable-extensions','about:blank']);
let v,fail=0;for(let i=0;i<180&&!v;i++){await new Promise(r=>setTimeout(r,150));try{v=(await(await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(t=>t.type==='page')}catch{}}
const ws=new WebSocket(v.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p={};
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)p[d.id]?.(d.result||d);else if(d.method==='Runtime.exceptionThrown')fail=1,console.log('ERR',(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text).slice(0,600));else if(d.method==='Runtime.consoleAPICalled')console.log(d.params.args.map(a=>a.value??a.description).join(' ').slice(0,900))};
const c=(method,params={})=>new Promise(r=>{p[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await c('Runtime.enable');await c('Page.enable');await c('Emulation.setDeviceMetricsOverride',{width:+(process.env.VW||1440),height:+(process.env.VH||900),deviceScaleFactor:1,mobile:false});
await c('Page.navigate',{url:`http://localhost:${PORT}/${page}?${query}`});
setTimeout(()=>{console.log('stopped: over time');br.kill();process.exit(1)},(+limit+15)*1000);
let ok;for(const t=Date.now();Date.now()-t<limit*1000&&!ok&&!fail;){await new Promise(r=>setTimeout(r,120));ok=(await c('Runtime.evaluate',{expression:'window.done===true'}))?.result?.value}
if(!ok)console.log('not finished in',limit,'s');if(process.env.SHOT)fs.writeFileSync(process.env.SHOT,Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
c('Browser.close');setTimeout(()=>{br.kill();try{fs.rmSync(dir,{recursive:true,force:true})}catch{}process.exit(ok?0:1)},400);
