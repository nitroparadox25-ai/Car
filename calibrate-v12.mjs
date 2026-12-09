import * as T from './vendor/three.webgpu.js';
import fs from 'node:fs';import assert from 'node:assert/strict';
const specs=JSON.parse(fs.readFileSync('car-specs.json'));const report=[];
// Starting poses are recorded from V11 for repeatable calibration.
const previous=fs.existsSync('V12_COCKPIT_RESULTS.json')?JSON.parse(fs.readFileSync('V12_COCKPIT_RESULTS.json')).results:null;
for(const s of specs){const raw=fs.readFileSync(s.file),n=raw.readUInt32LE(12),j=JSON.parse(raw.subarray(20,20+n)),off=28+n;
 const root=new T.Group(),body=j.nodes.find(x=>x.name==='Body'),steer=j.nodes.find(x=>x.name==='Steering_Wheel');
 function attr(i){let a=j.accessors[i],v=j.bufferViews[a.bufferView],size={SCALAR:1,VEC3:3}[a.type],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType],base=off+(v.byteOffset||0)+(a.byteOffset||0),step=v.byteStride||size*C.BYTES_PER_ELEMENT,buf=new C(a.count*size);for(let k=0;k<a.count;k++)for(let l=0;l<size;l++){let p=base+k*step+l*C.BYTES_PER_ELEMENT;buf[k*size+l]=C===Float32Array?raw.readFloatLE(p):C===Uint32Array?raw.readUInt32LE(p):C===Uint16Array?raw.readUInt16LE(p):raw[p]}return new T.BufferAttribute(buf,size)}
 function meshNode(node){let o=new T.Group();o.name=node.name;if(node.translation)o.position.fromArray(node.translation);if(node.rotation)o.quaternion.fromArray(node.rotation);if(node.scale)o.scale.fromArray(node.scale);for(let p of j.meshes[node.mesh].primitives){let g=new T.BufferGeometry();g.setAttribute('position',attr(p.attributes.POSITION));if(p.indices!==undefined)g.setIndex(attr(p.indices));g.computeBoundingBox();g.computeBoundingSphere();let m=new T.MeshBasicMaterial({side:T.DoubleSide});m.name=j.materials[p.material]?.name;let q=new T.Mesh(g,m);q.name=node.name;o.add(q)}root.add(o);return o}
 const bodyObj=meshNode(body),wheelObj=meshNode(steer);root.updateMatrixWorld(true);const wheelCenter=wheelObj.position.clone(),wheelBox=new T.Box3().setFromObject(wheelObj),wheelTop=wheelBox.max.y,ray=new T.Raycaster();
 function first(eye,dir,object=root){ray.set(eye,dir.normalize());return ray.intersectObject(object,true)[0]}
 const old=previous?.find(p=>p.id===s.id)?.oldEye||s.driverEye.slice();let best=null;const fov=s.id==='wedge-supercar'?72:66;const cam=new T.PerspectiveCamera(fov,16/9,.025,4200);const eye=new T.Vector3(),aim=new T.Vector3(),dir=new T.Vector3();
 for(const down of [.05,.09,.13,.17,.21,.25])for(const back of [.04,.10,.16,.22,.28,.34])for(const pitch of [7,10,13,16]){eye.set(wheelCenter.x,old[1]-down,old[2]-back);if(eye.y<wheelCenter.y+.20||eye.z>wheelCenter.z-.3)continue;let a=pitch*Math.PI/180;aim.set(0,-Math.sin(a),Math.cos(a));cam.position.copy(eye);cam.lookAt(eye.clone().add(aim));cam.updateMatrixWorld(true);
 const center=first(eye,new T.Vector3(0,0,1),bodyObj);if(!center||center.object.material.name!=='Glass')continue;
 const steering=wheelCenter.clone().project(cam),top=new T.Vector3(wheelCenter.x,wheelTop,wheelCenter.z).project(cam);if(steering.y< -1.0||steering.y>-.25||top.y<-.93)continue;
 // Road sightline and useful windshield band; roof/pillars may occupy peripheral pixels.
 let clear=0,checks=[];for(let yy of [.0,.23,.46])for(let xx of [-.26,0,.26]){dir.set(xx,yy,.5).unproject(cam).sub(eye);let hit=first(eye,dir,bodyObj),ok=!hit||hit.object.material.name==='Glass';clear+=ok;checks.push(ok)}
 if(!checks[1]||!checks[4])continue;
 // Do not put the eye inside/behind the seat back. Probe rear clearance and wheel visibility.
 let rear=first(eye,new T.Vector3(0,0,-1),bodyObj);if(rear&&rear.distance<.07)continue;
 let towardWheel=wheelCenter.clone().sub(eye),dist=towardWheel.length(),hit=first(eye,towardWheel.clone(),bodyObj);if(hit&&hit.distance<dist-.05)continue;
 let score=clear*8-8*Math.abs(steering.y+.72)-5*Math.abs(eye.y-(old[1]-.12))-2*Math.abs(back-.18)-.15*Math.abs(pitch-10);if(!best||score>best.score)best={eye:eye.toArray(),pitch,fov,clear,score,steeringNDC:steering.y,steeringTopNDC:top.y,windshieldDistance:center.distance,rearClearance:rear?.distance??null};}
 assert(best,s.id+' no acceptable cockpit');s.driverEye=best.eye;s.driverPitch=best.pitch;s.driverFov=best.fov;report.push({id:s.id,oldEye:old,steeringCenter:wheelCenter.toArray(),bodyTranslation:body.translation||[0,0,0],...best});console.log(s.id,best);root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});}
fs.writeFileSync('car-specs.json',JSON.stringify(specs,null,2));fs.writeFileSync('V12_COCKPIT_RESULTS.json',JSON.stringify({status:'Geometry ray calibration; not GPU screenshot validation',results:report},null,2));
