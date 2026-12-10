import * as T from './vendor/three.webgpu.js';
// Only static opaque named parts. Dynamic paint/livery, lights, mirror, screens,
// steering and wheel nodes are deliberately not batched. No simplification.
const staticNames=new Set(['Gap','Arch','Under','Seal','Plastic','Piano','Rubber','Handle_Cup','Frit','Chrome','Alu','Gold','Satin','Steel','Bolt','Cast','Exhaust','Chassis','Spring','Damper','Pad','Dark','Lamp_Black','Lamp_Wall','Lamp_RedDark','Reflector','Grille_Frame','Mirror_Case','Plate_Back','Trim','Skin','Carpet','Headliner','Headliner_Dark','Seat','Speaker','Belt','Belt_Red','Pedal','Bed_Liner','Canvas_Black','Tube_Black','Caliper_Grey','Caliper_Red','Caliper_Yellow']);
function canonical(o){if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';if(o&&typeof o==='object')return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';return JSON.stringify(o);}
function key(raw,g,m){
 if(!staticNames.has(m.name)||m.isMeshPhysicalMaterial||m.transparent||m.alphaTest||m.opacity!==1||raw.extensions||raw.alphaMode&&raw.alphaMode!=='OPAQUE'||g.attributes.color||!g.index||g.groups.length)return null;
 if(Object.values(m).some(v=>v?.isTexture))return null;
 const a=structuredClone(raw);delete a.name;if(a.pbrMetallicRoughness)delete a.pbrMetallicRoughness.baseColorFactor;
 const attrs=Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b));if(attrs.some(([,v])=>v.array.constructor!==Float32Array||v.normalized||v.count!==g.attributes.position.count))return null;
 return canonical(a)+'|'+attrs.map(([k,v])=>k+':'+v.itemSize).join(',');
}
export function batchBody(parts,rawMaterials){
 const by=new Map();parts.forEach(([g,m],i)=>{const k=key(rawMaterials[i],g,m);if(k!==null){if(!by.has(k))by.set(k,[]);by.get(k).push(i);}});
 const merged=new Map(),consumed=new Set();
 for(const ids of by.values()){
  if(ids.length<2)continue;
  const n=ids.reduce((s,i)=>s+parts[i][0].attributes.position.count,0),ic=ids.reduce((s,i)=>s+parts[i][0].index.count,0),g=new T.BufferGeometry(),m=parts[ids[0]][1].clone();
  const attrs=Object.entries(parts[ids[0]][0].attributes);for(const [k,v] of attrs)g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*v.itemSize),v.itemSize));
  const col=new Float32Array(n*3),ix=new (n>65535?Uint32Array:Uint16Array)(ic);let offset=0,index=0;
  for(const i of ids){const [src,mat]=parts[i],count=src.attributes.position.count;for(const [k,v] of Object.entries(src.attributes))g.attributes[k].array.set(v.array,offset*v.itemSize);for(let j=0;j<count;j++){let p=(offset+j)*3;col[p]=mat.color.r;col[p+1]=mat.color.g;col[p+2]=mat.color.b;}for(let j=0;j<src.index.count;j++)ix[index++]=src.index.getX(j)+offset;offset+=count;}
  g.setAttribute('color',new T.BufferAttribute(col,3));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingBox();g.computeBoundingSphere();m.color.setRGB(1,1,1);m.vertexColors=true;m.name='StaticBatch_'+ids.map(i=>parts[i][1].name).join('_');
  g.userData.batchSources=ids.map(i=>parts[i][1].name);merged.set(ids[0],[g,m]);for(const i of ids)consumed.add(i);
 }
 return parts.flatMap((p,i)=>merged.has(i)?[merged.get(i)]:consumed.has(i)?[]:[p]);
}
