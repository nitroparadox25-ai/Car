// Installer-side source transformations, guarded by exact V19 anchors.
export function patchClient(src, replace){
 src=replace(src,"import * as T from './vendor/three.webgpu.js';", "import * as T from './vendor/three.webgpu.js';\nimport {MotionBuffer} from './net-motion-v191.mjs';");
 src=replace(src,"let session=null,events=null,room=null,remote=null,remoteKey='',loadId=0,buffer=[],lastSend=-Infinity,pending=false,clockOffset=0,stageKey='',gateIndex=-1,marker=null,disposed=false;",`let session=null,socket=null,room=null,remote=null,remoteKey='',loadId=0,lastSend=-Infinity,clockOffset=0,stageKey='',gateIndex=-1,marker=null;
 const buffer=new MotionBuffer(),epoch=()=>performance.timeOrigin+performance.now();let clockReady=false,bestRtt=Infinity,lastPing=-Infinity,retry=null,attempt=0,authenticated=false,lastPacket=0,lastDraw=null,wheelAngle=0,remoteReady=false;const metrics={sent:0,received:0,reconnects:0,rtt:null,interarrivalMax:0,backpressure:0};`);
 src=replace(src,'remote=c;remote.root.visible=false;', 'remote=c;remoteReady=false;remote.root.visible=false;');
 src=replace(src,'removeRemote();buffer=[];if(!other)return;', 'removeRemote();buffer.clear();remoteReady=false;wheelAngle=0;if(!other)return;');
 const received=` function received(r){if(!session)return;const at=epoch();if(lastPacket)metrics.interarrivalMax=Math.max(metrics.interarrivalMax,at-lastPacket);lastPacket=at;metrics.received++;
 if(!clockReady){clockOffset=r.clock-at;clockReady=true;}room=r;const me=r.players.find(p=>p.id===session.id),other=r.players.find(p=>p.id!==session.id);if(!me){leave(false);return;}
 const stage=\`\${r.startAt}:\${r.course}\`;if((r.phase==='countdown'||r.phase==='race')&&stageKey!==stage){stageKey=stage;buffer.clear();remoteReady=false;onRace(r,r.players.findIndex(p=>p.id===session.id));}if(r.phase==='lobby'||r.phase==='invite')stageKey='';
 syncRemote(other);if(other?.pose&&other.online)buffer.push(other.pose,at);else if(remote){remote.root.visible=false;remoteReady=false;}updateMarker(me);onRoom(r,me,other);}
 function stopSocket(){clearTimeout(retry);retry=null;const old=socket;socket=null;authenticated=false;if(old){old.onclose=null;old.close();}}
 function openSocket(){if(!session)return;const current=session;const u=new URL('/api/realtime',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';const ws=new WebSocket(u);socket=ws;authenticated=false;lastPing=-Infinity;
 ws.onopen=()=>{if(socket!==ws)return;ws.send(JSON.stringify({type:'auth',version:1,code:current.code,token:current.token}));};
 ws.onmessage=e=>{if(socket!==ws)return;try{const m=JSON.parse(e.data);if(m.type==='state'){if(!authenticated){authenticated=true;attempt=0;onStatus('Connected · real-time WebSocket');}received(m.room);}else if(m.type==='pong'){const t=epoch(),rtt=t-m.sent;if(rtt>=0&&rtt<5000){metrics.rtt=rtt;const offset=m.clock-(m.sent+t)/2;bestRtt=Math.min(bestRtt,rtt);if(!clockReady||rtt<bestRtt+80){clockOffset=clockReady?clockOffset+.18*(offset-clockOffset):offset;clockReady=true;}}}else if(m.type==='error')onStatus(m.error);}catch(err){onStatus('Room update: '+err.message);}};
 ws.onerror=()=>{if(socket===ws)onStatus('Connection interrupted · reconnecting…');};ws.onclose=e=>{if(socket!==ws||session!==current)return;socket=null;authenticated=false;if(e.code===4001||e.code===4002){onStatus(e.code===4001?'Room expired':'Session replaced');leave(false);return;}metrics.reconnects++;onStatus('Reconnecting…');retry=setTimeout(openSocket,Math.min(5000,300*2**Math.min(attempt++,4)));};}
 function connect(s){stopSocket();session=s;clockReady=false;bestRtt=Infinity;lastPacket=0;lastSend=-Infinity;attempt=0;buffer.clear();remoteReady=false;openSocket();}`;
 src=replace(src,/ function received\(r\)\{[^\n]*\}\r?\n function connect\(s\)\{[^\n]*\}/,received);
 src=replace(src,'session=null;events?.close();events=null;room=null;', 'session=null;stopSocket();room=null;');
 src=replace(src,'clearMarker();buffer=[];if(s&&notify)', 'clearMarker();buffer.clear();remoteReady=false;if(s&&notify)');
 const update=` function update(t){if(!session)return;const n=epoch(),dt=lastDraw===null?0:Math.min(.1,Math.max(0,(n-lastDraw)/1000));lastDraw=n;
 if(socket?.readyState===1&&authenticated){if(n-lastPing>=1000&&socket.bufferedAmount<2048){lastPing=n;socket.send(JSON.stringify({type:'ping',sent:n}));}if(t-lastSend>=50){lastSend=t;const local=getLocal();if(local){if(socket.bufferedAmount<2048){socket.send(JSON.stringify({type:'pose',...local}));metrics.sent++;}else metrics.backpressure++;}}}
 if(socket&&authenticated&&lastPacket&&n-lastPacket>6000)socket.close(4000,'Snapshot timeout');
 if(!remote)return;const p=buffer.sample(n+clockOffset);if(!p){remote.root.visible=false;remoteReady=false;return;}
 v.set(p.x,p.y,p.z);e.set(p.pitch,p.yaw,p.roll,'YXZ');q.setFromEuler(e);const gap=remote.root.position.distanceTo(v);
 // Interpolation is the normal path. Blend only small errors; do not drag a ghost across the map after a reset.
 if(!remoteReady||gap>35){const discontinuity=remoteReady&&gap>35;remote.root.position.copy(v);remote.root.quaternion.copy(q);remoteReady=true;if(discontinuity){remote.root.visible=false;return;}}else{const f=1-Math.exp(-dt*22);remote.root.position.lerp(v,f);remote.root.quaternion.slerp(q,f);}
 remote.root.visible=true;wheelAngle+=p.speed*dt;for(const w of remote.wheels){w.node.quaternion.copy(w.rotation);w.node.rotateX((wheelAngle/w.radius)%(2*Math.PI));}}`;
 src=replace(src,/ function update\(t\)\{[^\n]*\}/,update);
 src=replace(src,'get serverTime(){return Date.now()+clockOffset}', 'get serverTime(){return epoch()+clockOffset},get diagnostics(){return {...metrics,delayMs:buffer.delay,jitterMs:buffer.jitter,underruns:buffer.underruns,transport:"websocket"}}');
 return src;
}
