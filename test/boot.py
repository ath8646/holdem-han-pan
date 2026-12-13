# 첫 화면과 목록이 "가짜 글 → 진짜 값" 으로 바뀌지 않는지 확인한다 (실제 서비스용 빌드 + 느린 가짜 서버).
# 페이지 안에서 매 프레임(그리기 직전)마다 홈 글자·점 색·목록 상태를 적어 두고, 그 순서를 검사한다. 틀리면 1 로 끝난다.
# 쓰는 법: node tools/build.mjs && python3 test/boot.py [shots]   (shots 를 붙이면 shots/boot-*.jpg 로 화면도 찍는다)
import asyncio, json, os, re, subprocess, sys, time, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
SITE = (ROOT / 'dist/site/index.html').read_text()
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
API = json.loads((ROOT / 'config.json').read_text())['url']
ORIGIN = 'https://holdem.test'
SHOTS = 'shots' in sys.argv[1:]
SCHEME = os.environ.get('SCHEME', 'light')  # SCHEME=dark 로 어두운 화면도 확인한다
PAINT = json.loads(subprocess.check_output(['node', '-e', "import('./src/client/themes.js').then(m=>console.log(JSON.stringify(m.THEMES.map((t,i)=>m.paintOf(i)))))"], cwd=ROOT))
rgb = lambda h: 'rgb(%d, %d, %d)' % tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
MASTER, BRONZE, LINE = rgb(PAINT[5]['--accent']), rgb(PAINT[0]['--accent']), rgb('#2A2A2E' if SCHEME == 'dark' else '#E6E6E1')
# 큰 스크립트를 뺀 페이지: <head> 의 작은 스크립트와 CSS 만으로 처음 그려지는 화면
NOBUNDLE = re.sub(r'<script>(?:(?!</script>).)*</script>\s*</body>', '</body>', SITE, flags=re.S)
assert NOBUNDLE != SITE and 'data-boot' in NOBUNDLE

SESSION = {'access_token': 'x', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 86400, 'refresh_token': 'r',
           'user': {'id': 'u1', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'k@id.holdem.invalid'}}
def profile(gold=12345000, league=5, hands=120):  # 마스터 리그 최소 칩(400만)보다 많게
    return {'name': 'ath8646', 'gold': gold, 'league': league, 'role': 'admin', 'skin': 'potato', 'skins': ['potato'], 'deck': 'hole', 'decks': ['classic', 'hole'],
            'stats': {'hands': hands, 'wins': 40, 'big': 500000, 'bestName': '풀하우스'}, 'settings': {'sound': 0, 'haptic': 1, 'speed': 1, 'league': league}}
def games(n):
    now = int(time.time() * 1000)
    return [{'at': now - i * 3600000, 'league': 5 - i % 3, 'friends': i == 1, 'hands': 10 + i, 'net': (-1) ** i * 2500 * (i + 1), 'best': '투 페어'} for i in range(n)]
def cache_me(gold, league=5):
    return {'v': 1, 'at': int(time.time() * 1000), 'me': profile(gold, league), 'paint': PAINT[league]}

# 매 프레임 그리기 직전에 보이는 상태를 적는다 (바뀔 때만)
FRAMES = r'''(() => {
  const F = window.__frames = [], t0 = performance.now();
  const vis = (e) => { if (!e) return false; const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && e.getClientRects().length > 0; };
  const op = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  const txt = (s) => { const e = document.querySelector(s); return e && vis(e) && op(e) > 0.05 ? e.textContent.trim() : null; };
  const rows = (s) => { const e = document.querySelector(s); if (!e || !vis(e)) return null; return [...e.children].map((li) => li.classList.contains('skel') ? 'skel' : 'row').join(','); };
  requestAnimationFrame(function tick() {
    requestAnimationFrame(tick);
    if (!document.documentElement || !document.body) return; // 아직 페이지를 읽는 중
    const dot = document.querySelector('#dot');
    const s = { boot: document.documentElement.getAttribute('data-boot'), home: vis(document.querySelector('#home')), auth: vis(document.querySelector('#auth')),
      ctx: txt('#homeCtx'), say: txt('#homeSay'), gold: txt('#hGold'), tabs: !!txt('#tabShop'), dot: dot && vis(dot) ? getComputedStyle(dot).backgroundColor : null,
      hist: rows('#histList'), fr: rows('#frList') };
    const key = JSON.stringify(s), last = F[F.length - 1];
    if (!last || last.key !== key) F.push({ ...s, key, t: Math.round(performance.now() - t0) });
  });
})();'''

