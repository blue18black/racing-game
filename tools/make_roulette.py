"""アイテムのルーレットの音を、シンセの音で作って audio/ に書き出す。

使い方: python tools/make_roulette.py [音色 a/b/c] [書き出し先]      必要なもの: pip install numpy scipy soundfile
回転の音は、細かい連打で始まってだんだん遅くなり、2.2秒(config.js の roulette)で終わる。決定の音は、すばやく駆け上がって止まる。
楽器の録音だと、弾いた瞬間の雑音と減衰で「演奏」に聞こえる。ここでは基本の音と1オクターブ上を中心にした丸い音を、次の音まで伸ばす。
"""
import re, sys
from pathlib import Path
import numpy as np, soundfile as sf

RATE, SPIN, FIRST, LAST = 44100, 2.2, 0.04, 0.125        # 回る秒数、最初と最後の音の間隔
# 少ない音で大きく上下に跳ねる、短い形のくり返し。となりの音へ順に動かすと「ポロロン」と流れて、ルーレットらしくなくなる
RUN = ('E5 C#6 A5 E6 ' * 6).split()[:23]
UP, STEP, END = 'E5 C#6 A5 C#6 A5 E6 C#6'.split(), 0.05, 'A6'
# 音色: 倍音(1倍から)の強さ、出だしのきらめき、2つに重ねる音のずれ(セント)
SOUNDS = {
    'a': ([1, 0.56, 0.02, 0.012], 0.10, 3),                # 丸くてつるっとした音
    'b': ([1, 0.6, 0.12, 0.09, 0.03, 0.02], 0.25, 4),      # 少し明るく、きらっとする
    'c': ([1, 0.45, 0.3, 0.16, 0.14, 0.07, 0.05], 0.12, 7),   # 厚みのある、はっきりした電子音
}
harm, spark, cents = SOUNDS[sys.argv[1] if len(sys.argv) > 1 else 'a']
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'audio'

def hertz(s):
    n, sharp, o = re.match(r'([A-G])(#?)(\d)', s).groups()
    return 440 * 2 ** (('C D EF G A B'.index(n) + bool(sharp) + 12 * (int(o) + 1) - 69) / 12)
def tone(name, hold, release, bright=1):
    """hold 秒のばして、release 秒で消える"""
    t, f = np.arange(int((hold + release) * RATE)) / RATE, hertz(name)
    env = np.minimum(1, t / 0.004) * (0.72 + 0.28 * np.exp(-t / 0.02)) * np.where(t > hold, np.cos(np.clip((t - hold) / release, 0, 1) * np.pi / 2) ** 2, 1)
    x = np.zeros((len(t), 2))
    for ch, off in enumerate((-cents, cents)):               # 左右でわずかに高さをずらして、厚みを出す
        for g, d in ((0.75, off), (0.35, -off)):
            w = 2 * np.pi * f * 2 ** (d / 1200) * t
            x[:, ch] += g * sum(a * (bright if n else 1) * np.sin((n + 1) * w) for n, a in enumerate(harm))
        x[:, ch] += spark * np.sin(2 * np.pi * f * 4 * t + 1.5 * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t / 0.007)
    return x * env[:, None]
def lay(notes, sec):
    mix = np.zeros((int(sec * RATE), 2))
    for at, x, vol in notes:
        i = int(at * RATE); x = x[:len(mix) - i]; mix[i:i + len(x)] += x * vol
    return mix
def level(x, rms):
    n = int(0.05 * RATE); p = np.convolve((x ** 2).mean(1), np.ones(n) / n, 'valid').max() ** 0.5
    return np.tanh(x * rms / p / 0.95) * 0.95

gaps = LAST - (LAST - FIRST) * np.exp(-np.arange(len(RUN)) / 6); gaps *= SPIN / gaps.sum(); at = np.concatenate([[0], np.cumsum(gaps)[:-1]])
spin = [(t, tone(n, g * 0.9, 0.05), (0.88 + 0.12 * (i % 4 == 0)) * (0.85 + 0.15 * t / SPIN)) for i, (t, n, g) in enumerate(zip(at, RUN, gaps))]
sf.write(out / 'roulette.mp3', level(lay(spin, SPIN + 0.1), 0.2), RATE)
got = [(i * STEP, tone(n, STEP * 0.8, 0.05), 0.8 + 0.03 * i) for i, n in enumerate(UP)]
got += [(len(UP) * STEP, tone(END, 0.11, 0.14), 1.05)]                     # 最後は1つの音で短く止める
sf.write(out / 'got.mp3', level(lay(got, 0.62), 0.3), RATE)
