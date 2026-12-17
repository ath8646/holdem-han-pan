// DB 마이그레이션(supabase/migrations)을 이 컴퓨터 안의 Postgres(PGlite)에 그대로 적용하고,
// 함수와 권한(RLS)이 뜻대로 움직이는지 확인한다. Supabase 가 미리 만들어 두는 것(auth 스키마·역할)만 흉내 낸다.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const root = new URL('..', import.meta.url).pathname;
const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  grant usage on schema auth to anon, authenticated, service_role;
  create publication supabase_realtime;
`);
// pg_net 은 Supabase 에만 있는 확장이라 이 시험의 Postgres 에는 없다. 켰다가 바로 끈 것이라 켜는 파일은 건너뛴다.
const files = readdirSync(root + 'supabase/migrations').filter((f) => f.endsWith('.sql') && !f.includes('enable_pg_net')).sort();
for (const f of files) await db.exec(readFileSync(root + 'supabase/migrations/' + f, 'utf8'));
// Supabase 는 public 의 표를 이 역할들에게 열어 두고, 무엇을 볼 수 있는지는 RLS 정책이 정한다.
await db.exec('grant usage on schema public to anon, authenticated, service_role; grant all on all tables in schema public to anon, authenticated, service_role; grant all on all sequences in schema public to anon, authenticated, service_role;');
console.log('  ok 마이그레이션 ' + files.length + '개 적용');

const q = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => Object.values((await q(sql, params))[0])[0];
const as = async (role, uid) => { await db.exec(`reset role; select set_config('request.jwt.claim.role', '${role}', false); select set_config('request.jwt.claim.sub', '${uid || ''}', false);` + (role === 'postgres' ? '' : ` set role ${role};`)); };
const fails = async (sql, re) => { await assert.rejects(() => db.query(sql), re); };

const U = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444'];
await as('postgres');
for (const [i, u] of U.entries()) {
  await db.query('insert into auth.users (id) values ($1)', [u]);
  await db.query('insert into public.profiles (id, username, nickname, login) values ($1, $2, $2, $3)', [u, 'user' + i, 'login' + i]);
}
const gold = (i) => one('select gold from public.profiles where id = $1', [U[i]]).then(Number);
const p0 = (await q('select skin, skins, gold, league, role, deck, decks, settings from public.profiles where id = $1', [U[0]]))[0];
assert.deepEqual([p0.skin, p0.skins, Number(p0.gold), p0.league, p0.role, p0.deck, p0.decks, p0.settings.league], ['potato', ['potato'], 10000, 0, 'player', 'classic', ['classic'], 0]);
await db.query('update public.profiles set gold = 50000'); // 아래 계산은 골드 50,000 에서 시작한다

// 1) 서버(service role)가 아니면 함수를 못 쓴다: 권한이 없고, 권한이 있어도 함수 안에서 거절한다
await as('authenticated', U[0]);
await fails(`select public.holdem_gold('${U[0]}', 1000)`, /permission denied/);
await fails(`select public.holdem_buy('${U[0]}', 'cat', 0)`, /permission denied/);
await fails(`select public.holdem_gift('${U[1]}', '${U[0]}', 1000, now() - interval '1 day', 5000, 10000, 0)`, /permission denied/);
await fails(`select public.holdem_admin_gold('${U[0]}', '${U[0]}', 'set', 999999999)`, /permission denied/);
await fails(`select public.holdem_nick('${U[0]}', '닉네임', now())`, /permission denied/);
await fails(`select public.holdem_name_taken('user1')`, /permission denied/);
await fails(`select public.holdem_rename('${U[0]}', 'newname', now())`, /permission denied/);
await fails(`select public.holdem_buy_deck('${U[0]}', 'hole', 0)`, /permission denied/);
await fails(`select public.holdem_settle('${U[0]}', 99999, null)`, /permission denied/);
await as('anon');
await fails(`select public.holdem_commit(gen_random_uuid(), 0, '{}', 0, '[]', '[]', '[]')`, /permission denied/);
await as('postgres');
await fails(`select public.holdem_gold('${U[0]}', 1000)`, /forbidden/);
await fails(`select public.holdem_gift('${U[1]}', '${U[0]}', 1000, now(), 5000, 10000, 0)`, /forbidden/);
await fails(`select public.holdem_admin_gold('${U[0]}', '${U[0]}', 'set', 1)`, /forbidden/);
await fails(`select public.holdem_game('${U[0]}', '{"hands":1}')`, /forbidden/);
console.log('  ok 서버가 아니면 골드 함수를 쓸 수 없음');

// 2) 로그인한 사람은 자기 것만 읽고, 아무것도 직접 고치지 못한다 (RLS)
await as('authenticated', U[0]);
assert.equal((await q('select id from public.profiles')).length, 1);
assert.equal((await db.query('update public.profiles set gold = 99999999')).affectedRows, 0);
await fails(`insert into public.friends (a, b, asker, status) values ('${U[0]}', '${U[1]}', '${U[0]}', 'accepted')`, /row-level security/);
await fails(`insert into public.gifts (from_id, to_id, amount) values ('${U[1]}', '${U[0]}', 5000)`, /row-level security/);
await fails(`insert into public.games (user_id, hands, net) values ('${U[0]}', 1, 99999)`, /row-level security/);
assert.equal((await db.query("update public.profiles set role = 'admin'")).affectedRows, 0, '스스로 개발자가 될 수 없다');
assert.equal((await q('select * from public.rooms')).length, 0);
await as('postgres');
assert.equal(await gold(0), 50000);
console.log('  ok 화면에서는 골드·친구·선물 기록을 직접 바꿀 수 없음');

// 3) 골드 증감
await as('service_role');
assert.equal(Number(await one(`select public.holdem_gold('${U[0]}', -5000)`)), 45000);
assert.equal(await one(`select public.holdem_gold('${U[0]}', -45025)`), null);
assert.equal(Number(await one(`select public.holdem_gold('${U[0]}', 5000)`)), 50000);

// 4) 캐릭터 사기
assert.equal(Number(await one(`select public.holdem_buy('${U[0]}', 'cat', 3000)`)), 47000);
assert.equal(await one(`select public.holdem_buy('${U[0]}', 'cat', 3000)`), null, '같은 캐릭터를 두 번 살 수 없다');
assert.equal(await one(`select public.holdem_buy('${U[0]}', 'robot', 47025)`), null, '골드가 모자라면 살 수 없다');
assert.equal(await one(`select public.holdem_buy('${U[0]}', 'fox', -100)`), null, '값이 음수면 거절');
const s0 = (await q('select skin, skins, gold from public.profiles where id = $1', [U[0]]))[0];
assert.deepEqual([s0.skin, s0.skins, Number(s0.gold)], ['cat', ['potato', 'cat'], 47000]);
console.log('  ok 골드 증감 · 캐릭터 사기');

// 5) 선물: 친구 사이에서만, 하루 한도 안에서만
const gift = async (f, t, amt, o) => one(`select public.holdem_gift('${U[f]}', '${U[t]}', ${amt}, ${(o && o.since) || "now() - interval '1 hour'"}, 5000, 10000, ${(o && o.keep) ?? 2000})`);
assert.deepEqual(await gift(0, 1, 1000), { error: 'not_friend' });
const link = (x, y, asker, status) => { const [a, b] = U[x] < U[y] ? [U[x], U[y]] : [U[y], U[x]]; return db.query('insert into public.friends (a, b, asker, status) values ($1, $2, $3, $4)', [a, b, U[asker], status]); };
await link(0, 1, 0, 'pending');
assert.deepEqual(await gift(0, 1, 1000), { error: 'not_friend' }, '수락 전에는 선물할 수 없다');
await db.query("update public.friends set status = 'accepted'");
assert.deepEqual(await gift(0, 0, 1000), { error: 'bad_amount' });
assert.deepEqual(await gift(0, 1, 0), { error: 'bad_amount' });
assert.deepEqual(await gift(0, 1, -500), { error: 'bad_amount' });
assert.deepEqual(await gift(0, 1, 3000), { ok: true, gold: 44000, left: 2000 });
assert.deepEqual([await gold(0), await gold(1)], [44000, 53000]);
assert.deepEqual(await gift(0, 1, 2500), { error: 'cap_send', left: 2000 });
assert.deepEqual(await gift(1, 0, 1000), { ok: true, gold: 52000, left: 4000 }, '친구 관계는 방향이 없다');
assert.deepEqual(await gift(0, 1, 2000), { ok: true, gold: 43000, left: 0 });
assert.deepEqual(await gift(0, 1, 100), { error: 'cap_send', left: 0 });
// 받는 쪽 한도: 1번은 오늘 5,000 을 받았다. 2번과 3번이 더 보내면 10,000 에서 막힌다.
await link(1, 2, 2, 'accepted'); await link(1, 3, 1, 'accepted');
assert.deepEqual(await gift(2, 1, 4000), { ok: true, gold: 46000, left: 1000 });
assert.deepEqual(await gift(3, 1, 1500), { error: 'cap_recv', left: 1000 });
assert.deepEqual(await gift(3, 1, 1000), { ok: true, gold: 49000, left: 4000 });
assert.equal(Number(await one(`select coalesce(sum(amount), 0) from public.gifts where to_id = '${U[1]}'`)), 10000);
const sum = async () => Number(await one('select sum(gold) from public.profiles'));
assert.equal(await sum(), 200000 - 3000, '선물로는 골드가 생기거나 사라지지 않는다 (앞에서 캐릭터 값 3,000 만 썼다)');
// 보낸 뒤에 남겨야 하는 골드
await db.query('update public.profiles set gold = 2500 where id = $1', [U[3]]); // 시험용 조정: 49,000 → 2,500
assert.deepEqual(await gift(3, 1, 600, { since: "now() + interval '1 hour'" }), { error: 'keep' });
// 자정이 지나면(p_since 뒤의 기록만 센다) 다시 보낼 수 있다
assert.deepEqual(await gift(0, 1, 5000, { since: "now() + interval '1 hour'" }), { ok: true, gold: 38000, left: 0 });
assert.equal(await sum(), 200000 - 3000 - (49000 - 2500));
console.log('  ok 선물: 친구만 · 보내는 한도 · 받는 한도 · 남길 골드 · 날짜 넘김 · 총량 보존');

// 6) 테이블 저장: 버전이 맞을 때만, 이벤트·정산·전적까지 한 번에
const room = await one("insert into public.rooms (state, code) values ('{}', 'K7M2QX') returning id");
await fails("insert into public.rooms (state, code) values ('{}', 'K7M2QX')", /unique|duplicate/);
// 방 종류: 사람이 만든 공개 방만 open (게임 시작 매칭에 들어간다). 따로 주지 않으면 false (비공개 방 · 게임 시작 테이블)
assert.equal((await q('select open from public.rooms where id = $1', [room]))[0].open, false);
{ const pubRoom = await one("insert into public.rooms (state, code, open) values ('{}', 'PUB222', true) returning id");
  assert.equal((await q('select count(*)::int as n from public.rooms where open')).at(0).n, 1);
  await db.query('delete from public.rooms where id = $1', [pubRoom]); }
const commit = (ver, ev, cr, st) => one('select public.holdem_commit($1, $2, $3, 2, $4, $5, $6)', [room, ver, JSON.stringify({ n: 1 }), JSON.stringify(ev), JSON.stringify(cr), JSON.stringify(st)]);
const before = await gold(2);
assert.equal(Number(await commit(0, [{ to: '', events: [{ t: 'hand' }] }, { to: U[2], events: [{ t: 'you', seat: 1 }] }], [{ uid: U[2], amount: 1234 }], [{ uid: U[2], net: 500, won: 900, score: 77, name: '원페어' }])), 1);
assert.equal(await commit(0, [], [{ uid: U[2], amount: 999999 }], []), null, '버전이 어긋나면 아무것도 바뀌지 않는다');
assert.equal(await gold(2), before + 1234);
assert.deepEqual(await one('select stats from public.profiles where id = $1', [U[2]]), { hands: 1, wins: 1, big: 900, best: 77, bestName: '원페어' });
assert.equal((await q('select * from public.room_events where room_id = $1', [room])).length, 2);
// 같은 테이블에 앉은 사람만 공개 이벤트를 읽고, 개인 알림은 본인만 읽는다
await db.query('insert into public.room_members (room_id, user_id) values ($1, $2), ($1, $3)', [room, U[2], U[3]]);
await as('authenticated', U[2]);
assert.equal((await q('select * from public.room_events')).length, 2);
await as('authenticated', U[3]);
assert.equal((await q('select * from public.room_events')).length, 1);
await as('authenticated', U[0]);
assert.equal((await q('select * from public.room_events')).length, 0);
assert.equal((await q('select * from public.friends')).length, 1, '내 친구 관계만 보인다');
assert.equal((await q('select * from public.gifts')).length, 4, '선물 6건 가운데 내가 보내거나 받은 4건만 보인다');
await as('postgres');
console.log('  ok 테이블 저장(버전 검사·이벤트·정산·전적) · 이벤트 읽기 권한');

// 7) 경기 기록: 일어나며 받는 정산(credits)에 game 이 붙으면 기록이 남는다. 테이블이 닫힐 때는 holdem_settle 이 같은 일을 한다.
await as('service_role');
const g2 = await gold(2);
assert.equal(Number(await commit(1, [], [{ uid: U[2], amount: 3000, game: { league: 2, friends: true, at: 1765600000000, hands: 12, wins: 4, net: -1500, big: 8800, bestName: '투페어' } }, { uid: U[3], amount: 0, game: { hands: 0 } }], [])), 2);
assert.equal(await gold(2), g2 + 3000);
let games = await q('select user_id, league, friends, hands, wins, net, big, best_name, started_at from public.games');
assert.equal(games.length, 1, '한 판도 안 한 자리는 기록하지 않는다');
assert.deepEqual([games[0].user_id, games[0].league, games[0].friends, games[0].hands, games[0].wins, Number(games[0].net), Number(games[0].big), games[0].best_name], [U[2], 2, true, 12, 4, -1500, 8800, '투페어']);
assert.equal(new Date(games[0].started_at).getTime(), 1765600000000);
assert.equal(Number(await one(`select public.holdem_settle('${U[3]}', 2500, '{"league":13,"hands":3,"net":700}')`)), (await gold(3)));
games = await q('select user_id, league, hands, net from public.games order by id');
assert.deepEqual(games.map((g) => [g.user_id, g.league, g.hands, Number(g.net)]), [[U[2], 2, 12, -1500], [U[3], 10, 3, 700]], '리그 번호는 0~10(자수정 리그까지) 으로 자른다');
await as('authenticated', U[2]);
assert.equal((await q('select * from public.games')).length, 1, '내 기록만 보인다');
await as('postgres');
console.log('  ok 경기 기록: 정산과 함께 · 닫힐 때 · 빈 기록은 남기지 않음 · 내 기록만 보임');

// 8) 세트(카드 + 칩) 사기
await as('service_role');
await db.query('update public.profiles set gold = 50000 where id = $1', [U[0]]);
assert.equal(Number(await one(`select public.holdem_buy_deck('${U[0]}', 'crane', 30000)`)), 20000);
assert.equal(await one(`select public.holdem_buy_deck('${U[0]}', 'crane', 30000)`), null, '같은 세트를 두 번 살 수 없다');
assert.equal(await one(`select public.holdem_buy_deck('${U[0]}', 'hole', 40000000)`), null);
assert.equal(await one(`select public.holdem_buy_deck('${U[0]}', 'frost', -1)`), null);
const d0 = (await q('select deck, decks, gold from public.profiles where id = $1', [U[0]]))[0];
assert.deepEqual([d0.deck, d0.decks, Number(d0.gold)], ['crane', ['classic', 'crane'], 20000]);
console.log('  ok 세트 사기');

// 9) 아이디 바꾸기: 형식 · 같은 아이디 · 이미 있는 아이디 · 테이블에 앉아 있을 때 · 7일 제한. 로그인 주소(login)는 그대로.
const ren = (i, name, since) => one(`select public.holdem_rename('${U[i]}', '${name}', ${since || "now() - interval '7 days'"})`);
assert.deepEqual(await ren(0, 'Bad Name'), { error: 'bad_username' });
assert.deepEqual(await ren(0, 'user0'), { error: 'same' });
assert.deepEqual(await ren(0, 'user1'), { error: 'taken' });
assert.deepEqual(await ren(2, 'newtwo'), { error: 'in_room' }, '테이블에 앉아 있으면 바꿀 수 없다');
assert.deepEqual(await ren(0, 'sunny_0'), { ok: true, name: 'sunny_0' });
const r0 = (await q('select username, nickname, login from public.profiles where id = $1', [U[0]]))[0];
assert.deepEqual([r0.username, r0.nickname, r0.login], ['sunny_0', 'sunny_0', 'login0']);
assert.deepEqual(await ren(0, 'sunny_1'), { error: 'rename_wait' });
assert.deepEqual(await ren(0, 'user0', "now() + interval '1 minute'"), { ok: true, name: 'user0' }, '7일이 지나면(p_since 보다 전에 바꿨으면) 다시 바꿀 수 있고, 예전 아이디도 다시 쓸 수 있다');
await db.query('update public.profiles set login = null where id = $1', [U[1]]); // 로그인 주소 칸이 생기기 전의 계정
assert.deepEqual(await ren(1, 'olduser'), { ok: true, name: 'olduser' });
assert.equal(await one('select login from public.profiles where id = $1', [U[1]]), 'user1', '예전 계정은 바꾸기 전 아이디를 로그인 주소로 남긴다');
console.log('  ok 아이디 바꾸기');

// 10) 닉네임: 한글·영문·숫자 2~8자, 남의 닉네임·아이디와 겹치지 않게(대소문자 상관없이), 앉아 있을 때는 안 되고, 7일에 한 번.
//     아이디를 바꿔도 따로 정한 닉네임은 그대로다. 「처음부터 다시」는 뺐다.
{
  const nick = (i, n, since) => one(`select public.holdem_nick('${U[i]}', '${n}', ${since || "now() - interval '7 days'"})`);
  assert.equal(await one("select count(*) from pg_proc where proname = 'holdem_reset'").then(Number), 0, '처음부터 다시 함수는 없다');
  assert.deepEqual(await nick(3, '햇살'), { error: 'in_room' }, '테이블에 앉아 있으면 바꿀 수 없다');
  await db.query('delete from public.room_members where user_id = $1', [U[3]]);
  for (const bad of ['a', '띄어 쓰기', 'abc_d', '가나다라마바사아자']) assert.deepEqual(await nick(3, bad), { error: 'bad_nick' }, bad);
  assert.deepEqual(await nick(3, 'user3'), { error: 'same_nick' });
  assert.deepEqual(await nick(3, 'USER2'), { error: 'nick_taken' }, '남의 닉네임과 같으면 안 된다');
  assert.deepEqual(await nick(3, 'OldUser'), { error: 'nick_taken' }, '남의 아이디와 같아도 안 된다');
  assert.deepEqual(await nick(3, '햇살'), { ok: true, nick: '햇살' });
  assert.deepEqual(await nick(3, '햇살2'), { error: 'nick_wait' }, '7일에 한 번');
  assert.deepEqual(await nick(3, '햇살2', "now() + interval '1 minute'"), { ok: true, nick: '햇살2' });
  assert.deepEqual(await nick(0, '햇살2'), { error: 'nick_taken' });
  await fails("update public.profiles set nickname = 'USER0' where username = 'user2'", /unique|duplicate/);
  // 이미 쓰이는 이름인지 (가입할 때)
  assert.deepEqual(await Promise.all(['햇살2', 'OLDUSER', 'user0', 'nobody'].map((n) => one(`select public.holdem_name_taken('${n}')`))), [true, true, true, false]);
  // 아이디 바꾸기: 닉네임을 따로 정했으면 그대로, 남의 닉네임과 같은 아이디는 안 된다
  assert.deepEqual(await ren(3, 'tree3'), { ok: true, name: 'tree3' });
  assert.deepEqual((await q('select username, nickname from public.profiles where id = $1', [U[3]]))[0], { username: 'tree3', nickname: '햇살2' });
  await db.query("update public.profiles set nickname = 'grape' where id = $1", [U[2]]);
  assert.deepEqual(await ren(0, 'grape', "now() + interval '1 minute'"), { error: 'taken' }, '남의 닉네임과 같은 아이디');
  console.log('  ok 닉네임: 형식 · 겹침(닉네임·아이디) · 앉아 있을 때 · 7일 / 아이디를 바꿔도 닉네임은 그대로 / 처음부터 다시는 없다');
}

// 11) 개발자 도구: 개발자 계정만, 더하기·빼기·정하기, 바꾼 기록
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'add', 1000)`), { error: 'not_admin' });
await db.query("update public.profiles set role = 'admin' where id = $1", [U[1]]);
const g0 = await gold(0);
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'add', 5000)`), { ok: true, before: g0, after: g0 + 5000 });
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'sub', 99999999)`), { ok: true, before: g0 + 5000, after: 0 }, '빼기는 0 아래로 내려가지 않는다');
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'set', 777000)`), { ok: true, before: 0, after: 777000 });
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'boom', 1)`), { error: 'bad_amount' });
assert.deepEqual(await one(`select public.holdem_admin_gold('${U[1]}', '${U[0]}', 'add', -1)`), { error: 'bad_amount' });
assert.deepEqual((await q('select action, amount, gold_before, gold_after from public.admin_log order by id')).map((r) => [r.action, Number(r.amount), Number(r.gold_before), Number(r.gold_after)]),
  [['add', 5000, g0, g0 + 5000], ['sub', 99999999, g0 + 5000, 0], ['set', 777000, 0, 777000]]);
