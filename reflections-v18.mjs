import * as T from './vendor/three.webgpu.js';
// One cube face per frame. Standard materials read the previous PMREM until all six faces are complete.
// Keep the same cube texture bound; only bump its PMREM version on completion.
export function localReflections({makeTarget=()=>new T.CubeRenderTarget(64,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),makeCamera=target=>new T.CubeCamera(.3,220,target)}={}){
 let target=null,cam=null,last=-Infinity,position=new T.Vector3(),pos=new T.Vector3(),owner=null,failed=false,valid=false,dirty=true,captures=0,faces=0,nextFace=-1,revision=0,batchRevision=0,original=new Map(),mipmap=true;
 function abort(){if(target&&nextFace>=0)target.texture.mipmapsAutoUpdate=mipmap;nextFace=-1;}
 function clear(which){if(which&&owner!==which)return;abort();if(owner)for(const [m,env] of original){m.envMap=env;m.needsUpdate=true;}original.clear();owner=null;valid=false;dirty=true;last=-Infinity;}
 function invalidate(){dirty=true;revision++;abort();}
 function update(renderer,scene,car,state,now,enabled,{fps=60,quality='auto',driver=false,shadowLights=[]}={}){
  if(!enabled||!car){if(owner)clear();return;}if(failed)return;
  if(owner!==car){clear();owner=car;for(const m of car.equipment.paint)original.set(m,m.envMap);}
  if(driver&&valid){abort();return;}
  const slow=quality==='low'||fps<65,interval=slow?8000:fps<90?5000:2500;
  if(nextFace<0){pos.copy(car.root.position);pos.y+=car.height*.55;if(valid&&(now-last<interval||(!dirty&&pos.distanceTo(position)<(slow?24:12))))return;}
  const rt=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,shadow=renderer.shadowMap.autoUpdate,visible=car.root.visible,xr=renderer.xr?.enabled;
  const frozenShadows=[];
  try{
   if(!target){target=makeTarget();cam=makeCamera(target);}
   if(nextFace<0){cam.position.copy(pos);if(cam.coordinateSystem!==renderer.coordinateSystem){cam.coordinateSystem=renderer.coordinateSystem;cam.updateCoordinateSystem();}cam.updateMatrixWorld(true);mipmap=target.texture.mipmapsAutoUpdate;nextFace=0;batchRevision=revision;}
   car.root.visible=false;renderer.shadowMap.autoUpdate=false;
   // r187 WebGPU reads LightShadow flags, not renderer.shadowMap.autoUpdate.
   // Only reuse an initialized shadow map; the main view refreshes as before.
   for(const light of shadowLights){const sh=light?.shadow;if(sh?.map){frozenShadows.push([sh,sh.autoUpdate,sh.needsUpdate]);sh.autoUpdate=false;sh.needsUpdate=false;}}if(renderer.xr)renderer.xr.enabled=false;
   target.texture.mipmapsAutoUpdate=nextFace===5?mipmap:false;
   renderer.setRenderTarget(target,nextFace,0);if(renderer.reversedDepthBuffer&&renderer.autoClear===false)renderer.clearDepth();renderer.render(scene,cam.children[nextFace]);faces++;nextFace++;
   if(nextFace===6){nextFace=-1;target.texture.needsPMREMUpdate=true;position.copy(pos);last=now;dirty=revision!==batchRevision;captures++;if(!valid){for(const m of original.keys()){m.envMap=target.texture;m.needsUpdate=true;}valid=true;}}
  }catch(e){failed=true;clear();console.warn('Local reflection capture unavailable',e);}
  finally{for(const [sh,auto,needs] of frozenShadows){sh.autoUpdate=auto;sh.needsUpdate=needs;}renderer.setRenderTarget(rt,face,mip);renderer.shadowMap.autoUpdate=shadow;car.root.visible=visible;if(renderer.xr&&xr!==undefined)renderer.xr.enabled=xr;}
 }
 return {update,clear,invalidate,get failed(){return failed},get active(){return valid},get captures(){return captures},get faces(){return faces},get pending(){return nextFace>=0}};
}
