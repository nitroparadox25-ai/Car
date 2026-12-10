// Halcyon Island map adapter. Original map geometry derived from user-supplied HTML.
// One existing VERDANT renderer, Jolt vehicle simulation and UI; no second animation loop.
import * as THREE from './vendor/three.webgpu.js';
import {CHUNK} from './land.mjs';
let matsEmissive=[],lampMat=null,glowMat=null,beamMat=null,lhLampMat=null;
const buildings=[],obstacles=[];
const WORLD=4400,SEG=512,CELL=WORLD/SEG,HALF=WORLD/2,W1=SEG+1,TAU=Math.PI*2;
const VOLC={x:-430,z:-360};
let TOWN=null,LH=null,PIER=null;const FLATS=[];
function sstep(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
function lerp(a,b,t){return a+(b-a)*t}
function angDiff(a,b){return((a-b)%TAU+3*Math.PI)%TAU-Math.PI}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rnd=mulberry(20261209),texRnd=mulberry(271828);
const PERM=new Uint8Array(512);(function(){const p=[];for(let i=0;i<256;i++)p.push(i);const r=mulberry(7);for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));const t=p[i];p[i]=p[j];p[j]=t}for(let i=0;i<512;i++)PERM[i]=p[i&255]})();
const GX=[1,-1,1,-1,1,-1,0,0],GY=[1,1,-1,-1,0,0,1,-1];
function fade(t){return t*t*t*(t*(t*6-15)+10)}
function noise2(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,X=xi&255,Y=yi&255;
 const a=PERM[PERM[X]+Y]&7,b=PERM[PERM[X]+Y+1]&7,c=PERM[PERM[X+1]+Y]&7,d=PERM[PERM[X+1]+Y+1]&7;
 const u=fade(xf),v=fade(yf);
 const g1=GX[a]*xf+GY[a]*yf,g2=GX[c]*(xf-1)+GY[c]*yf,g3=GX[b]*xf+GY[b]*(yf-1),g4=GX[d]*(xf-1)+GY[d]*(yf-1);
 const x1=g1+u*(g2-g1),x2=g3+u*(g4-g3);return x1+v*(x2-x1)}
function fbm(x,y,o){let a=1,f=1,s=0,n=0;for(let i=0;i<o;i++){s+=a*noise2(x*f,y*f);n+=a;a*=0.5;f*=2}return s/n*1.4}
function ridged(x,y,o){let a=1,f=1,s=0,n=0;for(let i=0;i<o;i++){let v=1-Math.abs(noise2(x*f,y*f))*1.4;v=v*v;s+=a*v;n+=a;a*=0.5;f*=2.1}return s/n}

function coastR(th){const c=Math.cos(th),s=Math.sin(th);return 1480+330*noise2(c*1.3+5,s*1.3+5)+110*noise2(c*3.7+9,s*3.7+1)}
function hRaw(x,z){
 const r=Math.hypot(x,z),th=Math.atan2(z,x),R=coastR(th),q=r/R,e=1-q*q;
 const land=sstep(-0.1,0.22,e);
 const hills=(0.5+0.5*fbm(x*0.0011+3,z*0.0011-2,5))*60*sstep(0,0.5,e);
 const mm=sstep(0.1,0.7,fbm(x*0.0006-8,z*0.0006+4,3)*0.5+0.5);
 let mount=ridged(x*0.0013+11,z*0.0013+7,5)*210*mm*sstep(0.25,0.6,e);
 if(TOWN)mount*=sstep(350,800,Math.hypot(x-TOWN.x,z-TOWN.z));
 const small=(fbm(x*0.01,z*0.01,4)*6+fbm(x*0.04,z*0.04,3)*1.2)*sstep(0.05,0.3,e);
 let h=-34+(40+hills+mount+small)*land-70*sstep(0,1.2,-e);
 const dx=x-VOLC.x,dz=z-VOLC.z,d=Math.hypot(dx,dz);
 if(d<560){const dd=Math.max(d,1);
  const cone=440*Math.pow(1-d/560,2.1)*(1+0.1*noise2(x*0.006+1,z*0.006+9)+0.07*noise2(dx/dd*4+10,dz/dd*4+10));
  h+=cone-220*Math.exp(-(d*d)/(42*42))}
 return h}
function hFlat(h,x,z){for(let i=0;i<FLATS.length;i++){const f=FLATS[i],d=Math.hypot(x-f.x,z-f.z);if(d<f.r1){const t=sstep(f.r1,f.r0,d);h=h*(1-t)+f.h*t}}return h}
function hBase(x,z){let h=hRaw(x,z);for(let i=0;i<FLATS.length;i++){const f=FLATS[i],d=Math.hypot(x-f.x,z-f.z);if(d<f.r1){const t=sstep(f.r1,f.r0,d);h=h*(1-t)+f.h*t}}return h}
function coastDist(th){const c=Math.cos(th),s=Math.sin(th);for(let r=300;r<2100;r+=6){if(hRaw(c*r,s*r)<1.0)return r}return 1500}

/* ---- roads ---- */
const ROADS=[];const ROADHASH=new Map();
function sampleCurve(ctrl,closed){
 const cv=new THREE.CatmullRomCurve3(ctrl.map(p=>new THREE.Vector3(p[0],0,p[1])),closed,'centripetal');
 const n=Math.max(2,Math.round(cv.getLength()/5));const pts=cv.getSpacedPoints(n);if(closed)pts.pop();return pts}
function makeRoad(name,ctrl,closed,width){const r={name,pts:sampleCurve(ctrl,closed),closed,width};ROADS.push(r);return r}
function finalizeRoad(r,startY,endY){
 const pts=r.pts,N=pts.length;let ys=pts.map(p=>Math.max(hBase(p.x,p.z),2.6));
 for(let pass=0;pass<5;pass++){const o=ys.slice();for(let i=0;i<N;i++){let s=0,c=0;for(let k=-8;k<=8;k++){let j=i+k;j=r.closed?(j+N)%N:Math.min(N-1,Math.max(0,j));s+=o[j];c++}ys[i]=s/c}}
 if(startY!=null){const d=startY-ys[0];for(let i=0;i<N;i++)ys[i]+=d*Math.exp(-i/25)}
 if(endY!=null){const d=endY-ys[N-1];for(let i=0;i<N;i++)ys[i]+=d*Math.exp(-(N-1-i)/25)}
 for(let i=0;i<N;i++)pts[i].y=ys[i];
 let L=0;r.cum=[0];for(let i=1;i<N+(r.closed?1:0);i++){L+=pts[i%N].distanceTo(pts[i-1]);r.cum.push(L)}r.len=L}
function nearestIdx(pts,x,z){let b=1e12,bi=0;for(let i=0;i<pts.length;i++){const d=(pts[i].x-x)**2+(pts[i].z-z)**2;if(d<b){b=d;bi=i}}return bi}
function wobble(a,b,n,amp,seed){const out=[];for(let i=1;i<=n;i++){const t=i/(n+1),x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t);const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;const w=noise2(i*1.7+seed,seed)*amp*1.6;out.push([x-dz/L*w,z+dx/L*w])}return out}

