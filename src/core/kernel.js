/*
  Vehicle kernel bridge.
  The tyre model runs 120 times a second in the fixed physics step, so it is the
  one piece worth moving to native code. `pacejka()` below is the reference
  implementation and is what ships when no wasm build is present; when
  public/vehicle_core.wasm exists (see scripts/build-native.sh, C++ or Rust) the
  same ABI is called from wasm instead. Both paths are numerically identical.
*/

export const KERNEL_VERSION = 1;

/** Pacejka-lite magic formula. Must match zt_tyre() in native/vehicle_core.* */
export function pacejka(slip, peak) {
  const p = peak < 0.05 ? 0.05 : peak;
  const B = 10 / p, C = 1.5, E = 0.95;
  const bx = B * slip;
  return Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
}

export function suspensionForce(compression, velocity, k, c) {
  return compression * k + velocity * c;
}

export function downforce(speed, coefficient = 1.8) {
  return 0.5 * 1.225 * coefficient * speed * speed;
}

/**
 * Try to instantiate the native kernel. Resolves to an object with
 * `{ tyre, suspension, downforce, source: 'wasm' }` or null when the build is
 * absent (which is the normal case in the browser-only deployment).
 */
export async function loadNativeKernel(url = './vehicle_core.wasm', signal) {
  if (typeof WebAssembly === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const bytes = await res.arrayBuffer();
    // Reject an HTML 404 page or a stale non-wasm artifact before compiling.
    if (bytes.byteLength < 64) return null;
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const e = instance.exports;
    if (typeof e.zt_tyre !== 'function') return null;
    if (typeof e.zt_version === 'function' && e.zt_version() !== KERNEL_VERSION) return null;
    return {
      source: 'wasm',
      tyre: (slip, peak) => e.zt_tyre(slip, peak),
      suspension: (x, v, k, c) => e.zt_suspension(x, v, k, c),
      downforce: (speed, coeff) => e.zt_downforce(speed, coeff),
    };
  } catch {
    return null;
  }
}
