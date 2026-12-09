// Real Jolt tests of normal manoeuvres. This script must run on a host with the pinned WASM.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createWorld} from './jolt-world.mjs';import {calibrateRide} from './suspension-v9.mjs';import {profiles} from './powertrain.mjs';
const specs=JSON.parse(fs.readFileSync('car-specs.json')),report={status:'RUNNING',tests:[]};
const avg=(a,b)=>(a+b)/2,front=s=>avg(s.compression[0],s.compression[1]),rear=s=>avg(s.compression[2],s.compression[3]),left=s=>avg(s.compression[0],s.compression[2]),right=s=>avg(s.compression[1],s.compression[3]);
try{let world=await createWorld(),floor=world.box([0,-.5,0],[400,.5,1000],0,1.2,1);
for(const spec of specs){const expected=calibrateRide(spec,profiles[spec.id]);let car=world.car(spec,[0,.02,0],0),s=car.settle(),base=s;const tick=input=>{s=car.step(input,1/120);assert(Number.isFinite(s.y+s.speed+s.pitch+s.roll)&&s.compression.every(Number.isFinite));return s;};
 assert(s.contacts.every(Boolean),spec.id+' rest contacts');assert(s.actualCOMLocal.every((v,i)=>Math.abs(v-expected.com[i])<.01),spec.id+' COM');
 let staticLoad=s.wheelLoads.reduce((a,b)=>a+b,0);assert(staticLoad>profiles[spec.id].mass*9.81*.6&&staticLoad<profiles[spec.id].mass*9.81*1.4,spec.id+' static support');
 let squat=0,accelPitch=0,dive=0,brakePitch=0,turnL=0,turnR=0,rollL=0,rollR=0;
 for(let i=0;i<600;i++){tick({forward:true});if(i>20){squat=Math.max(squat,rear(s)-front(s)-(rear(base)-front(base)));accelPitch=Math.max(accelPitch,Math.abs(s.pitch-base.pitch));}}
 assert(s.speed>5,spec.id+' accelerates');
 for(let i=0;i<150;i++){tick({brake:true});dive=Math.max(dive,front(s)-rear(s)-(front(base)-rear(base)));brakePitch=Math.max(brakePitch,Math.abs(s.pitch-base.pitch));}
 // Re-spawn independently for both turn directions, then apply moderate input, not full-lock rollover testing.
 for(let direction of [-1,1]){car.dispose();car=world.car(spec,[0,.02,0],0);base=car.settle();for(let i=0;i<420;i++)tick({forward:true});for(let i=0;i<150;i++){tick({analog:direction*.42});if(direction===1){turnL=Math.max(turnL,right(s)-left(s)-(right(base)-left(base)));rollL=Math.max(rollL,Math.abs(s.roll-base.roll));}else{turnR=Math.max(turnR,left(s)-right(s)-(left(base)-right(base)));rollR=Math.max(rollR,Math.abs(s.roll-base.roll));}}}
 let metrics={car:spec.id,staticLoad,staticCompressionMm:base.compression.map(v=>v*1000),squatMm:squat*1000,diveMm:dive*1000,leftTurnOutsideCompressionMm:turnL*1000,rightTurnOutsideCompressionMm:turnR*1000,accelPitchDeg:accelPitch*180/Math.PI,brakePitchDeg:brakePitch*180/Math.PI,leftRollDeg:rollL*180/Math.PI,rightRollDeg:rollR*180/Math.PI};report.tests.push(metrics);
 // Minimal sign/readability gates, not subjective handling certification.
 assert(squat>.001&&dive>.001,spec.id+' longitudinal transfer');assert(turnL>.001&&turnR>.001,spec.id+' lateral transfer');assert(accelPitch>.001&&brakePitch>.001&&rollL>.001&&rollR>.001,spec.id+' physical body movement');car.dispose();}
world.removeBody(floor);world.dispose();report.status='PASS: measured Jolt normal-driving transfer';}catch(e){report.status='FAIL: Jolt ride test';report.error=String(e.stack||e);process.exitCode=1;}fs.writeFileSync('V9_RIDE_RUNTIME_RESULTS.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