function setupWorld(){
 const TH=0.78,cd=coastDist(TH),tc=cd-270;
 TOWN={th:TH,x:Math.cos(TH)*tc,z:Math.sin(TH)*tc,ux:Math.cos(TH),uz:Math.sin(TH),wx:-Math.sin(TH),wz:Math.cos(TH),h:3.6};
 FLATS.push({x:TOWN.x,z:TOWN.z,r0:255,r1:400,h:3.6});
 const thL=TH+2.55,cdL=coastDist(thL);
 LH={th:thL,x:Math.cos(thL)*(cdL-55),z:Math.sin(thL)*(cdL-55)};LH.h=Math.max(hRaw(LH.x,LH.z),7);
 FLATS.push({x:LH.x,z:LH.z,r0:16,r1:50,h:LH.h});
 /* ring road */
 const ringCtrl=[],NR=14;
 for(let i=0;i<NR;i++){
  const th=i/NR*TAU+0.18*noise2(i*1.3,5.5);
  let f=0.55+0.2*sstep(-0.3,0.5,noise2(i*0.8+2,1.7)*1.4);
  if(Math.abs(angDiff(th,TH))<0.6)f=0.5;
  const R=coastR(th);let x=Math.cos(th)*R*f,z=Math.sin(th)*R*f;
  for(let k=0;k<30&&hRaw(x,z)<12;k++){x*=0.95;z*=0.95}
  let dt=Math.hypot(x-TOWN.x,z-TOWN.z);if(dt<330){x=TOWN.x+(x-TOWN.x)/dt*330;z=TOWN.z+(z-TOWN.z)/dt*330}
  const dv=Math.hypot(x-VOLC.x,z-VOLC.z);if(dv<260){x=VOLC.x+(x-VOLC.x)/dv*260;z=VOLC.z+(z-VOLC.z)/dv*260}
  ringCtrl.push([x,z])}
 const ring=makeRoad('ring',ringCtrl,true,10);
 /* spur ctrl points (xz only, so flats can be declared before heights) */
 const P=(u,w)=>[TOWN.x+u*TOWN.ux+w*TOWN.wx,TOWN.z+u*TOWN.uz+w*TOWN.wz];
 const iT=nearestIdx(ring.pts,TOWN.x-TOWN.ux*200,TOWN.z-TOWN.uz*200),rt=ring.pts[iT],tEnd=P(-175,0);
 const townCtrl=[[rt.x,rt.z]].concat(wobble([rt.x,rt.z],tEnd,3,40,3.1),[tEnd]);
 const iL=nearestIdx(ring.pts,LH.x,LH.z),rl=ring.pts[iL];
 const lhCtrl=[[rl.x,rl.z]].concat(wobble([rl.x,rl.z],[LH.x,LH.z],3,50,8.2),[[LH.x,LH.z]]);
 const iV=nearestIdx(ring.pts,VOLC.x,VOLC.z),rv=ring.pts[iV];
 const a0=Math.atan2(rv.z-VOLC.z,rv.x-VOLC.x),d0=Math.hypot(rv.x-VOLC.x,rv.z-VOLC.z),volCtrl=[[rv.x,rv.z]];
 for(let t=0.08;t<1.001;t+=0.08){const a=a0+t*1.7*Math.PI,d=lerp(d0,140,Math.pow(t,0.85));volCtrl.push([VOLC.x+Math.cos(a)*d,VOLC.z+Math.sin(a)*d])}
 const vE=volCtrl[volCtrl.length-1];FLATS.push({x:vE[0],z:vE[1],r0:20,r1:55,h:hRaw(vE[0],vE[1])});
 VIEWPT={x:vE[0],z:vE[1]};
 /* pier start (along main street axis, seaward) */
 let pu=175;for(;pu<430;pu+=3){const q=P(pu,0);if(hBase(q[0],q[1])<2.4)break}
 PIER={u0:pu-4,len:140};
 /* finalize heights */
 finalizeRoad(ring);
 const spur=(nm,ctrl,w,idx,endY)=>{const r=makeRoad(nm,ctrl,false,w);finalizeRoad(r,ring.pts[idx].y,endY);return r};
 spur('townSpur',townCtrl,9,iT,3.6);spur('lhSpur',lhCtrl,7,iL,LH.h);spur('volRoad',volCtrl,7,iV,null);
 const S=[-140,-70,0,70,140];
 S.forEach(w=>{const r=makeRoad('street',[P(-175,w),P(175,w)],false,w===0?9:7);finalizeRoad(r)});
 S.forEach(u=>{const r=makeRoad('street',[P(u,-175),P(u,175)],false,7);finalizeRoad(r)});
 /* spatial hash */
 ROADS.forEach(r=>{const hw=r.width/2;r.pts.forEach(p=>{const k=(Math.floor(p.x/32)+200)*1000+(Math.floor(p.z/32)+200);let a=ROADHASH.get(k);if(!a){a=[];ROADHASH.set(k,a)}a.push(p.x,p.z,p.y,hw)})});
}
let VIEWPT=null;
const RN={d:1e9,y:0,hw:0};
function roadNear(x,z){let best=1e12,by=0,bw=0;const cx=Math.floor(x/32),cz=Math.floor(z/32);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=ROADHASH.get((cx+i+200)*1000+(cz+j+200));if(!a)continue;
  for(let k=0;k<a.length;k+=4){const dx=x-a[k],dz=z-a[k+1],d=dx*dx+dz*dz;if(d<best){best=d;by=a[k+2];bw=a[k+3]}}}
 RN.d=best<1e11?Math.sqrt(best):1e9;RN.y=by;RN.hw=bw;return RN}
function townLocal(x,z){const dx=x-TOWN.x,dz=z-TOWN.z;return{u:dx*TOWN.ux+dz*TOWN.uz,w:dx*TOWN.wx+dz*TOWN.wz}}
function townToWorld(u,w){return{x:TOWN.x+u*TOWN.ux+w*TOWN.wx,z:TOWN.z+u*TOWN.uz+w*TOWN.wz}}

const HT=new Float32Array(W1*W1),SH=new Float32Array(W1*W1),HR=new Float32Array(W1*W1);
function hAt(x,z){const fx=(x+HALF)/CELL,fz=(z+HALF)/CELL;if(fx<0||fz<0||fx>=SEG||fz>=SEG)return -60;
 const ix=Math.floor(fx),iz=Math.floor(fz),tx=fx-ix,tz=fz-iz,a=HT[iz*W1+ix],b=HT[iz*W1+ix+1],c=HT[(iz+1)*W1+ix],d=HT[(iz+1)*W1+ix+1];
 return(a*(1-tx)+b*tx)*(1-tz)+(c*(1-tx)+d*tx)*tz}
function slopeAt(x,z){const e=6;return Math.hypot(hAt(x+e,z)-hAt(x-e,z),hAt(x,z+e)-hAt(x,z-e))/(2*e)}
function forestAt(x,z){return fbm(x*0.0022+40,z*0.0022-17,3)*0.5+0.5}
const tick=()=>new Promise(r=>setTimeout(r,0));
/* ================= textures, terrain, water, sky, lighting ================= */
function cvs(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function mkTex(c,srgb,rep,aniso){const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping}t.anisotropy=aniso||8;return t}
const lin=hex=>[Math.pow(((hex>>16)&255)/255,2.2),Math.pow(((hex>>8)&255)/255,2.2),Math.pow((hex&255)/255,2.2)];
const CL=hex=>new THREE.Color(hex).convertSRGBToLinear();
function wrapBlobs(ctx,S,n,rmin,rmax,lo,hi,al){for(let i=0;i<n;i++){const x=texRnd()*S,y=texRnd()*S,r=rmin+texRnd()*(rmax-rmin),v=lo+texRnd()*(hi-lo);ctx.fillStyle=`rgba(${v},${v},${v},${al})`;for(const ox of[-S,0,S])for(const oy of[-S,0,S]){if(x+ox<-r||x+ox>S+r||y+oy<-r||y+oy>S+r)continue;ctx.beginPath();ctx.arc(x+ox,y+oy,r,0,TAU);ctx.fill()}}}
function texDetail(){const S=512,[c,x]=cvs(S,S);x.fillStyle='#808080';x.fillRect(0,0,S,S);
 wrapBlobs(x,S,900,14,40,95,165,0.12);wrapBlobs(x,S,5000,2,8,70,185,0.25);
 const id=x.getImageData(0,0,S,S),d=id.data;for(let i=0;i<d.length;i+=4){const n=(texRnd()-0.5)*18;d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,d[i]+n))}x.putImageData(id,0,0);return mkTex(c,false,true,8)}
