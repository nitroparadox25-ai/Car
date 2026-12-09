// Jolt WebIDL lists expose contiguous WASM storage. Verify the layout through
// public setters on each runtime before using bulk copies; otherwise use setters.
export function makeMeshUploader(J){
 let fast=false;
 try{
  const v=new J.VertexList(),t=new J.IndexedTriangleList();
  try{v.resize(2);t.resize(2);let a=v.at(0),b=v.at(1),c=t.at(0),e=t.at(1);a.x=1.25;a.y=-2.5;a.z=3.75;b.x=8.5;b.y=9.25;b.z=-10.5;[123,456,789].forEach((n,i)=>c.set_mIdx(i,n));c.mMaterialIndex=42;c.mUserData=77;[10,20,30].forEach((n,i)=>e.set_mIdx(i,n));e.mMaterialIndex=9;e.mUserData=12;
   const vp=J.getPointer(a),tp=J.getPointer(c);fast=vp%4===0&&tp%4===0&&J.getPointer(b)-vp===12&&J.getPointer(e)-tp===20&&[1.25,-2.5,3.75,8.5,9.25,-10.5].every((n,i)=>J.HEAPF32[vp/4+i]===n)&&[123,456,789,42,77,10,20,30,9,12].every((n,i)=>J.HEAPU32[tp/4+i]===n);
  }finally{J.destroy(v);J.destroy(t);}
 }catch{fast=false;}
 return {fast,fill(vertices,triangles,p){
  const nv=p.pos.length/3,nt=p.idx.length/3;vertices.resize(nv);triangles.resize(nt);
  if(fast&&nv&&nt){const vp=J.getPointer(vertices.at(0))/4,tp=J.getPointer(triangles.at(0))/4;const vf=J.HEAPF32,tu=J.HEAPU32;
   if(Number.isInteger(vp)&&Number.isInteger(tp)&&vp>0&&tp>0&&vp+nv*3<=vf.length&&tp+nt*5<=tu.length&&J.getPointer(vertices.at(nv-1))/4===vp+(nv-1)*3&&J.getPointer(triangles.at(nt-1))/4===tp+(nt-1)*5){vf.set(p.pos,vp);for(let i=0,j=tp;i<p.idx.length;i+=3,j+=5){tu[j]=p.idx[i];tu[j+1]=p.idx[i+1];tu[j+2]=p.idx[i+2];tu[j+3]=0;tu[j+4]=0;}return;}
  }
  for(let i=0;i<p.pos.length;i+=3){let v=vertices.at(i/3);v.x=p.pos[i];v.y=p.pos[i+1];v.z=p.pos[i+2];}
  for(let i=0;i<p.idx.length;i+=3){let t=triangles.at(i/3);t.set_mIdx(0,p.idx[i]);t.set_mIdx(1,p.idx[i+1]);t.set_mIdx(2,p.idx[i+2]);t.mMaterialIndex=0;t.mUserData=0;}
 }};
}