await as('authenticated', U[1]);
assert.equal((await q('select * from public.admin_log')).length, 0, '기록은 서버만 읽는다');
await as('postgres');
console.log('  ok 개발자 도구: 개발자만 · 더하기·빼기·정하기 · 기록');

// 12) 랭킹: 관리자는 빼고, 테이블에 가져간 칩(앉은 자리 · 기다리는 줄)도 골드로 친다. 같으면 먼저 가입한 순. 1등이 왕관의 주인.
assert.equal(await one('select crown from public.profiles where id = $1', [U[0]]), true, '왕관은 기본으로 낀다');
for (const [i, g] of [[0, 300000], [1, 9e9], [2, 100000], [3, 250000]]) await db.query('update public.profiles set gold = $2 where id = $1', [U[i], g]);
await db.query('insert into public.rooms (id, state, version, humans) values (gen_random_uuid(), $1, 0, 1)', [JSON.stringify({ seats: [{ uid: U[2], stack: 400000, name: 'x' }, null, { uid: null, bot: true, stack: 9999999 }, { uid: 'not-a-uuid', stack: 5 }], queue: [{ uid: U[3], stack: 50000 }] })]);
await as('authenticated', U[0]);
await fails(`select public.holdem_ranking('${U[0]}', 10)`, /permission denied/);
await as('postgres');
await fails(`select public.holdem_ranking('${U[0]}', 10)`, /forbidden/);
await as('service_role');
const rk = await one(`select public.holdem_ranking('${U[0]}', 10)`);
assert.deepEqual(rk.top.map((x) => [x.name, Number(x.gold), Number(x.rank)]), [['grape', 500000, 1], ['user0', 300000, 2], ['햇살2', 300000, 3]], '칩도 골드로, 관리자 빼고, 같으면 먼저 가입한 순 (이름은 닉네임)');
assert.deepEqual([Number(rk.me.rank), Number(rk.me.gold)], [2, 300000]);
assert.equal((await one(`select public.holdem_ranking('${U[1]}', 10)`)).me, null, '관리자는 순위가 없다');
const r1 = await one('select public.holdem_ranking(null, 1)');
assert.deepEqual([r1.top.length, r1.top[0].id, r1.me], [1, U[2], null], '1등 한 명만 묻기');
await as('postgres');
console.log('  ok 랭킹: 관리자 빼고 · 테이블의 칩도 골드로 · 같으면 먼저 가입한 순');
// 13) 무료 골드: 골드가 기준(브론즈 최소 칩)보다 적을 때만, 하루(p_day) 3번까지. 서버만 부른다. / 리그 번호는 0~7.
await as('postgres');
await db.query('update public.profiles set gold = 30, free_day = null, free_n = 0 where id = $1', [U[3]]);
await as('authenticated', U[3]);
await fails(`select public.holdem_free('${U[3]}', 500, 500, 3, '2026-12-13')`, /permission denied/);
await as('service_role');
const freeOn = (day) => one(`select public.holdem_free('${U[3]}', 500, 500, 3, '${day}')`);
const broke = async () => { await as('postgres'); await db.query('update public.profiles set gold = 0 where id = $1', [U[3]]); await as('service_role'); };
assert.deepEqual(await freeOn('2026-12-13'), { ok: true, gold: 530, used: 1 });
assert.deepEqual(await freeOn('2026-12-13'), { ok: false, gold: 530, used: 1 }, '골드가 있으면 못 받는다');
for (const n of [2, 3]) { await broke(); assert.deepEqual(await freeOn('2026-12-13'), { ok: true, gold: 500, used: n }); }
await broke();
assert.deepEqual(await freeOn('2026-12-13'), { ok: false, gold: 0, used: 3 }, '하루 3번까지');
assert.deepEqual(await freeOn('2026-12-14'), { ok: true, gold: 500, used: 1 }, '다음 날에는 다시 받는다');
await as('postgres');
await fails(`select public.holdem_free('${U[3]}', 500, 500, 3, '2026-12-15')`, /forbidden/);
await fails(`update public.profiles set league = 8 where id = '${U[3]}'`, /check/);
await db.query(`update public.profiles set league = 7 where id = '${U[3]}'`);
assert.equal(await one("select column_default from information_schema.columns where table_name = 'profiles' and column_name = 'gold'"), '10000');
console.log('  ok 무료 골드: 모자랄 때만 · 하루 3번 · 날이 바뀌면 다시 · 서버만 / 리그 0~7 / 처음 골드 1만');
// 14) 자수정: 리그에 처음 오를 때 받고(두 번 받지 않는다), 세트를 자수정으로 사고, 자수정 리그의 정산은 자수정으로. 서버만 부른다.
{
  const REW = JSON.stringify([0, 50, 80, 120, 200, 300, 500, 800]);
  const gemsOf = (i) => one('select gems from public.profiles where id = $1', [U[i]]).then(Number);
  await as('postgres');
  await db.query('update public.profiles set league = 0, gem_league = 0, gems = 0 where id = $1', [U[0]]);
  assert.deepEqual((await q("select column_default from information_schema.columns where table_name = 'profiles' and column_name in ('gems', 'gem_league') order by column_name")).map((x) => x.column_default), ['0', '0']);
  await as('authenticated', U[0]);
  await fails(`select public.holdem_rank('${U[0]}', 7, '${REW}')`, /permission denied/);
  await fails(`select public.holdem_gems('${U[0]}', 100)`, /permission denied/);
  await fails(`select public.holdem_buy_deck_gem('${U[0]}', 'hole', 0)`, /permission denied/);
  await fails(`select public.holdem_settle_cur('${U[0]}', 100, null, 'gem')`, /permission denied/);
  await fails(`select public.holdem_admin_gems('${U[0]}', '${U[0]}', 'set', 999)`, /permission denied/);
  assert.equal((await db.query(`update public.profiles set gems = 999, gem_league = 0 where id = '${U[0]}'`)).affectedRows, 0, '자수정을 직접 고칠 수 없다 (RLS)');
  await as('service_role');
  assert.deepEqual(await one(`select public.holdem_rank('${U[0]}', 2, '${REW}')`), { league: 2, gems: 130, got: 130 }, '실버 50 + 골드 80');
  assert.deepEqual(await one(`select public.holdem_rank('${U[0]}', 2, '${REW}')`), { league: 2, gems: 130, got: 0 }, '같은 리그는 두 번 받지 않는다');
  assert.deepEqual(await one(`select public.holdem_rank('${U[0]}', 1, '${REW}')`), { league: 2, gems: 130, got: 0 }, '리그는 내려가지 않는다');
  assert.deepEqual(await one(`select public.holdem_rank('${U[0]}', 99, '${REW}')`), { league: 7, gems: 2050, got: 1920 }, '챌린저까지 (7 을 넘지 않는다)');
  assert.equal(await one(`select public.holdem_rank('99999999-9999-4999-8999-999999999999', 3, '${REW}')`), null);
  // 리그가 어떻게든 0 으로 돌아가도 이미 받은 몫은 다시 받지 않는다
  await as('postgres'); await db.query('update public.profiles set league = 0 where id = $1', [U[0]]); await as('service_role');
  assert.deepEqual(await one(`select public.holdem_rank('${U[0]}', 3, '${REW}')`), { league: 3, gems: 2050, got: 0 }, '다시 올라도 또 받지 않는다');
  // 자수정 증감 · 세트 사기
  assert.equal(Number(await one(`select public.holdem_gems('${U[0]}', -50)`)), 2000);
  assert.equal(await one(`select public.holdem_gems('${U[0]}', -5000)`), null, '모자라면 null');
  await as('postgres'); await db.query(`update public.profiles set decks = '["classic"]', deck = 'classic', gold = 1 where id = $1`, [U[0]]); await as('service_role');
  assert.equal(Number(await one(`select public.holdem_buy_deck_gem('${U[0]}', 'skull', 900)`)), 1100, '골드가 1 이어도 자수정으로 산다');
  assert.equal(await one(`select public.holdem_buy_deck_gem('${U[0]}', 'skull', 900)`), null, '이미 가진 세트');
  assert.equal(await one(`select public.holdem_buy_deck_gem('${U[0]}', 'hole', 1200)`), null, '자수정이 모자라면 못 산다');
  assert.deepEqual((await q('select deck, decks, gold from public.profiles where id = $1', [U[0]]))[0], { deck: 'skull', decks: ['classic', 'skull'], gold: 1 });
  // 자수정 리그의 정산: cur = gem 이면 자수정으로, 아니면 골드로. 경기 기록에는 자수정 리그 번호(8~10)가 그대로 남는다.
  await db.query(`insert into public.rooms (id, state, version, humans, league) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{}', 0, 1, 9)`);
  const g0 = await gold(0), m0 = await gemsOf(0), games0 = Number(await one('select count(*) from public.games where user_id = $1', [U[0]]));
  const cr = JSON.stringify([{ uid: U[0], amount: 300, cur: 'gem', game: { league: 9, hands: 4, wins: 1, net: 120, big: 0, at: Date.now() } }, { uid: U[0], amount: 7 }]);
  assert.equal(Number(await one(`select public.holdem_commit('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 0, '{}', 0, '[]', '${cr}', '[]')`)), 1);
  assert.deepEqual([await gold(0) - g0, await gemsOf(0) - m0], [7, 300], '자수정 정산은 자수정으로, 나머지는 골드로');
  assert.equal(Number(await one(`select public.holdem_settle_cur('${U[0]}', 40, '{"league":10,"hands":2,"net":-40}', 'gem')`)), m0 + 340);
  assert.equal(Number(await one(`select public.holdem_settle_cur('${U[0]}', 5, null, 'gold')`)), g0 + 12);
  assert.deepEqual((await q('select league, net from public.games where user_id = $1 order by id desc limit 2', [U[0]])).map((x) => [x.league, Number(x.net)]), [[10, -40], [9, 120]]);
  assert.equal(Number(await one('select count(*) from public.games where user_id = $1', [U[0]])), games0 + 2);
  // 판에서 칩을 따 받은 자수정 (2026-12-17): 테이블을 저장하는 같은 호출에서 경기 기록 없이 자수정만 더한다
  {
    const g1 = await gold(0), m1 = await gemsOf(0), n1 = Number(await one('select count(*) from public.games where user_id = $1', [U[0]]));
    const cr2 = JSON.stringify([{ uid: U[0], amount: 3, cur: 'gem' }]);
    assert.equal(Number(await one(`select public.holdem_commit('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, '{}', 0, '[]', '${cr2}', '[]')`)), 2);
    assert.deepEqual([await gold(0) - g1, await gemsOf(0) - m1, Number(await one('select count(*) from public.games where user_id = $1', [U[0]])) - n1], [0, 3, 0], '자수정만 더하고 골드·경기 기록은 그대로');
    assert.equal(await one(`select public.holdem_commit('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, '{}', 0, '[]', '${cr2}', '[]')`), null, '버전이 맞지 않으면 저장도 자수정도 없다');
    assert.equal(await gemsOf(0) - m1, 3);
  }
  // 개발자 도구 (자수정)
  assert.deepEqual(await one(`select public.holdem_admin_gems('${U[0]}', '${U[2]}', 'set', 77)`), { error: 'not_admin' });
  assert.deepEqual(await one(`select public.holdem_admin_gems('${U[1]}', '${U[2]}', 'set', 77)`), { ok: true, before: 0, after: 77 });
  assert.deepEqual(await one(`select public.holdem_admin_gems('${U[1]}', '${U[2]}', 'sub', 100)`), { ok: true, before: 77, after: 0 });
  assert.deepEqual(await one(`select public.holdem_admin_gems('${U[1]}', '${U[2]}', 'add', -1)`), { error: 'bad_amount' });
  assert.deepEqual((await q("select action, gold_before, gold_after from public.admin_log where action like 'gems_%' order by id")).map((x) => [x.action, Number(x.gold_before), Number(x.gold_after)]), [['gems_set', 0, 77], ['gems_sub', 77, 0]]);
  await as('postgres');
  await fails(`select public.holdem_rank('${U[0]}', 3, '${REW}')`, /forbidden/);
  await fails(`update public.profiles set gems = -1 where id = '${U[0]}'`, /check/);
  await fails(`update public.profiles set gem_league = 8 where id = '${U[0]}'`, /check/);
}
console.log('  ok 자수정: 오를 때 한 번씩 · 다시 해도 두 번 안 받음 · 세트 사기 · 예전 자수정 정산 · 개발자 도구 · 서버만');
// 15) 하루 첫 승리의 자수정: 테이블 저장(holdem_commit)이 전적과 함께 준다. 그날 한 번만, 서버가 bonus·day 를 붙인 줄만.
{
  await as('postgres');
  await db.query("update public.profiles set gems = 0, win_day = null where id = any($1)", [[U[0], U[2]]]);
  await db.query(`insert into public.rooms (id, state, version, humans) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '{}', 0, 1)`);
  await as('service_role');
  const gemsOf = (i) => one('select gems from public.profiles where id = $1', [U[i]]).then(Number);
  const save = (ver, st) => one(`select public.holdem_commit('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', ${ver}, '{}', 1, '[]', '[]', $1)`, [JSON.stringify(st)]).then(Number);
  const row = (i, o) => ({ uid: U[i], net: 10, won: 30, score: 1, name: '하이카드', ...o });
  assert.equal(await save(0, [row(0, { bonus: 20, day: '2026-12-15' }), row(2)]), 1);
  assert.deepEqual([await gemsOf(0), await gemsOf(2)], [20, 0], 'bonus 가 붙은 사람만');
  assert.equal(await save(1, [row(0, { bonus: 20, day: '2026-12-15' })]), 2);
  assert.equal(await gemsOf(0), 20, '같은 날에는 한 번만');
  assert.equal(await save(2, [row(0, { bonus: 20, day: '2026-12-16' })]), 3);
  assert.equal(await gemsOf(0), 40, '다음 날에는 다시');
  assert.equal(await save(3, [row(2, { bonus: 99999, day: '2026-12-16' })]), 4);
  assert.equal(await gemsOf(2), 1000, '한 번에 1,000 개를 넘게 주지 않는다');
  assert.equal(await one('select win_day::text from public.profiles where id = $1', [U[0]]), '2026-12-16');
  assert.equal(Number((await one('select stats from public.profiles where id = $1', [U[0]])).hands) >= 3, true, '전적도 그대로 더한다');
  await as('postgres');
}
console.log('  ok 하루 첫 승리 자수정: 저장과 함께 · 그날 한 번 · 다음 날 다시 · 상한');
// 홀덤 배우기: 서버만 · 끝까지 하면 한 번만 자수정 · 건너뛰면 보상 없음 · 한 번 적히면 바뀌지 않는다
{
  await as('authenticated', U[0]);
  await fails(`select public.holdem_tutorial('${U[0]}', true, 20)`, /permission denied/);
  await as('postgres');
  await fails(`select public.holdem_tutorial('${U[0]}', true, 20)`, /forbidden/);
  await as('service_role');
  const tut = async (i, done, n = 20) => (await q('select public.holdem_tutorial($1, $2, $3) as r', [U[i], done, n]))[0].r;
  const g0 = Number(await one('select gems from public.profiles where id = $1', [U[1]]));
  assert.equal(await one('select tut from public.profiles where id = $1', [U[1]]), null, '가입하고 처음에는 비어 있다');
  let r = await tut(1, true);
  assert.deepEqual([r.tut, Number(r.got), Number(r.gems)], ['done', 20, g0 + 20], '끝까지 하면 자수정 20');
  r = await tut(1, true);
  assert.deepEqual([r.tut, Number(r.got), Number(r.gems)], ['done', 0, g0 + 20], '두 번은 받지 않는다');
  r = await tut(1, false);
  assert.equal(r.tut, 'done', '이미 끝낸 뒤 건너뛰기는 아무것도 바꾸지 않는다');
  const g3 = Number(await one('select gems from public.profiles where id = $1', [U[3]]));
  r = await tut(3, false);
  assert.deepEqual([r.tut, Number(r.got), Number(r.gems)], ['skip', 0, g3], '건너뛰면 보상 없음');
  r = await tut(3, true);
  assert.deepEqual([r.tut, Number(r.got), Number(r.gems)], ['skip', 0, g3], '건너뛴 뒤에 끝까지 해도 보상 없음');
  r = await tut(2, true, 99999);
  assert.equal(Number(r.got), 100, '많아도 100 개');
  await as('postgres');
}
console.log('  ok 홀덤 배우기: 서버만 · 끝까지 하면 한 번 · 건너뛰면 보상 없음 · 상한');
// 출석 체크: 서버만 · 오늘 안 받았고 칸이 맞을 때만 한 번 · 골드 또는 자수정 · 날이 바뀌면 다음 칸 · 상한
{
  await as('authenticated', U[0]);
  await fails(`select public.holdem_attend('${U[0]}', '2026-12-17', 0, 500, 0)`, /permission denied/);
  await as('postgres');
  await fails(`select public.holdem_attend('${U[0]}', '2026-12-17', 0, 500, 0)`, /forbidden/);
  await as('service_role');
  const att = async (i, day, slot, gold, gems) => (await q('select public.holdem_attend($1, $2, $3, $4, $5) as r', [U[i], day, slot, gold, gems]))[0].r;
  const g0 = Number(await one('select gold from public.profiles where id = $1', [U[1]])), m0 = Number(await one('select gems from public.profiles where id = $1', [U[1]]));
  assert.equal(Number(await one('select att_n from public.profiles where id = $1', [U[1]])), 0, '처음에는 0칸');
  let r = await att(1, '2026-12-17', 0, 500, 0);
  assert.deepEqual([r.ok, Number(r.gold), Number(r.gems), r.n], [true, g0 + 500, m0, 1], '1일차 골드 500');
  r = await att(1, '2026-12-17', 1, 700, 0);
  assert.deepEqual([r.ok, Number(r.gold), r.n], [false, g0 + 500, 1], '같은 날 두 번은 안 된다');
  r = await att(1, '2026-12-20', 0, 500, 0);
  assert.deepEqual([r.ok, r.n], [false, 1], '칸이 맞지 않으면(이미 넘어간 칸) 안 된다');
  r = await att(1, '2026-12-20', 1, 700, 0);
  assert.deepEqual([r.ok, Number(r.gold), r.n], [true, g0 + 1200, 2], '며칠 빠져도 다음 칸을 이어서');
  r = await att(1, '2026-12-21', 2, 0, 5);
  assert.deepEqual([r.ok, Number(r.gold), Number(r.gems), r.n], [true, g0 + 1200, m0 + 5, 3], '자수정 칸');
  await q('update public.profiles set att_n = 7 where id = $1', [U[1]]);
  r = await att(1, '2026-12-22', 0, 500, 0);
  assert.deepEqual([r.ok, r.n], [true, 8], '일곱 칸을 채우면 처음 칸으로');
  r = await att(1, '2026-12-23', 1, 99999999, 99999999);
  assert.deepEqual([Number(r.gold), Number(r.gems)], [g0 + 1700 + 100000, m0 + 5 + 1000], '한 번에 더하는 양에는 상한이 있다');
  console.log('  ok 출석 체크: 서버만 · 하루 한 번 · 칸이 맞을 때만 · 빠져도 이어서 · 일곱 칸 뒤 처음 칸 · 상한');
}
// 꾸미기 (2026-12-17): 서버만 · 자수정으로 사서 바로 쓴다 · 두 번 못 산다 · 모자라면 못 산다 · 칸은 셋뿐 · 직접 못 고친다 · 랭킹 줄에 실린다
{
  await as('postgres');
  const role1 = await one('select role from public.profiles where id = $1', [U[1]]);
  await db.query(`update public.profiles set gems = 100, gear = '{}', gears = '[]', role = 'player' where id = $1`, [U[1]]);
  const d0 = (await q('select gear, gears from public.profiles where id = $1', [U[2]]))[0];
  assert.deepEqual([d0.gear, d0.gears], [{}, []], '처음에는 아무것도 없다');
  await as('authenticated', U[1]);
  await fails(`select public.holdem_buy_gear('${U[1]}', 'cap', 'head', 0)`, /permission denied/);
  assert.equal((await db.query(`update public.profiles set gears = '["cowboy"]', gear = '{"head":"cowboy"}' where id = '${U[1]}'`)).affectedRows, 0, '꾸미기를 직접 고칠 수 없다 (RLS)');
  await as('postgres');
  await fails(`select public.holdem_buy_gear('${U[1]}', 'cap', 'head', 0)`, /forbidden/);
  await as('service_role');
  assert.equal(Number(await one(`select public.holdem_buy_gear('${U[1]}', 'cap', 'head', 15)`)), 85);
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', 'cap', 'head', 15)`), null, '이미 가진 꾸미기');
  assert.equal(Number(await one(`select public.holdem_buy_gear('${U[1]}', 'sun', 'face', 40)`)), 45);
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', 'cowboy', 'head', 150)`), null, '자수정이 모자라면 못 산다');
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', 'bow', 'tail', 20)`), null, '칸은 머리 · 얼굴 · 목뿐');
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', 'bow', null, 20)`), null);
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', '', 'neck', 20)`), null);
  assert.equal(await one(`select public.holdem_buy_gear('${U[1]}', 'bow', 'neck', -5)`), null, '값이 음수면 안 된다');
  assert.equal(Number(await one(`select public.holdem_buy_gear('${U[1]}', 'beanie', 'head', 20)`)), 25, '같은 칸의 새것을 사면 그것으로 바꿔 쓴다');
  const d1 = (await q('select gear, gears, gems from public.profiles where id = $1', [U[1]]))[0];
  assert.deepEqual([d1.gear, d1.gears, Number(d1.gems)], [{ head: 'beanie', face: 'sun' }, ['cap', 'sun', 'beanie'], 25]);
  assert.equal(await one(`select public.holdem_buy_gear('99999999-9999-4999-8999-999999999999', 'cap', 'head', 0)`), null, '없는 사람');
  // 랭킹 줄에 꾸미기가 실린다 (순위 · 골드 · 캐릭터는 그대로)
  const rk = await one(`select public.holdem_ranking('${U[1]}', 50)`);
  assert.ok(rk.top.length > 0 && rk.top.every((x) => x.gear && typeof x.gear === 'object' && 'skin' in x && 'rank' in x && 'gold' in x && 'name' in x));
  assert.deepEqual(rk.top.find((x) => x.id === U[1]).gear, { head: 'beanie', face: 'sun' });
  assert.ok(rk.me && Number(rk.me.rank) >= 1);
  await as('postgres');
  await db.query('update public.profiles set role = $2 where id = $1', [U[1], role1]);
  console.log('  ok 꾸미기: 서버만 · 사서 바로 쓰기 · 두 번 못 삼 · 모자라면 못 삼 · 칸은 셋 · 직접 못 고침 · 랭킹 줄에 실림');
}