function texFoliage(){const S=256,[c,x]=cvs(S,S);x.fillStyle='#8c8c8c';x.fillRect(0,0,S,S);
 for(let i=0;i<2600;i++){const v=60+texRnd()*170,px=texRnd()*S,py=texRnd()*S,l=4+texRnd()*10,a=texRnd()*TAU;x.strokeStyle=`rgba(${v},${v},${v},0.55)`;x.lineWidth=1+texRnd()*1.4;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
 return mkTex(c,false,true,4)}
function texRoad(){const W=256,H=512,[c,x]=cvs(W,H);x.fillStyle='#4b4d52';x.fillRect(0,0,W,H);
 const id=x.getImageData(0,0,W,H),d=id.data;for(let i=0;i<d.length;i+=4){const n=(texRnd()-0.5)*26;d[i]+=n;d[i+1]+=n;d[i+2]+=n+1}x.putImageData(id,0,0);
 for(const px of[W*0.3,W*0.7]){const g=x.createLinearGradient(px-34,0,px+34,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.5,'rgba(10,10,12,0.32)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-34,0,68,H)}
 for(let i=0;i<260;i++){x.fillStyle=`rgba(${texRnd()<.5?15:90},${texRnd()<.5?15:90},${texRnd()<.5?15:90},0.2)`;x.fillRect(texRnd()*W,texRnd()*H,1+texRnd()*3,1+texRnd()*9)}
 x.fillStyle='#d9d9cf';x.fillRect(W*0.055,0,5,H);x.fillRect(W*0.945-5,0,5,H);
 x.fillStyle='#e8c23a';for(let k=0;k<2;k++)x.fillRect(W*0.5-3,H*k*0.5+8,6,H*0.28);
 return mkTex(c,true,true,16)}
function texWall(){const S=512,[c,x]=cvs(S,S),C=128;x.fillStyle='#e9e4da';x.fillRect(0,0,S,S);
 for(let i=0;i<1400;i++){const v=200+texRnd()*50;x.fillStyle=`rgba(${v},${v-4},${v-12},0.25)`;x.fillRect(texRnd()*S,texRnd()*S,1+texRnd()*3,2+texRnd()*14)}
 for(let r=0;r<4;r++)for(let q=0;q<4;q++){const ox=q*C,oy=r*C;
  x.fillStyle='rgba(60,50,40,0.18)';x.fillRect(ox+30,oy+30,68,86);
  x.fillStyle='#f7f5ef';x.fillRect(ox+33,oy+28,62,84);
  const g=x.createLinearGradient(0,oy+34,0,oy+104);g.addColorStop(0,'#58718a');g.addColorStop(0.5,'#2b3a4b');g.addColorStop(1,'#1c2530');x.fillStyle=g;x.fillRect(ox+38,oy+34,52,72);
  x.fillStyle='rgba(255,255,255,0.18)';x.beginPath();x.moveTo(ox+38,oy+34);x.lineTo(ox+64,oy+34);x.lineTo(ox+38,oy+80);x.fill();
  x.fillStyle='#f7f5ef';x.fillRect(ox+63,oy+34,2,72);x.fillRect(ox+38,oy+66,52,2);
  x.fillStyle='#cfc9bc';x.fillRect(ox+28,oy+112,72,6);x.fillStyle='rgba(0,0,0,0.18)';x.fillRect(ox+28,oy+118,72,3)}
 return mkTex(c,true,true,8)}
function texWallEmis(){const S=512,[c,x]=cvs(S,S),C=128;x.fillStyle='#000';x.fillRect(0,0,S,S);
 for(let r=0;r<4;r++)for(let q=0;q<4;q++){if(texRnd()<0.42){const w=[[255,214,140],[255,190,110],[210,230,255]][texRnd()<0.8?Math.floor(texRnd()*2):2],k=0.6+texRnd()*0.4;x.fillStyle=`rgb(${w[0]*k|0},${w[1]*k|0},${w[2]*k|0})`;x.fillRect(q*C+38,r*C+34,52,72);x.fillStyle='rgba(0,0,0,0.9)';x.fillRect(q*C+63,r*C+34,2,72);x.fillRect(q*C+38,r*C+66,52,2)}}
 return mkTex(c,true,true,8)}
function texRoof(){const S=256,[c,x]=cvs(S,S);x.fillStyle='#8c4a36';x.fillRect(0,0,S,S);
 for(let r=0;r<16;r++)for(let q=0;q<16;q++){const v=texRnd()*40-20;x.fillStyle=`rgb(${150+v|0},${72+v*0.6|0},${52+v*0.5|0})`;x.fillRect(q*16+(r%2)*8-8,r*16,15,14);x.fillStyle='rgba(0,0,0,0.25)';x.fillRect(q*16+(r%2)*8-8,r*16+14,15,2)}
 return mkTex(c,true,true,8)}
function texPlank(){const S=128,[c,x]=cvs(S,S);x.fillStyle='#8a6b47';x.fillRect(0,0,S,S);for(let i=0;i<16;i++){const v=texRnd()*30-15;x.fillStyle=`rgb(${138+v|0},${107+v|0},${71+v|0})`;x.fillRect(0,i*8,S,7)}for(let i=0;i<400;i++){x.fillStyle='rgba(40,25,10,0.25)';x.fillRect(texRnd()*S,texRnd()*S,6+texRnd()*20,1)}return mkTex(c,true,true,8)}
function texStripe(){const [c,x]=cvs(16,256);for(let i=0;i<8;i++){x.fillStyle=i%2?'#f1efe8':'#c32d2a';x.fillRect(0,i*32,16,32)}return mkTex(c,true,false,4)}
function texGlow(){const [c,x]=cvs(64,64);const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.25,'rgba(255,255,255,0.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return mkTex(c,false,false,1)}

const U={time:{value:0}};
const PAL={grassL:lin(0x4d7030),grassD:lin(0x93914b),forest:lin(0x2f4a24),meadow:lin(0x728f3e),soil:lin(0x4a3f35),rock:lin(0x7d776d),rockD:lin(0x4f4a43),ash:lin(0x3a3836),sand:lin(0xdccaa0),wet:lin(0xa38f68),gravel:lin(0x8b8881),town:lin(0x7a846a),seaS:lin(0xc9bb94),seaD:lin(0x3f5d66)};
function mixc(o,a,b,t){o[0]=a[0]+(b[0]-a[0])*t;o[1]=a[1]+(b[1]-a[1])*t;o[2]=a[2]+(b[2]-a[2])*t;return o}

async function buildTerrain(prog){
 /* pass 1: heights with road carving */
 for(let iz=0;iz<=SEG;iz++){const z=-HALF+iz*CELL;
  for(let ix=0;ix<=SEG;ix++){const x=-HALF+ix*CELL;const hr=hRaw(x,z);let h=hFlat(hr,x,z);const i=iz*W1+ix;let sh=99;HR[i]=hr;
   if(h>-2){const r=roadNear(x,z);if(r.d<r.hw+16){sh=r.d-r.hw;const t=sstep(r.hw+16,r.hw+1.5,r.d);h=h*(1-t)+(r.y-0.45)*t}}
   HT[i]=h;SH[i]=sh}
  if(iz%24===0){prog(iz/SEG*0.6);await tick()}}
 /* pass 2: colors, positions */
 const pos=new Float32Array(W1*W1*3),col=new Float32Array(W1*W1*3),uv=new Float32Array(W1*W1*2),c=[0,0,0],t1=[0,0,0];
 for(let iz=0;iz<=SEG;iz++){const z=-HALF+iz*CELL;
  for(let ix=0;ix<=SEG;ix++){const x=-HALF+ix*CELL,i=iz*W1+ix,h=HT[i];
   const hx=HT[iz*W1+Math.min(SEG,ix+1)]-HT[iz*W1+Math.max(0,ix-1)],hz=HT[Math.min(SEG,iz+1)*W1+ix]-HT[Math.max(0,iz-1)*W1+ix];
   const slope=Math.hypot(hx,hz)/(2*CELL);
   pos[i*3]=x;pos[i*3+1]=h;pos[i*3+2]=z;uv[i*2]=x/10;uv[i*2+1]=z/10;
   const n1=fbm(x*0.004,z*0.004,3),n2=noise2(x*0.03,z*0.03);
   if(h<0){mixc(c,PAL.wet,PAL.seaS,sstep(-1,-4,h));mixc(c,c,PAL.seaD,sstep(-3,-26,h))}
   else{
    const dry=sstep(-0.1,0.5,fbm(x*0.0008+20,z*0.0008,3)),fo=forestAt(x,z),forW=sstep(0.5,0.68,fo)*sstep(240,170,h);
    mixc(c,PAL.grassL,PAL.grassD,dry*0.8+n1*0.25);
    mixc(c,c,PAL.forest,forW*0.9);
    mixc(c,c,PAL.meadow,sstep(110,200,h)*(1-forW));
    const dv=Math.hypot(x-VOLC.x,z-VOLC.z);
    mixc(c,c,PAL.soil,sstep(480,150,dv)*0.6);
    mixc(c,c,PAL.rock,sstep(0.45,0.9,slope+0.1*n2)*0.95);
    mixc(t1,PAL.rock,PAL.rockD,0.5+n2);mixc(c,c,t1,sstep(0.8,1.3,slope)*0.7);
    mixc(c,c,PAL.ash,sstep(210,300,h)*sstep(340,220,dv));
    const dt=Math.hypot(x-TOWN.x,z-TOWN.z);
    mixc(c,c,PAL.town,sstep(250,200,dt)*0.8);
    const sandW=sstep(5.5,0.8,HR[i]+n1*2.0)*sstep(190,262,dt)*(1-sstep(0.35,0.6,slope));
    mixc(c,c,h<1.0?PAL.wet:PAL.sand,sandW);
   }
   const sh=SH[i];if(sh<9&&h>-1)mixc(c,c,PAL.gravel,sstep(9,1.5,sh)*0.9);
   const v=0.9+0.2*(0.5+0.5*n2);col[i*3]=c[0]*v;col[i*3+1]=c[1]*v;col[i*3+2]=c[2]*v}
  if(iz%32===0){prog(0.6+iz/SEG*0.3);await tick()}}
 const idx=new Uint32Array(SEG*SEG*6);let k=0;
 for(let iz=0;iz<SEG;iz++)for(let ix=0;ix<SEG;ix++){const a=iz*W1+ix,b=a+1,cc=a+W1,d=cc+1;idx[k++]=a;idx[k++]=cc;idx[k++]=b;idx[k++]=b;idx[k++]=cc;idx[k++]=d}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx,1));g.computeVertexNormals();
 const dt=texDetail();
 const m=new THREE.MeshStandardMaterial({vertexColors:true,map:dt,bumpMap:dt,bumpScale:0.55,roughness:0.96,metalness:0});
 
 const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;return mesh}

function buildRoads(){
 const tex=texRoad(),m=new THREE.MeshStandardMaterial({map:tex,roughness:0.9,metalness:0,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const grp=new THREE.Group();
 ROADS.forEach(r=>{const pts=r.pts,N=pts.length,hw=r.width/2,seg=r.closed?N:N-1,pos=[],uv=[],idx=[];
  for(let i=0;i<=seg;i++){const p=pts[i%N],a=pts[Math.max(0,(i-1+(r.closed?N:0))%N)],b=pts[(i+1)%N<=N-1&&(i+1<N||r.closed)?(i+1)%N:N-1];
   let tx=b.x-a.x,tz=b.z-a.z;const L=Math.hypot(tx,tz)||1;tx/=L;tz/=L;const nx=-tz,nz=tx;
   pos.push(p.x+nx*hw,p.y+0.14,p.z+nz*hw,p.x-nx*hw,p.y+0.14,p.z-nz*hw);const v=r.cum[i]/24;uv.push(0,v,1,v)}
  for(let i=0;i<seg;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const n=g.attributes.normal;for(let i=0;i<n.count;i++)if(n.getY(i)<0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
  const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;grp.add(mesh);
  /* fix winding so the top faces up */
  const ia=g.index.array;const p0=new THREE.Vector3(pos[0],pos[1],pos[2]),p1=new THREE.Vector3(pos[3],pos[4],pos[5]),p2=new THREE.Vector3(pos[6],pos[7],pos[8]);
  if(p1.clone().sub(p0).cross(p2.clone().sub(p0)).y<0){for(let i=0;i<ia.length;i+=3){const t=ia[i+1];ia[i+1]=ia[i+2];ia[i+2]=t}}});
 return grp}

function paint(g,rgb){const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=rgb[0];a[i*3+1]=rgb[1];a[i*3+2]=rgb[2]}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g}
function merge(list){const gs=list.map(g=>g.index?g.toNonIndexed():g);let n=0;gs.forEach(g=>n+=g.attributes.position.count);
 const P=new Float32Array(n*3),N=new Float32Array(n*3),UV=new Float32Array(n*2),C=new Float32Array(n*3);let o=0;
 gs.forEach(g=>{P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);UV.set(g.attributes.uv.array,o*2);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(UV,2));g.setAttribute('color',new THREE.BufferAttribute(C,3));return g}
function hsh(x,y,z){const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s)-0.5}
function jit(g,ax,ay){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x+hsh(x,y,z)*ax,y+hsh(z,x,y)*ay,z+hsh(y,z,x)*ax)}return g}
function shade(g,dark,light){const p=g.attributes.position,n=g.attributes.normal,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const t=Math.min(1,Math.max(0,n.getY(i)*0.5+0.5+hsh(p.getX(i),p.getY(i),p.getZ(i))*0.5));for(let k=0;k<3;k++)c[i*3+k]=dark[k]+(light[k]-dark[k])*t}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}

function pineGeo(){const L=[paint(new THREE.CylinderGeometry(0.22,0.38,5,6).translate(0,2.5,0),lin(0x3a2616))];
 for(let i=0;i<5;i++){const r=3.5*(1-i*0.17),h=4.2,g=jit(new THREE.ConeGeometry(r,h,9,1,true).translate(0,2.6+i*2.5+h/2,0),r*0.22,0.3);
  const t=i/4;L.push(paint(g,[0.025+t*0.05,0.12+t*0.1,0.03+t*0.04]))}
 return merge(L)}
function broadGeo(detail=1){const L=[paint(new THREE.CylinderGeometry(0.3,0.5,4.5,6).translate(0,2.25,0),lin(0x4a3a2a))];
 [[0,6.2,0,3.0],[1.6,5.2,0.8,2.2],[-1.5,5.4,-0.7,2.3],[0.3,7.6,0.4,2.0],[-0.4,5.0,1.7,2.0]].forEach((b,i)=>{
  const g=new THREE.IcosahedronGeometry(b[3],detail),p=g.attributes.position;
  for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),d=1+hsh(x,y,z)*0.32;p.setXYZ(k,x*d,y*d*0.85,z*d)}
  g.translate(b[0],b[1],b[2]);const dk=[[0.04,0.13,0.025],[0.05,0.15,0.02],[0.04,0.12,0.03]][i%3],lt=[[0.14,0.3,0.05],[0.18,0.33,0.05],[0.11,0.26,0.06]][i%3];L.push(shade(g,dk,lt))});
 return merge(L)}
