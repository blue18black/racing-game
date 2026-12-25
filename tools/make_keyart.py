"""タイトルと読み込み画面の絵を仕上げる。shoot_keyart.mjs で撮った5枚から、重ねて動かす3枚を作る。
使い方: pip install pillow numpy のあと、 python tools/make_keyart.py <撮った場所>"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'img' / 'key'
out.mkdir(parents=True, exist_ok=True)
load = lambda n: np.asarray(Image.open(src / f'{n}.png').convert('RGB'), np.float32) / 255
W, H = 2560, 1440
CX, CY = 0.5, 0.45                                   # 集中する点


def vivid(a, sat, con):
    g = a.mean(-1, keepdims=True)
    a = g + (a - g) * sat
    return np.clip((a - 0.5) * con + 0.5, 0, 1)


def zoom_blur(a, power, steps=26):
    """中心から外へ向かうほど強く流れるぼかし"""
    im, acc = Image.fromarray((a * 255).astype(np.uint8)), np.zeros_like(a)
    for i in range(steps):
        k = 1 + power * i / steps
        w, h = W / k, H / k
        x, y = (W - w) * CX, (H - h) * CY
        acc += np.asarray(im.resize((W, H), Image.BILINEAR, box=(x, y, x + w, y + h)), np.float32) / 255
    return acc / steps


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dx, dy = (xx / W - CX) * W / H, yy / H - CY
r, ang = np.hypot(dx, dy), np.arctan2(dy, dx)

# 風景: 流れるぼかし、光の筋、中心の明るさ
scene = load('scene')
far = np.clip((r - 0.1) / 0.55, 0, 1)[..., None]
bg = scene * (1 - far) + zoom_blur(scene, 0.42) * far
bg = vivid(bg, 1.25, 1.1)
sky = np.clip((0.42 - yy / H - 0.06 * (xx / W - 0.5)) / 0.42, 0, 1)[..., None] ** 1.2   # 上へいくほど深い青
bg = bg * (1 - sky * 0.75) + np.array([0.05, 0.36, 0.93]) * sky * 0.75
dawn = np.exp(-((yy / H - 0.44 + 0.1 * (xx / W - 0.5)) / 0.13) ** 2)[..., None]                    # 地平線の朝焼けの光
bg = (1 - (1 - bg) * (1 - dawn * 0.45 * np.array([1, 0.8, 0.42]))) * (1 - dawn * np.array([0, 0.13, 0.42]))
rng = np.random.default_rng(4)
line = np.zeros(4096, np.float32)
for _ in range(210):
    c, w, v = rng.integers(0, 4096), rng.integers(1, 9), rng.uniform(0.15, 0.95)
    line[np.arange(c, c + w) % 4096] = v
line = np.convolve(np.r_[line, line, line], [0.25, 0.5, 0.25], 'same')[4096:8192]
ray = line[((ang + np.pi) / (2 * np.pi) * 4095).astype(int)] * np.clip((r - 0.3) / 0.6, 0, 1) ** 1.3
glow = np.exp(-(r / 0.3) ** 2)
bg = 1 - (1 - bg) * (1 - ray[..., None] * 0.3 * np.array([1, 1, 0.96])) * (1 - glow[..., None] * 0.72 * np.array([1, 0.9, 0.55]))
bg *= (1 - 0.2 * np.clip(r - 0.45, 0, 1))[..., None]
Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8)).resize((1920, 1080), Image.LANCZOS).save(out / 'scene.webp', quality=80, method=6)

rays = np.dstack([np.ones((H, W)), np.full((H, W), 0.97), np.full((H, W), 0.86), np.clip(ray, 0, 1)])     # 光の筋だけは、広げ続けて走っている感じを出す
Image.fromarray((rays * 255).astype(np.uint8), 'RGBA').resize((1280, 720), Image.LANCZOS).save(out / 'rays.webp', quality=60, method=6)


def trail_blur(a, power, steps=26):
    """中心へ向かって縮んでいく残像。外側は透明"""
    im, acc = Image.fromarray((a * 255).astype(np.uint8)), np.zeros_like(a)
    for i in range(steps):
        k = 1 - power * i / steps
        w, h = round(W * k), round(H * k)
        x, y = round((W - w) * CX), round((H - h) * CY)
        acc[y:y + h, x:x + w] += np.asarray(im.resize((w, h), Image.BILINEAR), np.float32) / 255
    return acc / steps


def sparks(im, x, y, n, lean):
    """タイヤから飛ぶ火花"""
    a = np.zeros((H, W), np.float32)
    pen = Image.new('L', (W, H)); d = ImageDraw.Draw(pen)
    for _ in range(n):
        t, q = rng.normal(lean, 0.42), rng.uniform(30, 420) * rng.uniform(0.4, 1)
        l, c, s = rng.uniform(14, 90), np.cos(t), np.sin(t)
        px, py = x + c * q, y + s * q + (q / 420) ** 2 * 90
        d.line([px, py, px + c * l, py + s * l + 6], fill=int(rng.uniform(120, 255)), width=int(rng.integers(2, 7)))
    a = np.asarray(pen, np.float32) / 255
    g = np.asarray(pen.filter(ImageFilter.GaussianBlur(14)), np.float32) / 255 * 2.2
    m = np.clip(a + g, 0, 1)[..., None]
    col = np.array([1, 0.55, 0.12]) * (1 - a[..., None]) + np.array([1, 0.97, 0.78]) * a[..., None]
    o = m + im[..., 3:] * (1 - m)
    return np.dstack([(col * m + im[..., :3] * im[..., 3:] * (1 - m)) / np.maximum(o, 1e-3), o])


def cut(name, blur, sat, bright, sparky=()):
    """白と黒の背景で撮った2枚から、透ける絵を作る"""
    w, b = load(name + '_w'), load(name + '_b')
    a = np.clip(1 - (w - b).mean(-1), 0, 1)
    a[a < 0.02] = 0
    c = vivid(np.clip(b / np.maximum(a, 1e-3)[..., None], 0, 1), sat, 1.1) * bright * np.array([1, 0.955, 0.93])         # 緑がかった照り返しを抑え、朝日の色へ寄せる
    # 逆光の縁取り
    soft = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
    up = np.roll(soft, 7, 0)
    rim = np.clip(a - up, 0, 1)[..., None] * 1.1
    c = np.clip(c + rim * np.array([1, 0.9, 0.62]), 0, 1)
    im = np.dstack([c, a])
    if blur:                                          # 奥の車の後ろへ流れる残像
        pre = im.copy(); pre[..., :3] *= pre[..., 3:]
        trail = np.dstack([trail_blur(pre[..., :3], blur), trail_blur(np.repeat(pre[..., 3:], 3, -1), blur)[..., :1]])
        ta = trail[..., 3:] * 0.55
        tc = trail[..., :3] / np.maximum(trail[..., 3:], 1e-3)
        oa = a[..., None] + ta * (1 - a[..., None])
        im = np.dstack([(c * a[..., None] + tc * ta * (1 - a[..., None])) / np.maximum(oa, 1e-3), oa])
    for p in sparky:
        im = sparks(im, *p)
    Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((1920, 1080), Image.LANCZOS).save(out / f'{name}.webp', quality=82, method=6)


cut('back', 0.16, 1.2, 1.0)
cut('front', 0.0, 1.25, 0.99, [(1130, 960, 90, -0.35), (120, 1150, 60, -2.6)])
for p in sorted(out.glob('*.webp')):
    print(p.name, p.stat().st_size)
