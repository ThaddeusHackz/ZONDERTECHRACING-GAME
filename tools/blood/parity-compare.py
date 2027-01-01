# Compares the Blood and JavaScript driving traces field by field.
# Usage: python3 tools/blood/parity-compare.py blood.txt js.txt
import math, sys

def rows(path):
    out = []
    for line in open(path):
        parts = line.split()
        if len(parts) == 13:
            out.append(parts)
    return out

blood, js = rows(sys.argv[1]), rows(sys.argv[2])
assert len(blood) == len(js) and blood, f"row count differs: blood={len(blood)} js={len(js)}"
worst = 0.0
for b, j in zip(blood, js):
    assert b[0] == j[0] and b[1] == j[1], (b[:2], j[:2])
    for name, x, y in zip(["id", "step", "pos_x", "pos_z", "heading", "vel_x", "vel_y", "gear", "rpm", "nitro", "boost", "pitch", "roll"], b, j):
        if name == "id":
            continue
        xv, yv = float(x), float(y)
        err = abs(xv - yv) / max(1.0, abs(yv))
        worst = max(worst, err)
        if err > 1e-9:
            sys.exit(f"MISMATCH {b[0]} step {b[1]} {name}: blood={x} js={y}")
print(f"OK: {len(blood)} rows match, worst relative error {worst:.3e}")
