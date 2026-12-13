# 세트를 바꿔도 카드 자리·크기가 그대로인지 확인한다 (데모 빌드, 가상 시계). 다르면 1 로 끝난다.
# 쓰는 법: node tools/build.mjs && python3 test/card-sizes.py
import asyncio, json
from playwright.async_api import async_playwright
ROOT = '/home/claude/holdem'
MEASURE = '''() => { const h = window.__holdem, r = (el) => { const b = el.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); };
  const mine = (h.T.hole[h.T.me] || []).map((c) => r(c.el));
  const opp = h.T.hole.map((hs, s) => (s !== h.T.me && hs ? hs.filter((c) => !c.gone).map((c) => r(c.el)) : [])).flat();
  return { mine, opp }; }'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        page = await (await b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2)).new_page()
        await page.route('**/pretendard@1.3.9/**', lambda r: r.abort())
        await page.add_init_script('window.__manualClock = true;')
        await page.goto('file://' + ROOT + '/dist/demo/index.html#demo')
        await page.wait_for_timeout(300)
        adv = lambda ms: page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
        await page.evaluate("() => { const h = window.__holdem, m = h.conn.me; m.gold = 9e7; m.decks = ['classic','crane','frost','firefly','bolt','gear','najeon','hole']; m.deck = 'classic'; h.TB.setDeck('classic'); h.renderHome(''); }")
        await page.click('#dot'); await adv(900)
        await page.evaluate('() => window.__holdem.xSet(20000)'); await adv(1300)
        await page.evaluate('() => window.__holdem.xConfirm()')
        for _ in range(300):
            if await page.evaluate('() => window.__holdem.K.on'): break
            await adv(100)
        await adv(1500)
        base = await page.evaluate(MEASURE)
        print('classic hero', base['mine'])
        worst = 0
        for d in ['crane', 'frost', 'firefly', 'bolt', 'gear', 'najeon', 'hole', 'classic']:
            await page.evaluate('(d) => window.__holdem.TB.setDeck(d)', d)
            await adv(50)
            m = await page.evaluate(MEASURE)
            diff = max(abs(a - b) for x, y in zip(m['mine'] + m['opp'], base['mine'] + base['opp']) for a, b in zip(x, y))
            worst = max(worst, diff)
            print(f'{d:8s} hero {m["mine"]}  max diff vs classic (hero + opponents) {diff:.1f}px')
        print('WORST', worst)
        if worst > 0.5: raise SystemExit('세트에 따라 카드 자리나 크기가 달라졌어요')
        await b.close()
asyncio.run(main())
