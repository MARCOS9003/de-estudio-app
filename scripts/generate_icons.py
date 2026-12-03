from pathlib import Path
from io import BytesIO
from PIL import Image
from resvg_py import svg_to_bytes

root = Path(__file__).resolve().parents[1] / "public"
svg = (root / "logo.svg").read_text()
(root / "favicon.svg").write_text(svg)
im = Image.open(BytesIO(svg_to_bytes(svg_string=svg))).convert("RGB")
for n in (180, 192, 512):
    name = "apple-touch-icon" if n == 180 else f"icon-{n}"
    im.resize((n,n), Image.Resampling.LANCZOS).save(root / (name+".png"))
im.save(root / "favicon.ico", sizes=[(16,16),(32,32),(48,48),(64,64)])
