// Rendering policy; no physics or map changes. Match integer refresh divisors only.
export function refreshRate(samples){const a=samples.filter(x=>x>=3&&x<=25).sort((a,b)=>a-b);if(a.length<30)return null;const hz=1000/a[Math.floor(a.length*.25)];return [60,75,90,100,120,144,165,180,200,240,360].find(x=>Math.abs(hz-x)/x<.045)??null;}
export function selectTarget(hz,fps,low){if(!hz)return null;for(const n of [120,90,60]){const div=hz/n;if(Math.abs(div-Math.round(div))<.025&&fps>=n*.985&&low>=n*.88)return n;}return null;}
export function paceMode(hz,target){return target&&hz&&hz>target*1.1?String(target):'off';}
export function stats(a){if(!a.length)return {fps:0,low:0,p95:0,p99:0,samples:0,over20:0,over33:0};const b=a.slice().sort((x,y)=>x-y),k=Math.max(1,Math.ceil(b.length*.01));return {fps:1000*b.length/b.reduce((x,y)=>x+y,0),low:1000*k/b.slice(-k).reduce((x,y)=>x+y,0),p95:b[Math.floor((b.length-1)*.95)],p99:b[Math.floor((b.length-1)*.99)],samples:b.length,over20:b.filter(x=>x>20).length,over33:b.filter(x=>x>33.3334).length};}
export class DrivePolicy{
 constructor({adaptive=true}={}){this.adaptive=adaptive;this.scale=1;this.target=null;this.hz=null;this.history=[];this.resetWindow();}
 resetWindow(){this.times=[];this.ms=0;this.bad=0;this.ready=false;}
 sample(ms,{hz,auto=true}={}){if(!Number.isFinite(ms)||ms<=0||ms>500)return null;this.hz=hz;this.times.push(ms);this.ms+=ms;if(this.ms<5000)return null;const s=stats(this.times);this.times=[];this.ms=0;let change=false;const before=this.target,old=this.scale;
 if(auto){if(!this.ready){this.target=selectTarget(hz,s.fps,s.low);this.ready=true;}else if(!this.target||s.fps<this.target*.94){this.target=selectTarget(hz,s.fps,s.low);}}
 const bad=s.fps<59||s.low<50;this.bad=bad?this.bad+1:0;
 // Only reduce pixels if 60 Hz delivery is failing, never just to chase 90/120.
 if(this.adaptive&&this.bad>=2&&this.scale>.85){this.scale=Math.max(.85,Math.round((this.scale-.05)*100)/100);this.bad=0;}
 change=before!==this.target||old!==this.scale;const event={...s,hz,target:this.target,scale:this.scale,changed:change};this.history.push(event);if(this.history.length>180)this.history.shift();return event;
 }
}
