import {motorwayRoute,corridor} from './motorway.js';
import * as T from 'three';
import {dressTrack} from './trackside.js';
export function route(){
 const curve=new T.CatmullRomCurve3([[120,0],[120,95],[104,167],[48,205],[-50,195],[-115,140],[-95,45],[-133,-50],[-102,-158],[-18,-202],[84,-178],[120,-100]].map(([x,z])=>new T.Vector3(x,0,z)),true);
 curve.arcLengthDivisions=2400;
 return curve;
}
export function harbour(scene,motorway=false){
 const curve=motorway?motorwayRoute():route(), samples=curve.getSpacedPoints(800), verts=[],uv=[],idx=[];
 const parts=[], amber=0xff9c22,steel=0x243447,white=0xe6ecdf;
 function box(x,y,z,w,h,d,c,a=0){const m=new T.Matrix4().makeRotationY(a).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);parts.push([m,new T.Color(c)])}
 samples.forEach((p,i)=>{
  const t=curve.getTangentAt(i/800),a=Math.atan2(t.x,t.z);
  for(const side of [-1,1]){
   verts.push(p.x-side*9*t.z,.03,p.z+side*9*t.x);uv.push((1+side)/2,i/8);
   if(!motorway&&i%2===0&&i<800)box(p.x-side*9.7*t.z,.42,p.z+side*9.7*t.x,.5,.84,3.4,i%8?steel:amber,a);
  }
  const j=2*i;if(i<800)idx.push(j,j+2,j+1,j+1,j+2,j+3);
 });
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#393e45';ctx.fillRect(0,0,512,512);ctx.fillStyle='#f8f1ce';for(const x of [13,493])ctx.fillRect(x,0,6,512);ctx.fillStyle='#ffc433';if(motorway){ctx.fillStyle='#ffffff';for(const x of [170,340])ctx.fillRect(x,0,5,92)}else ctx.fillRect(253,0,6,164);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapT=T.RepeatWrapping;map.anisotropy=8;
 const road=new T.Mesh(g,new T.MeshStandardMaterial({map}));road.receiveShadow=true;scene.add(road);dressTrack(scene,road,samples,()=>0);
 if(motorway)corridor(box,curve);else{
 box(-148,-2,0,600,4,535,0x858480);
 const sea=new T.Mesh(new T.PlaneGeometry(3400,3400),new T.MeshPhysicalMaterial({color:0x076784,roughness:.21,metalness:.28}));sea.rotation.x=-Math.PI/2;sea.position.y=-1.8;scene.add(sea);
 const colors=[0xc24423,0x146b79,0x234792,0xe7a632,white];
 function stack(x,y,z,n,k){for(let l=0;l<n;l++){
  const c=colors[(l+k)%5],h=y+1.35+l*2.73;box(x,h,z,2.55,2.68,12,c);
  for(let r=-5;r<=5;r++)box(x+1.29,h,z+r,.08,2.48,.14,c);
  for(const s of [-1,1])box(x+s*.51,h,z-6.04,.07,2.42,.08,white);
 }}
 for(let i=0;i<19;i++){stack(99,0,i*12.4-115,2+i%3,i);stack(80,0,i*12.4-115,4,i+2);stack(-57,0,i*12.4-115,1+i%4,i+1)}
 for(const z of [-83,0,83]){
  box(4,6,z,72,12,55,0xadb6b4);box(4,12,z,75,1,58,steel);
  for(let j=-2;j<=2;j++)box(40.1,4,z+j*10,.2,8,8,steel);
  for(const x of [136,149])for(const s of [-6,6]){box(x,14,z+s,1.5,28,1.5,amber);box(x,1,z+s,3,2,5,steel)}
  box(162,28,z,80,2,4,amber);box(143,34,z,2,12,2,amber);box(155,25,z,5,4,4,white);
  for(const s of [-4,4])box(180,21,z+s,.16,14,.16,steel);stack(180,11.5,z,1,1);
 }
 box(181,1,0,29,6,182,0x953d31);box(181,5,0,29,4,183,steel);box(181,13,76,23,13,16,white);box(181,18,76,24,2,17,steel);
 for(let j=0;j<11;j++)for(let k=0;k<4;k++)stack(170+k*3,7,-75+j*13,2+j%3,j+k);
 }
 for(let j=0;j<16;j++)box(111.56+j*1.125,.047,0,1.125,.016,.9,j%2?white:steel);
 for(const [i,text] of motorway?[[45,'N1    TEMA   ↑'],[195,'COMMUNITY 18   ↗'],[345,'ACCRA    ↑'],[520,'SPINTEX   ↗'],[693,'TETTEH QUARSHIE   ↑']]:[[48,'TEMA  •  PORT GATE  01'],[246,'COMMUNITY  1'],[478,'ACCRA  /  N1'],[685,'TEMA  •  QUAYSIDE']]){
  const p=samples[i],t=curve.getTangentAt(i/800),a=Math.atan2(t.x,t.z);
  const c=document.createElement('canvas');c.width=768;c.height=144;const b=c.getContext('2d');b.fillStyle='#005541';b.fillRect(0,0,768,144);b.font='bold 52px sans-serif';b.fillStyle='white';b.fillText(text,35,87);['#ce1126','#fcd116','#006b3f'].forEach((col,j)=>{b.fillStyle=col;b.fillRect(0,121+j*7,768,7)});
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(12,2.25),new T.MeshBasicMaterial({map:tex}));sign.position.set(p.x,6,p.z);sign.rotation.y=a+Math.PI;scene.add(sign);
  box(p.x,7.2,p.z,20,.3,.3,steel,a);for(const s of [-1,1])box(p.x+s*9.7*t.z,3.6,p.z-s*9.7*t.x,.3,7.2,.3,steel);
 }
 const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),parts.length);parts.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)});batch.receiveShadow=batch.castShadow=true;scene.add(batch);
 return {motorway,curve,samples,road,heightAt:()=>.04,spawn:{pos:new T.Vector3(120,.04,0),heading:0},checkpoints:{lap:0,lapTime:0,best:null}};
}