// 계정 삭제: 서버가 계정(auth.users)을 지우면 프로필과 친구 · 선물 · 경기 기록 · 방 멤버가 외래 키로 함께 지워지고, 다른 사람의 것은 남는다
{
  await as('postgres');
  const X = '55555555-5555-4555-8555-555555555555';
  await q('insert into auth.users (id) values ($1)', [X]);
  await q("insert into public.profiles (id, username, nickname, login) values ($1, 'leaver', 'leaver', 'loginx')", [X]);
  const [lo, hi] = [X, U[0]].sort();
  await q("insert into public.friends (a, b, asker, status) values ($1, $2, $3, 'accepted')", [lo, hi, X]);
  await q('insert into public.gifts (from_id, to_id, amount) values ($1, $2, 100), ($2, $1, 200)', [X, U[1]]);
  await q('insert into public.games (user_id, hands) values ($1, 3), ($2, 4)', [X, U[2]]);
  const room = await one(`insert into public.rooms (state) values ('{}') returning id`);
  await q('insert into public.room_members (room_id, user_id) values ($1, $2), ($1, $3)', [room, X, U[3]]);
  const count = async (sql) => Number(await one(sql, [X]));
  const others = async () => [await one('select count(*) from public.games where user_id = $1', [U[2]]), await one('select count(*) from public.room_members where user_id = $1', [U[3]]), await one('select count(*) from public.gifts where from_id <> $1 and to_id <> $1', [X])].map(Number);
  const before = await others();
  await q('delete from auth.users where id = $1', [X]);
  assert.equal(await count('select count(*) from public.profiles where id = $1'), 0, '프로필');
  assert.equal(await count('select count(*) from public.friends where a = $1 or b = $1'), 0, '친구');
  assert.equal(await count('select count(*) from public.gifts where from_id = $1 or to_id = $1'), 0, '선물');
  assert.equal(await count('select count(*) from public.games where user_id = $1'), 0, '경기 기록');
  assert.equal(await count('select count(*) from public.room_members where user_id = $1'), 0, '방 멤버');
  assert.deepEqual(await others(), before, '다른 사람의 기록 · 자리 · 선물은 남는다');
  assert.equal(Number(await one('select count(*) from public.profiles')), U.length, '다른 프로필은 그대로');
}
console.log('  ok 계정 삭제: 계정을 지우면 프로필 · 친구 · 선물 · 경기 기록 · 방 멤버가 함께 지워진다');
console.log('DB 시험 통과');
await db.close();
