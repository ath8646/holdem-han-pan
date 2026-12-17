# 실제 서비스용 화면(dist/site) 둘을 가짜 서버(test/online-server.mjs: 진짜 서버 함수 + 가짜 DB)에 붙여 같이 돌려 본다.
# 2026-12-17 에 만든 네 가지를 확인한다: 초대 링크(공유 단추 · 링크로 들어오기) · 한 턴을 흘려보내면 홈으로(화면이 켜져 있을 때 · 꺼졌을 때)
#   · 뒤로가기로 예전 계정 · 예전 테이블이 되살아나지 않는지 · 다른 탭에서 계정이 바뀌면 따라 바뀌는지.
# 쓰는 법: node tools/build.mjs && python3 test/online.py [찍은 화면을 둘 폴더]      (틀리면 1 로 끝난다)
# 여기서 쓰는 계정 · 비밀번호는 이 시험 안에서만 있는 가짜다 (진짜 서버와 연결이 없다).
import asyncio, json, os, pathlib, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
PW = 'dummy-not-a-real-password'
ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]
fails = []

def check(ok, what, extra=''):
    print(('  ok   ' if ok else '  FAIL ') + what + (' — ' + str(extra) if extra and not ok else ''))
    if not ok: fails.append(what)

def post(port, path, body, tok='anon'):
    req = urllib.request.Request(f'http://127.0.0.1:{port}{path}', data=json.dumps(body).encode(), headers={'content-type': 'application/json', 'authorization': 'Bearer ' + tok}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=20) as r: return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        return json.loads(e.read() or b'{}')

