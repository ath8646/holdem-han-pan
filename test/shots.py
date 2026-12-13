# 화면 확인용: 데모 페이지를 가상 시계로 넘겨 가며 주요 순간을 찍는다.
import asyncio, sys, pathlib, os
from playwright.async_api import async_playwright
ROOT = pathlib.Path('/home/claude/holdem')
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
W, H = int(sys.argv[1]), int(sys.argv[2]); TAG = sys.argv[3]; STEPS = sys.argv[4:]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, color_scheme=os.environ.get('SCHEME', 'light'))
        page = await ctx.new_page()
        errs = []
        page.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
        page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        async def font(route):
            f = FONT / route.request.url.split('/variable/')[1]
            if f.exists(): await route.fulfill(path=str(f))
            else: await route.abort()
        await page.route('**/pretendard@1.3.9/**', font)
        await page.add_init_script('window.__manualClock = true;')
        await page.goto('file://' + str(ROOT / 'dist/demo/index.html') + '#demo')
        await page.wait_for_timeout(400)
        n = 0
        async def adv(ms): await page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
        for s in STEPS:
            k, _, v = s.partition('=')
            if k == 'adv': await adv(int(v))
            elif k == 'shot':
                n += 1
                await page.screenshot(path=str(ROOT / f'shots/{TAG}-{n:02d}-{v}.jpg'), type='jpeg', quality=72)
            elif k == 'click': await page.click(v)
            elif k == 'js': print('js>', await page.evaluate(v))
            elif k == 'auto':  # 조건이 참이 될 때까지: 내 차례가 오면 가운데 버튼(체크·콜)을 누른다
                for i in range(900):
                    if await page.evaluate(v): break
                    await page.evaluate('() => { const h = window.__holdem; if (h.K.on) h.kMain(); }')
                    await adv(100)
                else: print('TIMEOUT', v)
            elif k == 'until':  # 조건이 참이 될 때까지 시계를 넘긴다
                for i in range(400):
                    if await page.evaluate(v): break
                    await adv(100)
                else: print('TIMEOUT', v)
        if errs: print('CONSOLE:', *errs[:12], sep='\n  ')
        await b.close()
asyncio.run(main())
