import {WebSocketServer} from './server-deps/ws/wrapper.mjs';
// Room control remains on the existing HTTP API. Only motion and snapshots use WS.
export function attachRealtime(server,{rooms,state,acceptPose}){
  const sockets=new Map();const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false,clientTracking:true});
  const send=(ws,data)=>{if(ws.readyState!==1)return;if(ws.bufferedAmount>8192){ws.terminate();return;}if(data.type==='state'&&ws.bufferedAmount>2048)return;ws.send(JSON.stringify(data),e=>{if(e)ws.terminate();});};
  function upgrade(req,socket,head){let u;try{u=new URL(req.url,'http://localhost');}catch{socket.destroy();return;}if(u.pathname!=='/api/realtime'){socket.destroy();return;}
    const allowed=process.env.RENDER_EXTERNAL_URL||((req.headers['x-forwarded-proto']==='https'?'https':'http')+'://'+req.headers.host);
    if((req.headers.origin&&req.headers.origin!==allowed)||wss.clients.size>=1024){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws));}
  server.on('upgrade',upgrade);
  wss.on('connection',ws=>{let r=null,p=null,last=0,windowStart=Date.now(),messages=0;ws.alive=true;const timeout=setTimeout(()=>{if(!p)ws.close(1008,'Authentication required');},5000);timeout.unref();
    ws.on('pong',()=>{ws.alive=true;});ws.on('error',()=>{});ws.on('close',()=>{clearTimeout(timeout);if(p&&sockets.get(p)===ws)sockets.delete(p);});
    ws.on('message',(raw,binary)=>{if(binary){ws.close(1003,'Text only');return;}const t=Date.now();if(t-windowStart>=1000){windowStart=t;messages=0;}if(++messages>65){ws.close(1008,'Rate limit');return;}let d;try{d=JSON.parse(raw.toString());}catch{ws.close(1007,'Bad JSON');return;}if(!d||typeof d!=='object')return;
      if(!p){if(d.type!=='auth'||d.version!==1){ws.close(1008,'Version or auth required');return;}r=rooms.get(String(d.code||'').toUpperCase());p=r?.players.find(v=>v.auth===d.token);if(!p){ws.close(4001,'Room expired');return;}clearTimeout(timeout);const old=sockets.get(p);sockets.set(p,ws);if(old&&old!==ws)old.close(4002,'Session replaced');p.last=t;send(ws,{type:'state',room:state(r)});return;}
      if(!rooms.has(r.code)||!r.players.includes(p)||sockets.get(p)!==ws){ws.close(4001,'Room expired');return;}
      if(d.type==='ping'){p.last=t;if(Number.isFinite(d.sent))send(ws,{type:'pong',sent:d.sent,clock:t});return;}
      if(d.type==='pose'){if(t-last<30)return;last=t;p.last=t;try{acceptPose(r,p,d,t);}catch(e){if(!/Wait for the start|Stage at the starting grid/.test(e.message))send(ws,{type:'error',error:e.message});}}
    });
  });
  const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;ws.ping();}for(const [p,ws] of sockets){if(![...rooms.values()].some(r=>r.players.includes(p)))ws.close(4001,'Room expired');}},15000);heartbeat.unref();
  function publish(r,snapshot){for(const p of r.players){const ws=sockets.get(p);if(ws)send(ws,{type:'state',room:snapshot});}}
  let closed=false;function close(){if(closed)return;closed=true;clearInterval(heartbeat);server.off('upgrade',upgrade);for(const ws of wss.clients)ws.terminate();wss.close();sockets.clear();}
  server.once('close',close);return {publish,close};
}
