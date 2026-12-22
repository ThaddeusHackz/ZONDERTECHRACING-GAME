// clang++ --target=wasm32 -O3 -nostdlib -Wl,--no-entry -Wl,--export=grain native/grain.cpp -o public/grain.wasm
extern "C" unsigned grain(unsigned i) {
  unsigned x = (i ^ (i >> 16)) * 2654435761u;
  return (x ^ (x >> 13)) & 255u;
}
