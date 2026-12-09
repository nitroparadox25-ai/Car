import {center,roadWidth} from './land.mjs';
export const COURSES={sprint:{name:'Valley Sprint',length:1200,spacing:150},ridge:{name:'Ridge Run',length:2400,spacing:200},endurance:{name:'Grand Tour',length:4800,spacing:300}};
export function route(id){const c=COURSES[id]||COURSES.sprint;const start=18;const gates=[];for(let z=start+c.spacing;z<start+c.length;z+=c.spacing)gates.push(z);gates.push(start+c.length);return {...c,start,gates};}
// Validate ordered road gate crossings, with continuous segment intersection.
export function crossedGate(a,b,z){if(!a||b.z<=a.z||a.z>z||b.z<z)return false;const t=(z-a.z)/(b.z-a.z),x=a.x+(b.x-a.x)*t;return Math.abs(x-center(z))<=roadWidth(z)+.65;}
export function validMotion(a,b,dt){if(![b.x,b.y,b.z,b.yaw,b.speed].every(Number.isFinite)||Math.abs(b.x)>2000||Math.abs(b.z)>1000000||Math.abs(b.y)>2000||Math.abs(b.speed)>140)return false;if(!a)return true;return Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<=Math.max(3,Math.min(dt,2)*115+2);}
