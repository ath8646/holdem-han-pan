// 서버 함수(Edge Function)를 가짜 Supabase 위에서 돌려 본다: 가입 → 매칭 → 무작위 플레이 → 나가기. 골드가 새지 않는지 확인한다.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const out = await build({ entryPoints: [root + 'supabase/functions/holdem/index.ts'], bundle: true, format: 'esm', write: false, alias: { 'npm:@supabase/supabase-js@2.119.2': root + 'test/mock-supabase.mjs' }, logLevel: 'silent' });
writeFileSync(root + 'test/.server.bundle.mjs', out.outputFiles[0].text);

// 시험용 시계: Date.now 만 앞으로 간다 (공개 방에 AI 가 오는 때 · 제한 시간을 앞당겨 본다)
const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
let handler; const pending = [];
globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }[k]) }, serve: (h) => { handler = h; } };
globalThis.EdgeRuntime = { waitUntil: (p) => pending.push(p) };
// 방 채널의 종(Realtime Broadcast)은 시험에서 적어 두기만 한다. 그 밖의 바깥 연결은 없다
const bells = [], pwTries = [];
globalThis.fetch = async (url, init) => {
  if (String(url) === 'http://x/realtime/v1/api/broadcast') { bells.push(JSON.parse(init.body)); return new Response('{}', { status: 202 }); }
  // 계정 삭제가 비밀번호를 확인하려고 Supabase Auth 에 로그인해 본다 (가짜: 가입할 때 적은 비밀번호와 같으면 세션을 준다)
  if (String(url) === 'http://x/auth/v1/token?grant_type=password') {
    const { email, password } = JSON.parse(init.body), u = globalThis.__db.users.find((x) => x.email === email);
    pwTries.push(email);
    return u && u.password === password ? new Response(JSON.stringify({ access_token: 'check-' + u.id }), { status: 200 }) : new Response('{"error":"invalid_grant"}', { status: 400 });
  }
  if (String(url) === 'http://x/auth/v1/logout?scope=local') return new Response(null, { status: 204 });
  throw new Error('no network in tests: ' + url);
};
await import(root + 'test/.server.bundle.mjs');
const { db } = await import(root + 'test/mock-supabase.mjs');
const { SKINS, DECKS } = await import(root + 'src/core/skins.js');
const { legal } = await import(root + 'src/core/engine.js');
const settle = async () => { while (pending.length) await pending.shift(); };
const call = async (tok, op, body) => {
  const res = await handler(new Request('http://x', { method: 'POST', headers: { authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify({ op, ...body }) }));
  const j = await res.json(); await settle(); return j;
};

assert.equal((await call('anon', 'check', { username: 'Ab' })).error, 'bad_username');
assert.equal((await call('anon', 'check', { username: 'young' })).exists, false);
assert.equal((await call('anon', 'signup', { username: 'young', password: '123' })).error, 'bad_password');
// 랭킹 1등(왕관 세트의 주인)은 따로 둔다: 아래 시험의 사람들은 1등이 아니어서 고른 세트 그대로 앉는다 (왕관은 맨 끝에서 시험한다)
assert.equal((await call('anon', 'signup', { username: 'whale', password: 'secret1' })).ok, true);
db.profiles.find((p) => p.username === 'whale').gold = 50000000;
const users = [];
for (const u of ['young', 'mina', 'joon']) {
  assert.equal((await call('anon', 'signup', { username: u, password: 'secret1' })).ok, true);
  const id = db.profiles.find((p) => p.username === u).id;
  users.push({ u, id, tok: 'tok-' + id, room: null, seq: 0 });
}
assert.equal((await call('anon', 'signup', { username: 'young', password: 'secret1' })).error, 'taken');
assert.equal((await call('anon', 'me', {})).error, 'auth');
assert.equal((await call(users[0].tok, 'me', {})).profile.gold, 10000);
assert.equal((await call(users[0].tok, 'match', { buyIn: 10 })).error, 'bad_buyin');
console.log('  ok 가입·인증');

const room0 = () => db.rooms[0];
let r = await call(users[0].tok, 'match', { buyIn: 1000 });
assert.ok(r.view && r.roomId, JSON.stringify(r));
users[0].room = r.roomId;
// 게임 시작인데 그 리그에 사람이 있는 방이 없다: AI 넷이나 다섯이 이미 치고 있는 공개 방에 앉는다 (이번 판은 지켜보고 다음 판부터)
{
  const n = r.view.seats.filter(Boolean).length;
  assert.ok(n === 5 || n === 6, 'AI 넷이나 다섯 + 나: ' + n);
  assert.equal(r.view.kind, 'open'); assert.match(r.code, /^[A-Z2-9]{6}$/); assert.equal(room0().open, true);
  assert.ok(r.view.hand && r.view.hand.mine === null, '이미 판이 돌고 있고, 나는 이번 판에 패가 없다');
  assert.equal(r.view.seats[r.view.you].inHand, false);
  assert.ok(r.view.handNo >= 7, '한동안 친 테이블처럼: ' + r.view.handNo);
  assert.equal(room0().state.cap, n, '정한 인원은 지금 인원');
}
assert.equal(db.profiles.find((p) => p.id === users[0].id).gold, 9000);
let room = db.rooms[0];
assert.ok(room.state.seats.filter(Boolean).every((x) => x.skin), '자리마다 캐릭터가 있어야 한다');
assert.ok(!JSON.stringify(r.view).includes('"bot"') && !JSON.stringify(r.view).includes('"plan"'), 'view leaks bot flag');
// (서버는 AI 끼리의 판을 곧바로 끝까지 두고 다음 판을 연다. 화면은 그 이벤트를 생각하는 시간대로 이어 보여 준다)
// AI 끼리의 판이 끝나면 다음 판부터 함께한다
const me0 = room.state.seats.findIndex((x) => x && x.uid === users[0].id);
for (let i = 0; i < 40 && !(room.state.hand && !room.state.hand.done && room.state.hand.players[me0].inHand); i++) { room = db.rooms[0]; room.state.deadline = 0; if (room.state.driver) room.state.driver.at = 0; await call(users[0].tok, 'tick', { roomId: room.id }); room = db.rooms[0]; }
assert.ok(room.state.hand.players[me0].inHand, '다음 판에는 패를 받는다');
assert.ok(!JSON.stringify((await call(users[0].tok, 'sync', { roomId: room.id })).view).includes('"bot"'), 'view leaks bot flag');
const evs = db.room_events.filter((e) => e.room_id === room.id && !e.user_id);
assert.ok(evs.length && !JSON.stringify(evs).includes('holes') && !JSON.stringify(evs).includes('"bot"'), 'events leak');
assert.deepEqual(evs.map((e) => e.seq), evs.map((_, i) => i + 1), 'seq must be gapless');
const mine = await call(users[0].tok, 'mine', { roomId: room.id });
assert.equal(mine.cards.length, 2);
// 내 패는 판 시작과 함께 나에게만 가는 줄로도 온다 (화면이 패를 받으려고 따로 묻지 않게). 모두가 보는 줄에는 없다
{
  const hole = db.room_events.filter((e) => e.room_id === room.id && e.user_id === users[0].id).flatMap((e) => e.events).filter((e) => e.t === 'hole' && e.hand === room.state.handNo);
  assert.equal(hole.length, 1, '내 패가 나에게만 가는 줄로 온다');
  assert.deepEqual(hole[0].cards, mine.cards);
  assert.ok(!JSON.stringify(evs).includes('"t":"hole"'), '모두가 보는 줄에는 패가 없다');
  // 저장할 때마다 방 채널로 종(새 줄 번호)만 울린다: 내용은 싣지 않는다
  const rung = bells.flatMap((b) => b.messages).filter((m) => m.topic === 'room-' + room.id);
  assert.ok(rung.length >= evs.length - 1, '줄마다 종이 울린다: ' + rung.length + ' / ' + evs.length);
  assert.ok(rung.every((m) => m.event === 'seq' && Object.keys(m.payload).join() === 'seq' && Number.isInteger(m.payload.seq)), '종에는 줄 번호만');
  assert.equal(Math.max(...rung.map((m) => m.payload.seq)), db.rooms.find((x) => x.id === room.id).version, '마지막 종은 마지막 줄 번호');
}
console.log('  ok 매칭·첫 판·정보 가림 · 내 패는 나에게만 가는 줄로');

// 둘째 사람이 들어오면 같은 테이블로. 판 도중이어도 빈자리(이번 판에 들어가 있지 않은 자리)가 있으면 바로 앉아 지켜본다 (줄을 서면 나만 보이는 빈 테이블이 된다)
{
  const st0 = db.rooms.find((x) => x.id === room.id).state, h0 = st0.hand && !st0.hand.done ? st0.hand : null;
  const freeNow = st0.seats.some((x, i) => !x && !(h0 && h0.players[i].inHand));
  r = await call(users[1].tok, 'match', { buyIn: 900 });
  assert.equal(r.roomId, room.id); users[1].room = r.roomId;
  const i1 = db.rooms.find((x) => x.id === room.id).state.seats.findIndex((x) => x && x.uid === users[1].id);
  if (!h0 || freeNow) {
    assert.equal(r.queued, false, '빈자리가 있으면 줄을 서지 않는다');
    assert.ok(i1 >= 0 && r.view && r.view.you === i1, '바로 앉아 테이블을 받는다');
    if (h0) assert.equal(r.view.hand.mine, null, '판 도중에 앉으면 이번 판은 패 없이 지켜본다');
    const you = db.room_events.filter((e) => e.room_id === room.id && e.user_id === users[1].id).flatMap((e) => e.events).filter((e) => e.t === 'you');
    assert.equal(you.length, 0, '바로 앉으면 답에 테이블이 가니 나에게 가는 you 는 보내지 않는다');
  } else assert.equal(r.queued, true, '빈자리가 없으면 줄을 선다');
}
const rng = (() => { let a = 5; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; })();
let acts = 0, hands = 0, joined3 = false;
const seen = { raise: false, bet: false, freeFold: 0, muck: 0 };
for (let step = 0; step < 4000; step++) {
  room = db.rooms.find((x) => x.id === users[0].room) || db.rooms[0];
  if (!room) { // 모두 나가서 닫혔다: 다시 앉는다
    for (const u of users) { const p = db.profiles.find((q) => q.id === u.id); if (p.gold < 800) p.gold += 4000; } // 시험용: 골드를 채운다 (무료 골드는 하루 3번이라 아래에서 따로 시험한다)
    r = await call(users[0].tok, 'match', { buyIn: 800 }); users[0].room = r.roomId; continue;
  }
  const st = room.state, h = st.hand && !st.hand.done ? st.hand : null;
  if (!h) {
    // 사람이 모두 칩이 없거나 쉬는 중: 누군가 칩을 바꾼다
    let moved = false;
    for (const u of users) {
      const cur = db.rooms.find((x) => x.id === room.id); // 앞 사람의 칩 교환으로 다음 판이 시작됐을 수 있어 매번 새로 본다
      if (!cur) break;
      const st1 = cur.state, i = st1.seats.findIndex((s) => s && s.uid === u.id);
      if (i < 0) continue;
      if (st1.hand && !st1.hand.done && st1.hand.players[i] && st1.hand.players[i].inHand) continue;
      const p = db.profiles.find((q) => q.id === u.id);
      if (st1.seats[i].stack < 10 || st1.seats[i].out) {
        if (p.gold < 800) { const l = await call(u.tok, 'leave', { roomId: room.id }); assert.ok(l.gold >= 0); p.gold += 4000; moved = true; continue; }
        const x = await call(u.tok, 'exchange', { roomId: room.id, target: 800 });
        assert.ok(!x.error, JSON.stringify(x)); moved = true;
      }
    }
    if (!moved) {
      // 칩이 있는 사람이 둘이 안 되면 공개 방에 사람(AI)이 올 때까지 시간을 앞당긴다
      if (st.seats.filter((x) => x && !x.out && !x.leaving && x.stack >= st.unit).length < 2) skew += 6000;
      st.deadline = 0; if (st.driver) st.driver.at = 0; await call(users[0].tok, 'tick', { roomId: room.id }); if (step > 50 && !db.rooms.length) continue;
    }
    continue;
  }
  const seat = h.toAct, s = st.seats[seat];
  assert.ok(s && !s.bot, 'server should have driven bots already (toAct=' + seat + ')');
  const u = users.find((x) => x.id === s.uid);
  const x = rng();
  if (!joined3 && step > 300) { joined3 = true; const fresh = db.rooms.length === 1 && !db.room_members.some((m) => m.user_id === users[2].id); r = await call(users[2].tok, 'match', { buyIn: 800 }); users[2].room = r.roomId; assert.ok(r.roomId, JSON.stringify(r)); if (fresh) assert.equal(r.roomId, room.id, '테이블이 하나뿐이고 처음 앉는 사람이면 그 테이블로 가야 한다'); continue; }
  if (x < 0.02) { room.state.deadline = 0; const t = await call(users[0].tok, 'tick', { roomId: room.id }); assert.ok(t.ok); acts++; continue; }
  if (x < 0.03) { const l = await call(u.tok, 'leave', { roomId: room.id }); assert.ok(!l.error); u.room = null; continue; }
  if (x < 0.035) { await call(u.tok, 'sitout', { roomId: room.id, on: true }); }
  let a = x < 0.25 ? { type: 'fold' } : x < 0.75 ? { type: 'call' } : { type: 'raise', to: 20 + Math.floor(rng() * 40) * 10 };
  // 체크가 공짜일 때 접기: 그냥 접기는 체크로 바뀌고, 카드를 던진 접기(muck)는 그대로 접혀야 한다
  const free = a.type === 'fold' && legal(h).canCheck;
  if (free && rng() < 0.5) a = { type: 'fold', muck: true };
  const last = Math.max(0, ...db.room_events.filter((e) => e.room_id === room.id).map((e) => e.seq)); // 지난 이벤트는 가끔 지워지니 순번으로 찾는다
  const res = await call(u.tok, 'act', { roomId: room.id, action: a });
  assert.ok(res.ok, JSON.stringify(res)); acts++;
  if (free) {
    const mine = db.room_events.filter((e) => e.room_id === room.id && e.seq > last && !e.user_id).flatMap((e) => e.events).find((e) => e.t === 'act' && e.seat === seat);
    assert.equal(mine && mine.kind, a.muck ? 'fold' : 'check', '공짜 체크 자리의 접기');
    if (a.muck) seen.muck++; else seen.freeFold++;
  }
  if (!seen.raise || !seen.bet) { const txt = JSON.stringify(db.room_events.slice(-60).filter((e) => !e.user_id)); seen.raise = seen.raise || /"kind":"raise"/.test(txt); seen.bet = seen.bet || /"kind":"bet"/.test(txt); }
  if (x > 0.9 && db.rooms.includes(room)) { // 차례가 아닌 사람의 행동은 거절해야 한다
    const h2 = room.state.hand && !room.state.hand.done ? room.state.hand : null, now = h2 && room.state.seats[h2.toAct];
    const wrong = users.find((y) => !(now && now.uid === y.id));
    assert.ok((await call(wrong.tok, 'act', { roomId: room.id, action: { type: 'call' } })).error);
  }
  for (const y of users) if (!y.room && rng() < 0.3) { const p = db.profiles.find((q) => q.id === y.id); if (p.gold >= 800) { const m = await call(y.tok, 'match', { buyIn: 800 }); assert.ok(m.roomId, JSON.stringify(m)); y.room = m.roomId; } }
  hands = Math.max(hands, room.state.handNo);
}
// 정리: 모두 나가면 테이블이 닫히고 골드로 다 돌아와야 한다
for (const u of users) for (const m of db.room_members.filter((x) => x.user_id === u.id)) await call(u.tok, 'leave', { roomId: m.room_id });
for (let i = 0; i < 40 && db.rooms.length; i++) { for (const rm of [...db.rooms]) { rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(users[0].tok, 'tick', { roomId: rm.id }); } }
assert.equal(db.rooms.length, 0, 'rooms should close when every human left');
const st = users.map((u) => db.profiles.find((p) => p.id === u.id).stats.hands);
console.log('   ', acts, 'human actions, 판수', st.join('/'), '골드', users.map((u) => db.profiles.find((p) => p.id === u.id).gold).join('/'));
assert.ok(st[0] > 20);
assert.ok(seen.raise && seen.bet, '레이즈·베팅 이벤트가 공개 이벤트에 있어야 한다');
assert.ok(seen.muck > 0 && seen.freeFold > 0, '공짜 체크 자리에서 던진 접기·그냥 접기를 둘 다 시험해야 한다 ' + JSON.stringify(seen));
console.log('    공짜 체크 자리: 던져서 접기', seen.muck, '번 · 그냥 접기(→체크)', seen.freeFold, '번');
{
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  let winners = 0;
  for (const u of users) {
    const p = db.profiles.find((q) => q.id === u.id), mineBonus = db.evlog.filter((e) => e.user_id === u.id).flatMap((e) => e.events).filter((e) => e.t === 'bonus');
    assert.ok(mineBonus.length <= 1, '하루 첫 승리의 자수정은 하루 한 번: ' + mineBonus.length);
    if (mineBonus.length) { winners++; assert.equal(p.win_day, today); assert.ok(p.gems >= 20); assert.equal(mineBonus[0].gems, 20); }
    else assert.equal(p.win_day, null);
  }
  assert.ok(winners >= 2, '무작위 플레이에서 이긴 사람은 첫 승리의 자수정을 받는다: ' + winners);
  assert.ok(!db.evlog.some((e) => !e.user_id && JSON.stringify(e.events).includes('"bonus"')), '자수정 알림은 받는 사람에게만');
  // 판에서 칩을 따 받은 자수정 (2026-12-17): 받는 사람에게만 가는 'gem' 줄의 합만큼 저장과 함께 더해졌다 (첫 승리 · 리그에 오를 때 받은 것 말고)
  const { gemsFor } = await import(root + 'src/core/leagues.js');
  let gemSum = 0;
  for (const u of users) {
    const p = db.profiles.find((q) => q.id === u.id), mine = db.evlog.filter((e) => e.user_id === u.id).flatMap((e) => e.events);
    const gem = mine.filter((e) => e.t === 'gem').reduce((a, e) => a + e.n, 0), bonus = mine.filter((e) => e.t === 'bonus').reduce((a, e) => a + e.gems, 0);
    assert.equal(p.gems, gem + bonus + gemsFor(0, p.gem_league), '자수정 = 판에서 딴 몫 + 첫 승리 + 오른 리그');
    gemSum += gem;
  }
  assert.ok(gemSum > 0, '무작위 플레이에서 칩을 딴 사람은 자수정을 받는다: ' + gemSum);
  assert.ok(!db.evlog.some((e) => !e.user_id && JSON.stringify(e.events).includes('"gem"')), '판에서 받은 자수정 줄도 받는 사람에게만');
  console.log('    판에서 딴 칩으로 받은 자수정', gemSum, '개');
}
console.log('  ok 무작위 온라인 플레이: 진행·차례 검사·나가기·테이블 닫힘 · 하루 첫 승리 자수정 · 판에서 딴 만큼 자수정');

// ───── 상점: 골드로 캐릭터 사기 ─────
const mk = async (u) => { assert.equal((await call('anon', 'signup', { username: u, password: 'secret1' })).ok, true); const id = db.profiles.find((p) => p.username === u).id; return { u, id, tok: 'tok-' + id }; };
const prof = (x) => db.profiles.find((p) => p.id === x.id);
const R0 = (rm, u) => rm.state.seats.findIndex((x) => x && x.uid === u.id);
const shopper = await mk('shopper');
assert.equal((await call(shopper.tok, 'buy', { skin: 'dragon' })).error, 'bad_item');
r = await call(shopper.tok, 'buy', { skin: 'cat' });
assert.deepEqual([r.profile.gold, r.profile.skin, r.profile.skins], [8000, 'cat', ['potato', 'cat']]);
assert.equal((await call(shopper.tok, 'buy', { skin: 'cat' })).error, 'owned');
assert.equal((await call(shopper.tok, 'buy', { skin: 'robot' })).error, 'gold', '600만 골드 캐릭터는 처음 골드로 못 산다');
prof({ id: shopper.id }).gold = 6_010_000; // 시험용: 골드를 넉넉히
assert.equal((await call(shopper.tok, 'buy', { kind: 'skin', id: 'robot' })).profile.gold, 10000);
assert.equal((await call(shopper.tok, 'buy', { skin: 'fox' })).error, 'gold');
assert.equal((await call(shopper.tok, 'wear', { skin: 'fox' })).error, 'not_owned');
assert.equal((await call(shopper.tok, 'wear', { skin: 'potato' })).ok, true);
assert.equal((await call(shopper.tok, 'me', {})).profile.skin, 'potato');
await call(shopper.tok, 'wear', { skin: 'robot' });
// 세트(카드 + 칩 + 효과)
assert.equal((await call(shopper.tok, 'buy', { kind: 'deck', id: 'nope' })).error, 'bad_item');
r = await call(shopper.tok, 'buy', { kind: 'deck', id: 'crane' });
assert.deepEqual([r.profile.gold, r.profile.gems, r.profile.deck, r.profile.decks], [10000, 720, 'crane', ['classic', 'lg_bronze', 'lg_silver', 'lg_gold', 'lg_platinum', 'lg_diamond', 'lg_master', 'crane']],
  '세트는 자수정으로 산다 (골드가 600만이었을 때 마스터 리그가 열려 리그 세트를 마스터까지, 자수정 50+80+120+200+300=750 을 받았다)');
prof({ id: shopper.id }).gems = 10; // 시험용
assert.equal((await call(shopper.tok, 'buy', { kind: 'deck', id: 'frost' })).error, 'gems', '자수정이 모자라면 못 산다 (골드가 있어도)');
prof({ id: shopper.id }).gems = 720;
assert.equal((await call(shopper.tok, 'buy', { kind: 'deck', id: 'crane' })).error, 'owned');
assert.equal((await call(shopper.tok, 'wear', { kind: 'deck', id: 'hole' })).error, 'not_owned');
assert.equal((await call(shopper.tok, 'wear', { kind: 'deck', id: 'classic' })).profile.deck, 'classic');
assert.equal((await call(shopper.tok, 'wear', { kind: 'deck', id: 'crane' })).profile.deck, 'crane');
r = await call(shopper.tok, 'match', { buyIn: 800 });
assert.equal(r.view.seats[r.view.you].skin, 'robot', '테이블에서 내 캐릭터가 보여야 한다');
assert.equal(r.view.seats[r.view.you].set, 'crane', '내 세트(칩·효과)가 모두에게 보여야 한다');
assert.ok(r.view.seats.filter(Boolean).every((x) => typeof x.set === 'string'), '모든 자리에 세트가 실린다');
await call(shopper.tok, 'leave', { roomId: r.roomId });
console.log('  ok 상점: 캐릭터·세트 사기·중복·골드 부족·바꿔 쓰기·테이블에 반영');
// 꾸미기 (모자 · 안경 · 목 장식): 자수정으로 사서 바로 쓴다. 한 번 사면 어느 캐릭터에나. 칸마다 하나, 벗을 수 있다.
{
  const g = await mk('gearbuyer'), pal = await mk('gearpal');
  r = await call(g.tok, 'me', {});
  assert.deepEqual([r.profile.gear, r.profile.gears], [{}, []], '처음에는 아무것도 없다');
  assert.equal((await call(g.tok, 'buy', { kind: 'gear', id: 'nope' })).error, 'bad_item');
  assert.equal((await call(g.tok, 'buy', { kind: 'gear', id: 'cat' })).error, 'bad_item', '캐릭터 이름은 꾸미기가 아니다');
  assert.equal((await call(g.tok, 'buy', { kind: 'gear', id: 'cap' })).error, 'gems', '자수정이 없으면 못 산다 (골드가 있어도)');
  prof(g).gems = 300; // 시험용
  r = await call(g.tok, 'buy', { kind: 'gear', id: 'cowboy' });
  assert.deepEqual([r.profile.gems, r.profile.gear, r.profile.gears, r.profile.gold], [150, { head: 'cowboy' }, ['cowboy'], 10000], '자수정 150 을 내고 바로 쓴다 (골드는 그대로)');
  assert.equal((await call(g.tok, 'buy', { kind: 'gear', id: 'cowboy' })).error, 'owned');
  r = await call(g.tok, 'buy', { kind: 'gear', id: 'sun' });
  assert.deepEqual([r.profile.gems, r.profile.gear, r.profile.gears], [110, { head: 'cowboy', face: 'sun' }, ['cowboy', 'sun']], '가진 목록은 목록 순서(머리 → 얼굴 → 목)');
  r = await call(g.tok, 'buy', { kind: 'gear', id: 'cap' });
  assert.deepEqual([r.profile.gems, r.profile.gear, r.profile.gears], [95, { head: 'cap', face: 'sun' }, ['cap', 'cowboy', 'sun']], '같은 칸의 새것을 사면 그것으로 바꿔 쓴다');
  assert.equal((await call(g.tok, 'buy', { kind: 'gear', id: 'chain' })).error, 'gems', '금목걸이 200 은 모자라다');
  // 바꿔 쓰기 · 벗기
  assert.equal((await call(g.tok, 'wear', { kind: 'gear', id: 'chain' })).error, 'not_owned');
  assert.equal((await call(g.tok, 'wear', { kind: 'gear', id: 'nope' })).error, 'bad_item');
  assert.equal((await call(g.tok, 'wear', { kind: 'gear', id: '', slot: 'tail' })).error, 'bad_item', '칸은 머리 · 얼굴 · 목뿐');
  assert.equal((await call(g.tok, 'wear', { kind: 'gear' })).error, 'bad_item');
  assert.deepEqual((await call(g.tok, 'wear', { kind: 'gear', id: 'cowboy' })).profile.gear, { head: 'cowboy', face: 'sun' });
  assert.deepEqual((await call(g.tok, 'wear', { kind: 'gear', id: 'cowboy', slot: 'neck' })).profile.gear, { head: 'cowboy', face: 'sun' }, '칸은 꾸미기가 정한다 (보낸 칸은 쓰지 않는다)');
  assert.deepEqual((await call(g.tok, 'wear', { kind: 'gear', id: '', slot: 'face' })).profile.gear, { head: 'cowboy' }, '얼굴 칸을 비운다');
  assert.deepEqual((await call(g.tok, 'wear', { kind: 'gear', slot: 'neck' })).profile.gear, { head: 'cowboy' }, '빈 칸을 비워도 그대로');
  assert.deepEqual((await call(g.tok, 'me', {})).profile.gear, { head: 'cowboy' });
  assert.deepEqual(prof(g).gear, { head: 'cowboy' });
  await call(g.tok, 'wear', { kind: 'gear', id: 'sun' });
  // 캐릭터를 바꿔도 꾸미기는 그대로
  prof(g).gold = 12000;
  await call(g.tok, 'buy', { skin: 'cat' });
  assert.deepEqual((await call(g.tok, 'me', {})).profile.gear, { head: 'cowboy', face: 'sun' });
  // 가지지 않은 것이 어떻게든 적혀 있어도 쓴 것으로 치지 않는다
  prof(g).gear = { head: 'cowboy', face: 'sun', neck: 'chain', tail: 'x' };
  assert.deepEqual((await call(g.tok, 'me', {})).profile.gear, { head: 'cowboy', face: 'sun' });
  prof(g).gear = { head: 'cowboy', face: 'sun' };
  // 테이블: 내 꾸미기가 모두에게 보이고, 안 꾸민 사람의 자리에는 싣지 않는다. 입장 소식에도 실린다.
  r = await call(g.tok, 'match', { mode: 'create', buyIn: 800, open: false });
  const me = r.view.seats[r.view.you];
  assert.deepEqual([me.skin, me.gear], ['cat', { head: 'cowboy', face: 'sun' }]);
  const rid = r.roomId, code = r.code;
  r = await call(pal.tok, 'match', { mode: 'code', code, buyIn: 800 });
  assert.equal(r.roomId, rid);
  let v = (await call(pal.tok, 'sync', { roomId: rid })).view;
  if (v) {
    const seats = v.seats.filter(Boolean);
    assert.deepEqual(seats.find((x) => x.name === 'gearbuyer').gear, { head: 'cowboy', face: 'sun' }, '다른 사람 화면에도 꾸민 모습');
    assert.ok(!('gear' in seats.find((x) => x.name === 'gearpal')), '안 꾸민 자리에는 싣지 않는다');
  }
  assert.deepEqual(db.rooms.find((x) => x.id === rid).state.seats.find((x) => x && x.uid === g.id).gear, { head: 'cowboy', face: 'sun' });
  // 랭킹 · 친구 목록에도 꾸민 모습
  r = await call(pal.tok, 'ranking', {});
  assert.deepEqual(r.top.find((x) => x.name === 'gearbuyer').gear, { head: 'cowboy', face: 'sun' });
  assert.ok(!('gear' in r.top.find((x) => x.name === 'gearpal')));
  await call(pal.tok, 'friend_add', { username: 'gearbuyer' });
  await call(g.tok, 'friend_accept', { username: 'gearpal' });
  r = await call(pal.tok, 'friends', {});
  assert.deepEqual(r.list.find((x) => x.id === 'gearbuyer').gear, { head: 'cowboy', face: 'sun' });
  r = await call(g.tok, 'friends', {});
  assert.ok(!('gear' in r.list.find((x) => x.id === 'gearpal')));
  await call(g.tok, 'leave', { roomId: rid });
  await call(pal.tok, 'leave', { roomId: rid });
  // 관리자는 모두 가진 것으로 친다 (사지 않고 쓴다)
  const boss = await mk('gearboss');
  prof(boss).role = 'admin';
  r = await call(boss.tok, 'me', {});
  assert.equal(r.profile.gears.length, 18);
  assert.equal((await call(boss.tok, 'buy', { kind: 'gear', id: 'chain' })).error, 'owned');
  assert.deepEqual((await call(boss.tok, 'wear', { kind: 'gear', id: 'chain' })).profile.gear, { neck: 'chain' });
  prof(boss).role = 'player';
  assert.deepEqual((await call(boss.tok, 'me', {})).profile.gear, {}, '관리자가 아니게 되면 가지지 않은 것은 벗겨진 것으로 보인다');
  console.log('  ok 꾸미기: 사서 바로 쓰기 · 중복 · 자수정 부족 · 바꿔 쓰기 · 벗기 · 테이블 · 랭킹 · 친구 목록 · 관리자');
}
// 리그 세트: 오른 리그까지 받는다. 팔지 않는다.
{
  const cl = await mk('climber');
  assert.deepEqual((await call(cl.tok, 'me', {})).profile.decks, ['classic', 'lg_bronze'], '처음에는 브론즈 세트');
  prof(cl).gold = 400000; // 시험용: 플래티넘 리그가 열리는 골드
  let p = (await call(cl.tok, 'me', {})).profile;
  assert.deepEqual([p.league, p.decks], [3, ['classic', 'lg_bronze', 'lg_silver', 'lg_gold', 'lg_platinum']]);
  assert.equal((await call(cl.tok, 'buy', { kind: 'deck', id: 'lg_gold' })).error, 'not_for_sale', '리그 세트는 팔지 않는다');
  assert.equal((await call(cl.tok, 'buy', { kind: 'deck', id: 'lg_challenger' })).error, 'not_for_sale');
  assert.equal((await call(cl.tok, 'wear', { kind: 'deck', id: 'lg_diamond' })).error, 'not_owned', '아직 오르지 않은 리그의 세트');
  assert.equal((await call(cl.tok, 'wear', { kind: 'deck', id: 'lg_platinum' })).profile.deck, 'lg_platinum');
  assert.equal(prof(cl).deck, 'lg_platinum');
  assert.ok(!(prof(cl).decks || []).includes('lg_platinum'), '리그 세트는 산 목록에 적지 않는다 (리그로 정해진다)');
  const m = await call(cl.tok, 'match', { buyIn: 800 });
  assert.equal(m.view.seats[m.view.you].set, 'lg_platinum', '리그 세트도 모두에게 보인다');
  await call(cl.tok, 'leave', { roomId: m.roomId });
  assert.equal((await call(cl.tok, 'reset', {})).error, 'bad_op', '처음부터 다시는 뺐다');
  console.log('  ok 리그 세트: 오른 리그까지 받기 · 팔지 않기');
}
// 자수정: 리그에 처음 오를 때 받는다. 자수정 리그는 없다 (리그는 0~7, 칩은 늘 골드로 돌아온다)
{
  const gm = await mk('gemmer');
  let p = (await call(gm.tok, 'me', {})).profile;
  assert.deepEqual([p.gems, p.league, p.gemGot, p.firstWin], [0, 0, undefined, true]);
  prof(gm).gold = 90000; // 시험용: 골드 리그가 열리는 골드
  p = (await call(gm.tok, 'me', {})).profile;
  assert.deepEqual([p.league, p.gems, p.gemGot], [2, 130, 130], '실버 50 + 골드 80');
  assert.equal((await call(gm.tok, 'me', {})).profile.gemGot, undefined, '받은 것은 한 번만 알린다');
  const g0 = prof(gm).gold;
  const m = await call(gm.tok, 'match', { buyIn: 4000, league: 9 });
  assert.equal(m.error, 'league_locked', '예전 자수정 리그 번호(8~10)는 맨 위 리그로 보고, 아직 안 열렸으면 거절');
  assert.equal(prof(gm).gold, g0, '골드는 그대로');
  assert.equal(prof(gm).gems, 130, '자수정도 그대로');
  console.log('  ok 자수정: 리그에 오를 때 받기 · 자수정 리그는 없음');
}

// ───── 무료 골드: 칩과 골드가 다 떨어졌을 때만 · 앉아 있지 않을 때만 · 하루(한국 시간) 3번까지 500씩 ─────
{
  const poor = await mk('poor');
  assert.equal((await call(poor.tok, 'me', {})).profile.free, 3, '처음에는 3번');
  assert.equal((await call(poor.tok, 'free', {})).error, 'not_broke', '골드가 있으면 못 받는다');
  for (let i = 1; i <= 3; i++) {
    prof(poor).gold = 37; // 시험용: 다 잃었다 (브론즈 최소 칩 500보다 적다)
    assert.deepEqual(await call(poor.tok, 'free', {}), { gold: 537, free: 3 - i });
  }
  prof(poor).gold = 0;
  assert.equal((await call(poor.tok, 'free', {})).error, 'free_limit', '하루 3번까지');
  assert.equal(prof(poor).gold, 0);
  assert.equal((await call(poor.tok, 'me', {})).profile.free, 0);
  prof(poor).free_day = '2000-01-01'; // 다음 날이 되었다
  assert.equal((await call(poor.tok, 'me', {})).profile.free, 3, '날이 바뀌면 다시 3번');
  prof(poor).gold = 600;
  const m = await call(poor.tok, 'match', { buyIn: 500 });
  assert.ok(m.roomId, JSON.stringify(m));
  prof(poor).gold = 0;
  assert.equal((await call(poor.tok, 'free', {})).error, 'seated', '앉아 있으면 못 받는다');
  await call(poor.tok, 'leave', { roomId: m.roomId });
  for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) { rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(poor.tok, 'tick', { roomId: rm.id }); }
  console.log('  ok 무료 골드: 다 떨어졌을 때만 · 앉아 있으면 안 됨 · 하루 3번 · 500씩 · 날이 바뀌면 다시');
}

