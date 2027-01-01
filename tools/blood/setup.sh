#!/usr/bin/env bash
# Rebuilds the Blood 0.0.28 toolchain used by the Blood port of ZonderTech Racing.
# Usage: tools/blood/setup.sh /path/to/blood-binary
# Everything is installed under $TC (default /tmp/blood-toolchain). Nothing is written into the repo.
set -euo pipefail

BLOOD_BIN_SRC="${1:?usage: setup.sh /path/to/blood-binary}"
TC="${TC:-/tmp/blood-toolchain}"
BLOOD_VERSION=0.0.28
mkdir -p "$TC/bin" "$TC/cc"

# 1. The compiler binary (downloaded from the official release and uploaded by the user).
cp "$BLOOD_BIN_SRC" "$TC/bin/blood"
chmod +x "$TC/bin/blood"

# 2. Blood source tree, used to build the standard library store.
if [ ! -d "$TC/src/blood-$BLOOD_VERSION" ]; then
  mkdir -p "$TC/src"
  curl -fL --retry 3 -o "$TC/src/blood.tar.gz" \
    "https://codeload.github.com/anomalyco/blood/tar.gz/refs/tags/v$BLOOD_VERSION"
  tar xzf "$TC/src/blood.tar.gz" -C "$TC/src"
fi

# 3. A Clang 16+ for the compiler, provided by Zig's bundled Clang.
if [ ! -x "$TC/zigvenv/bin/python" ]; then
  python3 -m venv "$TC/zigvenv"
  "$TC/zigvenv/bin/pip" install -q ziglang
fi
for mode in cc c++; do
  name=$([ "$mode" = cc ] && echo clang || echo clang++)
  cat > "$TC/cc/$name" <<EOF
#!/usr/bin/env python3
import os, sys, subprocess
args = []
prev = ""
def fixtriple(t):
    return t.replace("x86_64-unknown-linux-gnu", "x86_64-linux-gnu").replace("aarch64-unknown-linux-gnu", "aarch64-linux-gnu")
for a in sys.argv[1:]:
    if a == "--":
        prev = a; continue
    b = a
    if prev == "-target": b = fixtriple(a)
    elif a.startswith("--target="): b = "--target=" + fixtriple(a[len("--target="):])
    elif a.startswith("-target="): b = "-target=" + fixtriple(a[len("-target="):])
    for p in ("-mcpu=", "-march=", "-mtune="):
        if b.startswith(p):
            v = b[len(p):]
            if v == "x86": v = "x86_64"
            b = p + v.replace("-", "_")
    if b.startswith("-Wl,"):
        parts = [x for x in b[4:].split(",") if x not in ("--push-state", "--pop-state")]
        if not parts:
            prev = a; continue
        b = "-Wl," + ",".join(parts)
    if b in ("--push-state", "--pop-state"):
        prev = a; continue
    args.append(b)
    prev = a
sys.exit(subprocess.call(["$TC/zigvenv/bin/python", "-m", "ziglang", "$mode"] + args))
EOF
  chmod +x "$TC/cc/$name"
done

export PATH="$TC/cc:$TC/bin:$PATH"
export BLOOD_CC="$TC/cc/clang"

# 4. Standard library store, built from the source tree (sealed store; takes several minutes).
if [ ! -f "$TC/std-store/sysroot.k2" ] && [ ! -d "$TC/std-store/k2-std" ]; then
  rm -rf "$TC/std-store"; mkdir -p "$TC/std-store"
  (cd "$TC/src/blood-$BLOOD_VERSION" && blood build --std-store "$TC/std-store")
fi

echo "Blood toolchain ready:"
echo "  export PATH=$TC/cc:$TC/bin:\$PATH"
echo "  export BLOOD_CC=$TC/cc/clang BLOOD_STD_STORE=$TC/std-store"
