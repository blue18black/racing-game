"""緑かマゼンタの背景に4つ並べて描いた絵を切り分け、背景を透明にした img/cups/*.webp(カップ)か img/modes/*.webp(モード)を作る。
並びは下の SETS のとおりで、左上、右上、左下、右下の順。
使い方: pip install pillow numpy のあと、 python tools/make_icons.py <画像> <cups か modes>"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

SETS = {'cups': ('cube', 'pyramid', 'sphere', 'diamond'), 'modes': ('gp', 'time', 'vs', 'online')}
out = pathlib.Path(__file__).resolve().parent.parent / 'img' / sys.argv[2]
c = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32) / 255
back = np.median(np.concatenate([c[:40].reshape(-1, 3), c[-40:].reshape(-1, 3)]), 0)
green = back[1] > back[0]
over = lambda v: v[..., 1] - np.maximum(v[..., 0], v[..., 2]) if green else np.minimum(v[..., 0], v[..., 2]) - v[..., 1]          # 背景の色が、ほかの色よりどれだけ強いか
a = np.clip((1 - over(c) / over(back) - 0.12) / 0.8, 0, 1)
rgb = np.clip((c - (1 - a[..., None]) * back) / np.maximum(a, 0.05)[..., None], 0, 1)     # 混ざった背景の色を引いて、元の色へ戻す
if green: rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
else: rgb -= np.clip(over(rgb), 0, 1)[..., None] * np.array([1, 0, 1])
h, w = a.shape
SIZE, FULL, PAD = 256, 1024, 26
for n, name in enumerate(SETS[sys.argv[2]]):
    y, x = n // 2 * (h // 2), n % 2 * (w // 2)
    A, C = a[y:y + h // 2, x:x + w // 2], rgb[y:y + h // 2, x:x + w // 2]
    ys, xs = np.where(A > 0.5)
    im = Image.fromarray((np.dstack([C, A]) * 255).astype(np.uint8), 'RGBA').crop((xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5))
    k = (FULL - PAD * 2) / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    alpha = im.getchannel('A')
    im = ImageEnhance.Brightness(ImageEnhance.Color(ImageEnhance.Contrast(im.convert('RGB')).enhance(1.08)).enhance(1.28)).enhance(1.12)          # 小さく出しても沈まないように、明るく鮮やかに
    im.putalpha(alpha)
    top = Image.new('RGBA', (FULL, FULL)); top.paste(im, ((FULL - im.width) // 2, (FULL - im.height) // 2))
    edge = top.getchannel('A').filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, max(0, (v - 26) * 5)))          # 濃い紺のふち
    base = Image.new('RGBA', (FULL, FULL), (19, 27, 64, 0)); base.putalpha(edge)
    done = Image.alpha_composite(base, top).resize((SIZE, SIZE), Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.8, 60, 0))
    done.save(out / f'{name}.webp', quality=90, method=6)
    print(name, (out / f'{name}.webp').stat().st_size)