// ───── 판 도중에 일어나기: 칩이 판에 걸려 있으면 그 판이 끝나야 돌아온다. 그동안은 pending 으로 알려 주고, AI 만 남았으면 바로 끝낸다 ─────
{
  const solo = await mk('solo');
  let m = await call(solo.tok, 'match', { buyIn: 1000 });
  const sroom = () => db.rooms.find((x) => x.id === m.roomId);
  for (let i = 0; i < 200 && !(sroom().state.hand && !sroom().state.hand.done && sroom().state.hand.players[R0(sroom(), solo)].inHand); i++) { skew += 4000; sroom().state.deadline = 0; if (sroom().state.driver) sroom().state.driver.at = 0; await call(solo.tok, 'tick', { roomId: m.roomId }); }
  const l = await call(solo.tok, 'leave', { roomId: m.roomId });
  assert.equal(l.pending, 0, 'AI 만 남으면 남은 판을 바로 끝내서 칩이 바로 돌아온다');
  assert.ok(!db.room_members.some((x) => x.user_id === solo.id), '자리도 바로 정리된다');
  assert.equal(prof(solo).gold + 0, l.gold);
  assert.ok(l.gold >= 10000 - 1000 && l.gold <= 10000 + 6 * 1000, '가져간 칩이 돌아왔다 ' + l.gold);
  // 사람이 둘이면: 남은 사람이 둘 때까지 판이 안 끝나니 pending 으로 알려 준다
  const [p1, p2] = [await mk('pend1'), await mk('pend2')];
  m = await call(p1.tok, 'match', { buyIn: 1000, mode: 'create' });
  const code2 = m.code, rid = m.roomId;
  assert.equal((await call(p2.tok, 'match', { buyIn: 1000, mode: 'code', code: code2 })).roomId, rid);
  const st2 = () => db.rooms.find((x) => x.id === rid).state;
  let waited = false;
  for (let i = 0; i < 400; i++) {
    const st = st2(), h = st.hand && !st.hand.done ? st.hand : null;
    const i1 = st.seats.findIndex((x) => x && x.uid === p1.id), i2 = st.seats.findIndex((x) => x && x.uid === p2.id);
    // p1 은 판에 들어가 있고, 지금은 p2 의 차례: p1 이 일어난다
    if (h && i1 >= 0 && i2 >= 0 && h.players[i1].inHand && !h.players[i1].folded && h.toAct === i2) { waited = true; break; }
    // 사람 둘은 싸면 따라가고 비싸면 접는다 (AI 가 크게 올릴 때 둘 다 칩을 다 잃어 판에 못 들어가는 일이 없게)
    if (h && h.toAct >= 0 && st.seats[h.toAct] && st.seats[h.toAct].uid) { const u = st.seats[h.toAct].uid === p1.id ? p1 : p2, me = h.players[h.toAct], owe = Math.max(0, h.currentBet - me.bet); await call(u.tok, 'act', { roomId: rid, action: { type: owe * 4 <= me.stack ? 'call' : 'fold' } }); continue; }
    st.deadline = 0; if (st.driver) st.driver.at = 0; await call(p1.tok, 'tick', { roomId: rid });
  }
  assert.ok(waited, 'p2 차례에 p1 이 판에 들어가 있는 순간을 만들어야 한다');
  const before = prof(p1).gold;
  const l1 = await call(p1.tok, 'leave', { roomId: rid });
  assert.ok(l1.pending > 0, '판에 걸려 있는 칩을 알려 준다 ' + JSON.stringify(l1));
  assert.equal(l1.gold, before, '골드는 아직 그대로');
  assert.equal((await call(p1.tok, 'me', {})).pending, l1.pending, '다시 물어도 같다');
  prof(p1).gold = 100; // 시험용: 골드만으로는 못 앉는다
  assert.equal((await call(p1.tok, 'match', { buyIn: 500 })).error, 'pending', '모자란 골드가 판에 걸린 칩 때문이면 그렇게 알려 준다');
  prof(p1).gold = before;
  for (let i = 0; i < 400 && db.room_members.some((x) => x.user_id === p1.id); i++) {
    const st = st2(), h = st.hand && !st.hand.done ? st.hand : null;
    if (h && h.toAct >= 0 && st.seats[h.toAct] && st.seats[h.toAct].uid === p2.id) await call(p2.tok, 'act', { roomId: rid, action: { type: 'fold' } });
    else { st.deadline = 0; if (st.driver) st.driver.at = 0; await call(p2.tok, 'tick', { roomId: rid }); }
  }
  const after = await call(p1.tok, 'me', {});
  assert.equal(after.pending, 0, '판이 끝나면 돌아온다');
  assert.ok(after.profile.gold >= before + l1.pending, '걸려 있던 칩이 골드로 돌아왔다 ' + after.profile.gold + ' ≥ ' + (before + l1.pending));
  await call(p2.tok, 'leave', { roomId: rid });
  for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) { rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(p2.tok, 'tick', { roomId: rm.id }); }
  console.log('  ok 판 도중에 일어나기: AI 만 남으면 바로 · 사람이 있으면 pending 으로 알림 · 끝나면 골드로');
}

