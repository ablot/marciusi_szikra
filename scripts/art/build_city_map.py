#!/usr/bin/env python3
"""Rotate Gustav Emich's 1850 Plan von Ofen und Pest to true North-Up (Buda=West, Pest=East),
crop around central 1848 landmarks at 1000x720, grade to warm parchment, and export WebP."""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "scripts" / "art" / "_tmp_map" / "pest_buda_1850.jpg"
OUT = ROOT / "public" / "assets" / "maps" / "pest_buda_1848.webp"
GRID_OUT = ROOT / "scripts" / "art" / "_tmp_map" / "grid_check.jpg"


def main() -> None:
    im = Image.open(SRC).convert("RGB")
    # Rotate 90° clockwise so North (Margaret Island) is UP, Buda (Ofen/Festung) is LEFT/WEST, Pest is RIGHT/EAST!
    rot = im.transpose(Image.Transpose.ROTATE_270)
    w, h = rot.size
    print(f"Rotated size: {w}x{h}")

    # Original coords (4248x2856):
    #   After ROTATE_270: new_x = old_h - 1 - old_y, new_y = old_x
    #   Festung (Buda Castle): old_x ~ 720..1800, old_y ~ 2000..2550 -> new_x ~ 300..855, new_y ~ 720..1800
    #   Donau & Kettenbrücke: old_y ~ 1520..1880 -> new_x ~ 975..1335
    #   Innere Stadt (Belváros): old_x ~ 1800..2800, old_y ~ 1300..1800 -> new_x ~ 1055..1555, new_y ~ 1800..2800
    #   Museum & National Theater: old_x ~ 2500..2850, old_y ~ 1000..1500 -> new_x ~ 1355..1855, new_y ~ 2500..2850
    # Pick tight crop covering ALL of Buda Castle (left), Danube & Chain Bridge (center),
    # Innere Stadt, Hatvani/Land-Strasse, National Theater, and Museum (right) at 1000:720 aspect:
    crop_w = 1980
    crop_h = int(crop_w * (720 / 1000))  # 1425
    x0 = 150
    y0 = 1490
    x1 = min(w, x0 + crop_w)
    y1 = min(h, y0 + crop_h)
    if x1 - x0 < crop_w:
        x0 = max(0, x1 - crop_w)
    if y1 - y0 < crop_h:
        y0 = max(0, y1 - crop_h)
    print(f"Crop box: ({x0}, {y0}, {x1}, {y1}) -> {x1-x0}x{y1-y0}")

    cropped = rot.crop((x0, y0, x1, y1)).resize((1000, 720), Image.Resampling.LANCZOS)

    # Warm vintage sepia-parchment Biedermeier grading (softened slightly so SVG pins pop!)
    graded = ImageEnhance.Color(cropped).enhance(0.55)
    graded = ImageEnhance.Contrast(graded).enhance(0.88)
    graded = ImageEnhance.Brightness(graded).enhance(1.04)
    arr = np.array(graded, dtype=np.float32)
    arr[..., 0] = arr[..., 0] * 1.03 + 6
    arr[..., 1] = arr[..., 1] * 0.99 + 2
    arr[..., 2] = arr[..., 2] * 0.89 - 6

    # Gentle parchment vignette at outer border
    yy, xx = np.mgrid[0:720, 0:1000].astype(np.float32)
    dx = (xx - 500.0) / 530.0
    dy = (yy - 360.0) / 390.0
    r2 = dx * dx + dy * dy
    vig = np.clip(1.0 - np.maximum(0.0, r2 - 0.58) * 0.38, 0.68, 1.0)[..., None]
    arr *= vig
    final_img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(OUT, "WEBP", quality=82, method=6)
    print(f"Saved {OUT} ({OUT.stat().st_size // 1024} KB)")

    # Temporary labeled grid for exact landmark coordinate calibration (deleted after inspect)
    g = final_img.copy()
    d = ImageDraw.Draw(g)
    for gx in range(0, 1001, 100):
        d.line([(gx, 0), (gx, 720)], fill=(180, 30, 30), width=1)
        d.text((gx + 3, 4), str(gx), fill=(180, 20, 20))
    for gy in range(0, 721, 100):
        d.line([(0, gy), (1000, gy)], fill=(180, 30, 30), width=1)
        d.text((4, gy + 3), str(gy), fill=(180, 20, 20))
    g.save(GRID_OUT, "JPEG", quality=80)
    print(f"Saved grid preview: {GRID_OUT}")


if __name__ == "__main__":
    main()
