"""Build the web images from the design assets.

    server/.venv/bin/python tools/optimize_images.py [--src preview/assets] [--out web/public/img]

Each output is resized to the largest size it is ever shown at and re-encoded
as WebP at a quality suited to its role. Sprites keep their alpha. The IP
backdrops are written in two widths so phones download the smaller one.
"""

import argparse
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


# out name: (source name, max width, max height, quality)
# quality None = lossless. Sizes are the most each image is drawn at on a
# 2x screen; the scene art and close-ups are shown up to their full size.
SPEC: dict[str, tuple[str, int | None, int | None, int | None]] = {
    # street
    "house-a.webp": ("house-a.webp", None, None, 82),
    "house-b.webp": ("house-b.webp", None, None, 80),
    "house-c.webp": ("house-c.webp", None, None, 80),
    "conn-ab.webp": ("conn-ab.webp", None, None, 80),
    "conn-bc.webp": ("conn-bc.webp", None, None, 80),
    "conn-ca.webp": ("conn-ca.webp", None, None, 80),
    # door close-ups (zoomed in to full screen, so full size)
    "a-open-patch.webp": ("open-patch.webp", None, None, 86),
    "b-closed-patch.webp": ("b-closed-patch.webp", None, None, 84),
    "b-open-patch.webp": ("b-open-patch.webp", None, None, 84),
    "c-closed-patch.webp": ("c-closed-patch.webp", None, None, 84),
    "c-open-patch.webp": ("c-open-patch.webp", None, None, 84),
    "door-leaf-a.webp": ("door-leaf.webp", None, None, 90),
    "b-leaf-closed.webp": ("b-leaf-closed.webp", None, None, 88),
    "b-leaf-open.webp": ("b-leaf-open.webp", None, None, 88),
    "c-leaf-closed.webp": ("c-leaf-closed.webp", None, None, 88),
    "c-leaf-open.webp": ("c-leaf-open.webp", None, None, 88),
    "b-room.webp": ("b-room.webp", None, None, 85),
    "c-room.webp": ("c-room.webp", None, None, 85),
    # characters
    "a-yellow.webp": ("char-yellow-full.webp", None, None, 90),
    "a-pink.webp": ("char-pink-full.webp", None, None, 90),
    "b-girl.webp": ("b-girl.webp", None, None, 88),
    "b-boy.webp": ("b-boy.webp", None, None, 88),
    "b-baby.webp": ("b-baby.webp", None, None, 88),
    "c-girl.webp": ("c-girl.webp", None, None, 88),
    "c-boy.webp": ("c-boy.webp", None, None, 88),
    # logos: at most 420 × 140 CSS px, so 840 × 280 device px
    "logo-a.webp": ("logo-a.webp", 840, 280, 90),
    "logo-b.webp": ("logo-b.webp", 840, 280, 90),
    "logo-c.webp": ("logo-c.webp", 840, 280, 90),
}

# IP backdrops: one file per width
BACKDROPS = {"ip-a": "ip-a.webp", "ip-b": "ip-b.webp", "ip-c": "ip-c.webp"}
BACKDROP_WIDTHS = (1600, 2560)
BACKDROP_QUALITY = 80


def fit(im: Image.Image, max_w: int | None, max_h: int | None) -> Image.Image:
    w, h = im.size
    k = min(1.0, (max_w or w) / w, (max_h or h) / h)
    if k >= 1:
        return im
    return im.resize((round(w * k), round(h * k)), Image.LANCZOS)


def save(im: Image.Image, path: Path, quality: int | None) -> None:
    """Lossy at `quality`, unless lossless comes out smaller (flat 2D art often does)."""
    lossless = path.with_suffix(".lossless.tmp")
    im.save(lossless, "WEBP", lossless=True, method=6)
    if quality is None:
        lossless.replace(path)
        return
    opts = {"quality": quality, "method": 6}
    if im.mode == "RGBA":
        opts["alpha_quality"] = 95
    im.save(path, "WEBP", **opts)
    if lossless.stat().st_size < path.stat().st_size:
        lossless.replace(path)
    else:
        lossless.unlink()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", type=Path, default=ROOT / "preview" / "assets")
    ap.add_argument("--out", type=Path, default=ROOT / "web" / "public" / "img")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    before = after = 0
    rows = []

    def record(src: Path, dst: Path):
        nonlocal before, after
        b, a = src.stat().st_size, dst.stat().st_size
        rows.append((dst.name, b, a))
        after += a

    for out_name, (src_name, mw, mh, q) in SPEC.items():
        src = args.src / src_name
        im = Image.open(src)
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") and im.getchannel("A").getextrema()[0] < 255 else "RGB") if im.mode != "RGB" else im
        save(fit(im, mw, mh), args.out / out_name, q)
        before += src.stat().st_size
        record(src, args.out / out_name)

    for stem, src_name in BACKDROPS.items():
        src = args.src / src_name
        im = Image.open(src).convert("RGB")
        before += src.stat().st_size
        for w in BACKDROP_WIDTHS:
            dst = args.out / f"{stem}-{w}.webp"
            save(fit(im, w, None), dst, BACKDROP_QUALITY)
            record(src, dst)

    width = max(len(r[0]) for r in rows)
    for name, b, a in rows:
        print(f"{name:<{width}}  {b / 1024:7.1f} KB → {a / 1024:7.1f} KB")
    print(f"\nsources {before / 1024:.0f} KB → output {after / 1024:.0f} KB in {args.out}")


if __name__ == "__main__":
    main()
