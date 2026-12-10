import * as T from './vendor/three.webgpu.js';
import {clusterGeometry,drawCluster} from './cluster-v181.mjs';
// The models face +Z, driver looks toward +Z, so positive local Z rotation is clockwise in the cockpit.
export function steeringRotation(rest,steer){return rest.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),T.MathUtils.clamp(steer,-1,1)*6));}
const c=(v,a,b)=>Math.max(a,Math.min(b,v));
export function instrumentValues(s){return {speed:Math.round(Math.hypot(s.vx||0,s.vz||0)*3.6),rpm:Math.max(0,Math.round(s.rpm||0)),gear:s.gear<0?'R':s.gear===0?'N':String(s.gear),brake:Math.max(s.command?.brake||0,s.command?.handbrake||0),slip:Math.max(0,...(s.wheelSlip||[]).map(w=>Math.abs(w.long||0))),throttle:Math.abs(s.command?.throttle||0)}}
export function wetFriction(base,kind,wet){return base*(1-c(wet,0,1)*[.18,.25,.20,.30][kind]);}
export function frameMetrics(times){const a=times.filter(v=>Number.isFinite(v)&&v>0).sort((a,b)=>a-b);if(!a.length)return {fps:0,low:0,p95:0,stalls:0};let slow=a.slice(-Math.max(1,Math.ceil(a.length*.01)));return {fps:1000/(a.reduce((x,y)=>x+y,0)/a.length),low:1000/(slow.reduce((x,y)=>x+y,0)/slow.length),p95:a[Math.floor((a.length-1)*.95)],stalls:a.filter(v=>v>33.33).length};}
// Draw a live cluster on the actual existing screen mesh; original screen material remains intact outside driver view.
export function attachEquipment(car,spec,scene){
 const root=car.root;root.updateMatrixWorld(true);const paint=[],rear=[],front=[],wipers=[],screens=[],mirrors=[];
 root.traverse(o=>{if(!o.isMesh)return;let n=o.material?.name||'';if(n.startsWith('Paint_'))paint.push(o.material);if(['LED_Red','Lens_Red'].includes(n))rear.push(o.material);if(['LED','Projector','Lamp_Glass'].includes(n))front.push(o.material);if(n==='Screens')screens.push(o);if(n==='Wiper')wipers.push(o);if(n==='Mirror')mirrors.push(o);});
 const canvas=document.createElement('canvas');canvas.width=720;canvas.height=250;const ctx=canvas.getContext('2d');const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
 const displayMat=new T.MeshBasicMaterial({map:tex,side:T.FrontSide,toneMapped:true});
 // Install dedicated screen overlays on existing planar polygons, mapped from physical x/y coordinates.
 const overlays=[],clusterLayout=[];for(const screen of screens){const info=clusterGeometry(screen,root,spec.steeringCenter);if(!info)continue;const m=new T.Mesh(info.geometry,displayMat);m.castShadow=false;m.receiveShadow=false;m.visible=false;screen.add(m);overlays.push(m);const {geometry,...layout}=info;clusterLayout.push(layout);}
 // Original mirror and wiper meshes remain static; no render targets or animated rigs.
 const beamGroup=new T.Group();const beams=[];for(let side of [-1,1]){let l=new T.SpotLight(0xfff2dc,0,65,Math.PI/7,.55,2);l.position.set(side*car.width*.32,Math.max(.4,car.height*.43),spec.max[2]-.25);l.target.position.set(side*.25,.05,spec.max[2]+35);l.visible=false;beamGroup.add(l,l.target);beams.push(l);}root.add(beamGroup);
 const rearUnique=[...new Set(rear)],frontUnique=[...new Set(front)],paintUnique=[...new Set(paint)];let lastDraw=-Infinity,lastGear='',lastWet=-1,lastBrake=-1,lastLights=null,lastHigh=null,lastDriver=null,lastCluster='';
 function update(state,dt,{headlights=false,high=false,wet=0,driver=false,now=0}={}){let v=instrumentValues(state);const braking=v.brake>.08;if(lastBrake!==braking||lastLights!==headlights){lastBrake=braking;for(let m of rearUnique){m.emissive.setHex(0xe51d0d);m.emissiveIntensity=v.brake>.08?2.4:headlights?.48:.11;}}if(lastLights!==headlights||lastHigh!==high){lastLights=headlights;lastHigh=high;for(let m of frontUnique){m.emissive.setHex(0xfff1d5);m.emissiveIntensity=headlights?(high?2.7:1.6):.06;}for(let l of beams){l.visible=headlights;l.intensity=headlights?(high?210:95):0;l.distance=high?110:65;l.angle=high?Math.PI/9:Math.PI/7;}}
 if(Math.abs(wet-lastWet)>.015){lastWet=wet;for(let m of paintUnique){m.clearcoat=1;m.clearcoatRoughness=.085-.035*wet;}}
 if(lastDriver!==driver){lastDriver=driver;for(let o of overlays)o.visible=driver;}
 if(driver&&(now-lastDraw>100||lastGear!==v.gear)){lastDraw=now;lastGear=v.gear;const key=`${v.speed}/${v.rpm}/${v.gear}`;if(key!==lastCluster){lastCluster=key;drawCluster(ctx,v,spec.id);tex.needsUpdate=true;}}
 }
 return {update,clusterLayout,paint:paintUnique,mirrors,wipers,screenCount:overlays.length,dispose(){for(const o of overlays){o.removeFromParent();o.geometry.dispose()}displayMat.dispose();tex.dispose();for(const l of beams)l.dispose?.();beamGroup.removeFromParent();}};
}
