import * as T from './vendor/three.webgpu.js';
// Experimental main-camera-only compaction for identity-world, static instance batches.
// Must be restored before any pass with a different view (shadows, reflection cube, etc.).
export class VisibilityCompact {
 constructor(mesh,geometries){
  if(!mesh.isInstancedMesh)throw Error('Expected InstancedMesh');
  this.mesh=mesh;this.capacity=mesh.count;this.matrices=mesh.instanceMatrix.array.slice(0,this.capacity*16);this.colors=mesh.instanceColor?.array.slice(0,this.capacity*3)||null;
  this.bounds=new Float32Array(this.capacity*4);this.order=new Int32Array(this.capacity);this.scratch=new Int32Array(this.capacity);this.count=this.capacity;this.changedBytes=0;
  const union=new T.Box3().makeEmpty(),world=new T.Box3(),m=new T.Matrix4(),b=new T.Sphere();for(const g of geometries){if(!g.boundingBox)g.computeBoundingBox();union.union(g.boundingBox);}
  for(let i=0;i<this.capacity;i++){this.order[i]=i;m.fromArray(this.matrices,i*16);world.copy(union).applyMatrix4(m);world.getBoundingSphere(b);this.bounds.set([b.center.x,b.center.y,b.center.z,b.radius+.02],i*4);}
  this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);this.mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
 }
 update(frustum,enabled=true){
  const a=this.bounds,order=this.scratch,planes=frustum.planes;let n=0;
  if(enabled){for(let i=0;i<this.capacity;i++){let k=i*4,x=a[k],y=a[k+1],z=a[k+2],r=a[k+3],inside=true;for(let p=0;p<6;p++){const q=planes[p],v=q.normal;if(v.x*x+v.y*y+v.z*z+q.constant < -r){inside=false;break;}}if(inside)order[n++]=i;}}
  else for(let i=0;i<this.capacity;i++)order[n++]=i;
  let first=n,last=-1;const m=this.mesh.instanceMatrix,c=this.mesh.instanceColor;
  for(let j=0;j<n;j++){if(j<this.count&&this.order[j]===order[j])continue;const i=order[j];for(let k=0;k<16;k++)m.array[j*16+k]=this.matrices[i*16+k];if(c&&this.colors)for(let k=0;k<3;k++)c.array[j*3+k]=this.colors[i*3+k];first=Math.min(first,j);last=j;}
  if(last>=0){const len=last-first+1;m.addUpdateRange(first*16,len*16);m.needsUpdate=true;if(c){c.addUpdateRange(first*3,len*3);c.needsUpdate=true;}this.changedBytes=len*(16+(c?3:0))*4;}else this.changedBytes=0;
  this.order.set(order.subarray(0,n));this.count=n;this.mesh.count=n;return n;
 }
 restore(frustum){return this.update(frustum,false);}
}
