import assert from 'node:assert/strict';
import * as T from './vendor/three.webgpu.js';
import {proxyMaterial,PROXY_LAYOUT} from './impostors-v21.mjs';
import {makeClassicTimer,patchProxyShader} from './classic-v22.mjs';
const basic=()=>({vertexShader:'void main(){\n#include <uv_vertex>\n#include <begin_vertex>\n}',fragmentShader:'void main(){\n#include <map_fragment>\n}'});
for(const kind of ['tree','grass']){
 const mat=proxyMaterial(kind,new T.Texture(),true);assert(mat.isMeshStandardMaterial&&!mat.isNodeMaterial);const shader=basic();mat.onBeforeCompile(shader);
 assert(shader.vertexShader.includes('vec3 transformed=proxyOrigin'));assert(shader.vertexShader.includes('vMapUv='));assert(shader.fragmentShader.includes('diffuseColor.rgb *= vProxyTint'));
 assert.equal(mat.customProgramCacheKey(),'verdant-v22-proxy-'+kind);assert.throws(()=>patchProxyShader({vertexShader:'',fragmentShader:''},kind,PROXY_LAYOUT[kind]));
 mat.dispose();
}
let active=false,n=0,reads=0,removed=0,disjoint=false;
const gl={QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,getExtension:()=>({GPU_DISJOINT_EXT:3,TIME_ELAPSED_EXT:4}),getParameter:()=>disjoint,createQuery:()=>({id:++n}),beginQuery(){assert(!active);active=true;},endQuery(){assert(active);active=false;},getQueryParameter(q,p){if(p===1)return true;reads++;return 12345678;},deleteQuery(){removed++;}};
const timer=makeClassicTimer(gl,true);for(let i=0;i<121;i++){timer.begin(i);timer.end();}assert.equal(n,4);assert.equal(reads,4);assert.equal(removed,4);assert.equal(timer.snapshot().samples.length,4);assert.equal(timer.snapshot().samples[0].mainRenderMs,12.345678);disjoint=true;timer.begin(122);assert.equal(timer.snapshot().disjointCount,1);assert(!makeClassicTimer(gl,false).snapshot().supported);
console.log('PASS: both classic shader patch structures, material cache keys, invalid shader guard, sampled timer lifecycle and disjoint rejection (mock GL).');
