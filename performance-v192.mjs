// V20 rendering policy. Existing module name preserved for compatibility.
export const PROFILES=Object.freeze({
 lite:Object.freeze({name:'Lite',pixels:650000,min:.42,max:1.15,shadow:512,shadows:false,reflections:false,aa:false,aniso:4,far:2400,near:62,mid:175,grassNear:40,grassMid:105}),
 balanced:Object.freeze({name:'Balanced',pixels:1250000,min:.48,max:1.3,shadow:1024,shadows:true,reflections:false,aa:false,aniso:4,far:3400,near:95,mid:260,grassNear:55,grassMid:145}),
 ultra:Object.freeze({name:'Ultra',pixels:5000000,min:.55,max:1.35,shadow:3072,shadows:true,reflections:true,aa:true,aniso:8,far:4200,near:220,mid:500,grassNear:100,grassMid:250})
});
export function selectProfile({ua='',gpu='',coarse=false,cores=0,memory=0,override=''}={}){
 if(Object.hasOwn(PROFILES,override))return override;
 if(/SwiftShader|llvmpipe|software|Intel\(R\) UHD|Intel HD Graphics|Intel\(R\) HD Graphics/i.test(gpu)||(memory>0&&memory<=3))return 'lite';
 if(!coarse&&/\b(?:RTX|GTX|Radeon RX|Arc A[357]|Arc B[357])\b/i.test(gpu))return 'ultra';
 if(/Macintosh/i.test(ua)&&/Intel/i.test(gpu))return 'lite';
 if(cores>0&&cores<=4)return 'lite';
 if(coarse||/Android|iPhone|iPad|iPod/i.test(ua))return 'lite';
 return 'balanced';
}
export function probeDevice(params){
 let gpu='';try{const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl2',{antialias:false,depth:false,stencil:false});if(gl){const ext=gl.getExtension('WEBGL_debug_renderer_info');gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');gl.getExtension('WEBGL_lose_context')?.loseContext();}}catch{}
 return selectProfile({ua:navigator.userAgent,gpu,coarse:matchMedia('(pointer:coarse)').matches,cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,override:params.get('profile')||''});
}
export function pixelRatio(p,w,h,dpr,scale=1){const base=Math.min(dpr||1,p.max,Math.sqrt(p.pixels/Math.max(1,w*h)));return Math.max(.20,Math.min(base,Math.max(Math.min(base,p.min),base*scale)));}
// Reduce distant geometry before pixels; restore only while parked.
export class ResolutionGovernor{
 constructor(){this.scale=1;this.detail=0;this.reset();}
 reset(){this.ms=0;this.n=0;this.bad=0;this.good=0;this.cooldown=0;}
 sample(dt,{active=true,parked=false}={}){
  if(!active||!Number.isFinite(dt)||dt<=0||dt>500){this.reset();return false;}
  this.cooldown=Math.max(0,this.cooldown-dt);this.ms+=dt;this.n++;
  if(this.ms<2000)return false;
  const avg=this.ms/this.n;this.ms=0;this.n=0;this.bad=avg>19?this.bad+1:0;this.good=avg<15.5&&parked?this.good+1:0;
  if(this.cooldown)return false;const old=this.scale,detail=this.detail;
  if(this.bad>=2){if(this.detail<2)this.detail++;else this.scale=Math.max(.55,Math.round(this.scale*.90*100)/100);this.bad=this.good=0;this.cooldown=4000;}
  else if(this.good>=4){if(this.scale<1)this.scale=Math.min(1,Math.round((this.scale+.05)*100)/100);else this.detail=Math.max(0,this.detail-1);this.bad=this.good=0;this.cooldown=8000;}
  return old!==this.scale||detail!==this.detail;
 }
}
export function lodTier(distance,previous,near,mid,detail=0){
 const f=[1,.82,.67][Math.max(0,Math.min(2,detail))];near*=f;mid*=f;
 if(previous===0&&distance<=near*1.18)return 0;
 if(previous===1&&distance>=near*.82&&distance<=mid*1.18)return 1;
 if(previous===2&&distance>=mid*.82)return 2;
 return distance<near?0:distance<mid?1:2;
}
export function viewportSize(canvas){return [Math.max(1,Math.round(canvas?.clientWidth||innerWidth)),Math.max(1,Math.round(canvas?.clientHeight||innerHeight))];}
export function installMobileUI({onResize,onReport}){
 const touch=matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>1;
 if(!touch)return;
 document.documentElement.classList.add('v20-touch');
 const button=document.createElement('button');button.id='v20Full';button.type='button';button.textContent='⛶';button.title='Fullscreen';button.setAttribute('aria-label','Toggle fullscreen');document.getElementById('hud').append(button);
 const report=document.createElement('button');report.id='v20Report';report.type='button';report.textContent='FPS report';report.onclick=onReport;document.getElementById('controls').append(report);
 const enter=async()=>{try{const el=document.documentElement,request=el.requestFullscreen||el.webkitRequestFullscreen;if(!request||document.fullscreenElement||document.webkitFullscreenElement)return;await request.call(el);try{await screen.orientation?.lock?.('landscape');}catch{}}catch{}finally{onResize();}};
 button.onclick=async()=>{try{if(document.fullscreenElement||document.webkitFullscreenElement){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);}else await enter();}catch{}finally{onResize();}};
 for(const id of ['playGame','driveRoom'])document.getElementById(id)?.addEventListener('click',()=>{void enter();});
 window.visualViewport?.addEventListener('resize',onResize);document.addEventListener('fullscreenchange',onResize);document.addEventListener('webkitfullscreenchange',onResize);
}
