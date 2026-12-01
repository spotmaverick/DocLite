from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np
import os

ROOT = Path(__file__).resolve().parent.parent
bone_src = Image.open(ROOT / "icon-bone-blank.png").convert("RGB")
glyph_src = Image.open(ROOT / "wen-glyph.png").convert("L")

scale = float(os.environ.get("BONE_SCALE", "1.10"))
big = bone_src.resize((int(1536 * scale), int(1536 * scale)), Image.Resampling.LANCZOS)
left = (big.width - 1536) // 2
top = (big.height - 1536) // 2
bone = big.crop((left, top, left + 1536, top + 1536))

alpha = Image.fromarray(255 - np.array(glyph_src))
bbox = alpha.point(lambda p: 255 if p > 20 else 0).getbbox()
alpha = alpha.crop(bbox)
glyph_h = int(os.environ.get("GLYPH_H", "600"))
glyph_w = int(alpha.width * glyph_h / alpha.height)
alpha = alpha.resize((glyph_w, glyph_h), Image.Resampling.LANCZOS)

cx, cy = int(os.environ.get("CX", "960")), int(os.environ.get("CY", "800"))
x = cx - glyph_w // 2
y = cy - glyph_h // 2
mask = Image.new("L", (1536, 1536), 0)
mask.paste(alpha, (x, y))

shadow = mask.filter(ImageFilter.GaussianBlur(5))
shadow_layer = Image.new("RGB", (1536, 1536), (20, 14, 10))
shadow = shadow.point(lambda p: int(p * 0.38))
bone = Image.composite(shadow_layer, bone, shadow)

ink_layer = Image.new("RGB", (1536, 1536), (54, 37, 27))
ink = mask.point(lambda p: int(p * 0.94))
bone = Image.composite(ink_layer, bone, ink)

edge = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
edge = Image.fromarray(np.clip(np.array(edge).astype(int) - np.array(mask).astype(int), 0, 255).astype("uint8"))
bone = Image.composite(Image.new("RGB", (1536, 1536), (212, 190, 160)), bone, edge.point(lambda p: int(p * 0.30)))

bone = ImageEnhance.Sharpness(bone).enhance(1.05)
out = ROOT / os.environ.get("OUT", "icon-variant.png")
bone.save(out, "PNG")
print(out.name, "glyph", glyph_w, glyph_h, "at", x, y)
