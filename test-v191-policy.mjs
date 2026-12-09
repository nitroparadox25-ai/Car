import assert from 'node:assert/strict';
import {MotionBuffer,angleDelta} from './net-motion-v191.mjs';
import {modeInput,sportAssist,sportCommands,driftCommands,MODES} from './driving-modes.mjs';
assert.deepEqual(MODES,['sport']);assert.equal(modeInput({handbrake:true,mode:'drift'}).brake,true);assert.equal(modeInput({handbrake:true}).handbrake,false);
for(const x of [-8,-.3,0,.3,8])for(const grip of [.4,.8,1.2]){const f=sportAssist({x,z:40},{contact:1},1600,grip,1/120,1);assert(f*x<=0);assert(Math.abs(f)<=1600*9.81*grip*.65+1e-9);assert.equal(sportAssist({x,z:40},{contact:.5},1600,grip,1/120,1),0);}
const c=sportCommands({throttle:1,brake:0,steer:.4}, {x:4,z:35},{all:[{long:.3}],driven:[{long:.3}]},{contact:1});assert(c.throttle<.5&&c.throttle>=0);assert.equal(c.handbrake,0);
const b=new MotionBuffer();let last=null;for(let t=0;t<=3000;t+=10){if(t%50===0)b.push({t,x:0,y:0,z:t*.03,yaw:0,speed:30},t+40);const p=b.sample(t);if(p&&t>400&&last)assert(Math.abs(p.z-last.z)<1);last=p;}
assert(!b.push({t:100,x:0,y:0,z:0,yaw:0,speed:0},3100));assert.equal(b.sample(4600),null);
const q=new MotionBuffer();q.push({t:1000,x:0,y:0,z:0,yaw:3.13,speed:20},1050);q.push({t:1050,x:0,y:0,z:1,yaw:-3.13,speed:20},1100);const mid=q.sample(1185);assert(Math.abs(mid.yaw)>3);assert(Math.abs(angleDelta(3.13,-3.13))<.03);
const r=new MotionBuffer();for(let t=0;t<=1000;t+=50)if(t<400||t>650)r.push({t,x:0,y:0,z:t*.02,yaw:0,speed:20},t+80);const pred=r.sample(1400);assert(pred.z<=24.4+1e-9);
// Deliver timestamped 20 Hz snapshots with variable delay and deliberately dropped samples.
const jb=new MotionBuffer(),arrivals=[];for(let t=0;t<=5000;t+=50){if(t%350===0)continue;arrivals.push({p:{t,x:0,y:0,z:t*.04,yaw:0,speed:40},arrival:t+45+(t%250===0?100:0)});}arrivals.sort((a,b)=>a.arrival-b.arrival);let ix=0,prev=null,maxStep=0;for(let t=0;t<=5200;t+=10){while(ix<arrivals.length&&arrivals[ix].arrival<=t){const a=arrivals[ix++];jb.push(a.p,a.arrival);}const p=jb.sample(t);if(p&&prev&&t>500)maxStep=Math.max(maxStep,Math.abs(p.z-prev.z));prev=p;}assert(maxStep<3.5,'jitter produced excessive correction: '+maxStep);
console.log('Synthetic variable-delay/loss maximum 10 ms position step: '+maxStep.toFixed(3)+' m');
console.log('PASS: Sport-only input, bounded grounded assist, traction policy, interpolation, yaw wrapping, stale rejection and extrapolation bounds.');

assert.equal(driftCommands({handbrake:1,brake:0,steer:0,throttle:0},{x:0,z:0},{all:[],driven:[]}).handbrake,0);
console.log('PASS: legacy drift import remains compatible but cannot activate handbrake.');
