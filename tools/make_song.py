"""BGMの仕上げ。曲の mp3 などから、前後の余分を切り、自然につながる繰り返しの場所を探して、audio/ に軽い mp3 を書き出す。

使い方: python tools/make_song.py 曲の名前 元のファイル [テンポ] [short]
  曲の名前は js/themes.js の song と同じもの(neon、meadow など)。テンポを省くと自動で調べる。
  short を付けると、盛り上がる所の16小節だけを切り出す(スターなど、短い間だけ鳴る曲)。
  必要なもの: pip install numpy scipy soundfile
結果は js/songs.js にも書き込まれる(秒。start〜end を繰り返す。hot は最終ラップで鳴らし始める所)。
"""
import sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from songs_file import write

ROOT = Path(__file__).resolve().parent.parent
LEVEL, HOP = 0.158, 441                                 # そろえる音量(実効値)、調べる細かさ
name, src = sys.argv[1], sys.argv[2]
a, rate = sf.read(src, dtype='float32', always_2d=True)
if a.shape[1] == 1: a = np.repeat(a, 2, 1)
loud = np.nonzero(np.abs(a).max(1) > 0.04)[0]
a = a[max(0, loud[0] - rate // 200):loud[-1] + 1]        # 前後の無音を切る
mono = a.mean(1)
fps = rate / HOP

# 音の流れ(周波数ごとの強さの時間変化)
win = np.hanning(4096).astype('float32')
spec = np.abs(np.stack([np.fft.rfft(mono[k:k + 4096] * win) for k in range(0, len(mono) - 4096, HOP)]))
edges = np.unique(np.geomspace(4, 1500, 70).astype(int))
flow = np.log1p(5 * np.stack([spec[:, i:j].mean(1) for i, j in zip(edges, edges[1:])], 1))
onset = np.maximum(0, np.diff(flow, axis=0)).sum(1)
onset -= uniform_filter1d(onset, 50)

short = 'short' in sys.argv
if len(sys.argv) > 3 and sys.argv[3] != 'short': bpm = float(sys.argv[3])
else:
    size = 2 ** 20
    f, q = np.abs(np.fft.rfft(onset * np.hanning(len(onset)), size)), np.fft.rfftfreq(size, 1 / fps) * 60
    score = f + 0.5 * np.interp(q * 2, q, f)
    band = (q > 85) & (q < 195)
    bpm = float(q[band][np.argmax(score[band])])
bar = 240 / bpm

# 似ている2か所を、小節の整数倍ずらしながら探す。長く、終わりが早すぎないものを選ぶ
flow -= flow.mean(1, keepdims=True) * 0.6
found, span, L = [], int(4 * bar * fps), rate * 2
for n in range(24, int(len(mono) / rate / bar) - 4):
    k = round(n * bar * fps)
    x, y = flow[:-k], flow[k:]
    c = (x * y).sum(1) / np.sqrt((x * x).sum(1) * (y * y).sum(1) + 1e-6)
    c = np.convolve(c, np.ones(span) / span, 'valid')
    c = c[:max(1, int(len(c) - 2 * fps))]
    for _ in range(3):
        i = int(np.argmax(c)); like = float(c[i]); c[max(0, i - span):i + span] = -1
        s = i / fps + 2 * bar                            # 似ている範囲のまん中でつなぐ
        p, lo = mono[int(s * rate):int(s * rate) + L], int((s + n * bar - 0.05) * rate)
        w = mono[lo:lo + L + rate // 10]
        if len(w) < L + rate // 10: continue
        z = int(np.argmax(fftconvolve(w, p[::-1], 'valid')))
        same = float(p @ w[z:z + L] / np.sqrt((p @ p) * (w[z:z + L] @ w[z:z + L]) + 1e-9))
        e = (lo + z) / rate
        found.append((like + 0.12 * same - 0.0006 * abs(e - 120) - 0.0015 * max(0, 60 - (e - s)), like, same, s, e))
found.sort(reverse=True)
_, like, same, start, end = found[0]

# 最終ラップは、静かな所から盛り上がった直後の小節から始める
power = uniform_filter1d((mono ** 2).astype('float64'), rate)[::HOP]
last = len(power) - 1500 if short else int((end - 12) * fps)
rise = np.array([power[i:i + 400].mean() - 0.7 * power[max(0, i - 300):i].mean() if 2000 < i < last else -1 for i in range(len(power))])
near = int(np.argmax(rise))
beat = near - 60 + int(np.argmax(onset[near - 60:near + 60]))
hot = max(0, beat / fps + 0.03)

if short:                                                # 頭の 0.25秒は、mp3 のずれに備えた余り
    a = a[int((hot - 0.25) * rate):]
    start, end, hot = 0.25, 0.25 + 16 * bar, 0.25

# つなぎ目は 40ミリ秒かけて混ぜる。終わりの先にも少し続きを付けておく(mp3 のわずかなずれに備える)
s, e, m = int(start * rate), int(end * rate), int(0.04 * rate)
t = np.linspace(0, np.pi / 2, m, dtype='float32')[:, None]
out = np.concatenate([a[:e - m], a[e - m:e] * np.cos(t) + a[s - m:s] * np.sin(t), a[s:s + rate // 2]])

# 音量をそろえ、はみ出す所だけなめらかに下げる
out *= LEVEL / np.sqrt((out[s:e] ** 2).mean())
need = maximum_filter1d(np.maximum(1, np.abs(out).max(1) / 0.92), 441)
out /= uniform_filter1d(need, 441)[:, None]

(ROOT / 'audio').mkdir(exist_ok=True)
file = ROOT / 'audio' / f'{name}.mp3'
sf.write(file, np.clip(out, -1, 1), rate, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=0.45)

write(name, {'start': round(start, 4), 'end': round(end, 4), 'hot': round(hot, 3)})
print(f'{name}: tempo {bpm:.2f}, loop {start:.2f}-{end:.2f}s (like {like:.3f}, wave {same:.2f}), hot {hot:.2f}s, {file.stat().st_size / 1e6:.2f}MB')
