// V11 original simcade targets, in SI units; calibrated against actual Jolt WASM. Not manufacturer data.
// Lower wheel rates and anti-roll stiffness permit sustained body roll at measured lateral acceleration.
// Fixed force point at nominal tyre contact datum; no virtual below-ground lever or visual body animation.
// Coordinate convention: +Z forward, +X vehicle left, +Y up.
export const rideProfiles={
 'super-saloon':{front:.53,cg:.57,hz:[1.64,1.58],damp:[.58,.61],roll:[4700,3900],inertia:1.08},
 'widebody-drift-coupe':{front:.54,cg:.52,hz:[1.75,1.66],damp:[.58,.60],roll:[4800,3800],inertia:1.05},
 'supercharged-street-machine':{front:.57,cg:.62,hz:[1.50,1.43],damp:[.55,.58],roll:[3900,3100],inertia:1.12},
 'wedge-supercar':{front:.44,cg:.46,hz:[2.08,2.00],damp:[.64,.66],roll:[7200,6200],inertia:1.04},
 'soft-top-4x4':{front:.53,cg:.81,hz:[1.32,1.28],damp:[.53,.57],roll:[2900,2200],inertia:1.15},
 'crew-cab-pickup':{front:.56,cg:.77,hz:[1.39,1.33],damp:[.55,.59],roll:[3500,2700],inertia:1.18}
};
export function calibrateRide(spec,vehicle){
 const p=rideProfiles[spec.id];if(!p)throw Error('Missing ride profile: '+spec.id);
 const front=(spec.wheels[0].center[2]+spec.wheels[1].center[2])/2,rear=(spec.wheels[2].center[2]+spec.wheels[3].center[2])/2;
 const datum=spec.wheels.reduce((s,w)=>s+w.center[1]-w.radius,0)/4;
 const com=[0,datum+p.cg,rear+(front-rear)*p.front];
 const wheels=spec.wheels.map((w,i)=>{let axle=i>>1,m=vehicle.mass*(axle?1-p.front:p.front)/2,omega=2*Math.PI*p.hz[axle]*.80,k=m*omega*omega,c=2*m*omega*Math.min(.92,p.damp[axle]+.16),freeSag=m*9.81/k,min=.025,max=min+vehicle.travel,compression=Math.min(vehicle.travel*.48,freeSag),preload=freeSag-compression,neutral=max-compression;return {mass:m,staticLoad:m*9.81,k,c,min,max,neutral,preload,compression,position:[w.center[0],w.center[1]+neutral,w.center[2]],forcePoint:[w.center[0],datum,w.center[2]]};});
 return {com,wheels,roll:p.roll.map(x=>x*.27),inertia:p.inertia,front:p.front,datum};
}
export const compressionFromLength=(length,w)=>w.neutral-length;
