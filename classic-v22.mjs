// Experimental classic WebGL2 backend. Uses the same r187 core objects as the existing renderer.
export async function classicRenderer({antialias}) {
  const m=await import('./vendor/three.module.js');
  if(m.REVISION!=='187'||typeof m.WebGLRenderer!=='function'||typeof m.WebGLCubeRenderTarget!=='function') throw Error('Expected classic Three.js r187');
  const renderer=new m.WebGLRenderer({antialias,alpha:false,powerPreference:'high-performance'});
  if(!renderer.getContext()) { renderer.dispose();throw Error('WebGL2 context unavailable'); }
  return {renderer,makeTarget:()=>new m.WebGLCubeRenderTarget(64,{type:m.HalfFloatType,generateMipmaps:true,minFilter:m.LinearMipmapLinearFilter})};
}
// The same world-space billboard transform, atlas selection, and material parameters as the V21 TSL path.
export function patchProxyShader(shader,kind,l) {
  const grass=kind==='grass',W=l.w+2*l.pad,H=l.h+2*l.pad;
  const f=n=>Number(n).toFixed(9);
  const header='attribute vec3 proxyOrigin;\nattribute vec3 proxyShape;\nattribute vec3 proxyTint;\nvarying vec3 vProxyTint;\n';
  const uv=`
    vec3 pDelta = cameraPosition-proxyOrigin;
    float pYaw = atan(pDelta.x,pDelta.z);
    float pCy=cos(pYaw),pSy=sin(pYaw);
    float pAngle=mod(floor((pYaw-proxyShape.z)*${f(16/(2*Math.PI))}+0.5)+32.0,16.0);
    float pElev=${grass?'clamp(atan(pDelta.y,max(length(pDelta.xz),0.001)),0.0,0.7853981633974483)':'0.0'};
    float pElIndex=${grass?'floor(pElev*3.819718634205488+0.5)':'0.0'};
    float pCol=mod(pAngle,${f(l.cols)}),pRow=${grass?'pElIndex':`floor(pAngle/${f(l.cols)})`};
    vec2 pTile=vec2(pCol,${f(l.rows-1)}-pRow);
    vMapUv=(pTile*vec2(${f(W)},${f(H)})+vec2(${f(l.pad+.5)})+uv*vec2(${f(l.w-1)},${f(l.h-1)}))/vec2(${f(W*l.cols)},${f(H*l.rows)});
    vProxyTint=proxyTint;
  `;
  const position=`
    float pX=position.x*proxyShape.x,pY=position.y*proxyShape.y,pCe=cos(pElev),pSe=sin(pElev);
    vec3 transformed=proxyOrigin+vec3(pX*pCy-pY*pSy*pSe,pY*pCe,-pX*pSy-pY*pCy*pSe);
  `;
  for(const [src,token] of [[shader.vertexShader,'#include <uv_vertex>'],[shader.vertexShader,'#include <begin_vertex>'],[shader.fragmentShader,'#include <map_fragment>']])if(!src.includes(token))throw Error('Missing classic proxy shader chunk '+token);
  shader.vertexShader=header+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n'+uv).replace('#include <begin_vertex>',position);
  shader.fragmentShader='varying vec3 vProxyTint;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb *= vProxyTint;');
}
// Non-blocking timer query, one main-scene sample per 30 frames, no gl.finish().
export function makeClassicTimer(gl,enabled) {
  let ext=null,active=null,frames=0,disjointCount=0;const pending=[],samples=[];
  try{if(enabled)ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}
  function discard(){for(const q of pending)gl.deleteQuery(q.query);pending.length=0;}
  function begin(frame){if(!ext)return;try{
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){disjointCount++;discard();return;}
    while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){const q=pending.shift(),ns=gl.getQueryParameter(q.query,gl.QUERY_RESULT);gl.deleteQuery(q.query);if(Number.isFinite(ns)&&ns>=0){samples.push({frame:q.frame,mainRenderMs:ns/1e6});if(samples.length>600)samples.shift();}}
    if(++frames%30||pending.length>=4||active)return;
    const query=gl.createQuery();if(!query)return;gl.beginQuery(ext.TIME_ELAPSED_EXT,query);active={query,frame};
  }catch{ext=null;}}
  function end(){if(!ext||!active)return;try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);}catch{gl.deleteQuery(active.query);ext=null;}finally{active=null;}}
  return {begin,end,snapshot:()=>({supported:!!ext,samples:samples.slice(),disjointCount,pending:pending.length,note:'Main scene GPU query; excludes independent reflection pass and browser presentation.'})};
}