// ───── 한 턴을 흘려보내면 일어난다 (2026-12-17 사용자): 화면을 꺼 둔 사람은 제한 시간이 지나면 서버가 넘기고, 자리에서 일어난 것으로 친다 ─────
{
  const [q1, q2] = [await mk('idle1'), await mk('idle2')];
  const m = await call(q1.tok, 'match', { buyIn: 1000, mode: 'create' }), rid = m.roomId;
  assert.equal((await call(q2.tok, 'match', { buyIn: 1000, mode: 'code', code: m.code })).roomId, rid);
  const st = () => db.rooms.find((x) => x.id === rid).state;
  const seat1 = () => st().seats.findIndex((x) => x && x.uid === q1.id);
  // q1 이 체크할 수 있는 차례가 올 때까지 둘 다 따라간다
  let ready = false;
  for (let i = 0; i < 600 && !ready; i++) {
    const s = st(), h = s.hand && !s.hand.done ? s.hand : null, t = h && h.toAct >= 0 ? s.seats[h.toAct] : null;
    if (t && t.uid) {
      const me = h.players[h.toAct], owe = Math.max(0, h.currentBet - me.bet);
      if (t.uid === q1.id && owe === 0) { ready = true; break; }
      await call(t.uid === q1.id ? q1.tok : q2.tok, 'act', { roomId: rid, action: { type: 'call' } });
      continue;
    }
    s.deadline = 0; if (s.driver) s.driver.at = 0; await call(q2.tok, 'tick', { roomId: rid });
  }
  assert.ok(ready, 'q1 이 체크할 수 있는 차례를 만들어야 한다');
  const gold0 = prof(q1).gold;
  const early = await call(q2.tok, 'tick', { roomId: rid });
  assert.ok(early.wait > 25000 && early.wait <= 25000 + 8000 + 60000 && !st().seats[seat1()].leaving, '제한 시간(25초 + 여유 8초 + 화면이 보여 주는 시간) 안에는 그대로: ' + early.wait);
  const last = Math.max(0, ...db.room_events.filter((e) => e.room_id === rid).map((e) => e.seq));
  st().deadline = 0; // 제한 시간이 지났다: 다른 사람(q2)의 화면이 서버에 확인을 부탁한다
  await call(q2.tok, 'tick', { roomId: rid });
  const rows = db.room_events.filter((e) => e.room_id === rid && e.seq > last);
  assert.ok(rows.filter((e) => e.user_id === q1.id).flatMap((e) => e.events).some((e) => e.t === 'kick' && e.idle), '그 사람에게만 가는 줄로 알린다');
  assert.ok(!rows.filter((e) => e.user_id !== q1.id).some((e) => JSON.stringify(e.events).includes('"kick"')), '다른 사람에게는 가지 않는다');
  assert.ok(rows.filter((e) => !e.user_id).flatMap((e) => e.events).some((e) => e.t === 'act' && e.kind === 'check' && e.auto), '체크로 넘겼다');
  const i1 = seat1();
  assert.ok(i1 < 0 || st().seats[i1].leaving, '일어난 것으로 친다');
  const sy = await call(q1.tok, 'sync', { roomId: rid });
  assert.ok(sy.gone === true && sy.queued === true && !sy.view, '다시 맞추면 자리가 없다고 알려 준다: ' + JSON.stringify(sy).slice(0, 80));
  const sy2 = await call(q2.tok, 'sync', { roomId: rid });
  assert.ok(!sy2.gone && !sy2.queued && sy2.view, '남은 사람은 그대로');
  // 남은 판: q1 의 차례는 기다리지 않고 지나간다. q2 만 두면 판이 끝나고 q1 의 자리가 빈다
  for (let i = 0; i < 400 && db.room_members.some((x) => x.user_id === q1.id); i++) {
    const s = st(), h = s.hand && !s.hand.done ? s.hand : null;
    assert.ok(!(h && h.toAct >= 0 && s.seats[h.toAct] && s.seats[h.toAct].uid === q1.id), '일어난 사람의 차례에서 멈춰 기다리지 않는다');
    if (h && h.toAct >= 0 && s.seats[h.toAct] && s.seats[h.toAct].uid === q2.id) await call(q2.tok, 'act', { roomId: rid, action: { type: 'call' } });
    else { s.deadline = 0; if (s.driver) s.driver.at = 0; await call(q2.tok, 'tick', { roomId: rid }); }
  }
  assert.ok(!db.room_members.some((x) => x.user_id === q1.id) && seat1() < 0, '판이 끝나면 자리가 빈다');
  const me1 = await call(q1.tok, 'me', {});
  assert.ok(!me1.room && me1.pending === 0 && me1.profile.gold > gold0, '남은 칩이 골드로 돌아왔다: ' + gold0 + ' → ' + me1.profile.gold);
  assert.equal((await call(q1.tok, 'sync', { roomId: rid })).gone, true, '자리가 빈 뒤에도 같다');
  assert.equal((await call(q1.tok, 'act', { roomId: rid, action: { type: 'call' } })).error, 'not_seated');
  await call(q2.tok, 'leave', { roomId: rid });
  for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) { rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(q2.tok, 'tick', { roomId: rm.id }); }
  assert.equal((await call(q1.tok, 'sync', { roomId: rid })).error, 'no_room', '방이 닫혔으면 그렇게 알려 준다 (화면은 이것도 홈으로 돌아가는 신호로 본다)');
  console.log('  ok 한 턴을 흘려보내면 일어난다: 제한 시간 뒤 서버가 넘김 · 그 사람에게만 알림 · 다시 맞추면 자리 없음 · 판이 끝나면 칩이 골드로');
}

