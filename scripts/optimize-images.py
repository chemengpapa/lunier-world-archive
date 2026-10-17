"""Create responsive copies of the already-public artwork; keep originals intact."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "illustrations"
OUTPUT = ROOT / "assets" / "optimized"
SIZES = (480, 960, 1440)


def optimize(source):
    variants = []
    with Image.open(source) as opened:
        original = ImageOps.exif_transpose(opened)
        original = original.convert("RGBA" if "A" in original.getbands() else "RGB")
        for size in SIZES:
            width = min(size, original.width)
            height = round(original.height * width / original.width)
            image = original.resize((width, height), Image.Resampling.LANCZOS) if width < original.width else original.copy()
            target = OUTPUT / f"{source.stem}-{size}.webp"
            image.save(target, "WEBP", quality=84, method=5)
            with Image.open(target) as verified:
                verified.load()
                assert verified.size == image.size
                variants.append({"file": target.name, "width": verified.width, "height": verified.height, "bytes": target.stat().st_size})
    return {"original": source.name, "width": original.width, "height": original.height, "original_bytes": source.stat().st_size, "variants": variants}


def main():
    OUTPUT.mkdir(exist_ok=True)
    sources = sorted(p for p in SOURCE.iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png"))
    with ThreadPoolExecutor(max_workers=4) as workers:
        entries = list(workers.map(optimize, sources))
    (OUTPUT / "manifest.json").write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n")
    dimensions = {entry["original"].rsplit(".", 1)[0]: [entry["width"], entry["height"]] for entry in entries}
    (ROOT / "asset-sizes.js").write_text("// Generated from the public originals by scripts/optimize-images.py.\nwindow.LunierImageSizes = Object.freeze(" + json.dumps(dimensions, separators=(",", ":")) + ");\n")
    original_bytes = sum(entry["original_bytes"] for entry in entries)
    thumb_bytes = sum(entry["variants"][0]["bytes"] for entry in entries)
    print(f"Verified {len(entries) * len(SIZES)} responsive WebP assets from {len(entries)} public originals.")
    print(f"Originals: {original_bytes:,} bytes; 480px variants: {thumb_bytes:,} bytes.")


if __name__ == "__main__":
    main()
