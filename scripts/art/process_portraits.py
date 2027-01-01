#!/usr/bin/env python3
"""Slice, matte (#808080 -> transparent), normalize, and export Nano Banana portraits & backdrops to WebP."""
from __future__ import annotations

import json
import sys
from collections import deque
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
PORTRAIT_DIR = PUBLIC / "assets" / "portraits"
BACKDROP_DIR = PUBLIC / "assets" / "battle" / "backdrops"
MANIFEST_PATH = PUBLIC / "assets" / "manifest.json"


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text("utf-8"))
    return {
        "version": 1,
        "overworldAtlases": {},
        "battleBackdrops": {},
        "battleTerrain": {},
        "overworldSprites": {},
        "battleSprites": {},
        "portraits": {},
        "sbreaks": {},
    }


def save_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")


def remove_gray_matte(img: Image.Image) -> Image.Image:
    """Border-seeded neutral-gray flood fill with soft edge feathering & defringe.

    Preserves white Habsburg coats, dark black atillas, skin tones, and red/white/green kokárdas!
    """
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    h, w, _ = rgba.shape
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]

    # Sample border median color as the exact studio gray matte (typically ~135..170 neutral gray)
    border = np.concatenate([rgba[0, :, :3], rgba[-1, :, :3], rgba[:, 0, :3], rgba[:, -1, :3]], axis=0)
    # Keep only low-saturation pixels when estimating background
    sat_border = border.max(axis=1) - border.min(axis=1)
    neutral_border = border[sat_border < 22]
    bg = np.median(neutral_border if len(neutral_border) > 10 else border, axis=0)

    # Color distance & chroma neutrality
    dist = np.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    is_bg_candidate = (dist < 30.0) & (chroma < 20.0)

    # Border-seeded flood fill so interior neutral grays (eyes, collars, white buttons) are untouched!
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if is_bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_candidate[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and not visited[cy - 1, cx] and is_bg_candidate[cy - 1, cx]:
            visited[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not visited[cy + 1, cx] and is_bg_candidate[cy + 1, cx]:
            visited[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and not visited[cy, cx - 1] and is_bg_candidate[cy, cx - 1]:
            visited[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not visited[cy, cx + 1] and is_bg_candidate[cy, cx + 1]:
            visited[cy, cx + 1] = True
            q.append((cy, cx + 1))

    # Build soft alpha mask (1px feather around background edge)
    alpha = np.where(visited, 0.0, 255.0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(radius=0.8))
    soft_alpha = np.array(alpha_img, dtype=np.float32)

    # Also fade slightly semi-neutral fringe pixels touching the background
    near_bg = (soft_alpha > 0) & (soft_alpha < 245) & (dist < 42.0) & (chroma < 26.0)
    fade = np.clip((dist - 16.0) / 26.0, 0.0, 1.0)
    soft_alpha = np.where(near_bg, soft_alpha * fade, soft_alpha)

    # Subtle defringe: pull edge pixels slightly away from bg color toward subject
    fringe = (soft_alpha > 10) & (soft_alpha < 220)
    if np.any(fringe):
        a = np.clip(soft_alpha[fringe] / 255.0, 0.25, 1.0)[..., None]
        rgba[fringe, :3] = np.clip((rgba[fringe, :3] - (1.0 - a) * bg) / a, 0.0, 255.0)

    rgba[..., 3] = np.clip(soft_alpha, 0.0, 255.0)
    return Image.fromarray(rgba.astype(np.uint8), mode="RGBA")


def crop_and_fit(cell: Image.Image, target_w: int = 384, target_h: int = 448) -> Image.Image:
    """Trim divider artifacts, remove gray matte, center bust aligned to bottom edge."""
    matted = remove_gray_matte(cell)
    # Trim thin empty border at top/left/right while keeping bottom anchored
    bbox = matted.getbbox()
    if bbox:
        # Leave small headroom so hair/hats never clip
        x0, y0, x1, y1 = bbox
        x0 = max(0, x0 - 6)
        y0 = max(0, y0 - 8)
        x1 = min(matted.width, x1 + 6)
        y1 = matted.height  # anchor shoulders cleanly to bottom!
        cropped = matted.crop((x0, y0, x1, y1))
    else:
        cropped = matted

    cw, ch = cropped.size
    # Fill target frame comfortably while keeping full width or height
    scale = min(target_w / cw, target_h / ch)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    px = (target_w - nw) // 2
    py = target_h - nh  # bottom-aligned bust!
    canvas.paste(resized, (px, py), resized)
    return canvas


def save_webp(img: Image.Image, out: Path, quality: int = 85, alpha_quality: int = 95) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "WEBP", quality=quality, alpha_quality=alpha_quality, method=6)


def slice_2x2(path: Path, inset_frac: float = 0.015) -> list[Image.Image]:
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    mw, mh = w // 2, h // 2
    ix, iy = max(6, int(w * inset_frac)), max(6, int(h * inset_frac))
    boxes = [
        (ix, iy, mw - ix, mh - iy),          # TL
        (mw + ix, iy, w - ix, mh - iy),      # TR
        (ix, mh + iy, mw - ix, h - iy),      # BL
        (mw + ix, mh + iy, w - ix, h - iy),  # BR
    ]
    return [img.crop(b) for b in boxes]


def slice_1x2(path: Path, inset_frac: float = 0.015) -> list[Image.Image]:
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    mw = w // 2
    ix, iy = max(6, int(w * inset_frac)), max(6, int(h * inset_frac))
    boxes = [
        (ix, iy, mw - ix, h - iy),
        (mw + ix, iy, w - ix, h - iy),
    ]
    return [img.crop(b) for b in boxes]


def register_portrait(manifest: dict, char_id: str, emotion: str, img: Image.Image) -> None:
    out = PORTRAIT_DIR / f"{char_id}_{emotion}.webp"
    fitted = crop_and_fit(img, 384, 448)
    save_webp(fitted, out, quality=85, alpha_quality=95)
    manifest["portraits"].setdefault(char_id, {})[emotion] = f"./assets/portraits/{out.name}"
    print(f"  portrait: {out.name} ({out.stat().st_size // 1024} KB)")


def register_sbreak(manifest: dict, char_id: str, path: Path) -> None:
    img = Image.open(path).convert("RGB")
    target = (768, 432)
    img = img.resize(target, Image.Resampling.LANCZOS)
    out = PORTRAIT_DIR / f"{char_id}_sbreak.webp"
    save_webp(img, out, quality=86)
    manifest["sbreaks"][char_id] = f"./assets/portraits/{out.name}"
    print(f"  sbreak:   {out.name} ({out.stat().st_size // 1024} KB)")


def register_backdrop(manifest: dict, bg_id: str, path: Path) -> None:
    img = Image.open(path).convert("RGB")
    target = (1024, 576)
    img = img.resize(target, Image.Resampling.LANCZOS)
    out = BACKDROP_DIR / f"{bg_id}.webp"
    save_webp(img, out, quality=84)
    manifest["battleBackdrops"][bg_id] = f"./assets/battle/backdrops/{out.name}"
    print(f"  backdrop: {out.name} ({out.stat().st_size // 1024} KB)")


def process_spec(spec_path: Path) -> None:
    spec = json.loads(spec_path.read_text("utf-8"))
    manifest = load_manifest()

    for item in spec.get("grids2x2", []):
        p = Path(item["path"])
        if not p.exists():
            print(f"SKIP missing: {p}")
            continue
        cells = slice_2x2(p)
        print(f"2x2 {item['path']}:")
        for cell, target in zip(cells, item["targets"]):
            register_portrait(manifest, target["id"], target["emotion"], cell)

    for item in spec.get("diptychs1x2", []):
        p = Path(item["path"])
        if not p.exists():
            print(f"SKIP missing: {p}")
            continue
        cells = slice_1x2(p)
        print(f"1x2 {item['path']}:")
        for cell, target in zip(cells, item["targets"]):
            register_portrait(manifest, target["id"], target["emotion"], cell)

    for item in spec.get("sbreaks", []):
        p = Path(item["path"])
        if not p.exists():
            print(f"SKIP missing: {p}")
            continue
        register_sbreak(manifest, item["id"], p)

    for item in spec.get("backdrops", []):
        p = Path(item["path"])
        if not p.exists():
            print(f"SKIP missing: {p}")
            continue
        register_backdrop(manifest, item["id"], p)

    save_manifest(manifest)
    print("Manifest updated:", MANIFEST_PATH)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: process_portraits.py <spec.json>")
        sys.exit(1)
    process_spec(Path(sys.argv[1]))
