// Camera distances are anchored to vehicle geometry, never accumulated from world velocity.
export function chaseConfig(mode,length,height,speed,aspect=16/9,width=2){const far=mode===1,t=Math.min(1,Math.abs(speed)/65),fov=far?55:51;let halfHorizontal=Math.atan(Math.tan(fov*Math.PI/360)*aspect);return {distance:Math.max(length*(far?1.7:1.28),length*.5+width*.68/Math.tan(halfHorizontal))+.18*t,height:height+(far?.92:.55),lookAhead:far?3.2:2.1,lookHeight:height*.7,fov};}
export const fixedViewFov=mode=>mode===2?58:mode===4?64:58;
export function shortestAngle(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
