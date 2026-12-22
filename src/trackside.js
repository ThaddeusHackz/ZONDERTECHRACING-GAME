import * as T from 'three';
import { detailCircuit } from './circuit.js';

// Use the road edge vertices for every kerb so corners follow the paved mesh.
export function orientRoad(geometry) {
  const {index,attributes:{normal}} = geometry;
  if (normal.getY(0) >= 0) return;
  for (let i=0; i<index.count; i+=3) {
    const a = index.getX(i);
    index.setX(i,index.getX(i+1)); index.setX(i+1,a);
  }
  index.needsUpdate=true;
  geometry.computeVertexNormals();
}

export function dressTrack(scene, road, samples, height) {
  orientRoad(road.geometry);
  const origin = samples[0];
  detailCircuit(scene,road,[origin.clone().setY(height(origin.x,origin.z)),samples[1]]);
  const pos=road.geometry.attributes.position;
  const count=samples.length-1;
  const blocks=[], lights=[];
  const frame = new T.Object3D();
  const red=0xc72423, white=0xf6f1e7, graphite=0x222935;
  function part(list,x,y,z,w,h,d,color) {
    const m = new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
    list.push([m.premultiply(frame.matrix),new T.Color(color)]);
  }
  const a=new T.Vector3(), b=new T.Vector3();
  for(let i=0;i<count;i++) for(let edge=0;edge<2;edge++) {
    const side=edge===0?1:-1;
    a.fromBufferAttribute(pos,i*2+edge); b.fromBufferAttribute(pos,i*2+edge+2);
    frame.position.lerpVectors(a,b,.5);
    frame.lookAt(b); frame.updateMatrix();
    part(blocks,side*.23,0,0,.48,.12,a.distanceTo(b)+.018,i%2?red:white);
    // Segmented pit walls outside the racing surface on both sides of the line.
    if (i<14 || i>=count-14) {
      const x=side*.94, d=a.distanceTo(b)*.97;
      part(blocks,x,.32,0,.68,.92,d,i%2?white:red);
      part(blocks,x,.83,0,.48,.1,d,graphite);
      part(lights,x,.91,0,.28,.06,d*.76,0xff9224);
    }
    if(i%Math.round(count/8)===0 && i>0) {
      frame.rotation.set(0,Math.atan2(b.x-a.x,b.z-a.z),0); frame.updateMatrix();
      const x=side*.88;
      part(blocks,x,.22,0,1,.72,1,graphite);
      part(blocks,x,2.45,0,.53,4,.43,graphite);
      part(lights,x-side*.27,2.48,0,.055,3.72,.46,0x29eaff);
      for(let j=0;j<3;j++) part(lights,x,3.5+j*.32,0,.56,.15,.46,white);
    }
  }
  function batch(items,material) {
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,items.length);
    items.forEach(([matrix,color],i)=>{ mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
    mesh.receiveShadow=true; scene.add(mesh);
  }
  batch(blocks,new T.MeshStandardMaterial({roughness:.72}));
  batch(lights,new T.MeshBasicMaterial({color:new T.Color(2,2,2)}));
}
