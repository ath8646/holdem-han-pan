// 온라인 연결(net-online.js)을 가짜 Supabase 위에서 돌려 본다: 방 채널의 종(Broadcast)이 울리면 바로 새 줄을 읽고,
// 종이 안 들리면 짧은 간격으로 직접 읽고, 내 패는 나에게만 오는 줄로 받아 서버에 따로 묻지 않는지 본다.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const mock = `
export const world = globalThis.__net = { rows: [], channels: [], selects: 0, removed: 0, subscribeOk: true };
export function isAuthRetryableFetchError() { return false; }
export function createClient() {
  const q = () => { const f = {}; const b = {
    select() { return b; }, eq(k, v) { f[k] = v; return b; }, gt(k, v) { f.gt = v; return b; }, order() { return b; }, limit() { world.selects++; return Promise.resolve({ data: world.rows.filter((r) => r.room_id === f.room_id && r.seq > f.gt && (!r.user_id || r.user_id === 'me')).sort((a, c) => a.seq - c.seq || a.id - c.id).map(({ seq, user_id, events }) => ({ seq, user_id, events })) }); },
  }; return b; };
  return {
    auth: { getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'me' } } } }), signOut: async () => {} },
    from: () => q(),
    channel(name) { const c = { name, on(type, f, cb) { c.type = type; c.event = f.event; c.cb = cb; return c; }, subscribe(cb) { c.status = cb; if (world.subscribeOk) setTimeout(() => cb('SUBSCRIBED'), 5); return c; } }; world.channels.push(c); return c; },
    removeChannel: async (c) => { world.removed++; c.gone = true; return 'ok'; },
  };
}`;
writeFileSync(root + 'test/.net-mock.mjs', mock);
const out = await build({ entryPoints: [root + 'src/client/net-online.js'], bundle: true, format: 'esm', write: false, alias: { '@supabase/supabase-js': root + 'test/.net-mock.mjs' }, logLevel: 'silent' });
writeFileSync(root + 'test/.net.bundle.mjs', out.outputFiles[0].text);
globalThis.window = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
const calls = [];
globalThis.fetch = async (url, init) => {
  const b = JSON.parse(init.body); calls.push(b.op);
  const j = b.op === 'match' ? { roomId: 'R1', queued: false, seq: 0, view: { you: 2, hand: null }, gold: 1 } : b.op === 'mine' ? { handNo: 1, cards: [7, 8] } : b.op === 'tick' ? { ok: true } : b.op === 'sync' ? (globalThis.__sync || { seq: 0, view: { you: 2 } }) : {};
  return new Response(JSON.stringify(j), { status: j.error ? 404 : 200 });
};
const { createOnline } = await import(root + 'test/.net.bundle.mjs');
const world = globalThis.__net;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let id = 0;
const add = (seq, events, user_id = null) => world.rows.push({ id: ++id, room_id: 'R1', seq, user_id, events });

const got = [];
const conn = createOnline({ url: 'http://x', key: 'k' }, { flush() {} });
conn.on((ev) => got.push(...ev));
await conn.match(1000, { league: 0 });
await wait(30);
const ch = world.channels.at(-1);
assert.equal(ch.name, 'room-R1', '방 채널 이름은 서버의 종과 같다');
assert.equal(ch.type, 'broadcast'); assert.equal(ch.event, 'seq');

// 종이 울리면 바로 읽는다 (다음 정기 읽기를 기다리지 않는다)
add(1, [{ t: 'hand', handNo: 1 }]);
add(2, [{ t: 'hole', hand: 1, cards: [7, 8] }], 'me'); // 내 패는 판 시작과 같이 나에게만 오는 줄로
add(2, [{ t: 'deal', order: [0, 2, 4] }, { t: 'turn', seat: 0 }]);
const t0 = Date.now();
ch.cb({ payload: { seq: 2 } });
for (let i = 0; i < 50 && got.length < 3; i++) await wait(5);
assert.ok(Date.now() - t0 < 200, '종을 듣고 바로 읽는다: ' + (Date.now() - t0) + 'ms');
assert.deepEqual(got.map((e) => e.t), ['hand', 'deal', 'turn']);
assert.deepEqual(got[1].mine, [7, 8], '내 패가 판 시작과 같이 왔다');
assert.ok(!calls.includes('mine'), '내 패를 받으려고 서버에 따로 묻지 않는다');

// 같은 종이 여러 번 울려도 한 번에 하나씩 읽고, 같은 줄을 두 번 내보내지 않는다
add(3, [{ t: 'act', seat: 0, kind: 'fold' }]);
const s0 = world.selects;
for (let k = 0; k < 6; k++) ch.cb({ payload: { seq: 3 } });
await wait(40);
assert.equal(got.filter((e) => e.t === 'act').length, 1, '같은 줄은 한 번만');
assert.ok(world.selects - s0 <= 3, '종이 몰려도 읽기는 몇 번만: ' + (world.selects - s0));
// 가짜 종(이미 받은 번호)은 읽지 않는다
const s1 = world.selects; ch.cb({ payload: { seq: 1 } }); await wait(20);
assert.equal(world.selects, s1, '이미 받은 번호의 종은 무시');

// 패가 나에게만 오는 줄로 안 왔으면(옛 서버 등) 그때만 서버에 묻는다
add(4, [{ t: 'hand', handNo: 2 }, { t: 'deal', order: [0, 2, 4] }]);
ch.cb({ payload: { seq: 4 } }); await wait(40);
assert.ok(calls.includes('mine'), '패가 없으면 서버에 묻는다');
// 이번 판에 들어가 있지 않으면(판 도중에 앉아 지켜보는 중) 묻지 않는다
const m0 = calls.filter((c) => c === 'mine').length;
add(5, [{ t: 'hand', handNo: 3 }, { t: 'deal', order: [0, 4] }]);
ch.cb({ payload: { seq: 5 } }); await wait(40);
assert.equal(calls.filter((c) => c === 'mine').length, m0, '내 자리가 판에 없으면 묻지 않는다');
console.log('  ok 종이 울리면 바로 읽기 · 몰린 종은 한 번에 · 가짜 종 무시 · 내 패는 나에게만 오는 줄로');

// 종이 빠지면(새 줄이 종 없이 와 있으면) 짧은 간격으로 직접 읽는다
await wait(3200); // 종이 들리는 동안은 3초마다 읽는다
add(6, [{ t: 'act', seat: 4, kind: 'call' }]);
const tA = Date.now();
for (let i = 0; i < 400 && !got.some((e) => e.t === 'act' && e.seat === 4); i++) await wait(10);
assert.ok(got.some((e) => e.t === 'act' && e.seat === 4), '종이 없어도 정기 읽기로 받는다');
add(7, [{ t: 'act', seat: 0, kind: 'check' }]);
const tB = Date.now();
for (let i = 0; i < 200 && !got.some((e) => e.t === 'act' && e.kind === 'check'); i++) await wait(10);
assert.ok(Date.now() - tB < 1100, '종이 빠진 뒤로는 짧은 간격으로 읽는다: ' + (Date.now() - tB) + 'ms');
console.log('  ok 종이 빠지면 짧은 간격으로 직접 읽기');

// 채널이 끊기면 다시 듣는다
const n0 = world.channels.length;
ch.status('CHANNEL_ERROR');
await wait(2300);
assert.ok(world.channels.length > n0 && world.channels.at(-1).name === 'room-R1', '끊기면 다시 연다');
assert.ok(ch.gone, '끊긴 채널은 닫는다');
// 나가면 채널을 닫고 더 읽지 않는다
await conn.leave();
const s2 = world.selects; await wait(1600);
assert.equal(world.selects, s2, '나간 뒤에는 읽지 않는다');
assert.ok(world.channels.at(-1).gone, '나가면 채널을 닫는다');
// 같은 방에 바로 다시 들어와도 새 채널로 듣는다 (닫히는 채널을 돌려받지 않게)
await conn.match(1000, { league: 0 });
await wait(40);
assert.ok(!world.channels.at(-1).gone && world.channels.at(-1).name === 'room-R1', '다시 들어오면 새 채널');
await conn.leave();
console.log('  ok 끊기면 다시 듣기 · 나가면 닫기 · 같은 방에 다시 들어와도 새 채널');

// 자리를 비운 사이 내보내졌으면 (한 턴을 흘려보냈거나 방이 닫혔다): 다시 맞출 때 화면에 알려 홈으로 돌아가게 한다 (2026-12-17)
{
  const seen = [], flushed = [];
  const c2 = createOnline({ url: 'http://x', key: 'k' }, { flush() { flushed.push(1); } });
  c2.on((ev) => seen.push(...ev));
  await c2.match(1000, { league: 0 });
  await wait(80);
  seen.length = 0; // 앞 시험이 남긴 줄은 읽고 지나간다
  await c2.resync();
  assert.deepEqual(seen.map((e) => e.t), ['sync'], '자리가 그대로면 지금 테이블로 맞춘다');
  seen.length = 0; flushed.length = 0;
  globalThis.__sync = { seq: 9, queued: true, gone: true, view: null };
  await c2.resync();
  assert.deepEqual(seen, [{ t: 'kick', gone: true }], '자리가 없으면 그렇게 알린다 (줄을 선 것으로 착각해 멈춰 있지 않는다)');
  assert.equal(flushed.length, 1, '밀려 있던 장면은 치운다');
  seen.length = 0;
  globalThis.__sync = { error: 'no_room' };
  await c2.resync();
  assert.deepEqual(seen, [{ t: 'kick', gone: true }], '방이 닫혔어도 같다');
  seen.length = 0;
  globalThis.__sync = { seq: 9, queued: true, view: null }; // 줄을 서 있다: 알리지 않고 기다린다
  await c2.resync();
  assert.deepEqual(seen, []);
  globalThis.__sync = null;
  await c2.leave();
  console.log('  ok 다시 맞출 때 자리가 없거나 방이 닫혔으면 알린다 · 줄을 서 있으면 기다린다');
}
console.log('net tests passed');
process.exit(0);
