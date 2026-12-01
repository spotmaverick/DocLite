from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
bone_src = Image.open(ROOT / "icon-bone-blank.png").convert("RGB")
glyph_src = Image.open(ROOT / "wen-glyph.png").convert("L")

# enlarge the bone slightly around the canvas center
scale = 1.10
big = bone_src.resize((int(1536 * scale), int(1536 * scale)), Image.Resampling.LANCZOS)
left = (big.width - 1536) // 2
top = (big.height - 1536) // 2
bone = big.crop((left, top, left + 1536, top + 1536))

# glyph alpha: black strokes become opaque, white paper transparent
alpha = Image.fromarray(255 - np.array(glyph_src))
bbox = alpha.point(lambda p: 255 if p > 20 else 0).getbbox()
alpha = alpha.crop(bbox)
glyph_h = 600
glyph_w = int(alpha.width * glyph_h / alpha.height)
alpha = alpha.resize((glyph_w, glyph_h), Image.Resampling.LANCZOS)

# place upright glyph on the broad lower-middle face of the diagonal bone
cx, cy = 960, 800
x = cx - glyph_w // 2
y = cy - glyph_h // 2
mask = Image.new("L", (1536, 1536), 0)
mask.paste(alpha, (x, y))

# engraved shadow + dark brown ink
shadow = mask.filter(ImageFilter.GaussianBlur(5))
shadow_layer = Image.new("RGB", (1536, 1536), (20, 14, 10))
shadow = shadow.point(lambda p: int(p * 0.38))
bone = Image.composite(shadow_layer, bone, shadow)

ink_layer = Image.new("RGB", (1536, 1536), (54, 37, 27))
ink = mask.point(lambda p: int(p * 0.94))
bone = Image.composite(ink_layer, bone, ink)

# a subtle warm carved edge
edge = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
edge = Image.fromarray(np.clip(np.array(edge).astype(int) - np.array(mask).astype(int), 0, 255).astype("uint8"))
bone = Image.composite(Image.new("RGB", (1536, 1536), (212, 190, 160)), bone, edge.point(lambda p: int(p * 0.30)))

bone = ImageEnhance.Sharpness(bone).enhance(1.05)
bone.save(ROOT / "icon-draft-square.png", "PNG")
print("glyph", glyph_w, glyph_h, "at", x, y, "bone", bone.size)
