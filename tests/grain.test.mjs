import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('Wasm grain matches JS on the entire 512x512 map', async()=>{
  const bytes=await readFile(new URL('../public/grain.wasm',import.meta.url));
  const {instance}=await WebAssembly.instantiate(bytes);
  for(let i=0;i<512*512;i++) {
    const x=Math.imul(i^(i>>>16),2654435761);
    assert.equal(instance.exports.grain(i),(x^(x>>>13))&255);
  }
});
