"""短い曲(コース紹介、最終ラップの合図、勝ち、負け)を、楽器の録音(SoundFont)で演奏して audio/ に書き出す。

使い方: python tools/make_jingles.py MuseScore_General.sf3
  音源は https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/ (MITライセンス)。
  必要なもの: pip install numpy scipy soundfile
譜面: パート = (楽器の番号, 音量, 左右, 「音:長さ」の並び)。長さは16分音符いくつ分か。+ でつなぐと和音、r は休み、音の後の ' は短く切る。
"""
import io, re, struct, sys
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt
from songs_file import write

RATE, ROOT = 44100, Path(__file__).resolve().parent.parent
raw = Path(sys.argv[1]).read_bytes()

# ---------- 音源を読む ----------
chunk, o = {}, 12
while o < len(raw):
    size = struct.unpack('<I', raw[o + 4:o + 8])[0]; p = o + 12
    while p < o + 8 + size:
        n = struct.unpack('<I', raw[p + 4:p + 8])[0]; chunk[raw[p:p + 4].decode()] = (p + 8, n); p += 8 + n + (n & 1)
    o += 8 + size + (size & 1)
def table(name, form):
    p, n = chunk[name]; k = struct.calcsize(form)
    return [struct.unpack(form, raw[i:i + k]) for i in range(p, p + n, k)]
phdr, pbag, pgen = table('phdr', '<20s3H3I'), table('pbag', '<2H'), table('pgen', '<2H')
inst, ibag, igen, shdr = table('inst', '<20sH'), table('ibag', '<2H'), table('igen', '<2H'), table('shdr', '<20s5IBbHH')
signed = lambda v: v - 65536 if v > 32767 else v

def zones(bag, gen, a, b, end):
    """範囲ごとの設定。最後が end でない最初の1つは、全体の設定"""
    base, out = {}, []
    for z in range(a, b):
        g = dict(gen[bag[z][0]:bag[z + 1][0]])
        if end in g: out.append({**base, **g})
        elif z == a: base = g
    return out
def inside(z, key, vel): return all(z.get(g, 0x7f00) & 255 <= v <= z.get(g, 0x7f00) >> 8 for g, v in ((43, key), (44, vel)))

samples = {}
def sample(i):
    if i not in samples:
        _, a, b, la, lb, rate, root, fix, _, _ = shdr[i]
        samples[i] = (sf.read(io.BytesIO(raw[chunk['smpl'][0] + a:chunk['smpl'][0] + b]), dtype='float32')[0], la, lb, rate, root, fix)
    return samples[i]

def note(program, key, length, vel, bank=0):
    """1音。左右2本の波形を返す"""
    head = next(i for i, h in enumerate(phdr) if h[1] == program and h[2] == bank)
    out = np.zeros((int((length + 2.5) * RATE), 2), 'float32')
    for pz in zones(pbag, pgen, phdr[head][3], phdr[head + 1][3], 41):
        if not inside(pz, key, vel): continue
        for iz in zones(ibag, igen, inst[pz[41]][1], inst[pz[41] + 1][1], 53):
            if not inside(iz, key, vel): continue
            val = lambda g, d=0: signed(iz.get(g, d & 65535)) + signed(pz.get(g, 0))
            wave, la, lb, rate, root, fix = sample(iz[53])
            root = iz[58] if iz.get(58, 65535) < 128 else root
            step = rate / RATE * 2 ** (((key - root) * iz.get(56, 100) + val(51) * 100 + val(52) + fix) / 1200)
            pos = np.arange(len(out)) * step
            if iz.get(54, 0) & 1 and lb > la + 8: pos = np.where(pos >= lb, la + (pos - la) % (lb - la), pos)
            live = pos < len(wave) - 1
            i = np.where(live, pos, 0).astype(int); f = (pos - i).astype('float32')
            x = np.where(live, wave[i] * (1 - f) + wave[np.minimum(i + 1, len(wave) - 1)] * f, 0)
            sec = lambda g: 2 ** (max(-12000, val(g, -12000)) / 1200)
            t, attack, hold, decay, rel = np.arange(len(out)) / RATE, max(sec(34), 0.002), sec(35), sec(36), min(max(sec(38), 0.05), 1.5)
            low = max(0, val(37)) / 10
            db = -np.clip((t - attack - hold) / decay, 0, 1) * min(low, 100)
            env = np.minimum(1, t / attack) * 10 ** (db / 20) * np.where(t > length, 10 ** (-(t - length) * 5 / rel), 1)
            y = x * env * 10 ** (-max(0, val(48)) * 0.4 / 200) * (vel / 127) ** 1.6
            if val(8, 13500) < 12500: y = sosfilt(butter(2, min(18000, 8.176 * 2 ** (val(8, 13500) / 1200) * (0.5 + vel / 127)), fs=RATE, output='sos'), y)
            pan = np.clip(val(17) / 1000 + 0.5, 0, 1)
            out[:, 0] += y * np.cos(pan * np.pi / 2); out[:, 1] += y * np.sin(pan * np.pi / 2)
    return out