// ───── 친구 · 선물 ─────
const [ann, ben, cho, dan] = [await mk('ann'), await mk('ben'), await mk('cho'), await mk('dan')];
assert.equal((await call(ann.tok, 'friend_add', { username: 'nobody' })).error, 'no_user');
assert.equal((await call(ann.tok, 'friend_add', { username: 'ann' })).error, 'self');
assert.equal((await call(ann.tok, 'friend_add', { username: 'ben' })).state, 'out');
assert.equal((await call(ann.tok, 'friend_add', { username: 'ben' })).error, 'already');
assert.equal((await call(ann.tok, 'gift', { username: 'ben', amount: 100 })).error, 'not_friend');
assert.equal((await call(ann.tok, 'friend_accept', { username: 'ben' })).error, 'no_request', '보낸 사람이 스스로 수락할 수 없다');
let fl = await call(ben.tok, 'friends', {});
assert.deepEqual(fl.list, [{ id: 'ann', name: 'ann', skin: 'potato', state: 'in', room: false }], '아이디(id)와 닉네임(name)이 함께 온다');
assert.deepEqual((await call(ann.tok, 'friends', {})).list.map((f) => f.state), ['out']);
assert.equal((await call(ben.tok, 'friend_accept', { username: 'ann' })).ok, true);
assert.equal((await call(cho.tok, 'friend_add', { username: 'ben' })).state, 'out');
assert.equal((await call(ben.tok, 'friend_add', { username: 'cho' })).state, 'friend', '서로 요청하면 바로 친구가 된다');
assert.equal((await call(dan.tok, 'friend_add', { username: 'ben' })).state, 'out');
assert.equal((await call(ben.tok, 'friend_remove', { username: 'dan' })).ok, true);
assert.equal((await call(dan.tok, 'friends', {})).list.length, 0, '거절하면 요청이 사라진다');
assert.equal((await call(ann.tok, 'gift', { username: 'ben', amount: 105 })).error, 'bad_amount');
assert.equal((await call(ann.tok, 'gift', { username: 'ben', amount: 2100 })).error, 'bad_amount');
assert.deepEqual(await call(ann.tok, 'gift', { username: 'ben', amount: 300 }), { gold: 9700, left: 1700 });
assert.deepEqual([prof(ann).gold, prof(ben).gold], [9700, 10300]);
assert.equal((await call(ann.tok, 'gift', { username: 'ben', amount: 1800 })).error, 'cap_send');
assert.equal((await call(ann.tok, 'friends', {})).gift.left, 1700);
const fb = (await call(ann.tok, 'friends', {})).list.find((f) => f.name === 'ben');
assert.deepEqual([fb.league, fb.stats.hands], [0, 0], '친구 목록에 최고 리그와 전적이 온다');
assert.deepEqual(await call(cho.tok, 'gift', { username: 'ben', amount: 2000 }), { gold: 8000, left: 0 });
assert.deepEqual(await call(ann.tok, 'gift', { username: 'ben', amount: 1700 }), { gold: 8000, left: 0 });
assert.equal(prof(ben).gold, 14000);
assert.equal((await call(dan.tok, 'friend_add', { username: 'ben' })).state, 'out'); await call(ben.tok, 'friend_accept', { username: 'dan' });
assert.equal((await call(dan.tok, 'gift', { username: 'ben', amount: 100 })).error, 'cap_recv', '받는 사람의 하루 한도');
prof(dan).gold = 540;
assert.equal((await call(dan.tok, 'gift', { username: 'ann', amount: 100 })).error, 'not_friend');
await call(dan.tok, 'friend_add', { username: 'ann' }); await call(ann.tok, 'friend_accept', { username: 'dan' });
assert.equal((await call(dan.tok, 'gift', { username: 'ann', amount: 100 })).error, 'keep', '보낸 뒤에도 500 은 남아야 한다');
prof(dan).gold = 10000;
assert.equal((await call(ann.tok, 'friend_remove', { username: 'dan' })).ok, true);
assert.equal((await call(dan.tok, 'gift', { username: 'ann', amount: 100 })).error, 'not_friend', '친구를 끊으면 선물할 수 없다');
console.log('  ok 친구: 요청·수락·거절·서로 요청·끊기 / 선물: 친구만·단위·보내는 한도·받는 한도·남길 골드');

