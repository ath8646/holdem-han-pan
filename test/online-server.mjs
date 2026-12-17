// 실제 서비스용 화면(dist/site)을 가짜 Supabase 위에서 통째로 돌려 보는 작은 서버 (test/online.py 가 띄운다).
//  · /functions/v1/holdem      진짜 서버 함수(Edge Function)를 가짜 DB(test/mock-supabase.mjs) 위에서 그대로 돌린다
//  · /auth/v1/…                로그인 · 로그아웃 (가짜: 가입할 때 적은 비밀번호와 같으면 세션을 준다)
//  · /rest/v1/room_events      방 소식 읽기 (모두에게 가는 줄 + 나에게만 가는 줄)
//  · /realtime/…               없다 (종이 안 들리면 화면이 짧은 간격으로 직접 읽는다)
//  · /__test                   시험용: 제한 시간 줄이기 · 지금 상태 보기 · 시계 앞당기기 · 골드와 자수정 맞추기
//  · 그 밖의 주소              dist/site 의 파일 (페이지 안의 Supabase 주소는 이 서버 주소로 바꿔서 준다)
// 진짜 계정 · 진짜 서버와는 아무 연결이 없다. 쓰는 법: node tools/build.mjs && node test/online-server.mjs  → 첫 줄에 포트를 적는다
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const cfg = JSON.parse(readFileSync(root + 'config.json', 'utf8'));
const out = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', write: false, alias: { 'npm:@supabase/supabase-js@2.119.2': root + 'test/mock-supabase.mjs' }, logLevel: 'silent' });
writeFileSync(root + 'test/.online.bundle.mjs', out.outputFiles[0].text);

const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
let handler;
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }[k]) }, serve: (h) => { handler = h; } };
globalThis.EdgeRuntime = { waitUntil: (p) => { Promise.resolve(p).catch((e) => console.error('bg', e)); } };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u === 'http://x/realtime/v1/api/broadcast') return new Response('{}', { status: 202 });
  if (u === 'http://x/auth/v1/token?grant_type=password') {
    const { email, password } = JSON.parse(init.body), who = globalThis.__db.users.find((x) => x.email === email);
    return who && who.password === password ? new Response(JSON.stringify({ access_token: 'check-' + who.id }), { status: 200 }) : new Response('{"error":"invalid_grant"}', { status: 400 });
  }
  if (u.startsWith('http://x/')) return new Response(null, { status: 204 });
  if (u.startsWith('http://127.0.0.1')) return realFetch(url, init);
  throw new Error('no network in tests: ' + u);
};
await import(root + 'test/.online.bundle.mjs');
const { db } = await import(root + 'test/mock-supabase.mjs');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const body = (req) => new Promise((res) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => res(Buffer.concat(b).toString('utf8'))); });
// 페이지(html)는 Vercel 이 주는 것과 같은 머리말로 준다: no-store 로 주면 브라우저가 뒤로가기용으로 얼려 두지 않아 그 경우를 겪어 볼 수 없다
const send = (res, status, data, type) => {
  const buf = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data), html = String(type || '').startsWith('text/html');
  res.writeHead(status, { 'content-type': type || 'application/json', 'cache-control': html ? 'public, max-age=0, must-revalidate' : 'no-store', ...CORS }); res.end(buf);
};
const session = (u) => ({ access_token: 'tok-' + u.id, token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(realNow() / 1000) + 86400, refresh_token: 'r-' + u.id,
  user: { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date(0).toISOString() } });
const uidOf = (req) => db.tokens.get(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')) || null;

const srv = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://h'), p = url.pathname, origin = 'http://' + req.headers.host;
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (p === '/functions/v1/holdem') {
      const r = await handler(new Request('http://x', { method: 'POST', headers: { authorization: req.headers.authorization || '', 'content-type': 'application/json' }, body: await body(req) }));
      return send(res, r.status, await r.text());
    }
    if (p === '/auth/v1/token') {
      const b = JSON.parse((await body(req)) || '{}'), kind = url.searchParams.get('grant_type');
      const who = kind === 'password' ? db.users.find((x) => x.email === b.email && x.password === b.password) : db.users.find((x) => 'r-' + x.id === b.refresh_token);
      return who ? send(res, 200, session(who)) : send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    }
    if (p === '/auth/v1/logout') return send(res, 204, '');
    if (p === '/auth/v1/user') { const id = uidOf(req), who = db.users.find((x) => x.id === id); return who ? send(res, 200, session(who).user) : send(res, 401, { message: 'bad token' }); }
    if (p === '/rest/v1/room_events') {
      const me = uidOf(req), room = (url.searchParams.get('room_id') || '').replace(/^eq\./, ''), from = Number((url.searchParams.get('seq') || 'gt.0').replace(/^gt\./, ''));
      const rows = db.room_events.filter((e) => e.room_id === room && e.seq > from && (!e.user_id || e.user_id === me)).sort((a, b) => a.seq - b.seq || a.id - b.id).slice(0, 200);
      return send(res, 200, rows.map((e) => ({ seq: e.seq, user_id: e.user_id || null, events: e.events })));
    }
    if (p.startsWith('/realtime/')) return send(res, 404, { message: 'no realtime in tests' });
    if (p === '/__test') {
      const b = JSON.parse((await body(req)) || '{}');
      if (b.turnMs) for (const r of db.rooms) { r.state.turnMs = b.turnMs; }
      if (b.skew) skew += b.skew;
      if (b.gold) { const pr = db.profiles.find((x) => x.username === b.gold.user); if (pr) pr.gold = b.gold.to; }
      if (b.gems) { const pr = db.profiles.find((x) => x.username === b.gems.user); if (pr) pr.gems = b.gems.to; }
      return send(res, 200, {
        rooms: db.rooms.map((r) => ({ id: r.id, code: r.state.code || null, kind: r.state.kind || null, handNo: r.state.handNo, active: !!(r.state.hand && !r.state.hand.done), toAct: r.state.hand && !r.state.hand.done ? r.state.hand.toAct : -1,
          deadlineIn: (r.state.deadline || 0) - Date.now(), turnMs: r.state.turnMs, queue: (r.state.queue || []).length,
          seats: r.state.seats.map((s) => (s ? { name: s.name, bot: !!s.bot, stack: s.stack, leaving: !!s.leaving, away: s.away || 0, gear: s.gear || null } : null)) })),
        members: db.room_members.length,
        users: db.profiles.map((x) => ({ user: x.username, gold: Number(x.gold), gems: Number(x.gems) || 0, id: x.id, gear: x.gear || {}, gears: x.gears || [] })),
      });
    }
    // 페이지와 그림 · 글꼴
    let f = normalize(join(root, 'dist/site', decodeURIComponent(p)));
    if (!f.startsWith(join(root, 'dist/site'))) return send(res, 403, 'no', 'text/plain');
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) return send(res, 404, 'not found', 'text/plain');
    const type = TYPES[extname(f)] || 'application/octet-stream';
    if (extname(f) === '.html') return send(res, 200, readFileSync(f, 'utf8').split(cfg.url).join(origin), type);
    return send(res, 200, readFileSync(f), type);
  } catch (e) { console.error(e); send(res, 500, { error: 'server', message: String(e && e.message) }); }
});
srv.on('upgrade', (req, sock) => sock.destroy()); // 실시간 연결은 없다
srv.listen(Number(process.env.PORT) || 0, '127.0.0.1', () => console.log(srv.address().port));
