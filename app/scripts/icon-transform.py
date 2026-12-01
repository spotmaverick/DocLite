from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[1]
bone_src = Image.open(ROOT / "icon-bone-blank.png").convert("RGB")
glyph_src = Image.open(ROOT / "wen-glyph.png").convert("L")

# Keep the bone layer exactly as it appears in icon-v-d.png: 1.10 scale, centre crop.
BONE_SCALE = 1.10
big = bone_src.resize(
    (int(1536 * BONE_SCALE), int(1536 * BONE_SCALE)),
    Image.Resampling.LANCZOS,
)
left = (big.width - 1536) // 2
top = (big.height - 1536) // 2
bone = big.crop((left, top, left + 1536, top + 1536))

# A mask of the actual bone surface. The blue background is strongly blue-dominant;
# cracks and shading on the bone are warm/dark and remain part of the surface.
rgb = np.array(bone).astype(np.int16)
blue_bg = (rgb[:, :, 2] > rgb[:, :, 0] + 18) & (rgb[:, :, 2] > 70)
bone_mask = np.where(blue_bg, 0, 255).astype(np.uint8)
bone_mask_img = Image.fromarray(bone_mask, "L").filter(ImageFilter.MinFilter(3))

# The glyph is mirrored left-to-right first, then rotated 20 degrees clockwise,
# then enlarged to 180% of its previous 680 px height.
alpha = Image.fromarray(255 - np.array(glyph_src)).convert("L")
bbox = alpha.point(lambda p: 255 if p > 20 else 0).getbbox()
alpha = alpha.crop(bbox)
target_h = int(680 * 1.8)
target_w = int(alpha.width * target_h / alpha.height)
alpha = alpha.resize((target_w, target_h), Image.Resampling.LANCZOS)

alpha = alpha.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
alpha = alpha.rotate(
    -20,
    resample=Image.Resampling.BICUBIC,
    expand=True,
    fillcolor=0,
)

# Centre the transformed glyph on the same point as the previous version.
cx, cy = 915, 790
x = cx - alpha.width // 2
y = cy - alpha.height // 2
mask = Image.new("L", (1536, 1536), 0)
mask.paste(alpha, (x, y))
mask = Image.composite(mask, Image.new("L", (1536, 1536), 0), bone_mask_img)

shadow = mask.filter(ImageFilter.GaussianBlur(5))
shadow_layer = Image.new("RGB", (1536, 1536), (20, 14, 10))
shadow = shadow.point(lambda p: int(p * 0.38))
bone = Image.composite(shadow_layer, bone, shadow)

ink_layer = Image.new("RGB", (1536, 1536), (54, 37, 27))
ink = mask.point(lambda p: int(p * 0.94))
bone = Image.composite(ink_layer, bone, ink)

edge = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
edge = Image.fromarray(
    np.clip(
        np.array(edge).astype(int) - np.array(mask).astype(int), 0, 255
    ).astype("uint8")
)
bone = Image.composite(
    Image.new("RGB", (1536, 1536), (212, 190, 160)),
    bone,
    edge.point(lambda p: int(p * 0.30)),
)

bone = ImageEnhance.Sharpness(bone).enhance(1.05)
out = ROOT / "icon-v-e.png"
bone.save(out, "PNG")
print(
    out.name,
    "glyph source",
    target_w,
    target_h,
    "rotated",
    alpha.size,
    "at",
    x,
    y,
)
