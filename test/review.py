import re
# 검토용: 모든 화면을 한 번에 찍는다 (데모 빌드 = 홈·시트·한 판 / 사이트 빌드 + 가짜 서버 = 첫 화면·로그인·가입).
# 찍을 때마다 그 화면에서 ① 44px 보다 작은 누르는 곳 ② 잘린 글자 ③ 화면 밖으로 넘친 것 을 함께 적는다.
# 쓰는 법: node tools/build.mjs && python3 test/review.py OUT_DIR [W H] [lang] [scheme] [site|demo|all]
import asyncio, json, os, sys, time, pathlib, threading, http.server, functools
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
FONTS = ROOT / 'vendor'
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
W, H = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (390, 844)
LANG = sys.argv[4] if len(sys.argv) > 4 else 'ko'
SCHEME = sys.argv[5] if len(sys.argv) > 5 else 'light'
WHAT = sys.argv[6] if len(sys.argv) > 6 else 'all'
API = json.loads((ROOT / 'config.json').read_text())['url']
ORIGIN = 'https://holdem.test'
TAG = f'{W}-{LANG}' + ('' if SCHEME == 'light' else '-dark')
AUDIT = []

# 화면에 보이는 누르는 곳·글자를 살핀다
CHECK = r'''() => {
  const vw = innerWidth, vh = innerHeight, out = { small: [], clipped: [], off: [] };
  const vis = (e) => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05 || n.hidden) return false; } return e.getClientRects().length > 0; };
  const top = (e) => { const r = e.getBoundingClientRect(), x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2)); const t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t) || t.contains(e)); };
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '')) + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 18) + '"';
  for (const e of document.querySelectorAll('button, a[href], input, [role=button], .chipcol, .press')) {
    if (!vis(e) || e.disabled || !top(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
    // 누르는 넓이: 자기 크기와 ::before/::after 로 넓힌 넓이 중 큰 것
    let w = r.width, h = r.height;
    for (const ps of ['::before', '::after']) { const c = getComputedStyle(e, ps); if (c.content !== 'none' && c.position === 'absolute') { const iw = parseFloat(c.width), ih = parseFloat(c.height); if (iw > w) w = iw; if (ih > h) h = ih; } }
    if (w < 43.5 || h < 43.5) out.small.push(name(e) + ' ' + Math.round(w) + 'x' + Math.round(h));
    if (r.left < -1 || r.right > vw + 1) out.off.push(name(e) + ' x:' + Math.round(r.left) + '~' + Math.round(r.right));
  }
  for (const e of document.querySelectorAll('h1, h2, h3, p, span, b, small, button, a, li, label, div')) {
    if (!vis(e) || !e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const cs = getComputedStyle(e);
    if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && (e.scrollWidth > e.clientWidth + 1 || (cs.whiteSpace === 'nowrap' && e.scrollWidth > e.clientWidth + 1))) out.clipped.push(name(e) + ' ' + e.clientWidth + '<' + e.scrollWidth);
    const r = e.getBoundingClientRect();
    if (r.width > 0 && (r.right > vw + 1 || r.left < -1) && r.top < vh && r.bottom > 0) out.off.push(name(e) + ' x:' + Math.round(r.left) + '~' + Math.round(r.right));
  }
  out.scrollX = document.documentElement.scrollWidth > vw + 1;
  return out;
}'''

async def new_page(b, storage=None):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, color_scheme=SCHEME, locale='ko-KR' if LANG == 'ko' else 'en-US')
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'ERR_' not in m.text else None)
    async def font(route):
        # 웹폰트는 vendor/ 에 받아 둔 파일로 (없으면 막는다: 바깥으로 나가지 않는다)
        url = route.request.url
        for key, base in (('/pretendard@1.3.9/', FONTS / 'pretendard/package'), ('/npm/', FONTS / 'npm')):
            if key in url:
                f = base / re.sub(r'^((?:@[^/]+/)?[^/@]+)@[^/]+', r'\1', url.split(key, 1)[1].split('?')[0])
                if f.exists(): return await route.fulfill(path=str(f))
        await route.abort()
    await page.route('**/cdn.jsdelivr.net/**', font)
    seed = 'try { if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; localStorage.setItem("holdem:lang", %s); %s } } catch (e) {}' % (
        json.dumps(LANG), ''.join('localStorage.setItem(%s, %s);' % (json.dumps(k), json.dumps(json.dumps(v))) for k, v in (storage or {}).items()))
    await page.add_init_script(seed)
    if EXTRA_CSS:  # REVIEW_CSS=파일: 후보 비교용 스타일을 덧씌운다 (폰트·배경 후보를 같은 화면으로 찍을 때)
        await page.add_init_script('document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = %s; document.head.appendChild(s); });' % json.dumps(EXTRA_CSS))
    return ctx, page, errs

