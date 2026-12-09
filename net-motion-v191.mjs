// Pure, bounded snapshot interpolation. All timestamps are milliseconds.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const lerp=(a,b,f)=>a+(b-a)*f;
export class MotionBuffer {
  constructor(){this.clear();}
  clear(){this.frames=[];this.jitter=0;this.delay=160;this.lastArrival=null;this.cursor=null;this.underruns=0;this.lastSample=null;}
  push(p,arrival){if(!p||![p.t,p.x,p.y,p.z,p.yaw,p.speed,arrival].every(Number.isFinite))return false;
    const old=this.frames.at(-1);if(old&&p.t<=old.t)return false;
    if(old&&this.lastArrival!==null){const gap=p.t-old.t;const d=Math.abs((arrival-this.lastArrival)-gap);this.jitter+=.12*(Math.min(d,500)-this.jitter);}
    this.lastArrival=arrival;this.frames.push({...p,pitch:p.pitch||0,roll:p.roll||0,steer:p.steer||0});if(this.frames.length>64)this.frames.shift();return true;
  }
  sample(serverNow){const a=this.frames;if(!a.length||!Number.isFinite(serverNow))return null;
    const last=a.at(-1),age=serverNow-last.t;if(age>1500)return null;
    const desired=clamp(150+this.jitter*3,150,350);this.delay+=clamp(desired-this.delay,-.4,2);
    let target=serverNow-this.delay;this.cursor=this.cursor===null?target:Math.max(this.cursor, target);target=this.cursor;
    while(a.length>2&&a[1].t<=target)a.shift();
    const p=a[0],q=a[1];let out;
    if(!q||target<=p.t)out={...p};
    else if(target<=q.t){let f=clamp((target-p.t)/(q.t-p.t),0,1);out={t:target};for(const k of ['x','y','z','speed','steer'])out[k]=lerp(p[k],q[k],f);for(const k of ['yaw','pitch','roll'])out[k]=p[k]+angleDelta(p[k],q[k])*f;}
    else {const extra=clamp(target-q.t,0,220),span=q.t-p.t;out={...q,t:target};if(span>=20&&span<=350){let vx=(q.x-p.x)/span,vy=(q.y-p.y)/span,vz=(q.z-p.z)/span;if(Math.hypot(vx,vy,vz)<=.145){out.x+=vx*extra;out.y+=clamp(vy,-.02,.02)*extra;out.z+=vz*extra;out.yaw+=clamp(angleDelta(p.yaw,q.yaw)/span,-.003,.003)*extra;}}this.underruns++;}
    this.lastSample=out;return out;
  }
}