# ---------- 演奏 ----------
SEMI = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
pitch = lambda s: SEMI[s[0]] + s.count('#') - s[1:].count('b') + (int(s[-1]) + 1) * 12
DRUM = dict(k=36, s=38, h=42, o=46, c=49, t=45, T=48, r=51)
KIT = 128
BRASS, TRUMPET, HORN, STRINGS, PIZZ, EP, TIMPANI, BASS, GLOCK, PIANO, SAW, GUITAR = 61, 56, 60, 48, 45, 4, 47, 33, 9, 1, 81, 29

def play(song):
    step, rng = 15 / song['bpm'], np.random.default_rng(7)
    mix = np.zeros((int((song['steps'] * step + 3) * RATE), 2), 'float32')
    def put(x, at, vol, pan=0):
        i = max(0, int(at * RATE)); x = x[:len(mix) - i]
        mix[i:i + len(x)] += x * vol * np.array([min(1, 1 - pan), min(1, 1 + pan)], 'float32')
    for program, vol, pan, score in song['parts']:
        at = 0
        for word in score.split():
            name, n = word.split(':'); n = float(n); short = name.endswith("'")
            if name != 'r':
                for q in name.rstrip("'").split('+'):
                    put(note(program, pitch(q), step * n * (0.45 if short else 0.95), int(96 + (10 if at % 4 == 0 else 0) + rng.integers(-5, 6))), at * step + rng.uniform(0, 0.007), vol, pan)
            at += n
        assert at == song['steps'], (program, at)
    for name, vol, pattern in song['drums']:
        for i, v in enumerate(pattern.replace(' ', '')):
            if v != '.': put(note(0, DRUM[name], 0.3, 122 if v == 'x' else 80, KIT), i * step, vol)
    # ホールの響き
    n = int(1.6 * RATE); t = np.arange(n) / RATE
    hall = np.stack([sosfilt(butter(2, [250, 6500], 'band', fs=RATE, output='sos'), rng.standard_normal(n) * 10 ** (-3 * t / 1.5)) for _ in 'LR'], 1)
    wet = np.stack([fftconvolve(mix[:, c], hall[:, c])[:len(mix)] for c in (0, 1)], 1)
    mix += wet * 0.2 * np.sqrt((mix ** 2).mean() / (wet ** 2).mean())
    return mix

