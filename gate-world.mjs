// Experimental cheaper opaque world shading. The car, road markings, sky, proxy shader and physics are unchanged.
import * as T from './vendor/three.webgpu.js';
export const WORLD_KEYS=['land','road','shoulder','bark','leaf','rock','mud'];
export function useFastWorld(materials){
 const replaced=[];
 for(const k of WORLD_KEYS){const old=materials[k];if(!old?.isMeshStandardMaterial||old.metalness!==0)continue;
  const m=new T.MeshPhongMaterial({name:old.name,color:old.color.clone(),map:old.map,normalMap:old.normalMap,normalScale:old.normalScale.clone(),normalMapType:old.normalMapType,vertexColors:old.vertexColors,side:old.side,alphaTest:old.alphaTest,alphaMap:old.alphaMap,transparent:old.transparent,opacity:old.opacity,depthWrite:old.depthWrite,depthTest:old.depthTest,fog:old.fog,flatShading:old.flatShading,specular:new T.Color(k==='road'?0x181818:0x0b0b0b),shininess:k==='road'?12:5});
  // Existing weather logic writes roughness; Phong uses shininess. Keep an approximate wet response.
  let rough=old.roughness;Object.defineProperty(m,'roughness',{get:()=>rough,set:v=>{rough=v;m.shininess=Math.max(3,Math.min(100,2/(Math.max(.12,v)**4)-2));},configurable:true});
  materials[k]=m;replaced.push(k);old.dispose();
 }
 return replaced;
}
