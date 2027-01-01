// ZonderTech Racing — native vehicle kernel.
// Same Pacejka-lite curve the JavaScript runtime uses, compiled to wasm32 for
// the 120 Hz fixed physics step. Freestanding: no libc, no allocations.
//
//   clang++ --target=wasm32 -O3 -nostdlib -Wl,--no-entry -Wl,--export-all \
//           native/vehicle_core.cpp -o public/vehicle_core.wasm
//
// Exported ABI (all f64):
//   zt_tyre(slip, peak)                  normalised lateral/longitudinal grip, -1..1
//   zt_suspension(compression, velocity, k, c)  spring + damper force in newtons
//   zt_downforce(speed, coefficient)     aerodynamic load in newtons
//   zt_version()                         kernel ABI version (i32)

extern "C" {

// atan: polynomial approximation, |error| < 2e-7 over the used range.
static inline double zt_atan(double x) {
  const double ax = x < 0.0 ? -x : x;
  double r;
  if (ax > 1.0) { r = 1.5707963267948966 - zt_atan(1.0 / ax); return x < 0.0 ? -r : r; }
  const double x2 = x * x;
  r = x * (0.9999993329 + x2 * (-0.3332985605 + x2 * (0.1994653599 + x2 * (-0.1390853351 +
      x2 * (0.0964200441 + x2 * (-0.0559086141 + x2 * 0.0218612288))))));
  return r;
}

// sin on [-pi/4, pi/4] with range reduction.
static inline double zt_sin(double x) {
  const double pi = 3.141592653589793, tau = 6.283185307179586;
  double k = (x / tau);
  k = (double)((long)(k + (k < 0.0 ? -0.5 : 0.5)));
  x -= k * tau;
  if (x > 1.5707963267948966) x = pi - x;
  else if (x < -1.5707963267948966) x = -pi - x;
  const double x2 = x * x;
  return x * (1.0 - x2 / 6.0 * (1.0 - x2 / 20.0 * (1.0 - x2 / 42.0 * (1.0 - x2 / 72.0))));
}

// Pacejka-lite magic formula. Mirrors tyre() in src/vehicle.js and src/core/kernel.js.
double zt_tyre(double slip, double peak) {
  if (peak < 0.05) peak = 0.05;
  const double B = 10.0 / peak, C = 1.5, E = 0.95;
  const double bx = B * slip;
  return zt_sin(C * zt_atan(bx - E * (bx - zt_atan(bx))));
}

double zt_suspension(double compression, double velocity, double k, double c) {
  return compression * k + velocity * c;
}

double zt_downforce(double speed, double coefficient) {
  return 0.5 * 1.225 * coefficient * speed * speed;
}

int zt_version() { return 1; }

}
