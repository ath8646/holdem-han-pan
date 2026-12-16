# 세트 효과 미리보기 영상: 데모 빌드를 로컬 서버로 열어(가면 그림 때문에 file:// 은 안 된다) 가상 시계를 1/30초씩 넘기며
# 장면마다 찍고 mp4 로 묶는다. 소리는 그 장면에서 난 소리를 그대로 OfflineAudioContext 에 다시 그려 붙인다.
# 쓰는 법: node tools/build.mjs && python3 test/preview.py <세트> [장면 ...]   (장면: deal bet allin win fold frame)
#          STILLS=1 이면 영상 대신 장면마다 몇 장만 찍는다 (빠른 확인)
import asyncio, sys, pathlib, threading, http.server, functools, subprocess, base64, os, shutil, json
from playwright.async_api import async_playwright

ROOT = pathlib.Path('/home/claude/holdem')
FONT = ROOT / 'vendor/pretendard/package/dist/web/variable'
SET = sys.argv[1] if len(sys.argv) > 1 else 'phoenix'
SCENES = sys.argv[2:] or ['deal', 'bet', 'allin', 'win', 'fold', 'frame', 'back']
OUT = ROOT / 'shots' / 'preview' / SET
FPS = 30
STILLS = os.environ.get('STILLS') == '1'
W, H, DPR = 390, 844, 2
CROP = {}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve():
    h = functools.partial(Quiet, directory=str(ROOT / 'dist/demo'))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]


# 테이블에서 쓰는 작은 도구 (페이지 안)
HELP = '''() => {
  const h = window.__holdem, T = h.T, TB = h.TB;
  window.__pv = {
    seats: () => T.seats.map((s, i) => s ? i : -1).filter((i) => i >= 0),
    other: (k) => { const ids = T.seats.map((s, i) => (s && i !== T.me && !s.folded && T.hole[i] && T.hole[i].length ? i : -1)).filter((i) => i >= 0); return ids[k % ids.length]; },
    dress: (set) => { TB.setDeck(set); T.seats.forEach((s) => { if (s) s.set = set; }); document.querySelectorAll('.avf').forEach((f) => { f.dataset.set = set; }); },
  };
  // 소리 기록: 장면 동안 난 소리를 (가상 시계 시각, 소리 함수, 인자) 로 적어 두었다가 영상에 붙일 소리로 다시 그린다
  const S = h.Snd;
  window.__sndLog = null;
  for (const k of Object.keys(S)) {
    const f = S[k];
    if (typeof f !== 'function' || ['unlock', 'render', 'buzz', 'skin'].includes(k)) continue;
    S[k] = (...a) => { if (window.__sndLog) window.__sndLog.push({ t: h.A.time(), f, a }); return f(...a); };
  }
  window.__pvAudio = async (sec) => {
    const t0 = window.__sndT0, log = (window.__sndLog || []).map((e) => ({ t: (e.t - t0) / 1000, f: e.f, a: e.a }));
    window.__sndLog = null;
    const buf = await S.render(sec, log), n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
    const dv = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, 44100, true); dv.setUint32(28, 44100 * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
    let peak = 0;
    for (let i = 0; i < n; i++) { const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i])); peak = Math.max(peak, Math.abs(l), Math.abs(r)); dv.setInt16(44 + i * 4, l * 32767, true); dv.setInt16(46 + i * 4, r * 32767, true); }
    const u8 = new Uint8Array(dv.buffer); let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { b64: btoa(bin), peak, events: log.length };
  };
  return true;
}'''


