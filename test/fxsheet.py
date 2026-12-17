# 세트 효과를 잘게 나눠 찍어 한 장으로: python3 test/fxsheet.py SET SCENE OUT [W H] [간격 ms] [길이 ms] [열]   (먼저 node tools/build.mjs)
# SCENE: win(내가 이김) | winother | fold | foldme | allin | bet     환경 변수: SCALE · SKIP(ms) · FOCUS=cards|me,번호,폭,높이 · CROP=x,y,w,h
import asyncio, sys, pathlib, threading, http.server, functools, io, os
from playwright.async_api import async_playwright
from PIL import Image
ROOT = pathlib.Path('/home/claude/holdem')
SET, SCENE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
W, H = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (390, 844)
STEP = int(sys.argv[6]) if len(sys.argv) > 6 else 150
TOTAL = int(sys.argv[7]) if len(sys.argv) > 7 else 2700
COLS = int(sys.argv[8]) if len(sys.argv) > 8 else 6
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'dist/demo')))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv.server_address[1]
FIRE = {
  'win': "() => { const h = window.__holdem; h.TB.winFx(h.T.me, true, h.T.hole[h.T.me] || []); return true; }",
  'winother': "() => { const h = window.__holdem, s = window.__pv.other(1); h.TB.winFx(s, true, []); return s; }",
  'fold': "() => { const h = window.__holdem, s = window.__pv.other(0); h.TB.foldCards(s); setTimeout(() => {}, 0); return s; }",
  'foldme': "() => { const h = window.__holdem; h.TB.foldCards(h.T.me); return true; }",
  'allin': "() => { const h = window.__holdem, s = window.__pv.other(2); h.TB.chipsToBet(s, (h.T.seats[s].bet || 0) + 3000, true); h.TB.actFx(s, 'call', true); return s; }",
  'check': "() => { const h = window.__holdem, s = window.__pv.other(1); h.TB.actFx(s, 'check'); return s; }",
  'flip': "() => { const h = window.__holdem; return h.TB.flipDemo ? h.TB.flipDemo() : 'no flipDemo'; }",
  'bet': "() => { const h = window.__holdem, s = window.__pv.other(1); h.TB.chipsToBet(s, (h.T.seats[s].bet || 0) + 400); h.TB.actFx(s, 'bet'); return s; }",
}
HELP = '''() => { const h = window.__holdem, T = h.T, TB = h.TB; window.__pv = {
  other: (k) => { const ids = T.seats.map((s, i) => (s && i !== T.me && !s.folded && T.hole[i] && T.hole[i].length ? i : -1)).filter((i) => i >= 0); return ids[k % ids.length]; },
  dress: (set) => { TB.setDeck(set); T.seats.forEach((s) => { if (s) s.set = set; }); document.querySelectorAll('.avf').forEach((f) => { f.dataset.set = set; }); } }; return true; }'''
async def main():
    port = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2 if W < 900 else 1)
        page = await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text else None)
        await page.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
        await page.add_init_script('window.__manualClock = true;')
        await page.goto(f'http://127.0.0.1:{port}/index.html#demo'); await page.wait_for_timeout(500)
        adv = lambda ms: page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
        js = lambda s: page.evaluate(s)
        await js(HELP)
        await js("() => { const h = window.__holdem, m = h.conn.me; m.gold = 1e6; m.decks = (m.decks || []).concat(['%s']); m.deck = '%s'; h.T.timed = false; h.renderHome(''); }" % (SET, SET))
        await js("() => { const n = window.__holdem.D.cardNode('%s'); document.body.appendChild(n); setTimeout(() => n.remove(), 50); return true; }" % SET)
        await page.wait_for_timeout(700)
        await page.click('#dot'); await adv(900)
        await js('() => window.__holdem.xSet(20000)'); await adv(1300)
        await js("() => { window.__pv.dress('%s'); window.__holdem.xConfirm(); return true; }" % SET)
        for _ in range(400):
            if await js('() => window.__holdem.K.on'): break
            await adv(100)
        await js("() => { window.__pv.dress('%s'); return true; }" % SET); await adv(200)
        box = await js("() => { const f = document.getElementById('felt').getBoundingClientRect(); return [f.left, f.top, f.width, f.height]; }")
        dpr = 2 if W < 900 else 1
        pad = 46
        crop = (max(0, int((box[0] - pad) * dpr)), max(0, int((box[1] - pad) * dpr)), int(min(W, box[0] + box[2] + pad) * dpr), int(min(H, box[1] + box[3] + pad + (120 if SCENE in ('foldme',) else 0)) * dpr))
        if os.environ.get('CROP'):
            cx_, cy_, cw_, ch_ = [float(v) for v in os.environ['CROP'].split(',')]
            crop = (int(cx_ * dpr), int(cy_ * dpr), int((cx_ + cw_) * dpr), int((cy_ + ch_) * dpr))
        FOC = {
          'cards': "(k) => { const h = window.__holdem, s = window.__pv.other(k), r = h.T.hole[s][0].el.getBoundingClientRect(), r2 = h.T.hole[s][h.T.hole[s].length - 1].el.getBoundingClientRect(); return [(r.left + r2.right) / 2, (r.top + r2.bottom) / 2]; }",
          'bet': "(k) => { const h = window.__holdem, s = window.__pv.other(k), b = document.querySelectorAll('.seat')[0]; const t = h.TB.betPoint ? h.TB.betPoint(s) : null; return t ? [t.x, t.y] : null; }",
          'me': "(k) => { const h = window.__holdem, c = h.T.hole[h.T.me], r = c[0].el.getBoundingClientRect(), r2 = c[c.length - 1].el.getBoundingClientRect(); return [(r.left + r2.right) / 2, (r.top + r2.bottom) / 2]; }",
        }
        if os.environ.get('FOCUS'):
            kind, kk, fw_, fh_ = os.environ['FOCUS'].split(',')
            pt = await page.evaluate(FOC[kind], int(kk))
            print('focus', pt)
            if pt:
                crop = (max(0, int((pt[0] - float(fw_) / 2) * dpr)), max(0, int((pt[1] - float(fh_) / 2) * dpr)), int((pt[0] + float(fw_) / 2) * dpr), int((pt[1] + float(fh_) / 2) * dpr))
        print(SCENE, 'fire', await js(FIRE[SCENE]))
        frames = []; t = 0
        if os.environ.get('SKIP'): await adv(int(os.environ['SKIP']))
        while t <= TOTAL:
            png = await page.screenshot(type='jpeg', quality=86)
            frames.append(Image.open(io.BytesIO(png)).crop(crop))
            await adv(STEP); await page.wait_for_timeout(20); t += STEP
        fw, fh = frames[0].size; sc = float(os.environ['SCALE']) if os.environ.get('SCALE') else (min(1.0, 330 / fw) if W < 900 else min(1.0, 560 / fw))
        fw2, fh2 = int(fw * sc), int(fh * sc); rows = (len(frames) + COLS - 1) // COLS
        sheet = Image.new('RGB', (COLS * fw2 + (COLS - 1) * 6, rows * fh2 + (rows - 1) * 6), (30, 30, 30))
        for i, f in enumerate(frames): sheet.paste(f.resize((fw2, fh2), Image.LANCZOS), ((i % COLS) * (fw2 + 6), (i // COLS) * (fh2 + 6)))
        sheet.save(OUT, quality=86); print(OUT, sheet.size, len(frames), 'frames', 'errors', errs[:4])
        await b.close()
asyncio.run(main())
