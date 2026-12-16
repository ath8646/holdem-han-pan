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


# 화면에 보이는 것들끼리 겹치는지: 이름표·말풍선·카드·바닥 칸·팟 글자·D 버튼 (같은 자리의 캐릭터와 이름표처럼 원래 붙어 있는 것은 빼고)
OVERLAP = """() => {
  const vis = (n) => { if (!n || !n.isConnected) return false; const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) return false; const r = n.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const R = []; const add = (name, n, grp, pad) => { if (!vis(n)) return; const r = n.getBoundingClientRect(); const p = pad || 0; R.push({ name, grp, l: r.left + p, t: r.top + p, r: r.right - p, b: r.bottom - p }); };
  document.querySelectorAll('#stage .seat').forEach((s, v) => {
    if (s.classList.contains('empty')) return;
    add('자리' + v + '캐릭터', s.querySelector('.av'), 'seat' + v, 2);
    add('자리' + v + '이름표', s.querySelector('.s-plate'), 'seat' + v, 1);
    s.querySelectorAll('.lbl.show').forEach((l) => add('자리' + v + '말풍선', l, 'seat' + v + 'l', 1));
  });
  const cards = [...document.querySelectorAll('#Lcards .card')].filter((c) => !c.dataset.gone);
  const h = window.__holdem, T = h.T;
  cards.forEach((c, i) => {
    let who = 'card';
    if (c.classList.contains('deck')) who = '덱';
    else if (T.board.some((b) => b.el === c)) who = '바닥카드';
    else { const s = T.hole.findIndex((hs) => hs && hs.some((x) => x.el === c)); if (s >= 0) who = '자리' + ((s - T.me + T.n) % T.n) + '카드'; }
    add(who, c, who === '바닥카드' ? 'board' : who.startsWith('자리') ? 'seat' + who.slice(2, 3) + 'c' : who, 3);
  });
  if (!T.board.length) document.querySelectorAll('#slots i').forEach((n) => add('바닥칸', n, 'board', 2));
  add('팟글자', document.getElementById('potL'), 'pot', 1);
  const P = h.P; // 칩 더미: 남의 베팅 · 내 베팅 · 팟
  for (let v = 0; v < T.n; v++) (P.bet[v] ? P.bet[v].chips : []).forEach((c) => add('자리' + v + '칩', c.el, 'seat' + v + 'b', 2));
  (P.pot ? P.pot.chips : []).forEach((c) => add('팟칩', c.el, 'potc', 2));
  add('D버튼', document.querySelector('.dbtn:not([hidden])'), 'dbtn', 1);
  const hits = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j];
    if (a.grp === b.grp) continue;
    const lb = (x, y) => x.name.includes('말풍선') && (y.name.includes('카드') || y.name.includes('이름표') || y.name.includes('캐릭터'));
    if (a.grp.replace(/[lcb]$/, '') === b.grp.replace(/[lcb]$/, '') && !lb(a, b) && !lb(b, a)) continue; // 같은 자리끼리 (캐릭터·이름표·카드·칩) — 말풍선은 따로 본다
    if ((a.grp === 'potc' && b.grp === 'pot') || (a.grp === 'pot' && b.grp === 'potc')) continue; // 팟 칩은 팟 글자 쪽으로 쌓인다
    const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ox > 0.5 && oy > 0.5) { const key = a.name + '↔' + b.name; if (!hits.some((x) => x.startsWith(key + '('))) hits.push(key + '(' + Math.round(ox) + 'x' + Math.round(oy) + ')'); }
  }
  const me = document.querySelector('#stage .seat.me .av'), panel = document.getElementById('panel');
  const gap = me && panel ? Math.round(panel.getBoundingClientRect().top - me.getBoundingClientRect().bottom) : null;
  return { hits, gap, k: Number(getComputedStyle(document.getElementById('table')).getPropertyValue('--k')) };
}"""


STRESS1 = """() => {
  const h = window.__holdem, T = h.T, TB = h.TB, n = T.n;
  const hands = []; for (let s = 0; s < n; s++) if (T.seats[s] && s !== T.me && T.hole[s] && T.hole[s].some((c) => !c.gone) && !T.shown.has(s)) hands.push({ seat: s, cards: [hands.length * 3, 20 + hands.length * 5] });
  hands.forEach((h) => TB.revealSeat(h.seat, h.cards));
  return hands.length;
}"""
STRESS2 = """() => {
  const h = window.__holdem, T = h.T, TB = h.TB, n = T.n, vi = (s) => ((s - T.me) % n + n) % n;
  const long = ['스트레이트 플러시', '레이즈 1,200', 'SB 50,000', '레이즈 1,200만', '올인 2,270.5만', '레이즈 1,200만'];
  for (let s = 0; s < n; s++) if (T.seats[s]) TB.label(s, long[vi(s)]);
  T.potAmt = 12345000; const pl = document.getElementById('potL'); pl.querySelector('b').textContent = '1,234.5만'; pl.style.opacity = 1; pl.hidden = false;
  for (let s = 0; s < n; s++) if (T.seats[s] && vi(s) === 3) T.button = s;
  for (let s = 0; s < n; s++) if (T.seats[s] && vi(s) !== 0) TB.chipsToBet(s, 3 * T.rules.bb + T.rules.sb);
  TB.layout();
  return true;
}"""

# 사이드 팟이 둘 이상인 올인 판: 팟 글자가 두 줄(메인 / 사이드 N개)이 되고, 금액이 아주 클 때
STRESS3 = """() => {
  const h = window.__holdem, T = h.T, TB = h.TB;
  T.pots = [{ amount: 12345000, eligible: [] }, { amount: 23455000, eligible: [] }, { amount: 99995000, eligible: [] }];
  TB.potText(0); TB.layout();
  return document.getElementById('potL').innerText;
}"""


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
        ov = await page.evaluate(OVERLAP)
        print(f'  {W}x{H} {name}: ' + ('겹침 없음' if not ov['hits'] else '겹침 ' + ' · '.join(ov['hits'][:12])) + f" · 패널 위 공백 {ov['gap']}px · k {ov['k']}")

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
    # 가장 붐비는 때를 억지로 만든다: 새 판 첫 차례에 모든 자리 패를 펼치고, 긴 말풍선 · 칩 · 위 자리 D 버튼 · 큰 팟
    await until('() => window.__holdem.K.on && window.__holdem.T.street === 0 && window.__holdem.T.board.length === 0', limit=3000)
    await js(STRESS1); await adv(1500); await js(STRESS2); await adv(1500); await js('() => window.__holdem.TB.layout()'); await adv(200)
    await shot('5-busy')
    await js(STRESS3); await adv(300)
    await shot('6-side')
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