// ───── 방 만들기: 비공개 방(코드를 아는 사람만 · AI 없음) · 공개 방(처음엔 혼자 · AI 가 사람이 오는 빈도로 · 게임 시작으로도 온다) ─────
const roomOf = (id) => db.rooms.find((x) => x.id === id);
const bots = (id) => roomOf(id).state.seats.filter((x) => x && x.bot).length;
// 판을 굴린다: 사람 차례면 접고(공짜면 체크), 아니면 서버를 깨운다
const spin = async (id, users, n) => {
  for (let i = 0; i < n && roomOf(id); i++) {
    const st = roomOf(id).state, h = st.hand && !st.hand.done ? st.hand : null;
    const u = h && h.toAct >= 0 && st.seats[h.toAct] && users.find((x) => x.id === st.seats[h.toAct].uid);
    if (u) await call(u.tok, 'act', { roomId: id, action: { type: 'fold' } });
    else { st.deadline = 0; if (st.driver) st.driver.at = 0; await call(users[0].tok, 'tick', { roomId: id }); }
  }
};
assert.equal((await call(ann.tok, 'peek', { code: 'ZZZZZZ' })).error, 'no_room');
r = await call(ann.tok, 'match', { buyIn: 1000, mode: 'create' }); // open 을 주지 않으면 비공개 방
assert.match(r.code, /^[A-Z2-9]{6}$/); assert.equal(r.view.code, r.code); assert.equal(r.view.kind, 'private');
const priv = r.roomId, code = r.code;
assert.equal(roomOf(priv).code, code); assert.equal(roomOf(priv).open, false);
assert.equal(r.view.seats.filter(Boolean).length, 1, '비공개 방은 처음에 만든 사람 혼자');
assert.ok(!JSON.stringify(db.room_events.filter((e) => e.room_id === priv)).includes(code), '방 코드는 이벤트로 흘리지 않는다');
fl = await call(ben.tok, 'friends', {});
assert.equal(fl.list.find((f) => f.name === 'ann').room, false, '비공개 방은 친구 목록에 안 보인다');
{ const g0 = prof(ben).gold;
  assert.equal((await call(ben.tok, 'match', { buyIn: 900, mode: 'friend', username: 'ann' })).error, 'no_room', '친구여도 방 코드 없이는 비공개 방에 못 들어온다');
  assert.equal(prof(ben).gold, g0, '못 들어가면 골드가 빠지지 않는다'); }
skew += 90_000; await spin(priv, [ann], 6);
assert.equal(bots(priv), 0, '비공개 방에는 시간이 지나도 AI 가 오지 않는다');
assert.ok(!(roomOf(priv).state.hand && !roomOf(priv).state.hand.done), '혼자서는 판이 시작되지 않는다');
r = await call(dan.tok, 'match', { buyIn: 800, mode: 'code', code: code.toLowerCase() });
assert.equal(r.roomId, priv, '방 코드를 알면 친구가 아니어도 들어온다');
r = await call(shopper.tok, 'match', { buyIn: 800 });
assert.notEqual(r.roomId, priv, '게임 시작은 비공개 방에 들어가지 않는다');
await call(shopper.tok, 'leave', { roomId: r.roomId });
skew += 60_000; await spin(priv, [ann, dan], 60);
assert.equal(bots(priv), 0, '둘이서 쳐도 AI 는 오지 않는다');
assert.ok(roomOf(priv).state.handNo >= 1, '사람이 둘이면 판이 돈다');
for (const u of [ann, dan]) await call(u.tok, 'leave', { roomId: priv });
await spin(priv, [ann], 20);
assert.ok(!roomOf(priv), '비공개 방도 사람이 다 나가면 닫힌다');
// 게임 시작: 들어갈 방이 없으면 방 만들기의 공개 방처럼 열리고(처음엔 혼자), 방이 있으면 그 방으로 간다
const [gs1, gs2, gs3, gs4] = [await mk('gs1'), await mk('gs2'), await mk('gs3'), await mk('gs4')];
const g1 = await call(gs1.tok, 'match', { buyIn: 800 }), gsRoom = g1.roomId;
assert.equal(roomOf(gsRoom).state.kind, 'open'); assert.equal(roomOf(gsRoom).open, true);
{ const n = g1.view.seats.filter(Boolean).length - 1; assert.ok((n === 4 || n === 5) && g1.view.hand, '사람이 없는 리그의 게임 시작: AI 넷이나 다섯이 치고 있는 방 ' + n); } // (그 뒤로는 AI 도 사람처럼 오간다)
assert.equal((await call(gs2.tok, 'match', { buyIn: 800 })).roomId, gsRoom, '방이 있으면 그 방으로 간다');
// 공개 방(방 만들기): 처음엔 혼자, 5~15초 뒤에 첫 사람(AI)
r = await call(ann.tok, 'match', { buyIn: 1000, mode: 'create', open: true });
const pub = r.roomId;
assert.equal(r.view.kind, 'open'); assert.match(r.code, /^[A-Z2-9]{6}$/); assert.equal(roomOf(pub).open, true);
assert.equal(r.view.seats.filter(Boolean).length, 1, '공개 방도 처음엔 혼자');
{ const a0 = roomOf(pub).state.arrive - Date.now(); assert.ok(a0 >= 4000 && a0 <= 15000, '첫 사람은 5~15초 뒤: ' + a0); }
await spin(pub, [ann], 3);
assert.equal(bots(pub), 0, '아직은 아무도 안 온다');
fl = await call(ben.tok, 'friends', {});
assert.equal(fl.list.find((f) => f.name === 'ann').room, true, '공개 방은 친구 목록에서 같이 할 수 있다');
skew += 16_000; await spin(pub, [ann], 4);
assert.equal(bots(pub), 1, '시간이 되면 한 명이 온다');
{ const gap = roomOf(pub).state.arrive - Date.now(); assert.ok(gap >= 6000 && gap <= 50000, '다음 사람은 한 간격 뒤: ' + gap); }
// 게임 시작은 사람이 많은 공개 방부터 (게임 시작으로 열린 방 2명 > 방 만들기로 연 방 1명)
r = await call(gs3.tok, 'match', { buyIn: 800 });
assert.equal(r.roomId, gsRoom, '게임 시작은 사람이 많은 방부터: ' + r.roomId);
r = await call(ben.tok, 'match', { buyIn: 900, mode: 'friend', username: 'ann' });
assert.equal(r.roomId, pub, '친구가 있는 공개 방으로 들어간다');
// 시간이 지나면 사람(AI)이 하나둘 더 와서, 정한 인원(4~6명)까지만 찬다
let mostBots = 0;
for (let k = 0; k < 12; k++) {
  skew += 12_000; await spin(pub, [ann, ben], 25); await spin(gsRoom, [gs1, gs2, gs3], 25);
  const st = roomOf(pub).state; mostBots = Math.max(mostBots, bots(pub));
  assert.ok(st.seats.filter(Boolean).length <= st.cap, '정한 인원까지만: ' + st.seats.filter(Boolean).length + ' / ' + st.cap);
}
assert.ok(mostBots >= 1, '사람(AI)이 하나둘 온다: ' + mostBots);
// 사람이 들어와 정한 인원을 넘으면 판 사이에 AI 가 자리를 내준다
{
  // AI 도 사람처럼 오가니, 마침 다 나간 때면 다음 AI 가 올 때까지 시간을 앞당긴다
  for (let i = 0; i < 40 && bots(gsRoom) < 1; i++) { skew += 5000; await spin(gsRoom, [gs1, gs2, gs3], 3); }
  const st = roomOf(gsRoom).state, b0 = bots(gsRoom), n0 = st.seats.filter(Boolean).length;
  assert.ok(b0 >= 1, '게임 시작 방에도 AI 가 와 있다: ' + b0);
  st.cap = n0; // 지금 인원이 이 방의 정한 인원이라고 치고
  st.seats.forEach((x) => { if (x && x.bot) { x.plan = 1000; x.sat = st.handNo; x.stack = st.botBuy; } }); // 이 시험 동안에는 AI 가 스스로 일어나지 않게
  assert.equal((await call(gs4.tok, 'match', { buyIn: 800 })).roomId, gsRoom, '사람이 가장 많은 방으로 간다');
  for (let i = 0; i < 60 && (roomOf(gsRoom).state.queue.length || roomOf(gsRoom).state.seats.filter(Boolean).length > n0); i++) await spin(gsRoom, [gs1, gs2, gs3, gs4], 1);
  const st2 = roomOf(gsRoom).state;
  assert.ok(st2.seats.some((x) => x && x.uid === gs4.id), '들어온 사람이 앉았다');
  assert.ok(st2.seats.filter(Boolean).length <= n0, '정한 인원을 넘지 않는다'); // (그사이 칩을 다 잃은 AI 가 일어날 수도 있다 — 정확한 셈은 core 시험 22)
  assert.ok(bots(gsRoom) <= b0 - 1, 'AI 가 자리를 내줬다');
}
for (const u of [ann, ben]) await call(u.tok, 'leave', { roomId: pub });
for (const u of [gs1, gs2, gs3, gs4]) await call(u.tok, 'leave', { roomId: gsRoom });
for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) { rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(ann.tok, 'tick', { roomId: rm.id }); }
assert.equal(db.rooms.length, 0, '사람이 없는 방은 모두 닫힌다');
console.log('  ok 방 만들기 · 게임 시작: 비공개 방(코드만 · AI 없음 · 둘부터 판) · 공개 방(혼자 시작 · AI 가 사람 빈도로 · 친구 목록) · 게임 시작은 있는 방으로, 없으면 공개 방을 연다 · 정한 인원을 넘으면 AI 가 비킨다 · 다 나가면 닫힘');

// ───── 골드 보존: 사람 여섯이 친구 방에서 무작위로 친다. AI 가 없는 동안에는 골드 + 칩의 합이 한 푼도 달라지면 안 된다 ─────
const six = [];
for (let i = 1; i <= 6; i++) six.push(await mk('six' + i));
const poke = async (id) => { const rm = db.rooms.find((x) => x.id === id); if (!rm) return; rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(six[0].tok, 'tick', { roomId: id }); };
// 여섯이 한 방에 모여, 처음에 섞여 있던 AI 가 다 빠질 때까지 접는다
async function gather() {
  const made = await call(six[0].tok, 'match', { buyIn: 1000, mode: 'create' });
  const id = made.roomId, state = () => db.rooms.find((x) => x.id === id).state;
  for (const u of six.slice(1)) assert.equal((await call(u.tok, 'match', { buyIn: 800 + 100 * six.indexOf(u), mode: 'code', code: made.code })).roomId, id);
  assert.equal((await call(ann.tok, 'peek', { code: made.code })).error, 'room_full');
  for (let i = 0; i < 80 && state().seats.some((x) => !x || x.bot); i++) {
    const st = state(), t = st.hand && !st.hand.done ? st.hand.toAct : -1;
    const u = t >= 0 && st.seats[t] && six.find((x) => x.id === st.seats[t].uid);
    if (u) await call(u.tok, 'act', { roomId: id, action: { type: 'fold' } }); else await poke(id);
  }
  assert.ok(state().seats.every((x) => x && !x.bot), '사람이 다 오면 AI 는 자리를 비켜 준다');
  return { id, state };
}
// 사람들의 골드 + 테이블에 있는 사람 칩. 판 중에는 그 판을 시작할 때의 칩으로 센다(먼저 일어난 사람이 팟에 두고 간 칩 포함).
const worthOf = (state) => {
  const st = state(), h = st.hand && !st.hand.done ? st.hand : null;
  let s = six.reduce((a, u) => a + prof(u).gold, 0);
  st.seats.forEach((x, i) => {
    const p = h && h.players[i].inHand ? h.players[i] : null;
    if (x && x.bot) return;
    if (x) s += p ? p.start : x.stack; else if (p && p.gone) s += p.start - p.stack;
  });
  for (const w of st.queue) s += w.stack;
  return s;
};
const ALL = 60000;
assert.equal(six.reduce((a, u) => a + prof(u).gold, 0), ALL);

