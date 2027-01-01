import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2022', chunkSizeWarningLimit: 900 },
  // Arena previews and LAN devices must both resolve the dev server.
  server: { host: '0.0.0.0', port: 5173, strictPort: false, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  plugins: [{ name: 'circuit-detail', enforce: 'pre', transform(code, id) {
    if (!id.endsWith('/src/world.js')) return;
    const hook = 'scene.add(road);';
    if (!code.includes(hook)) this.error('Circuit mesh hook missing');
    return `import { dressTrack } from './trackside.js';\n` + code.replace(hook, hook + '\n  dressTrack(scene, road, samples, roadH);');
  }}]
});
