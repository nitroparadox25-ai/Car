// Independent analytic, road-centred landscape. Coordinates in metres, road travels +Z.
export const CHUNK=144, HALF=1400, ROAD=3.7, SHOULDER=5.0;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function center(z){return 115*Math.sin(z/370)+38*Math.sin(z/150)+10*Math.sin(z/71)}
export function slope(z){return 115/370*Math.cos(z/370)+38/150*Math.cos(z/150)+10/71*Math.cos(z/71)}
export function roadY(z){return 48+11*Math.sin(z/410)+5*Math.sin(z/191)+1.7*Math.sin(z/77)}
export function roadGrade(z){return 11/410*Math.cos(z/410)+5/191*Math.cos(z/191)+1.7/77*Math.cos(z/77)}
export function bank(z){return clamp(-0.007*(center(z+10)+center(z-10)-2*center(z)),-.055,.055)}
export function roadWidth(z){return ROAD*Math.sqrt(1+slope(z)**2)}
export function roadHeight(x,z){return roadY(z)+(x-center(z))*bank(z)}
export function hash(a,b,c=0){let n=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(c|0,1274126177); n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296}
export function noise(x,z){let a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v)}
export function elevation(x,z){let d=x-center(z),a=Math.abs(d),base=roadHeight(x,z),far=smooth(7,145,a),mount=smooth(240,950,a),broad=(noise(x/340,z/440)*.7+noise(x/140,z/195)*.3);let hills=4+30*noise(x/250,z/320)+12*noise(x/115,z/160);let ridge=30+390*Math.pow(broad,.85)+100*Math.pow(1-Math.abs(2*noise(x/230,z/310)-1),3);let detail=2.4*(noise(x/19,z/23)-.5)+.55*(noise(x/5,z/7)-.5);return base+far*(lerp(hills,ridge,mount)-13+detail);}
const denseOffsets=(()=>{let far=[8,11,15,20,26,34,45,59,77,100,130,170,220,280,350,445,555,700,890,1120,1400],dense=[];for(let i=0;i<far.length-1;i++){dense.push(far[i]);let n=Math.ceil((far[i+1]-far[i])/Math.max(3,far[i]*.12));for(let j=1;j<n;j++)dense.push(lerp(far[i],far[i+1],j/n));}dense.push(1400);return dense;})();
const negativeOffsets=denseOffsets.slice().reverse().map(x=>-x);
export function crossOffsets(z){let w=roadWidth(z),s=SHOULDER*Math.sqrt(1+slope(z)**2);return [...negativeOffsets,-s,-w,w,s,...denseOffsets]}
export function surfaceLift(x,z){let d=Math.abs(x-center(z)),w=roadWidth(z),s=SHOULDER*Math.sqrt(1+slope(z)**2);return d<=w+.00001?.045:d<=s+.00001?lerp(.045,.025,clamp((d-w)/(s-w),0,1)): .025*(1-clamp((d-s)/(8-s),0,1));}
export function roadSurface(x,z){return elevation(x,z)+surfaceLift(x,z)}
export function buildTerrain(k){const rows=73, cols=crossOffsets(0).length, pos=[],uv=[],color=[],idx=[];for(let j=0;j<rows;j++){let z=k*CHUNK+j*2, offsets=crossOffsets(z);for(let d of offsets){let x=center(z)+d,y=roadSurface(x,z);pos.push(x,y,z);uv.push(x/6,z/6);let n=noise(x/25,z/31),m=noise(x/95,z/88),h=smooth(110,400,y),r=lerp(.59,.45,h)+.22*n+.06*m,g=lerp(.68,.52,h)+.20*m,b=lerp(.35,.38,h)+.12*n;let edge=1-smooth(5,12,Math.abs(d));color.push(lerp(r,.62,edge),lerp(g,.58,edge),lerp(b,.43,edge));}}for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){let a=j*cols+i;idx.push(a,a+cols,a+1,a+1,a+cols,a+cols+1)}return {pos,uv,color,idx,rows,cols}}
export function strip(k,lo,hi,step=2,lift=.045){let pos=[],uv=[],idx=[];let count=Math.round(CHUNK/step);for(let i=0;i<=count;i++){let z=k*CHUNK+i*step,scale=Math.sqrt(1+slope(z)**2);for(let d of [lo,hi]){let x=center(z)+d*scale;pos.push(x,roadHeight(x,z)+lift,z);uv.push(d/1.15,z/1.15)}if(i<count){let a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}return {pos,uv,idx}}
export function markings(k){let pos=[],idx=[];function seg(z0,z1,d,w){let a=pos.length/3;for(let z of [z0,z1])for(let off of [d-w/2,d+w/2]){let x=center(z)+off*Math.sqrt(1+slope(z)**2);pos.push(x,roadHeight(x,z)+.064,z)}idx.push(a,a+2,a+1,a+1,a+2,a+3)}for(let i=0;i<CHUNK;i+=2){let z=k*CHUNK+i;seg(z,z+2,-3.32,.12);seg(z,z+2,3.32,.12);if(((z%12)+12)%12<4)seg(z,z+2,0,.13)}return {pos,idx}}
// Cached exact piecewise-linear height of the triangulated rendered terrain.
const contactRows=new Map();function sampleRow(z){let row=contactRows.get(z);if(row)return row;const off=crossOffsets(z),c=center(z),x=off.map(v=>v+c),h=x.map(v=>roadSurface(v,z));row={x,h,l:off.indexOf(-roadWidth(z))};contactRows.set(z,row);if(contactRows.size>4096)contactRows.delete(contactRows.keys().next().value);return row;}
export function meshHeight(x,z){let z0=Math.floor(z/2)*2,t=(z-z0)/2,a=sampleRow(z0),b=sampleRow(z0+2);let lo=0,hi=a.x.length-1;while(hi-lo>1){let mid=(hi+lo)>>1;if(x>lerp(a.x[mid],b.x[mid],t))lo=mid;else hi=mid;}let i=lo,l=lerp(a.x[i],b.x[i],t),r=lerp(a.x[i+1],b.x[i+1],t),diag=lerp(a.x[i+1],b.x[i],t),lift=0;let edgeL=lerp(a.h[i],b.h[i],t),edgeR=lerp(a.h[i+1],b.h[i+1],t),edgeD=lerp(a.h[i+1],b.h[i],t);if(x<=diag)return lift+lerp(edgeL,edgeD,clamp((x-l)/Math.max(1e-7,diag-l),0,1));return lift+lerp(edgeD,edgeR,clamp((x-diag)/Math.max(1e-7,r-diag),0,1));}

// Partition the one triangulated driving surface into disjoint material regions.
// All shared boundary vertices are identical, not overlapping layers.
// Side tracks use existing terrain triangles; no floating or overlapping mud plane.
export const SURFACES=[{name:'Meadow',friction:.99,steerGrip:.83},{name:'Asphalt',friction:1.20,steerGrip:1},{name:'Gravel',friction:1.03,steerGrip:.87},{name:'Mud',friction:.90,steerGrip:.76}];
export function mudSide(k){let n=((k%10)+10)%10;return n===2||n===3?1:n===6||n===7?-1:0;}
export function surfaceKind(x,z){let k=Math.floor(z/CHUNK),d=x-center(z),a=Math.abs(d),w=roadWidth(z),s=SHOULDER*Math.sqrt(1+slope(z)**2);if(a<=w)return 1;if(a<=s)return 2;if(mudSide(k)*d>0&&a>=8&&a<15)return 3;return 0;}
export function surfaceParts(k){let t=buildTerrain(k),off=crossOffsets(0),l=off.indexOf(-roadWidth(0)),side=mudSide(k);const roadUV=new Array(t.pos.length/3*2),mudUV=new Array(roadUV.length);for(let i=0,j=0;i<t.pos.length;i+=3,j+=2){roadUV[j]=t.pos[i]/1.15;roadUV[j+1]=t.pos[i+2]/1.15;mudUV[j]=t.pos[i]/2.5;mudUV[j+1]=t.pos[i+2]/2.5;}let parts=[{...t,idx:[]},{pos:t.pos,uv:roadUV,idx:[]},{pos:t.pos,uv:t.uv,idx:[]},{pos:t.pos,uv:mudUV,idx:[]}];for(let j=0;j<t.rows-1;j++)for(let i=0;i<t.cols-1;i++){let ix=(j*(t.cols-1)+i)*6,mid=(off[i]+off[i+1])*.5,kind=i===l?1:i===l-1||i===l+1?2:side*mid>0&&Math.abs(mid)>8&&Math.abs(mid)<15?3:0;const dest=parts[kind].idx;for(let a=0;a<6;a++)dest.push(t.idx[ix+a]);}return parts;}
// Guardrail segments share exact endpoints, with a small overlap to prevent gaps.
export function railSegments(k){let out=[];for(let z=k*CHUNK;z<(k+1)*CHUNK;z+=6){if(mudSide(k)||Math.sin((z+3)/290)<.45)continue;for(let side of [-1,1]){let edge=center(z)+side*6,outer=center(z)+side*18;if(meshHeight(edge,z)-meshHeight(outer,z)<1.5)continue;const end=t=>{let x=center(t)+side*5.7*Math.sqrt(1+slope(t)**2);return [x,meshHeight(x,t)+.65,t]};let a=end(z),b=end(z+6),dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];out.push({kind:'rail',x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z:(a[2]+b[2])/2,a:Math.atan2(dx,dz),pitch:-Math.atan2(dy,Math.hypot(dx,dz)),length:Math.hypot(dx,dy,dz)+.06,r:.10,h:.34,start:a,end:b});}}return out;}
