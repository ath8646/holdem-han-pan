# 내 카드를 위로 던져 접기 + 폴드 버튼 (데모 빌드, 가상 시계). 틀리면 1 로 끝난다.
# 쓰는 법: node tools/build.mjs && python3 test/throw.py [shots]
import asyncio, sys, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
SHOTS = 'shots' in sys.argv[1:]
FAILS = []
def check(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what)
    if not ok: FAILS.append(what)

STATE = '''() => { const h = window.__holdem, T = h.T, me = T.seats[T.me], hs = T.hole[T.me] || [];
  return { on: h.K.on, canCheck: h.K.on ? h.K.L.canCheck : null, folded: !!(me && me.folded), cards: hs.length, hand: T.handNo, live: T.live,
    left: document.querySelector('#aLeft').textContent, leftVis: getComputedStyle(document.querySelector('#aLeft')).visibility, say: document.querySelector('#say').textContent,
    rects: hs.map((c) => { const r = c.el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }), op: hs.map((c) => +getComputedStyle(c.el).opacity) }; }'''

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        page = await (await b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2, has_touch=False)).new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        async def font(route):
            f = FONT / route.request.url.split('/variable/')[1]
            await (route.fulfill(path=str(f)) if f.exists() else route.abort())
        await page.route('**/pretendard@1.3.9/**', font)
        await page.add_init_script('window.__manualClock = true;')
        await page.goto('file://' + str(ROOT / 'dist/demo/index.html') + '#demo')
        await page.wait_for_timeout(300)
        adv = lambda ms: page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
        st = lambda: page.evaluate(STATE)
        async def shot(tag):
            if SHOTS: await page.screenshot(path=str(ROOT / ('shots/throw-' + tag + '.jpg')), type='jpeg', quality=72)
        await page.evaluate("() => { const m = window.__holdem.conn.me; m.gold = 1e6; window.__holdem.renderHome(''); }")
        await page.click('#dot'); await adv(900)
        await page.evaluate('() => window.__holdem.xSet(20000)'); await adv(1300)
        await page.evaluate('() => window.__holdem.xConfirm()')

        box = await page.locator('.r-cards').bounding_box()
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] * 0.6
        async def drag(dy, steps=10, pause=20, dx=0):  # pause=0 이면 빠르게 튕긴다
            await page.mouse.move(cx, cy); await page.mouse.down()
            for i in range(1, steps + 1):
                await page.mouse.move(cx + dx * i / steps, cy + dy * i / steps)
                if pause: await page.wait_for_timeout(pause)
        async def until(fn, limit=900):  # 조건이 참이 될 때까지 시계를 넘긴다. 내 차례면 fn 이 처리한다
            for _ in range(limit):
                s = await st()
                r = await fn(s)
                if r: return s
                await adv(100)
            raise SystemExit('TIMEOUT')
        async def pass_turn(s):  # 원하는 상황이 아니면 체크·콜로 넘긴다
            await page.evaluate('() => { const h = window.__holdem; if (h.K.on) h.kMain(); }')

        # 1) 체크가 공짜인 내 차례: 폴드 버튼은 보이고 두 번 눌러야 접힘, 조금 끌면 제자리, 충분히 끌면 접힘
        async def want_free(s):
            if s['on'] and s['canCheck'] and s['cards'] == 2 and not s['folded']: return True
            if s['on']: await pass_turn(s)
        s = await until(want_free)
        print('\n[체크가 공짜인 내 차례] hand', s['hand'])
        check(s['leftVis'] == 'visible' and s['left'] == '폴드', '폴드 버튼이 보임 (%s, %s)' % (s['left'], s['leftVis']))
        rest = s['rects']
        await page.click('#aLeft'); s = await st()
        check(s['on'] and not s['folded'] and s['left'] == '정말 폴드' and '한 번 더' in s['say'], '한 번 누르면 접지 않고 확인을 받음 (%s / %s)' % (s['left'], s['say']))
        await drag(-30, pause=25); await page.mouse.up(); await adv(700); s = await st()
        check(s['on'] and not s['folded'] and max(abs(a - b) for r1, r2 in zip(s['rects'], rest) for a, b in zip(r1, r2)) <= 1, '조금(30px) 천천히 끌면 접지 않고 제자리 %s' % s['rects'])
        await drag(-140, pause=18, dx=20); s = await st(); await shot('1-drag-over')
        check(s['say'] == '놓으면 접어요' and s['rects'][0][1] < rest[0][1] - 100, '충분히 끌면 "놓으면 접어요" + 카드가 손가락을 따라옴 (y %d→%d)' % (rest[0][1], s['rects'][0][1]))
        await page.mouse.up(); await adv(160); await shot('2-thrown'); await adv(900); s = await st(); await shot('3-folded')
        check(s['folded'] and not s['on'], '놓으면 접힘 (체크가 공짜여도 던지면 접는다)')
        n = await page.evaluate("() => document.querySelectorAll('#Lcards .card').length - (window.__holdem.T.board.length + window.__holdem.T.hole.reduce((a, hs, i) => a + (hs && i !== window.__holdem.T.me ? hs.filter((c) => !c.gone).length : 0), 0))")
        check(s['cards'] == 2 and all(o < 0.05 for o in s['op']) or s['cards'] == 0, '던진 카드는 가운데로 날아가 사라짐 (투명도 %s)' % s['op'])
        check(n <= 1, '사라진 카드 요소가 남지 않음 (덱 한 장 말고 남은 카드 %d)' % n)
        hand1 = s['hand']

        # 2) 내 차례가 아닐 때: 조금만 끌리고, 놓으면 제자리 + 안내 한 줄
        prev = {'r': None}
        async def want_wait(s):  # 카드가 다 날아와 멈춘 뒤 (두 번 잰 자리가 같을 때)
            ok = s['hand'] > hand1 and not s['on'] and s['cards'] == 2 and not s['folded'] and s['live'] and all(o > 0.95 for o in s['op'])
            if ok and prev['r'] == s['rects']: return True
            prev['r'] = s['rects'] if ok else None
            if s['on']: await pass_turn(s)
        s = await until(want_wait); rest = s['rects']
        print('\n[내 차례가 아닐 때] hand', s['hand'])
        await drag(-140, pause=15); s = await st()
        check(rest[0][1] - s['rects'][0][1] <= 20, '조금만 끌림 (%dpx)' % (rest[0][1] - s['rects'][0][1]))
        await page.mouse.up(); s = await st()
        check('내 차례가 오면' in s['say'] and not s['folded'], '놓으면 안내 한 줄, 접히지 않음 (%s)' % s['say'])
        await adv(700); s = await st()
        check(max(abs(a - b) for r1, r2 in zip(s['rects'], rest) for a, b in zip(r1, r2)) <= 1, '제자리로 돌아옴 %s → %s (hand %s, on %s, folded %s, cards %s)' % (rest, s['rects'], s['hand'], s['on'], s['folded'], s['cards']))

        # 3) 받아야 할 칩이 있는 내 차례: 위로 빠르게 튕기면 접힘, 폴드 버튼은 한 번에 접힘
        async def want_bet(s):
            if s['on'] and s['canCheck'] is False and s['cards'] == 2 and not s['folded']: return True
            if s['on']: await pass_turn(s)
        s = await until(want_bet); h3 = s['hand']
        print('\n[받아야 할 칩이 있는 내 차례] hand', h3)
        await drag(-50, steps=2, pause=0); await page.mouse.up(); await adv(1200); s = await st()
        check(s['folded'], '위로 빠르게(50px) 튕기면 접힘')
        async def want_bet2(s):
            if s['hand'] > h3 and s['on'] and s['canCheck'] is False and s['cards'] == 2 and not s['folded']: return True
            if s['on']: await pass_turn(s)
        s = await until(want_bet2)
        await page.click('#aLeft'); await adv(800); s = await st()
        check(s['folded'], '폴드 버튼은 한 번에 접힘')

        check(not errs, '페이지 오류 없음 %s' % errs[:3])
        await b.close()
    print('\n' + ('모두 통과' if not FAILS else '실패 %d개' % len(FAILS)))
    if FAILS: raise SystemExit(1)

asyncio.run(main())
