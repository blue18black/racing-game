"""画面の文字(fonts/)を作り直す。ゲームで使っている文字だけを抜き出して軽くする。
使い方: pip install fonttools brotli のあと、
  python tools/make_font.py <DelaGothicOne-Regular.ttf> <MochiyPopOne-Regular.ttf>
元のフォントは Google Fonts の「Dela Gothic One」(見出しと数字)と「Mochiy Pop One」(文章)。画面の文章に新しい漢字を足したら、作り直す。"""
import pathlib, re, sys
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

root = pathlib.Path(__file__).resolve().parent.parent
text = set(map(chr, range(0x20, 0x7F))) | set(map(chr, range(0x3041, 0x3097))) | set(map(chr, range(0x30A1, 0x30FD))) | set('、。・ー「」『』(),.!?:;~〜―−+×%☆★◀▶▲▼○◎→←↑↓…')
for p in [root / 'index.html', *root.glob('js/*.js'), *root.glob('js/courses/*.js'), *root.glob('css/*.css')]:
    code = re.sub(r'/\*.*?\*/|<!--.*?-->|(?m:(?:^|\s)//[^\n]*$)', '', p.read_text(encoding='utf-8'), flags=re.S)       # 注釈の文字は要らない
    text |= {c for c in code if ord(c) > 0x7F}


def same_width(font):
    """数字の幅をそろえる。タイムが動いても、字が揺れない"""
    glyphs, cmap, hmtx, glyf = font.getGlyphSet(), font.getBestCmap(), font['hmtx'], font['glyf']
    names = [cmap[ord(c)] for c in '0123456789']
    wide, new = max(hmtx[n][0] for n in names), {}
    for n in names:
        box = BoundsPen(glyphs); glyphs[n].draw(box)
        pen = TTGlyphPen(None); glyphs[n].draw(TransformPen(pen, (1, 0, 0, 1, round((wide - box.bounds[2] - box.bounds[0]) / 2), 0)))
        new[n] = pen.glyph()
    for n, g in new.items():
        glyf[n] = g; g.recalcBounds(glyf); hmtx[n] = (wide, g.xMin)


for src, name in zip(sys.argv[1:3], ('title', 'text')):
    opt = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'ccmp', 'locl'], name_IDs=['*'], hinting=False)
    font = subset.load_font(src, opt)
    lack = [c for c in sorted(text) if ord(c) not in font.getBestCmap()]
    s = subset.Subsetter(opt); s.populate(text=''.join(text)); s.subset(font)
    same_width(font)
    out = root / 'fonts' / f'{name}.woff2'
    subset.save_font(font, str(out), opt)
    print(out.name, out.stat().st_size, 'bytes', len(text), 'chars  missing:', ascii(''.join(lack)))
