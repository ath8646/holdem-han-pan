# 웹폰트 파일을 만든다 (src/client/assets/fonts/). 문구가 많이 바뀌면 다시 돌린다: python3 tools/dev/fonts.py
#  · ws-ui.woff2     Wanted Sans Variable 에서 화면 문구(lang/ko.js · en.js)와 AI 자리 이름에 쓰는 글자만 추린 것. 먼저 받아서 첫 화면부터 이 글꼴로 그린다.
#                    여기 없는 글자(닉네임의 드문 글자)는 CDN 의 나눠 받는 Wanted Sans 가 채운다.
#  · bsc-num-*.woff2 Barlow Semi Condensed 의 숫자와 , . + / : − ½ 만. 칩·팟·골드 숫자에 쓴다 (--num).
# 원본: npm 의 wanted-sans · @fontsource/barlow-semi-condensed (둘 다 OFL). vendor/npm 에 받아 둔다: (cd vendor && npm i --prefix npm-root wanted-sans @fontsource/barlow-semi-condensed)
import pathlib, sys
from fontTools import subset
ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'vendor/npm'
OUT = ROOT / 'src/client/assets/fonts'
OUT.mkdir(parents=True, exist_ok=True)
text = ''.join((ROOT / f).read_text(encoding='utf-8') for f in ['src/client/lang/ko.js', 'src/client/lang/en.js', 'src/core/names.js'])
chars = set(text) | set(map(chr, range(0x20, 0x7f))) | set('·…‘’“”›×½−→←↑↓°±©\u00a0')
chars = sorted(c for c in chars if ord(c) >= 0x20)
def make(src, out, unicodes, family, extra=()):
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.notdef_outline = True; opt.name_IDs = [1, 2, 4, 6]
    for k, v in extra: setattr(opt, k, v)
    font = subset.load_font(str(src), opt)
    s = subset.Subsetter(opt); s.populate(unicodes=unicodes); s.subset(font)
    for rec in font['name'].names:  # 추린 파일에는 원래 이름(예약 이름)을 쓰지 않는다
        if rec.nameID in (1, 4, 16): rec.string = family
        elif rec.nameID == 6: rec.string = family.replace(' ', '')
    subset.save_font(font, str(out), opt)
    print(out.name, round(out.stat().st_size / 1024, 1), 'KB', len(unicodes), 'chars')
make(SRC / 'wanted-sans/fonts/variable/WantedSansVariable.ttf', OUT / 'ws-ui.woff2', [ord(c) for c in chars], 'Hanpan UI')
NUM = [ord(c) for c in '0123456789,.+/:'] + [0x2212, 0xBD]
for w in (500, 600):
    make(SRC / f'@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-{w}-normal.woff2', OUT / f'bsc-num-{w}.woff2', NUM, 'Hanpan Num')
han = [c for c in chars if '가' <= c <= '힣']
print('hangul', len(han))
