import * as T from 'three';

async function surface(material) {
  let grain = i => {
    const x = Math.imul(i ^ (i >>> 16), 2654435761);
    return (x ^ (x >>> 13)) & 255;
  };
  const wasm = import.meta.glob('/public/grain.wasm', { query: '?url', import: 'default' });
  try {
    if (Object.keys(wasm).length) {
      const res = await fetch(import.meta.env.BASE_URL + 'grain.wasm');
      const { instance } = await WebAssembly.instantiate(await res.arrayBuffer());
      grain = instance.exports.grain;
    }
  } catch (err) { console.warn('Using JS road texture', err); }
  const n = 512, data = new Uint8Array(n*n*4);
  for (let i=0; i<n*n; i++) {
    const x = (i%n)%256;
    const wear = Math.exp(-(((Math.abs(x-128)-43)/15)**2));
    const g = grain(i);
    data[4*i] = g;
    data[4*i+1] = 186 + g*.24 - 70*wear;
    data[4*i+2] = 0;
    data[4*i+3] = 255;
  }
  const map = new T.DataTexture(data,n,n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  Object.assign(material,{roughnessMap:map,roughness:1,bumpMap:map,bumpScale:.012,needsUpdate:true});
}

export function detailCircuit(scene,road,samples) {
  surface(road.material);
  const gate = new T.Group();
  gate.position.copy(samples[0]);
  const dir = samples[1].clone().sub(samples[0]);
  gate.rotation.y = Math.atan2(dir.x,dir.z);
  const steel = new T.MeshStandardMaterial({color:0x293342,metalness:.72,roughness:.34});
  const amber = new T.MeshStandardMaterial({color:0xffac19,emissive:0xff6500,emissiveIntensity:2});
  function box(x,y,z,w,h,d,mat) {
    const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z); mesh.castShadow = true; gate.add(mesh);
  }
  for (const side of [-1,1]) {
    box(side*9,3,0,.42,6,.65,steel);
    for(let j=0;j<4;j++) box(side*9,1+j*.65,0,.45,.26,.68,amber);
  }
  box(0,6,0,18.5,1.6,.75,steel);
  box(0,5.2,0,18.5,.07,.8,amber);
  const canvas = document.createElement('canvas'); canvas.width=2048; canvas.height=160;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#101824'; ctx.fillRect(0,0,2048,160);
  ctx.fillStyle='white'; ctx.textAlign='center'; ctx.font='italic bold 110px sans-serif';
  ctx.fillText('ZONDERTECH   /   RACING',1024,120,1630);
  for(let x=0;x<5;x++) for(let y=0;y<4;y++) if((x+y)%2===0) {
    ctx.fillRect(x*40,y*40,40,40); ctx.fillRect(1848+x*40,y*40,40,40);
  }
  const sign = new T.CanvasTexture(canvas); sign.colorSpace=T.SRGBColorSpace;
  const face = new T.MeshBasicMaterial({map:sign});
  for(const side of [-1,1]) {
    const panel=new T.Mesh(new T.PlaneGeometry(18.4,1.45),face);
    panel.position.set(0,6,side*.38); panel.rotation.y=side===1?0:Math.PI; gate.add(panel);
  }
  scene.add(gate);
}