# 목록 줄의 높이와, 회색 줄의 첫 칸(얼굴·리그 점)이 줄 안에 제대로 있는지
GEO = '''(sel) => { const rows = [...document.querySelectorAll(sel + ' > li')], r0 = rows[0].getBoundingClientRect(), first = rows[0].firstElementChild.getBoundingClientRect();
  return { rowH: rows.map((li) => Math.round(li.getBoundingClientRect().height)), face: [Math.round(first.width), Math.round(first.height)],
    inside: first.left >= r0.left - 0.5 && first.right <= r0.right + 0.5 && first.top >= r0.top - 0.5 && first.bottom <= r0.bottom + 0.5 }; }'''

FAILS = []
def check(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what)
    if not ok: FAILS.append(what)

class Server:
    """가짜 Supabase Edge Function. op 마다 (지연 ms, 응답) 을 정해 두고, 받은 요청을 순서대로 적는다."""
    def __init__(self, plan):
        self.plan, self.log, self.n = plan, [], {}
    async def handle(self, route):
        req = route.request
        cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS'}
        if req.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
        op = json.loads(req.post_data or '{}').get('op')
        k = self.n[op] = self.n.get(op, 0) + 1
        self.log.append(op)
        step = self.plan.get(op)
        if callable(step): step = step(k)
        if step is None: return await route.fulfill(status=400, headers=cors, json={'error': 'bad_op'})
        delay, body = step
        await asyncio.sleep(delay / 1000)
        if body == 'NETWORK': return await route.abort('connectionreset')
        status = 401 if body.get('error') == 'auth' else 200
        await route.fulfill(status=status, headers=cors, json=body)

async def scenario(browser, name, storage=None, plan=None, page_html=SITE, steps=None):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2, color_scheme=SCHEME)
    page = await ctx.new_page()
    errs, other = [], []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_CONNECTION_RESET' not in m.text and 'Failed to load resource' not in m.text else None)
    srv = Server(plan or {})
    async def site(route): await route.fulfill(status=200, content_type='text/html; charset=utf-8', body=page_html)
    async def font(route):
        f = FONT / route.request.url.split('/variable/')[1]
        await (route.fulfill(path=str(f)) if f.exists() else route.abort())
    async def rest(route):  # 함수 말고 다른 Supabase 주소 (로그아웃 등): 적어 두고 빈 답
        other.append(route.request.method + ' ' + route.request.url.split('.co')[1])
        await route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
    await page.route(ORIGIN + '/**', site)
    await page.route('**/pretendard@1.3.9/**', font)
    await page.route(API + '/**', rest)
    await page.route(API + '/functions/v1/holdem', srv.handle)
    seed = 'if (!sessionStorage.__seeded) { sessionStorage.__seeded = 1; ' + ''.join('localStorage.setItem(%s, %s);' % (json.dumps(k), json.dumps(json.dumps(v))) for k, v in (storage or {}).items()) + '}'
    await page.add_init_script(seed)
    await page.add_init_script(FRAMES)
    print('\n[' + name + ']')
    await page.goto(ORIGIN + '/', wait_until='commit')
    out = {'page': page, 'srv': srv, 'other': other}
    if steps: await steps(page, out)
    frames = await page.evaluate('() => window.__frames.map(({ key, ...f }) => f)')
    out['frames'], out['errs'] = frames, errs
    out['ls'] = await page.evaluate('() => ({ ...localStorage })')
    await ctx.close()
    return out

def texts(frames, key):  # 보인 적 있는 값을 나온 순서대로 (같은 값이 이어지면 하나로)
    seq = []
    for f in frames:
        v = f[key]
        if v and (not seq or seq[-1] != v): seq.append(v)
    return seq

def no_fake(frames):
    bad = [f for f in frames if f['ctx'] == '노리밋 홀덤' or f['say'] == '한 판 할까요?']
    check(not bad, '미리 적어 둔 글("노리밋 홀덤", "한 판 할까요?")이 한 번도 보이지 않음')