function frondGeo(){const S=6,pos=[],uv=[],col=[],idx=[];
 for(let j=0;j<=S;j++){const t=j/S,x=t*4.6,y=0.3+1.3*Math.sin(t*1.9)-2.7*t*t*0.55,w=0.08+0.85*Math.sin(Math.PI*Math.pow(t,0.55)),c=[0.03+t*0.05,0.12+t*0.1,0.02+t*0.03];
  pos.push(x,y,-w,x,y,w);uv.push(t,0,t,1);col.push(...c,...c)}
 for(let j=0;j<S;j++){const a=j*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g}
function palmGeo(){const cv=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(0.6,3,0.2),new THREE.Vector3(1.1,6,0.5),new THREE.Vector3(1.0,8.6,0.6)]);
 const L=[paint(new THREE.TubeGeometry(cv,8,0.26,6,false),lin(0x8a7458))],top=cv.getPoint(1);
 for(let f=0;f<9;f++){const g=frondGeo();g.rotateY(f/9*TAU+hsh(f,1,2));g.translate(top.x,top.y,top.z);L.push(g)}
 return merge(L)}
function rockGeo(detail=1){const g=new THREE.IcosahedronGeometry(1,detail),p=g.attributes.position;
 for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),d=1+hsh(x*3,y*3,z*3)*0.5;p.setXYZ(k,x*d,y*d*0.65,z*d)}
 return merge([shade(g,lin(0x55504a),lin(0x8d877d))])}

const _d=new THREE.Object3D(),_c=new THREE.Color();
function chunkGeom(src,rad){const g=new THREE.BufferGeometry();for(const k in src.attributes)g.setAttribute(k,src.attributes[k]);if(src.index)g.setIndex(src.index);g.computeBoundingSphere();return g}
function instChunks(geo,mat,list,cast){const CH=180,map=new Map(),grp=new THREE.Group(),chunks=[];
 list.forEach(t=>{const cx=Math.floor((t.x+HALF)/CH),cz=Math.floor((t.z+HALF)/CH),k=cx*100+cz;let e=map.get(k);if(!e){e={cx,cz,a:[]};map.set(k,e)}e.a.push(t)});
 map.forEach(e=>{const ox=-HALF+(e.cx+0.5)*CH,oz=-HALF+(e.cz+0.5)*CH,im=new THREE.InstancedMesh(chunkGeom(geo,340),mat,e.a.length);
  e.a.forEach((t,i)=>{_d.position.set(t.x-ox,t.y-0.3,t.z-oz);_d.rotation.set(t.tx||0,t.r,t.tz||0);_d.scale.set(t.s,t.s*(t.sy||1),t.s);_d.updateMatrix();im.setMatrixAt(i,_d.matrix);const v=t.v||1;im.setColorAt(i,_c.setRGB(v*(0.92+t.r*0.02%0.16),v,v*(0.94+(t.r*7%1)*0.1)))});
  im.position.set(ox,0,oz);im.castShadow=cast;im.receiveShadow=true;im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();grp.add(im);chunks.push({m:im,x:ox,z:oz})});
 return{grp,chunks}}
