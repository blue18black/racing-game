"""曲の一覧 js/songs.js の読み書き(make_song.py と make_jingles.py が使う)"""
import json, re
from pathlib import Path

LISTING = Path(__file__).resolve().parent.parent / 'js' / 'songs.js'

def write(name, info):
    songs = json.loads(re.search(r'= (\{.*\});', LISTING.read_text('utf-8'), re.S)[1]) if LISTING.exists() else {}
    songs[name] = info
    body = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(songs.items()))
    LISTING.write_text('// 曲ファイル(audio/)の一覧。tools/make_song.py と make_jingles.py が書き込む。\n'
                       '// start〜end 秒を繰り返し、最終ラップは hot 秒から鳴らす。once は1回だけの短い曲で、length 秒で次の曲へつなぐ。\n'
                       'export const RECORDED = {\n' + body + '\n};\n', 'utf-8', newline='\n')
