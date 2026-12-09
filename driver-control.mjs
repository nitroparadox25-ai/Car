// Pure input policy, independent of renderer and physics implementation. Signed speed in m/s.
import {correctedTraction} from './surface-dynamics.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function newDriver(){return {throttle:0,steer:0,hold:true,direction:0,changeTime:0};}
export function advanceDriver(s,input,local,dt,config){
 const v=Math.abs(local.z), speed=Math.hypot(local.x,local.z), req=Number(!!input.forward)-Number(!!input.reverse), stop=!!input.brake||!!input.forward&&!!input.reverse;
 let brake=0,goal=0,handbrake=Number(!!input.handbrake);
 if(handbrake){s.changeTime=0;s.hold=false;}
 else if(stop){brake=1;s.changeTime=0;if(speed<.25)s.hold=true;}
 else if(req===0){s.changeTime=0;if(speed<.38)s.hold=true;brake=s.hold?1:clamp(.018+speed*.0006,0,.06);}
 else if(req*local.z<-.28||speed>.65&&s.direction!==0&&s.direction!==req){brake=1;s.changeTime=0;s.hold=false;}
 else if(s.direction!==req){brake=1;s.changeTime+=dt;if(s.changeTime>=.15&&speed<.65){s.direction=req;s.changeTime=0;s.hold=false;brake=0;goal=req;}}
 else {s.hold=false;s.changeTime=0;goal=req;}
 // No residual signed motor torque after release, brake, or reversal.
 if(!goal||Math.sign(s.throttle)!==Math.sign(goal))s.throttle=0;
 if(goal)s.throttle+=(goal-s.throttle)*(1-Math.exp(-dt*3.6));
 let raw=input.analog===undefined?Number(!!input.right)-Number(!!input.left):clamp(-input.analog,-1,1);
 const maxAngle=config.maxSteer, limit=Math.min(maxAngle,Math.atan(config.wheelbase*9.81*config.cornerG*(config.surfaceGrip??1)/Math.max(speed*speed,1))*1.05), target=raw*Math.min(maxAngle,limit*(handbrake?1.4:1))/maxAngle;
 // Limit slew relative to available steering angle, not full lock.
 const available=Math.max(.035,Math.min(1,limit/maxAngle));
 const rate=available*(raw?(Math.sign(target)!==Math.sign(s.steer)?5.8:4.0):6.5);
 s.steer+=clamp(target-s.steer,-rate*dt,rate*dt);s.steer=clamp(s.steer,-limit/maxAngle,limit/maxAngle);if(Math.abs(s.steer)<1e-5)s.steer=0;
 return {throttle:s.throttle,brake,handbrake,steer:s.steer,hold:s.hold,requested:req};
}
// Original simcade targets. Softer ride and lower anti-roll rates allow real chassis motion.
export const tuning={
 'super-saloon':{hz:[1.70,1.62],damp:[.69,.70],roll:[3800,3200],cornerG:.92,mu:1.20},
 'widebody-drift-coupe':{hz:[1.82,1.72],damp:[.68,.70],roll:[3900,2900],cornerG:.89,mu:1.18},
 'supercharged-street-machine':{hz:[1.57,1.50],damp:[.68,.70],roll:[3000,2400],cornerG:.83,mu:1.13},
 'wedge-supercar':{hz:[2.12,2.04],damp:[.73,.75],roll:[6600,5400],cornerG:1.02,mu:1.26},
 'soft-top-4x4':{hz:[1.32,1.28],damp:[.68,.70],roll:[1500,1200],cornerG:.70,mu:1.12},
 'crew-cab-pickup':{hz:[1.38,1.32],damp:[.69,.71],roll:[2100,1500],cornerG:.73,mu:1.14}
};
export function suspensionSetup(travel,hz){let min=.025,max=min+travel,sag=Math.min(travel*.73,9.81/(2*Math.PI*hz)**2),neutral=max-sag;return {min,max,sag,neutral};}
// A broad grip plateau avoids the V6 near-zero traction deficit. Jolt still limits forces by load.
export function tyreCurves(mu){return {long:[[0,mu*.72],[.025,mu*.96],[.075,mu],[.16,mu*.98],[.35,mu*.88],[1,mu*.72]],lat:[[0,mu*.68],[1.5,mu*.91],[4,mu],[8,mu*.98],[18,mu*.90],[45,mu*.80],[90,mu*.73]]};}
export function tractionCommands(cmd,local,slips){return correctedTraction(cmd,local,slips);}