function swayMat(m){return m;}
function placeVegetation(extraTrees,prog){
 const pines=[],broad=[],palms=[],rocks=[];const NP=6500,NB=4500;let tries=0;
 while((pines.length<NP||broad.length<NB)&&tries<600000){tries++;
  const x=(rnd()-0.5)*3600,z=(rnd()-0.5)*3600,h=hAt(x,z);if(h<2.4||h>250)continue;
  const sl=slopeAt(x,z);if(sl>0.7)continue;
  const fo=forestAt(x,z);if(rnd()>sstep(0.42,0.62,fo)*0.9+0.05)continue;
  if(h>185*(0.8+rnd()*0.4))continue;
  const rn=roadNear(x,z);if(rn.d<rn.hw+7)continue;
  if(Math.hypot(x-TOWN.x,z-TOWN.z)<235||Math.hypot(x-LH.x,z-LH.z)<30||Math.hypot(x-VIEWPT.x,z-VIEWPT.z)<40)continue;
  const t={x,y:h,z,r:rnd()*TAU,s:0.75+rnd()*0.65,sy:0.9+rnd()*0.3,v:0.85+rnd()*0.3,tx:(rnd()-0.5)*0.08,tz:(rnd()-0.5)*0.08};
  if(rnd()<sstep(30,130,h)*0.9+(fo>0.62?0.2:0)){if(pines.length<NP)pines.push(t)}else if(broad.length<NB)broad.push(t)}
 extraTrees.forEach(t=>broad.push(t));
 tries=0;while(palms.length<520&&tries<200000){tries++;const x=(rnd()-0.5)*3800,z=(rnd()-0.5)*3800,h=hAt(x,z);if(h<1.0||h>4.8)continue;if(slopeAt(x,z)>0.3)continue;
  const tl=townLocal(x,z);if(Math.abs(tl.u)<190&&Math.abs(tl.w)<190)continue;if(roadNear(x,z).d<14)continue;if(Math.hypot(x-LH.x,z-LH.z)<30)continue;
  palms.push({x,y:h,z,r:rnd()*TAU,s:0.8+rnd()*0.5,v:0.9+rnd()*0.2,tx:(rnd()-0.5)*0.12})}
 tries=0;while(rocks.length<1800&&tries<200000){tries++;const x=(rnd()-0.5)*3800,z=(rnd()-0.5)*3800,h=hAt(x,z);if(h<-1||h>330)continue;const sl=slopeAt(x,z);if(!(sl>0.5||(h<2&&rnd()<0.2)))continue;
  const tl=townLocal(x,z);if(Math.abs(tl.u)<190&&Math.abs(tl.w)<190)continue;if(roadNear(x,z).d<9)continue;
  rocks.push({x,y:h+0.2,z,r:rnd()*TAU,s:0.5+Math.pow(rnd(),2.5)*3.5,sy:0.7+rnd()*0.6,v:0.8+rnd()*0.4})}
 for(const [list,kind] of [[pines,"tree"],[broad,"tree"],[palms,"tree"],[rocks,"rock"]])for(const t of list) obstacles.push({kind,x:t.x,z:t.z,y:t.y-(kind==="rock"?t.s*.65:0),r:kind==="tree"?t.s*.32:t.s*.72,h:kind==="tree"?Math.min(5,t.s*4):t.s*1.3,a:t.r});
 const foli=texFoliage(),mk=(m)=>swayMat(new THREE.MeshStandardMaterial({vertexColors:true,map:foli,roughness:0.9,metalness:0,...m}));
 const out=[instChunks(pineGeo(),mk({}),pines,true),instChunks(broadGeo(),mk({}),broad,true),
  instChunks(palmGeo(),swayMat(new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.85,side:THREE.DoubleSide})),palms,false),
  instChunks(rockGeo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95,flatShading:false}),rocks,true)];
 return out}

/* ---- town geometry ---- */
class GB{constructor(){this.p=[];this.n=[];this.u=[];this.c=[]}
 tri(a,b,c,ua,ub,uc,col,hint){let ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];
  let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  if(hint&&nx*hint[0]+ny*hint[1]+nz*hint[2]<0){const t=b;b=c;c=t;const u=ub;ub=uc;uc=u;nx=-nx;ny=-ny;nz=-nz}
  const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  [[a,ua],[b,ub],[c,uc]].forEach(q=>{this.p.push(q[0][0],q[0][1],q[0][2]);this.n.push(nx,ny,nz);this.u.push(q[1][0],q[1][1]);this.c.push(col[0],col[1],col[2])})}
 quad(a,b,c,d,ua,ub,uc,ud,col,h){this.tri(a,b,c,ua,ub,uc,col,h);this.tri(a,c,d,ua,uc,ud,col,h)}
 build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));return g}}
const SOLID=[0.012,0.988];
function boxWalls(W,R,cx,cz,y0,w,d,h,rot,col,uo,vo,solid,roofCol){
 const cs=Math.cos(rot),sn=Math.sin(rot),T=(x,y,z)=>[cx+x*cs-z*sn,y0+y,cz+x*sn+z*cs],hw=w/2,hd=d/2;
 [[-hw,-hd,hw,-hd,0,-1],[hw,-hd,hw,hd,1,0],[hw,hd,-hw,hd,0,1],[-hw,hd,-hw,-hd,-1,0]].forEach(q=>{
  const L=Math.hypot(q[2]-q[0],q[3]-q[1]),a=T(q[0],0,q[1]),b=T(q[2],0,q[3]),c=T(q[2],h,q[3]),e=T(q[0],h,q[1]),hint=[q[4]*cs-q[5]*sn,0,q[5]*cs+q[4]*sn];
  const u0=uo,u1=uo+L/13.6,v0=vo+y0*0+0,v1=vo+h/13.6;
  if(solid)W.quad(a,b,c,e,SOLID,SOLID,SOLID,SOLID,col,hint);else W.quad(a,b,c,e,[u0,v0],[u1,v0],[u1,v1],[u0,v1],col,hint)});
 if(roofCol){const a=T(-hw,h,-hd),b=T(hw,h,-hd),c=T(hw,h,hd),e=T(-hw,h,hd);R.quad(a,b,c,e,[0,0],[w/5,0],[w/5,d/5],[0,d/5],roofCol,[0,1,0])}}
function addBuilding(W,R,cx,cz,w,d,floors,rot,y0,tint,gable,rcol){
 const H=floors*3.4+0.3; buildings.push({kind:"building",x:cx,z:cz,y:y0-2,h:H+2,r:Math.hypot(w,d)/2,hx:w/2,hz:d/2,a:-rot});const uo=Math.floor(rnd()*4)/4,vo=Math.floor(rnd()*4)/4;
 boxWalls(W,R,cx,cz,y0-2,w,d,2.02,rot,tint,0,0,true,null);
 if(!gable){boxWalls(W,R,cx,cz,y0,w,d,H,rot,tint,uo,vo,false,rcol);
  if(floors>=4){const k=1+(rnd()*2|0);for(let i=0;i<k;i++){const ox=(rnd()-0.5)*w*0.5,oz=(rnd()-0.5)*d*0.5,cs=Math.cos(rot),sn=Math.sin(rot);boxWalls(W,R,cx+ox*cs-oz*sn,cz+ox*sn+oz*cs,y0+H,2.6+rnd()*2,2.6+rnd()*2,1.4+rnd(),rot,[0.5,0.52,0.55],0,0,true,[0.4,0.42,0.45])}}
  return}
 boxWalls(W,R,cx,cz,y0,w,d,H,rot,tint,uo,vo,false,null);
 const cs=Math.cos(rot),sn=Math.sin(rot),T=(x,y,z)=>[cx+x*cs-z*sn,y0+y,cz+x*sn+z*cs],alongX=w>=d,a=alongX?w/2:d/2,b=alongX?d/2:w/2,rh=Math.min(w,d)*0.38,ov=0.45;
 const Pt=(s,t,y)=>alongX?T(s,y,t):T(t,y,s);
 [-1,1].forEach(sd=>{const p0=Pt(-a-ov,sd*(b+ov),H-0.15),p1=Pt(a+ov,sd*(b+ov),H-0.15),p2=Pt(a+ov,0,H+rh),p3=Pt(-a-ov,0,H+rh),Ls=Math.hypot(b+ov,rh+0.15);
  R.quad(p0,p1,p2,p3,[0,0],[(2*a+2*ov)/4,0],[(2*a+2*ov)/4,Ls/4],[0,Ls/4],rcol,[0,1,0]);
  const e=sd*a,g0=Pt(e,-b,H),g1=Pt(e,b,H),g2=Pt(e,0,H+rh),hint=alongX?[sd*cs,0,sd*sn]:[-sd*sn,0,sd*cs];W.tri(g0,g1,g2,SOLID,SOLID,SOLID,tint,hint)})}