let g6 = await gather();
assert.equal(worthOf(g6.state), ALL);
let sacts = 0, sx = 0, broke = false, last = null;
for (let step = 0; step < 2500 && !broke; step++) {
  const st = g6.state(), h = st.hand && !st.hand.done ? st.hand : null;
  assert.ok(st.seats.every((x) => x && !x.bot), 'step ' + step + ': 자리가 비었다 ' + JSON.stringify({ handNo: st.handNo, last, seats: st.seats.map((x) => x && { bot: x.bot, stack: x.stack, idle: x.idle, away: x.away, leaving: x.leaving, out: x.out }), queue: st.queue.length }));
  for (const [i, x] of st.seats.entries()) {
    if (x.stack >= 10 || (h && h.players[i].inHand)) continue;
    const u = six.find((y) => y.id === x.uid);
    if (prof(u).gold < 800) { broke = true; break; } // 골드까지 다 잃은 사람이 나오면 멈춘다 (빈자리에 AI 가 오면 합이 달라지니까)
    const e = await call(u.tok, 'exchange', { roomId: g6.id, target: Math.min(800 + 100 * Math.floor(rng() * 5), Math.floor(prof(u).gold / 10) * 10) });
    assert.ok(!e.error, JSON.stringify(e)); sx++;
  }
  if (broke) break;
  assert.equal(worthOf(g6.state), ALL, 'step ' + step + ': 골드와 칩의 합이 달라졌다');
  // 칩을 바꾸는 사이에 새 판이 시작됐을 수 있으니 판을 다시 읽는다. 예전 값(h)으로 poke 하면, 막 차례가 된 사람이 시간 초과로 처리돼
  // (한 턴을 흘려보내면 일어난 것으로 친다) 판이 끝난 뒤 자리가 비고, 아래의 '모두 사람' 확인이 가끔 깨졌다.
  const now = g6.state(), hn = now.hand && !now.hand.done ? now.hand : null;
  if (!hn) { await poke(g6.id); continue; }
  const u = six.find((y) => y.id === now.seats[hn.toAct].uid), x = rng();
  const a = x < 0.22 ? { type: 'fold' } : x < 0.7 ? { type: 'call' } : x < 0.96 ? { type: 'raise', to: 20 + Math.floor(rng() * 30) * 10 } : { type: 'raise', to: 999999 };
  last = { seat: hn.toAct, a, street: hn.street };
  assert.ok((await call(u.tok, 'act', { roomId: g6.id, action: a })).ok); sacts++;
}
assert.equal(worthOf(g6.state), ALL);
const hands6 = g6.state().handNo;
// 모두 쉬겠다고 한 뒤(새 판이 안 시작된다) 판이 끝나면 일어난다: 처음 골드 합이 그대로 돌아와야 한다
for (const u of six) await call(u.tok, 'sitout', { roomId: g6.id, on: true });
for (let i = 0; i < 200 && g6.state().hand && !g6.state().hand.done; i++) {
  const st = g6.state(), u = six.find((y) => y.id === st.seats[st.hand.toAct].uid);
  await call(u.tok, 'act', { roomId: g6.id, action: { type: 'fold' } });
}
assert.ok(!(g6.state().hand && !g6.state().hand.done), '모두 쉬면 새 판이 시작되지 않는다');
for (const u of six) await call(u.tok, 'leave', { roomId: g6.id });
for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) await poke(rm.id);
assert.equal(db.rooms.length, 0);
assert.equal(six.reduce((a, u) => a + prof(u).gold, 0), ALL, '모두 일어나면 처음 골드 합 그대로여야 한다');
console.log('   ', sacts, 'actions,', hands6, '판,', sx, '번 칩 교환 · 골드 합 60,000 유지');

// 판 도중에 일어나기: 접은 사람은 바로, 아직 안 접은 사람은 판이 끝난 뒤 칩을 돌려받는다. AI 가 빈자리에 오기 전까지 합이 그대로여야 한다.
let midLeaves = 0;
for (let round = 0; round < 8; round++) {
  for (const u of six) prof(u).gold = 4000; // 시험용: 골드를 고르게 다시 맞춘다
  const base = six.reduce((a, u) => a + prof(u).gold, 0);
  g6 = await gather();
  assert.equal(worthOf(g6.state), base);
  // 몇 수 진행한 뒤 아무나 일어난다
  for (let k = 0; k < 3 + Math.floor(rng() * 8); k++) {
    const st = g6.state(), h = st.hand && !st.hand.done ? st.hand : null;
    if (!h) { await poke(g6.id); continue; }
    const u = six.find((y) => y.id === st.seats[h.toAct].uid), x = rng();
    await call(u.tok, 'act', { roomId: g6.id, action: x < 0.3 ? { type: 'fold' } : x < 0.8 ? { type: 'call' } : { type: 'raise', to: 20 + Math.floor(rng() * 20) * 10 } });
  }
  const order = six.slice().sort(() => rng() - 0.5);
  let pure = true;
  for (const u of order) {
    await call(u.tok, 'leave', { roomId: g6.id });
    const rm = db.rooms.find((x) => x.id === g6.id);
    if (!rm) break;
    if (rm.state.seats.some((x) => x && x.bot)) pure = false; // AI 가 앉았다: 이제부터는 AI 와 칩이 오가니 합을 비교할 수 없다
    if (pure) { assert.equal(worthOf(g6.state), base, 'round ' + round + ': 일어나는 중에 합이 달라졌다'); midLeaves++; }
  }
  for (let i = 0; i < 40 && db.rooms.length; i++) for (const rm of [...db.rooms]) await poke(rm.id);
  assert.equal(db.rooms.length, 0);
  assert.equal(db.room_members.length, 0, '자리 기록이 남으면 안 된다');
}
assert.ok(midLeaves >= 8, '판 도중 일어나기를 충분히 확인하지 못했다: ' + midLeaves);
// 비공개 방에서는 자수정을 주지 않는다 (2026-12-17): 여섯이 수십 판을 쳐 이긴 사람이 있어도 판에서 딴 자수정 · 하루 첫 승리 자수정 모두 없다
{
  const mine = (u) => db.evlog.filter((e) => e.user_id === u.id).flatMap((e) => e.events);
  const { gemsFor: gemsFor6 } = await import(root + 'src/core/leagues.js');
  assert.ok(six.some((u) => prof(u).stats.wins > 0), '이긴 사람은 있다');
  for (const u of six) {
    assert.equal(prof(u).gems, gemsFor6(0, prof(u).gem_league), '비공개 방에서 자수정을 받으면 안 된다 (골드가 모여 리그에 처음 오를 때 받는 몫만 있다)');
    assert.equal(prof(u).win_day, null, '하루 첫 승리도 비공개 방에서는 세지 않는다 (공개 테이블에서 이길 때 받는다)');
    assert.ok(!mine(u).some((e) => e.t === 'gem' || e.t === 'bonus'), '자수정 알림도 가지 않는다');
  }
}
console.log('   ', '판 도중 일어나기', midLeaves, '번 확인');
console.log('  ok 골드 보존: 사람 여섯의 친구 방에서 한 푼도 새지 않음 · 비공개 방은 자수정 없음');

// ───── 리그 · 경기 기록 · 아이디 바꾸기 · 처음부터 다시 · 개발자 도구 ─────
const lea = await mk('lea'), kim = await mk('kim');
const poke2 = async (id) => { const rm = db.rooms.find((x) => x.id === id); if (!rm) return; skew += 3000; rm.state.deadline = 0; if (rm.state.driver) rm.state.driver.at = 0; await call(lea.tok, 'tick', { roomId: id }); };
assert.equal((await call(lea.tok, 'match', { buyIn: 4000, league: 1 })).error, 'league_locked', '실버는 골드 3만부터');
assert.equal((await call(lea.tok, 'match', { buyIn: 400, league: 0 })).error, 'bad_buyin', '브론즈는 500 칩부터');
assert.equal((await call(lea.tok, 'match', { buyIn: 3000, league: 0 })).error, 'bad_buyin', '브론즈는 2,000 칩까지');
prof(lea).gold = 40000;
let me2 = (await call(lea.tok, 'me', {})).profile;
assert.equal(me2.league, 1, '골드가 모이면 실버가 열린다');
assert.equal(prof(lea).league, 1, '열린 리그를 적어 둔다');
r = await call(lea.tok, 'match', { buyIn: 4000, league: 1 });
assert.ok(r.roomId, JSON.stringify(r));
assert.deepEqual([r.view.league, r.view.unit, r.view.sb, r.view.bb, r.view.minBuy, r.view.maxBuy], [1, 50, 50, 100, 4000, 15000]);
assert.equal(db.rooms.find((x) => x.id === r.roomId).league, 1);
const silver = r.roomId;
// 몇 판 치고 일어난다 (내 차례면 콜)
const hn0 = db.rooms.find((x) => x.id === silver).state.handNo; // 판 번호는 한동안 친 테이블처럼 이어진다: 앉은 뒤로 네 판
for (let i = 0; i < 300 && db.rooms.find((x) => x.id === silver).state.handNo < hn0 + 4; i++) {
  const st = db.rooms.find((x) => x.id === silver).state, h = st.hand && !st.hand.done ? st.hand : null;
  if (h && st.seats[h.toAct] && st.seats[h.toAct].uid === lea.id) await call(lea.tok, 'act', { roomId: silver, action: { type: 'call' } }); else await poke2(silver);
}
// 브론즈의 kim 은 실버 방에 코드로도 못 들어간다
const sv = db.rooms.find((x) => x.id === silver);
assert.equal((await call(kim.tok, 'peek', { code: sv.code })).error, 'league_locked');
assert.equal((await call(kim.tok, 'match', { buyIn: 800, mode: 'code', code: sv.code })).error, 'league_locked');
assert.equal(prof(kim).gold, 10000);
assert.equal((await call(lea.tok, 'rename', { username: 'lea2' })).error, 'in_room', '앉아 있는 동안에는 아이디를 못 바꾼다');
assert.equal((await call(lea.tok, 'nickname', { nickname: '레아' })).error, 'in_room', '앉아 있는 동안에는 닉네임도 못 바꾼다');
const left = await call(lea.tok, 'leave', { roomId: silver });
assert.equal(left.profile.league, 1, '골드가 줄어도 열린 리그는 그대로');
const hist = await call(lea.tok, 'history', {});
assert.ok(hist.list.length >= 1, JSON.stringify(hist));
assert.equal(hist.list[0].league, 1); assert.ok(hist.list[0].hands >= 1);
assert.equal(hist.list[0].net, prof(lea).gold - 40000, '기록의 결과 = 골드 변화');
assert.equal((await call(kim.tok, 'history', {})).list.length, 0, '남의 기록은 안 보인다');
console.log('  ok 리그: 열리는 조건·바이인·같은 리그끼리·친구 방도 리그 제한 / 경기 기록');

// 아이디 바꾸기: 로그인 주소는 그대로라 새 아이디로 들어갈 수 있다
const mail0 = (await call('anon', 'check', { username: 'lea' })).email;
assert.equal((await call(lea.tok, 'rename', { username: 'kim' })).error, 'taken');
assert.equal((await call(lea.tok, 'rename', { username: 'Lea!' })).error, 'bad_username');
assert.equal((await call(lea.tok, 'rename', { username: 'lea' })).error, 'same');
assert.equal((await call(lea.tok, 'rename', { username: 'sunny' })).profile.name, 'sunny');
assert.deepEqual(await call('anon', 'check', { username: 'sunny' }), { exists: true, email: mail0 }, '새 아이디로 같은 계정에 들어간다');
assert.equal((await call('anon', 'check', { username: 'lea' })).exists, false, '예전 아이디는 비워진다');
assert.equal((await call(lea.tok, 'rename', { username: 'sunny2' })).error, 'rename_wait', '7일에 한 번');
assert.ok(!mail0.includes('lea'), '로그인 주소에 아이디가 드러나지 않는다');
console.log('  ok 아이디 바꾸기: 이미 있는 아이디·형식·7일 제한 / 로그인은 그대로');

