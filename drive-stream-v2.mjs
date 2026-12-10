import {prepareChunkV27} from './chunk-v27.mjs';
import {compactRegion} from './performance-v182.mjs';
// Keep whole grid cells, winding, vertices and material. Bound atomic Jolt mesh work.
export const MAX_MEADOW_TRIANGLES=648;
export function splitMeadowFine(bands,limit=MAX_MEADOW_TRIANGLES){
 if(!Number.isInteger(limit)||limit<2||limit%2)throw Error('Even triangle limit required');
 return bands.flatMap(p=>{
  if(p.idx.length<=limit*3)return [p];
  const out=[];
  for(let start=0;start<p.idx.length;start+=limit*3){
   const q=compactRegion({pos:p.pos,idx:p.idx.slice(start,start+limit*3)});
   out.push({pos:new Float32Array(q.pos),idx:new Uint32Array(q.idx)});
  }
  return out;
 });
}
export function prepareDriveChunk(k){const p=prepareChunkV27(k);p.parts[0].bands=splitMeadowFine(p.parts[0].bands);return p;}
// Severe stalls must not trigger 30 expensive simulation steps on the next frame.
// Never change dt. Ordinary frames retain identical 120 Hz integration.
export function advanceDriveFixed(acc,elapsed,tick,advanceFixed){
 const valid=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 const limited=Math.min(valid,.1),r=advanceFixed(acc,limited,tick);
 return {...r,dropped:r.dropped+Math.max(0,valid-limited)};
}
// Static route nodes never translate; instance matrices remain independently mutable.
export function freezeChunkTransforms(group){group.updateMatrixWorld(true);group.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;});}
