# 링크 미리보기 그림을 만든다 (src/client/assets/og.png · og-en.png, 1200×630): python3 tools/dev/og.py
#  · 사이트와 같은 글자(Wanted Sans) · 브론즈 리그의 바탕색(무늬 · 빛 번짐 없이) · 점(작은 테이블)과 카드 두 장.
#  · 문구는 언어 파일의 이름(brand)과 첫 화면 소개(auth.lead)를 그대로 쓴다.
# 글꼴 원본은 vendor/npm 의 wanted-sans (tools/dev/fonts.py 와 같은 곳).
import asyncio, json, pathlib, re, subprocess
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
FONT = ROOT / 'vendor/npm/wanted-sans/fonts/variable/WantedSansVariable.ttf'
OUT = ROOT / 'src/client/assets'
ORIGIN = 'https://og.test'

def strings(lang):
    # 언어 파일에서 이름과 소개 두 줄을 읽는다 (Node 로 모듈을 불러 값만 받는다)
    js = "import('%s').then((m) => console.log(JSON.stringify({ brand: m.default.brand, lead: m.default['auth.lead'] })))" % (ROOT / f'src/client/lang/{lang}.js').as_uri()
    return json.loads(subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True, check=True).stdout)

SPADE = 'M12 2.200C9.600 5.600 3.600 9 3.600 13.600c0 2.600 2 4.400 4.300 4.400 1.300 0 2.400-.500 3.200-1.400-.200 1.900-.900 3.500-2.200 4.900h6.200c-1.300-1.400-2-3-2.200-4.900.800.900 1.900 1.400 3.200 1.400 2.300 0 4.300-1.800 4.300-4.400C20.400 9 14.400 5.600 12 2.200z'
HEART = 'M12 21.400C9 18.300 2.800 14.300 2.800 8.900c0-2.900 2.200-5 4.800-5 1.800 0 3.400 1 4.400 2.600 1-1.600 2.600-2.600 4.400-2.600 2.600 0 4.800 2.100 4.800 5 0 5.400-6.200 9.400-9.200 12.500z'
suit = lambda d, cls='': f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>'

def page_html(lang, s):
    lead = ''.join(f'<span>{l}</span>' for l in s['lead'].split('\n'))
    return f'''<!doctype html><html lang="{lang}"><meta charset="utf-8"><style>
@font-face{{font-family:"OG";src:url("{ORIGIN}/font.ttf") format("truetype");font-weight:100 900}}
*{{box-sizing:border-box}}html,body{{margin:0}}
body{{width:1200px;height:630px;background:#F3EEE6;color:#1C1610;font-family:"OG",sans-serif;display:flex;align-items:center;word-break:keep-all;overflow:hidden}}
.art{{position:relative;flex:none;width:420px;height:420px;margin-left:86px}}
.dot{{position:absolute;inset:26px;border-radius:50%;background:#00996A;box-shadow:0 0 0 7px #C99561,0 0 0 26px #8A5A34;display:grid;place-items:center}}
.dot svg{{width:112px;height:112px;fill:#111114;margin:-40px 0 0 -64px}}
.card{{position:absolute;width:150px;height:208px;border-radius:16px;background:#FFFFFF;box-shadow:0 0 0 2px rgba(28,22,16,.16);padding:14px 0 0 18px;font-weight:800;font-size:58px;line-height:58px;letter-spacing:-.02em}}
.card svg{{display:block;fill:currentColor}}
.card .sm{{width:36px;height:36px;margin:2px 0 0 1px}}
.card .lg{{position:absolute;right:16px;bottom:16px;width:66px;height:66px}}
.c1{{left:246px;top:222px;transform:rotate(-7deg);color:#111114}}
.c2{{left:320px;top:200px;transform:rotate(6deg);color:#D8243C}}
.txt{{margin-left:{'108px' if lang == 'ko' else '110px'};display:flex;flex-direction:column}}
h1{{margin:0;font-weight:800;font-size:{'100px' if lang == 'ko' else '72px'};line-height:1.08;letter-spacing:{'-.035em' if lang == 'ko' else '-.03em'};white-space:nowrap}}
p{{margin:{'30px' if lang == 'ko' else '26px'} 0 0;font-weight:500;font-size:{'31px' if lang == 'ko' else '29px'};line-height:1.5;color:#6B5D4C;letter-spacing:-.01em}}
p span{{display:block;white-space:nowrap}}
</style><body>
<div class="art"><div class="dot">{suit(SPADE)}</div>
<div class="card c1">A{suit(SPADE, 'sm')}{suit(SPADE, 'lg')}</div>
<div class="card c2">K{suit(HEART, 'sm')}{suit(HEART, 'lg')}</div></div>
<div class="txt"><h1>{s['brand']}</h1><p>{lead}</p></div>
</body></html>'''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for lang, name in (('ko', 'og.png'), ('en', 'og-en.png')):
            s = strings(lang)
            ctx = await b.new_context(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
            page = await ctx.new_page()
            async def serve(route):
                if route.request.url.endswith('/font.ttf'): return await route.fulfill(path=str(FONT), headers={'access-control-allow-origin': '*'})
                await route.fulfill(status=200, content_type='text/html; charset=utf-8', body=page_html(lang, s))
            await page.route(ORIGIN + '/**', serve)
            await page.goto(ORIGIN + '/'); await page.evaluate('document.fonts.ready')
            fit = await page.evaluate("() => { const t = document.querySelector('.txt').getBoundingClientRect(); return { right: Math.round(t.right), fonts: [...document.fonts].filter((f) => f.status === 'loaded').length }; }")
            await page.screenshot(path=str(OUT / name), type='png')
            print(name, (OUT / name).stat().st_size // 1024, 'KB', s['brand'], fit)
            assert fit['right'] <= 1150 and fit['fonts'] >= 1, 'text overflows or font missing'
            await ctx.close()
        await b.close()
asyncio.run(main())
