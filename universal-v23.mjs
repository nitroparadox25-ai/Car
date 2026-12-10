// Common visual policy. Hardware class is telemetry only; no hidden visual downgrade.
export const UNIVERSAL=Object.freeze({name:'Universal High',pixels:1400000,min:.6,max:1.25,shadow:1024,shadows:true,reflections:false,aa:false,aniso:8,far:3400,near:48,mid:120,grassNear:28,grassMid:110});
export const REFERENCE_HEIGHT=540;
export function universalRatio(w,h,dpr){return Math.min(Math.max(1,dpr||1),UNIVERSAL.max,Math.sqrt(UNIVERSAL.pixels/Math.max(1,w*h)));}
// Screen-space decision uses a common angular reference, not device-specific resolution.
export function universalProxy(kind,active,tier,distance,height,fov,enabled=true){
 if(!enabled||tier<1||distance<=0)return false;
 const px=height*REFERENCE_HEIGHT/(2*Math.tan(fov*Math.PI/360)*distance);
 return px<=(kind==='tree'?(active?112:90):(active?30:24));
}
export function terrainTint(p){
 if(!p.color||!p.normal)return;
 for(let j=0;j<p.pos.length;j+=3){
  const x=p.pos[j],y=p.pos[j+1],z=p.pos[j+2];
  const slope=Math.max(0,1-p.normal[j+1]),rock=Math.min(.83,Math.max(0,(slope-.10)*2.7))*Math.min(1,Math.max(0,(y-25)/85));
  const variation=.94+.06*Math.sin(x*.047+Math.sin(z*.021)*2)+.04*Math.sin(z*.081+x*.025);
  const tint=[.46,.40,.32];
  for(let c=0;c<3;c++)p.color[j+c]=Math.max(0,Math.min(1,((1-rock)*p.color[j+c]+rock*tint[c])*variation));
 }
}
// Warm the active resources only. Avoid loading six decoded cars into mobile memory.
export async function warmActive(renderer,scene,camera,render){
 const textures=new Set();scene.traverse(o=>{if(!o.material)return;for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});
 if(typeof renderer.initTexture==='function')for(const t of textures)renderer.initTexture(t);
 if(typeof renderer.compileAsync==='function')await renderer.compileAsync(scene,camera);
 // Actual render queues texture uploads, env conversion and active shadow programs.
 render();
 await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
 return textures.size;
}
