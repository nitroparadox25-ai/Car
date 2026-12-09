export const CAMERA_MODES=Object.freeze(['Near chase','Far chase','Driver','Free look']);
export const nextMode=i=>(i+1)%CAMERA_MODES.length;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function orbitOffset(yaw,pitch,distance){const c=Math.cos(pitch);return [-Math.sin(yaw)*c*distance,Math.sin(pitch)*distance,-Math.cos(yaw)*c*distance]}
export function installFreeLook(win,doc,canvas,onChange){
 let enabled=false,yaw=0,pitch=.16,touch=null,last=null;
 const adjust=(dx,dy)=>{yaw=Math.atan2(Math.sin(yaw-dx*.003),Math.cos(yaw-dx*.003));pitch=clamp(pitch+dy*.0027,-.12,1.10)};
 const request=()=>{if(!enabled||doc.pointerLockElement===canvas||!canvas.requestPointerLock)return;try{const p=canvas.requestPointerLock();p?.catch?.(()=>onChange('Move mouse over game · click to capture'));}catch{onChange('Move mouse over game · click to capture')}};
 doc.addEventListener('pointerlockchange',()=>{last=null;if(enabled)onChange(doc.pointerLockElement===canvas?'Mouse orbit · Esc releases':'Move mouse over game · click to capture')});
 doc.addEventListener('pointerlockerror',()=>{if(enabled)onChange('Move mouse over game · click to capture')});
 doc.addEventListener('mousemove',e=>{if(!enabled)return;if(doc.pointerLockElement===canvas){adjust(e.movementX,e.movementY);return;}if(e.target!==canvas){last=null;return;}if(last)adjust(e.clientX-last[0],e.clientY-last[1]);last=[e.clientX,e.clientY]});
 canvas.addEventListener('click',()=>{if(enabled)request()});
 canvas.addEventListener('pointerdown',e=>{if(!enabled||e.pointerType!=='touch')return;touch=[e.pointerId,e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(touch?.[0]!==e.pointerId)return;adjust(e.clientX-touch[1],e.clientY-touch[2]);touch=[e.pointerId,e.clientX,e.clientY]});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(touch?.[0]===e.pointerId)touch=null});
 win.addEventListener('blur',()=>{last=null;touch=null});
 return {enter(){enabled=true;yaw=0;pitch=.16;last=null;onChange('Move mouse to orbit · Esc releases');if(!win.matchMedia('(pointer: coarse)').matches)request();},exit(){enabled=false;touch=null;last=null;if(doc.pointerLockElement===canvas)doc.exitPointerLock();onChange('')},get yaw(){return yaw},get pitch(){return pitch}};
}