SONGS = {
    'intro': dict(bpm=140, steps=48, parts=[
        (TRUMPET, 0.9, 0.1, "g4':2 c5':2 e5:4 d5':2 e5':2 g5:4 f5:3 e5:3 d5':2 c5:4 a4:4 b4:4 d5:4 g5:8"),
        (BRASS, 0.75, -0.15, "c4+e4+g4':2 r:4 c4+e4+g4':2 r:4 c4+e4+g4':2 r:2 f4+a4+c5':2 r:4 f4+a4+c5':2 r:4 f4+a4+c5:4 g4+b4+d5:4 g4+b4+d5':2 r:2 g4+b4+d5:8"),
        (STRINGS, 0.7, -0.3, 'e5+g5+c6:16 f5+a5+c6:16 g5+b5+d6:16'), (HORN, 0.6, 0.3, 'c4+g4:16 c4+f4:16 d4+g4:16'),
        (BASS, 1.0, 0, "c2':2 c2':2 c2':2 c2':2 c2':2 c2':2 g2':2 c3':2 f2':2 f2':2 f2':2 f2':2 f2':2 f2':2 c3':2 f2':2 g2':2 g2':2 g2':2 g2':2 g2:8"),
        (TIMPANI, 0.8, 0, 'c3:4 r:12 f2:4 r:12 g2:2 g2:2 g2:2 g2:2 g2:8')],
        drums=[('k', 0.9, 'x...x...x...x... x...x...x...x... x...x...x.......'), ('s', 0.8, '....x.......x... ....x.......x.xx o.o.xxxxx.......'), ('h', 0.4, 'x.o.x.o.x.o.x.o. x.o.x.o.x.o.x.o. x.o.x.o.........'), ('c', 0.6, 'x............... ................ ........x.......')]),
    'final': dict(bpm=176, steps=24, parts=[
        (TRUMPET, 0.9, 0.1, "a4':2 a4':2 c#5:2 e5:2 a5:2 g#5:2 a5:4 b5:4 a5:4"), (BRASS, 0.8, -0.15, "a3+c#4+e4':2 a3+c#4+e4':2 r:4 a3+c#4+e4:8 b3+e4+g#4:4 a3+c#4+e4:4"),
        (STRINGS, 0.7, -0.3, "a4':1 b4':1 c#5':1 d5':1 e5':1 f#5':1 g#5':1 a5':1 e5+a5+c#6:8 e5+g#5+b5:4 e5+a5+c#6:4"), (BASS, 1.0, 0, "a1':2 a1':2 a1':2 a1':2 a1':2 a1':2 a1':2 a1':2 e2:4 a1:4"), (TIMPANI, 0.8, 0, 'a2:2 a2:2 a2:2 a2:2 a2:8 e2:4 a2:4')],
        drums=[('k', 0.9, 'x...x...x...x...x...x...'), ('s', 0.8, 'o.o.x.x.xxxx....x...x...'), ('c', 0.6, 'x.......x...........x...')]),
    'win': dict(bpm=144, steps=48, parts=[
        (TRUMPET, 0.9, 0.1, "c5':2 e5':2 g5:4 e5':2 g5':2 c6:4 a5:4 f5':2 a5:4 f5':2 c5:4 e5':2 g5':2 c6:12"),
        (BRASS, 0.8, -0.15, "c4+e4+g4':2 r:2 c4+e4+g4:4 c4+e4+g4':2 r:2 e4+g4+c5:4 f4+a4+c5:4 f4+a4+c5':2 f4+a4+c5:4 f4+a4+c5':2 f4+a4+c5:4 c4+e4+g4':2 d4+g4+b4':2 e4+g4+c5:12"),
        (STRINGS, 0.75, -0.3, "c5':1 d5':1 e5':1 f5':1 g5:4 e5+g5:4 g5+c6:4 a5+c6:8 f5+a5:8 g5:2 b5:2 g5+c6+e6:12"), (GLOCK, 0.35, 0.3, 'r:8 e6:2 g6:2 c7:4 r:16 e6:2 g6:2 c7:12'),
        (PIANO, 0.5, 0, "c4+g4+c5':2 r:2 c4+g4+c5:4 r:4 c4+g4+c5:4 f4+a4+c5:6 f4+a4+c5:6 f4+a4+c5:4 c4+g4:2 g4+b4:2 c4+e4+g4+c5:12"),
        (BASS, 1.0, 0, "c2':2 c2':2 c2':2 c2':2 c2':2 c2':2 e2':2 g2':2 f2':2 f2':2 f2':2 f2':2 a2':2 f2':2 c2':2 f2':2 g2:4 c2:12"), (TIMPANI, 0.8, 0, 'c3:4 r:12 f2:4 r:8 g2:1 g2:1 g2:1 g2:1 g2:4 c3:12')],
        drums=[('k', 0.9, 'x...x...x...x... x...x...x...x... x.x.x...........'), ('s', 0.8, '....x.......x... ....x.......xxxx x.x.x...........'), ('h', 0.4, 'x.o.x.o.x.o.x.o. x.o.x.o.x.o.x.o. ................'), ('c', 0.6, 'x............... ................ ....x...........')]),
    'lose': dict(bpm=100, steps=48, parts=[
        (EP, 0.9, 0.05, 'e5:4 c5:4 a4:4 c5:4 a4:4 g4:4 f4:8 e4:4 g4:4 c5:8'), (EP, 0.5, -0.1, 'a3+c4+e4+g4:16 f3+a3+c4+e4:16 c4+e4+g4+b4:16'), (STRINGS, 0.5, -0.3, 'c4+e4+a4:16 c4+f4+a4:16 b3+e4+g4:16'),
        (BASS, 0.9, 0, 'a1:6 r:2 e2:4 a1:4 f1:6 r:2 c2:4 f1:4 c2:6 r:2 g2:4 c2:4')],
        drums=[('k', 0.8, 'x.....x...x..... x.....x...x..... x...............'), ('s', 0.4, '....o.......o... ....o.......o... ................'), ('h', 0.35, 'x.o.x.oox.o.x.o. x.o.x.oox.o.x.o. x...............')]),
}

for name, song in SONGS.items():
    x = play(song); length = song['steps'] * 15 / song['bpm']
    x *= 0.158 / np.sqrt((x[:int(length * RATE)] ** 2).mean())
    x = np.tanh(x * 1.05) / 1.05
    x[-RATE:] *= np.linspace(1, 0, RATE)[:, None]
    file = ROOT / 'audio' / f'{name}.mp3'
    sf.write(file, x, RATE, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=0.45)
    write(name, {'once': True, 'length': round(length, 3)})
    print(name, f'{length:.2f}s peak {np.abs(x).max():.2f} {file.stat().st_size / 1e6:.2f}MB')
