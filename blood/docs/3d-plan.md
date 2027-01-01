# 3D scene plan (Blood port)

Status: Option A chosen. Slice 1 done (camera, projection, painter's sort, tests in `blood/model`). Slice 2 done in code: the car from fleet dimensions (`car3d.blood`, tests) and a chase-camera view in the window, split over canvases. Slice 3 (straight road) was replaced by the motorway loop in slice 4. Slice 4: the motorway loop route, arc-length table, road ribbon, and the window now spawns the car on the loop and draws the road within 160 m (`motorway3d.blood`, tests pinned to three.js values). `blood check` passes. The 6 window tests are refused at link time in this sandbox (the `ui` Wayland stub rejects a toolchain header path). The window is not run, and rendering is not verified.

## What the JavaScript game draws

- `src/world.js` (98 lines): terrain and height map, which the driving model reads.
- `src/circuit.js`, `src/motorway.js`, `src/harbour.js`, `src/trackside.js`: road and track geometry and props.
- `src/carMesh.js` (289 lines): procedural car meshes for all 24 vehicles, built from the fleet dimensions.
- `src/atmosphere.js`, `src/signature-motion.js`: sky, lighting and camera motion.
- `src/main.js`: the render loop and the camera follow.

The Blood window currently draws only 2D panels. Nothing in the 3D scene exists yet.

## What the Blood toolkit offers

- `pkg/ui` draws 2D vector shapes, plus flat and Gouraud-shaded triangles through `ui.canvas.Ctx.tri`.
  A canvas holds at most **128 triangles** (`CTX_TRIS`). Extras are dropped and counted. There is no
  depth buffer.
- `pkg/ui` has its own native GPU driver for Linux (wgpu), but it isn't exposed for custom 3D.
- `pkg/gpu` is a service contract with a simulation backend only. Its real drivers live outside the package.
- `pkg/math` provides `Mat4.perspective_rh_zo`, look-at, and the vector and matrix types the projection needs.

## Option A: CPU projection onto `ui` canvases (recommended first)

- Project the world's triangles each frame with `pkg/math`. Sort them back to front (painter's
  algorithm). Draw them with `ui.canvas.Ctx.tri` on several canvases, 128 triangles each.
- No new native code. It runs inside the existing window, and the projection and sort are
  testable in the pure `model` package.
- Limits: no depth buffer, so sorting errors show at overlaps. Flat shading only, no textures.
  Triangle budget is roughly 128 per canvas, so the scene needs about 8 canvases for ~1000 triangles.
  Performance on the CPU is unknown until measured.

## Option B: native GPU renderer (wgpu-native via FFI)

- A new package that calls wgpu-native directly: its own WGSL shaders (`pkg/shader`), a depth
  buffer, textures, and proper lighting.
- Much better visuals, but a large build. It needs surface and swapchain setup, which `ui` currently
  owns, so it would have to share the window. It can't be tested here, since the sandbox has no
  Vulkan and no wgpu-native.

## Suggested slices (Option A)

1. **Done.** Camera, projection and painter's sort in `model/src/scene3d.blood`, with 8 tests. No window yet.
2. **Done in code.** A car drawn from its fleet dimensions (boxes for body, wheels), on canvases in the window.
3. **Done in code, then replaced in 4c.** A straight road strip. The window now uses the motorway loop instead.
4. World props, atmosphere and the remaining JS scene parts, one slice at a time.
   - **4a. Done in code.** Motorway loop centreline (`motorway3d.blood`): the 14 control points and the closed centripetal spline, ported from three.js `getPoint`. Tests pin values from three.js. Not yet used by the window.
   - **4b. Done in code.** Arc-length table (`arc_table`, `point_at`, `tangent_at`, ported from three.js `getLengths`, `getUtoTmapping` and `getTangentAt`) and the 800-segment road ribbon (`ribbon`, `road`). Tests pin three.js values. The road texture (centre dashes) is not ported, so it is flat asphalt.
   - **4c. Done in code.** The window spawns the car at the JavaScript spawn (x = 120, heading 0) on the loop and draws the ribbon within 160 m of the car (`motorway3d.near`). Limits: the car has no walls, so it can drive off the road onto the grass; the per-frame cost is unmeasured; the window is not run here.
   - **4d. Next.** Corridor posts and lamps along the loop (`corridor` in `src/motorway.js`), then the remaining JS scene parts.
- **Preview (no window needed).** `blood/preview` prints the projected scene from the real model code; `blood/preview/render.py` rasterizes it to PNG in `blood/preview/out/`. It shows a chase frame and a top-down overview of the loop. It is not the real window (no UI chrome, no sky), and it is not a test.
- **Camera fix.** `Camera.right` and `Camera.up` were not unit length, so they shrank as pitch steepened. The overview collapsed into a 14-pixel area. They are now normalised, with two regression tests.
   - Then harbour, trackside, circuit, sky and the remaining props.

## Open questions

- Is the flat-shaded painter's-algorithm look acceptable for a first version, or is Option B needed now?
- Which JS scene parts must match for the first release?
