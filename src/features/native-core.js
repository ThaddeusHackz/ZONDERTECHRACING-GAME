import { loadNativeKernel, pacejka } from '../core/kernel.js';
import { setTyreKernel } from '../vehicle.js';

/*
  Native physics core.
  Starts on the JavaScript reference curve (deterministic and testable), then
  upgrades to wasm when `public/vehicle_core.wasm` is present — the same C ABI is
  produced by either native/vehicle_core.cpp (clang) or native/vehicle_core.rs
  (rustc). Nothing breaks if the toolchain was never run: the game just reports
  JS. See scripts/build-native.sh and docs/COASTAL.md.
  Order -10 so the kernel is in place before the first physics step.
*/
export const order = -10;

export function install(ctx) {
  setTyreKernel(pacejka);
  ctx.native = ctx.native || 'js';
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  loadNativeKernel('./vehicle_core.wasm', controller?.signal).then((kernel) => {
    if (!kernel) return;
    setTyreKernel(kernel.tyre);
    ctx.native = kernel.source;
    ctx.toast?.('NATIVE CORE ONLINE · WASM TYRE MODEL', 'good');
  }).catch(() => { /* JS kernel stays active. */ });
}