async def main():
    srv = subprocess.Popen(['node', 'test/online-server.mjs'], cwd=ROOT, stdout=subprocess.PIPE, stderr=open('/tmp/online-server.log', 'w'), text=True)
    try:
        port = int(srv.stdout.readline().strip())
        base = f'http://127.0.0.1:{port}'
        st = lambda body=None: post(port, '/__test', body or {})
        for u in ['anna', 'bora', 'cora', 'dana']:
            r = post(port, '/functions/v1/holdem', {'op': 'signup', 'username': u, 'password': PW, 'nickname': u.capitalize()})
            assert r.get('ok'), r
        ids = {x['user']: x['id'] for x in st()['users']}
        gold = lambda u: next(x['gold'] for x in st()['users'] if x['user'] == u)
        seated_as = lambda name: any(x and x['name'] == name for r in st()['rooms'] for x in r['seats'])  # 앞 시험이 남긴 다른 사람의 자리는 세지 않는다
        sess = lambda u: {'access_token': 'tok-' + ids[u], 'token_type': 'bearer', 'expires_in': 86400, 'expires_at': int(time.time()) + 86400, 'refresh_token': 'r-' + ids[u],
                          'user': {'id': ids[u], 'aud': 'authenticated', 'role': 'authenticated', 'email': u + '@id.holdem.invalid'}}

        async with async_playwright() as p:
            # 뒤로가기로 얼려 둔 페이지를 꺼내는 일(bfcache)을 진짜로 겪어 보려고, 자동 조종 때 꺼지는 그 기능을 다시 켠다
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'], ignore_default_args=['--disable-back-forward-cache'])

            async def context(user=None, touch=False, w=390, h=800):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=touch, is_mobile=touch, locale='ko-KR')
                await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
                await ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
                # 페이지가 보일 때마다(새로 열렸는지 · 얼렸다 꺼냈는지) 적어 둔다
                await ctx.add_init_script("addEventListener('pageshow', (e) => { try { sessionStorage.__ps = (sessionStorage.__ps || '') + (e.persisted ? 'P' : 'n'); } catch (x) {} });")
                if touch: await ctx.add_init_script("navigator.share = (d) => { window.__shared = d; return Promise.resolve(); };")
                if user:
                    await ctx.add_init_script("try { if (!localStorage.__seeded) { localStorage.__seeded = '1'; localStorage.setItem('holdem-auth', %s); } } catch (e) {}" % json.dumps(json.dumps(sess(user))))
                return ctx

            async def page_of(ctx, path='/'):
                pg = await ctx.new_page(); pg.errs = []
                pg.on('pageerror', lambda e: pg.errs.append(str(e)))
                await pg.goto(base + path)
                return pg

            H = "window.__holdem"
            home = lambda pg, t=15000: pg.wait_for_function(f"() => {H} && !{H}.S.booting && {H}.S.screen === 'home' && !!{H}.conn.me.name", timeout=t)
            seated = lambda pg, t=20000: pg.wait_for_function(f"() => {H} && {H}.S.screen === 'table' && !{H}.X.on && !{H}.M.on && {H}.T.seats.filter(Boolean).length >= 1 && {H}.T.me >= 0", timeout=t)
            who = lambda pg: pg.evaluate(f"() => ({{ name: {H}.conn.me.name, id: {H}.conn.me.id, screen: {H}.S.screen, say: (document.getElementById('homeSay') || {{}}).textContent, table: !document.getElementById('table').hidden }})")
            async def shot(pg, name):
                if OUT: OUT.mkdir(parents=True, exist_ok=True); await pg.screenshot(path=str(OUT / (name + '.jpg')), type='jpeg', quality=82)
            async def make_room(pg, buy=1000):
                await pg.evaluate(f"() => {{ {H}.enter({{ create: true, open: false }}); }}")
                await pg.wait_for_function(f"() => {H}.X.on && !{H}.S.busy || {H}.X.on", timeout=10000); await pg.wait_for_timeout(900)
                await pg.evaluate(f"(n) => {{ {H}.xSet(n); {H}.xConfirm(); }}", buy)
                await pg.wait_for_function(f"() => !!{H}.T.code && !{H}.X.on", timeout=20000)
                return await pg.evaluate(f"() => {H}.T.code")
            async def buy_in(pg, buy=1000):
                await pg.wait_for_function(f"() => {H}.S.screen === 'table' && {H}.X.on", timeout=15000); await pg.wait_for_timeout(900)
                await pg.evaluate(f"(n) => {{ {H}.xSet(n); {H}.xConfirm(); }}", buy)
                await pg.wait_for_function(f"() => !{H}.X.on && !!{H}.T.code", timeout=20000)

            # ───── 1. 공유 단추 · 초대 링크 · 한 턴을 흘려보내면 홈으로 (화면이 켜져 있을 때) ─────
            if not ONLY or '1' in ONLY:
                print('1. 초대 링크와 한 턴 규칙')
                ca, cb = await context('anna'), await context()
                pa = await page_of(ca); await home(pa)
                # 게임 시작 테이블(코드 없는 테이블)과 홈에서는 공유 단추가 없다
                check(await pa.evaluate("() => document.getElementById('btnShare').hidden"), '방이 아닌 곳에서는 공유 단추가 없다')
                code = await make_room(pa)
                st({'turnMs': 5000})
                check(len(code) == 6, '비공개 방을 만들었다', code)
                check(await pa.evaluate("() => { const b = document.getElementById('btnShare'), r = b.getBoundingClientRect(); return !b.hidden && r.width >= 44 && r.height >= 44 && b.getAttribute('aria-label') === '초대 링크를 보내요'; }"), '방에서는 공유 단추가 보인다 (44px 이상 · 읽어 주는 이름)')
                head = await pa.evaluate("() => { const m = document.getElementById('tMeta'), t = document.querySelector('.t-tools'); const a = m.getBoundingClientRect(), b = t.getBoundingClientRect(); return { meta: m.textContent, over: a.right > b.left + 0.5, clip: m.scrollWidth > m.clientWidth + 1, tools: [...t.children].filter((x) => !x.hidden).length }; }")
                check(not head['over'] and not head['clip'] and head['tools'] == 4 and code in head['meta'], '단추가 하나 늘어도 방 이름 줄과 겹치거나 잘리지 않는다', head)
                await shot(pa, '1-room-share-button')
                await pa.click('#btnShare'); await pa.wait_for_timeout(400)
                link = await pa.evaluate("() => navigator.clipboard.readText()")
                toast = await pa.evaluate("() => { const t = document.getElementById('toast'); return t.hidden ? '' : t.textContent; }")
                check(link == f'{base}/?room={code}', '공유 단추를 누르면 초대 링크가 복사된다', link)
                check(toast == '초대 링크를 복사했어요', '복사했다고 알려 준다', toast)
                await shot(pa, '1-room-share-copied')
                # 받은 사람(로그인 안 한 새 기기)이 링크를 연다
                pb = await page_of(cb, f'/?room={code}')
                await pb.wait_for_function("() => !document.getElementById('auth').hidden", timeout=10000)
                check('room=' not in pb.url, '주소에서 방 코드를 지운다', pb.url)
                if await pb.evaluate("() => document.getElementById('auth').dataset.step === 'intro'"): await pb.click('#authGo'); await pb.wait_for_timeout(500)
                sub = await pb.evaluate("() => document.getElementById('authSub').textContent")
                check(sub.startswith('초대받은 방이 있어요'), '로그인 화면이 초대받았다고 알려 준다', sub)
                await shot(pb, '1-invite-login')
                await pb.fill('#authId', 'bora'); await pb.click('#authGo')
                await pb.wait_for_function("() => document.getElementById('auth').dataset.step === 'pw'", timeout=10000)
                await pb.fill('#authPw', PW); await pb.click('#authGo')
                await pb.wait_for_function(f"() => {H}.S.screen === 'table' && {H}.X.on", timeout=20000); await pb.wait_for_timeout(700)
                say = await pb.evaluate("() => document.getElementById('say').textContent")
                check(say == '이 방 바이인은 얼마로 할까요?', '로그인하면 초대받은 방의 바이인 화면으로 바로 간다', say)
                await shot(pb, '1-invite-buyin')
                await buy_in(pb)
                check(await pb.evaluate(f"() => {H}.T.code") == code, '같은 방에 앉았다')
                # 판이 시작되고, 첫 차례인 사람이 아무것도 하지 않는다
                t0 = time.time(); idle = None
                while time.time() - t0 < 40:
                    s = st()['rooms'][0]
                    if s['active'] and s['toAct'] >= 0: idle = s['seats'][s['toAct']]['name']; break
                    await asyncio.sleep(0.3)
                check(idle in ('Anna', 'Bora'), '둘이 모여 판이 시작됐다', st()['rooms'])
                pi, po = (pa, pb) if idle == 'Anna' else (pb, pa)
                await pi.wait_for_function(f"() => {H}.K.on", timeout=15000)
                await shot(pi, '1-my-turn')
                await pi.wait_for_function(f"() => {H}.S.screen === 'home' && !{H}.S.leaving", timeout=30000)
                w = await who(pi)
                check(w['say'] == '시간이 다 돼서 자리에서 일어났어요' and not w['table'], '한 턴을 흘려보낸 사람은 홈으로 돌아온다', w)
                await shot(pi, '1-idle-home')
                await asyncio.sleep(1.5)
                s = st()
                check(all(x is None or x['name'] != idle for x in s['rooms'][0]['seats']) and s['members'] == 1, '서버에서도 자리가 비었다', s['rooms'][0]['seats'])
                lo = 'anna' if idle == 'Anna' else 'bora'
                check(9900 <= gold(lo) <= 10000, '남은 칩이 골드로 돌아왔다 (블라인드만 잃었다)', gold(lo))
                check(await po.evaluate(f"() => {H}.S.screen") == 'table', '남은 사람은 그대로 테이블에 있다')
                check(not pa.errs and not pb.errs, '화면 오류 없음', pa.errs + pb.errs)
                # 다시 맞출 때 자리가 없다는 답을 받으면 (자리를 비운 사이 내보내졌다) 홈으로 돌아온다
                await po.evaluate(f"() => {{ {H}.TB.push([{{ t: 'kick', gone: true }}]); }}")
                # (이 가짜 DB 에서는 칩을 딴 사람이 곧 랭킹 1위가 되어 왕관 알림이 뒤따라 뜬다: 홈에 그 문장이 뜬 순간을 잡는다)
                try: await po.wait_for_function("() => document.getElementById('homeSay').textContent === '자리를 비운 사이 시간이 다 돼서 테이블에서 나왔어요' && document.getElementById('table').hidden", timeout=20000, polling=50); ok = True
                except Exception: ok = False
                check(ok, '자리를 비운 사이 내보내진 사람도 홈으로 돌아온다', await who(po))
                await ca.close(); await cb.close()

            # ───── 2. 화면을 꺼 버린 사람: 서버가 제한 시간 뒤에 넘기고 자리에서 일으킨다 ─────
            if not ONLY or '2' in ONLY:
                print('2. 화면을 끈 사람')
                cc, cd = await context('cora'), await context('dana')
                pc = await page_of(cc); await home(pc)
                code = await make_room(pc); st({'turnMs': 5000})
                pd = await page_of(cd, f'/?room={code}')
                await buy_in(pd)
                check(True, '로그인해 있는 사람은 링크를 열면 바로 바이인 화면으로 간다')
                t0 = time.time(); idle = None
                while time.time() - t0 < 40:
                    s = st()['rooms'][-1]
                    if s['active'] and s['toAct'] >= 0: idle = s['seats'][s['toAct']]['name']; break
                    await asyncio.sleep(0.2)
                pi, po, ci = (pc, pd, cc) if idle == 'Cora' else (pd, pc, cd)
                lo = idle.lower()
                await pi.close()  # 차례인 사람이 창을 닫는다
                t0 = time.time(); gone = False
                while time.time() - t0 < 60:
                    s = st()['rooms'][-1]
                    if all(x is None or x['name'] != idle for x in s['seats']): gone = True; break
                    await asyncio.sleep(0.5)
                took = time.time() - t0
                check(gone, '창을 닫은 사람도 한 턴 뒤에 자리에서 일어난다 (남은 사람의 화면이 서버에 확인을 부탁한다)', st()['rooms'][-1])
                check(5 + 8 - 1 <= took <= 5 + 8 + 20, '제한 시간(시험: 5초) + 여유 8초쯤 뒤에: %.1f초' % took)
                check(9900 <= gold(lo) <= 10000, '칩은 골드로 돌아왔다', gold(lo))
                await po.wait_for_function(f"() => {H}.T.seats.filter(Boolean).length === 1", timeout=20000)
                check(True, '남은 사람의 화면에서도 그 자리가 비었다')
                await shot(po, '2-other-left-alone')
                pi2 = await page_of(ci); await home(pi2)
                w = await who(pi2)
                check(w['screen'] == 'home' and not w['table'] and w['name'] == idle, '다시 열면 홈에서 시작한다 (게임 중으로 돌아가지 않는다)', w)
                check(not po.errs and not pi2.errs, '화면 오류 없음', po.errs + pi2.errs)
                await cc.close(); await cd.close()

            # ───── 3. 뒤로가기: 예전 계정 · 예전 테이블이 되살아나지 않는다 ─────
            if not ONLY or '3' in ONLY:
                print('3. 뒤로가기')
                # 브라우저가 페이지를 얼려 두지 않았을 때 그 까닭을 받아 적는다 (알아보는 용도)
                async def reasons(ctx, pg):
                    cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.enable'); got = []
                    def walk(n):
                        for e in n.get('explanations', []): got.append(e.get('reason'))
                        for c in n.get('children', []): walk(c)
                    cdp.on('Page.backForwardCacheNotUsed', lambda e: ([got.append(x.get('reason')) for x in e.get('notRestoredExplanations', [])], walk(e.get('notRestoredExplanationsTree') or {})))
                    return got
                # (가) 얼려 둔 예전 화면이 그대로 꺼내지는 경우: Anna 의 홈을 떠난 사이 이 기기의 로그인이 Bora 로 바뀌었다.
                #      guard=False 는 이번에 넣은 처리를 꺼 본 것 — 예전처럼 Anna 의 화면이 되살아나는지(문제가 다시 나는지) 같이 본다
                for guard in (False, True):
                    ctx = await context('anna')
                    # 처리를 끈다 = 이번에 넣은 두 가지(꺼내지면 새로 열기 · 로그인이 바뀌면 새로 열기)가 소식을 못 받게 막는다
                    if not guard: await ctx.add_init_script("addEventListener('pageshow', (e) => { if (e.persisted) e.stopImmediatePropagation(); }, true); addEventListener('storage', (e) => e.stopImmediatePropagation(), true);")
                    pg = await page_of(ctx); await home(pg)
                    await pg.goto(base + '/icon-180.png'); await pg.wait_for_timeout(500)
                    await pg.evaluate("(s) => localStorage.setItem('holdem-auth', s)", json.dumps(sess('bora')))
                    # 얼렸다 꺼낸 화면은 「다 열렸다」는 소식이 따로 없어 자동 조종이 기다리다 멈춘다: 기다리지 않고 잠시 뒤에 본다
                    try: await pg.go_back(timeout=5000, wait_until='commit')
                    except Exception: pass
                    await pg.wait_for_timeout(2500)
                    try: await home(pg, 8000)
                    except Exception: pass
                    w = await who(pg); ps = await pg.evaluate("() => sessionStorage.__ps")
                    if not guard:
                        check(ps.endswith('P') and w['name'] == 'Anna', '(처리를 껐을 때) 얼려 둔 화면이 꺼내지면 예전 계정 Anna 의 홈이 그대로 보인다 — 문제가 이렇게 난다', (ps, w))
                        await shot(pg, '3-stale-account-without-fix')
                    else:
                        check(ps.endswith('Pn') and w['name'] == 'Bora' and w['screen'] == 'home', '(처리를 켰을 때) 꺼내진 화면을 쓰지 않고 새로 열어 지금 계정 Bora 가 된다', (ps, w))
                        check(await pg.evaluate("() => !document.documentElement.hasAttribute('data-stale')"), '새로 연 화면은 가려져 있지 않다')
                    print('       · 페이지가 보인 기록 (n 새로 열림 · P 얼렸다 꺼냄):', ps)
                    await ctx.close()
                    # 테이블에 앉은 채 다른 곳(로그인과 상관없는 페이지)에 갔다가 뒤로가기
                    ctx = await context('cora')
                    if not guard: await ctx.add_init_script("addEventListener('pageshow', (e) => { if (e.persisted) e.stopImmediatePropagation(); }, true); addEventListener('storage', (e) => e.stopImmediatePropagation(), true);")
                    pg = await page_of(ctx); await home(pg)
                    why = await reasons(ctx, pg)
                    await make_room(pg); await pg.wait_for_timeout(1500)
                    await pg.goto(base + '/icon-180.png'); await pg.wait_for_timeout(500)
                    try: await pg.go_back(timeout=5000, wait_until='commit')
                    except Exception: pass
                    await pg.wait_for_timeout(3000)
                    try: await pg.wait_for_function(f"() => {H} && !{H}.S.booting", timeout=8000)
                    except Exception: pass
                    w = await who(pg); ps = await pg.evaluate("() => sessionStorage.__ps")
                    if not guard:
                        print('       · (처리를 껐을 때) 테이블에서:', ps, w['screen'], '· 얼려 두지 않은 까닭:', sorted(set(why)))
                        if ps.endswith('P'):
                            check(w['screen'] == 'table' and w['table'], '(처리를 껐을 때) 얼려 둔 테이블 화면이 그대로 꺼내진다 — 게임 중으로 돌아간 것처럼 보인다', w)
                            await shot(pg, '3-stale-table-without-fix')
                    else:
                        check(w['screen'] == 'home' and not w['table'], '(처리를 켰을 때) 테이블에 앉은 채 떠났다가 뒤로가기를 눌러도 홈에서 시작한다', (ps, w))
                        print('       · 테이블에서:', ps, '· 얼려 두지 않은 까닭:', sorted(set(why)))
                        await pg.wait_for_timeout(1200)
                        check(not seated_as('Cora'), '남아 있던 자리도 서버에서 정리됐다', st()['rooms'])
                    await ctx.close()
                # (나) 실제로 하는 순서: 같은 탭에서 사이트의 다른 주소(영어 페이지)를 열고, 거기서 로그아웃한 뒤 Bora 로 로그인하고, 뒤로가기
                ctx = await context('anna')
                pg = await page_of(ctx); await home(pg)
                why = await reasons(ctx, pg)
                check((await who(pg))['name'] == 'Anna', 'Anna 로 로그인해 있다')
                await pg.goto(base + '/en/'); await home(pg)
                await pg.evaluate(f"async () => {{ await {H}.conn.logout(); }}")
                await pg.reload(); await pg.wait_for_function("() => !document.getElementById('auth').hidden", timeout=10000)
                if await pg.evaluate("() => document.getElementById('auth').dataset.step === 'intro'"): await pg.click('#authGo'); await pg.wait_for_timeout(400)
                await pg.fill('#authId', 'bora'); await pg.click('#authGo')
                await pg.wait_for_function("() => document.getElementById('auth').dataset.step === 'pw'", timeout=10000)
                await pg.fill('#authPw', PW); await pg.click('#authGo'); await home(pg)
                check((await who(pg))['name'] == 'Bora', '다른 계정(Bora)으로 로그인했다')
                await pg.go_back(); await pg.wait_for_timeout(1500); await home(pg)
                w = await who(pg); ps = await pg.evaluate("() => sessionStorage.__ps")
                check(w['name'] == 'Bora' and w['screen'] == 'home', '뒤로가기를 눌러도 지금 계정(Bora)이다', w)
                print('       페이지가 보인 기록:', ps, '· 얼려 두지 않은 까닭:', sorted(set(why)))
                # (다) 테이블에 앉은 채 다른 주소를 열었다가 뒤로가기
                why.clear()
                code = await make_room(pg)
                await pg.goto(base + '/en/'); await home(pg)
                await pg.go_back(); await pg.wait_for_timeout(1500); await home(pg)
                w = await who(pg); ps = await pg.evaluate("() => sessionStorage.__ps")
                check(w['screen'] == 'home' and not w['table'], '뒤로가기를 눌러도 게임 중으로 돌아가지 않는다', w)
                print('       페이지가 보인 기록:', ps, '· 얼려 두지 않은 까닭:', sorted(set(why)))
                check(not seated_as('Bora'), '서버에도 남은 자리가 없다', st()['rooms'])
                check(not pg.errs, '화면 오류 없음', pg.errs)
                await ctx.close()

            # ───── 4. 다른 탭에서 계정이 바뀌면 이 탭도 따라 바뀐다 ─────
            if not ONLY or '4' in ONLY:
                print('4. 다른 탭')
                ctx = await context('cora')
                p1 = await page_of(ctx); await home(p1)
                p2 = await page_of(ctx); await home(p2)
                await p2.evaluate(f"async () => {{ await {H}.conn.logout(); }}")
                await p1.wait_for_function("() => !document.getElementById('auth').hidden", timeout=10000)
                check(True, '다른 탭에서 로그아웃하면 이 탭도 로그인 화면이 된다')
                await p2.reload(); await p2.wait_for_function("() => !document.getElementById('auth').hidden", timeout=10000)
                if await p2.evaluate("() => document.getElementById('auth').dataset.step === 'intro'"): await p2.click('#authGo'); await p2.wait_for_timeout(400)
                await p2.fill('#authId', 'dana'); await p2.click('#authGo')
                await p2.wait_for_function("() => document.getElementById('auth').dataset.step === 'pw'", timeout=10000)
                await p2.fill('#authPw', PW); await p2.click('#authGo'); await home(p2)
                await p1.wait_for_function(f"() => {H} && !{H}.S.booting && {H}.S.screen === 'home' && {H}.conn.me.name === 'Dana'", timeout=15000)
                check((await who(p1))['name'] == 'Dana', '다른 탭에서 다른 계정으로 로그인하면 이 탭도 그 계정이 된다')
                check(not p1.errs and not p2.errs, '화면 오류 없음', p1.errs + p2.errs)
                await ctx.close()

            # ───── 5. 연습 페이지: 가입하고 뒤로가기를 눌러도 연습 테이블로 돌아가지 않는다 ─────
            if not ONLY or '5' in ONLY:
                print('5. 연습 페이지')
                ctx = await context()
                pg = await page_of(ctx)
                await pg.wait_for_function("() => !document.getElementById('auth').hidden", timeout=10000)
                await pg.click('#authTry'); await pg.wait_for_url('**/practice/'); await pg.wait_for_function(f"() => {H} && {H}.S.screen === 'table'", timeout=20000)
                n0 = await pg.evaluate("() => history.length")
                await pg.evaluate(f"() => {{ {H}.leave(); }}")
                await pg.wait_for_function("() => !location.pathname.includes('practice') && !document.getElementById('auth').hidden", timeout=15000)
                check(await pg.evaluate("() => history.length") == n0, '연습이 끝나 가입 화면으로 갈 때 방문 기록이 늘지 않는다 (연습 페이지를 덮어쓴다)')
                await pg.go_back(); await pg.wait_for_timeout(1500)
                check('practice' not in pg.url, '뒤로가기를 눌러도 연습 테이블로 가지 않는다', pg.url)
                await ctx.close()
                ctx = await context('anna'); pg = await page_of(ctx, '/practice/'); await home(pg)
                check('practice' not in pg.url and (await who(pg))['name'] == 'Anna', '로그인한 사람이 연습 주소로 오면 홈으로 보낸다', pg.url)
                await ctx.close()

            # ───── 6. 닫힌 방의 초대 링크 · 휴대폰의 공유 창 ─────
            if not ONLY or '6' in ONLY:
                print('6. 닫힌 방 · 휴대폰 공유')
                ctx = await context('anna', touch=True)
                pg = await page_of(ctx, '/?room=ZZZZZZ'); await home(pg)
                await pg.wait_for_function("() => document.getElementById('homeSay').textContent === '초대받은 방이 이미 닫혔어요'", timeout=10000)
                check('room=' not in pg.url, '없는 방의 링크: 홈에서 알려 주고 주소에서 지운다')
                await shot(pg, '6-invite-gone')
                code = await make_room(pg)
                await pg.tap('#btnShare'); await pg.wait_for_timeout(300)
                sh = await pg.evaluate("() => window.__shared || null")
                check(bool(sh) and sh['url'] == f'{base}/?room={code}' and code in sh['text'] and sh['title'] == '홀덤 한 판', '휴대폰에서는 기기의 공유 창을 연다', sh)
                await pg.evaluate(f"async () => {{ await {H}.leave(); }}"); await pg.wait_for_function(f"() => {H}.S.screen === 'home' && !{H}.S.leaving", timeout=20000)
                # 영어로 쓰는 사람의 링크는 영어 페이지로 간다
                await pg.evaluate("() => { document.querySelector('#optLang button[data-v=en]').click(); }")
                code = await make_room(pg)
                await pg.tap('#btnShare'); await pg.wait_for_timeout(300)
                sh = await pg.evaluate("() => window.__shared || null")
                check(bool(sh) and sh['url'] == f'{base}/en/?room={code}' and sh['title'] == 'One More Hand', '영어로 쓰는 사람의 링크는 영어 페이지로 간다', sh)
                check(not pg.errs, '화면 오류 없음', pg.errs)
                await ctx.close()
            # ───── 7. 스크립트가 다 받아지기 전에 단추를 눌러도 폼이 주소로 넘어가지 않는다 ─────
            if not ONLY or '7' in ONLY:
                print('7. 스크립트 전의 폼')
                import re
                html = (ROOT / 'dist/site/index.html').read_text()
                nob = re.sub(r'<script>(?:(?!</script>).)*</script>\s*</body>', '</body>', html, flags=re.S)
                assert nob != html
                ctx = await context()
                pg = await ctx.new_page()
                async def bare(route): await route.fulfill(status=200, content_type='text/html; charset=utf-8', body=nob)
                await pg.route(base + '/bare/', bare)
                await pg.goto(base + '/bare/'); await pg.wait_for_timeout(300)
                n0 = await pg.evaluate("() => history.length")
                await pg.fill('#authId', 'someone'); await pg.click('#authGo'); await pg.press('#authId', 'Enter'); await pg.wait_for_timeout(600)
                after = await pg.evaluate("() => ({ url: location.href, n: history.length })")
                check(after['url'] == base + '/bare/' and after['n'] == n0, '큰 스크립트가 오기 전에 단추 · 엔터를 눌러도 폼 값이 주소에 붙지 않고 방문 기록도 늘지 않는다', after)
                await ctx.close()
                # 예전 화면이 남긴 주소(?username=…)로 열어도 주소에서 지운다
                ctx = await context('anna'); pg = await page_of(ctx, '/?username=x&nickname=&recovery=&password='); await home(pg)
                check(pg.url == base + '/', '주소에 남아 있던 폼 값은 지운다', pg.url)
                await ctx.close()
            await b.close()
    finally:
        srv.terminate()
    print('\n' + ('online tests passed' if not fails else 'FAILED: ' + ' / '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())
