// Real pinned Jolt tests. All measurements come from the vehicle constraint and rigid body.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createWorld} from './jolt-world.mjs';
const specs=JSON.parse(fs.readFileSync('car-specs.json'));const dt=1/120,deg=180/Math.PI,mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const side=s=>(s.compression[1]+s.compression[3]-s.compression[0]-s.compression[2])*500;
const axle=s=>(s.compression[2]+s.compression[3]-s.compression[0]-s.compression[1])*500;
let report={status:'RUNNING',tests:[]};
try{const world=await createWorld(),floor=world.box([0,-.5,0],[500,.5,1000],0,1.2,1);
for(const spec of specs){let res={car:spec.id};const bounds={'super-saloon':.9,'widebody-drift-coupe':.7,'supercharged-street-machine':1.25,'wedge-supercar':.35,'soft-top-4x4':2,'crew-cab-pickup':1.7};
for(const dir of [-1,1]){let car=world.car(spec,[0,.025,0],0),b=car.settle(),s=b;
for(let i=0;i<1200&&s.speed<14;i++)s=car.step({forward:true},dt);let arr=[];
for(let i=0;i<240;i++){let before=s;s=car.step({analog:dir*.8,forward:s.speed<13.7},dt);let a=s.vel.clone().sub(before.vel).multiplyScalar(1/dt).applyQuaternion(s.q.clone().invert());if(i>=90)arr.push({g:Math.abs(a.x)/9.81,roll:(s.roll-b.roll)*deg*dir,travel:(side(s)-side(b))*dir,speed:s.speed*3.6,contact:s.contacts.every(Boolean)});}
let r={g:mean(arr.map(x=>x.g)),roll:mean(arr.map(x=>x.roll)),travel:mean(arr.map(x=>x.travel)),speed:mean(arr.map(x=>x.speed)),contactFraction:mean(arr.map(x=>Number(x.contact)))};res[dir===1?'left':'right']=r;
assert(r.g>.35&&r.g<.85&&r.speed>45&&r.speed<55,spec.id+' controlled turn');assert(r.roll>bounds[spec.id]&&r.roll<6,spec.id+' signed sustained roll '+r.roll);assert(r.travel>bounds[spec.id]*23,spec.id+' outside suspension compression '+r.travel);assert(r.contactFraction>.98,spec.id+' contact stability');
for(let i=0;i<240;i++)s=car.step({},dt);assert(s.wheelSteer.every(v=>Math.abs(v)<.01),spec.id+' steering returns');assert(Math.abs(s.roll-b.roll)*deg<.4,spec.id+' roll recovers');car.dispose();}
let car=world.car(spec,[0,.025,0],0),b=car.settle(),s=b,squat=0,dive=0;for(let i=0;i<600;i++){s=car.step({forward:true},dt);squat=Math.max(squat,axle(s)-axle(b));}for(let i=0;i<150;i++){s=car.step({brake:true},dt);dive=Math.max(dive,axle(b)-axle(s));}res.squatMm=squat;res.diveMm=dive;assert(squat>20&&dive>30,spec.id+' longitudinal transfer');car.dispose();
// A 50 mm isolated left-side raised pad, traversed at approximately 25 km/h.
car=world.car(spec,[0,.025,0],0);b=car.settle();s=b;for(let i=0;i<1200&&s.speed<7;i++)s=car.step({forward:true},dt);let bumpZ=s.z+10,wx=spec.wheels[0].center[0],pad=world.box([wx,.025,bumpZ],[.32,.025,.65],0,1.2,1);let peak=0,opposite=0,after=[],passed=false;
for(let i=0;i<720;i++){s=car.step({forward:s.speed<6.8},dt);if(s.z>bumpZ-4&&s.z<bumpZ+4){peak=Math.max(peak,s.compression[0]-b.compression[0]);opposite=Math.max(opposite,s.compression[1]-b.compression[1]);}if(s.z>bumpZ+13){passed=true;after.push(s.y);if(after.length>=120)break;}}
res.bump={heightMm:50,leftFrontPeakMm:peak*1000,rightFrontPeakMm:opposite*1000,recoveryHeaveRangeMm:after.length?(Math.max(...after)-Math.min(...after))*1000:null};assert(passed&&after.length>=120,spec.id+' traverses bump');assert(peak>.015&&peak>opposite,spec.id+' independent bump compression');assert(res.bump.recoveryHeaveRangeMm<25,spec.id+' bump settles '+res.bump.recoveryHeaveRangeMm);car.dispose();world.removeBody(pad);report.tests.push(res);}
world.removeBody(floor);world.dispose();report.status='PASS: six-car actual WASM controlled manoeuvres';}catch(e){report.status='FAIL';report.error=String(e.stack||e);process.exitCode=1;}
fs.writeFileSync('V10_RIDE_RUNTIME_RESULTS.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
