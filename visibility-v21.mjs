import * as T from './vendor/three.webgpu.js';
// Keep the legacy LOD reference distinct from a conservative tighter render bound.
// Every alternate geometry's local AABB contributes, so LOD swaps cannot clip it.
const local=new T.Box3(),world=new T.Box3(),part=new T.Box3(),matrix=new T.Matrix4();
export function tightenInstanceBounds(object,geometries,legacySafe=false){
 local.makeEmpty();world.makeEmpty();
 for(const g of geometries){if(!g.boundingBox)g.computeBoundingBox();local.union(g.boundingBox);}
 for(let i=0;i<object.count;i++){object.getMatrixAt(i,matrix);world.union(part.copy(local).applyMatrix4(matrix));}
 if(world.isEmpty())return false;
 const candidate=world.getBoundingSphere(new T.Sphere());
 // Pad for float32 instance transforms and frustum boundary rounding.
 candidate.radius+=Math.max(.01,candidate.radius*1e-6);
 // An old sphere need not cover alternate geometry. If not certified, use the
 // conservative candidate regardless of its radius.
 const old=object.boundingSphere;
 if(legacySafe&&old&&old.radius<=candidate.radius)return false;
 if(old&&!legacySafe){const corner=new T.Vector3();let contained=true;for(const x of [world.min.x,world.max.x])for(const y of [world.min.y,world.max.y])for(const z of [world.min.z,world.max.z])if(!old.containsPoint(corner.set(x,y,z)))contained=false;if(contained&&old.radius<=candidate.radius)return false;}
 object.boundingSphere=candidate;return true;
}
