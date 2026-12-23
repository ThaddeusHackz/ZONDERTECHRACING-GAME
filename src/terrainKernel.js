// Optional C++/WebAssembly terrain backend. The world builder falls back to
// src/terrainMath.js when the public WASM artifact is absent or unsupported.
export async function loadTerrainKernel(url = '/terrain.wasm') {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const imports = { math: { sin: Math.sin, cos: Math.cos } };
    let result;
    try {
      result = await WebAssembly.instantiateStreaming(response.clone(), imports);
    } catch {
      result = await WebAssembly.instantiate(await response.arrayBuffer(), imports);
    }
    const { exports } = result.instance;
    return {
      setRoadSamples(points) {
        if (points.length > 512) throw new RangeError('Terrain WASM supports at most 512 road samples');
        const view = new Float64Array(exports.memory.buffer, exports.road_buffer(), points.length * 2);
        for (let i = 0; i < points.length; i++) {
          view[i * 2] = points[i].x;
          view[i * 2 + 1] = points[i].z;
        }
        exports.set_road_count(points.length);
      },
      heightAt(x, z) { return exports.height_at(x, z); },
    };
  } catch (error) {
    console.warn('Terrain WASM unavailable; using JavaScript terrain math.', error);
    return null;
  }
}
