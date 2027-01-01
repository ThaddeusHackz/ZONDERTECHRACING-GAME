import * as T from 'three';
export function rain(scene,low){
 const n=low?240:1100,positions=new Float32Array(6*n);
 for(let i=0;i<positions.length;i+=6){positions[i]=Math.random()*42-21;positions[i+1]=Math.random()*17;positions[i+2]=Math.random()*42-21}
 const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);geom.setAttribute('position',attr);
 const lines=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xc4deff,transparent:true,depthWrite:false}));scene.add(lines);lines.frustumCulled=false;lines.visible=false;
 return (dt,car,wet)=>{
  lines.visible=wet>.32;if(!lines.visible)return;
  lines.position.copy(car.pos);lines.material.opacity=(wet-.32)*.54;
  const f=car.forward(),v=car.localV.x;
  for(let i=0;i<positions.length;i+=6){
   const x=positions[i]=(positions[i]+63-v*f.x*dt)%42-21,z=positions[i+2]=(positions[i+2]+63-v*f.z*dt)%42-21;
   const y=positions[i+1]=(positions[i+1]+17-dt*19)%17;
   positions[i+3]=x+.04+f.x*v*.018;positions[i+4]=y+.43;positions[i+5]=z+f.z*v*.018;
  }attr.needsUpdate=true;
 };
}
