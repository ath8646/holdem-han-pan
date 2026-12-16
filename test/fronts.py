# 카드 앞면 모아 보기: 세트마다 A♠ K♥ Q♦ 10♣ 7♥ 2♠ 를 펠트 위에 실제 크기 비율로 늘어놓고 찍는다.
# 쓰는 법: node tools/build.mjs && python3 test/fronts.py [태그] [세트,세트,...] [배율=1] [시각ms=600]
import asyncio, sys, pathlib, threading, http.server, functools
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
TAG = sys.argv[1] if len(sys.argv) > 1 else 'fronts'
SETS = (sys.argv[2] if len(sys.argv) > 2 else 'classic,crane,frost,cherry,firefly,bolt,gear,engrave,najeon,opera,skull,hole,phoenix,gun,moon,lg_challenger').split(',')
S = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
AT = int(sys.argv[4]) if len(sys.argv) > 4 else 600
import os
CARDS = [int(x) for x in os.environ.get('CARDS', '48,45,42,35,21,0,39').split(',')]  # A♠ K♥ Q♦ 10♣ 7♥ 2♠ J♣
NAMES = {'classic': '기본', 'crane': '종이학 30', 'frost': '눈꽃 60', 'cherry': '체리 90', 'firefly': '반딧불 120', 'bolt': '번개 200', 'gear': '톱니바퀴 300', 'engrave': '판화 450', 'najeon': '자개 600', 'opera': '오페라 750', 'skull': '수정 해골 900', 'hole': '블랙홀 1,200', 'phoenix': '불사조 1,200', 'gun': '리볼버 1,200', 'moon': '월광 1,200', 'lg_challenger': '챌린저 리그', 'crown': '왕관'}
OUT = ROOT / 'shots' / 'fronts'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve():
    h = functools.partial(Quiet, directory=str(ROOT / 'dist/demo'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    port = serve()
    cw, ch, gap = 100 * S, 140 * S, 14 * S
    W = int(len(CARDS) * (cw + gap) + gap + 90)
    H = int(len(SETS) * (ch + gap) + gap)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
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
        await page.wait_for_timeout(600)
        await page.evaluate('''([sets, cards, S, cw, ch, gap, names]) => {
          const h = window.__holdem, D = h.D, A = h.A;
          const bg = document.createElement('div');
          bg.style.cssText = 'position:fixed;inset:0;z-index:9998;background:radial-gradient(circle at 50% 40%,#16815A,#0B4D34 80%)';
          document.body.appendChild(bg);
          const lay = document.createElement('div');
          lay.style.cssText = 'position:fixed;inset:0;z-index:9999';
          document.body.appendChild(lay);
          sets.forEach((set, r) => {
            const lab = document.createElement('div');
            lab.textContent = names[set] || set;
            lab.style.cssText = 'position:absolute;left:6px;top:' + (gap + r * (ch + gap) + ch / 2 - 8) + 'px;font:700 13px/17px Pretendard,sans-serif;color:#fff;width:84px';
            lay.appendChild(lab);
            cards.forEach((c, i) => {
              const n = D.cardNode(set);
              lay.appendChild(n);
              D.paintFace(n, c);
              A.st(n).flip = true;
              A.set(n, { x: 90 + gap + i * (cw + gap) + cw / 2, y: gap + r * (ch + gap) + ch / 2, s: S, r: 0, ry: 180 });
            });
          });
          return true;
        }''', [SETS, CARDS, S, cw, ch, gap, NAMES])
        await page.evaluate('(ms) => window.__holdem.A.advance(ms)', AT)
        await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / f'{TAG}.png'))
        if errs: print('CONSOLE:', *errs[:10], sep='\n  ')
        await b.close()

asyncio.run(main())
