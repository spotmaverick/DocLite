from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parent
SOURCE = ROOT / "icon-v-e.png"
ICON_DIR = ROOT / "build" / "icons"
DOCS_DIR = PROJECT / "docs"
ICON_DIR.mkdir(parents=True, exist_ok=True)
DOCS_DIR.mkdir(parents=True, exist_ok=True)

FINAL_SIZE = 1024
SIZES = [16, 24, 32, 48, 64, 128, 256]

icon = Image.open(SOURCE).convert("RGB").resize((FINAL_SIZE, FINAL_SIZE), Image.LANCZOS)

icon.save(ICON_DIR / "icon.png", format="PNG", optimize=True)
icon.save(ICON_DIR / "icon-source.png", format="PNG", optimize=True)
icon.save(DOCS_DIR / "小文-应用图标.png", format="PNG", optimize=True)

for size in SIZES:
    icon.resize((size, size), Image.LANCZOS).save(
        ICON_DIR / f"icon-{size}.png", format="PNG", optimize=True
    )

icon.save(
    ICON_DIR / "icon.ico",
    format="ICO",
    sizes=[(size, size) for size in [16, 24, 32, 48, 64, 128, 256]],
)

# A calm size-comparison sheet for the docs, not an app asset.
preview_width, preview_height = 940, 430
sheet = Image.new("RGB", (preview_width, preview_height), "#eef1f5")
draw = ImageDraw.Draw(sheet)
font_path = "C:/Windows/Fonts/msyh.ttc"
title_font = ImageFont.truetype(font_path, 22)
label_font = ImageFont.truetype(font_path, 12)
small_font = ImageFont.truetype(font_path, 10)

draw.text((40, 28), "小文 Doc Lite · 应用图标尺寸预览", font=title_font, fill="#1f2328")
draw.text((40, 62), "方角蓝底 · 骨片 45° · 「文」镜像后顺时针 20°、放大 180%", font=small_font, fill="#5f6b7a")

# 256 px as a standalone large preview.
large_x, large_y, large_cell = 40, 96, 256
draw.rounded_rectangle(
    (large_x - 8, large_y - 8, large_x + large_cell + 8, large_y + large_cell + 8),
    radius=10,
    fill="#ffffff",
    outline="#dfe3e8",
)
sheet.paste(icon.resize((large_cell, large_cell), Image.LANCZOS), (large_x, large_y))
draw.text((large_x, large_y + large_cell + 16), "256 px", font=label_font, fill="#5f6b7a")

# 128–16 px across a row of small cards.
card_y, card_h = 120, 190
x = 344
for cell in [128, 64, 48, 32, 24, 16]:
    card_w = max(cell, 52) + 16
    draw.rounded_rectangle(
        (x, card_y, x + card_w, card_y + card_h),
        radius=8,
        fill="#ffffff",
        outline="#dfe3e8",
    )
    thumb = icon.resize((cell, cell), Image.LANCZOS)
    icon_top = int(card_y + 10 + (128 - cell) / 2)
    sheet.paste(thumb, (int(x + (card_w - cell) / 2), icon_top))
    draw.text((x + 8, card_y + card_h - 22), f"{cell} px", font=label_font, fill="#5f6b7a")
    x += card_w + 14

sheet.save(DOCS_DIR / "图标-尺寸预览.png", format="PNG", optimize=True)

print(f"icon: {ICON_DIR / 'icon.png'} {icon.size} { (ICON_DIR / 'icon.png').stat().st_size } bytes")
print(f"ico:  {(ICON_DIR / 'icon.ico').stat().st_size} bytes")
print(f"preview: {(DOCS_DIR / '图标-尺寸预览.png').stat().st_size} bytes")
