// Explicit optional fixed cadence. 82.5 FPS is an integer divisor of 165 Hz.
// Never sleep/block or render catch-up bursts. Keep raw callback counters separate.
export class FramePacer {
 constructor(){this.mode='off';this.reset();}
 reset(){this.lastCallback=null;this.lastRender=null;this.deadline=null;this.callbacks=0;this.rendered=0;this.skipped=0;this.rawBins={};}
 setMode(mode){if(!['off','82.5','60','72','90','120'].includes(mode))throw Error('Invalid cadence');this.mode=mode;this.reset();}
 accept(t){this.callbacks++;if(this.lastCallback!==null){const dt=t-this.lastCallback;const key=dt>100?'over100':String(Math.round(dt));this.rawBins[key]=(this.rawBins[key]||0)+1;}this.lastCallback=t;
  if(this.mode==='off'){this.rendered++;this.lastRender=t;return true;}
  const period=1000/Number(this.mode),tolerance=.85;
  if(this.deadline===null){this.deadline=t+period;this.lastRender=t;this.rendered++;return true;}
  if(t<this.deadline-tolerance||t-this.lastRender<period*.70){this.skipped++;return false;}
  this.deadline+=period*Math.max(1,Math.floor((t-this.deadline+tolerance)/period)+1);this.lastRender=t;this.rendered++;return true;
 }
 snapshot(){return {mode:this.mode,targetFps:this.mode==='off'?null:Number(this.mode),callbacks:this.callbacks,rendered:this.rendered,intentionallySkipped:this.skipped,rawCallbackIntervalBinsMs:{...this.rawBins}};}
}
// Skip auxiliary work after expensive frames; keep a completed reflection bound.
export function reflectionBudget({elapsedMs,previousRenderMs,now,lastFaceAt}){
 const age=now-lastFaceAt;
 return age>=24&&((elapsedMs<=25&&previousRenderMs<=10)||(age>=500&&elapsedMs<=50&&previousRenderMs<=25));
}