// 닉네임: 아이디와 따로 정한다. 테이블·랭킹·친구 목록에는 닉네임이 보이고, 친구는 아이디로 찾는다.
{
  assert.equal((await call(lea.tok, 'me', {})).profile.name, 'sunny', '닉네임을 정한 적 없으면 아이디가 곧 닉네임 (아이디를 바꾸면 같이 바뀐다)');
  assert.equal((await call(lea.tok, 'nickname', { nickname: 'a' })).error, 'bad_nick');
  assert.equal((await call(lea.tok, 'nickname', { nickname: '띄어 쓰기' })).error, 'bad_nick');
  assert.equal((await call(lea.tok, 'nickname', { nickname: 'sunny' })).error, 'same_nick');
  assert.equal((await call(lea.tok, 'nickname', { nickname: 'KIM' })).error, 'nick_taken', '남의 아이디와 같으면 안 된다 (대소문자 상관없이)');
  let pr = (await call(lea.tok, 'nickname', { nickname: '햇살' })).profile;
  assert.deepEqual([pr.name, pr.id], ['햇살', 'sunny']);
  assert.equal((await call(lea.tok, 'nickname', { nickname: '햇살2' })).error, 'nick_wait', '7일에 한 번');
  assert.equal((await call(kim.tok, 'nickname', { nickname: '햇살' })).error, 'nick_taken', '남의 닉네임과 같으면 안 된다');
  // 가입할 때 닉네임: 정해서 가입하고, 남의 닉네임·아이디와 겹치면 안 된다. 남의 닉네임과 같은 아이디도 안 된다.
  assert.equal((await call('anon', 'signup', { username: 'nara', nickname: '햇살', password: 'secret1' })).error, 'nick_taken');
  assert.equal((await call('anon', 'signup', { username: 'nara', nickname: 'kim', password: 'secret1' })).error, 'nick_taken');
  assert.equal((await call('anon', 'signup', { username: 'nara', nickname: 'x', password: 'secret1' })).error, 'bad_nick');
  const sg = await call('anon', 'signup', { username: 'nara', nickname: '졸린판다', password: 'secret1' });
  assert.ok(sg.ok && /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(sg.recovery), '가입하면 복구 코드를 하나 준다: ' + sg.recovery);
  const nara = { id: db.profiles.find((x) => x.username === 'nara').id }; nara.tok = 'tok-' + nara.id;
  pr = (await call(nara.tok, 'me', {})).profile;
  assert.deepEqual([pr.name, pr.id, pr.recovery], ['졸린판다', 'nara', true]);
  assert.ok(!JSON.stringify(pr).includes('$'), '복구 코드(가린 값)는 화면에 보내지 않는다');
  assert.equal(db.profiles.find((x) => x.id === nara.id).recovery.includes(sg.recovery.replace(/-/g, '')), false, '복구 코드는 그대로 남기지 않는다');
  db.profiles.find((x) => x.username === 'sunny').nickname = 'Abc12';
  assert.equal((await call('anon', 'signup', { username: 'abc12', password: 'secret1' })).error, 'taken', '남의 닉네임과 같은 아이디는 안 된다');
  db.profiles.find((x) => x.username === 'sunny').nickname = '햇살';
  // 테이블에는 닉네임으로 앉는다
  const mt = await call(nara.tok, 'match', { buyIn: 1000 });
  assert.equal(mt.view.seats[mt.view.you].name, '졸린판다');
  assert.ok(mt.view.seats.filter((x, i) => x && i !== mt.view.you).every((x) => /^[가-힣a-zA-Z0-9]{2,8}$/.test(x.name)), 'AI 이름도 사람 닉네임 규칙대로');
  await call(nara.tok, 'leave', { roomId: mt.roomId });
  // 비밀번호 복구: 아이디와 복구 코드가 맞으면 새 비밀번호. 쓴 코드는 버리고 새 코드를 준다.
  const user = () => db.users.find((x) => x.id === nara.id);
  assert.equal((await call('anon', 'recover', { username: 'nara', code: 'AAAA-BBBB-CCCC', password: 'newpass1' })).error, 'bad_code');
  assert.equal((await call('anon', 'recover', { username: 'nara', code: sg.recovery, password: '123' })).error, 'bad_password');
  assert.equal((await call('anon', 'recover', { username: 'nobody', code: sg.recovery, password: 'newpass1' })).error, 'bad_code');
  assert.equal(user().password, 'secret1');
  const rc = await call('anon', 'recover', { username: 'nara', code: sg.recovery.toLowerCase(), password: 'newpass1' });
  assert.ok(rc.ok && rc.email === (await call('anon', 'check', { username: 'nara' })).email && rc.recovery && rc.recovery !== sg.recovery, JSON.stringify(rc));
  assert.equal(user().password, 'newpass1', '새 비밀번호로 바뀐다');
  assert.equal((await call('anon', 'recover', { username: 'nara', code: sg.recovery, password: 'newpass2' })).error, 'bad_code', '한 번 쓴 코드는 다시 못 쓴다');
  const nw = await call(nara.tok, 'recovery_new', {});
  assert.ok(nw.recovery && nw.recovery !== rc.recovery);
  assert.equal((await call('anon', 'recover', { username: 'nara', code: rc.recovery, password: 'newpass2' })).error, 'bad_code', '새로 만들면 전 코드는 못 쓴다');
  assert.ok((await call('anon', 'recover', { username: 'nara', code: nw.recovery, password: 'newpass2' })).ok);
  assert.equal((await call('anon', 'recovery_new', {})).error, 'auth', '로그인해야 새 코드를 만든다');
  // 친구 목록: 닉네임으로 보이고 아이디도 함께 온다
  await call(nara.tok, 'friend_add', { username: 'sunny' });
  const fl2 = (await call(nara.tok, 'friends', {})).list;
  assert.deepEqual(fl2.map((f) => [f.id, f.name]), [['sunny', '햇살']]);
  await call(nara.tok, 'friend_remove', { username: 'sunny' });
  console.log('  ok 닉네임: 가입·바꾸기·겹침·7일 · 테이블에 닉네임 / 복구 코드: 가입할 때·새로 만들기·한 번만');
}

// 개발자 도구
assert.equal((await call(kim.tok, 'admin_find', { username: 'sunny' })).error, 'not_admin');
assert.equal((await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'add', amount: 1000 })).error, 'not_admin');
prof(kim).role = 'admin'; // 운영자가 SQL 로 개발자 계정을 정한다
Object.assign(db.profiles.find((x) => x.username === 'sunny'), { gold: 10000, gems: 50, stats: { hands: 0, wins: 0, big: 0, best: 0, bestName: '' } }); // 아래 계산은 골드 10,000 · 자수정 50 에서 시작한다
assert.equal((await call(kim.tok, 'me', {})).profile.role, 'admin');
assert.deepEqual(await call(kim.tok, 'admin_find', { username: 'sunny' }), { name: 'sunny', nick: '햇살', gold: 10000, gems: 50, league: 1, stats: { hands: 0, wins: 0, big: 0, bestName: '' } }, '열린 리그는 그대로 (실버)');
assert.deepEqual(await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'add', amount: 25000 }), { before: 10000, after: 35000 });
assert.equal((await call(lea.tok, 'me', {})).profile.league, 1, '골드를 받아 리그가 열린다');
assert.deepEqual(await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'sub', amount: 999999999 }), { before: 35000, after: 0 });
assert.deepEqual(await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'set', amount: 5000 }), { before: 0, after: 5000 });
assert.equal((await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'add', amount: 0 })).error, 'bad_amount');
assert.equal((await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'add', amount: 1.5 })).error, 'bad_amount');
assert.equal((await call(kim.tok, 'admin_gold', { username: 'nobody', mode: 'add', amount: 1 })).error, 'no_user');
assert.equal(db.admin_log.length, 3, '바꾼 내용은 모두 기록된다');
// 자수정도 조절한다 (cur: gem)
assert.deepEqual(await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'add', amount: 450, cur: 'gem' }), { before: 50, after: 500 });
assert.deepEqual(await call(kim.tok, 'admin_gold', { username: 'sunny', mode: 'set', amount: 2e9, cur: 'gem' }).then((x) => x.error), 'bad_amount');
assert.equal(prof({ id: db.profiles.find((x) => x.username === 'sunny').id }).gold, 5000, '자수정만 바뀌고 골드는 그대로');
assert.equal(db.admin_log.at(-1).action, 'gems_add');
console.log('  ok 개발자 도구: 개발자만 · 찾기 · 더하기·빼기·정하기 · 기록 · 자수정');

// 관리자는 캐릭터와 세트(왕관 포함)를 모두 늘 쓸 수 있다
{
  const kp = (await call(kim.tok, 'me', {})).profile;
  assert.equal(kp.skins.length, SKINS.length, '관리자는 캐릭터를 모두 가졌다');
  assert.deepEqual(kp.decks, DECKS.map((d) => d.id), '관리자는 세트를 모두 가졌다 (왕관 포함)');
  assert.equal((await call(kim.tok, 'wear', { kind: 'skin', id: 'robot' })).profile.skin, 'robot');
  assert.equal((await call(kim.tok, 'wear', { kind: 'deck', id: 'crown' })).profile.deck, 'crown');
  const g0 = prof(kim).gold;
  assert.equal((await call(kim.tok, 'buy', { kind: 'deck', id: 'hole' })).error, 'owned', '관리자는 살 필요가 없다');
  assert.equal(prof(kim).gold, g0, '골드는 그대로');
  console.log('  ok 관리자: 캐릭터·세트 모두 잠금 해제');
}

// 랭킹(관리자 제외, 테이블의 칩도 골드로) · 왕관(랭킹 1등 전용 세트)이 1등을 따라간다
{
  const king = await mk('king'), duke = await mk('duke');
  prof(king).gold = 90000000; prof(duke).gold = 80000000; prof(kim).gold = 500000000; // 관리자는 가장 많아도 랭킹에 없다
  const rk = await call(king.tok, 'ranking', {});
  assert.deepEqual(rk.top.slice(0, 2).map((x) => [x.rank, x.name, x.gold, x.me]), [[1, 'king', 90000000, true], [2, 'duke', 80000000, false]]);
  assert.ok(!rk.top.some((x) => x.name === 'kim'), '관리자는 랭킹에 없다');
  assert.deepEqual(rk.me, { rank: 1, gold: 90000000 });
  assert.equal((await call(kim.tok, 'ranking', {})).me, null, '관리자는 순위가 없다');
  const km = (await call(king.tok, 'me', {})).profile;
  assert.deepEqual([km.champ, km.deck, km.decks.includes('crown'), km.rank], [true, 'crown', true, 1], '1등은 왕관을 받아 바로 낀다');
  assert.deepEqual([(await call(duke.tok, 'me', {})).profile.rank, (await call(duke.tok, 'me', {})).profile.decks.includes('crown')], [2, false]);
  assert.equal((await call(duke.tok, 'buy', { kind: 'deck', id: 'crown' })).error, 'not_for_sale', '왕관은 팔지 않는다');
  assert.equal((await call(duke.tok, 'wear', { kind: 'deck', id: 'crown' })).error, 'not_owned', '1등이 아니면 못 낀다');
  assert.equal((await call(king.tok, 'wear', { kind: 'deck', id: 'classic' })).profile.deck, 'classic', '1등이 다른 세트를 고르면 왕관을 벗는다');
  assert.equal((await call(king.tok, 'me', {})).profile.deck, 'classic');
  assert.equal((await call(king.tok, 'wear', { kind: 'deck', id: 'crown' })).profile.deck, 'crown', '다시 고르면 낀다');
  // 왕관을 끼고 앉으면 모두에게 왕관으로 보인다. 1등이 바뀌면 판 사이에 벗겨진다 (set 이벤트).
  const rr = await call(king.tok, 'match', { buyIn: 1000 });
  const kroom = () => db.rooms.find((x) => x.id === rr.roomId), ks = kroom().state.seats.findIndex((x) => x && x.uid === king.id);
  assert.equal(rr.view.seats[ks].set, 'crown');
  prof(duke).gold = 200000000;
  await call(duke.tok, 'ranking', {}); // 1등이 바뀌었다
  let off = false;
  for (let i = 0; i < 80 && !off; i++) {
    const st = kroom().state, h = st.hand && !st.hand.done ? st.hand : null;
    if (h && h.toAct === ks) await call(king.tok, 'act', { roomId: rr.roomId, action: { type: 'fold' } });
    else { st.deadline = 0; if (st.driver) st.driver.at = 0; await call(king.tok, 'tick', { roomId: rr.roomId }); }
    off = db.room_events.some((e) => e.room_id === rr.roomId && !e.user_id && JSON.stringify(e.events).includes('"t":"set","seat":' + ks + ',"set":"classic"'));
  }
  assert.ok(off, '1등이 바뀌면 판 사이에 왕관이 벗겨진다');
  assert.equal(kroom().state.seats[ks].set, 'classic');
  assert.equal((await call(king.tok, 'me', {})).profile.decks.includes('crown'), false, '이제 왕관이 없다');
  await call(king.tok, 'leave', { roomId: rr.roomId });
  console.log('  ok 랭킹·왕관: 관리자 빼고 · 1등이 받고 · 1등이 바뀌면 넘어간다');
}

