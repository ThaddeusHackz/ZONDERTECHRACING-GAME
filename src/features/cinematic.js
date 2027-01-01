import * as T from 'three';

/*
  Camera language for the coastal run.
   • a 4-second launch swoop over the breakwater into the chase position
   • handheld sway + impact shake layered on top of the game camera
   • photo mode (P): pause the sim, orbit and zoom the frozen frame
   • letterbox + title card on the start lights
  Order 30 — the free camera must win over the built-in chase camera.
*/
export const order = 30;

export function install(ctx) {
  const { camera, reducedMotion } = ctx;
  const cinema = document.getElementById('cinema');
  const flashScreen = document.getElementById('flash-screen');
  const shake = { t: 0, punch: 0 };
  let intro = 0;
  let photo = false;
  const photoCam = { yaw: 0.6, pitch: 0.28, dist: 12, target: new T.Vector3() };
  const look = new T.Vector3();
  const desired = new T.Vector3();
  const pointer = { down: false, x: 0, y: 0 };

  const canShake = () => !reducedMotion?.matches && (ctx.options?.shake ?? true);

  ctx.on('start', () => {
    // photo-matched stages run their own countdown swoop (stage-look.js)
    intro = ctx.world?.cinematic ? 0 : 3.6;
    if (intro) cinema.classList.add('on');
    flashScreen.classList.add('on');
    setTimeout(() => flashScreen.classList.remove('on'), 130);
    setTimeout(() => cinema.classList.remove('on'), 4200);
    ctx.camMode = 0;
  });
  ctx.on('restart', () => { intro = 0; cinema.classList.remove('on'); });

  ctx.on('impact', (power) => {
    if (!canShake()) return;
    shake.punch = Math.min(1.3, shake.punch + power * 0.85);
  });

  function setPhoto(next) {
    photo = next;
    ctx.camMode = next ? 3 : 0;
    if (next) {
      photoCam.target.copy(ctx.vehicle.pos);
      photoCam.yaw = ctx.vehicle.heading + Math.PI;
      ctx.paused = true;
      ctx.toast?.('PHOTO MODE · DRAG TO ORBIT · SCROLL TO ZOOM · P TO EXIT', 'good');
    } else {
      ctx.paused = false;
    }
  }

  addEventListener('keydown', (e) => {
    if (e.code === 'KeyP') { e.preventDefault(); const r = document.getElementById('results'); if (r && !r.hidden) return; setPhoto(!photo); }
    if (e.code === 'BracketLeft' && photo) photoCam.dist = Math.max(4, photoCam.dist - 2);
    if (e.code === 'BracketRight' && photo) photoCam.dist = Math.min(60, photoCam.dist + 2);
  });
  addEventListener('wheel', (e) => {
    if (!photo) return;
    photoCam.dist = T.MathUtils.clamp(photoCam.dist + Math.sign(e.deltaY) * 1.4, 4, 60);
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (!photo) return; pointer.down = true; pointer.x = e.clientX; pointer.y = e.clientY; });
  addEventListener('pointerup', () => { pointer.down = false; });
  addEventListener('pointermove', (e) => {
    if (!photo || !pointer.down) return;
    photoCam.yaw -= (e.clientX - pointer.x) * 0.006;
    photoCam.pitch = T.MathUtils.clamp(photoCam.pitch + (e.clientY - pointer.y) * 0.004, -0.2, 1.2);
    pointer.x = e.clientX; pointer.y = e.clientY;
  });

  // Free camera wins over every built-in camera mode when it is active.
  ctx.freeCam = (dt) => {
    const v = ctx.vehicle;
    if (photo) {
      const target = v.pos.clone(); target.y += 0.9;
      const dir = new T.Vector3(
        Math.cos(photoCam.pitch) * Math.sin(photoCam.yaw),
        Math.sin(photoCam.pitch),
        Math.cos(photoCam.pitch) * Math.cos(photoCam.yaw));
      camera.position.copy(target).addScaledVector(dir, photoCam.dist);
      camera.lookAt(target);
      camera.fov += (46 - camera.fov) * (1 - Math.exp(-6 * (dt || 0.016)));
      camera.updateProjectionMatrix();
      return true;
    }
    const mode = ctx.camMode;
    if (mode === 4 || mode === 5 || mode === 6) {
      const d = dt || 1 / 60;
      const f = v.forward();
      const eye = new T.Vector3();
      const at = new T.Vector3();
      let fov = 62;
      if (mode === 4) {              // HOOD: bonnet mount, no lag
        eye.copy(v.pos).addScaledVector(f, 0.9); eye.y += 1.26;
        at.copy(v.pos).addScaledVector(f, 26); at.y += 1.05;
        fov = 62;
        camera.position.copy(eye);
      } else if (mode === 5) {       // HYPER LOW: 34 cm off the tarmac
        eye.copy(v.pos).addScaledVector(f, -4.4); eye.y += 0.34;
        at.copy(v.pos).addScaledVector(f, 28); at.y += 0.6;
        fov = 82;
        camera.position.lerp(eye, 1 - Math.exp(-9 * d));
      } else {                       // DRONE: crane shot above the expressway
        eye.copy(v.pos).addScaledVector(f, -17); eye.y += 13;
        at.copy(v.pos).addScaledVector(f, 8); at.y += 0.8;
        fov = 46;
        camera.position.lerp(eye, 1 - Math.exp(-4 * d));
      }
      camera.lookAt(at);
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * d));
      camera.updateProjectionMatrix();
      return true;
    }
    if (intro > 0) {
      intro = Math.max(0, intro - (dt || 0.016));
      const t = 1 - intro / 3.6;
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // start high over the sea wall, sweep down and behind the car
      const side = ctx.world?.frames ? 1 : 1;
      const f = v.forward();
      const start = v.pos.clone()
        .addScaledVector(new T.Vector3(f.z, 0, -f.x), 42 * side)
        .add(new T.Vector3(0, 22, 0))
        .addScaledVector(f, -34);
      const end = v.pos.clone().addScaledVector(f, -8 + ease * 0.5).add(new T.Vector3(0, 2.9, 0));
      camera.position.lerpVectors(start, end, ease);
      // a gentle crane arc across the breakwater
      camera.position.y += Math.sin(ease * Math.PI) * 4;
      look.copy(v.pos).addScaledVector(f, 7 + ease * 6);
      look.y += 1.1;
      camera.lookAt(look);
      camera.fov += ((68 - ease * 12) - camera.fov) * (1 - Math.exp(-4 * (dt || 0.016)));
      camera.updateProjectionMatrix();
      if (intro === 0) cinema.classList.remove('on');
      return true;
    }
    return false;
  };

  /* --------------------------------------------------- handheld + impacts */
  ctx.on('frame', (dt) => {
    if (photo || intro > 0) return;
    if (!canShake()) { shake.punch *= 0.9; return; }
    const drive = ctx.drive || {};
    shake.t += dt;
    shake.punch *= Math.exp(-3.5 * dt);
    const speed = drive.speed ?? 0;
    const amp = 0.004 + speed * 0.02 + (drive.boost ?? 0) * 0.035 + shake.punch * 0.22;
    const t = shake.t;
    camera.position.x += Math.sin(t * 27.3) * amp * 0.55 + Math.sin(t * 11.1) * amp * 0.35;
    camera.position.y += Math.sin(t * 31.7) * amp * 0.4;
    camera.rotateZ(Math.sin(t * 17.3) * amp * 0.055 + (ctx.vehicle?.roll ?? 0) * 0.06);
    if (shake.punch > 0.02) {
      camera.position.x += (Math.random() - 0.5) * shake.punch * 0.16;
      camera.position.y += (Math.random() - 0.5) * shake.punch * 0.12;
    }
  });

  ctx.photoMode = { enter: () => setPhoto(true), exit: () => setPhoto(false), get active() { return photo; } };
  ctx.intro = () => intro;
}
