import {prepareChunk as base} from './chunk-v183.mjs';
import {compactRegion} from './performance-v182.mjs';
// Split only broad meadow collision bands, not visible terrain or paved road.
// Every original triangle, material class and position is retained.
export function splitMeadowBands(bands){return bands.flatMap(p=>{
 if(p.idx.length/3<=1300)return [p];
 const out=[[],[]];let low=Infinity,high=-Infinity;for(let i=2;i<p.pos.length;i+=3){low=Math.min(low,p.pos[i]);high=Math.max(high,p.pos[i]);}const mid=(low+high)/2;
 // Triangles in the source grid occur in cell pairs. Preserve both triangles of each cell together.
 for(let i=0;i<p.idx.length;i+=6){const count=Math.min(6,p.idx.length-i);let z=0;for(let j=0;j<count;j++)z+=p.pos[p.idx[i+j]*3+2];const dst=out[z/count<mid?0:1];for(let j=0;j<count;j++)dst.push(p.idx[i+j]);}
 return out.filter(a=>a.length).map(idx=>{const q=compactRegion({pos:p.pos,idx});return {pos:new Float32Array(q.pos),idx:new Uint32Array(q.idx)};});
 });}
export function prepareChunkV27(k){const p=base(k);p.parts[0].bands=splitMeadowBands(p.parts[0].bands);return p;}
// Prepare nearest missing direction first, then farther reserve.
export function collisionTargetsV27(k,vz,z){const forward=Math.abs(vz)>1?vz>0:z-k*144>=72;return forward?[k+4,k+5,k-3,k-4]:[k-3,k-4,k+4,k+5];}
