#!/usr/bin/env python3
"""Generate the unified Nawy logo (white noon grid on black) as PNG icons.

Stdlib only, so CI can run it without installing anything. The geometry is
the approved Nawy mark from nawy-dev/nawy brand/SPEC.md: a 3x3 grid, six
lit cells, one colour (white on black). Run from the repo root; it rewrites
the PNG icons listed in OUTPUTS and patches the logo tile inside the OG
cover in place. Safe to run repeatedly: the OG patch always paints the same
black tile, so a second run changes nothing.
"""
import math
import os
import struct
import zlib

PHI = (1 + 5 ** 0.5) / 2
T = 512.0
CELLS = [(1, 0), (0, 1), (2, 1), (0, 2), (1, 2), (2, 2)]
CIRCLE_R = math.sqrt(2.25 + (1.5 - 1 / 3) ** 2)
BLACK = (0, 0, 0, 255)
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)


def mark_rects(width, centre=None):
    c = width / 3
    cx, cy = centre or (T / 2, T / 2)
    x0, y0 = cx - width / 2, cy - width / 2
    return [(x0 + col * c, y0 + row * c, c, c) for col, row in CELLS]


def layout(kind):
    """(mark rects on a 512 canvas, tile shape, tile radius) per icon kind."""
    radius = T / PHI ** 3
    if kind == "any":
        return mark_rects(T / PHI), "round", radius
    if kind == "square":
        return mark_rects(T / PHI), "square", 0
    if kind == "small":
        return mark_rects(T * 0.74), "round", radius * 0.7
    if kind == "maskable":
        c = 0.37 * T / CIRCLE_R
        return mark_rects(3 * c, (T / 2, T / 2 - c / 3)), "square", 0
    if kind == "monochrome":
        c = 0.33 * T / CIRCLE_R
        return mark_rects(3 * c, (T / 2, T / 2 - c / 3)), "none", 0
    raise ValueError(kind)