N = [0]; PART = ['a']
import os
EXTRA_CSS = open(os.environ['REVIEW_CSS'], encoding='utf-8').read() if os.environ.get('REVIEW_CSS') else ''
ONLY = [k for k in os.environ.get('REVIEW_ONLY', '').split(',') if k]
async def shot(page, name, note=''):
    N[0] += 1
    if ONLY and not any(k in name for k in ONLY): return
    if EXTRA_CSS:
        try: await page.evaluate('document.fonts.ready')
        except Exception: pass
    f = f'{TAG}-{PART[0]}{N[0]:02d}-{name}.jpg'
    await page.screenshot(path=str(OUT / f), type='jpeg', quality=74)
    try: a = await page.evaluate(CHECK)
    except Exception as e: a = {'error': str(e)}
    AUDIT.append({'shot': f, 'note': note, **a})

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(d):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(d)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv.server_address[1]

async def demo(b):
    PART[0] = 'd'; N[0] = 0
    ctx, page, errs = await new_page(b)
    await page.add_init_script('window.__manualClock = true;')
    await page.goto(f'http://127.0.0.1:{serve(ROOT / "dist/demo")}/index.html#demo'); await page.wait_for_timeout(600)
    js = page.evaluate
    async def adv(ms): await js('(ms) => window.__holdem.A.advance(ms)', ms)
    async def tap(sel, ms=450): await page.click(sel); await adv(ms); await page.wait_for_timeout(60)
    async def close(ms=350):
        await js("() => { const s = document.querySelector('.sheet:not([hidden])'); const c = s && (s.querySelector('[data-close]') || s.querySelector('.txt')); if (c) c.click(); }"); await adv(ms)
    async def att_close():  # 출석부의 닫기는 받은 직후 0.5초는 듣지 않는다 (겹친 누름 막기)
        await page.wait_for_timeout(520); await page.click('#attClose'); await adv(350)
    await adv(400)
    await shot(page, 'home-first', '처음 연 홈 (골드 1만, 자수정 0)')
    # 리그가 여럿 열린 상태로 바꿔 목록·상점을 본다 (화면만)
    await js("() => { const h = window.__holdem, me = h.conn.me; me.gold = 412500; me.league = 3; me.gems = 340; h.renderHome(''); }")
    await adv(300); await shot(page, 'home', '홈 (플래티넘까지 열림)')
    await tap('#hLeague'); await shot(page, 'league', '리그 시트')
    await js("() => { const s = document.getElementById('shLeague'); s.scrollTop = s.scrollHeight; }"); await page.wait_for_timeout(80); await shot(page, 'league-end', '리그 시트 끝'); await close()
    await tap('#tabShop'); await shot(page, 'shop-skin', '상점: 캐릭터')
    await js("() => { const b = [...document.querySelectorAll('#shop button')].find((x) => !x.disabled && x.getAttribute('aria-pressed') !== 'true'); if (b) b.click(); }"); await adv(300); await shot(page, 'shop-skin-pick', '상점: 캐릭터 하나 고름')
    await tap('#shopTab [data-v=deck]', 900); await shot(page, 'shop-deck', '상점: 세트')
    await js("() => { const s = document.getElementById('shShop'); s.scrollTop = s.scrollHeight; }"); await page.wait_for_timeout(80); await shot(page, 'shop-deck-end', '상점: 세트 끝'); await close()
    await tap('#hSkin', 700); await shot(page, 'mine', '내 캐릭터 · 세트'); await close()
    await tap('#hRank', 700); await shot(page, 'rank', '랭킹'); await close()
    # 출석부: 받기 전 → 받은 직후 → (화면만) 여섯 칸을 받고 7일차 차례
    await tap('#hAtt', 600); await shot(page, 'att', '출석부: 1일차 받기 전')
    await page.click('#attGo'); await adv(400); await page.wait_for_timeout(150); await shot(page, 'att-got', '출석부: 받은 직후'); await att_close()
    await js("() => { const h = window.__holdem, me = h.conn.me; me.attN = 6; me.attDay = 0; h.renderHome(''); }"); await adv(100)
    await tap('#hAtt', 600); await shot(page, 'att-day7', '출석부: 7일차 차례'); await att_close()
    await js("() => { const h = window.__holdem, me = h.conn.me; me.attN = 0; me.attDay = 0; h.renderHome(''); }"); await adv(100)
    await tap('#tabHist', 600); await shot(page, 'hist-empty', '기록: 비어 있음'); await close()
    await tap('#tabFriends', 700); await shot(page, 'friends', '친구')
    await page.click('#frList button[data-act=profile]'); await adv(600); await shot(page, 'friend-profile', '친구 프로필')
    if await js("() => !document.getElementById('shFriend').hidden"):
        await tap('#fpGift', 500); await shot(page, 'gift', '선물'); await tap('#giftBack', 400)
        await page.click('#fpHist'); await adv(700); await page.wait_for_timeout(150); await shot(page, 'friend-hist', '친구의 최근 경기'); await tap('#fhBack', 400); await tap('#fpBack', 400)
    if await js("() => document.getElementById('shFriends').hidden"): await tap('#tabFriends', 600)
    await tap('#frRoom', 500); await shot(page, 'room-open', '방 만들기: 공개'); await tap('#roomKind [data-v=private]', 250); await shot(page, 'room-private', '방 만들기: 비공개'); await tap('#roomBack', 400); await close()
    await tap('#tabSet', 500); await shot(page, 'settings', '설정')
    await tap('#btnNick', 500); await shot(page, 'nick', '닉네임 바꾸기'); await tap('#nickBack', 400)
    await tap('#btnGuide2', 500); await shot(page, 'guide', '족보'); await close()
    await js("() => { window.__holdem.openSettings && window.__holdem.openSettings(); }"); await adv(400)
    # 홀덤 배우기 (설정에서 바로 시작): 몇 걸음 본 뒤 그만둔다
    await tap('#btnTut', 1800); await shot(page, 'tut-1', '홀덤 배우기 1')
    for k in range(2, 7):
        if await js("() => !document.getElementById('tut').hidden && !document.getElementById('tutNext').hidden"):
            await page.click('#tutNext'); await adv(2200); await shot(page, f'tut-{k}', f'홀덤 배우기 {k}')
    await page.click('#btnLeave'); await adv(1200); await page.wait_for_timeout(200)
    # 처음 가입했을 때 묻는 시트 (화면만)
    await js("() => { const s = document.getElementById('shTut'), sc = document.getElementById('scrim'); s.hidden = false; sc.hidden = false; s.style.transform = 'none'; s.style.opacity = '1'; sc.style.opacity = '1'; }"); await page.wait_for_timeout(80)
    await shot(page, 'tut-ask', '홀덤 배우기: 처음 묻기 (가입 직후)')
    await js("() => { const s = document.getElementById('shTut'), sc = document.getElementById('scrim'); s.hidden = true; sc.hidden = true; s.style.transform = ''; s.style.opacity = ''; sc.style.opacity = ''; }")
    # 골드가 떨어진 홈
    await js("() => { const h = window.__holdem, me = h.conn.me; me.gold = 120; h.renderHome(''); }"); await adv(200); await shot(page, 'home-broke', '홈: 골드가 떨어짐')
    await js("() => { const h = window.__holdem, me = h.conn.me; me.gold = 412500; me.settings.league = 0; h.chooseLeague(0); h.renderHome(''); }"); await adv(300)

    # ── 한 판 ──
    await page.click('#dot'); await adv(200); await shot(page, 'bloom', '점이 펼쳐지는 중'); await adv(700)
    await shot(page, 'exchange', '칩 바꾸기 (처음)')
    await js('() => window.__holdem.xSet(2000)'); await adv(900); await shot(page, 'exchange-2000', '칩 2,000 을 골랐을 때')
    await js("() => { window.__holdem.xConfirm(); }"); await adv(350); await shot(page, 'matching', '매칭 대기'); await adv(900)
    seen = set(); hands = 0; raised = False; folded = False; left_shot = False; asked_x = False
    async def st(): return await js("""() => { const h = window.__holdem, T = h.T; return { k: h.K.on, x: h.X.on, hand: T.handNo, cards: document.querySelectorAll('#Lcards .card').length, board: T.board.length, sd: Object.keys(T.sd).length,
        win: !!document.querySelector('.seat.win, .seat.tie'), meWin: !!document.querySelector('.seat.me.win'), toast: !document.getElementById('toast').hidden, gem: !!document.querySelector('.floater.gem'), live: T.live, staged: h.K.staged,
        canRaise: !!(h.K.L && h.K.L.canRaise), toCall: h.K.L ? h.K.L.toCall : 0, screen: h.S.screen, m: h.M.on } }""")
    for i in range(4200):
        s = await st()
        def once(k):
            if k in seen: return False
            seen.add(k); return True
        if s['screen'] != 'table': break
        if s['cards'] >= 4 and s['cards'] <= 10 and s['board'] == 0 and not s['k'] and once('deal'): await shot(page, 'deal', '카드를 나눠 주는 중')
        if s['k'] and once('myturn'): await shot(page, 'my-turn', '내 차례')
        if s['k'] and s['canRaise'] and not raised:
            raised = True
            await page.click('#aRight'); await adv(350); await shot(page, 'raise-min', '레이즈: 최소')
            await page.click('#presets [data-p=pot]'); await adv(450); await shot(page, 'raise-pot', '레이즈: 팟')
            await js('() => window.__holdem.kMain()'); await adv(300); await shot(page, 'raise-sent', '레이즈를 낸 직후')
            continue
        if s['board'] == 3 and once('flop'): await adv(500); await shot(page, 'flop', '플랍')
        if s['sd'] and once('showdown'): await adv(300); await shot(page, 'showdown', '쇼다운')
        if s['win'] and once('award'): await adv(350); await shot(page, 'award', '팟을 가져가는 중')
        if s['meWin'] and once('mewin'): await adv(250); await shot(page, 'award-me', '내가 이겼을 때')
        if s['toast'] and once('toast'): await shot(page, 'toast', '위쪽 알림')
        if s['gem'] and once('gem'): await shot(page, 'gem', '자수정 +N')
        if s['x'] and once('rebuy'):
            await shot(page, 'exchange-mid', '판 사이 칩 바꾸기'); await js("() => { window.__holdem.xSet(2000); window.__holdem.xConfirm(); }"); await adv(400); continue
        if s['x']: await js("() => { window.__holdem.xSet(2000); window.__holdem.xConfirm(); }"); await adv(400); continue
        if s['live'] and s['hand'] >= 2 and not asked_x and not s['k']:
            asked_x = True; await page.click('#btnX'); await adv(200); await shot(page, 'rebuy-armed', '칩 더 바꾸기를 눌러 둠')
        if s['k']:
            if s['hand'] >= 3 and not folded and s['toCall'] > 0:
                folded = True; await js('() => window.__holdem.kLeft()'); await adv(700); await shot(page, 'folded', '접은 뒤'); continue
            if s['hand'] >= 4 and not left_shot:
                left_shot = True
                await page.click('#btnLeave'); await adv(450); await shot(page, 'leave-ask', '판 도중 일어나기 확인')
                await js("() => { const s = document.querySelector('#shLeave [data-close]'); s && s.click(); }"); await adv(400)
            await js('() => window.__holdem.kMain()')
        if s['hand'] >= 16 or (s['hand'] >= 5 and {'showdown', 'award', 'mewin', 'gem', 'rebuy'} <= seen): break
        await adv(100)
    await shot(page, 'table-rest', '판 사이 테이블')
    # 족보 · 칩 더 바꾸기 버튼
    await page.click('#btnGuide'); await adv(450); await shot(page, 'guide-table', '테이블에서 족보'); await close()
    # 일어나기
    await js("""() => { const h = window.__holdem, orig = h.conn.leave.bind(h.conn); h.conn.leave = () => new Promise((r) => { window.__go = () => orig().then(r); }); }""")
    await page.click('#btnLeave'); await adv(300)
    if await js("() => !document.getElementById('shLeave').hidden"): await page.click('#btnLeaveGo'); await adv(100)
    await adv(500); await page.wait_for_timeout(300); await shot(page, 'leaving', '일어나는 중')
    await js('() => window.__go && window.__go()'); await page.wait_for_timeout(120); await adv(10); await page.wait_for_timeout(260); await adv(900); await page.wait_for_timeout(100)
    await shot(page, 'home-after', '돌아온 홈')
    await tap('#tabHist', 600); await shot(page, 'hist', '기록'); await close()
    print('demo', TAG, 'seen', sorted(seen), 'errors', errs[:4])
    await ctx.close()