async def shot(page, tag):
    if SHOTS: await page.screenshot(path=str(ROOT / ('shots/boot-' + SCHEME + '-' + tag + '.jpg')), type='jpeg', quality=72)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        sess = {'holdem-auth': SESSION}

        # 0) 큰 스크립트가 돌기 전에 그려지는 화면 (head 의 스크립트 + CSS 만)
        for name, st, want in [('로그아웃', {}, 'auth'), ('로그인·저장값 없음', sess, 'neutral'), ('로그인·저장값 있음', {**sess, 'holdem-han-pan:me:u1': cache_me(10000000)}, 'master')]:
            async def look(page, out):
                await page.wait_for_load_state('load'); await page.wait_for_timeout(150)
                out['pre'] = await page.evaluate('''() => { const v = (s) => { const e = document.querySelector(s), c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden'; };
                  return { home: v('#home'), auth: v('#auth'), list: v('#home .list'), say: v('#homeSay') && document.querySelector('#homeSay').textContent, dot: getComputedStyle(document.querySelector('#dot')).backgroundColor }; }''')
            r = await scenario(b, '스크립트 전 첫 화면 · ' + name, st, page_html=NOBUNDLE, steps=look)
            pre = r['pre']
            if want == 'auth': check(pre['auth'] and not pre['home'], '로그인 화면이 바로 보이고 홈은 안 보임 %s' % pre)
            else:
                check(pre['home'] and not pre['auth'] and not pre['list'] and not pre['say'], '홈에는 점만 보이고 글·목록은 숨김 %s' % pre)
                check(pre['dot'] == (LINE if want == 'neutral' else MASTER), '점 색: %s (기대 %s)' % (pre['dot'], 'LINE' if want == 'neutral' else 'MASTER'))

        # 1) 로그아웃 상태: 홈이 한 프레임도 안 보이고 로그인 화면만
        async def wait(ms):
            async def f(page, out): await page.wait_for_timeout(ms)
            return f
        r = await scenario(b, '로그아웃 상태로 열기', {}, {}, steps=await wait(1200))
        check(not any(f['home'] for f in r['frames']), '홈이 한 프레임도 보이지 않음')
        check(any(f['auth'] for f in r['frames']) and r['frames'][-1]['auth'], '로그인 화면이 보임')
        check(r['srv'].log == [], '서버에 묻지 않음 %s' % r['srv'].log)

        # 2) 처음 쓰는 기기 (로그인 기록만 있고 남겨 둔 내 정보 없음): 점만 보이다가 진짜 값이 한 번에
        async def cold(page, out):
            await page.wait_for_timeout(600); await shot(page, '1-cold-wait')
            await page.wait_for_timeout(1300); await shot(page, '2-cold-ready')
            await page.wait_for_timeout(1500)
        r = await scenario(b, '처음 쓰는 기기 (서버 1.2초)', sess, {'me': (1200, {'profile': profile(), 'room': None}), 'history': (300, {'list': games(5)})}, steps=cold)
        fr = r['frames']; no_fake(fr)
        check(texts(fr, 'gold') == ['12,345,000'], '골드는 서버 값만 보임 %s' % texts(fr, 'gold'))
        check(texts(fr, 'say')[:1] == ['마스터 리그에서 한 판 할까요?'], '첫 문장이 바로 진짜 문장 %s' % texts(fr, 'say'))
        dots = [f['dot'] for f in fr if f['dot']]
        check(dots[0] == LINE and dots[-1] == MASTER and BRONZE not in dots, '점: 무채색 → 마스터 색 (브론즈 색이 끼지 않음)')
        check(not any(f['gold'] for f in fr if f['t'] < 1100), '서버 답 전에는 골드 줄이 안 보임')
        check(r['srv'].log[:2] == ['me', 'history'], '내 정보 → 기록 미리 받기 순서 %s' % r['srv'].log)
        saved = json.loads(r['ls'].get('holdem-han-pan:me:u1', 'null')) or {}
        check(saved.get('me', {}).get('gold') == 12345000 and saved.get('paint') == PAINT[5], '받은 내 정보와 점 색을 이 기기에 남김')
        check(json.loads(r['ls'].get('holdem-han-pan:hist:u1', 'null') or '{}').get('list', [None])[0] is not None, '기록도 미리 받아 남김')
        check(not r['errs'], '콘솔 오류 없음 %s' % r['errs'][:3])

        # 3) 다시 연 기기 (남겨 둔 내 정보 있음): 첫 프레임부터 남겨 둔 값, 서버 답이 오면 골드만 바뀜
        async def warm(page, out):
            await page.wait_for_timeout(500); await shot(page, '3-warm-early')
            await page.wait_for_timeout(1500)
        st = {**sess, 'holdem-han-pan:me:u1': cache_me(10000000)}
        r = await scenario(b, '다시 연 기기 (서버 1.2초)', st, {'me': (1200, {'profile': profile(), 'room': None}), 'history': (300, {'list': games(5)})}, steps=warm)
        fr = r['frames']; no_fake(fr)
        check(texts(fr, 'gold') == ['10,000,000', '12,345,000'], '골드: 남겨 둔 값 → 서버 값 %s' % texts(fr, 'gold'))
        first = next(f for f in fr if f['gold'])
        check(first['t'] < 700 and first['tabs'] and first['ctx'].startswith('ath8646 님'), '서버 답 전에 이미 홈이 다 보임 (t=%dms)' % first['t'])
        dots = [f['dot'] for f in fr if f['dot']]
        check(set(dots) == {MASTER}, '점은 처음부터 끝까지 마스터 색 %s' % sorted(set(dots)))
        check(not r['errs'], '콘솔 오류 없음 %s' % r['errs'][:3])

        # 4) 기록 시트: 남겨 둔 기록이 있으면 바로, 서버 답이 오면 새 줄이 더해짐
        hist_old = {'v': 1, 'at': int(time.time() * 1000) - 120000, 'list': games(3)}
        async def hist(page, out):
            await page.wait_for_timeout(1400)  # 내 정보는 받았고, 기록은 아직 안 받은 때
            await page.click('#tabHist'); await page.wait_for_timeout(250); await shot(page, '4-hist-cached')
            await page.wait_for_timeout(1400); await shot(page, '5-hist-fresh')
        r = await scenario(b, '기록 · 남겨 둔 기록 있음', {**st, 'holdem-han-pan:hist:u1': hist_old}, {'me': (200, {'profile': profile(), 'room': None}), 'history': (1000, {'list': games(4)})}, steps=hist)
        seq = texts(r['frames'], 'hist')
        check(seq == ['row,row,row', 'row,row,row,row'], '기록: 남겨 둔 3줄 → 서버 4줄, 회색 줄 없음 %s' % seq)

        # 5) 기록 시트: 남겨 둔 기록이 없으면 회색 줄 3개 → 진짜 줄
        async def hist2(page, out):
            await page.wait_for_timeout(500)
            await page.click('#tabHist'); await page.wait_for_timeout(250); await shot(page, '6-hist-skel')
            out['geo'] = await page.evaluate(GEO, '#histList')
            await page.wait_for_timeout(1500); out['geo2'] = await page.evaluate(GEO, '#histList')
            await page.wait_for_timeout(1500); await shot(page, '7-hist-rows')
        r = await scenario(b, '기록 · 남겨 둔 기록 없음 (서버 1초)', st, {'me': (100, {'profile': profile(), 'room': None}), 'history': (1000, {'list': games(5)})}, steps=hist2)
        seq = texts(r['frames'], 'hist')
        check(seq[:2] == ['skel,skel,skel', 'row,row,row,row,row'] and len(seq) == 2, '기록: 회색 줄 3개 → 진짜 5줄 %s' % seq)
        check(r['srv'].log.count('history') == 1, '기록은 한 번만 물음 (미리 받기와 겹치지 않음) %s' % r['srv'].log)
        g, g2 = r['geo'], r['geo2']; check(g['inside'] and g['rowH'] == [57, 57, 56] and g2['rowH'] == [57, 57, 57, 57, 56], '기록 회색 줄과 진짜 줄의 높이가 같음 (줄 56px + 구분선 1px) %s → %s' % (g['rowH'], g2['rowH']))

        # 6) 친구 시트: 처음 열 때 회색 줄 2개 → 진짜 줄
        friends = {'list': [{'name': 'mina', 'state': 'friend', 'skin': 'potato', 'league': 3, 'room': None, 'stats': {}},
                            {'name': 'jun', 'state': 'friend', 'skin': 'potato', 'league': 1, 'room': 'x', 'stats': {}},
                            {'name': 'sol', 'state': 'in', 'skin': 'potato', 'league': 0, 'room': None}], 'gift': {'left': 20000}}
        async def fr_(page, out):
            await page.wait_for_timeout(500)
            await page.click('#tabFriends'); await page.wait_for_timeout(250); await shot(page, '8-friends-skel')
            out['geo'] = await page.evaluate(GEO, '#frList')
            await page.wait_for_timeout(1200); await shot(page, '9-friends-rows')
        r = await scenario(b, '친구 · 처음 열기 (서버 1초)', st, {'me': (100, {'profile': profile(), 'room': None}), 'history': (100, {'list': []}), 'friends': (1000, friends)}, steps=fr_)
        seq = texts(r['frames'], 'fr')
        check(seq[:1] == ['skel,skel'] and seq[-1] == 'row,row,row', '친구: 회색 줄 2개 → 진짜 3줄 %s' % seq)
        g = r['geo']; check(g['inside'] and g['face'] == [36, 36] and g['rowH'] == [57, 56], '친구 회색 줄: 얼굴 자리 36px 원이 줄 안에, 줄 높이 진짜 줄과 같음 %s' % g)

        # 7) 연결이 끊겼다 이어짐: 남겨 둔 값은 그대로 두고 한 줄로 알림, 이어지면 진짜 값 (로그인 화면으로 가지 않음)
        flaky = lambda k: (100, 'NETWORK') if k <= 2 else (100, {'profile': profile(), 'room': None})
        r = await scenario(b, '연결 끊김 · 다시 연 기기', st, {'me': flaky, 'history': (100, {'list': []})}, steps=await wait(5200))
        fr = r['frames']
        check(not any(f['auth'] for f in fr), '로그인 화면으로 가지 않음')
        check('연결이 고르지 않아요. 다시 연결하고 있어요' in texts(fr, 'say') and texts(fr, 'say')[-1] == '마스터 리그에서 한 판 할까요?', '알림 한 줄 → 이어지면 원래 문장 %s' % texts(fr, 'say'))
        check(texts(fr, 'gold') == ['10,000,000', '12,345,000'], '골드: 남겨 둔 값 유지 → 서버 값 %s' % texts(fr, 'gold'))
        r = await scenario(b, '연결 끊김 · 처음 쓰는 기기', sess, {'me': flaky, 'history': (100, {'list': []})}, steps=await wait(5200))
        fr = r['frames']; no_fake(fr)
        check(not any(f['auth'] for f in fr) and texts(fr, 'gold') == ['12,345,000'], '로그인 화면 없이 점 화면 → 진짜 값 %s' % texts(fr, 'gold'))

        # 8) 점 화면에서 점을 눌러도 아무 일 없음 (가짜 골드로 테이블에 들어가지 않음)
        async def tap(page, out):
            await page.wait_for_timeout(300); await page.click('#dot', force=True); await page.wait_for_timeout(1800)
            out['scr'] = await page.evaluate('() => window.__holdem.S.screen')
        r = await scenario(b, '점 화면에서 점 누르기', sess, {'me': (1000, {'profile': profile(), 'room': None}), 'history': (100, {'list': []})}, steps=tap)
        check(r['scr'] == 'home' and 'match' not in r['srv'].log, '홈에 그대로 있음 (%s, %s)' % (r['scr'], r['srv'].log))

        # 9) 지난번에 앉아 있던 자리: 일어나기가 돌려준 내 정보를 써서 한 번 덜 묻는다
        r = await scenario(b, '지난번 자리 정리', sess, {'me': (100, {'profile': profile(9000000), 'room': 'r1'}), 'leave': (100, {'gold': 9500000, 'profile': profile(9500000)}), 'history': (100, {'list': []})}, steps=await wait(1500))
        check(r['srv'].log[:2] == ['me', 'leave'] and r['srv'].log.count('me') == 1, '요청: me → leave (me 를 다시 묻지 않음) %s' % r['srv'].log)
        check(texts(r['frames'], 'gold') == ['9,500,000'], '골드는 일어난 뒤 값 %s' % texts(r['frames'], 'gold'))

        # 10) 로그아웃하면 이 기기에 남긴 내 정보·기록을 지움
        async def out_(page, out):
            await page.wait_for_timeout(700); await page.click('#tabSet'); await page.wait_for_timeout(400)
            await page.click('#btnLogout'); await page.wait_for_timeout(600)
        r = await scenario(b, '로그아웃', {**st, 'holdem-han-pan:hist:u1': hist_old}, {'me': (100, {'profile': profile(), 'room': None}), 'history': (100, {'list': games(2)})}, steps=out_)
        check(not any(k.startswith('holdem-han-pan:') for k in r['ls']) and r['frames'][-1]['auth'], '저장값이 지워지고 로그인 화면 %s' % [k for k in r['ls']])

        # 11) 서버가 계정을 모름 (다른 곳에서 로그아웃 등): 로그인 화면으로, 저장값 지움
        r = await scenario(b, '서버가 계정을 모름', st, {'me': (300, {'error': 'auth'})}, steps=await wait(1200))
        check(r['frames'][-1]['auth'] and 'holdem-han-pan:me:u1' not in r['ls'], '로그인 화면 + 저장값 지움')

        await b.close()
    print('\n' + ('모두 통과' if not FAILS else '실패 %d개' % len(FAILS)))
    if FAILS: raise SystemExit(1)

asyncio.run(main())
