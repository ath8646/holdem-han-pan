# 꾸미기 점검표: 꾸미기 18개 × 캐릭터 12개를 전부 그려 한 장으로 찍는다 (자리가 맞는지 눈으로 본다).
# 쓰는 법: python3 test/gearsheet.py OUT.png [크기=64] [mode]
#   mode: all(기본, 꾸미기마다 한 줄) · combo(셋을 같이 쓴 모습 몇 가지) · small(테이블 크기 34px 로 전부)
import asyncio, sys, pathlib, threading, http.server, os
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = sys.argv[1]
PX = int(sys.argv[2]) if len(sys.argv) > 2 else 64
MODE = sys.argv[3] if len(sys.argv) > 3 else 'all'

PAGE = '''<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
body{margin:0;background:#F6F6F3;font:12px/1.3 sans-serif;color:#63636B}
#root{padding:16px;width:max-content}
h3{margin:14px 0 6px;font-size:14px;color:#111114}
td,th{padding:2px 3px;font-weight:400;text-align:center}
td:first-child{text-align:left;padding-right:10px;white-space:nowrap}
.avt{display:block;border-radius:50%}
.felt{background:#00996A}
</style></head><body><div id="root"></div><script type="module">
import { avatar, GEAR_ART } from '/src/client/avatars.js';
import { GEAR, SLOTS, gearIn } from '/src/core/gear.js';
import { SKINS } from '/src/core/skins.js';
const q = new URLSearchParams(location.search), px = Number(q.get('px')) || 64, mode = q.get('mode') || 'all';
const av = (skin, g, p) => avatar(skin, g).replace('<svg ', '<svg width="' + (p || px) + '" height="' + (p || px) + '" ');
const skins = SKINS.map((s) => s.id);
let h = '';
if (mode === 'combo') {
  const combos = [{ head: 'cowboy', face: 'sun', neck: 'chain' }, { head: 'cap', face: 'round', neck: 'tie' }, { head: 'fedora', face: 'stache', neck: 'bow' }, { head: 'visor', face: 'star', neck: 'scarf' }, { head: 'beanie', face: 'patch', neck: 'scarf' }, { head: 'party', face: 'heart', neck: 'bow' }, { head: 'chef', face: 'stache' }, { head: 'straw', face: 'round', neck: 'chain' }];
  h += '<table><tr><th></th>' + skins.map((s) => '<th>' + s + '</th>').join('') + '</tr>';
  for (const c of combos) h += '<tr><td>' + Object.values(c).join(' + ') + '</td>' + skins.map((s) => '<td>' + av(s, c) + '</td>').join('') + '</tr>';
  h += '</table>';
} else {
  for (const slot of SLOTS) {
    h += '<h3>' + slot + '</h3><table><tr><th></th>' + skins.map((s) => '<th>' + s + '</th>').join('') + '</tr>';
    for (const g of gearIn(slot)) h += '<tr><td>' + g.name + ' ' + g.price + '</td>' + skins.map((s) => '<td' + (mode === 'small' ? ' class="felt"' : '') + '>' + av(s, { [slot]: g.id }) + '</td>').join('') + '</tr>';
    h += '</table>';
  }
}
document.getElementById('root').innerHTML = h;
document.title = 'ready';
</script></body></html>'''


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def translate_path(self, path):
        return os.path.join(str(ROOT), path.split('?')[0].lstrip('/'))

    def do_GET(self):
        if self.path.startswith('/__sheet'):
            b = PAGE.encode('utf-8')
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
            return
        super().do_GET()


async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1500, 'height': 900}, device_scale_factor=2, locale='ko-KR')
        page = await ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(f'http://127.0.0.1:{srv.server_address[1]}/__sheet?px={PX}&mode={MODE}')
        await page.wait_for_function("document.title === 'ready'", timeout=10000)
        await (await page.query_selector('#root')).screenshot(path=OUT, type='png')
        if errs: print('ERR', errs[:3])
        await b.close()

asyncio.run(main())
