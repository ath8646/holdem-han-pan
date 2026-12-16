# 테이블 화면 배치 확인: 데모 빌드로 들어가 내 차례(프리플랍) · 플랍 · 리버 때를 여러 화면 크기로 찍는다.
# 쓰는 법: node tools/build.mjs && python3 test/layout.py [태그] [세트] [가로x세로 ...]
import asyncio, sys, pathlib, threading, http.server, functools, os
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
TAG = sys.argv[1] if len(sys.argv) > 1 else 'lay'
SET = sys.argv[2] if len(sys.argv) > 2 else 'classic'
SIZES = [tuple(map(int, s.split('x'))) for s in sys.argv[3:]] or [(390, 844), (412, 915), (360, 740)]
OUT = ROOT / 'shots' / 'layout'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve():
    h = functools.partial(Quiet, directory=str(ROOT / 'dist/demo'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


async def one(b, port, W, H):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2)
    page = await ctx.new_page()
    errs = []
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))

    async def font(route):
        f = FONT / route.request.url.split('/variable/')[1]
        if f.exists(): await route.fulfill(path=str(f))
        else: await route.abort()
    await page.route('**/pretendard@1.3.9/**', font)
    await page.add_init_script('window.__manualClock = true;')
    await page.goto(f'http://127.0.0.1:{port}/index.html#demo')
    await page.wait_for_timeout(500)
    adv = lambda ms: page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
    js = lambda s: page.evaluate(s)

    async def until(cond, press=True, limit=900):
        for _ in range(limit):
            if await js(cond): return True
            if press: await js('() => { const h = window.__holdem; if (h.K.on) h.kMain(); }')
            await adv(100)
        print('TIMEOUT', cond); return False

    async def shot(name):
        p = OUT / f'{TAG}-{W}x{H}-{name}.jpg'
        await page.screenshot(path=str(p), type='jpeg', quality=78)

    await page.click('#dot'); await adv(900)
    await js('() => window.__holdem.xSet(20000)'); await adv(1300)
    await js("() => { window.__holdem.TB.setDeck('" + SET + "'); window.__holdem.xConfirm(); return true; }")
    await until('() => window.__holdem.K.on', press=False)
    await adv(400); await shot('1-pre')
    await until('() => window.__holdem.T.board.length >= 3 && window.__holdem.K.on')
    await adv(400); await shot('2-flop')
    await until('() => window.__holdem.T.board.length >= 5')
    await adv(2500); await shot('3-river')
    # 쇼다운: 남의 패가 펼쳐질 때까지 여러 판을 넘긴다
    if await until('() => window.__holdem.T.shown.size > 0 && [...window.__holdem.T.shown].some((s) => s !== window.__holdem.T.me)', limit=3000):
        await adv(700); await shot('4-show')
    await ctx.close()
    return errs


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    port = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for W, H in SIZES:
            errs = await one(b, port, W, H)
            if errs: print(f'CONSOLE {W}x{H}:', *errs[:8], sep='\n  ')
        await b.close()

asyncio.run(main())
