#!/usr/bin/env python3
"""Draws the unified Nawy logo into the generated Android project (ADR 0045).

Same mark as public/icons/icon.svg and nawy-dev/nawy brand/SPEC.md: the
white noon grid (3x3, six lit cells) on black. Needs Pillow. Usage:
make_icons.py <android/app/src/main/res>
"""
import os
import sys

from PIL import Image, ImageDraw

BLACK = "#000000"
CELLS = [(1, 0), (0, 1), (2, 1), (0, 2), (1, 2), (2, 2)]
DENSITY = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def mark(size: int, box: float, color: str, background=None) -> Image.Image:
    """The noon grid drawn so its 3x3 box fills `box` of the canvas, centred."""
    scale = 4
    big = size * scale
    img = Image.new("RGBA", (big, big), background or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cell = big * box / 3
    off = big * (1 - box) / 2
    for col, row in CELLS:
        x, y = off + col * cell, off + row * cell
        d.rectangle([x, y, x + cell - 1, y + cell - 1], fill=color)
    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, res: str, folder: str, name: str) -> None:
    os.makedirs(os.path.join(res, folder), exist_ok=True)
    img.save(os.path.join(res, folder, name))


def main(res: str) -> None:
    for folder in os.listdir(res):
        for name in os.listdir(os.path.join(res, folder)):
            if name.startswith("ic_launcher"):
                os.remove(os.path.join(res, folder, name))
    for dens, mult in DENSITY.items():
        legacy = round(48 * mult)
        full = round(108 * mult)
        base = mark(legacy, 0.62, "white", BLACK)
        rounded = Image.new("RGBA", (legacy, legacy), (0, 0, 0, 0))
        mask = Image.new("L", (legacy, legacy), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, legacy - 1, legacy - 1], legacy // 5, fill=255)
        rounded.paste(base, (0, 0), mask)
        round_mask = Image.new("L", (legacy, legacy), 0)
        ImageDraw.Draw(round_mask).ellipse([0, 0, legacy - 1, legacy - 1], fill=255)
        round_img = Image.new("RGBA", (legacy, legacy), (0, 0, 0, 0))
        round_img.paste(base, (0, 0), round_mask)
        save(rounded, res, f"mipmap-{dens}", "ic_launcher.png")
        save(round_img, res, f"mipmap-{dens}", "ic_launcher_round.png")
        # Adaptive layers: the system shows the middle 72 of 108, so the mark stays inside 60%.
        save(mark(full, 0.5, "white"), res, f"mipmap-{dens}", "ic_launcher_foreground.png")
        save(mark(full, 0.5, "black"), res, f"mipmap-{dens}", "ic_launcher_monochrome.png")
        small = round(24 * mult)
        save(mark(small, 0.9, "white"), res, f"drawable-{dens}", "ic_stat_nawy.png")
    os.makedirs(os.path.join(res, "mipmap-anydpi-v26"), exist_ok=True)
    adaptive = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/ic_launcher_background"/>\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>\n'
        "</adaptive-icon>\n"
    )
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(res, "mipmap-anydpi-v26", name), "w", encoding="utf-8") as f:
            f.write(adaptive)
    os.makedirs(os.path.join(res, "values"), exist_ok=True)
    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
        f.write(
            '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
            f'    <color name="ic_launcher_background">{BLACK}</color>\n</resources>\n'
        )
    print("icons written")


if __name__ == "__main__":
    main(sys.argv[1])
