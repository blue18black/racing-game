"""ホーム画面に置くアプリのアイコン(img/app/)を、タイトルの絵から作る。
使い方: pip install pillow のあと、 python tools/make_app_icon.py"""
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance

root = Path(__file__).resolve().parent.parent
out = root / 'img' / 'app'; out.mkdir(exist_ok=True)
scene = Image.open(root / 'img/key/scene.webp').convert('RGB')
car = Image.open(root / 'img/key/front.webp').convert('RGBA').crop((1070, 280, 1900, 860))
# となりの車の火花を消し、影の端をなめらかに終わらせる
W, H = car.size
fade = Image.new('L', (W, H))
fade.putdata([255 if y < 380 else int(255 * max(0, min(1, (x - 60) / 130)) * max(0, min(1, (H - 1 - y) / 90)) * max(0, min(1, (W - 1 - x) / 90))) for y in range(H) for x in range(W)])
car.putalpha(ImageChops.multiply(car.getchannel('A'), fade))

def icon(size, scale):
    """scale は車の幅。まるく切られる端末のために、控えめな大きさも作る"""
    n = 1024
    bg = ImageEnhance.Color(scene.crop((420, 0, 1500, 1080)).resize((n, n), Image.LANCZOS)).enhance(1.25).convert('RGBA')
    w = int(n * scale); c = car.resize((w, int(car.height * w / car.width)), Image.LANCZOS)
    bg.alpha_composite(c, (int(n * .5 - w * CENTER), int(n * .56 - c.height * .45)))
    return bg.convert('RGB').resize((size, size), Image.LANCZOS)

# 影が右へ長いので、車体の真ん中を合わせる
body = car.getchannel('A').point(lambda v: 255 if v > 250 else 0).getbbox()
CENTER = (body[0] + body[2]) / 2 / car.width
icon(192, 1.12).save(out / '192.png', optimize=True)
icon(512, 1.12).save(out / '512.png', optimize=True)
icon(512, .92).save(out / 'round.png', optimize=True)
icon(180, 1.12).save(out / 'apple.png', optimize=True)
print(CENTER, body, car.size)
