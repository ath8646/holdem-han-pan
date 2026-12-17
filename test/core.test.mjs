import assert from 'node:assert/strict';
import * as E from '../src/core/engine.js';
import * as R from '../src/core/room.js';
import { STYLES, preflopPct, decide, recall, trust, MEM_SEEN } from '../src/core/bots.js';
import { LEAGUES, rankFor, RANKS, gemsFor, GEM_REWARDS, FIRST_WIN_GEMS, winGems, WIN_GEMS_MAX } from '../src/core/leagues.js';
const GOLDL = LEAGUES.slice(0, RANKS);
import { SKINS, DECKS, SHOP_DECKS, ownedDecks, canWearDeck, forSale } from '../src/core/skins.js';
import { GEAR, SLOTS, gearOf, gearIn, wornGear, ownedGear, botGear } from '../src/core/gear.js';
import { avatar, GEAR_ART } from '../src/client/avatars.js';
import { BOT_NAMES, pickBotName, suggestNick } from '../src/core/names.js';
import { NICK_RE, normNick, newRecovery, normRecovery, showRecovery } from '../src/core/social.js';
import { splitPots, paidAdd, potNames, potTags, topWinner, josa } from '../src/core/pots.js';

const C = (s) => s.trim().split(/\s+/).map((x) => (E.RANKS.indexOf(x[0]) << 2) | 'shdc'.indexOf(x[1]));
const cat = (s) => E.decode(E.evaluate(C(s))).cat;
let n = 0;
const ok = (name) => { n++; console.log('  ok', name); };

// 1. 족보
assert.equal(E.handName(E.evaluate(C('As Ks Qs Js Ts 2d 3c'))), '로열 플러시');
assert.equal(cat('9h 8h 7h 6h 5h As Ad'), 8);
assert.equal(cat('5h 4h 3h 2h Ah Ks Kd'), 8);
assert.equal(E.decode(E.evaluate(C('5h 4h 3h 2h Ah Ks Kd'))).t[0], 5);
assert.equal(cat('9h 9s 9d 9c 5h As Ad'), 7);
assert.equal(cat('9h 9s 9d 5c 5h As Ad'), 6);
assert.deepEqual(E.decode(E.evaluate(C('9h 9s 9d 5c 5h As Ad'))).t.slice(0, 2), [9, 14]);
assert.deepEqual(E.decode(E.evaluate(C('9h 9s 9d Ac 5h As Ad'))).t.slice(0, 2), [14, 9]);
assert.equal(cat('2h 9h Kh 5h Jh As Ad'), 5);
assert.equal(cat('2h 3s 4d 5c Ah Ks Kd'), 4);
assert.equal(cat('Th Js Qd Kc Ah 2s 2d'), 4);
assert.equal(cat('Th Ts Td Kc Ah 2s 3d'), 3);
assert.equal(cat('Th Ts Kd Kc Ah 2s 2d'), 2);
assert.deepEqual(E.decode(E.evaluate(C('Th Ts Kd Kc Ah 2s 2d'))).t.slice(0, 3), [13, 10, 14]);
assert.equal(cat('Th Ts 4d Kc Ah 2s 3d'), 1);
assert.equal(cat('Th 8s 4d Kc Ah 2s 3d'), 0);
assert.ok(E.evaluate(C('As Ad Kh Qc 7s 3d 2c')) > E.evaluate(C('As Ad Kh Jc 7s 3d 2c')));
assert.equal(E.evaluate(C('As Kd Qh Jc Ts 3d 2c')), E.evaluate(C('Ah Kc Qd Js Th 4d 4c')));
assert.deepEqual(E.best5(C('5h 4h 3h 2h Ah Ks Kd'), E.evaluate(C('5h 4h 3h 2h Ah Ks Kd'))).sort(), C('5h 4h 3h 2h Ah').sort());
assert.equal(E.best5(C('Th Ts Kd Kc Ah 2s 2d'), E.evaluate(C('Th Ts Kd Kc Ah 2s 2d'))).length, 5);
ok('족보 기본');