def in_rounded(x, y, w, h, r):
    if r <= 0:
        return 0 <= x < w and 0 <= y < h
    cx = min(max(x, r), w - r)
    cy = min(max(y, r), h - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def render(kind, size):
    """RGBA rows for one icon, supersampled for clean edges."""
    rects, shape, radius = layout(kind)
    ss = 4 if size <= 256 else 2
    big = size * ss
    scale = big / T
    fg = BLACK if kind == "monochrome" else WHITE
    rows = []
    for by in range(big):
        y = (by + 0.5) / scale
        row = []
        for bx in range(big):
            x = (bx + 0.5) / scale
            px = CLEAR
            if shape == "square" or (shape == "round" and in_rounded(x, y, T, T, radius)):
                px = BLACK
            for rx, ry, rw, rh in rects:
                if rx <= x < rx + rw and ry <= y < ry + rh:
                    px = fg
                    break
            row.append(px)
        rows.append(row)
    # Box-downsample ss x ss blocks.
    out = []
    for y in range(size):
        line = bytearray()
        for x in range(size):
            acc = [0, 0, 0, 0]
            for dy in range(ss):
                for dx in range(ss):
                    p = rows[y * ss + dy][x * ss + dx]
                    # Premultiply so transparent pixels do not darken edges.
                    for i in range(3):
                        acc[i] += p[i] * p[3]
                    acc[3] += p[3]
            a = acc[3]
            if a:
                line += bytes([acc[0] // a, acc[1] // a, acc[2] // a, a // (ss * ss)])
            else:
                line += b"\0\0\0\0"
        out.append(bytes(line))
    return out


def write_png(path, width, height, rows):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(
            ">I", zlib.crc32(tag + data) & 0xFFFFFFFF
        )

    raw = b"".join(b"\0" + row for row in rows)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def read_png(path):
    """Decode an 8-bit PNG (grey/palette/RGB/RGBA) to RGBA rows."""
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", path
    pos, idat, palette, trns = 8, b"", None, None
    width = height = depth = ctype = None
    while pos < len(data):
        (length,) = struct.unpack(">I", data[pos : pos + 4])
        tag, body = data[pos + 4 : pos + 8], data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if tag == b"IHDR":
            width, height, depth, ctype = struct.unpack(">IIBB", body[:10])
        elif tag == b"PLTE":
            palette = [tuple(body[i : i + 3]) for i in range(0, len(body), 3)]
        elif tag == b"tRNS":
            trns = body
        elif tag == b"IDAT":
            idat += body
        elif tag == b"IEND":
            break
    assert depth == 8, (path, depth)
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    raw = zlib.decompress(idat)
    stride = width * channels
    rows, prev, at = [], bytearray(stride), 0
    for _ in range(height):
        ftype = raw[at]
        line = bytearray(raw[at + 1 : at + 1 + stride])
        at += 1 + stride
        for i in range(stride):
            a = line[i - channels] if i >= channels else 0
            b = prev[i]
            c = prev[i - channels] if i >= channels else 0
            if ftype == 1:
                line[i] = (line[i] + a) & 0xFF
            elif ftype == 2:
                line[i] = (line[i] + b) & 0xFF
            elif ftype == 3:
                line[i] = (line[i] + (a + b) // 2) & 0xFF
            elif ftype == 4:
                p, pa, pb, pc = a + b - c, abs(a + b - c - a), abs(a + b - c - b), abs(a + b - c - c)
                pred = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                line[i] = (line[i] + pred) & 0xFF
        rows.append(line)
        prev = line
    out = []
    for line in rows:
        rgba = bytearray()
        for x in range(width):
            px = line[x * channels : (x + 1) * channels]
            if ctype == 6:
                rgba += px
            elif ctype == 2:
                rgba += px + b"\xff"
            elif ctype == 4:
                rgba += bytes([px[0], px[0], px[0], px[1]])
            elif ctype == 0:
                rgba += bytes([px[0], px[0], px[0], 255])
            else:
                r, g, b = palette[px[0]]
                a = trns[px[0]] if trns and px[0] < len(trns) else 255
                rgba += bytes([r, g, b, a])
        out.append(rgba)
    return width, height, out


def patch_og(path, tile, accent):
    """Paint the black logo tile over the old mark in the OG cover.

    tile/accent are (x, y, size, radius) / (x, y, w, h) measured on the
    current 1200x630 cover; the accent bar becomes white.
    """
    width, height, rows = read_png(path)
    tx, ty, ts, tr = tile
    rects = [(tx + x * ts / T, ty + y * ts / T, w * ts / T, h * ts / T)
             for x, y, w, h in mark_rects(T / PHI)]
    ss = 4
    for y in range(ty, ty + ts):
        for x in range(tx, tx + ts):
            hits = 0
            white = 0
            for dy in range(ss):
                for dx in range(ss):
                    px, py = x + (dx + 0.5) / ss, y + (dy + 0.5) / ss
                    if in_rounded(px - tx, py - ty, ts, ts, tr):
                        hits += 1
                        if any(rx <= px < rx + rw and ry <= py < ry + rh
                               for rx, ry, rw, rh in rects):
                            white += 1
            if not hits:
                continue
            i = x * 4
            old = rows[y][i : i + 4]
            # Blend: white cells, then black tile, over the old pixel.
            for ch in range(3):
                v = (white * 255 + (hits - white) * 0) / hits
                rows[y][i + ch] = round(v * hits / (ss * ss) + old[ch] * (1 - hits / (ss * ss)))
            rows[y][i + 3] = 255
    ax, ay, aw, ah = accent
    for y in range(ay, ay + ah):
        for x in range(ax, ax + aw):
            rows[y][x * 4 : x * 4 + 4] = b"\xff\xff\xff\xff"
    write_png(path, width, height, [bytes(r) for r in rows])


# --- per-repo outputs -------------------------------------------------------
OUTPUTS = [('public/icons/icon-192.png', 'any', 192), ('public/icons/icon-512.png', 'any', 512), ('public/icons/icon-maskable-512.png', 'maskable', 512), ('public/icons/apple-touch-icon.png', 'square', 180), ('tools/android/play/store-icon-512.png', 'square', 512)]
OG = ('public/og-cover.png', (80, 155, 320, 60), (1052, 430, 69, 9))


def main():
    for path, kind, size in OUTPUTS:
        write_png(path, size, size, render(kind, size))
        print("wrote", path)
    if OG:
        patch_og(*OG)
        print("patched", OG[0])


if __name__ == "__main__":
    main()
