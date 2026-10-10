"""Mengolah logo resmi sekolah menjadi aset web.

Jalankan sekali dari folder proyek:
    python scripts/process-logo.py "Cendekia Darussalam School Emblem.png"

Hasil:
    public/brand/logo-full.png  logo lengkap, latar transparan, lebar 480px
    public/brand/emblem.png     emblem bulat (bulan sabit + kitab), 256px
    src/app/icon.png            ikon tab browser (dari emblem), 512px
    src/app/apple-icon.png      ikon layar utama iOS, 180px
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw

NAVY = (4, 41, 109)  # #04296D, diukur dari logo
YELLOW = (254, 240, 15)  # #FEF00F, diukur dari logo

# Geometri lingkaran emblem pada file asli (1201x1309)
CENTER = (597, 556)
OUTER_R = 416
RING_OUT_R = 378
RING_IN_R = 356
ART_R = 340  # karya bulan sabit + kitab berada di dalam radius ini
ART_BOTTOM = 800  # batas bawah karya; di bawahnya ada garis pita nama


def remove_white(img: Image.Image) -> Image.Image:
    """Latar putih -> transparan, tepi tetap halus (un-premultiply)."""
    rgb = img.convert("RGB")
    out = Image.new("RGBA", rgb.size)
    src = rgb.load()
    dst = out.load()
    for y in range(rgb.height):
        for x in range(rgb.width):
            r, g, b = src[x, y]
            ink = max(255 - r, 255 - g, 255 - b)
            a = min(255, round(ink * 255 / 235))
            if a == 0:
                dst[x, y] = (0, 0, 0, 0)
                continue
            f = a / 255
            un = lambda c: max(0, min(255, round((c - (1 - f) * 255) / f)))
            dst[x, y] = (un(r), un(g), un(b), a)
    return out


def build_emblem(img: Image.Image, size: int) -> Image.Image:
    """Susun ulang emblem: lingkaran navy, cincin kuning, karya kuning dari logo asli.
    (Bagian bawah lingkaran pada logo tertutup pita nama, jadi tidak bisa di-crop langsung.)"""
    rgb = img.convert("RGB")
    scale_up = 4  # gambar besar lalu diperkecil agar tepi halus
    S = size * scale_up
    k = S / (2 * OUTER_R)

    emblem = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(emblem)
    c = S / 2
    d.ellipse([0, 0, S - 1, S - 1], fill=NAVY + (255,))
    ro, ri = RING_OUT_R * k, RING_IN_R * k
    d.ellipse([c - ro, c - ro, c + ro, c + ro], fill=YELLOW + (255,))
    d.ellipse([c - ri, c - ri, c + ri, c + ri], fill=NAVY + (255,))

    # Lapisan karya: alfa dari seberapa "kuning" piksel di atas navy
    cx, cy = CENTER
    box = (cx - ART_R, cy - ART_R, cx + ART_R, cy + ART_R)
    crop = rgb.crop(box)
    art = Image.new("RGBA", crop.size, (0, 0, 0, 0))
    sp, ap = crop.load(), art.load()
    for y in range(crop.height):
        for x in range(crop.width):
            if (x - ART_R) ** 2 + (y - ART_R) ** 2 > ART_R**2 or y + cy - ART_R > ART_BOTTOM:
                continue
            g = sp[x, y][1]
            a = max(0, min(255, round((g - NAVY[1]) * 255 / (YELLOW[1] - NAVY[1]))))
            if a:
                ap[x, y] = YELLOW + (a,)
    art_size = round(2 * ART_R * k)
    art = art.resize((art_size, art_size), Image.LANCZOS)
    emblem.alpha_composite(art, (round(c - art_size / 2), round(c - art_size / 2)))

    return emblem.resize((size, size), Image.LANCZOS)


def main(src: str) -> None:
    root = Path(__file__).resolve().parent.parent
    img = Image.open(src)
    (root / "public/brand").mkdir(parents=True, exist_ok=True)

    full = remove_white(img)
    w = 480
    full = full.resize((w, round(full.height * w / full.width)), Image.LANCZOS)
    full.save(root / "public/brand/logo-full.png", optimize=True)

    build_emblem(img, 256).save(root / "public/brand/emblem.png", optimize=True)
    build_emblem(img, 512).save(root / "src/app/icon.png", optimize=True)

    # Ikon iOS tidak boleh transparan: emblem di atas latar navy
    apple = Image.new("RGBA", (180, 180), NAVY + (255,))
    apple.alpha_composite(build_emblem(img, 156), (12, 12))
    apple.convert("RGB").save(root / "src/app/apple-icon.png", optimize=True)

    print("Selesai:", full.size)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "Cendekia Darussalam School Emblem.png")