// 2. 7장 판정을 "5장 21가지 전부 따져 보기"와 비교
function eval5(cs) {
  const r = cs.map(E.rankOf).sort((a, b) => b - a);
  const flush = cs.every((c) => E.suitOf(c) === E.suitOf(cs[0]));
  const uniq = [...new Set(r)];
  let sh = 0;
  if (uniq.length === 5) { if (r[0] - r[4] === 4) sh = r[0]; else if (r[0] === 14 && r[1] === 5) sh = 5; }
  const cnt = {}; for (const x of r) cnt[x] = (cnt[x] || 0) + 1;
  const g = Object.entries(cnt).map(([k, v]) => [v, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const P = [1, 15, 225, 3375, 50625, 759375];
  const pk = (c, t) => c * P[5] + t.reduce((s, v, i) => s + v * P[4 - i], 0);
  if (flush && sh) return pk(8, [sh]);
  if (g[0][0] === 4) return pk(7, [g[0][1], g[1][1]]);
  if (g[0][0] === 3 && g[1][0] === 2) return pk(6, [g[0][1], g[1][1]]);
  if (flush) return pk(5, r);
  if (sh) return pk(4, [sh]);
  if (g[0][0] === 3) return pk(3, [g[0][1], g[1][1], g[2][1]]);
  if (g[0][0] === 2 && g[1][0] === 2) return pk(2, [g[0][1], g[1][1], g[2][1]]);
  if (g[0][0] === 2) return pk(1, [g[0][1], g[1][1], g[2][1], g[3][1]]);
  return pk(0, r);
}
{
  const rng = E.rng32(7);
  for (let it = 0; it < 60000; it++) {
    const d = E.shuffle(E.newDeck(), rng).slice(0, 7);
    let best = 0;
    for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) { const s = eval5(d.filter((_, i) => i !== a && i !== b)); if (s > best) best = s; }
    const got = E.evaluate(d);
    assert.equal(got, best, 'mismatch ' + d);
    const b5 = E.best5(d, got);
    assert.equal(b5.length, 5); assert.equal(eval5(b5), got);
  }
  ok('7장 판정 = 21가지 전수 비교 (60,000판)');
}

// 3. 사이드팟
const deckFor = (pops) => C(pops).reverse();
{
  // 자리 0(버튼, 100) 1(SB, 300) 2(BB, 1000). 딜 순서 1,2,0
  const deck = deckFor('Kh Qh Ah  Kd Qd Ad  2c  7s 8d 2h  3c  9c  4c  3s');
  const { hand: h, events } = E.startHand({ n: 3, seats: [{ seat: 0, stack: 100 }, { seat: 1, stack: 300 }, { seat: 2, stack: 1000 }], button: -1, sb: 25, bb: 50, unit: 25, handNo: 1 }, null, deck);
  assert.equal(h.button, 0); assert.equal(h.toAct, 0);
  E.act(h, { type: 'raise', to: 100 });
  E.act(h, { type: 'raise', to: 300 });
  const ev = E.act(h, { type: 'call' });
  assert.ok(h.done);
  const aw = ev.find((e) => e.t === 'award');
  assert.equal(aw.pots.length, 2);
  assert.deepEqual(aw.pots.map((p) => p.amount), [300, 400]);
  assert.deepEqual(h.players.map((p) => p.stack), [300, 400, 700]);
  assert.ok(ev.some((e) => e.t === 'reveal'));
  ok('사이드팟 (올인 셋)');
}
{
  // 스플릿 + 남는 칩: SB 폴드, 나머지 둘이 보드로 비김
  const deck = deckFor('2c 3d 4h  7c 8d 9h  5c  As Ks Qs  5d  Js  5h  Ts');
  const { hand: h } = E.startHand({ n: 3, seats: [{ seat: 0, stack: 500 }, { seat: 1, stack: 500 }, { seat: 2, stack: 500 }], button: -1, sb: 25, bb: 50, unit: 25, handNo: 1 }, null, deck);
  E.act(h, { type: 'call' }); E.act(h, { type: 'fold' }); E.act(h, { type: 'check' });
  let ev;
  for (let i = 0; i < 6 && !h.done; i++) ev = E.act(h, { type: 'check' });
  assert.ok(h.done);
  const aw = ev.find((e) => e.t === 'award');
  assert.equal(aw.pots[0].amount, 125);
  assert.deepEqual(h.players.map((p) => p.stack), [500, 475, 525]); // 남는 칩은 버튼 왼쪽에서 가장 가까운 승자에게
  ok('스플릿과 남는 칩');
}
{
  // 덜 찬 올인은 다시 올릴 권리를 열지 않는다
  const { hand: h } = E.startHand({ n: 4, seats: [{ seat: 0, stack: 1000 }, { seat: 1, stack: 200 }, { seat: 2, stack: 1000 }, { seat: 3, stack: 1000 }], button: -1, sb: 25, bb: 50, unit: 25, handNo: 1 }, E.rng32(3));
  assert.equal(h.toAct, 3);
  E.act(h, { type: 'raise', to: 150 });
  E.act(h, { type: 'call' });
  E.act(h, { type: 'raise', to: 200 });
  E.act(h, { type: 'fold' });
  assert.equal(h.toAct, 3);
  let L = E.legal(h);
  assert.equal(L.canRaise, false); assert.equal(L.toCall, 50);
  E.act(h, { type: 'raise', to: 600 }); // 콜로 바뀌어야 한다
  assert.equal(h.players[3].bet + h.players[3].total - h.players[3].bet, 200);
  ok('덜 찬 올인 뒤 재레이즈 금지');
}
{
  // 숏 BB: 남은 한 명은 받을 게 없으면 바로 진행, 남는 칩은 돌려받는다
  const { hand: h, events } = E.startHand({ n: 2, seats: [{ seat: 0, stack: 1000 }, { seat: 1, stack: 10 }], button: -1, sb: 25, bb: 50, unit: 5, handNo: 1 }, E.rng32(5));
  assert.ok(h.done);
  assert.ok(events.some((e) => e.t === 'refund' && e.amount === 15));
  assert.equal(h.players[0].stack + h.players[1].stack, 1010);
  ok('숏 블라인드 자동 진행');
}
{
  // 체크가 공짜일 때: 그냥 접기(시간 초과·나가는 사람·AI)는 체크로 바뀌고, 사람이 카드를 던진 접기(muck)는 그대로 접힌다
  const toOption = () => {
    const { hand: h } = E.startHand({ n: 3, seats: [0, 1, 2].map((seat) => ({ seat, stack: 1000 })), button: -1, sb: 25, bb: 50, unit: 25, handNo: 1 }, E.rng32(9));
    for (let i = 0; i < 5 && !E.legal(h).canCheck; i++) E.act(h, { type: 'call' });
    assert.ok(E.legal(h).canCheck);
    return h;
  };
  let h = toOption(), seat = h.toAct;
  assert.equal(E.act(h, { type: 'fold' })[0].kind, 'check'); assert.ok(!h.players[seat].folded);
  h = toOption(); seat = h.toAct;
  assert.equal(E.act(h, { type: 'fold', muck: 'yes' })[0].kind, 'check'); // true 만 인정한다
  h = toOption(); seat = h.toAct;
  assert.equal(E.act(h, { type: 'fold', muck: true })[0].kind, 'fold'); assert.ok(h.players[seat].folded);
  ok('체크가 공짜일 때 접기: 그냥은 체크, 카드를 던지면(muck) 접기');
}

// 4. 방 단위 무작위 대전: 사람(무작위 행동) + AI. 칩 총량·규칙·종료를 매 순간 확인한다.
{
  const rng = E.rng32(99);
  let bank = 0, injected = 0, hands = 0, acts = 0, names = 0;
  const room = R.createRoom('t');
  const gold = { a: 120000, b: 120000, c: 120000 };
  const BUY = R.RULES.minBuy;
  const total = () => room.seats.reduce((s, x) => s + (x ? x.stack : 0), 0) + room.queue.reduce((s, q) => s + q.stack, 0);
  const ctx = { rng, name: () => 'bot' + (++names) };
  const credit = (cs) => { for (const c of cs) { gold[c.uid] += c.amount; } };
  const sitIn = (uid) => {
    if (gold[uid] < BUY) gold[uid] += BUY * 10;
    const before = room.seats.map((s) => (s ? s.stack : 0));
    const r = R.join(room, { uid, name: uid, stack: BUY });
    if (r && !r.already) {
      gold[uid] -= BUY;
      for (const e of r.events) if (e.t === 'leave') botOut += before[e.seat];
    }
  };
  let botOut = 0;
  const botTotal = () => room.seats.reduce((s, x) => s + (x && x.bot ? x.stack : 0), 0);
  sitIn('a');
  const stat = STYLES.map(() => ({ h: 0, vpip: 0, pfr: 0 }));
  for (let loop = 0; loop < 2500; loop++) {
    const b0 = botTotal();
    const h0 = total();
    const m = R.maintain(room, ctx);
    credit(m.credits);
    // 봇 보충/신규 봇으로 늘어난 칩은 따로 센다
    injected += total() + m.credits.reduce((s, c) => s + c.amount, 0) - h0;
    if (m.dead) { sitIn('a'); continue; }
    for (const u of ['b', 'c']) if (R.seatOf(room, u) < 0 && rng() < 0.2) sitIn(u);
    for (const u of ['a', 'b', 'c']) { const i = R.seatOf(room, u); if (i >= 0 && room.seats[i].stack < room.bb && gold[u] >= BUY) { const r = R.setStack(room, u, BUY); if (r) gold[u] -= r.delta; } }
    const before = total();
    let ev = R.begin(room, rng);
    if (!ev.length) continue;
    hands++;
    const h = room.hand;
    const startSum = h.players.reduce((s, p) => s + p.stack + p.total, 0);
    const masked = R.mask(ev, 0, null);
    assert.ok(!JSON.stringify(masked).includes('holes'));
    let sawRaise = false;
    const vp = new Set(), pr = new Set();
    for (let k = 0; R.active(room); k++) {
      assert.ok(k < 400, 'hand does not end');
      const seat = R.toAct(room), s = room.seats[seat], L = E.legal(h);
      assert.ok(L.toCall >= 0 && L.toCall <= h.players[seat].stack);
      assert.ok(L.minTo <= L.maxTo);
      let a;
      if (R.autoSeat(room) >= 0) a = R.botAction(room, seat, rng, { iters: 30 });
      else {
        const x = rng();
        a = x < 0.25 ? { type: 'fold' } : x < 0.7 ? { type: 'call' } : { type: 'raise', to: L.minTo + Math.floor(rng() * 8) * room.bb * (rng() < 0.2 ? 20 : 1) };
        if (rng() < 0.01) R.leave(room, s.uid);
        if (rng() < 0.02) { ev = R.timeout(room); acts++; continue; }
      }
      if (h.street === 0 && s && s.bot) { if (a.type === 'call' || a.type === 'raise') vp.add(seat); if (a.type === 'raise') pr.add(seat); }
      ev = R.action(room, seat, a); acts++;
      assert.ok(ev, 'action rejected');
      if (ev[0].kind === 'raise' || ev[0].kind === 'bet') assert.equal(R.mask(ev, -1, null)[0].kind, ev[0].kind, '레이즈 이벤트가 가려지면 안 된다');
      const sum = h.players.reduce((t, p) => t + p.stack + p.bet, 0) + h.pot;
      assert.equal(sum, startSum, 'chips leaked mid-hand');
      for (const p of h.players) { assert.ok(p.stack >= 0 && p.bet >= 0); assert.equal(p.stack % room.unit, 0); }
      if (!h.done) assert.equal(ev[ev.length - 1].t, 'turn');
    }
    h.players.forEach((p) => { const s = room.seats[p.seat]; if (p.inHand && s && s.bot) { const st = stat[s.style]; st.h++; if (vp.has(p.seat)) st.vpip++; if (pr.has(p.seat)) st.pfr++; } });
    // 판 도중에 나간 사람의 칩은 hand 안에 남아 있다가 자리 제거와 함께 빠진다
    const gone = h.players.reduce((s, p) => s + (p.inHand && !room.seats[p.seat] ? p.stack : 0), 0);
    assert.equal(total() + gone, before, 'chips changed across a hand');
    bank += gone;
    const sm = R.summarize(h, ev);
    assert.equal(Object.values(sm).reduce((s, x) => s + x.net, 0), 0);
  }
  console.log('   ', hands, 'hands,', acts, 'actions; AI 참여율/레이즈율:', STYLES.map((s, i) => `${s.key} ${(100 * stat[i].vpip / stat[i].h).toFixed(0)}/${(100 * stat[i].pfr / stat[i].h).toFixed(0)}`).join('  '));
  ok('무작위 대전: 칩 보존·규칙·종료');
}

// 5. AI 끼리만: 성향별 성적 (참고용)
{
  const rng = E.rng32(5);
  const room = R.createRoom('b');
  const DEEP = room.bb * 100;
  STYLES.forEach((s, i) => R.addBot(room, s.key, i, DEEP));
  R.addBot(room, 'tag2', 1, DEEP);
  const net = [0, 0, 0, 0, 0, 0];
  let sd = 0, hands = 0;
  for (let i = 0; i < 4000; i++) {
    room.seats.forEach((s) => { s.stack = DEEP; });
    room.hand = null;
    let ev = R.begin(room, rng); hands++;
    while (R.active(room)) { const seat = R.toAct(room); ev = R.action(room, seat, R.botAction(room, seat, rng, { iters: 60 })); }
    if (ev.some((e) => e.t === 'showdown')) sd++;
    room.seats.forEach((s, k) => { net[k] += s.stack - DEEP; });
  }
  console.log('    쇼다운 비율', (100 * sd / hands).toFixed(0) + '%', '· 100판당 BB:', room.seats.map((s, k) => `${s.name} ${(net[k] / room.bb / hands * 100).toFixed(1)}`).join('  '));
  assert.equal(net.reduce((a, b) => a + b, 0), 0);
  assert.ok(preflopPct(C('As Ad')) === 1 && preflopPct(C('7s 2d')) < 0.05);
  ok('AI 대전');
}

// 6. 리그: 칩 값·바이인이 리그마다 커지고, AI 는 리그가 올라가도 조금씩만 나아진다
{
  assert.deepEqual(GOLDL.map((l) => l.unit), [10, 50, 100, 500, 1000, 5000, 10000, 50000]);
  assert.deepEqual(GOLDL.map((l) => l.name).slice(-3), ['마스터', '그랜드마스터', '챌린저'], '마스터 위에 두 리그');
  // 리그는 여덟 개뿐이다 (자수정 리그는 뺐다)
  assert.deepEqual([RANKS, LEAGUES.length], [8, 8]);
  assert.ok(LEAGUES.every((l) => !l.gem));
  // 리그에 처음 오를 때 받는 자수정: 브론즈 0 … 챌린저 800, 이미 받은 리그 다음부터만
  assert.deepEqual(GEM_REWARDS, [0, 50, 80, 120, 200, 300, 500, 800]);
  assert.deepEqual([gemsFor(0, 0), gemsFor(0, 1), gemsFor(0, 7), gemsFor(3, 5), gemsFor(5, 3), gemsFor(7, 7)], [0, 50, 2050, 500, 0, 0]);
  assert.equal(FIRST_WIN_GEMS, 20, '하루 첫 승리에 자수정 20개');
  assert.deepEqual([R.RULES.unit, R.RULES.sb, R.RULES.bb, R.RULES.minBuy, R.RULES.maxBuy], [10, 10, 20, 500, 2000]);
  assert.deepEqual([R.RULES.startGold, R.RULES.freeGold, R.RULES.freeMax], [10000, 500, 3]);
  assert.ok(R.RULES.freeGold >= LEAGUES[0].minBuy, '무료 골드 한 번이면 브론즈에 앉을 수 있다');
  LEAGUES.forEach((l) => assert.ok(l.minBuy % l.unit === 0 && l.maxBuy % l.unit === 0 && l.maxBuy > l.minBuy));
  GOLDL.forEach((l, i) => {
    if (i) { assert.ok(l.maxBuy / l.bb > GOLDL[i - 1].maxBuy / GOLDL[i - 1].bb, '위 리그일수록 블라인드 대비로도 더 많이 가져간다'); assert.ok(l.entry > GOLDL[i - 1].maxBuy); assert.ok(l.bot.noise < GOLDL[i - 1].bot.noise); }
  });
  assert.deepEqual([rankFor(0, 0), rankFor(29999, 0), rankFor(30000, 0), rankFor(29999999, 0), rankFor(5e9, 0), rankFor(0, 3)], [0, 0, 1, 6, 7, 3], '골드로 열리고, 열린 리그는 닫히지 않는다');
  assert.ok(GOLDL.every((l, i) => !i || l.unit / GOLDL[i - 1].unit <= 5), '리그 사이에 칩 값이 다섯 배 넘게 뛰지 않는다');
  // AI 세기는 구조로 정한다: 위 리그일수록 엉뚱한 수(noise)가 줄고, 막 따라가거나 막 지르는 성향(bear·fire)의 비중이 줄고, 계산이 꼼꼼해진다
  const weak = (l) => (l.bot.w[3] + l.bot.w[4]) / l.bot.w.reduce((a, b) => a + b, 0);
  GOLDL.forEach((l, i) => { if (i) { assert.ok(weak(l) <= weak(GOLDL[i - 1]) && l.bot.iters >= GOLDL[i - 1].bot.iters); } });
  assert.ok(weak(LEAGUES[0]) - weak(LEAGUES[5]) > 0.2, '리그 사이의 차이가 느껴져야 한다');
  // 판으로도 확인한다. 기준 플레이어(tag 성향, 실수 없음) 한 명이 리그 AI 다섯과 친다. 200판마다 AI 를 새로 뽑는다.
  const vs = (lg, play, N, seed) => {
    const rng = E.rng32(seed);
    let net = 0, room;
    for (let i = 0; i < N; i++) {
      if (i % 200 === 0) { room = R.createRoom('lg', { league: lg }); R.join(room, { uid: 'h', name: 'h', stack: room.bb * 100 }); R.maintain(room, { rng, name: () => 'b' }); }
      room.seats.forEach((x) => { x.stack = room.bb * 100; });
      room.hand = null;
      R.begin(room, rng);
      while (R.active(room)) { const seat = R.toAct(room); R.action(room, seat, room.seats[seat].bot ? R.botAction(room, seat, rng, { iters: 40 }) : play(room.hand, seat, E.legal(room.hand), rng)); }
      net += room.seats[R.seatOf(room, 'h')].stack - room.bb * 100;
    }
    return (net / room.bb / N) * 100;
  };
  {
    const room = R.createRoom('lg5', { league: 5 });
    assert.equal(room.league, 5); assert.equal(room.unit, LEAGUES[5].unit);
    R.join(room, { uid: 'h', name: 'h', stack: room.bb * 100 });
    R.maintain(room, { rng: E.rng32(3), name: () => 'b' });
    assert.ok(room.seats.every((x) => x && x.stack % room.unit === 0 && (x.uid || (x.stack >= room.botBuy * 0.69 && x.stack <= room.botBuy * 1.31))));
  }
  // 멍청하지 않다: 무조건 따라가기·무조건 올리기 같은 뻔한 전략은 가장 낮은 리그에서도 크게 진다
  const station = vs(0, (h, s, L) => (L.canCheck ? { type: 'check' } : { type: 'call' }), 3000, 21);
  const raiser = vs(0, (h, s, L) => (L.canRaise ? { type: 'raise', to: Math.min(L.maxTo, L.minTo + h.bb * 2) } : L.canCheck ? { type: 'check' } : { type: 'call' }), 3000, 22);
  // 너무 세지 않다: 가장 높은 리그에서도 탄탄한 플레이어가 크게 지지 않는다 (마스터 AI 는 실력 있는 취미 플레이어 수준)
  const solid = vs(5, (h, s, L, rng) => decide(h, s, STYLES[1], rng, { iters: 40 }), 6000, 23);
  console.log('    브론즈에서 100판당 BB: 무조건 콜', station.toFixed(0), '· 무조건 레이즈', raiser.toFixed(0), '/ 마스터에서 탄탄한 플레이어', solid.toFixed(0));
  assert.ok(station < -300 && raiser < -300, '뻔한 전략에 지면 안 된다');
  assert.ok(solid > -30, '마스터 AI 가 너무 세면 안 된다');
  ok('리그: 칩 값·바이인·승급 / AI 는 보통 사람 수준에서 조금씩 단단해짐');
}

// 7. 캐릭터와 세트는 모습만 바꾼다: 가장 비싼 캐릭터에 가장 비싼 세트를 껴도 시작 패는 같고, 카드는 한 장도 늘거나 겹치지 않는다
{
  const rng = E.rng32(21);
  const room = R.createRoom('look');
  R.join(room, { uid: 'rich', name: 'rich', skin: 'robot', set: 'gun', stack: 20000 });
  R.join(room, { uid: 'plain', name: 'plain', skin: 'potato', stack: 20000 });
  R.addBot(room, 'bot', 1, 20000, 'robot', 'phoenix');
  const sum = [0, 0, 0];
  const N = 40000;
  for (let i = 0; i < N; i++) {
    room.seats.forEach((x) => { if (x) x.stack = 20000; });
    room.hand = null;
    const ev = R.begin(room, rng), h = room.hand, deal = ev.find((e) => e.t === 'deal');
    const all = h.deck.concat(...h.players.filter((p) => p.inHand).map((p) => p.hole));
    assert.equal(all.length, 52); assert.equal(new Set(all).size, 52);
    deal.order.forEach((seat, k) => { assert.deepEqual(deal.holes[k], h.players[seat].hole); sum[seat] += preflopPct(h.players[seat].hole); });
  }
  const avg = sum.map((x) => x / N);
  console.log('    시작 패 평균 순위(0~1): 로봇+리볼버', avg[0].toFixed(4), '· 감자+기본', avg[1].toFixed(4), '· AI', avg[2].toFixed(4));
  assert.ok(Math.abs(avg[0] - avg[1]) < 0.006 && Math.abs(avg[2] - avg[1]) < 0.006, '캐릭터·세트가 패에 닿으면 안 된다');
  assert.ok(SKINS.every((k) => !('luck' in k)) && DECKS.every((d) => !('luck' in d)), '운 값이 남아 있으면 안 된다');
  ok('캐릭터·세트는 모습만: 시작 패가 같고 카드 52장 그대로');
}

// 8. 경기 기록: 앉아 있는 동안 가져온 칩과 돌려받은 칩으로 결과를 낸다
{
  const rng = E.rng32(31);
  const room = R.createRoom('g', { code: 'ABCDEF' });
  R.join(room, { uid: 'u', name: 'u', stack: 10000, at: 1234 });
  R.maintain(room, { rng, name: () => 'b' });
  let hands = 0;
  for (let i = 0; i < 30; i++) {
    room.hand = null;
    if (room.seats[0].stack < room.bb) { const r = R.setStack(room, 'u', 8000); assert.ok(r); }
    if (!R.begin(room, rng).length) break;
    hands++;
    while (R.active(room)) { const seat = R.toAct(room); R.action(room, seat, room.seats[seat].bot ? R.botAction(room, seat, rng, { iters: 30 }) : { type: rng() < 0.3 ? 'fold' : 'call' }); }
  }
  const s = room.seats[0], stack = s.stack, sess = { ...s.sess };
  const out = R.leave(room, 'u');
  assert.equal(out.credit, stack);
  assert.deepEqual([out.game.uid, out.game.league, out.game.friends, out.game.at, out.game.hands], ['u', 0, true, 1234, hands]);
  assert.equal(out.game.net, stack + sess.back - sess.buy);
  assert.ok(out.game.wins <= hands && out.game.big >= 0);
  ok('경기 기록: 판 수·결과·가장 큰 팟');
}
// 9. 세트: 그 사람이 낀 세트가 자리 정보·입장 알림·현재 상태에 실려 모두에게 간다. AI 도 가끔 세트를 낀다.
{
  const rng = E.rng32(41);
  const room = R.createRoom('s');
  const j = R.join(room, { uid: 'u', name: 'u', skin: 'cat', set: 'hole', stack: 10000 });
  assert.equal(j.events.find((e) => e.t === 'join').set, 'hole');
  assert.equal(R.join(R.createRoom('s2'), { uid: 'v', name: 'v', stack: 10000 }).events[0].set, 'classic', '세트가 없으면 기본');
  const sets = {};
  for (let i = 0; i < 60; i++) {
    const rm = R.createRoom('b' + i);
    R.join(rm, { uid: 'u', name: 'u', set: 'crane', stack: 10000 });
    R.maintain(rm, { rng, name: () => 'b' });
    const v = R.view(rm, 0);
    assert.equal(v.seats[0].set, 'crane');
    for (const x of v.seats.slice(1)) { assert.ok(DECKS.some((d) => d.id === x.set)); sets[x.set] = (sets[x.set] || 0) + 1; }
  }
  const total = Object.values(sets).reduce((a, b) => a + b, 0);
  assert.ok(sets.classic / total > 0.7 && sets.classic / total < 0.9, '브론즈의 AI 는 다섯에 하나쯤 세트를 낀다: ' + JSON.stringify(sets));
  assert.ok(Object.keys(sets).every((id) => ['classic', 'crane', 'frost', 'cherry', 'lg_bronze'].includes(id)), '브론즈에서는 종이학·눈꽃·체리와 브론즈 세트만: ' + JSON.stringify(sets));
  // 리그가 높을수록 자주 끼고, 그 리그에서 살 만한 세트만 낀다. 막 손이 닿은 가장 비싼 세트는 드물다.
  // 리그 세트는 그 리그(가끔 한 칸 아래)의 것만 낀다.
  const cap = ['cherry', 'firefly', 'bolt', 'gear', 'engrave', 'najeon', 'skull', 'jogakbo'];
  let prev = 0;
  for (let lg = 0; lg < RANKS; lg++) {
    const cnt = {}, N = 4000;
    for (let i = 0; i < N; i++) { const id = R.botSet(lg, rng); cnt[id] = (cnt[id] || 0) + 1; }
    const worn = 1 - (cnt.classic || 0) / N, top = SHOP_DECKS.indexOf(cap[lg]);
    const okId = (id) => { if (id === 'classic') return true; const d = DECKS.find((x) => x.id === id); return d.league != null ? d.league === lg || d.league === lg - 1 : SHOP_DECKS.indexOf(id) <= top; };
    assert.ok(worn > prev + 0.05, LEAGUES[lg].name + ': 높은 리그일수록 자주 낀다 ' + worn);
    assert.ok(Object.keys(cnt).every(okId), LEAGUES[lg].name + ': 살 만한 세트만 ' + JSON.stringify(cnt));
    assert.ok(cnt[cap[lg]] > 0 && cnt[cap[lg]] < (N * worn) / 2.5, LEAGUES[lg].name + ': 가장 비싼 세트는 드물다 ' + JSON.stringify(cnt));
    const own = cnt['lg_' + LEAGUES[lg].id] || 0;
    assert.ok(own > N * worn * 0.15 && own < N * worn * 0.35, LEAGUES[lg].name + ': 리그 세트를 끼는 AI 가 알맞게 있다 ' + JSON.stringify(cnt));
    prev = worn;
  }
  assert.equal(new Set(DECKS.map((d) => d.id)).size, DECKS.length);
  // 순서: 기본 → 리그 세트(리그 순서) → 상점 세트(값 순서) → 왕관
  assert.equal(DECKS[0].id, 'classic');
  assert.deepEqual(DECKS.slice(1, 9).map((d) => d.id), GOLDL.map((l) => 'lg_' + l.id), '리그 세트가 기본 다음에 리그 순서대로');
  assert.deepEqual(DECKS.slice(1, 9).map((d) => d.league), GOLDL.map((l, i) => i));
  assert.deepEqual(SHOP_DECKS, ['crane', 'frost', 'cherry', 'firefly', 'bolt', 'gear', 'engrave', 'najeon', 'opera', 'skull', 'hole', 'phoenix', 'gun', 'moon', 'jogakbo'], '상점 세트 (자수정 값 순서)');
  assert.equal(DECKS.find((d) => d.id === 'jogakbo').price, 3200, '조각보는 자수정 3,200 (가장 비싼 세트)');
  const sale = DECKS.filter(forSale).slice(1);
  assert.deepEqual(sale.map((d) => d.id), SHOP_DECKS, '파는 세트는 상점 세트뿐');
  assert.ok(sale.every((d, i) => !i || d.price >= sale[i - 1].price), '파는 세트는 값 순서대로 (같은 값이면 나란히)');
  assert.deepEqual(DECKS.filter((d) => d.top).map((d) => d.id), ['crown'], '1등 전용 세트는 왕관 하나');
  // 가진 세트: 산 세트 + 오른 리그까지의 리그 세트. 왕관은 따로 받을 때만. 순서는 늘 DECKS 순서.
  assert.deepEqual(ownedDecks(['crown', 'hole', 'lg_master', 'nope'], 2), ['classic', 'lg_bronze', 'lg_silver', 'lg_gold', 'hole'], '산 목록에 끼어든 리그 세트·왕관은 무시');
  assert.deepEqual(ownedDecks(null, 0, ['crown']), ['classic', 'lg_bronze', 'crown']);
  assert.ok(canWearDeck('lg_gold', 2) && !canWearDeck('lg_gold', 1) && canWearDeck('crane', 0) && !canWearDeck('nope', 7));
  ok('세트: 자리·입장·현재 상태에 실린다 / AI 의 세트 / 리그 세트');
}
// 15. AI 뻥카: 사람처럼 이야기가 되는 자리에서만, 너무 자주는 아니게. 거는 크기로 들키지 않는다.
{
  const rng = E.rng32(57), NAMES = ['rock', 'tag', 'fox', 'bear', 'fire'];
  const room = R.createRoom('bluff', { league: 2 });
  [0, 1, 2, 3, 4, 1].forEach((s, i) => R.addBot(room, 'b' + i, s, room.botBuy, 'potato'));
  const n = { pure: {}, semi: 0, bets: 0, multi: 0, why: {} }, size = { v: [], b: [] };
  for (let i = 0; i < 1500; i++) {
    room.seats.forEach((x) => { x.stack = room.botBuy; });
    room.hand = null;
    if (!R.begin(room, rng).length) continue;
    while (R.active(room)) {
      const seat = R.toAct(room), h = room.hand, L = E.legal(h), a = R.botAction(room, seat, rng, { iters: 40 });
      if (a.type === 'raise' && L.canRaise && h.street > 0) {
        n.bets++;
        const opp = h.players.filter((q) => q.inHand && !q.folded).length - 1, ratio = (Math.min(a.to, L.maxTo) - L.currentBet) / L.pot;
        if (a.bluff) {
          n.why[a.bluff] = (n.why[a.bluff] || 0) + 1;
          if (a.bluff === 'semi') n.semi++; else { const k = NAMES[room.seats[seat].style ?? 1]; n.pure[k] = (n.pure[k] || 0) + 1; if (opp >= 3) n.multi++; }
          if (L.toCall === 0 && a.to < L.maxTo) size.b.push(ratio);
        } else if (L.toCall === 0 && a.to < L.maxTo && ratio > 0.5) size.v.push(ratio);
      }
      R.action(room, seat, a);
    }
  }
  const pure = Object.values(n.pure).reduce((x, y) => x + y, 0);
  assert.ok(Object.keys(n.why).every((w) => ['semi', 'cbet', 'barrel', 'stab', 'raise'].includes(w)), '뻥카에는 이유가 있다 ' + JSON.stringify(n.why));
  assert.ok(pure > 10 && pure / n.bets < 0.12, '뻥카는 있지만 많지 않다: 플랍 뒤 베팅 ' + n.bets + ' 중 ' + pure);
  assert.ok(n.multi / pure < 0.1, '상대가 셋 이상이면 뻥카를 거의 안 한다: ' + n.multi + '/' + pure);
  assert.ok((n.pure.fire || 0) + (n.pure.fox || 0) > 3 * ((n.pure.rock || 0) + (n.pure.bear || 0)), '성향마다 다르다 ' + JSON.stringify(n.pure));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(Math.abs(avg(size.b) - avg(size.v)) < 0.2, '뻥카와 좋은 패의 거는 크기가 비슷하다: ' + avg(size.b).toFixed(2) + ' vs ' + avg(size.v).toFixed(2));
  console.log('    뻥카', pure, '· 세미', n.semi, '/ 플랍 뒤 베팅', n.bets, JSON.stringify(n.pure), '· 크기(팟 대비) 뻥카', avg(size.b).toFixed(2), '좋은 패', avg(size.v).toFixed(2));
  ok('AI 뻥카: 이유 있는 자리에서만 · 많지 않게 · 성향마다 · 크기로 안 들킴');
}
// 14. 왕관(랭킹 1등 전용 세트): 판 사이에 지금 1등에게 옮겨 간다. 1등이 왕관을 꺼 두었으면 원래 세트, 관리자와 AI 는 그대로.
{
  const room = R.createRoom('crown');
  R.join(room, { uid: 'a', name: 'a', set: 'crown', base: 'frost', crown: true, stack: 10000 });
  R.join(room, { uid: 'b', name: 'b', set: 'hole', base: 'hole', crown: true, stack: 10000 });
  R.join(room, { uid: 'c', name: 'c', set: 'gear', base: 'gear', crown: false, stack: 10000 });
  R.join(room, { uid: 'x', name: 'x', set: 'crown', base: 'crown', free: true, stack: 10000 });
  R.addBot(room, 'bot', 1, 10000, 'cat', 'bolt');
  const sets = () => R.view(room, 0).seats.map((s) => s && s.set);
  assert.deepEqual(R.crownTo(room, 'a'), [], '이미 1등이 왕관을 끼고 있으면 그대로');
  assert.deepEqual(R.crownTo(room, 'b').map((e) => [e.t, e.seat, e.set]), [['set', 0, 'frost'], ['set', 1, 'crown']], '1등이 바뀌면 옮겨 간다');
  assert.deepEqual(sets().slice(0, 5), ['frost', 'crown', 'gear', 'crown', 'bolt']);
  assert.deepEqual(R.crownTo(room, 'c'), [{ t: 'set', seat: 1, set: 'hole' }], '왕관을 꺼 둔 1등은 원래 세트');
  assert.deepEqual(R.crownTo(room, null), [], '1등이 없으면 아무도 끼지 않는다');
  assert.equal(sets()[3], 'crown', '관리자는 고른 세트 그대로');
  assert.equal(sets()[4], 'bolt', 'AI 는 그대로');
  const q = R.createRoom('crown2');
  R.join(q, { uid: 'p', name: 'p', set: 'crown', base: 'crane', crown: true, stack: 10000 });
  assert.deepEqual(R.crownTo(q, 'zz'), [{ t: 'set', seat: 0, set: 'crane' }], '1등이 아니게 되면 벗는다');
  ok('왕관: 판 사이에 1등에게 옮겨 간다');
}
// 15. 앤티: 높은 리그는 판마다 모두가 가장 작은 칩 하나를 먼저 낸다. 팟에 바로 들어가고(콜 금액에는 안 든다), 사이드 팟에도 맞게 나뉘며, 칩은 새지 않는다.
{
  assert.deepEqual(LEAGUES.map((l) => l.ante || 0), [0, 0, 0, 500, 1000, 5000, 10000, 50000], '플래티넘~챌린저만 앤티 (가장 작은 칩 하나)');
  for (const l of LEAGUES) if (l.ante) assert.equal(l.ante, l.unit, l.id + ' 앤티 = 가장 작은 칩');
  // 판 하나: 4명, 앤티 500 → 팟 2,000 으로 시작, 블라인드는 따로
  const h0 = E.startHand({ n: 6, button: 0, sb: 500, bb: 1000, unit: 500, ante: 500, handNo: 1, seats: [{ seat: 0, stack: 20000 }, { seat: 1, stack: 20000 }, null, { seat: 3, stack: 300 }, { seat: 4, stack: 20000 }, null] }, E.rng32(5));
  const ev = h0.events, a = ev.find((e) => e.t === 'ante');
  assert.ok(a && ev.indexOf(a) < ev.findIndex((e) => e.t === 'blind'), '앤티는 블라인드보다 먼저');
  assert.deepEqual(a.from.map((f) => [f.seat, f.amount]), [[0, 500], [1, 500], [3, 300], [4, 500]], '모자란 사람은 있는 만큼만');
  assert.equal(a.pot, 1800);
  assert.equal(h0.hand.players[3].allIn, true, '앤티로 칩이 다 떨어지면 올인');
  assert.equal(E.legal(h0.hand).currentBet, 1000, '콜 금액은 블라인드 기준 (앤티는 안 든다)');
  // 여러 판을 끝까지: 칩이 새지 않고, 앤티로 올인한 사람은 자기가 낸 만큼까지의 팟만 딸 수 있다
  const rng = E.rng32(11);
  let room = R.createRoom('ante', { league: 3 });
  assert.equal(room.ante, 500);
  R.join(room, { uid: 'h', name: 'h', stack: 40000 });
  R.maintain(room, { rng, name: () => 'b' });
  assert.equal(R.view(room, 0).ante, 500, '화면에도 앤티를 알려 준다');
  let hands = 0, antes = 0;
  for (let i = 0; i < 300; i++) {
    R.maintain(room, { rng, name: () => 'b' });
    const me = room.seats.find((x) => x && x.uid === 'h');
    if (me && me.stack < 5000) me.stack = 40000;
    const before = room.seats.reduce((t, x) => t + (x ? x.stack : 0), 0);
    const ev2 = R.begin(room, rng);
    if (!ev2.length) continue;
    hands++;
    const an = ev2.find((e) => e.t === 'ante');
    if (an) antes++;
    const dealt = room.hand.players.filter((p) => p.inHand).length;
    assert.equal(an.from.length, dealt, '판에 든 모두가 낸다');
    let all = ev2.slice();
    while (R.active(room)) { const seat = R.toAct(room); all = all.concat(R.action(room, seat, room.seats[seat].bot ? R.botAction(room, seat, rng, { iters: 20 }) : decide(room.hand, seat, STYLES[2], rng, { iters: 20 }))); }
    const after = room.seats.reduce((t, x) => t + (x ? x.stack : 0), 0);
    assert.equal(after, before, '칩이 새지 않는다 (판 ' + hands + ')');
    const aw = all.find((e) => e.t === 'award');
    for (const pot of aw.pots) for (const w of pot.winners) assert.ok(pot.eligible.includes(w.seat));
  }
  assert.ok(hands > 200 && antes === hands, '판마다 앤티 ' + antes + '/' + hands);
  // 앤티가 없는 리그는 그대로
  const low = R.createRoom('noante', { league: 2 });
  R.join(low, { uid: 'h', name: 'h', stack: 40000 }); R.maintain(low, { rng, name: () => 'b' });
  assert.ok(!R.begin(low, rng).some((e) => e.t === 'ante'), '골드 리그까지는 앤티가 없다');
  ok('앤티: 높은 리그만 · 블라인드 전에 · 팟으로 · 칩이 새지 않음');
}
// 16. Claude 의 수 다듬기: 공짜면 체크, 규칙 AI 가 따라가면 (아주 비싼 자리가 아닌 한) 규칙대로 — AI 가 규칙보다 자주 접지 않는다.
//     큰 금액을 빈손으로 따라가려 하면 규칙대로 접는다.
{
  const rng = E.rng32(21);
  const room = R.createRoom('steady', { league: 3 });
  R.join(room, { uid: 'h', name: 'h', stack: 40000 });
  R.maintain(room, { rng, name: () => 'b' });
  R.begin(room, rng);
  assert.equal(R.steady(room, null, { type: 'call' }), null, 'Claude 의 수가 없으면 그대로');
  assert.deepEqual(R.steady(room, { type: 'call' }, { type: 'fold' }), { type: 'call' }, '싼 콜은 그대로');
  const h = room.hand;
  // 앞사람들이 블라인드만큼 따라와서, 큰 블라인드는 공짜로 볼 수 있다
  let guard = 0;
  while (R.active(room) && R.toAct(room) !== h.bbSeat && guard++ < 20) R.action(room, R.toAct(room), { type: E.legal(h).canCheck ? 'check' : 'call' });
  if (R.active(room) && R.toAct(room) === h.bbSeat) assert.deepEqual(R.steady(room, { type: 'fold' }, { type: 'fold' }), { type: 'check' }, '공짜면 접지 않고 체크');
  // 보통 크기의 레이즈(프리플랍 3배): 규칙이 따라가면 규칙대로, 규칙도 접으면 접는다
  const r2 = R.createRoom('steady2', { league: 0 }); // 앤티 없는 리그: 예전에는 이 자리에서 Claude 가 접으면 그대로 접었다
  R.join(r2, { uid: 'h', name: 'h', stack: r2.maxBuy });
  R.maintain(r2, { rng, name: () => 'b' });
  R.begin(r2, rng);
  const h2 = r2.hand;
  R.action(r2, R.toAct(r2), { type: 'raise', to: h2.bb * 3 });
  const L = E.legal(h2);
  assert.ok(R.active(r2) && L.toCall > 0 && L.toCall * 2 > L.pot && L.toCall < 0.4 * L.stack, '프리플랍 3배 레이즈를 받는 자리 ' + L.toCall + '/' + L.pot);
  assert.deepEqual(R.steady(r2, { type: 'fold' }, { type: 'call' }), { type: 'call' }, '레이즈를 받아도 규칙이 따라가면 따라간다');
  assert.deepEqual(R.steady(r2, { type: 'fold' }, { type: 'raise', to: L.minTo }), { type: 'raise', to: L.minTo });
  assert.deepEqual(R.steady(r2, { type: 'fold' }, { type: 'fold' }), { type: 'fold' });
  // 올인으로 크게 올리면(내 칩의 40% 이상): 접는 건 Claude 대로, 빈손으로 따라가는 건 규칙대로 접는다
  R.action(r2, R.toAct(r2), { type: 'raise', to: E.legal(h2).maxTo });
  const L2 = E.legal(h2);
  if (R.active(r2) && L2.toCall >= 0.4 * L2.stack) {
    assert.deepEqual(R.steady(r2, { type: 'fold' }, { type: 'call' }), { type: 'fold' }, '아주 비싸면 Claude 대로 접는다');
    const me = h2.players[h2.toAct], keep = me.hole;
    me.hole = [0, 21]; // 2♠ 7♥: 가장 약한 쪽
    assert.deepEqual(R.steady(r2, { type: 'call' }, { type: 'fold' }), { type: 'fold' }, '아주 비싼데 빈손이면 규칙대로 접는다');
    me.hole = [48, 49]; // A A
    assert.deepEqual(R.steady(r2, { type: 'call' }, { type: 'fold' }), { type: 'call' }, '좋은 패면 Claude 대로 따라간다');
    me.hole = keep;
  }
  ok('Claude 의 수 다듬기: 공짜면 체크 · 규칙이 따라가면 따라감 · 아주 비싼 빈손 콜은 접음');
}
// 17. AI 가 사람처럼 보이게: 사람 닉네임 규칙을 따르는 이름, 리그에 맞는 캐릭터, 칩을 몰래 깎지 않고 자리를 오간다
{
  assert.equal(new Set(BOT_NAMES).size, BOT_NAMES.length, 'AI 이름이 겹치면 안 된다');
  assert.ok(BOT_NAMES.length >= 120, 'AI 이름이 넉넉해야 같은 이름이 자주 돌지 않는다');
  assert.ok(BOT_NAMES.every((x) => NICK_RE.test(x)), '사람 닉네임 규칙을 따른다: ' + BOT_NAMES.filter((x) => !NICK_RE.test(x)));
  assert.ok(BOT_NAMES.some((x) => /^[a-z0-9]+$/.test(x)) && BOT_NAMES.some((x) => /[가-힣][0-9]/.test(x)), '영문 이름과 한글+숫자 이름도 섞는다');
  const rng = E.rng32(77);
  for (let i = 0; i < 200; i++) assert.ok(NICK_RE.test(suggestNick(rng)));
  // 이름: 한 테이블에서 겹치지 않고, 방금 나간 이름은 다시 쓰지 않는다
  {
    const room = R.createRoom('nm', { league: 0 });
    R.join(room, { uid: 'h', name: '졸린판다', stack: 1000 });
    const ctx = { rng, name: (rm) => pickBotName(rm, rng) };
    R.maintain(room, ctx);
    const seen = new Map();
    let leaves = 0, rebuys = 0, joins = 0, shrink = 0;
    for (let i = 0; i < 3000; i++) {
      const before = room.seats.map((x) => (x ? { name: x.name, stack: x.stack } : null));
      const m = R.maintain(room, ctx);
      const names = room.seats.filter(Boolean).map((x) => x.name);
      assert.equal(new Set(names).size, names.length, '한 테이블에 같은 이름이 둘이면 안 된다');
      for (const e of m.events) {
        if (e.t === 'leave') { leaves++; seen.set(before[e.seat].name, i); }
        if (e.t === 'join') { joins++; const w = seen.get(e.name); assert.ok(w == null || i - w > 3, '방금 나간 이름이 바로 다시 앉으면 안 된다: ' + e.name); }
        if (e.t === 'rebuy') { rebuys++; if (e.stack < before[e.seat].stack) shrink++; }
      }
      // 판 대신: AI 의 칩을 무작위로 바꾼다 (크게 따거나 다 잃은 AI 가 생기게)
      room.seats.forEach((x) => { if (x && x.bot) { const r = rng(); x.stack = r < 0.1 ? 0 : r < 0.2 ? room.botBuy * 5 : Math.round((room.botBuy * (0.3 + 2.4 * rng())) / room.unit) * room.unit; } });
    }
    assert.equal(shrink, 0, '칩을 몰래 깎는 일은 없다');
    assert.ok(leaves > 300 && joins > 300 && rebuys > 100, '자리를 오가고 다시 산다: 나감 ' + leaves + ' · 앉음 ' + joins + ' · 다시 삼 ' + rebuys);
  }
  // 캐릭터: 리그에 맞게 (브론즈에 비싼 캐릭터는 드물고, 챌린저에는 비싼 캐릭터도 있다)
  {
    const cnt = (lg) => { const c = {}; for (let i = 0; i < 4000; i++) { const id = R.botSkin(lg, rng); c[id] = (c[id] || 0) + 1; } return c; };
    const b = cnt(0), top = cnt(7);
    assert.ok(!b.robot && !b.ghost && !b.panda && !b.fox, '브론즈에 10만 골드 넘는 캐릭터는 없다: ' + JSON.stringify(b));
    assert.ok(b.potato > 800, '감자도 흔하다: ' + JSON.stringify(b));
    assert.ok(top.robot > 0 && top.ghost > 0, '챌린저에는 비싼 캐릭터도 있다: ' + JSON.stringify(top));
    const price = (c) => Object.entries(c).reduce((s, [id, k]) => s + SKINS.find((x) => x.id === id).price * k, 0) / 4000;
    assert.ok(price(top) > price(b) * 20, '높은 리그일수록 비싼 캐릭터');
  }
  ok('AI 이름·캐릭터·자리 오가기: 사람과 같은 규칙');
}
// 18. 닉네임 · 복구 코드
{
  assert.deepEqual(['졸린판다', ' abc1 ', 'a', 'abc_d', '가나다라마바사아', '가나다라마바사아자', '띄어 쓰기', '😀😀'].map(normNick), ['졸린판다', 'abc1', '', '', '가나다라마바사아', '', '', '']);
  const rng = E.rng32(5), c = newRecovery(rng);
  assert.equal(c.length, 12);
  assert.equal(normRecovery(showRecovery(c).toLowerCase()), c, '소문자·줄표를 섞어 적어도 같은 코드');
  assert.equal(normRecovery('ABCD-EFGH-JKL0'), '', '헷갈리는 글자(0·O·1·I)는 없다');
  assert.equal(showRecovery('ABCDEFGHJKMN'), 'ABCD-EFGH-JKMN');
  ok('닉네임 규칙 · 복구 코드');
}
// 20. AI 가 사람처럼 하다가 일어나고, 비운 자리는 1~3판 비워 둔다 (그동안 자리를 찾는 사람이 앉는다)
{
  const rng = E.rng32(2016);
  const ctx = { rng, name: (rm) => pickBotName(rm, rng) };
  const fresh = () => { const r = R.createRoom('pl', { league: 0 }); R.join(r, { uid: 'h', name: '사람', stack: r.maxBuy }); R.maintain(r, ctx); return r; };
  // 하려던 판 수: 12~160, 가운데 50쯤
  const plans = [];
  for (let i = 0; i < 60; i++) { const r = fresh(); for (const x of r.seats) if (x && x.bot) plans.push(x.plan); }
  plans.sort((a, b) => a - b);
  assert.ok(plans[0] >= 12 && plans[plans.length - 1] <= 160, '하려던 판 수 범위');
  const med = plans[plans.length >> 1];
  assert.ok(med >= 40 && med <= 62, '가운데 50판쯤: ' + med);
  assert.ok(!JSON.stringify(R.view(fresh(), 0)).match(/plan|sat|style|bot/), '화면에는 AI 인지·하려던 판 수가 가지 않는다');
  // 할 만큼 한 AI 는 일어나고, 스스로 일어나는 건 한 판에 한 명까지
  {
    const r = fresh();
    r.seats.forEach((x) => { if (x && x.bot) { x.plan = 12; x.sat = -100; } });
    let left = 0;
    for (let k = 0; k < 6; k++) {
      r.handNo++;
      const m = R.maintain(r, ctx);
      const n2 = m.events.filter((e) => e.t === 'leave').length;
      assert.ok(n2 <= 1, '한 판에 한 명까지: ' + n2);
      left += n2;
    }
    assert.ok(left >= 2, '할 만큼 한 AI 는 일어난다: ' + left);
  }
  // 비운 자리: 넷 이상 앉아 있으면 1~3판 비워 두고, 그 뒤에 채운다
  {
    const r = fresh();
    const i = r.seats.findIndex((x) => x && x.bot);
    r.seats[i] = null; r.wait = { [i]: 2 };
    R.maintain(r, ctx); assert.equal(r.seats[i], null, '1판째: 비어 있다');
    R.maintain(r, ctx); assert.equal(r.seats[i], null, '2판째: 비어 있다');
    R.maintain(r, ctx); assert.ok(r.seats[i] && r.seats[i].bot, '3판째: 새 AI 가 앉는다');
  }
  // 비운 자리에는 자리를 찾는 사람이 먼저 앉는다
  {
    const r = fresh();
    const i = r.seats.findIndex((x) => x && x.bot);
    r.seats[i] = null; r.wait = { [i]: 3 };
    const j = R.join(r, { uid: 'p2', name: '친구', stack: r.maxBuy });
    assert.ok(j && !j.queued && R.seatOf(r, 'p2') === i && !j.events.some((e) => e.t === 'leave'), '빈자리에 앉고, AI 를 내보내지 않는다');
    assert.ok(!r.wait[i], '앉은 자리는 기다림이 풀린다');
  }
  // 세 명 이하로 줄면 기다리지 않고 바로 채운다
  {
    const r = fresh();
    let cut = 0;
    r.seats.forEach((x, k) => { if (x && x.bot && cut < 3) { r.seats[k] = null; r.wait = { ...(r.wait || {}), [k]: 3 }; cut++; } });
    R.maintain(r, ctx);
    assert.ok(r.seats.filter(Boolean).length >= 4, '판이 너무 작아지지 않게 채운다: ' + r.seats.filter(Boolean).length);
  }
  // 꽉 찬 테이블에 사람이 오면, 할 만큼 한 AI 가 비킨다
  {
    const r = fresh();
    const bots = r.seats.map((x, k) => (x && x.bot ? k : -1)).filter((k) => k >= 0);
    bots.forEach((k, t) => { r.seats[k].plan = 50; r.seats[k].sat = r.handNo - t * 5; });
    const tired = bots[bots.length - 1];
    const j = R.join(r, { uid: 'p3', name: '손님', stack: r.maxBuy });
    assert.ok(j && j.events.some((e) => e.t === 'leave' && e.seat === tired) && R.seatOf(r, 'p3') === tired, '가장 오래 한 AI 자리에 앉는다');
  }
  ok('AI 가 하다가 일어나고 · 빈자리는 잠시 비워 두고 · 자리를 찾는 사람이 먼저 앉는다');
}
// 21. 메인 팟 · 사이드 팟 · 무승부 보여 주기: 화면이 판 도중에 셈한 팟(앤티와 거리마다 모인 금액, 접은 사람)이
//     판 끝에 서버가 나눈 팟과 금액 · 가져갈 수 있는 사람까지 같다. 큰 효과를 받을 한 사람, 팟 이름, 조사.
{
  const rng = E.rng32(2112);
  let side = 0, three = 0, ties = 0, checked = 0;
  for (let g = 0; g < 4000; g++) {
    const n = 2 + Math.floor(rng() * 5), bb = 20, ante = rng() < 0.3 ? 10 : 0;
    const seats = Array.from({ length: n }, (_, seat) => ({ seat, stack: bb * (1 + Math.floor(rng() * 60)) }));
    const st = E.startHand({ n, seats, button: Math.floor(rng() * n) - 1, sb: 10, bb, unit: 10, ante, handNo: g + 1 }, rng);
    if (!st) continue;
    const h = st.hand, ev = [...st.events];
    for (let k = 0; k < 200 && !h.done; k++) {
      const L = E.legal(h), r = rng();
      const a = r < 0.12 ? { type: 'fold', muck: true } : r < 0.6 ? { type: L.canCheck ? 'check' : 'call' } : { type: 'raise', to: rng() < 0.3 ? L.maxTo : L.minTo + Math.floor(rng() * (L.maxTo - L.minTo + 1)) };
      ev.push(...E.act(h, a));
    }
    assert.ok(h.done);
    const aw = ev.find((e) => e.t === 'award');
    if (!aw.showdown) continue;
    const paid = [], folded = new Set();
    for (const e of ev) { paidAdd(paid, e); if (e.t === 'act' && e.kind === 'fold') folded.add(e.seat); }
    const last = ev.filter((e) => e.t === 'collect').pop();
    const mine = splitPots(paid.map((total, seat) => ({ seat, total: total || 0, folded: folded.has(seat) })), last.pot);
    const theirs = aw.pots.map((p) => ({ amount: p.amount, eligible: [...p.eligible].sort((x, y) => x - y) }));
    assert.deepEqual(mine.map((p) => ({ amount: p.amount, eligible: [...p.eligible].sort((x, y) => x - y) })), theirs, '판 ' + g);
    checked++; if (aw.pots.length > 1) side++; if (aw.pots.length > 2) three++; if (aw.pots.some((p) => p.winners.length > 1)) ties++;
  }
  assert.ok(checked > 1000 && side > 200 && three > 20 && ties > 20, `쇼다운 ${checked} · 사이드 팟 ${side} · 사이드 둘 이상 ${three} · 무승부 ${ties}`);
  // 큰 효과는 한 사람: 혼자 가져간 사람 가운데 가장 많이 번 사람 (낸 금액을 모르면 받은 금액으로)
  const W = (pairs) => pairs.map(([seat, amount]) => ({ seat, amount }));
  const two = [{ amount: 300, winners: W([[0, 300]]) }, { amount: 400, winners: W([[1, 400]]) }];
  assert.deepEqual(topWinner(two, [100, 300, 300]), { seat: 0, pot: 0, won: 300, net: 200 }, '올인한 사람이 메인 팟으로 더 많이 벌었다');
  assert.equal(topWinner(two, null).seat, 1, '낸 금액을 모르면 많이 받은 사람');
  assert.equal(topWinner([{ amount: 3000, winners: W([[0, 1500], [1, 1500]]) }], [1500, 1500]), null, '무승부만 있으면 큰 효과 없음');
  assert.deepEqual(topWinner([{ amount: 300, winners: W([[0, 150], [1, 150]]) }, { amount: 400, winners: W([[1, 400]]) }], [100, 300, 300]), { seat: 1, pot: 1, won: 550, net: 250 });
  assert.equal(topWinner([{ amount: 300, winners: W([[0, 300]]) }, { amount: 250, winners: W([[1, 250]]) }], [100, 300, 150]).seat, 0, '사이드 팟을 가져가도 잃었으면 효과 없음');
  assert.equal(topWinner([{ amount: 40, winners: W([[2, 40]]) }], [10, 10, 20]).seat, 2);
  assert.deepEqual([potNames(1), potNames(2), potNames(3)], [['팟'], ['메인 팟', '사이드 팟'], ['메인 팟', '사이드 팟 1', '사이드 팟 2']]);
  assert.deepEqual([potTags(1), potTags(2), potTags(3)], [[''], ['메인', '사이드'], ['메인', '사이드 1', '사이드 2']]);
  assert.deepEqual(['메인 팟', '사이드 팟 2', '사이드 팟 1', '사이드 팟 3'].map((w) => josa(w, '은', '는')), ['은', '는', '은', '은']);
  assert.deepEqual(['트리플', '스트레이트', '로열 플러시', '풀하우스', '원페어'].map((w) => josa(w, '이라', '라')), ['이라', '라', '라', '라', '라']);
  ok(`메인·사이드 팟과 무승부: 판 도중 셈 = 판 끝 서버 셈 (쇼다운 ${checked}판, 사이드 팟 ${side}, 무승부 ${ties}) · 큰 효과 한 사람 · 이름과 조사`);
}
// 22. 방 종류: 게임 시작 테이블(auto)은 AI 가 바로 채운다. 공개 방(open)은 처음엔 혼자였다가 AI 가 사람이 오는 빈도로 하나씩 와서
//     정한 인원(4~6)까지 찬다. 비공개 방(private)에는 AI 가 오지 않고, 사람이 둘이 되어야 판이 시작된다.
{
  const who = (uid) => ({ uid, name: uid, stack: 2000 });
  const seated = (r) => r.seats.filter(Boolean).length, botsIn = (r) => r.seats.filter((x) => x && x.bot).length;
  let r = R.createRoom('a', { league: 0 });
  R.join(r, who('h'));
  R.maintain(r, { rng: E.rng32(1), name: () => 'ai', now: 0 });
  assert.equal(R.kindOf(r), 'auto'); assert.equal(seated(r), 6, '게임 시작 테이블은 바로 찬다');
  assert.equal(R.kindOf({ code: 'ABCDEF' }), 'private', '이 규칙 전에 만든 코드 방은 비공개');
  assert.equal(R.kindOf({ code: null }), 'auto');
  // 비공개 방: 10분이 지나도 AI 는 안 오고, 혼자서는 판이 안 열린다. 사람이 오면 둘이서 친다.
  r = R.createRoom('p', { league: 0, code: 'ABCDEF', kind: 'private' });
  R.join(r, who('h'));
  for (let t = 0; t <= 600000; t += 5000) R.maintain(r, { rng: E.rng32(t + 1), name: () => 'ai', now: t });
  assert.equal(seated(r), 1, '비공개 방에는 AI 가 오지 않는다');
  assert.equal(R.view(r, 0).kind, 'private');
  assert.equal(R.begin(r, E.rng32(2)).length, 0, '혼자서는 판이 시작되지 않는다');
  R.join(r, who('h2'));
  assert.ok(R.begin(r, E.rng32(2)).some((e) => e.t === 'hand'), '둘이 되면 판이 시작된다');
  // 공개 방: 10분 동안 1초마다 판 사이 정리를 돌려, AI 가 오는 때를 본다 (판은 돌리지 않는다)
  let firsts = [], allGaps = [];
  for (let seed = 1; seed <= 40; seed++) {
    r = R.createRoom('o', { league: 0, code: 'ABCDEG', kind: 'open' });
    R.join(r, who('h'));
    const c = { rng: E.rng32(seed), name: () => 'ai', now: 0 };
    R.maintain(r, c);
    assert.equal(seated(r), 1, '공개 방은 처음엔 혼자');
    assert.ok(r.cap >= 4 && r.cap <= 6, '차오를 인원 4~6: ' + r.cap);
    let last = -1;
    for (let t = 1000; t <= 600000; t += 1000) {
      c.now = t;
      const m = R.maintain(r, c);
      assert.ok(seated(r) <= r.cap, '정한 인원을 넘지 않는다');
      if (m.events.some((e) => e.t === 'join')) { if (last < 0) firsts.push(t); else allGaps.push(t - last); last = t; }
    }
    assert.ok(botsIn(r) >= 1, '10분이면 누군가는 와 있다');
    assert.equal(R.view(r, 0).kind, 'open');
  }
  assert.ok(firsts.length === 40 && Math.min(...firsts) >= 5000 && Math.max(...firsts) <= 16000, '첫 사람은 5~15초 뒤: ' + [Math.min(...firsts), Math.max(...firsts)]);
  assert.ok(allGaps.length > 80 && Math.min(...allGaps) >= 8000, '사람과 사람 사이는 8초 이상: ' + Math.min(...allGaps));
  const g = Array.from({ length: 20000 }, (_, i) => R.arriveGap(E.rng32(i + 9))).sort((a, b) => a - b);
  assert.ok(g[0] >= 8000 && g[g.length - 1] <= 50000 && g[10000] > 12000 && g[10000] < 21000, '간격: 8~50초, 가운데 16초쯤 ' + [g[0], g[10000], g[g.length - 1]]);
  // 공개 방에서 누가 나가면 그 자리도 바로 채우지 않고 한 간격을 기다린다
  r = R.createRoom('o2', { league: 0, code: 'ABCDEH', kind: 'open' });
  R.join(r, who('h')); R.join(r, who('h2'));
  R.maintain(r, { rng: E.rng32(3), name: () => 'ai' });
  r.arrive = Date.now() - 1000;
  R.leave(r, 'h2');
  assert.ok(r.arrive >= Date.now() + 7000, '나간 뒤 한 간격 기다린다');
  // 공개 방에 사람이 들어오면 그 사람이 다음 AI 자리를 차지한 셈: 다음 AI 는 한 간격 뒤에 온다
  r = R.createRoom('o3', { league: 0, code: 'ABCDEJ', kind: 'open' });
  R.join(r, who('h'));
  R.maintain(r, { rng: E.rng32(4), name: () => 'ai' });
  r.arrive = Date.now() + 500;
  R.join(r, who('h2'));
  assert.ok(r.arrive >= Date.now() + 7000, '사람이 오면 다음 AI 는 한 간격 뒤');
  // 정한 인원까지 찬 공개 방에 사람이 들어오면, 판 사이에 할 만큼 한 AI 가 자리를 내준다 (사람 수는 줄이지 않는다)
  for (const late of [false, true]) {
    r = R.createRoom('o4', { league: 0, code: 'ABCDEK', kind: 'open' });
    R.join(r, who('h'));
    const c = { rng: E.rng32(late ? 6 : 5), name: () => 'ai', now: 0 };
    R.maintain(r, c); r.cap = 5;
    for (let t = 1000; seated(r) < 5; t += 1000) { c.now = t; R.maintain(r, c); }
    r.seats.forEach((x, i) => { if (x && x.bot) x.sat = i === 3 ? -40 : 0; }); // 3번 자리 AI 가 가장 오래 했다
    const name3 = r.seats[3] && r.seats[3].bot ? r.seats[3].name : null;
    if (late) { R.begin(r, E.rng32(7)); assert.ok(R.active(r)); }
    const j = R.join(r, who('h3'));
    assert.equal(!!j.queued, late, late ? '판 도중이면 기다렸다가 앉는다' : '판 사이면 바로 앉는다');
    if (late) r.hand.done = true;
    c.now += 1000;
    const m = R.maintain(r, c);
    assert.ok(R.seatOf(r, 'h3') >= 0, '들어온 사람이 앉았다');
    assert.equal(seated(r), 5, '인원은 정한 만큼 그대로');
    assert.equal(botsIn(r), 3, 'AI 하나가 나갔다 (넷 → 셋)');
    if (name3) assert.ok(m.events.some((e) => e.t === 'leave' && e.seat === 3), '할 만큼 한 AI 가 나간다');
    // 사람이 정한 인원보다 많아지면 AI 는 모두 비키지만 사람은 그대로 앉는다
    for (const u of ['h4', 'h5', 'h6']) R.join(r, who(u));
    c.now += 1000; R.maintain(r, c);
    assert.equal(botsIn(r), 0, 'AI 는 모두 비킨다');
    assert.equal(seated(r), 5, '사람 다섯은 그대로 앉아 있다');
    c.now += 120000; R.maintain(r, c);
    assert.equal(botsIn(r), 0, '정한 인원이 사람으로 찼으니 AI 는 더 오지 않는다');
  }
  // 게임 시작인데 같은 리그에 사람이 있는 방이 없다: AI 넷이나 다섯이 이미 치고 있는 공개 방(busy)을 열고, 사람은 빈자리에 앉아 이번 판은 지켜본다
  let streets = new Set(), sizes = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const rng = E.rng32(seed * 7 + 1);
    r = R.createRoom('b' + seed, { league: seed % 3, code: 'ABCDEL', kind: 'open' });
    R.busy(r, { rng, name: () => 'ai' + Math.floor(rng() * 1e6), now: 0 });
    const n = botsIn(r);
    assert.ok(n === 4 || n === 5, 'AI 넷이나 다섯: ' + n); sizes.add(n);
    assert.equal(r.cap, n + 1, '정한 인원은 AI + 나');
    assert.ok(R.active(r), '이미 판이 돌고 있다');
    assert.ok(r.handNo >= 7, '한동안 친 테이블처럼 판 번호가 이어진다: ' + r.handNo);
    streets.add(r.hand.street);
    assert.ok(r.seats.every((x) => !x || x.stack >= r.bb * 10 || r.hand.players[r.seats.indexOf(x)].inHand), '칩이 있는 AI');
    const j = R.sitIn(r, who('me'));
    assert.ok(j && j.seat >= 0, '빈자리에 바로 앉는다');
    const v = R.view(r, j.seat);
    assert.equal(v.you, j.seat); assert.equal(v.hand.mine, null, '이번 판에는 패가 없다');
    assert.equal(v.seats[j.seat].inHand, false);
    assert.ok(!JSON.stringify(v).includes('"bot"') && !JSON.stringify(v).includes('"plan"'), '보이는 정보에 AI 표시가 없다');
    // 이번 판을 AI 끼리 끝내면, 다음 판에는 나도 패를 받는다
    for (let k = 0; k < 200 && R.active(r); k++) { const t = r.hand.toAct; assert.notEqual(t, j.seat, '이번 판에는 내 차례가 오지 않는다'); R.action(r, t, R.botAction(r, t, rng)); }
    assert.ok(!R.active(r));
    assert.equal(r.seats[j.seat].stack, 2000, '지켜본 판에서는 내 칩이 그대로');
    R.maintain(r, { rng, name: () => 'ai', now: 1000 });
    R.begin(r, rng);
    assert.ok(R.active(r) && r.hand.players[j.seat].inHand, '다음 판부터 함께한다');
  }
  assert.deepEqual([...sizes].sort(), [4, 5]);
  assert.ok(streets.has(0) && streets.has(1), '판 하나를 몇 수 진행해 둔다 (프리플랍 · 플랍): ' + [...streets]);
  // 사람이 있는 방에 판 도중에 들어온 사람: 빈자리에 바로 앉되, 접고 일어난 사람의 자리(이번 판의 패 · 칩이 남아 있다)는 판이 끝날 때까지 쓰지 않는다
  let checked = 0;
  for (let seed = 1; seed <= 60 && checked < 20; seed++) {
    const rng = E.rng32(seed * 13 + 5);
    r = R.createRoom('m' + seed, { league: 0, code: 'ABCDEM', kind: 'auto' });
    R.join(r, who('a'));
    for (let k = 0; k < 4; k++) R.addBot(r, 'b' + k, 1, 2000, 'cat', 'classic', null, rng);
    R.begin(r, rng);
    const ia = R.seatOf(r, 'a');
    for (let k = 0; k < 60 && R.active(r) && r.hand.toAct !== ia; k++) { const t = r.hand.toAct; R.action(r, t, R.botAction(r, t, rng)); }
    if (!R.active(r)) continue; // 내 차례가 오기 전에 판이 끝났다: 다른 판으로
    R.action(r, ia, { type: 'fold', muck: true });
    if (!R.active(r)) continue;
    const gone = R.leave(r, 'a');
    assert.ok(gone.done && r.seats[ia] === null && r.hand.players[ia].inHand, '접고 일어난 자리는 비었지만 이번 판에 들어가 있다');
    const c = R.sitIn(r, who('c'));
    assert.ok(c && c.seat !== ia && r.hand.players[c.seat].inHand === false, '이번 판에 들어가 있지 않은 빈자리에 앉는다: ' + (c && c.seat));
    assert.ok(c.events.some((e) => e.t === 'join' && e.seat === c.seat));
    assert.equal(R.view(r, c.seat).hand.mine, null, '남의 패를 받지 않는다');
    assert.equal(R.sitIn(r, who('d')), null, '남은 빈자리는 이번 판에 들어가 있던 자리뿐: 앉지 않는다');
    assert.equal(R.join(r, who('d')).queued, true, '줄을 서서 판이 끝나면 앉는다');
    assert.equal(R.sitIn(r, who('d')), null, '줄을 선 사람은 다시 앉히지 않는다');
    for (let k = 0; k < 200 && R.active(r); k++) { const t = r.hand.toAct; assert.notEqual(t, c.seat); R.action(r, t, R.botAction(r, t, rng)); }
    assert.equal(r.seats[c.seat].stack, 2000, '판 끝 정산이 새로 앉은 사람의 칩을 건드리지 않는다');
    R.maintain(r, { rng, name: () => 'ai', fill: false, now: 0 });
    assert.ok(R.seatOf(r, 'd') >= 0, '판이 끝나면 줄 선 사람이 앉는다');
    checked++;
  }
  assert.ok(checked >= 10, '판 도중 들어오기를 충분히 시험했다: ' + checked);
  ok(`방 종류: 게임 시작 테이블은 바로 차고 · 공개 방은 혼자 시작해 AI 가 5~15초 뒤부터 8초 이상 간격으로 하나씩(4~6명까지) · 사람이 오면 다음 AI 는 한 간격 뒤 · 인원이 넘치면 AI 가 비킨다 · 사람이 없는 리그의 게임 시작은 AI 넷·다섯이 치고 있는 방에 앉아 이번 판은 지켜보고 다음 판부터 · 비공개 방은 AI 없이 둘부터`);
}
{
  // 판에서 칩을 따면 자수정 (2026-12-17 사용자: "리그에서 돈 딸 때마다 리그별로 딴 돈에 비례해서 소량의 자수정")
  assert.deepEqual(winGems(0, 0, 199), { n: 0, acc: 199 }, '모자라면 모아 둔다');
  assert.deepEqual(winGems(0, 199, 1), { n: 1, acc: 0 });
  assert.deepEqual(winGems(0, 150, 470), { n: 3, acc: 20 }, '남은 몫은 넘긴다');
  assert.deepEqual(winGems(0, 50, -300), { n: 0, acc: 50 }, '진 판은 빼지 않는다');
  assert.deepEqual(winGems(3, 0, 6000), { n: 1, acc: 0 });
  const huge = winGems(7, 0, 600 * LEAGUES[7].bb);
  assert.equal(huge.n, WIN_GEMS_MAX, '아주 큰 팟도 한 판에 상한까지');
  assert.ok(huge.acc < LEAGUES[7].gemPer, '상한을 넘은 몫은 쌓아 두지 않는다');
  LEAGUES.forEach((l, i) => {
    assert.ok(l.gemPer > 0 && l.gemPer % l.unit === 0, l.name + ': 칩 단위로 떨어진다');
    assert.ok(l.gemPer >= 3 * l.bb, l.name + ': 블라인드만 가져가는 판으로는 바로 받지 않는다 (소량)');
    if (i) assert.ok(l.gemPer / l.bb <= LEAGUES[i - 1].gemPer / LEAGUES[i - 1].bb, l.name + ': 높은 리그일수록 블라인드 대비로 덜 인색하다');
  });
  // 판으로: 사람 하나와 AI 다섯. 자수정 줄은 딴 사람에게만, 팟을 나눠 주기 전에 오고, 모두 합하면 딴 칩(순이익)의 합에 비례한다
  for (const lg of [0, 3, 7]) {
    const rng = E.rng32(700 + lg), room = R.createRoom('gem' + lg, { league: lg });
    const buy = room.bb * 100;
    R.join(room, { uid: 'h', name: 'h', stack: buy });
    R.maintain(room, { rng, name: () => 'b' });
    const me = R.seatOf(room, 'h');
    let won = 0, got = 0, wins = 0;
    for (let i = 0; i < 400; i++) {
      room.seats.forEach((x) => { if (x) x.stack = x.uid ? buy : room.botBuy; });
      room.hand = null;
      const all = [...R.begin(room, rng)];
      while (R.active(room)) { const t = R.toAct(room); all.push(...R.action(room, t, room.seats[t].bot ? R.botAction(room, t, rng, { iters: 20 }) : decide(room.hand, t, STYLES[1], rng, { iters: 20 }))); }
      const net = room.seats[me].stack - buy, gems = all.filter((e) => e.t === 'gem');
      if (net > 0) { won += net; wins++; }
      for (const g of gems) {
        assert.equal(g.only, 'h', '사람에게만 (AI 는 받지 않는다)');
        assert.ok(all.indexOf(g) < all.findIndex((e) => e.t === 'award'), '팟을 나눠 주기 전에');
        assert.ok(net > 0, '딴 판에서만');
        assert.equal(g.hand, room.handNo);
        got += g.n;
      }
      assert.ok(!R.mask(all, (me + 1) % 6, 'x').some((e) => e.t === 'gem'), '다른 사람에게는 보이지 않는다');
    }
    assert.equal(got, Math.floor(won / LEAGUES[lg].gemPer), LEAGUES[lg].name + ': 딴 칩 ' + won + ' → 자수정 ' + got);
    assert.equal(room.seats[me].gemAcc, won - got * LEAGUES[lg].gemPer, '남은 몫이 자리에 남아 있다');
    assert.equal(room.seats[me].sess.gems, got, '앉은 동안 받은 자수정');
    assert.ok(wins > 20 && got > 0, '이긴 판이 있고 자수정도 받았다');
    assert.ok(!('gemAcc' in R.view(room, me).seats[me]), '화면에 보내는 상태에는 없다');
  }
  // 비공개 방에서는 자수정을 주지 않는다 (2026-12-17 사용자: "비공개 방은 자수정 얻기 안되도록"). 공개 방 · 게임 시작 테이블은 준다
  assert.deepEqual(['auto', 'open', 'private'].map((kind) => R.gemRoom(R.createRoom('k', { code: kind === 'auto' ? null : 'ABCDEF', kind }))), [true, true, false]);
  assert.equal(R.gemRoom(R.createRoom('old', { code: 'ABCDEF' })), false, '종류가 없던 때의 코드 방은 비공개로 본다');
  for (const kind of ['private', 'open']) {
    const rng = E.rng32(kind === 'open' ? 91 : 92), room = R.createRoom('pv', { league: 0, code: 'ABCDEF', kind });
    R.join(room, { uid: 'a', name: 'a', stack: 2000 }); R.join(room, { uid: 'b', name: 'b', stack: 2000 });
    let gems = 0, wonA = 0;
    for (let i = 0; i < 120; i++) {
      room.seats.forEach((x) => { if (x) x.stack = 2000; });
      room.hand = null;
      const all = [...R.begin(room, rng)];
      // b 가 늘 접어 a 에게 칩을 몰아준다 (아는 사람끼리 주고받는 경우)
      while (R.active(room)) { const t = R.toAct(room); all.push(...R.action(room, t, room.seats[t].uid === 'b' ? { type: 'fold', muck: true } : { type: 'raise', to: 100 })); }
      gems += all.filter((e) => e.t === 'gem').reduce((s, e) => s + e.n, 0);
      wonA += Math.max(0, room.seats[R.seatOf(room, 'a')].stack - 2000);
    }
    assert.ok(wonA >= 1000, '칩은 몰렸다: ' + wonA);
    if (kind === 'private') { assert.equal(gems, 0, '비공개 방에서는 자수정이 없다'); assert.ok(room.seats.every((x) => !x || !x.gemAcc), '쌓아 두지도 않는다'); }
    else assert.equal(gems, Math.floor(wonA / LEAGUES[0].gemPer), '공개 방은 그대로 받는다');
  }
  ok('판에서 딴 칩에 비례하는 자수정: 리그마다 비율 · 남은 몫 넘김 · 한 판 상한 · 딴 사람에게만 · 팟보다 먼저 · 비공개 방은 없음');
}
{
  // 2026-12-17 사용자: "게임 도중에 한턴동안 아무 행동 하지 않으면(웹사이트 끄거나 나가더라도) 메인 화면으로 복귀"
  const rng = E.rng32(1217), room = R.createRoom('idle', { league: 0, code: 'IDLEAA', kind: 'private' });
  for (const u of ['a', 'b', 'c']) R.join(room, { uid: u, name: u, stack: 2000 });
  R.begin(room, rng);
  const h = room.hand, bbSeat = h.players.find((p) => p.bet === room.bb).seat, bbUid = room.seats[bbSeat].uid;
  // 빅 블라인드 차례까지 모두 따라간다 → 빅 블라인드가 시간을 넘긴다 (체크가 공짜라 판에는 남는다)
  while (R.toAct(room) !== bbSeat) { const t = R.toAct(room); assert.ok(R.action(room, t, { type: 'call' })); assert.ok(!room.seats[t].leaving, '제때 움직인 사람은 그대로 앉아 있다'); }
  const ev = R.timeout(room), s = room.seats[bbSeat];
  assert.ok(ev[0].auto && ev[0].kind === 'check', '공짜면 체크로 넘긴다');
  assert.ok(s.leaving && s.away === 1, '한 번의 시간 초과로 일어난 것으로 친다');
  const kick = ev.filter((e) => e.t === 'kick');
  assert.deepEqual(kick, [{ t: 'kick', only: bbUid, idle: true }], '그 사람에게만 가는 줄로 알린다');
  assert.ok(R.mask(ev, bbSeat, bbUid).some((e) => e.t === 'kick') && !R.mask(ev, (bbSeat + 1) % 3, 'x').some((e) => e.t === 'kick') && !R.mask(ev, -1, null).some((e) => e.t === 'kick'), '다른 사람 화면에는 가지 않는다');
  // 남은 판: 그 자리는 기다리지 않고 자동으로 둔다 (나가려는 사람과 같다)
  let autos = 0;
  for (let k = 0; R.active(room); k++) {
    assert.ok(k < 60);
    const t = R.toAct(room);
    if (t === bbSeat) { assert.equal(R.autoSeat(room), bbSeat, '시간을 넘긴 자리는 자동으로 둔다'); autos++; R.action(room, t, R.botAction(room, t, rng)); } else { assert.equal(R.autoSeat(room), -1); R.action(room, t, { type: 'check' }) || R.action(room, t, { type: 'call' }); }
  }
  assert.ok(autos >= 1, '판이 끝날 때까지 그 자리의 차례가 왔다');
  const left = room.seats[bbSeat].stack, m = R.maintain(room, { rng, name: () => 'ai' });
  assert.equal(room.seats[bbSeat], null, '판이 끝나면 자리가 빈다');
  assert.deepEqual(m.credits.map((c) => [c.uid, c.amount, c.reason]), [[bbUid, left, 'away']], '남은 칩은 그대로 돌려준다');
  assert.ok(m.events.some((e) => e.t === 'leave' && e.seat === bbSeat) && m.events.some((e) => e.t === 'kick' && e.only === bbUid && e.amount === left));
  assert.equal(room.seats.filter((x) => x && !x.bot).length, 2, '다른 두 사람은 그대로');
  // 접어야 하는 자리에서 시간을 넘기면: 접고, 바로 자리를 비울 수 있다 (일어나기와 같다)
  const room2 = R.createRoom('idle2', { league: 0, code: 'IDLEBB', kind: 'private' });
  for (const u of ['a', 'b', 'c']) R.join(room2, { uid: u, name: u, stack: 2000 });
  R.begin(room2, rng);
  const t2 = R.toAct(room2), u2 = room2.seats[t2].uid, ev2 = R.timeout(room2);
  assert.ok(ev2[0].auto && ev2[0].kind === 'fold' && room2.seats[t2].leaving && ev2.some((e) => e.t === 'kick' && e.only === u2 && e.idle));
  const out = R.leave(room2, u2);
  assert.ok(out.done && out.credit === 2000 && room2.seats[t2] === null, '접은 사람은 판이 끝나기 전에도 칩을 돌려받고 일어난다');
  // AI 의 차례에는 시간 초과가 없다 (자리 표시가 바뀌지 않는다)
  const room3 = R.createRoom('idle3', { league: 0 });
  R.join(room3, { uid: 'a', name: 'a', stack: 2000 });
  R.maintain(room3, { rng, name: () => 'ai', fill: true });
  R.begin(room3, rng);
  for (let k = 0; k < 12 && R.active(room3) && R.autoSeat(room3) < 0; k++) R.action(room3, R.toAct(room3), { type: 'call' });
  if (R.active(room3) && R.autoSeat(room3) >= 0) { const b = R.toAct(room3), e3 = R.timeout(room3); assert.ok(!e3.some((e) => e.t === 'kick') && !room3.seats[b].leaving && !room3.seats[b].away); }
  ok('한 턴을 흘려보내면 일어난다: 체크·폴드로 넘기고 · 그 사람에게만 알리고 · 남은 판은 자동 · 판이 끝나면 칩을 돌려주고 자리를 비움');
}
// 꾸미기 (모자 · 안경 · 목 장식)
{
  const rng = E.rng32(77);
  assert.equal(GEAR.length, 18);
  assert.equal(new Set(GEAR.map((g) => g.id)).size, GEAR.length, '이름이 겹치지 않는다');
  assert.deepEqual(SLOTS, ['head', 'face', 'neck']);
  assert.deepEqual(SLOTS.map((s) => gearIn(s).length), [8, 6, 4]);
  for (const s of SLOTS) { const l = gearIn(s); assert.ok(l.every((g, i) => g.price > 0 && Number.isInteger(g.price) && (!i || g.price >= l[i - 1].price)), s + ': 값이 싼 것부터'); }
  assert.equal(GEAR.reduce((a, g) => a + g.price, 0), 1160);
  assert.ok(GEAR.every((g) => !SKINS.some((k) => k.id === g.id) && !DECKS.some((d) => d.id === g.id)), '캐릭터 · 세트와 이름이 겹치지 않는다');
  // 그림: 목록의 꾸미기는 모두 그림이 있고, 그림만 있는 것도 없다. 어느 캐릭터에 씌워도 그려진다.
  for (const s of SLOTS) assert.deepEqual([...GEAR_ART[s]].sort(), gearIn(s).map((g) => g.id).sort(), s + ': 그림과 목록이 같다');
  const plain = avatar('cat');
  for (const k of SKINS) for (const g of GEAR) {
    const svg = avatar(k.id, { [g.slot]: g.id });
    assert.ok(svg.length > avatar(k.id).length + 40 && svg.startsWith('<svg class="avt"') && svg.endsWith('</svg>') && !/NaN|undefined|Infinity/.test(svg), k.id + ' + ' + g.id);
  }
  assert.equal(avatar('cat', null), plain);
  assert.equal(avatar('cat', {}), plain);
  assert.equal(avatar('cat', { head: 'nope', face: 'cap', neck: 7 }), plain, '모르는 꾸미기 · 칸이 다른 꾸미기는 그리지 않는다');
  assert.equal(avatar('nope', { head: 'cap' }), avatar('potato', { head: 'cap' }), '모르는 캐릭터는 감자');
  // 높은 모자는 머리가 높은 캐릭터에서 줄여 그린다 (동그라미 밖으로 나가지 않게)
  const sc = (svg) => Number(/scale\(([\d.]+)\)">(?!.*scale\()/s.exec(svg)[1]);
  assert.ok(sc(avatar('ghost', { head: 'party' })) < sc(avatar('potato', { head: 'party' })));
  // 쓰고 있는 것 정리
  assert.deepEqual(wornGear({ head: 'cap', face: 'sun', neck: 'bow' }), { head: 'cap', face: 'sun', neck: 'bow' });
  assert.deepEqual(wornGear({ head: 'sun', face: 'cap', neck: 'nope', tail: 'cap' }), null, '칸이 다르거나 모르는 것은 뺀다');
  assert.deepEqual(wornGear({ head: 'cap', face: 'sun' }, ['sun']), { face: 'sun' }, '가진 것만');
  for (const bad of [null, undefined, 'cap', 3, [], { head: null }, { head: {} }]) assert.equal(wornGear(bad), null);
  assert.deepEqual(ownedGear(['sun', 'nope', 'cap', 'sun']), ['cap', 'sun'], '가진 목록은 아는 것만 · 목록 순서로');
  assert.deepEqual(ownedGear(null), []);
  assert.equal(gearOf('cowboy').price, 150);
  assert.equal(gearOf('nope'), null);
  // 자리 · 입장 · 현재 상태에 실린다 (없으면 싣지 않는다)
  const room = R.createRoom('g');
  const j = R.join(room, { uid: 'u', name: 'u', skin: 'cat', gear: { head: 'cowboy', face: 'sun', junk: 1 }, stack: 10000 });
  assert.deepEqual(j.events.find((e) => e.t === 'join').gear, { head: 'cowboy', face: 'sun' });
  assert.deepEqual(R.view(room, 0).seats[0].gear, { head: 'cowboy', face: 'sun' });
  const j2 = R.join(R.createRoom('g2'), { uid: 'v', name: 'v', stack: 10000 });
  assert.ok(!('gear' in j2.events[0]) && j2.events[0].skin === 'potato');
  // 판 도중에 줄을 선 사람도 앉을 때 꾸미기가 실린다
  const rq = R.createRoom('gq');
  R.join(rq, { uid: 'a', name: 'a', stack: 10000 });
  R.maintain(rq, { rng, name: () => 'ai', fill: true });
  R.begin(rq, rng);
  for (const x of rq.seats) if (x && x.bot) { rq.seats[rq.seats.indexOf(x)] = x; }
  const q = R.join(rq, { uid: 'b', name: 'b', gear: { neck: 'chain' }, stack: 10000 });
  if (q.queued) {
    while (R.active(rq)) R.action(rq, R.toAct(rq), { type: 'fold' });
    const m = R.maintain(rq, { rng, name: () => 'ai', fill: true });
    const jb = m.events.find((e) => e.t === 'join' && e.name === 'b');
    assert.deepEqual(jb.gear, { neck: 'chain' });
  }
  // AI 의 꾸미기: 리그가 높을수록 자주 · 그 리그에서 살 만한 값까지만 · 칸이 맞는 것만 · 대개 하나
  const cap = [40, 60, 90, 120, 150, 200, 200, 200];
  let prev = 0;
  for (let lg = 0; lg < RANKS; lg++) {
    let worn = 0, one = 0; const N = 6000;
    for (let i = 0; i < N; i++) {
      const g = botGear(lg, rng);
      if (!g) continue;
      worn++;
      const ids = Object.entries(g);
      if (ids.length === 1) one++;
      assert.ok(ids.length >= 1 && ids.length <= 3 && ids.every(([s, id]) => gearOf(id) && gearOf(id).slot === s && gearOf(id).price <= cap[lg]), LEAGUES[lg].name + ' ' + JSON.stringify(g));
    }
    const p = worn / N;
    assert.ok(p > prev + 0.03 && p < 0.7, LEAGUES[lg].name + ': 높은 리그일수록 자주 꾸민다 ' + p);
    assert.ok(one / worn > 0.6 && one / worn < 0.8, LEAGUES[lg].name + ': 대개 하나만 ' + one / worn);
    prev = p;
  }
  assert.ok(botGear(99, rng) === null || typeof botGear(99, rng) === 'object');
  // 새로 앉는 AI 도 꾸미기를 갖고 앉는다 (자리와 입장 소식에 같은 값)
  let seen = 0, total = 0;
  for (let i = 0; i < 80; i++) {
    const rm = R.createRoom('gb' + i, { league: 5 });
    R.join(rm, { uid: 'u', name: 'u', stack: rm.minBuy });
    const m = R.maintain(rm, { rng, name: () => 'b' + i, fill: true });
    for (const e of m.events.filter((x) => x.t === 'join' && x.name !== 'u')) {
      total++;
      const seat = rm.seats[e.seat];
      assert.deepEqual(e.gear || null, seat.gear);
      assert.deepEqual(R.view(rm, 0).seats[e.seat].gear || null, seat.gear);
      if (seat.gear) seen++;
    }
  }
  assert.ok(seen / total > 0.3 && seen / total < 0.66, '마스터 리그의 AI 는 절반쯤 꾸민다: ' + seen + '/' + total);
  ok('꾸미기: 목록 · 그림 · 정리 · 자리와 입장에 실림 · AI 의 꾸미기');
}
// 테이블 기억 (2026-12-17 사용자: "계속 올인만 해본 결과 ai들은 전부 자기가 높은 패 안나올때까지 거절만 해"):
// AI 는 같은 테이블에서 본 큰 수를 기억하고, 같은 사람이 거듭하면 넓게 받는다. 한두 번으로는 달라지지 않고, 성향마다 빠르기가 다르다.
{
  // 읽기: 내가 앉은 뒤의 판만, 최근 MEM_SEEN 판만
  assert.equal(recall(null, 0), null);
  assert.equal(recall([[3, 1, 0]], 3), null, '앉기 전의 판은 모른다');
  const lst = []; for (let i = 1; i <= 14; i++) lst.push([i, i % 2 ? 1 : 0, i === 13 ? 1 : i === 11 ? 3 : 0]);
  const r = recall(lst, 0);
  assert.equal(r.n, MEM_SEEN); assert.equal(r.jam, 5); assert.equal(r.weak, 1); assert.equal(r.strong, 1); assert.equal(r.big + r.post, 0);
  assert.deepEqual(recall([[5, 2, 0], [6, 4, 0], [7, 3, 0]], 5), { n: 2, jam: 1, big: 1, post: 1, weak: 0, strong: 0 });
  // 믿는 정도: 한두 번은 누구도 움직이지 않는다. 잘 안 접는 성향(곰)이 가장 먼저, 신중한 성향(바위)이 가장 늦게 믿고, 여섯 번이면 모두 믿는다
  for (const st of STYLES) { assert.equal(trust(1, st), 0); assert.equal(trust(2, st), 0); assert.equal(trust(6, st), 1); assert.ok(trust(4, st) >= trust(3, st)); }
  const bear = STYLES[3], rock = STYLES[0];
  assert.ok(trust(3, bear) > 0.4 && trust(3, rock) < 0.1 && trust(3, rock) > 0, '세 번째에 곰은 꽤, 바위는 아주 조금');
  assert.ok(STYLES.every((st) => trust(3, st) <= trust(3, bear) && trust(3, st) >= trust(3, rock)));

  // 판마다 적기: 프리플랍 올인(1) · 크게 올림(2) · 플랍 이후 팟만큼(4). 따라가기만 한 사람은 0. 최근 12판만 남는다.
  const rng = E.rng32(404);
  const room = R.createRoom('mem', { league: 0 });
  R.join(room, { uid: 'h', name: 'h', stack: room.bb * 100 });
  R.maintain(room, { rng, name: () => 'b' });
  assert.ok(room.seats.every(Boolean));
  const hs = R.seatOf(room, 'h'), foldAll = () => { let g = 0; while (R.active(room) && g++ < 40) { const t = R.toAct(room); R.action(room, t, { type: t === hs ? 'check' : 'fold' }); } };
  const fresh = () => { room.seats.forEach((x) => { x.stack = room.bb * 100; }); room.hand = null; R.begin(room, rng); };
  const toHuman = (how) => { let g = 0; while (R.active(room) && R.toAct(room) !== hs && g++ < 20) R.action(room, R.toAct(room), { type: how || 'fold' }); };
  // (가) 사람이 프리플랍에 올인하고 모두 접는다
  fresh(); toHuman();
  if (R.active(room)) { R.action(room, hs, { type: 'raise', to: E.legal(room.hand).maxTo }); foldAll(); }
  assert.ok(!R.active(room));
  const last = () => room.seats[hs].rec[room.seats[hs].rec.length - 1];
  assert.deepEqual(last(), [room.handNo, 1, 0], '올인한 판: 표시 1, 패는 안 보였다');
  assert.ok(room.seats.every((x, i) => i === hs || x.rec[x.rec.length - 1][1] === 0), '접기만 한 AI 는 표시가 없다');
  // (나) 크게 올림: 블라인드의 8배 (올인은 아니다)
  fresh(); toHuman('fold');
  if (R.active(room) && E.legal(room.hand).canRaise) { R.action(room, hs, { type: 'raise', to: room.bb * 8 }); foldAll(); assert.deepEqual(last(), [room.handNo, 2, 0], '크게 올린 판: 표시 2'); }
  else foldAll();
  // (다) 보통 크기(3배)는 적지 않는다
  fresh(); toHuman('fold');
  if (R.active(room) && E.legal(room.hand).canRaise) { R.action(room, hs, { type: 'raise', to: room.bb * 3 }); foldAll(); assert.deepEqual(last(), [room.handNo, 0, 0], '보통 레이즈는 표시가 없다'); }
  else foldAll();
  // (라) 플랍 이후 팟만큼 걸기: 모두 따라와 플랍을 보고, 사람이 팟만큼 건다. 쇼다운까지 가면 보인 패의 세기도 적는다
  {
    fresh();
    let g = 0, bet = false;
    while (R.active(room) && g++ < 200) {
      const t = R.toAct(room), h = room.hand, L = E.legal(h);
      if (t === hs && h.street === 1 && !bet && L.canRaise) { bet = true; R.action(room, t, { type: 'raise', to: Math.min(L.maxTo, L.bet + L.pot) }); }
      else R.action(room, t, { type: L.canCheck ? 'check' : 'call' });
    }
    assert.ok(bet, '플랍에서 팟만큼 걸었다');
    const e = last();
    assert.equal(e[0], room.handNo); assert.equal(e[1], 4, '플랍 이후 팟만큼: 표시 4'); assert.ok(e[2] >= 1 && e[2] <= 3, '쇼다운에서 보인 패의 세기');
  }
  // (마) 쇼다운에서 보인 패: 프리플랍 올인은 손에 든 두 장으로 본다 (7 2 는 약함, A A 는 좋음)
  for (const [cards, want] of [['7s 2h', 1], ['As Ah', 3], ['Ts 9s', 2]]) {
    fresh(); toHuman('fold');
    if (!R.active(room)) continue;
    room.hand.players[hs].hole = C(cards);
    R.action(room, hs, { type: 'raise', to: E.legal(room.hand).maxTo });
    let g = 0, called = false;
    while (R.active(room) && g++ < 40) { const t = R.toAct(room); R.action(room, t, { type: called ? 'fold' : 'call' }); called = true; }
    assert.deepEqual(last(), [room.handNo, 1, want], cards + ' 로 올인한 것이 보였다');
  }
  for (let i = 0; i < 20; i++) { fresh(); foldAll(); }
  assert.ok(room.seats.every((x) => x.rec.length === 12), '최근 12판만 남긴다');
  // 화면으로는 가지 않는다
  fresh();
  const leak = JSON.stringify(R.view(room, hs));
  assert.ok(!/"rec"|"note"|"sat"|"plan"/.test(leak), '기억 · 앉은 판 · 떠날 판은 화면에 보내지 않는다');
  foldAll();

  // 거듭 올인한 사람을 상대로: 좋은 패가 아니어도 괜찮은 패면 받는다. 기억이 없거나(read: null) 한두 번만 봤으면 예전처럼 접는다.
  const face = (style, hole, shoves, opts) => {
    const rm = R.createRoom('mem2', { league: 0 });
    R.join(rm, { uid: 'h', name: 'h', stack: rm.bb * 100 });
    R.maintain(rm, { rng: E.rng32(5), name: () => 'b' });
    const me = R.seatOf(rm, 'h');
    rm.seats.forEach((x) => { if (x.bot) x.style = style; });
    const one = (shove) => {
      rm.seats.forEach((x) => { x.stack = rm.bb * 100; }); rm.hand = null; R.begin(rm, E.rng32(900 + rm.handNo));
      let g = 0;
      while (R.active(rm) && R.toAct(rm) !== me && g++ < 20) R.action(rm, R.toAct(rm), { type: 'fold' });
      if (!R.active(rm)) return null;
      R.action(rm, me, shove ? { type: 'raise', to: E.legal(rm.hand).maxTo } : { type: 'fold' });
      return R.active(rm) ? R.toAct(rm) : null;
    };
    // 사람이 큰 블라인드인 판은 모두 접어서 사람 차례가 오지 않는다: 올인을 shoves 번 채울 때까지 판을 돌린다
    for (let done = 0, guard = 0; done < shoves && guard < 40; guard++) { if (one(true) != null) done++; let g = 0; while (R.active(rm) && g++ < 20) R.action(rm, R.toAct(rm), { type: 'fold' }); }
    let seat = null, tries = 0;
    while (seat == null && tries++ < 12) { seat = one(true); if (seat == null) { let g = 0; while (R.active(rm) && g++ < 20) R.action(rm, R.toAct(rm), { type: 'fold' }); } }
    assert.ok(seat != null && rm.seats[seat].bot, 'AI 가 올인을 받는 자리');
    rm.hand.players[seat].hole = C(hole);
    const out = {};
    const a = R.botAction(rm, seat, () => 0.5, { out, ...(opts || {}) });
    return { a, out, rm, seat, me };
  };
  // A 9 (다른 무늬): 올인 한 번에는 누구도 받지 않는 패
  for (let st = 0; st < STYLES.length; st++) {
    assert.equal(face(st, 'As 9h', 0).a.type, 'fold', STYLES[st].key + ': 처음 보는 올인에는 접는다');
    assert.equal(face(st, 'As 9h', 2).a.type, 'fold', STYLES[st].key + ': 두 번 본 것으로는 달라지지 않는다');
    const six = face(st, 'As 9h', 6);
    assert.equal(six.a.type, 'call', STYLES[st].key + ': 여섯 번 거듭 올인한 사람에게는 받는다');
    assert.ok(six.out.adapt > 0.9 && six.out.range > 0.2);
    assert.equal(face(st, 'As 9h', 6, { read: null }).a.type, 'fold', STYLES[st].key + ': 기억이 없으면 예전처럼 접는다');
    assert.equal(face(st, '7s 2h', 6).a.type, 'fold', STYLES[st].key + ': 그래도 아무 패로나 받지는 않는다');
  }
  // 성향마다 빠르기가 다르다: 세 번 본 뒤 K T 같은 무늬는 곰만 받고, 여섯 번 뒤의 넓이는 곰 > 불 > 여우 > 보통 > 바위
  const after3 = STYLES.map((_, st) => face(st, 'Ks Ts', 3).out.range);
  assert.ok(after3[3] > 2 * after3[0] && after3[3] > after3[4] && after3[4] > after3[2] && after3[2] > after3[1] && after3[1] > after3[0], '세 번 본 뒤: ' + after3.map((x) => x.toFixed(3)).join(' '));
  const after6 = STYLES.map((_, st) => face(st, 'Ks Ts', 6).out.range);
  assert.ok(after6[3] > after6[4] && after6[4] > after6[2] && after6[2] > after6[1] && after6[1] > after6[0], '여섯 번 본 뒤: ' + after6.map((x) => x.toFixed(3)).join(' '));
  assert.ok(after6[0] > 0.2 && after6[0] < 0.35 && after6[3] > 0.45 && after6[3] <= 0.7);
  // 이미 다른 사람이 받았으면 훨씬 조심한다
  {
    const f = face(1, 'As 9h', 6);
    R.action(f.rm, f.seat, { type: 'call' });
    if (R.active(f.rm) && f.rm.seats[R.toAct(f.rm)].bot) {
      const t = R.toAct(f.rm), out = {};
      f.rm.hand.players[t].hole = C('Ad 9c');
      const a = R.botAction(f.rm, t, () => 0.5, { out });
      assert.ok(out.range < f.out.range * 0.75, '받은 사람이 있으면 좁힌다: ' + out.range + ' < ' + f.out.range);
      assert.equal(a.type, 'fold');
    }
  }
  // 새로 앉은 AI 는 앉기 전의 판을 모른다
  {
    const f = face(3, 'As 9h', 6);
    f.rm.seats[f.seat].sat = f.rm.handNo - 1; // 이번 판 바로 전에 앉았다
    const out = {};
    assert.equal(R.botAction(f.rm, f.seat, () => 0.5, { out }).type, 'fold', '방금 앉은 AI 는 처음 보는 올인이다');
    assert.ok(!out.adapt);
    assert.equal(R.readOf(f.rm, f.seat, f.me), null);
    assert.equal(R.readOf(f.rm, f.me, f.seat), null, '사람 자리는 기억으로 두지 않는다');
  }
  // Claude 의 수 다듬기: 기억으로 넓혀서 규칙이 받자고 하면, 큰 금액이어도 받는다. 기억이 없으면 예전처럼 Claude 대로 접는다.
  {
    const f = face(1, 'As 9h', 6);
    assert.deepEqual(R.steady(f.rm, { type: 'fold' }, f.a, f.out), { type: 'call' }, '거듭 올인한 사람: 규칙대로 받는다');
    assert.deepEqual(R.steady(f.rm, { type: 'fold' }, { type: 'call' }, {}), { type: 'fold' }, '기억이 없으면 Claude 대로 접는다');
    f.rm.hand.players[f.seat].hole = C('Qs 7h'); // 규칙은 접는 패 (상위 절반 조금 아래): 기억이 있으면 Claude 가 받겠다는 것을 막지 않는다
    const q = preflopPct(C('Qs 7h'));
    assert.ok(q < 0.5 && q > 0.36, 'Q 7: ' + q);
    assert.deepEqual(R.steady(f.rm, { type: 'call' }, { type: 'fold' }, { adapt: 1 }), { type: 'call' });
    assert.deepEqual(R.steady(f.rm, { type: 'call' }, { type: 'fold' }, {}), { type: 'fold' });
  }
  // 일어났다가 같은 테이블에 다시 앉아도 기억은 남는다 (그 사이 판이 지나도 그 사람의 마지막 판들을 기억한다)
  {
    const f = face(1, 'As 9h', 6);
    let g = 0; while (R.active(f.rm) && g++ < 20) R.action(f.rm, R.toAct(f.rm), { type: 'fold' });
    const before = f.rm.seats[f.me].rec.slice();
    assert.ok(before.filter((e) => e[1] === 1).length >= 6);
    const out = R.leave(f.rm, 'h');
    assert.ok(out.done && R.seatOf(f.rm, 'h') < 0 && f.rm.memo && f.rm.memo.h);
    assert.ok(!/"memo"|"rec"/.test(JSON.stringify(R.view(f.rm, -1))));
    const j = R.join(f.rm, { uid: 'h', name: 'h', stack: f.rm.bb * 100 });
    assert.ok(j && !j.queued);
    assert.deepEqual(f.rm.seats[R.seatOf(f.rm, 'h')].rec, before, '다시 앉으면 그 기록이 따라온다');
    assert.ok(!f.rm.memo.h);
    // 큰 수를 둔 적이 없는 사람은 남기지 않는다 · 여섯 사람까지만 남긴다
    const rm = R.createRoom('memo', { league: 0 });
    for (let i = 0; i < 8; i++) { R.join(rm, { uid: 'p' + i, name: 'p' + i, stack: rm.bb * 50 }); rm.seats[R.seatOf(rm, 'p' + i)].rec = [[1, i === 7 ? 0 : 1, 0]]; R.leave(rm, 'p' + i); }
    assert.deepEqual(Object.keys(rm.memo), ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], '여섯 사람까지, 큰 수를 둔 사람만');
  }
  ok('테이블 기억: 큰 수를 판마다 적음 · 한두 번은 그대로 · 거듭 올인하면 넓게 받음 · 성향마다 다름 · 다시 앉아도 기억 · 화면에 안 보냄');
}
console.log(n + ' groups passed');
