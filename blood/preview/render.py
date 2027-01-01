"""Rasterizes the triangle list printed by `blood run` in this package into PNG files.

Usage: blood run | python3 render.py OUT_DIR
Input: `FRAME name width height` headers, then `x1 y1 x2 y2 x3 y3 r g b` lines (already sorted back to front).
Standard library only.
"""
import os
import struct
import sys
import zlib

BACKGROUND = (30, 35, 41)


def fill_triangle(pixels, w, h, a, b, c, colour):
    (x1, y1), (x2, y2), (x3, y3) = a, b, c
    minx = max(0, int(min(x1, x2, x3)))
    maxx = min(w - 1, int(max(x1, x2, x3)) + 1)
    miny = max(0, int(min(y1, y2, y3)))
    maxy = min(h - 1, int(max(y1, y2, y3)) + 1)
    den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3)
    if abs(den) < 1e-12:
        return
    for py in range(miny, maxy + 1):
        cy = py + 0.5
        row = pixels[py]
        for px in range(minx, maxx + 1):
            cx = px + 0.5
            l1 = ((y2 - y3) * (cx - x3) + (x3 - x2) * (cy - y3)) / den
            l2 = ((y3 - y1) * (cx - x3) + (x1 - x3) * (cy - y3)) / den
            l3 = 1.0 - l1 - l2
            if l1 >= -1e-9 and l2 >= -1e-9 and l3 >= -1e-9:
                row[px] = colour


def write_png(path, w, h, pixels):
    raw = bytearray()
    for row in pixels:
        raw.append(0)
        for r, g, b in row:
            raw.extend((r, g, b))

    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    frame = None
    pixels = None
    for line in sys.stdin:
        parts = line.split()
        if not parts:
            continue
        if parts[0] == "FRAME":
            if frame is not None:
                write_png(os.path.join(out_dir, frame[0] + ".png"), frame[1], frame[2], pixels)
            name, w, h = parts[1], int(float(parts[2])), int(float(parts[3]))
            frame = (name, w, h)
            pixels = [[BACKGROUND] * w for _ in range(h)]
            continue
        v = [float(x) for x in parts]
        a, b, c = (v[0], v[1]), (v[2], v[3]), (v[4], v[5])
        fill_triangle(pixels, frame[1], frame[2], a, b, c, (int(v[6]), int(v[7]), int(v[8])))
    if frame is not None:
        write_png(os.path.join(out_dir, frame[0] + ".png"), frame[1], frame[2], pixels)


if __name__ == "__main__":
    main()