const WALLS=[lin(0xf3efe6),lin(0xeadfc8),lin(0xdcc9a6),lin(0xc9d6dc),lin(0xe3b9a0),lin(0xb9c8a8),lin(0xf2d6a8),lin(0xd7d2c8)];
function buildTown(){
 const W=new GB(),R=new GB(),trees=[],lampPts=[],offs=[-105,-35,35,105],half=29.5,D=15;
 const RC=[lin(0xffffff),lin(0xd9d2c8),lin(0xb98a7a),lin(0x9a8f88)];
 offs.forEach(bu=>offs.forEach(bw=>{
  const cdist=Math.hypot(bu,bw),f=1-cdist/190;
  if(rnd()<0.14){for(let i=0;i<9;i++){const q=townToWorld(bu+(rnd()-0.5)*50,bw+(rnd()-0.5)*50);trees.push({x:q.x,y:hAt(q.x,q.z),z:q.z,r:rnd()*TAU,s:0.7+rnd()*0.5,v:1})}return}
  const place=(cu,cw,len,rot)=>{const q=townToWorld(cu,cw),tall=rnd()<f*1.1-0.15,floors=tall?4+(rnd()*(2+7*f)|0):1+(rnd()*2|0);
   addBuilding(W,R,q.x,q.z,len,D,floors,rot,TOWN.h,WALLS[rnd()*WALLS.length|0],!tall,RC[rnd()*RC.length|0])};
  [[-1],[1]].forEach(sg=>{const cw=bw+sg[0]*(half-D/2);let p=bu-half;while(p+8<=bu+half){let w=10+rnd()*8;if(p+w>bu+half)w=bu+half-p;if(w<8)break;place(p+w/2,cw,w,TOWN.th);p+=w+1.5+rnd()*1.5}});
  [[-1],[1]].forEach(sg=>{const cu=bu+sg[0]*(half-D/2);let p=bw-half+D+1;const end=bw+half-D-1;while(p+8<=end){let w=10+rnd()*8;if(p+w>end)w=end-p;if(w<8)break;place(cu,p+w/2,w,TOWN.th+Math.PI/2);p+=w+1.5+rnd()*1.5}});
  for(let i=0;i<3;i++){const q=townToWorld(bu+(rnd()-0.5)*8,bw+(rnd()-0.5)*8);trees.push({x:q.x,y:hAt(q.x,q.z),z:q.z,r:rnd()*TAU,s:0.6+rnd()*0.4,v:1})}}));
 [-140,-70,0,70,140].forEach(s=>{for(let u=-165;u<=165;u+=33)[[u,s+4.8,-1],[u,s-4.8,1],[s+4.8,u,-1],[s-4.8,u,1]].forEach((q,k)=>{if(((u/33|0)+k)%2)return;const p=townToWorld(q[0],q[1]),dir=k<2?[TOWN.wx*q[2],TOWN.wz*q[2]]:[TOWN.ux*q[2],TOWN.uz*q[2]];lampPts.push({x:p.x,z:p.z,dx:dir[0],dz:dir[1]})})});
 const wt=texWall(),we=texWallEmis(),rt=texRoof();
 const wm=new THREE.MeshStandardMaterial({map:wt,vertexColors:true,emissiveMap:we,emissive:0xffffff,emissiveIntensity:0,roughness:0.85}),rm=new THREE.MeshStandardMaterial({map:rt,vertexColors:true,roughness:0.8});
 matsEmissive.push(wm);
 const g=new THREE.Group(),a=new THREE.Mesh(W.build(),wm),b=new THREE.Mesh(R.build(),rm);[a,b].forEach(m=>{m.castShadow=true;m.receiveShadow=true;g.add(m)});
 /* lamps */
 const pole=merge([paint(new THREE.CylinderGeometry(0.08,0.11,6.6,6).translate(0,3.3,0),[0.08,0.08,0.09]),paint(new THREE.BoxGeometry(1.4,0.1,0.1).translate(0.6,6.6,0),[0.08,0.08,0.09])]);
 const pm=new THREE.InstancedMesh(pole,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.6,metalness:0.5}),lampPts.length);
 lampMat=new THREE.MeshBasicMaterial({color:0xffe8b0});const hm=new THREE.InstancedMesh(new THREE.BoxGeometry(0.55,0.12,0.3).translate(1.25,6.5,0),lampMat,lampPts.length),gl=[];
 lampPts.forEach((l,i)=>{const y=hAt(l.x,l.z);_d.position.set(l.x,y,l.z);_d.rotation.set(0,Math.atan2(-l.dz,l.dx),0);_d.scale.set(1,1,1);_d.updateMatrix();pm.setMatrixAt(i,_d.matrix);hm.setMatrixAt(i,_d.matrix);gl.push(l.x+l.dx*1.25,y+6.4,l.z+l.dz*1.25)});
 [pm,hm].forEach(m=>{m.frustumCulled=false;g.add(m)});
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(gl,3));
 glowMat=new THREE.PointsMaterial({map:texGlow(),size:9,sizeAttenuation:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,color:0xffcf8a,opacity:0});
 const pts=new THREE.Points(pg,glowMat);pts.frustumCulled=false;g.add(pts);
 /* pier */
 const pl=texPlank();pl.repeat.set(2,22);const len=PIER.len,c=townToWorld(PIER.u0+len/2,0),ang=Math.PI/2-TOWN.th;
 const deck=new THREE.Mesh(new THREE.BoxGeometry(7,0.4,len),new THREE.MeshStandardMaterial({map:pl,roughness:0.9}));deck.position.set(c.x,3.0,c.z);deck.rotation.y=ang;deck.castShadow=deck.receiveShadow=true;g.add(deck);registerDeck(deck,7,len);
 const tp=townToWorld(PIER.u0+len-3,0),head=new THREE.Mesh(new THREE.BoxGeometry(26,0.4,7),new THREE.MeshStandardMaterial({map:pl,roughness:0.9}));head.position.set(tp.x,3.0,tp.z);head.rotation.y=ang;head.castShadow=head.receiveShadow=true;g.add(head);registerDeck(head,26,7);
 const pyl=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28,0.3,11,7).translate(0,-2.5,0),new THREE.MeshStandardMaterial({color:0x3b2f25,roughness:1}),Math.floor(len/10)*2);let pi=0;
 for(let k=0;k<Math.floor(len/10);k++)[-3.2,3.2].forEach(w=>{const q=townToWorld(PIER.u0+4+k*10,w);_d.position.set(q.x,3,q.z);_d.rotation.set(0,0,0);_d.updateMatrix();pyl.setMatrixAt(pi++,_d.matrix)});g.add(pyl);
 return{group:g,trees}}

