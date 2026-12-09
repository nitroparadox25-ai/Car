import * as T from './vendor/three.webgpu.js';
// All six GLBs include a separate planar instrument screen in front of the steering wheel.
// Identify its triangles by proximity to the wheel, not the combined dashboard bounding box.
export function clusterGeometry(mesh,root,steeringCenter){
 const g=mesh.geometry,p=g.attributes.position,ix=g.index; if(!p||!ix)return null;
 const toRoot=new T.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld),toLocal=toRoot.clone().invert(),wheel=new T.Vector3().fromArray(steeringCenter).applyMatrix4(toLocal);
 const ids=new Set();for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2),x=(p.getX(a)+p.getX(b)+p.getX(c))/3;if(Math.abs(x-wheel.x)<.16)for(const k of [a,b,c])ids.add(k);}
 if(ids.size!==4)return null;const b=new T.Box3();for(const k of ids)b.expandByPoint(new T.Vector3().fromBufferAttribute(p,k));const size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 if(size.x<.15||size.y<.04||size.z>.002)return null;
 // Fit inside the physical bezel. The viewer looks along +Z, therefore screen right is -X.
 const w=size.x*.86,h=size.y*.86,z=center.z-.0009,x=center.x,y=center.y;
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x+w/2,y-h/2,z,x-w/2,y-h/2,z,x-w/2,y+h/2,z,x+w/2,y+h/2,z],3));geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();geo.computeBoundingBox();
 return {geometry:geo,width:w,height:h,center:center.applyMatrix4(toRoot).toArray(),sourceWidth:size.x,sourceHeight:size.y};
}
const limits={'super-saloon':6900,'widebody-drift-coupe':7500,'supercharged-street-machine':6300,'wedge-supercar':8500,'soft-top-4x4':5100,'crew-cab-pickup':4800};
export function drawCluster(ctx,v,id){
 const W=720,H=250,limit=limits[id]||7000,r=Math.max(0,Math.min(1,v.rpm/limit));
 ctx.fillStyle='#090d10';ctx.fillRect(0,0,W,H);
 ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle='#74898e';ctx.font='20px sans-serif';ctx.fillText('SPEED',30,43);
 ctx.fillStyle='#d9e4e4';ctx.font='500 102px sans-serif';ctx.fillText(String(v.speed),26,153);ctx.fillStyle='#8d9fa0';ctx.font='22px sans-serif';ctx.fillText('km/h',34,190);
 ctx.fillStyle='#273035';ctx.fillRect(270,35,1,170);ctx.fillRect(408,35,1,170);
 ctx.textAlign='center';ctx.fillStyle='#839597';ctx.font='19px sans-serif';ctx.fillText('GEAR',339,58);ctx.fillStyle='#c4ded6';ctx.font='500 86px sans-serif';ctx.fillText(v.gear,339,148);
 ctx.textAlign='left';ctx.fillStyle='#82979b';ctx.font='19px sans-serif';ctx.fillText('ENGINE',432,43);ctx.fillStyle='#d1dcdc';ctx.font='500 48px sans-serif';ctx.fillText(String(v.rpm),430,106);ctx.font='18px sans-serif';ctx.fillStyle='#8d9fa0';ctx.fillText('rpm',432,133);
 for(let i=0;i<16;i++){const active=(i+1)/16<=r;ctx.fillStyle=active?(i>=13?'#cc745b':'#9dbbb3'):'#28363a';ctx.fillRect(432+i*15,159,11,16);}
 ctx.fillStyle='#627276';ctx.font='17px sans-serif';ctx.fillText('0',432,200);ctx.textAlign='right';ctx.fillText((limit/1000).toFixed(1)+'k',668,200);
 if(v.brake>.1){ctx.textAlign='center';ctx.fillStyle='#be6658';ctx.font='16px sans-serif';ctx.fillText('BRAKE',339,188);}
}
