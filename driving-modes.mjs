const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const MODES=['sport'];
export function modeInput(input){return {...input,mode:'sport',brake:!!(input.brake||input.handbrake),handbrake:false};}
// Grip-oriented arcade assistance: grounded, bounded, and strictly opposes lateral motion.
export function sportAssist(local,ground,mass,grip,dt,upDot){
 if(ground.contact<.75||upDot<.75||!(dt>0))return 0;
 const speed=Math.hypot(local.x,local.z);if(speed<.65)return 0;
 const slip=Math.atan2(Math.abs(local.x),Math.max(1.5,Math.abs(local.z)));
 const gate=clamp((slip-.008)/.055,0,1),force=mass*Math.abs(local.x)*gate*12;
 const capacity=mass*9.81*clamp(grip,.25,1.3)*.65*ground.contact;
 return -Math.sign(local.x)*Math.min(force,capacity,Math.abs(local.x)*mass/dt*.24);
}
export function sportCommands(cmd,local,slips,ground){
 let {brake,throttle}=cmd;const speed=Math.hypot(local.x,local.z),side=Math.atan2(Math.abs(local.x),Math.max(2,Math.abs(local.z)));
 if(ground.contact>=.5&&speed>1.5){
  if(brake&&!cmd.hold){const lock=Math.max(0,...slips.all.map(w=>Math.abs(w.long||0)));brake*=1-clamp((lock-.12)*1.35,0,.72);}
  if(throttle){const spin=Math.max(0,...slips.driven.map(w=>Math.abs(w.long||0)));throttle*=1-clamp((spin-.12)*1.8,0,.76);throttle*=1-clamp((side-.035)*4,0,.82);throttle*=1-clamp(Math.abs(cmd.steer)*speed*.045,0,.46);}
 }
 return {...cmd,throttle,brake,handbrake:0};
}

// Compatibility export for old cached importers only; never enables drifting.
export function driftCommands(cmd,local,slips){return sportCommands({...cmd,brake:Math.max(Number(cmd.brake)||0,Number(cmd.handbrake)||0),handbrake:0},local,slips,{contact:1});}
