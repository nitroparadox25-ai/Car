// Experimental matte-surface shading and exact billboard submission batching.
// Only installed in the isolated V27 candidate; V26 remains untouched.
import * as T from './vendor/three.webgpu.js';
const PI=Math.PI;
export function projectIrradiance(data,w,h,read=x=>x){
 const stride=data.length/(w*h);if(![3,4].includes(stride))throw Error('Unsupported HDR pixel layout');
 const a=Array.from({length:9},()=>[0,0,0]);let weight=0;
 for(let j=0;j<h;j++){const th=PI*(j+.5)/h,y=Math.cos(th),r=Math.sin(th);for(let i=0;i<w;i++){
  const ph=2*PI*((i+.5)/w-.5),x=r*Math.cos(ph),z=r*Math.sin(ph),b=[.2820947918,.4886025119*x,.4886025119*y,.4886025119*z,1.0925484306*x*y,1.0925484306*y*z,.3153915653*(3*y*y-1),1.0925484306*x*z,.5462742153*(x*x-z*z)];
  const at=(j*w+i)*stride,c=[read(data[at]),read(data[at+1]),read(data[at+2])];weight+=r;
  for(let k=0;k<9;k++)for(let q=0;q<3;q++)a[k][q]+=Math.max(0,Number.isFinite(c[q])?c[q]:0)*b[k]*r;
 }}
 // Integrate radiance against the clamped cosine kernel (l=0,1,2).
 return a.map((v,k)=>v.map(q=>q*4*PI/weight*(k===0?PI:k<4?2*PI/3:PI/4)));
}
const keys=['land','road','shoulder','lines','bark','leaf','rock','post','postDark'];
const header=`uniform vec3 v27SH[9];
vec3 v27Irr(vec3 n) {
 return max(vec3(0.0), v27SH[0]*0.282094792 + 0.488602512*(v27SH[1]*n.x+v27SH[2]*n.y+v27SH[3]*n.z) + 1.092548431*(v27SH[4]*n.x*n.y+v27SH[5]*n.y*n.z+v27SH[7]*n.x*n.z) + v27SH[6]*0.315391565*(3.0*n.y*n.y-1.0) + v27SH[8]*0.546274215*(n.x*n.x-n.z*n.z));
}
`;
const cheapBRDF=`
// Approximate matte dielectric lighting. Preserve normal maps, direct lights, fog, tone mapping.
void v27Direct(const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial m, inout ReflectedLight outLight) {
 if(m.roughness<0.7){RE_Direct_Physical(light,p,n,v,cc,m,outLight);return;}
 vec3 energy=light.color*max(dot(n,light.direction),0.0);
 vec3 h=normalize(light.direction+v);
 float nh=max(dot(n,h),0.0),nh2=nh*nh,nh4=nh2*nh2;
 outLight.directDiffuse+=energy*m.diffuseContribution*0.30557749;
 outLight.directSpecular+=energy*m.specularColor*(0.25+0.75*nh4)*0.26;
}
void v27Indirect(const in vec3 e,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 cc,const in PhysicalMaterial m,inout ReflectedLight o){
 if(m.roughness<0.7){RE_IndirectDiffuse_Physical(e,p,n,v,cc,m,o);return;}
 o.indirectDiffuse+=e*m.diffuseContribution*0.30557749;
}
void v27Environment(const in vec3 r,const in vec3 e,const in vec3 cr,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 cc,const in PhysicalMaterial m,inout ReflectedLight o){
 if(m.roughness<0.7){RE_IndirectSpecular_Physical(r,e,cr,p,n,v,cc,m,o);return;}
 o.indirectDiffuse+=e*m.diffuseContribution*0.30557749;
 o.indirectSpecular+=e*m.specularColor*0.318309886;
}
#undef RE_Direct
#define RE_Direct v27Direct
#undef RE_IndirectDiffuse
#define RE_IndirectDiffuse v27Indirect
#undef RE_IndirectSpecular
#define RE_IndirectSpecular v27Environment
`;
const maps=`
#ifdef USE_LIGHTMAP
 irradiance += texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
#endif
#ifdef USE_ENVMAP
 vec3 v27NormalWorld=normalize(vec3(dot(viewMatrix[0].xyz,geometryNormal),dot(viewMatrix[1].xyz,geometryNormal),dot(viewMatrix[2].xyz,geometryNormal)));
 if(material.roughness<0.7){
  iblIrradiance+=getIBLIrradiance(geometryNormal);
  radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
 }else{iblIrradiance+=v27Irr(v27NormalWorld)*envMapIntensity;}
#endif
`;
export function patchMatteShader(shader,coeff){
 for(const token of ['#include <lights_physical_pars_fragment>','#include <lights_fragment_maps>'])if(!shader.fragmentShader.includes(token))throw Error('V27 matte shader missing '+token);
 shader.uniforms.v27SH=coeff;shader.fragmentShader=header+shader.fragmentShader.replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+cheapBRDF).replace('#include <lights_fragment_maps>',maps);
}
export function createMatteLighting(){
 const coeff={value:Array.from({length:9},()=>new T.Vector3())},cache=new WeakMap(),patched=new Map();let active=true;
 function setProbe(tex){if(!tex?.image?.data)return;let a=cache.get(tex);if(!a){const {data,width,height}=tex.image;a=projectIrradiance(data,width,height,tex.type===T.HalfFloatType?T.DataUtils.fromHalfFloat:x=>x);cache.set(tex,a);}for(let i=0;i<9;i++)coeff.value[i].fromArray(a[i]);}
 function apply(m){if(!active||!m||patched.has(m)||!m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.metalness!==0||m.roughness<.7)return;const original=m.onBeforeCompile,old=original.bind(m),originalKey=m.customProgramCacheKey,key=originalKey.call(m);m.onBeforeCompile=(s,r)=>{old(s,r);patchMatteShader(s,coeff);};m.customProgramCacheKey=()=>key+'|v27-matte-1';m.needsUpdate=true;patched.set(m,[original,originalKey]);}
 return {get active(){return active;},restore(){active=false;for(const [m,[f,k]] of patched){m.onBeforeCompile=f;m.customProgramCacheKey=k;m.needsUpdate=true;}patched.clear();},setProbe,apply,applyWorld(materials){for(const k of keys)apply(materials[k]);}};
}
const attrs=['proxyOrigin','proxyShape','proxyTint'];
export class ProxyBatch {
 constructor(scene){this.scene=scene;this.last=[];this.capacity=0;this.mesh=null;this.frustum=new T.Frustum();this.matrix=new T.Matrix4();}
 prepare(groups,camera){
  camera.updateMatrixWorld();this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.frustum.setFromProjectionMatrix(this.matrix,camera.coordinateSystem);
  const all=[],draw=[];let n=0;
  for(const g of groups){const o=g.proxy;if(!o.visible||!o.parent?.parent||!o.parent.visible)continue;all.push(o);if(!this.frustum.intersectsSphere(o.boundingSphere))continue;draw.push(o);n+=o.geometry.instanceCount;}
  if(draw.length<2)return ()=>{};
  if(!this.mesh||n>this.capacity){if(this.mesh){this.scene.remove(this.mesh);this.mesh.geometry.dispose();}this.capacity=Math.max(256,2**Math.ceil(Math.log2(n)));const geo=draw[0].geometry.clone();for(const a of attrs)geo.setAttribute(a,new T.InstancedBufferAttribute(new Float32Array(this.capacity*3),3).setUsage(T.DynamicDrawUsage));this.mesh=new T.Mesh(geo,draw[0].material);this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;this.mesh.visible=false;this.scene.add(this.mesh);this.last=[];}
  if(draw.length!==this.last.length||draw.some((o,i)=>o!==this.last[i])){let offset=0;for(const o of draw){const len=o.geometry.instanceCount*3;for(const a of attrs)this.mesh.geometry.attributes[a].array.set(o.geometry.attributes[a].array.subarray(0,len),offset);offset+=len;}for(const a of attrs){const attr=this.mesh.geometry.attributes[a];attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true;}this.last=draw;}
  this.mesh.geometry.instanceCount=n;this.mesh.material=draw[0].material;this.mesh.visible=true;for(const o of all)o.visible=false;
  return ()=>{for(const o of all)o.visible=true;this.mesh.visible=false;};
 }
}