async def site(b):
    # 첫 화면 → 아이디 → (없는 아이디) 가입 / (있는 아이디) 로그인 → 오류 → 복구 코드
    plan = {'check': lambda body: {'exists': body.get('username') == 'minsu', 'email': 'x@id.holdem.invalid' if body.get('username') == 'minsu' else None}}
    ctx, page, errs = await new_page(b)
    cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'}
    async def fn(route):
        req = route.request
        if req.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
        body = json.loads(req.post_data or '{}'); op = body.get('op')
        await asyncio.sleep(0.15)
        if op == 'check': return await route.fulfill(status=200, headers=cors, json=plan['check'](body))
        if op == 'signup': return await route.fulfill(status=200, headers=cors, json={'error': 'taken'}) if body.get('username') == 'taken1' else await route.abort('connectionreset')
        if op == 'recover': return await route.fulfill(status=400, headers=cors, json={'error': 'bad_code'})
        await route.fulfill(status=401, headers=cors, json={'error': 'auth'})
    async def auth(route):
        if route.request.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
        await asyncio.sleep(0.15)
        await route.fulfill(status=400, headers=cors, json={'error': 'invalid_grant', 'error_description': 'Invalid login credentials', 'code': 400, 'error_code': 'invalid_credentials', 'msg': 'Invalid login credentials'})
    html = (ROOT / 'dist/site/index.html').read_text()
    async def root(route):
        rel = route.request.url[len(ORIGIN):].split('?')[0].lstrip('/')
        f = ROOT / 'dist/site' / rel
        if rel and '.' in rel.rsplit('/', 1)[-1] and f.is_file(): return await route.fulfill(path=str(f))
        await route.fulfill(status=200, content_type='text/html; charset=utf-8', body=html)
    await page.route(ORIGIN + '/**', root)
    await page.route(API + '/**', auth)
    await page.route(API + '/functions/v1/holdem', fn)
    await page.goto(ORIGIN + '/'); await page.wait_for_timeout(900)
    await shot(page, 'intro', '사이트 첫 화면')
    await page.click('#authGo'); await page.wait_for_timeout(700); await shot(page, 'auth-id', '아이디 입력')
    await page.click('#authGo'); await page.wait_for_timeout(500); await shot(page, 'auth-id-empty', '아이디를 비우고 다음')
    await page.fill('#authId', 'A!'); await page.click('#authGo'); await page.wait_for_timeout(500); await shot(page, 'auth-id-bad', '아이디 형식 오류')
    await page.fill('#authId', 'newbie77'); await page.click('#authGo'); await page.wait_for_timeout(900); await shot(page, 'auth-signup', '없는 아이디: 가입')
    for sel, val in (('#authNick', '새벽감자'), ('#authPw', 'dummy-not-a-real-password')):
        if await page.evaluate("(s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }", sel): await page.fill(sel, val)
    await shot(page, 'auth-signup-filled', '가입: 채운 뒤')
    await page.click('#authGo'); await page.wait_for_timeout(700); await shot(page, 'auth-signup-pw', '가입: 비밀번호')
    await page.fill('#authPw', 'dummy-not-a-real-password'); await page.click('#authGo'); await page.wait_for_timeout(1300); await shot(page, 'auth-signup-neterr', '가입: 서버에 닿지 않을 때')
    for _ in range(3):
        if await page.evaluate("() => { const e = document.getElementById('authBack'); return !!e && e.offsetParent !== null; }"): await page.click('#authBack'); await page.wait_for_timeout(350)
    if await page.evaluate("() => document.getElementById('auth').dataset.step === 'intro'"): await page.click('#authGo'); await page.wait_for_timeout(500)
    await page.fill('#authId', 'minsu'); await page.click('#authGo'); await page.wait_for_timeout(900); await shot(page, 'auth-login', '있는 아이디: 로그인')
    await page.fill('#authPw', 'dummy-not-a-real-password'); await page.click('#authGo'); await page.wait_for_timeout(1000); await shot(page, 'auth-login-wrong', '로그인: 비밀번호가 틀림')
    if await page.evaluate("() => { const e = document.getElementById('authForgot'); return !!e && e.offsetParent !== null; }"):
        await page.click('#authForgot'); await page.wait_for_timeout(600); await shot(page, 'auth-recover', '비밀번호를 잊었어요')
        await page.fill('#authCode', 'ABCD-EFGH-JKLM')
        if await page.evaluate("() => document.getElementById('authPw').offsetParent !== null"): await page.fill('#authPw', 'dummy-not-a-real-password')
        await page.click('#authGo'); await page.wait_for_timeout(900); await shot(page, 'auth-recover-bad', '복구 코드가 틀림')
    print('site', TAG, 'errors', errs[:4])
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        if WHAT in ('all', 'site'): await site(b)
        if WHAT in ('all', 'demo'): await demo(b)
        await b.close()
    (OUT / f'{TAG}-audit.json').write_text(json.dumps(AUDIT, ensure_ascii=False, indent=1))
asyncio.run(main())