// 자리를 찾는 사람은 같은 리그의 사람이 있는 테이블 가운데, AI 가 일어나 빈자리가 있는 테이블에 먼저 앉는다 (AI 를 내보내지 않고)
{
  const mk = async (name) => {
    assert.equal((await call('anon', 'signup', { username: name, password: 'secret1' })).ok, true);
    const id = db.profiles.find((p) => p.username === name).id;
    return { id, tok: 'tok-' + id };
  };
  const R = await import(root + 'src/core/room.js');
  const host = await mk('seathost');
  const a = await call(host.tok, 'match', { buyIn: 1000 });
  assert.ok(a.roomId, JSON.stringify(a));
  const full = db.rooms.find((x) => x.id === a.roomId);
  full.state.cap = 6; // 게임 시작으로 열린 방에 AI 다섯이 와서 다 찼다고 친다
  for (let i = 0; i < 5; i++) R.addBot(full.state, 'bot' + i, 0, 1000, 'potato', 'classic', null, Math.random);
  // 같은 리그 · 같은 사람 수의 테이블을 하나 더 만든다: 하나는 꽉 찼고, 하나는 AI 가 일어나 한 자리가 비었다
  const copy = JSON.parse(JSON.stringify(full));
  copy.id = 'open-seat-room'; copy.state.id = copy.id; copy.code = copy.state.code = 'SEAT22';
  const bi = copy.state.seats.findIndex((x) => x && x.bot);
  copy.state.seats[bi] = null; copy.state.wait = { [bi]: 3 };
  copy.state.seats.forEach((x) => { if (x && !x.bot) x.uid = 'ghost-host'; });
  copy.state.driver = { id: 'other', at: Date.now() };
  db.rooms.push(copy);
  full.state.driver = { id: 'other', at: Date.now() }; // 이 시험 동안 판이 굴러가지 않게
  const guest = await mk('seatguest');
  const g = await call(guest.tok, 'match', { buyIn: 1000 });
  assert.equal(g.roomId, 'open-seat-room', '빈자리가 있는 테이블에 앉는다: ' + g.roomId);
  const st = db.rooms.find((x) => x.id === 'open-seat-room').state;
  const bots0 = copy.state.seats.filter((x) => x && x.bot).length;
  assert.equal(st.seats.filter((x) => x && x.bot).length, bots0, 'AI 를 내보내지 않는다');
  if (!(st.seats[bi] && st.seats[bi].uid === guest.id)) { // 판 도중이면 기다렸다가 판 사이에 그 자리에 앉는다
    assert.ok(st.queue.some((q) => q.uid === guest.id), '판이 끝나기를 기다린다');
    st.hand = null; R.maintain(st, { rng: Math.random, name: () => 'x', fill: false });
  }
  assert.equal(st.seats[bi] && st.seats[bi].uid, guest.id, 'AI 가 비운 그 자리에 앉는다');
  assert.ok(!st.wait || !st.wait[bi], '앉은 자리는 기다림이 풀린다');
  console.log('  ok 매칭: 사람 있는 테이블 중 AI 가 비운 자리부터');

// 홀덤 배우기: 가입하고 처음에는 묻고(tut = null), 끝까지 하면 자수정 20 을 한 번만 · 건너뛰면 보상 없음
{
  const mk2 = async (name) => {
    assert.equal((await call('anon', 'signup', { username: name, password: 'secret1' })).ok, true);
    const id = db.profiles.find((p) => p.username === name).id;
    return { id, tok: 'tok-' + id };
  };
  const tu = await mk2('tutor1'), sk = await mk2('tutor2');
  assert.equal((await call(tu.tok, 'me', {})).profile.tut, null, '가입하고 처음에는 아직 안 물었다');
  const g0 = (await call(tu.tok, 'me', {})).profile.gems;
  let t = await call(tu.tok, 'tutorial', { done: true });
  assert.deepEqual([t.tut, t.got, t.gems], ['done', 20, g0 + 20], '끝까지 하면 자수정 20');
  t = await call(tu.tok, 'tutorial', { done: true });
  assert.deepEqual([t.got, t.gems], [0, g0 + 20], '한 번만');
  assert.equal((await call(tu.tok, 'me', {})).profile.tut, 'done');
  t = await call(sk.tok, 'tutorial', { done: false });
  assert.deepEqual([t.tut, t.got], ['skip', 0], '건너뛰면 보상 없음');
  t = await call(sk.tok, 'tutorial', { done: true });
  assert.deepEqual([t.tut, t.got], ['skip', 0], '건너뛴 뒤에는 끝까지 해도 보상 없음');
  assert.equal((await call('anon', 'tutorial', { done: true })).error, 'auth', '로그인해야 한다');
  console.log('  ok 홀덤 배우기: 처음엔 묻고 · 끝까지 하면 자수정 20 한 번 · 건너뛰면 보상 없음');
}

// 출석 체크: 하루에 한 번 · 칸마다 다른 보상 · 빠져도 이어서 · 일곱 칸 뒤에는 처음 칸 / 친구 기록 보기: 친구 사이에서만
{
  const mk3 = async (name) => {
    assert.equal((await call('anon', 'signup', { username: name, password: 'secret1' })).ok, true);
    const id = db.profiles.find((p) => p.username === name).id;
    return { id, tok: 'tok-' + id, row: () => db.profiles.find((p) => p.id === id) };
  };
  const a = await mk3('attend1'), f = await mk3('attend2'), x = await mk3('attend3');
  let me = (await call(a.tok, 'me', {})).profile;
  assert.deepEqual(me.att, { n: 0, today: false }, '처음에는 받은 칸이 없다');
  const g0 = me.gold, m0 = me.gems;
  let r = await call(a.tok, 'attend', {});
  assert.deepEqual([r.got, r.gold, r.gems, r.att], [{ slot: 0, gold: 0, gems: 2 }, g0, m0 + 2, { n: 1, today: true }], '1일차: 자수정 2');
  assert.equal((await call(a.tok, 'attend', {})).error, 'attended', '하루에 한 번');
  assert.equal((await call(a.tok, 'me', {})).profile.att.today, true);
  // 날이 바뀌었다 (빠진 날이 있어도 다음 칸): 받은 날을 옛날로 돌려 놓고 다시
  const want = [[0, 3], [0, 5], [0, 7], [0, 10], [0, 15], [0, 30], [0, 2]]; // 2일차부터 7일차, 그리고 다시 1일차 (자수정만)
  let gold = g0, gems = m0 + 2;
  for (let i = 0; i < want.length; i++) {
    a.row().att_day = i % 2 ? '2020-01-0' + (i + 1) : '2019-12-1' + i; // 어제였든 한참 전이었든 이어서 받는다
    r = await call(a.tok, 'attend', {});
    gold += want[i][0]; gems += want[i][1];
    assert.deepEqual([r.got.slot, r.got.gold, r.got.gems, r.gold, r.gems], [(i + 1) % 7, want[i][0], want[i][1], gold, gems], (i + 2) + '번째 출석');
  }
  assert.equal(a.row().att_n, 8, '여덟 번 받았다 (일곱 칸을 채우고 다시 처음 칸)');
  assert.equal((await call('anon', 'attend', {})).error, 'auth', '로그인해야 한다');
  // 친구 기록: 친구가 아니면 못 본다 · 친구면 최근 경기 목록
  db.games.push({ user_id: f.id, league: 1, friends: false, ended_at: '2026-12-16T10:00:00.000Z', hands: 14, net: 320, best_name: '풀하우스' }, { user_id: f.id, league: 0, friends: true, ended_at: '2026-12-17T01:00:00.000Z', hands: 6, net: -90, best_name: '' });
  assert.equal((await call(a.tok, 'friend_history', { username: 'attend2' })).error, 'not_friend', '친구가 아니면 못 본다');
  assert.equal((await call(a.tok, 'friend_add', { username: 'attend2' })).ok, true);
  assert.equal((await call(a.tok, 'friend_history', { username: 'attend2' })).error, 'not_friend', '요청만 보낸 사이도 못 본다');
  assert.equal((await call(f.tok, 'friend_accept', { username: 'attend1' })).ok, true);
  const h = await call(a.tok, 'friend_history', { username: 'attend2' });
  assert.deepEqual(h.list.map((g) => [g.league, g.friends, g.hands, g.net, g.best]), [[0, true, 6, -90, ''], [1, false, 14, 320, '풀하우스']], '최근 것부터');
  assert.equal((await call(x.tok, 'friend_history', { username: 'attend2' })).error, 'not_friend', '남의 친구 기록은 못 본다');
  assert.equal((await call(a.tok, 'friend_history', { username: 'nobody99' })).error, 'no_user');
  console.log('  ok 출석 체크: 하루 한 번 · 칸마다 보상 · 빠져도 이어서 · 일곱 칸 뒤 처음 칸 / 친구 기록: 친구 사이에서만');
}
}

// 계정 삭제: 비밀번호가 맞아야 지운다 · 틀리면 15분에 5번까지 · 테이블에 앉아 있으면 못 지운다 · 지우면 친구 · 선물 · 기록도 함께
{
  const mk3 = async (name) => {
    assert.equal((await call('anon', 'signup', { username: name, password: 'secret1' })).ok, true);
    const id = db.profiles.find((p) => p.username === name).id;
    return { id, tok: 'tok-' + id };
  };
  const bye = await mk3('byebye'), pal = await mk3('palpal');
  const lo = bye.id < pal.id ? bye.id : pal.id, hi = bye.id < pal.id ? pal.id : bye.id;
  db.friends.push({ a: lo, b: hi, asker: bye.id, status: 'accepted' });
  db.gifts.push({ id: 9001, from_id: pal.id, to_id: bye.id, amount: 500 }, { id: 9002, from_id: bye.id, to_id: pal.id, amount: 300 });
  db.games.push({ id: 9101, user_id: bye.id, hands: 3 }, { id: 9102, user_id: pal.id, hands: 2 });
  assert.equal((await call('anon', 'delete_account', { password: 'secret1' })).error, 'auth', '로그인해야 한다');
  assert.equal((await call(bye.tok, 'delete_account', {})).error, 'bad_pw', '비밀번호 없이는 안 된다');
  for (let i = 0; i < 3; i++) assert.equal((await call(bye.tok, 'delete_account', { password: 'nope' + i })).error, 'bad_pw', '틀린 비밀번호');
  assert.equal((await call(bye.tok, 'delete_account', { password: 'nope9' })).error, 'too_many', '다섯 번째로 틀리면 막는다');
  assert.equal((await call(bye.tok, 'delete_account', { password: 'secret1' })).error, 'too_many', '막힌 동안은 맞는 비밀번호도 받지 않는다');
  assert.ok(db.profiles.some((p) => p.id === bye.id), '아직 지우지 않았다');
  skew += 16 * 60 * 1000; // 15분이 지나면 다시 받는다
  // 테이블에 앉아 있으면 지우지 않는다 (일어난 뒤에)
  const m = await call(bye.tok, 'match', { buyIn: 1000 });
  assert.ok(m.roomId, JSON.stringify(m));
  const sat = await call(bye.tok, 'delete_account', { password: 'secret1' });
  assert.ok(['in_room', 'pending'].includes(sat.error), '앉아 있으면 못 지운다: ' + sat.error);
  for (let i = 0; i < 40 && db.room_members.some((r) => r.user_id === bye.id); i++) { await call(bye.tok, 'leave', { roomId: m.roomId }); skew += 30_000; for (const r of db.rooms) { r.state.deadline = 0; if (r.state.driver) r.state.driver.at = 0; } await call(pal.tok, 'me', {}); }
  assert.ok(!db.room_members.some((r) => r.user_id === bye.id), '일어났다');
  const tries = pwTries.length;
  assert.deepEqual(await call(bye.tok, 'delete_account', { password: 'secret1' }), { ok: true }, '맞는 비밀번호면 지운다');
  assert.equal(pwTries.length, tries + 1, '비밀번호는 Supabase Auth 로 확인한다');
  assert.ok(!db.users.some((u) => u.id === bye.id) && !db.profiles.some((p) => p.id === bye.id), '계정과 프로필이 지워졌다');
  assert.ok(!db.friends.some((f) => f.a === bye.id || f.b === bye.id), '친구 관계도');
  assert.ok(!db.gifts.some((g) => g.from_id === bye.id || g.to_id === bye.id) && !db.games.some((g) => g.user_id === bye.id), '선물 · 경기 기록도');
  assert.ok(db.profiles.some((p) => p.id === pal.id) && db.games.some((g) => g.user_id === pal.id), '다른 사람의 것은 그대로');
  assert.equal((await call(bye.tok, 'me', {})).error, 'auth', '지운 계정으로는 더 못 들어온다');
  assert.equal((await call('anon', 'check', { username: 'byebye' })).exists, false, '아이디도 비었다');
  console.log('  ok 계정 삭제: 비밀번호를 확인해야 · 틀리면 15분에 5번 · 앉아 있으면 못 지움 · 친구 · 선물 · 기록도 함께');
}