async def main():
    port = serve()
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR)
        page = await ctx.new_page()
        errs = []
        page.on('console', lambda m: errs.append(m.text) if m.type in ('error',) else None)
        page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))

        async def font(route):
            f = FONT / route.request.url.split('/variable/')[1]
            await (route.fulfill(path=str(f)) if f.exists() else route.abort())
        await page.route('**/pretendard@1.3.9/**', font)
        await page.add_init_script('window.__manualClock = true;')
        await page.goto(f'http://127.0.0.1:{port}/index.html#demo')
        await page.wait_for_timeout(500)
        adv = lambda ms: page.evaluate('(ms) => window.__holdem.A.advance(ms)', ms)
        js = lambda s: page.evaluate(s)
        await js(HELP)
        await js("() => { const h = window.__holdem, m = h.conn.me; m.gold = 1e6; m.decks = (m.decks || []).concat(['" + SET + "']); m.deck = '" + SET + "'; h.T.timed = false; h.renderHome(''); }")
        # 그림 파일을 미리 받아 둔다 (처음 한 번은 받는 동안 안 보일 수 있다)
        await js("() => { const n = window.__holdem.D.cardNode('" + SET + "'); document.body.appendChild(n); setTimeout(() => n.remove(), 50); return true; }")
        await page.wait_for_timeout(800)

        frames = []

        async def snap(tag, n_ms, every=1000 / FPS, still_at=(), at=()):
            """n_ms 동안 1/30초마다 찍는다. STILLS 면 still_at(ms) 자리만 찍는다. at = [(ms, js)]: 그 때에 효과를 건다 (소리 기록을 켠 뒤)"""
            d = OUT / tag
            if d.exists(): shutil.rmtree(d)
            d.mkdir(parents=True)
            await js('() => { window.__sndLog = []; window.__sndT0 = window.__holdem.A.time(); return true; }')
            t, i = 0.0, 0
            want = sorted(still_at)
            todo = sorted(at, key=lambda q: q[0])
            while t < n_ms:
                while todo and t >= todo[0][0]:
                    print(tag, 'fire', await js(todo.pop(0)[1]))
                if not STILLS or (want and t >= want[0]):
                    if STILLS: want.pop(0)
                    await page.screenshot(path=str(d / f'{i:04d}.jpg'), type='jpeg', quality=82)
                    i += 1
                await adv(every)
                t += every
            if not STILLS:
                r = await page.evaluate('(s) => window.__pvAudio(s)', n_ms / 1000 + 0.4)
                if r['peak'] > 0.001: (d / 'audio.wav').write_bytes(base64.b64decode(r['b64']))
                print(tag, 'sound events', r['events'], 'peak', round(r['peak'], 3))
            frames.append((tag, d, i))
            return d

        async def until(cond, limit=600):
            for _ in range(limit):
                if await js(cond): return True
                await js('() => { const h = window.__holdem; if (h.K.on) h.kMain(); }') if 'K.on' not in cond else None
                await adv(100)
            print('TIMEOUT', cond)
            return False

        # 들어가기: 점 → 칩 고르기 → 확인
        await page.click('#dot'); await adv(900)
        await js('() => window.__holdem.xSet(20000)'); await adv(1300)
        await js("() => { window.__pv.dress('" + SET + "'); window.__holdem.xConfirm(); return true; }")
        await js("() => { window.__pv.dress('" + SET + "'); return true; }")

        for sc in SCENES:
            if sc == 'deal':
                # 첫 판: 모두에게 불덩이로 나눠 주고, 내 패가 뒤집힌다
                await snap('deal', 5200, still_at=(300, 900, 1500, 2100, 2700, 3300, 4200))
                await js("() => { window.__pv.dress('" + SET + "'); return true; }")
            elif sc == 'bet':
                await until('() => window.__holdem.K.on')
                await js("() => { window.__pv.dress('" + SET + "'); return true; }")
                await snap('bet', 1800, still_at=(150, 350, 550, 800, 1200), at=[(60, "() => { const h = window.__holdem, s = window.__pv.other(1); h.TB.chipsToBet(s, (h.T.seats[s].bet || 0) + 400); h.TB.actFx(s, 'bet'); return s; }")])
            elif sc == 'allin':
                await snap('allin', 2600, still_at=(100, 300, 500, 800, 1100, 1500, 2000), at=[(60, "() => { const h = window.__holdem, s = window.__pv.other(2); h.TB.chipsToBet(s, (h.T.seats[s].bet || 0) + 3000, true); h.TB.actFx(s, 'call', true); return s; }")])
            elif sc == 'win':
                await snap('win', 3000, still_at=(100, 300, 500, 700, 900, 1200, 1500, 1900, 2400), at=[(60, "() => { const h = window.__holdem; h.TB.winFx(h.T.me, true, h.T.hole[h.T.me] || []); return true; }")])
            elif sc == 'fold':
                await snap('fold', 2300, still_at=(100, 400, 600, 800, 1000, 1300, 1700), at=[(60, "() => { const h = window.__holdem, s = window.__pv.other(0); h.TB.foldCards(s); return s; }"), (420, "() => { const h = window.__holdem; h.TB.foldCards(h.T.me); return true; }")])
            elif sc == 'frame':
                # 테두리: 위쪽 자리 캐릭터 둘레를 크게 (영상 묶을 때 잘라 낸다)
                box = await js("() => { const a = [...document.querySelectorAll('.seat .av')].map((n) => n.getBoundingClientRect()).sort((p, q) => p.top - q.top)[0]; return [a.left + a.width / 2, a.top + a.height / 2]; }")
                CROP['frame'] = box
                await snap('frame', 2400, still_at=(0, 1200))
            elif sc == 'back':
                # 뒷면 가까이: 카드 한 장을 화면 가운데에 크게 띄운다
                await js("() => { const h = window.__holdem, bg = document.createElement('div'); bg.id = 'pvBg'; bg.style.cssText = 'position:fixed;inset:0;z-index:9998;background:radial-gradient(circle at 50% 45%,#1d5a43,#0b2219 75%)'; document.body.appendChild(bg);"
                         " const n = h.D.cardNode('" + SET + "'); n.dataset.mine = '1'; n.style.cssText = 'position:fixed;left:calc(50% - 50px);top:calc(46% - 70px);z-index:9999'; document.body.appendChild(n); h.A.set(n, { x: 0, y: 0, s: 2.7, r: 0, ry: 0 }); return true; }")
                await snap('back', 2600, still_at=(0, 900, 1800))
                await js("() => { document.querySelectorAll('#pvBg, body > .card').forEach((n) => n.remove()); return true; }")

        if errs: print('CONSOLE:', *errs[:12], sep='\n  ')
        await b.close()

    # 영상으로 묶기
    for tag, d, n in frames:
        if tag in CROP:  # 캐릭터 둘레만 잘라 키운다
            cx, cy = CROP[tag]; S = 190
            x0, y0 = int((cx - S / 2) * DPR), int((cy - S / 2) * DPR)
            mp4 = OUT / f'{SET}-{tag}.mp4'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', str(d / '%04d.jpg'), '-vf', f'crop={S * DPR}:{S * DPR}:{x0}:{y0},scale=540:540',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', str(mp4)], check=True)
            print(mp4, os.path.getsize(mp4)); continue
        if STILLS or n == 0: continue
        mp4 = OUT / f'{SET}-{tag}.mp4'
        aud = ['-i', str(d / 'audio.wav'), '-af', 'loudnorm=I=-16:TP=-3:LRA=11', '-c:a', 'aac', '-b:a', '160k', '-shortest'] if (d / 'audio.wav').exists() else []
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', str(d / '%04d.jpg')] + aud + ['-vf', 'scale=720:-2',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', str(mp4)], check=True)
        print(mp4, os.path.getsize(mp4))

asyncio.run(main())
