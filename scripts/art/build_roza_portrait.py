#!/usr/bin/env python3
"""Create Laborfalvi Róza's single historical 1848 portrait WebP from Miklós Barabás's PD lithograph."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "scripts" / "art" / "_tmp_roza" / "barabas_1848.jpg"
TMP_DIR = ROOT / "scripts" / "art" / "_tmp_roza"
OUT = ROOT / "public" / "assets" / "portraits" / "roza_neutral.webp"
MANIFEST_PATH = ROOT / "public" / "assets" / "manifest.json"


def main() -> None:
    if not SRC.exists():
        raise FileNotFoundError(f"Missing source portrait: {SRC}")

    img = Image.open(SRC).convert("RGB")
    w, h = img.size
    print(f"Source barabas_1848.jpg: {w}x{h}")

    # Tight chest-up bust crop matching 384x448 (6:7) aspect ratio centered on Róza's face & shoulders
    # In barabas_1848.jpg, head is near top-center-left (~x=0.49, y=0.03..0.28), shoulders ~y=0.33..0.52
    crop_w = int(w * 0.72)
    crop_h = int(crop_w * (448 / 384))
    cx = int(w * 0.49)
    x0 = max(0, cx - crop_w // 2)
    x1 = min(w, x0 + crop_w)
    y0 = 0
    y1 = min(h, y0 + crop_h)
    bust = img.crop((x0, y0, x1, y1)).resize((384, 448), Image.Resampling.LANCZOS)

    # Warm Biedermeier sepia-cream lithograph grading matching our parchment/mahogany UI
    bust = ImageEnhance.Contrast(bust).enhance(1.16)
    bust = bust.filter(ImageFilter.UnsharpMask(radius=0.9, percent=60, threshold=3))

    arr = np.array(bust, dtype=np.float32) / 255.0
    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]

    # Split-tone: dark burgundy-sepia ink shadows (#28181A) -> warm parchment cream highlights (#F6ECD8)
    shadow = np.array([0.16, 0.09, 0.10], dtype=np.float32)
    mid = np.array([0.62, 0.48, 0.43], dtype=np.float32)
    hi = np.array([0.96, 0.92, 0.84], dtype=np.float32)
    t = np.clip(lum, 0.0, 1.0)[..., None]
    graded = np.where(t < 0.55, shadow + (t / 0.55) * (mid - shadow), mid + ((t - 0.55) / 0.45) * (hi - mid))

    # Subtle radial antique vignette around portrait edges for seamless frame integration
    yy, xx = np.mgrid[0:448, 0:384].astype(np.float32)
    dx = (xx - 192.0) / 215.0
    dy = (yy - 205.0) / 260.0
    r2 = dx * dx + dy * dy
    vig = np.clip(1.0 - np.maximum(0.0, r2 - 0.45) * 0.55, 0.45, 1.0)[..., None]
    graded *= vig

    # Paint a subtle red-white-green tricolor kokárda pin on her left bodice (viewer's right side of chest)
    out_img = Image.fromarray(np.clip(graded * 255.0, 0, 255).astype(np.uint8), "RGB")
    d = ImageDraw.Draw(out_img)
    kx, ky = 232, 372
    d.polygon([(kx - 6, ky + 4), (kx - 14, ky + 28), (kx - 4, ky + 24), (kx, ky + 28), (kx, ky + 4)], fill="#A92622", outline="#261D18")
    d.polygon([(kx + 6, ky + 4), (kx + 14, ky + 28), (kx + 4, ky + 24), (kx, ky + 28), (kx, ky + 4)], fill="#3B6345", outline="#261D18")
    d.ellipse((kx - 13, ky - 13, kx + 13, ky + 13), fill="#B82B3B", outline="#261D18", width=2)
    d.ellipse((kx - 8, ky - 8, kx + 8, ky + 8), fill="#F2EAD8")
    d.ellipse((kx - 4, ky - 4, kx + 4, ky + 4), fill="#3F6949")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(OUT, "WEBP", quality=86, method=6)
    print(f"Saved {OUT} ({OUT.stat().st_size // 1024} KB)")

    manifest = json.loads(MANIFEST_PATH.read_text("utf-8")) if MANIFEST_PATH.exists() else {"version": 1}
    manifest.setdefault("portraits", {})["roza"] = {"neutral": "./assets/portraits/roza_neutral.webp"}
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print("Registered roza.neutral in manifest.json")

    if TMP_DIR.exists():
        shutil.rmtree(TMP_DIR)
        print("Cleaned up", TMP_DIR)


if __name__ == "__main__":
    main()
