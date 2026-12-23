// ZonderTech Racing: terrain kernel.
// Mirrors src/terrainMath.js. Keep the two in sync. tests/terrain.parity.test.mjs
// checks them against each other once public/terrain.wasm is built.
//
// Build (CI runs this via `npm run build:wasm`):
//   clang++ --target=wasm32 -std=c++17 -O3 -nostdlib -fno-exceptions -fno-rtti \
//     -Wl,--no-entry native/terrain.cpp -o public/terrain.wasm

// sin/cos come from the JS host so results match Math.sin and Math.cos exactly.
extern "C" __attribute__((import_module("math"), import_name("sin"))) double host_sin(double x);
extern "C" __attribute__((import_module("math"), import_name("cos"))) double host_cos(double x);

namespace {

constexpr int kMaxRoadPoints = 512;
constexpr int kMaxGridCells = 512 * 512;
constexpr double kCityRadius = 150.0;

// Static buffers live in linear memory. JS writes road points into road_xz
// and reads grid results from grid_out through the exported pointers.
double road_xz[2 * kMaxRoadPoints];
int road_count = 0;
double grid_out[kMaxGridCells];

double smoothstep(double x, double a, double b) {
  if (x <= a) return 0.0;
  if (x >= b) return 1.0;
  double t = (x - a) / (b - a);
  return t * t * (3.0 - 2.0 * t);
}

double lerp(double x, double y, double t) { return (1.0 - t) * x + t * y; }

double hypot2(double x, double z) { return __builtin_sqrt(x * x + z * z); }

double base_noise(double x, double z) {
  return host_sin(x * 0.01) * host_cos(z * 0.013) * 8.0 +
         host_sin(x * 0.031 + z * 0.02) * 3.0;
}

double mountains(double x, double z) {
  double r = hypot2(x, z);
  return smoothstep(r, 750.0, 1150.0) *
         (90.0 + host_sin(x * 0.004) * 40.0 + host_cos(z * 0.006) * 35.0 +
          host_sin((x + z) * 0.02) * 10.0);
}

double city_mask(double x, double z) {
  return 1.0 - smoothstep(hypot2(x, z), kCityRadius, kCityRadius + 40.0);
}

double terrain_h(double x, double z) {
  return lerp(base_noise(x, z) + mountains(x, z), 0.2, city_mask(x, z));
}

double road_h(double x, double z) { return base_noise(x, z) * 0.6; }

double road_dist(double x, double z) {
  double best = 1e300;
  for (int i = 0; i < road_count; ++i) {
    double dx = road_xz[2 * i] - x;
    double dz = road_xz[2 * i + 1] - z;
    double d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return __builtin_sqrt(best);
}

double height_at(double x, double z) {
  return lerp(road_h(x, z), terrain_h(x, z), smoothstep(road_dist(x, z), 8.0, 40.0));
}

}  // namespace

extern "C" {

__attribute__((export_name("road_buffer"))) double* road_buffer() { return road_xz; }

__attribute__((export_name("set_road_count"))) void set_road_count(int n) {
  road_count = n < 0 ? 0 : (n > kMaxRoadPoints ? kMaxRoadPoints : n);
}

__attribute__((export_name("grid_buffer"))) double* grid_buffer() { return grid_out; }

__attribute__((export_name("height_at"))) double height_at_export(double x, double z) {
  return height_at(x, z);
}

// Writes nx * nz heights, row-major (index = iz * nx + ix), into grid_buffer().
__attribute__((export_name("height_grid"))) void height_grid(double x0, double z0, double step, int nx, int nz) {
  if (nx <= 0 || nz <= 0 || nx * nz > kMaxGridCells) return;
  for (int iz = 0; iz < nz; ++iz) {
    for (int ix = 0; ix < nx; ++ix) {
      grid_out[iz * nx + ix] = height_at(x0 + ix * step, z0 + iz * step);
    }
  }
}

}  // extern "C"
