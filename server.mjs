import {attachRooms} from './rooms.mjs';
import http from 'node:http';
import {stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGzip} from 'node:zlib';
import {spawn} from 'node:child_process';
const root=path.dirname(fileURLToPath(import.meta.url));
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.md':'text/plain','.txt':'text/plain','.glb':'model/gltf-binary','.hdr':'application/octet-stream'};
export async function serve(port=0){
 let multiplayer;const server=http.createServer(async(req,res)=>{try{
   const uri=new URL(req.url,'http://localhost');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
   if(uri.pathname==='/healthz'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"ok":true,"version":"20.0.1"}');return;}
   if(uri.pathname.startsWith('/api/')){
     const origin=req.headers.origin;const allowed=process.env.RENDER_EXTERNAL_URL||((req.headers['x-forwarded-proto']==='https'?'https':'http')+'://'+req.headers.host);
     if(origin&&origin!==allowed){res.writeHead(403,{'Content-Type':'application/json'});res.end('{"error":"Origin not allowed"}');return;}
     if(uri.pathname==='/api/events'&&req.method!=='GET'){res.writeHead(405);res.end();return;}
     if(await multiplayer.api(req,res,uri))return;
   }
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
   const rel=decodeURIComponent(uri.pathname).replace(/^\/+/, '')||'index.html',file=path.resolve(root,rel);
   const normalized=path.relative(root,file).split(path.sep).join('/');
   const publicRoot=/^(assets|cars|vendor|licenses)\//.test(normalized);
   const publicFile=/^[a-zA-Z0-9-]+\.mjs$/.test(normalized)&& !/^(server|rooms|test|setup|bake|calibrate|compare|verify)/.test(normalized);
   if(!file.startsWith(root+path.sep)||!(publicRoot||publicFile||['index.html','grandtour.css','mobile-v20.css','car-specs.json','liveries.json'].includes(normalized))){res.writeHead(404);res.end();return;}
   const st=await stat(file);if(!st.isFile())throw Error('folder');
   const ext=path.extname(file),gzip=['.html','.css','.js','.mjs','.json','.hdr','.glb','.txt'].includes(ext)&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
   const headers={'Content-Type':types[ext]||'application/octet-stream','Cache-Control':publicRoot?'public, max-age=3600':'no-store','Vary':'Accept-Encoding',...(gzip?{'Content-Encoding':'gzip'}:{'Content-Length':st.size})};
   res.writeHead(200,headers);if(req.method==='HEAD'){res.end();return;}
   const source=createReadStream(file);if(gzip)await pipeline(source,createGzip({level:4}),res);else await pipeline(source,res);
 }catch{if(!res.headersSent){res.writeHead(404);res.end('File unavailable');}else if(!res.destroyed)res.destroy();}});multiplayer=attachRooms(server);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,process.env.VERDANT_HOST||(process.env.PORT?'0.0.0.0':'127.0.0.1'),resolve)});
 return {server,url:'http://127.0.0.1:'+server.address().port+'/'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {url:base}=await serve(Number(process.env.PORT||process.env.VERDANT_PORT||8080));const url=base+(process.argv.includes('--viewer')?'viewer.html':'');console.log('Verdant Roads  '+url+'\nKeep this window open while driving.');
 if(process.argv.includes('--open')){if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'}).unref();
 else spawn(process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore'}).unref()}
}
