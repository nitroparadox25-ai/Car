// Fixed simulation steps, bounded catch-up, independent of ordinary frame cadence.
export const STEP=1/120, MAX_CATCHUP=.25, MAX_STEPS=30;
export function advanceFixed(acc,elapsed,tick){
 const valid=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 let remaining=Math.max(0,Math.min(STEP,Number.isFinite(acc)?acc:0))+Math.min(valid,MAX_CATCHUP);
 let steps=0;const planned=Math.min(MAX_STEPS,Math.floor((remaining+1e-10)/STEP));
 while(remaining+1e-10>=STEP&&steps<MAX_STEPS){tick(STEP,steps>=planned-2);remaining-=STEP;steps++;}
 // Long background pauses are deliberately discarded, not replayed in one frame.
 const dropped=Math.max(0,valid-MAX_CATCHUP)+Math.max(0,remaining-STEP);
 return {remainder:Math.max(0,Math.min(STEP,remaining)),steps,dropped};
}