/* ---- lighthouse & wind farm ---- */
let LHBEAM=null;const ROTORS=[];
function buildLighthouse(){const g=new THREE.Group(),st=texStripe();
 const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.8,4.4,26,28),new THREE.MeshStandardMaterial({map:st,roughness:0.7}));tower.position.y=14;
 const plinth=new THREE.Mesh(new THREE.CylinderGeometry(5.4,6,3,28),new THREE.MeshStandardMaterial({color:0x8d8a84,roughness:0.95}));plinth.position.y=0;
 const gal=new THREE.Mesh(new THREE.CylinderGeometry(3.7,3.7,0.5,28),new THREE.MeshStandardMaterial({color:0x2c2d30,roughness:0.6}));gal.position.y=27.2;
 lhLampMat=new THREE.MeshBasicMaterial({color:0x777060});const lamp=new THREE.Mesh(new THREE.CylinderGeometry(2,2,3.2,18),lhLampMat);lamp.position.y=29;
 const roof=new THREE.Mesh(new THREE.ConeGeometry(2.9,2.6,18),new THREE.MeshStandardMaterial({color:0x7a1f1d,roughness:0.6}));roof.position.y=31.9;
 [tower,plinth,gal,roof].forEach(m=>{m.castShadow=true;m.receiveShadow=true});
 beamMat=new THREE.MeshBasicMaterial({color:0xfff0c0,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 const bg=new THREE.ConeGeometry(12,160,20,1,true).translate(0,-80,0).rotateZ(Math.PI/2),b1=new THREE.Mesh(bg,beamMat),b2=new THREE.Mesh(bg.clone().rotateY(Math.PI),beamMat);
 LHBEAM=new THREE.Group();LHBEAM.add(b1,b2);LHBEAM.position.y=29;[b1,b2].forEach(b=>b.frustumCulled=false);
 g.add(tower,plinth,gal,lamp,roof,LHBEAM);g.position.set(LH.x,LH.h-0.5,LH.z);return g}
function buildTurbines(){const g=new THREE.Group(),spots=[];let tries=0;
 while(spots.length<7&&tries<20000){tries++;const x=(rnd()-0.5)*3000,z=(rnd()-0.5)*3000,h=hAt(x,z),lim=tries<8000?0.18:0.3;
  if(h<(tries<8000?70:40)||h>(tries<8000?170:220)||slopeAt(x,z)>lim||roadNear(x,z).d<40||Math.hypot(x-TOWN.x,z-TOWN.z)<400||Math.hypot(x-VOLC.x,z-VOLC.z)<300)continue;
  if(spots.some(s=>Math.hypot(s.x-x,s.z-z)<150))continue;spots.push({x,z,h})}
 const mat=new THREE.MeshStandardMaterial({color:0xe9ecee,roughness:0.5});
 spots.forEach(s=>{const t=new THREE.Group(),tw=new THREE.Mesh(new THREE.CylinderGeometry(0.8,1.5,75,12),mat);tw.position.y=37.5;
  const na=new THREE.Mesh(new THREE.BoxGeometry(3,3.2,9),mat);na.position.y=76;
  const rot=new THREE.Group();rot.position.set(0,76,5.4);const hub=new THREE.Mesh(new THREE.SphereGeometry(1.5,12,8),mat);rot.add(hub);
  for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1.7,38,0.45),mat);b.position.y=19;const p=new THREE.Group();p.rotation.z=i*TAU/3;p.add(b);rot.add(p)}
  t.add(tw,na,rot);t.traverse(o=>{o.castShadow=true});t.position.set(s.x,s.h-1,s.z);t.rotation.y=-0.5;g.add(t);ROTORS.push(rot)});
 return{group:g,spots}}
// Exact height on the rendered triangular terrain, rather than bilinear sampling.
function groundAt(x,z){const fx=(x+HALF)/CELL,fz=(z+HALF)/CELL;if(fx<0||fz<0||fx>=SEG||fz>=SEG)return -70;const ix=Math.floor(fx),iz=Math.floor(fz),u=fx-ix,v=fz-iz,a=HT[iz*W1+ix],b=HT[iz*W1+ix+1],c=HT[(iz+1)*W1+ix],d=HT[(iz+1)*W1+ix+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);}
const roadCells=new Map(), ROAD_CELL=16;
function addRoadTri(a,b,c){const minX=Math.floor(Math.min(a[0],b[0],c[0])/ROAD_CELL),maxX=Math.floor(Math.max(a[0],b[0],c[0])/ROAD_CELL),minZ=Math.floor(Math.min(a[2],b[2],c[2])/ROAD_CELL),maxZ=Math.floor(Math.max(a[2],b[2],c[2])/ROAD_CELL);const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(den)<1e-8)return;const t={a,b,c,den};for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){let key=x+':'+z;if(!roadCells.has(key))roadCells.set(key,[]);roadCells.get(key).push(t);}}
function roadAt(x,z){let h=-Infinity;for(const {a,b,c,den} of roadCells.get(Math.floor(x/ROAD_CELL)+':'+Math.floor(z/ROAD_CELL))||[]){const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;if(u>=-1e-4&&v>=-1e-4&&u+v<=1+1e-4)h=Math.max(h,u*a[1]+v*b[1]+(1-u-v)*c[1]);}return h;}
function height(x,z){return Math.max(groundAt(x,z),roadAt(x,z));}
function surface(x,z){const r=roadAt(x,z);return r>=groundAt(x,z)-.03?1:0;}
// Preserve the original grid and its triangles while splitting it into spatially bounded tiles.
function geometrySubset(src,indices){const remap=new Map(), ix=[], originals=[];for(const i of indices){let q=remap.get(i);if(q===undefined){q=originals.length;remap.set(i,q);originals.push(i);}ix.push(q);}const g=new THREE.BufferGeometry();for(const name of Object.keys(src.attributes)){const a=src.attributes[name],out=new Float32Array(originals.length*a.itemSize);for(let i=0;i<originals.length;i++){const off=originals[i]*a.itemSize;for(let j=0;j<a.itemSize;j++)out[i*a.itemSize+j]=a.array[off+j];}g.setAttribute(name,new THREE.BufferAttribute(out,a.itemSize));}g.setIndex(ix);g.computeBoundingSphere();return g;}
const cellKey=(x,z)=>Math.floor(x/CHUNK)+":"+Math.floor(z/CHUNK);
const empty=()=>({pos:[],idx:[]});
function collisionFrom(g){return {pos:g.attributes.position.array,idx:g.index.array};}
function makeCollisionStore(){const chunks=new Map();function get(k){let q=chunks.get(k);if(!q){q={parts:[{...empty(),bands:[]},empty(),empty(),empty()],obstacles:[]};chunks.set(k,q);}return q;}return{chunks,get};}
function roadCollisionAdd(store,k,g){const p=store.get(k).parts[1],base=p.pos.length/3;for(const v of g.attributes.position.array)p.pos.push(v);for(const i of g.index.array)p.idx.push(i+base);}
function splitTerrain(mesh,group,store){const g=mesh.geometry,ix=g.index.array;const buckets=new Map(),physical=new Map(),S=32;for(let z=0;z<SEG;z++)for(let x=0;x<SEG;x++){const k=cellKey(-HALF+(x+.5)*CELL,-HALF+(z+.5)*CELL),tx=Math.floor(x/S),tz=Math.floor(z/S),key=tx+':'+tz;let ar=buckets.get(key);if(!ar){ar=[];buckets.set(key,ar);}let ar2=physical.get(k);if(!ar2){ar2={k,ix:[]};physical.set(k,ar2);}const i=(z*SEG+x)*6;for(let j=0;j<6;j++){ar.push(ix[i+j]);ar2.ix.push(ix[i+j]);}}for(const a of buckets.values()){const q=geometrySubset(g,a),m=new THREE.Mesh(q,mesh.material);m.receiveShadow=true;group.add(m);}for(const {k,ix} of physical.values()){const q=geometrySubset(g,ix);store.get(k).parts[0].bands.push(collisionFrom(q));q.dispose();}g.dispose();}
// Conform road ribbon to the actual terrain surface wherever the source ribbon intersects it.
// Both rendered road and Jolt road collider use these same vertices.
function conformRoads(roads,store){for(const m of roads.children){const g=m.geometry,p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,Math.max(p.getY(i),groundAt(x,z)+.09));}// Lift only road segments where terrain intrudes between ribbon vertices.
 const ix=g.index.array,raise=new Float32Array(p.count);for(let j=0;j<ix.length;j+=3){const ids=[ix[j],ix[j+1],ix[j+2]];let need=0;for(let u=0;u<=5;u++)for(let v=0;v<=5-u;v++){const a=u/5,b=v/5,c=1-a-b,x=p.getX(ids[0])*a+p.getX(ids[1])*b+p.getX(ids[2])*c,z=p.getZ(ids[0])*a+p.getZ(ids[1])*b+p.getZ(ids[2])*c,y=p.getY(ids[0])*a+p.getY(ids[1])*b+p.getY(ids[2])*c;need=Math.max(need,groundAt(x,z)+.07-y);}for(const i of ids)raise[i]=Math.max(raise[i],need);}for(let i=0;i<p.count;i+=2){const h=Math.max(raise[i],raise[i+1]);raise[i]=raise[i+1]=h;}for(let i=2;i<p.count;i++)raise[i]=Math.max(raise[i],raise[i-2]-.25);for(let i=p.count-3;i>=0;i--)raise[i]=Math.max(raise[i],raise[i+2]-.25);for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+raise[i]);p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();const buckets=new Map();for(let j=0;j<ix.length;j+=3){const ids=[ix[j],ix[j+1],ix[j+2]],a=ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);addRoadTri(...a);const k=cellKey((a[0][0]+a[1][0]+a[2][0])/3,(a[0][2]+a[1][2]+a[2][2])/3);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(...ids);}for(const [k,a] of buckets){const q=geometrySubset(g,a);roadCollisionAdd(store,k,q);q.dispose();}}}
