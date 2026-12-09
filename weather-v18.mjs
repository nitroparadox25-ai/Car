import * as T from './vendor/three.webgpu.js';
// WebGPU-compatible velocity-aligned rain, wet materials, and water spray only.
function softPuffTexture(){
 const c=document.createElement('canvas');c.width=c.height=64;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,2,32,32,31);
 g.addColorStop(0,'rgba(255,255,255,.95)');
 g.addColorStop(.45,'rgba(255,255,255,.45)');
 g.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function createWeather(scene,materials){
 let wet=0,target=0;
 const base=Object.fromEntries(['road','shoulder','mud','land'].map(k=>[k,{color:materials[k].color.clone(),roughness:materials[k].roughness}]));
 const count=780,positions=new Float32Array(count*6),seeds=Array.from({length:count},()=>[Math.random()*2-1,Math.random(),Math.random()*2-1]);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xc9deed,transparent:true,opacity:.24,depthWrite:false}));
 rain.frustumCulled=false;rain.visible=false;scene.add(rain);

 // Instanced billboard quads for water spray only.
 const puffMax=96,puffTex=softPuffTexture();
 const puffGeo=new T.PlaneGeometry(1,1);
 const puffMat=new T.MeshBasicMaterial({map:puffTex,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide});
 const puffs=new T.InstancedMesh(puffGeo,puffMat,puffMax);
 puffs.frustumCulled=false;puffs.visible=false;puffs.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(puffs);
 const pPos=new Float32Array(puffMax*3),pVel=new Float32Array(puffMax*3),pLife=new Float32Array(puffMax),pMax=new Float32Array(puffMax),pSize=new Float32Array(puffMax),pCol=new Float32Array(puffMax*3);
 const dummy=new T.Object3D(),cTmp=new T.Color(),wTmp=new T.Vector3(),invQ=new T.Quaternion(),locTmp=new T.Vector3();
 for(let i=0;i<puffMax;i++){dummy.position.set(0,-9999,0);dummy.scale.setScalar(.001);dummy.updateMatrix();puffs.setMatrixAt(i,dummy.matrix);puffs.setColorAt(i,cTmp.setHex(0xe8eef2));}
 let at=0,credit=0,applied=-1,clock=0;

 function spawnPuff(wx,wy,wz,vx,vy,vz,size,ttl,r,g,b){
  const i=at++%puffMax,k=i*3;
  pPos[k]=wx;pPos[k+1]=wy;pPos[k+2]=wz;
  pVel[k]=vx;pVel[k+1]=vy;pVel[k+2]=vz;
  pLife[i]=ttl;pMax[i]=ttl;pSize[i]=size;
  pCol[k]=r;pCol[k+1]=g;pCol[k+2]=b;
 }

 function update(dt,state,camera,car,enabled){
  clock+=dt;wet+=(target-wet)*(1-Math.exp(-dt*.75));
  if(Math.abs(wet-applied)>.008){
   applied=wet;
   for(let k of Object.keys(base)){
    let m=materials[k],b=base[k];
    m.color.copy(b.color).multiplyScalar(1-wet*(k==='road'?.32:.18));
    m.roughness=T.MathUtils.lerp(b.roughness,k==='road'?.22:k==='mud'?.26:.64,wet);
   }
  }
  rain.visible=enabled&&target>0;
  rain.material.opacity=.14+.22*wet;
  let cp=camera.position;
  if(rain.visible){
   const vx=state.vx||0,vy=state.vy||0,vz=state.vz||0;
   const streakX=-vx*.026+.06,streakY=-.52-vy*.018,streakZ=-vz*.026+.02;
   const hasCar=!!(car&&state.p&&state.q);
   if(hasCar)invQ.copy(state.q).invert();
   for(let i=0;i<count;i++){
    let a=seeds[i],x=cp.x+a[0]*15,z=cp.z+a[2]*15,y=cp.y+((a[1]-clock*.65)%1+1)%1*12-4,k=i*6;
    if(hasCar){
     // Keep raindrops outside the car cabin volume so Driver view stays dry inside the windshield.
     locTmp.set(x-state.p.x,y-state.p.y,z-state.p.z).applyQuaternion(invQ);
     if(Math.abs(locTmp.x)<1.15&&locTmp.y>.15&&locTmp.y<2.0&&Math.abs(locTmp.z)<2.35){
      x+=a[0]>=0?3.2:-3.2;
     }
    }
    positions[k]=x;positions[k+1]=y;positions[k+2]=z;
    positions[k+3]=x+streakX;positions[k+4]=y+streakY;positions[k+5]=z+streakZ;
   }
   geo.attributes.position.needsUpdate=true;
  }

  const speed=Math.hypot(state.vx||0,state.vz||0);
  const spraying=wet>.12&&speed>4;
  const emitting=enabled&&spraying;
  if(emitting&&car&&state.wheels&&state.q){
   const rate=Math.min(85,speed*3);
   credit+=dt*rate;
   while(credit>=1){
    credit--;
    const wi=at%4;
    if(!state.contacts?.[wi])continue;
    const w=state.wheels[wi];if(!w)continue;
    wTmp.copy(w.p).applyQuaternion(state.q).add(state.p);
    const fx=Math.sin(state.yaw||0),fz=Math.cos(state.yaw||0);
    spawnPuff(wTmp.x,wTmp.y-.20,wTmp.z,-fx*2.2+(Math.random()-.5)*1.6,.9+Math.random()*1.4,-fz*2.2+(Math.random()-.5)*1.6,.42+Math.random()*.28,.40+Math.random()*.25,.80,.87,.92);
   }
  }

  let activeCount=0;
  if(enabled&&(spraying||puffs.visible)){
   const camQ=camera.quaternion;
   for(let i=0;i<puffMax;i++){
    if(pLife[i]>0){
     pLife[i]-=dt;
     const k=i*3;
     pPos[k]+=pVel[k]*dt;pPos[k+1]+=pVel[k+1]*dt;pPos[k+2]+=pVel[k+2]*dt;
     pVel[k]*=(1-dt*1.8);pVel[k+2]*=(1-dt*1.8);pVel[k+1]+=dt*(-2.8);
     const age=1-clamp01(pLife[i]/pMax[i]);
     const sc=pSize[i]*(.55+age*1.45)*(pLife[i]>0?1:0);
     dummy.position.set(pPos[k],pPos[k+1],pPos[k+2]);
     dummy.quaternion.copy(camQ);
     dummy.scale.setScalar(sc);
     dummy.updateMatrix();
     puffs.setMatrixAt(i,dummy.matrix);
     const fade=1-age*.75;
     puffs.setColorAt(i,cTmp.setRGB(pCol[k]*fade,pCol[k+1]*fade,pCol[k+2]*fade));
     activeCount++;
    }else{
     dummy.position.set(0,-9999,0);dummy.scale.setScalar(.001);dummy.updateMatrix();
     puffs.setMatrixAt(i,dummy.matrix);
    }
   }
   puffs.visible=activeCount>0;
   if(puffs.visible){puffs.instanceMatrix.needsUpdate=true;if(puffs.instanceColor)puffs.instanceColor.needsUpdate=true;}
  }else puffs.visible=false;
 }
 function clamp01(x){return x<0?0:x>1?1:x;}
 return {setRain(on){target=on?1:0},update,get wet(){return wet},get raining(){return !!target}};
}
