import {center} from './land.mjs';
import {compactRegion} from './performance-v182.mjs';
// Separate the very wide meadow surface into lateral bands. No triangles are
// clipped, duplicated or omitted. Road, shoulder and mud keep original meshes.
const boundaries=[-350,-100,-35,0,35,100,350];
export function meadowBands(p){
 const groups=Array.from({length:boundaries.length+1},()=>[]);
 // surfaceParts emits pairs of triangles per grid cell. Keep the pair together.
 for(let i=0;i<p.idx.length;i+=6){let x=0,z=0,n=Math.min(6,p.idx.length-i);for(let j=0;j<n;j++){let at=p.idx[i+j]*3;x+=p.pos[at];z+=p.pos[at+2];}x=x/n-center(z/n);let b=0;while(b<boundaries.length&&x>=boundaries[b])b++;for(let j=0;j<n;j++)groups[b].push(p.idx[i+j]);}
 return groups.filter(idx=>idx.length).map(idx=>{const q=compactRegion({pos:p.pos,idx});return {pos:new Float32Array(q.pos),idx:new Uint32Array(q.idx)};});
}
