import {patchProxyShader} from './classic-v22.mjs';
import * as T from './vendor/three.webgpu.js';
import {attribute,positionGeometry,cameraPosition,vec2,vec3,vec4,atan,sin,cos,floor,mod,varying,uv,texture,clamp,max,float} from './vendor/three.tsl.js';
const TAU=2*Math.PI;
export const PROXY_LAYOUT=Object.freeze({tree:{cols:4,rows:4,w:144,h:192,pad:16,half:.39,bottom:-.02,top:1.04},grass:{cols:16,rows:4,w:96,h:96,pad:16,half:.62,bottom:-.68,top:.68}});
// World-aligned billboard and atlas indexing are evaluated for the camera of EACH render pass.
// Instances stay static; only the vertex shader rotates their two triangles. The texture stores albedo, not sunlight.
export function proxyMaterial(kind,atlas,classic=false){
 const l=PROXY_LAYOUT[kind];
 if(classic){const m=new T.MeshStandardMaterial({map:atlas,roughness:.96,metalness:0,alphaTest:kind==='grass'?.32:.43,side:T.FrontSide});m.onBeforeCompile=shader=>patchProxyShader(shader,kind,l);m.customProgramCacheKey=()=>`verdant-v22-proxy-${kind}`;return m;}
 const isGrass=kind==='grass',origin=attribute('proxyOrigin','vec3'),shape=attribute('proxyShape','vec3');
 const delta=cameraPosition.sub(origin),yaw=atan(delta.x,delta.z),cy=cos(yaw),sy=sin(yaw),angle=mod(floor(yaw.sub(shape.z).mul(16/TAU).add(.5)).add(32),16);
 const elev=isGrass?clamp(atan(delta.y,max(delta.x.mul(delta.x).add(delta.z.mul(delta.z)).sqrt(),.001)),0,Math.PI/4):float(0);
 const elIndex=isGrass?floor(elev.mul(12/Math.PI).add(.5)):float(0);
 // Grass is isotropically scaled; tree height and width are independent.
 const x=positionGeometry.x.mul(shape.x),y=positionGeometry.y.mul(shape.y),ce=cos(elev),se=sin(elev);
 const world=origin.add(vec3(x.mul(cy).sub(y.mul(sy).mul(se)),y.mul(ce),x.mul(sy).negate().sub(y.mul(cy).mul(se))));
 const col=mod(angle,l.cols),row=isGrass?elIndex:floor(angle.div(l.cols));
 const W=l.w+2*l.pad,H=l.h+2*l.pad;
 const tile=varying(vec2(col,float(l.rows-1).sub(row)));
 const texUV=tile.mul(vec2(W,H)).add(vec2(l.pad+.5,l.pad+.5)).add(uv().mul(vec2(l.w-1,l.h-1))).div(vec2(W*l.cols,H*l.rows));
 const sample=texture(atlas,texUV);
 const m=new T.MeshStandardNodeMaterial({roughness:.96,metalness:0,alphaTest:kind==='grass'?.32:.43,side:T.FrontSide});
 m.positionNode=world;m.colorNode=sample.mul(vec4(varying(attribute('proxyTint','vec3')),1));return m;
}
export async function loadProxyMaterials(classic=false){const loader=new T.TextureLoader();const mats={};try{await Promise.all(['tree','grass'].map(async kind=>{const tex=await loader.loadAsync('./assets/'+kind+'-impostor-v21.png');tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;mats[kind]=proxyMaterial(kind,tex,classic);}));return mats;}catch(e){for(const m of Object.values(mats))m.dispose();throw e;}}
export function makeProxy(kind,records,material){
 const l=PROXY_LAYOUT[kind],geo=new T.InstancedBufferGeometry(),p=[-l.half,l.bottom,0,l.half,l.bottom,0,-l.half,l.top,0,l.half,l.top,0];
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));geo.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));geo.setIndex([0,1,2,2,1,3]);
 const origins=new Float32Array(records.length*3),shapes=new Float32Array(records.length*3),tints=new Float32Array(records.length*3),b=new T.Box3().makeEmpty(),lo=new T.Vector3(),hi=new T.Vector3();
 const obj=new T.Mesh(geo,material);geo.instanceCount=records.length;let maxHeight=0;
 for(let i=0;i<records.length;i++){const r=records[i],h=r.h??r.s;origins.set([r.x,r.y,r.z],i*3);shapes.set([r.s,h,r.a],i*3);tints.set(r.c||[1,1,1],i*3);
  // Covers every azimuth and every permitted grass elevation; not dependent on current camera.
  const radius=Math.hypot(l.half*r.s,Math.max(Math.abs(l.bottom),Math.abs(l.top))*h)+.04;b.expandByPoint(lo.set(r.x-radius,r.y-radius,r.z-radius));b.expandByPoint(hi.set(r.x+radius,r.y+radius,r.z+radius));maxHeight=Math.max(maxHeight,(l.top-l.bottom)*h);
 }
 geo.setAttribute('proxyOrigin',new T.InstancedBufferAttribute(origins,3));geo.setAttribute('proxyShape',new T.InstancedBufferAttribute(shapes,3));geo.setAttribute('proxyTint',new T.InstancedBufferAttribute(tints,3));obj.boundingSphere=b.getBoundingSphere(new T.Sphere());obj.boundingSphere.radius+=.05;geo.boundingSphere=obj.boundingSphere;obj.matrixAutoUpdate=false;obj.castShadow=false;obj.receiveShadow=true;obj.visible=false;obj.userData.proxyKind=kind;obj.userData.maxHeight=maxHeight;return obj;
}
export function proxyEligible(kind,wasActive,tier,distance,maxHeight,viewportHeight,fov,enabled=true){
 if(!enabled||tier!==2||distance<=0)return false;
 const px=maxHeight*viewportHeight/(2*Math.tan(fov*Math.PI/360)*distance);
 return px<=(kind==='tree'?(wasActive?80:64):(wasActive?18:12));
}
