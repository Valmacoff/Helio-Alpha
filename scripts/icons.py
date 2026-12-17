from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
output = root / "src" / "icons"
output.mkdir(parents=True, exist_ok=True)

with Image.open(root / "artwork" / "helio.ico") as icon:
    rgba = icon.convert("RGBA")
    if rgba.width != rgba.height:
        raise ValueError("The HELIO icon source must be square")
    for size in (16, 32, 48, 128):
        rgba.resize((size, size), Image.Resampling.LANCZOS).save(
            output / f"icon-{size}.png"
        )
