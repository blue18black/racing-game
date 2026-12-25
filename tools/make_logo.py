"""緑の背景で作ったロゴの絵から、背景を透明にした img/logo.webp を作る。
使い方: pip install pillow numpy のあと、 python tools/make_logo.py <緑背景のロゴ画像>"""
import pathlib, sys
import numpy as np
from PIL import Image

out = pathlib.Path(__file__).resolve().parent.parent / 'img' / 'logo.webp'
c = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32) / 255
back = np.median(np.concatenate([c[:40].reshape(-1, 3), c[-40:].reshape(-1, 3)]), 0)
over = lambda v: v[..., 1] - np.maximum(v[..., 0], v[..., 2])          # 緑がほかの色よりどれだけ強いか
a = np.clip(1 - over(c) / over(back), 0, 1)
a = np.clip((a - 0.07) / 0.86, 0, 1)                                   # 背景のむらと、JPEG のざらつきを消す
rgb = np.clip((c - (1 - a[..., None]) * back) / np.maximum(a, 0.05)[..., None], 0, 1)     # 混ざった緑を引いて、元の色へ戻す
rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
ys, xs = np.where(a > 0.3)
box = (xs.min() - 12, ys.min() - 12, xs.max() + 12, ys.max() + 12)
im = Image.fromarray((np.dstack([rgb, a]) * 255).astype(np.uint8), 'RGBA').crop(box)
im = im.resize((1400, round(1400 * im.height / im.width)), Image.LANCZOS)
im.save(out, quality=86, method=6)
print(im.size, out.stat().st_size)
