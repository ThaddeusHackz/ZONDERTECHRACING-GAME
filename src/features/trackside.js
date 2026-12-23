import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { corners } from '../corners.js';
export function install(ctx) {
  const { scene, world, meeting, low } = ctx;
  if (!world.samples || !meeting) return;
  const pts = world.samples, o = new T.Object3D(), c = new T.Color(), bends = corners(pts);
  const put = (b, lane, y) => { const p = pts[b.i]; o.position.set(p.x + lane * Math.cos(b.a), 0, p.z - lane * Math.sin(b.a)); o.position.y = (world.roadY?.(b.i) ?? world.heightAt(p.x, p.z)) + y; };
  const batch = (geo, mat, list, place) => { if (!list.length) return; const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((b, i) => { place(b, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const col = b.color ?? 0xffffff; m.setColorAt(i, c.set(col)); }); m.castShadow = !low; m.receiveShadow = true; scene.add(m); };

  // Three-high tyre stacks on the outside of each bend.
  const ring = y => new T.TorusGeometry(.33, .15, 6, 12).rotateX(Math.PI / 2).translate(0, y, 0);
  const wall = bends.flatMap(b => [0, .5].map(k => ({ ...b, k, color: (b.i >> 1) % 2 ? 0xd8352a : 0xe9e6df })));
  batch(mergeGeometries([ring(.16), ring(.47), ring(.78)]), new T.MeshStandardMaterial({ roughness: .85 }), wall, b => { put(b, b.outer * 10.45, 0); const q = pts[b.i + 1]; o.position.x += (q.x - pts[b.i].x) * b.k; o.position.z += (q.z - pts[b.i].z) * b.k; o.rotation.set(0, 0, 0); });

  // Chevron boards face oncoming cars and point into the bend.
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#111'; for (let x = 20; x < 256; x += 78) { g.beginPath(); for (const [i, [a, b]] of [[0, 0], [34, 0], [62, 64], [34, 128], [0, 128], [28, 64]].entries()) i ? g.lineTo(x + a, b) : g.moveTo(x + a, b); g.fill(); }
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const boards = bends.filter(b => b.i % 7 === 0);
  // Bends towards +lane need the arrow mirrored when read from the driver's side.
  for (const dir of [-1, 1]) {
    const list = boards.filter(b => b.outer === dir), t = tex.clone(); if (dir === -1) { t.wrapS = T.RepeatWrapping; t.repeat.x = -1; } t.needsUpdate = true;
    batch(new T.PlaneGeometry(2.6, 1.3), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .28, side: T.DoubleSide }), list, b => { put(b, b.outer * 11.7, 1.9); o.rotation.set(0, b.a + Math.PI, 0); });
  }
  batch(new T.CylinderGeometry(.06, .06, 1.4, 6), new T.MeshStandardMaterial({ color: 0x555b63, metalness: .7, roughness: .4 }), boards, b => { put(b, b.outer * 11.7, .6); o.rotation.set(0, 0, 0); });

  // Five start lights: one comes on per step of the countdown, then all go green.
  const a = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z), rig = new T.Group(), y = world.roadY?.(0) ?? 0;
  rig.position.set(pts[0].x, y, pts[0].z); rig.rotation.y = a;
  const dark = new T.MeshStandardMaterial({ color: 0x11151b, roughness: .5 });
  const lamps = Array.from({ length: 5 }, (_, i) => {
    const pod = new T.Mesh(new T.BoxGeometry(.8, .95, .3), dark); pod.position.set((i - 2) * 1.15, 4.65, -.1); rig.add(pod);
    const m = new T.MeshBasicMaterial({ color: 0x220806 }), l = new T.Mesh(new T.CircleGeometry(.29, 20), m); l.position.set((i - 2) * 1.15, 4.65, -.26); l.rotation.y = Math.PI; rig.add(l); return m;
  });
  scene.add(rig);
  const red = new T.Color(6, .35, .2), green = new T.Color(.3, 5, 1.1), off = new T.Color(0x220806);
  ctx.on('frame', () => { const t = meeting.race.time; lamps.forEach((m, i) => m.color.copy(t >= 0 && t < 4 ? green : ctx.running && t < 0 && t > -3 + i * .55 ? red : off)); });
}
