import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { outDir: 'dist', target: 'es2022' },
  plugins: [{ name: 'circuit-detail', enforce: 'pre', transform(code,id) {
    if (!id.endsWith('/src/world.js')) return;
    const hook = 'scene.add(road);';
    if (!code.includes(hook)) this.error('Circuit mesh hook missing');
    return `import { detailCircuit } from './circuit.js';\n` + code.replace(hook, hook + '\n  detailCircuit(scene, road, samples);');
  }}]
});
