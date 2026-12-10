import assert from 'node:assert/strict';
import fs from 'node:fs';
import {UNIVERSAL,universalRatio,universalProxy,terrainTint,warmActive} from './universal-v23.mjs';
import {prepareChunk} from './chunk-v183.mjs';
import {loadCar} from './glb.mjs';
import * as T from './vendor/three.webgpu.js';
for(const [w,h,dpr] of [[390,844,3],[844,390,3],[1920,1080,1],[2560,1440,2],[1366,768,1]]){const r=universalRatio(w,h,dpr);assert(r>0&&r<=1.25);assert(w*h*r*r<=1400000+1e-6);}
assert.equal(universalProxy('tree',false,0,1000,10,58),false);assert.equal(universalProxy('tree',false,1,1000,10,58),true);assert.equal(universalProxy('grass',false,1,1000,1,58),true);assert.equal(universalProxy('tree',false,2,10,10,58),false);assert.equal(universalProxy('tree',false,2,1000,10,58,false),false);
const p={pos:[0,40,0,100,200,100],normal:[0,1,0,0,.2,0],color:[.6,.7,.35,.6,.7,.35],idx:[0,1]};const orig=structuredClone(p);terrainTint(p);assert.deepEqual(p.pos,orig.pos);assert.deepEqual(p.idx,orig.idx);assert.deepEqual(p.normal,orig.normal);assert(p.color.every(v=>v>=0&&v<=1));assert(p.color[4]<orig.color[4]);
for(const k of [-2,0,3,9]){const c=prepareChunk(k);assert(c.parts[0].color.every(v=>Number.isFinite(v)&&v>=0&&v<=1));assert(c.parts[0].normal.length===c.parts[0].pos.length);assert(c.parts[0].bands.length>0);}
// Mock only the GPU uploads and animation callback; verify dedupe and ordering.
const t=new T.Texture(),m=new T.MeshStandardMaterial({map:t,normalMap:t}),scene=new T.Scene();scene.add(new T.Mesh(new T.BoxGeometry(),m));const events=[];globalThis.requestAnimationFrame=fn=>{events.push('raf');fn();};const n=await warmActive({initTexture:()=>events.push('upload'),compileAsync:async()=>events.push('compile')},scene,new T.PerspectiveCamera(),()=>events.push('render'));assert.equal(n,1);assert.deepEqual(events,['upload','compile','render','raf']);
// Load every actual GLB, mock only image decoding; verify material types and physical paint.
const originalFetch=globalThis.fetch,oldLoad=T.TextureLoader.prototype.loadAsync;globalThis.fetch=async url=>({arrayBuffer:async()=>{const b=fs.readFileSync(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}});T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();let physical=0,standard=0;
try{for(const name of fs.readdirSync('cars').filter(n=>n.endsWith('.glb'))){const c=await loadCar('./cars/'+name);assert.equal(c.wheels.length,4);const set=new Set();c.root.traverse(o=>{if(o.isMesh)set.add(o.material);});for(const mat of set){if(mat.isMeshPhysicalMaterial)physical++;else{assert(mat.isMeshStandardMaterial);standard++;}if(mat.name.startsWith('Paint_'))assert(mat.isMeshPhysicalMaterial&&mat.clearcoat===1);}}}finally{globalThis.fetch=originalFetch;T.TextureLoader.prototype.loadAsync=oldLoad;}
console.log(`PASS: shared pixel policy, angular LOD, terrain tint, warmup ordering, six GLBs with ${standard} standard and ${physical} physical materials (mock image decoding).`);
