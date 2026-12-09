export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const cfg=(mass,torque,redline,gears,final,drive,travel,grip,drag,engine)=>({mass,torque,redline,gears,final,drive,travel,grip,drag,engine});
export const profiles={
 'super-saloon':cfg(1680,470,6900,[3.8,2.28,1.55,1.12,.86,.69],3.35,'AWD',.24,1.02,.70,6),
 'widebody-drift-coupe':cfg(1370,440,7500,[3.35,2.05,1.48,1.14,.90,.72],3.75,'RWD',.20,.91,.67,6),
 'supercharged-street-machine':cfg(1820,720,6300,[3.10,1.98,1.35,1,.76,.62],3.52,'RWD',.26,.94,.91,8),
 'wedge-supercar':cfg(1450,620,8500,[3.30,2.25,1.67,1.25,.98,.79,.65],3.50,'RWD',.17,1.12,.62,10),
 'soft-top-4x4':cfg(2100,460,5100,[4.30,2.45,1.58,1.16,.87,.69],4.1,'4WD',.37,.98,1.10,4),
 'crew-cab-pickup':cfg(2420,580,4800,[4.45,2.55,1.65,1.19,.85,.67],3.91,'4WD',.34,.96,1.16,6)
};
// Original simcade tuning; no proprietary game data.
export function newPower(){return {gear:1,rpm:900,shift:0,low:false,manual:false,throttle:0,brake:0,steer:0,force:0};}
const smooth=(a,b,dt,hz)=>a+(b-a)*(1-Math.exp(-dt*hz));
export function stepPower(p,speed,inputs,dt,c,radius,wheelbase=2.65,grip=1){
 const forward=!!inputs.forward,reverse=!!inputs.reverse,stop=!!inputs.brake;
 const targetBrake=stop||forward&&reverse||reverse&&speed>0.55||forward&&speed<-.55?1:0;
 if(Math.abs(speed)<.55&&!stop&&forward!==reverse){const g=reverse?-1:1;if(Math.sign(p.gear)!==g){p.gear=g;p.shift=.08;}}
 const targetThrottle=!targetBrake&&(p.gear<0?reverse:forward)?1:0;
 p.throttle=smooth(p.throttle,targetThrottle,dt,targetThrottle?5:11);p.brake=smooth(p.brake,targetBrake,dt,18);
 const ratio=()=> (p.gear<0?3.2:c.gears[Math.max(0,p.gear-1)])*c.final*(p.low?2.45:1);
 let linked=Math.abs(speed)/radius*ratio()*60/(2*Math.PI);p.shift=Math.max(0,p.shift-dt);
 if(!p.manual&&p.gear>0&&p.shift===0){const upper=c.redline*(.60+.32*p.throttle),lower=c.redline*(.23+.10*p.throttle);if(linked>upper&&p.gear<c.gears.length){p.gear++;p.shift=.24;}else if(linked<lower&&p.gear>1&&linked*c.gears[p.gear-2]/c.gears[p.gear-1]<c.redline*.82){p.gear--;p.shift=.20;}}
 linked=Math.abs(speed)/radius*ratio()*60/(2*Math.PI);const target=clamp(Math.max(850+p.throttle*1250,linked),850,c.redline+80);p.rpm=smooth(p.rpm,target,dt,p.shift?12:8);
 const torque=c.torque*(.48+.52*Math.sin(clamp(p.rpm/c.redline,0,1)*Math.PI*.85)),limiter=clamp((c.redline+120-linked)/600,0,1),shiftTorque=p.shift>0?.12+.88*clamp(1-p.shift/.24,0,1)**2:1;
 const drive=p.throttle*torque*ratio()*.86/radius*limiter*shiftTorque*(1-p.brake)*(p.gear<0?-1:1);p.force=smooth(p.force,drive,dt,18);
 const signed=(inputs.left?1:0)-(inputs.right?1:0),v=Math.abs(speed),limit=steeringLimit(v,wheelbase,grip,c.travel>.3);const targetSteer=signed*limit;const response=signed?(v<12?9:6.5):11;p.steer=smooth(p.steer,targetSteer,dt,response);p.steer=clamp(p.steer,-limit,limit);
 return {force:p.force,brake:p.brake,steer:p.steer,rpm:p.rpm};
}
export function contactForce({load,mu,drive,brake,forward,side,drag,mass,dt,engineBrake=0}){
 const limit=Math.max(0,load*mu);let fx=drive-drag*load*Math.tanh(forward*2.5)-engineBrake*Math.tanh(forward*2.5);
 if(brake>0)fx-=Math.sign(forward)*Math.min(brake,Math.abs(forward)*mass/(4*dt));
 // Progressive slip-angle response; low-speed denominator prevents singularity.
 const angle=Math.atan2(side,Math.max(2.5,Math.abs(forward))),fy=-Math.sign(side)*Math.min(limit*Math.tanh(7.0*Math.abs(angle)),Math.abs(side)*mass/(4*dt));let y=fy;const m=Math.hypot(fx,y);if(m>limit&&m>0){fx*=limit/m;y*=limit/m;}
 return {longitudinal:fx,lateral:y};
}
export function springLoad(mass,rest,length,compression,rate,dampingRatio=.82,share=.25){const k=mass*9.81*share/compression,c=2*Math.sqrt(k*mass*share)*dampingRatio;return clamp(k*(rest-length)-c*rate,0,mass*9.81*.85);}
export function steeringAngles(steer,wheelbase,track){if(Math.abs(steer)<1e-5)return [0,0];const r=wheelbase/Math.tan(Math.abs(steer)),inner=Math.atan2(wheelbase,Math.max(.1,r-track/2)),outer=Math.atan2(wheelbase,r+track/2);return steer>0?[inner,outer]:[-outer,-inner];}

// Lateral acceleration envelope, no arbitrary high-speed steering floor.
export function steeringLimit(speed,wheelbase,grip=1,offroad=false){const max=offroad?.58:.54;const a=9.81*clamp(grip,.25,1.18)*(offroad?.72:.77);return Math.min(max,Math.atan(wheelbase*a/Math.max(1,speed*speed)));}
// Cylinder support distance measured along the suspension axis against a contact plane.
export function wheelSupport(radius,halfWidth,axisDotNormal,axleDotNormal){const a=clamp(axleDotNormal,-1,1);return (radius*Math.sqrt(Math.max(0,1-a*a))+halfWidth*Math.abs(a))/Math.max(.28,axisDotNormal);}
export function suspensionLimits(travel){const rest=.08+travel*.88,compression=travel*.34;return {rest,compression,min:Math.max(.025,rest-travel*.82),max:rest+travel*.28};}
export const CHASE_VIEWS=[{distance:1.04,height:.37,fov:48,speedFov:8},{distance:1.60,height:.61,fov:52,speedFov:8}];
