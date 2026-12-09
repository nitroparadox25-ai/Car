const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const MODES=['sport','drift'];
export function modeInput(input,mode){return mode==='sport'?{...input,brake:input.brake||input.handbrake,handbrake:false}:input;}
export function sportAssist(local,ground,mass,grip,dt,upDot){if(ground.contact<.75||upDot<.75)return 0;const v=Math.hypot(local.x,local.z);if(v<1.0)return 0;const angle=Math.atan2(Math.abs(local.x),Math.max(2,Math.abs(local.z)));const gain=clamp((angle-.025)/.10,0,1);return -Math.sign(local.x)*Math.min(mass*Math.abs(local.x)*gain*7.0,mass*9.81*clamp(grip,.3,1.3)*.42,Math.abs(local.x)*mass/dt*.2);}
export function driftCommands(cmd,local,slips){if(cmd.handbrake)return {...cmd,brake:0};const slip=Math.max(0,...slips.driven.map(w=>Math.abs(w.long||0)));return {...cmd,throttle:cmd.throttle*(1-clamp((slip-.65)*.5,0,.45))};}

export function sportCommands(cmd,local,slips,ground){let brake=cmd.brake,throttle=cmd.throttle;const speed=Math.hypot(local.x,local.z);if(speed>1.5&&brake&&!cmd.hold){const lock=Math.max(0,...slips.all.map(w=>Math.abs(w.long||0)));brake*=1-clamp((lock-.16)*1.1,0,.76);if(Number.isFinite(ground.limit))brake=Math.min(brake,.55);}if(throttle&&speed>1.8){const slip=Math.max(0,...slips.driven.map(w=>Math.abs(w.long||0)));throttle*=1-clamp((slip-.18)*1.5,0,.75);}return {...cmd,throttle,brake};}
