import {terrainTint} from './universal-v23.mjs';
import {meadowBands} from './collision-bands-v185.mjs';
import {CHUNK,center,slope,meshHeight,surfaceKind,noise,hash,smooth,elevation,surfaceParts,markings,railSegments} from './land.mjs';
import {compactRegion} from './performance-v182.mjs';
export function vegetationRecords(k){let tree=[],grass=[],rocks=[];let z0=k*CHUNK;
for(let z=z0+3;z<z0+CHUNK;z+=7)for(let d=-440;d<440;d+=8){let z1=z+hash(d,z,2)*6,x=center(z1)+d+hash(d,z,3)*5;if(Math.abs(x-center(z1))<13||surfaceKind(x,z1)===3)continue;let n=noise(x/100,z1/115);if(n<.57||hash(d,z,7)>smooth(.51,.85,n)*.68)continue;let h=6+hash(d,z,9)*12,y=meshHeight(x,z1),c=.74+hash(d,z,10)*.35;tree.push({x,y,z:z1,s:h*(.8+hash(d,z,11)*.35),h,a:hash(d,z,5)*6.28,c:[c*.91,c,c*.88]})}
for(let z=z0+.4;z<z0+CHUNK;z+=.85){for(let sign of [-1,1])for(let d=5.2;d<32;d+=d<14?.72:1.7){let z1=z+.65*hash(Math.floor(d*10)*sign,Math.floor(z*10),3),x=center(z1)+sign*(d+.58*hash(Math.floor(d*10),Math.floor(z*10),8));if(Math.abs(x-center(z1))<5*Math.sqrt(1+slope(z1)**2)||surfaceKind(x,z1)===3)continue;if(hash(Math.floor(x*10),Math.floor(z*10),2)>.94)continue;let s=.67+hash(Math.floor(x*10),Math.floor(z*10),4)*1.20;grass.push({x,y:meshHeight(x,z1)-.015,z:z1,a:hash(Math.floor(x*10),Math.floor(z*10),5)*6.28,s,c:[.70+.25*hash(d,z),.77+.21*hash(d,z,6),.50+.28*hash(d,z,7)]})}}
for(let i=0;i<18;i++){let z=z0+hash(k,i,5)*CHUNK,d=(hash(k,i,4)-.5)*240;if(Math.abs(d)<10)continue;let x=center(z)+d;if(surfaceKind(x,z)===3)continue;let s=.3+hash(k,i,3)*1.6;rocks.push({x,y:elevation(x,z)+s*.1,z,s,h:s*.55,a:hash(k,i,8)*6.28,c:[.78,.83,.76]})}
return {tree,grass,rocks};
}
export function prepareChunk(k){
 const parts=surfaceParts(k).map(compactRegion);
 for(const i of [0,3]){const p=parts[i],n=new Float32Array(p.pos.length);for(let j=0;j<p.pos.length;j+=3){const x=Math.fround(p.pos[j]),z=Math.fround(p.pos[j+2]);const dx=(elevation(x+.4,z)-elevation(x-.4,z))/.8,dz=(elevation(x,z+.4)-elevation(x,z-.4))/.8;const inv=1/Math.sqrt(dx*dx+1+dz*dz);n[j]=-dx*inv;n[j+1]=inv;n[j+2]=-dz*inv;}p.normal=n;}
 terrainTint(parts[0]);
 parts[0].bands=meadowBands(parts[0]);
 return {parts,markings:markings(k),vegetation:vegetationRecords(k),rails:railSegments(k)};
}
export function spatialBatches(records,sizeX=240,sizeZ=144){const cells=new Map();for(const r of records){const key=Math.floor(r.x/sizeX)+':'+Math.floor(r.z/sizeZ);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(r);}return [...cells.values()];}
