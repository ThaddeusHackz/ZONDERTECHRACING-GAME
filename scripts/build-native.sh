#!/usr/bin/env bash
# Build the native vehicle kernel to public/vehicle_core.wasm.
# Either toolchain works — the runtime only needs the zt_* exports.
#   bash scripts/build-native.sh cpp   # clang (recommended)
#   bash scripts/build-native.sh rust  # rustc
#   bash scripts/build-native.sh       # try both, keep whichever succeeds
set -euo pipefail
cd "$(dirname "$0")/.."
which_kind="${1:-auto}"

build_cpp() {
  command -v clang++ >/dev/null || { echo "clang++ not found"; return 1; }
  clang++ --target=wasm32 -O3 -nostdlib -Wl,--no-entry -Wl,--export-all \
    native/vehicle_core.cpp -o public/vehicle_core.wasm
  echo "built public/vehicle_core.wasm (C++)"
}

build_rust() {
  command -v rustc >/dev/null || { echo "rustc not found"; return 1; }
  rustc --target wasm32-unknown-unknown --crate-type cdylib -O \
    native/vehicle_core.rs -o public/vehicle_core.wasm
  echo "built public/vehicle_core.wasm (Rust)"
}

case "$which_kind" in
  cpp) build_cpp ;;
  rust) build_rust ;;
  *) build_cpp || build_rust || echo "No wasm toolchain found — the JS kernel stays active." ;;
esac