function spawnPoint(){const r=ROADS[0];let best=null;for(let i=0;i<r.pts.length;i++){const a=r.pts[i],b=r.pts[(i+1)%r.pts.length],c=r.pts[(i+2)%r.pts.length],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz)||1,x=(a.x+b.x)/2-dz/L*1.4,z=(a.z+b.z)/2+dx/L*1.4;const y=height(x,z),grade=Math.abs(c.y-a.y)/10;if(y<8||surface(x,z)!==1||grade>.06)continue;const score=Math.hypot(x-TOWN.x,z-TOWN.z)+grade*1000;if(!best||score<best.score)best={x,z,y:y+.025,yaw:Math.atan2(dx,dz),score};}if(!best)throw Error('No safe Halcyon spawn');return best;}
function registerDeck(mesh,w,l){const a=mesh.rotation.y,c=Math.cos(a),s=Math.sin(a),x=mesh.position.x,z=mesh.position.z,y=mesh.position.y;const pts=[[-w/2,-l/2],[w/2,-l/2],[-w/2,l/2],[w/2,l/2]].map(([dx,dz])=>[x+c*dx+s*dz,y+.2,z-s*dx+c*dz]);addRoadTri(pts[0],pts[2],pts[1]);addRoadTri(pts[1],pts[2],pts[3]);buildings.push({kind:"building",x,z,y:y-.2,h:.4,r:Math.hypot(w,l)/2,hx:w/2,hz:l/2,a});}
function createWater(){const m=new THREE.MeshStandardMaterial({color:0x246b83,roughness:.30,metalness:.15,transparent:true,opacity:.87,depthWrite:false});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(16000,16000),m);mesh.rotation.x=-Math.PI/2;mesh.position.y=.02;mesh.renderOrder=2;return mesh;}
function mapCanvas(){const S=352,[c,x]=cvs(S,S),id=x.createImageData(S,S),d=id.data;for(let j=0;j<S;j++)for(let i=0;i<S;i++){const h=groundAt((i/S-.5)*WORLD,(j/S-.5)*WORLD),v=Math.max(0,Math.min(1,h/300)),at=(j*S+i)*4;d[at]=h<0?18:80+v*80;d[at+1]=h<0?66:136-v*42;d[at+2]=h<0?91:65+v*30;d[at+3]=255;}x.putImageData(id,0,0);const P=(a)=>((a/WORLD)+.5)*S;x.strokeStyle='#e4d9b9';x.lineWidth=1.5;for(const r of ROADS){x.beginPath();r.pts.forEach((p,i)=>i?x.lineTo(P(p.x),P(p.z)):x.moveTo(P(p.x),P(p.z)));if(r.closed)x.closePath();x.stroke();}return c;}
let built=false;
export async function buildIsland(scene,{progress=()=>{},daylight=()=>0}={}){if(built)throw Error('Island must be selected with a page reload');built=true;const group=new THREE.Group();group.name='Halcyon Island';const store=makeCollisionStore();progress('Generating Halcyon terrain…');setupWorld();const terrain=await buildTerrain(()=>{});splitTerrain(terrain,group,store);progress('Preparing island road collisions…');await tick();const roads=buildRoads();conformRoads(roads,store);group.add(roads);progress('Building island landmarks and forests…');await tick();const town=buildTown(),veg=placeVegetation(town.trees),lh=buildLighthouse(),tb=buildTurbines();group.add(town.group,lh,tb.group,createWater());const all=[],broadFar=broadGeo(0),rockFar=rockGeo(0);for(const [i,v] of veg.entries()){v.grp.name="Island vegetation "+i;group.add(v.grp);for(const c of v.chunks){c.original=c.m.geometry;c.far=i===1?broadFar:i===3?rockFar:null;c.threshold=i===1?260:140;all.push(c);}}for(const o of [...obstacles,...buildings])store.get(cellKey(o.x,o.z)).obstacles.push(o);store.get(cellKey(LH.x,LH.z)).obstacles.push({kind:'building',x:LH.x,z:LH.z,y:LH.h-1,r:6,hx:5,hz:5,h:33,a:0});for(const s of tb.spots)store.get(cellKey(s.x,s.z)).obstacles.push({kind:'building',x:s.x,z:s.z,y:s.h-1,r:2,hx:1.6,hz:1.6,h:75,a:0});const map=mapCanvas(),spawn=spawnPoint();scene.add(group);let previous=0,lastKey=null;const active=new Set(),pending=new Set();const nearKeys=(x,z,r)=>{const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK),a=[];for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)a.push((cx+i)+':'+(cz+j));return a;};return {group,spawn,chunks:store.chunks,chunk:k=>store.get(k),height,surface,roads:ROADS,groundAt,active,sync(physics,car,force=false){const k=cellKey(car.x,car.z);if(!force&&k===lastKey)return false;lastKey=k;const required=nearKeys(car.x,car.z,1),retain=new Set(nearKeys(car.x,car.z,2));let changed=false;for(const key of required){if(active.has(key))continue;const c=store.chunks.get(key);if(!c)continue;physics.addChunk(key,c.obstacles,c.parts);active.add(key);pending.delete(key);changed=true;}for(const key of [...active,...pending])if(!retain.has(key)){physics.dropChunk(key);active.delete(key);pending.delete(key);changed=true;}return changed;},prefetch(physics,car){const speed=Math.hypot(car.vx||0,car.vz||0);if(speed<5)return false;const keys=nearKeys(car.x+(car.vx||0)*1.8,car.z+(car.vz||0)*1.8,1);for(const key of keys){if(active.has(key))continue;const c=store.chunks.get(key);if(!c)continue;pending.add(key);const r=physics.addChunkStage(key,c.obstacles,c.parts,24);if(r.done){active.add(key);pending.delete(key);}return true;}return false;},nearObstacles(car){return nearKeys(car.x,car.z,1).flatMap(k=>store.chunks.get(k)?.obstacles||[]).filter(o=>Math.abs(o.x-car.x)<28&&Math.abs(o.z-car.z)<38);},update(camera,dt){if(LHBEAM)LHBEAM.rotation.y+=dt*.9;for(const r of ROTORS)r.rotation.z+=dt;previous+=dt;if(previous<.10)return;for(const c of all){const d=Math.hypot(c.x-camera.position.x,c.z-camera.position.z);c.m.visible=d<2450;c.m.castShadow=d<130;if(c.far){const far=c.m.geometry===c.far,cut=c.threshold+130;c.m.geometry=d>(far?cut*.90:cut*1.10)?c.far:c.original;}}const dark=daylight()>=5?1:0;for(const m of matsEmissive)m.emissiveIntensity=dark*1.5;if(glowMat)glowMat.opacity=dark*.95;if(beamMat)beamMat.opacity=dark*.12;previous=0;},drawMap(canvas,car){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.drawImage(map,0,0,w,h);const px=(car.x/WORLD+.5)*w,pz=(car.z/WORLD+.5)*h;ctx.save();ctx.translate(px,pz);ctx.rotate(-car.yaw+Math.PI);ctx.fillStyle='#fff';ctx.strokeStyle='#202020';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-5,6);ctx.lineTo(5,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();},metrics(){let triangles=0,draws=0;group.traverse(o=>{if(o.isMesh){const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);draws++;}});return {triangles,draws,vegetationBatches:all.length,roadCount:ROADS.length,roadKm:ROADS.reduce((n,r)=>n+r.len,0)/1000,physicsChunks:store.chunks.size,obstacles:obstacles.length+buildings.length};}};}
