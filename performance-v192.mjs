// V19.2: device hints set conservative startup budgets; measured frame cadence
// drives resolution only. No changes to simulation, networking, or collision data.
export const PROFILES=Object.freeze({
  lite:Object.freeze({name:'Lite',pixels:300000,min:.32,max:.85,shadow:512,shadows:false,reflections:false,aa:false,aniso:2,treeSteps:5,branches:3,sprays:2,grassBlades:3,grassStride:4,far:1600}),
  balanced:Object.freeze({name:'Balanced',pixels:850000,min:.40,max:1.1,shadow:1024,shadows:true,reflections:false,aa:false,aniso:4,treeSteps:7,branches:4,sprays:3,grassBlades:6,grassStride:2,far:2600}),
  ultra:Object.freeze({name:'Ultra',pixels:5000000,min:.55,max:1.35,shadow:3072,shadows:true,reflections:true,aa:true,aniso:8,treeSteps:10,branches:5,sprays:5,grassBlades:9,grassStride:1,far:4200})
});
export function selectProfile({ua='',gpu='',coarse=false,cores=0,memory=0,override=''}={}){
  if(Object.hasOwn(PROFILES,override))return override;
  if(coarse||/Android|iPhone|iPad|iPod/i.test(ua)||/SwiftShader|llvmpipe|software|Intel\(R\) UHD|Intel HD Graphics|Intel\(R\) HD Graphics/i.test(gpu)||(memory>0&&memory<=3))return 'lite';
  if(/\b(?:RTX|GTX|Radeon RX|Arc A[357]|Arc B[357])\b/i.test(gpu))return 'ultra';
  if(/Macintosh/i.test(ua)&&/Intel/i.test(gpu))return 'lite';
  if(cores>0&&cores<=4)return 'lite';
  return 'balanced';
}
export function probeDevice(params){
  let gpu='';
  // A tiny temporary context is released immediately. The string is only a hint.
  try{const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl2',{antialias:false,depth:false,stencil:false});if(gl){const ext=gl.getExtension('WEBGL_debug_renderer_info');gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');gl.getExtension('WEBGL_lose_context')?.loseContext();}}catch{}
  return selectProfile({ua:navigator.userAgent,gpu,coarse:matchMedia('(pointer:coarse)').matches,cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,override:params.get('profile')||''});
}
export function pixelRatio(profile,width,height,dpr,scale=1){
  const base=Math.min(dpr||1,profile.max,Math.sqrt(profile.pixels/Math.max(1,width*height)));
  return Math.max(.20,Math.min(base,Math.max(profile.min,base*scale)));
}
export class ResolutionGovernor{
  constructor(){this.scale=1;this.reset();}
  reset(){this.ms=0;this.n=0;this.bad=0;this.good=0;this.cooldown=0;}
  sample(dt,{active=true,parked=false}={}){
    if(!active||!Number.isFinite(dt)||dt<=0||dt>500){this.reset();return false;}
    this.cooldown=Math.max(0,this.cooldown-dt);this.ms+=dt;this.n++;
    if(this.ms<1800)return false;
    const avg=this.ms/this.n;this.ms=0;this.n=0;
    this.bad=avg>18.5?this.bad+1:0;this.good=avg<14.0&&parked?this.good+1:0;
    if(this.cooldown)return false;
    const old=this.scale;
    if(this.bad>=2){this.scale=Math.max(.35,Math.round(this.scale*.82*100)/100);this.bad=0;this.good=0;this.cooldown=3600;}
    else if(this.good>=4){this.scale=Math.min(1,Math.round((this.scale+.05)*100)/100);this.bad=0;this.good=0;this.cooldown=7200;}
    return old!==this.scale;
  }
}
