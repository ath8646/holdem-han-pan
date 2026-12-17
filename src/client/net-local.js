// 서버 없이 이 브라우저 안에서 도는 테이블(데모·연습). 서버와 같은 room 로직을 쓰고, 기록은 이 브라우저에만 남긴다.
// 친구·선물·친구 방은 진짜 상대가 없으니 예시 친구로 흐름만 보여 준다(선물은 골드가 줄지 않는다).
import { tr, handKo } from './i18n.js';
import * as R from '../core/room.js';
import { cryptoRng, rng32 } from '../core/engine.js';
import { SKINS, DECKS, ownedDecks, canWearDeck } from '../core/skins.js';
import { SLOTS, gearOf, wornGear, ownedGear } from '../core/gear.js';
import { LEAGUES, rankFor, gemsFor, FIRST_WIN_GEMS, TUT_GEMS, ATTEND } from '../core/leagues.js';
import { GIFT, newCode, dayStart, normNick } from '../core/social.js';
import { pickBotName } from '../core/names.js';

const KEY = 'holdem-han-pan:v2';
const SAMPLE = () => [
  { name: tr('sample.f1'), skin: 'cat', set: 'crane', gear: { head: 'beanie' }, state: 'friend', league: 1, stats: { hands: 412, wins: 131, big: 9600, bestName: handKo(6) } },
  { name: tr('sample.f2'), skin: 'penguin', set: 'gear', gear: { face: 'sun', neck: 'bow' }, state: 'friend', league: 3, stats: { hands: 2380, wins: 702, big: 415000, bestName: handKo(8) } },
  { name: tr('sample.f3'), skin: 'rabbit', state: 'in', league: 0, stats: { hands: 37, wins: 9, big: 1420, bestName: handKo(2) } },
];
// 연습 모드의 예시 랭킹 (진짜 랭킹은 온라인에서): 나는 이 사람들 사이에 골드대로 끼어든다
const RANKS = [['sample.r0', 'robot', 92000000, { head: 'fedora', neck: 'chain' }], ['sample.r1', 'ghost', 31000000, { face: 'star' }], ['sample.f2', 'penguin', 8600000, { face: 'sun', neck: 'bow' }], ['tut.bot1', 'panda', 3150000], ['sample.r4', 'fox', 940000, { head: 'cowboy' }],
  ['sample.f1', 'cat', 245000, { head: 'beanie' }], ['sample.r6', 'frog', 98000], ['sample.r7', 'bear', 41200, { face: 'round' }], ['sample.r8', 'chick', 15800], ['sample.f3', 'rabbit', 6400]]; // 이름은 언어 파일의 열쇠 · 넷째는 꾸미기
const fail = (code) => { const e = new Error(code); e.code = code; return e; };
const zero = () => ({ hands: 0, wins: 0, big: 0, best: 0, bestName: '' });
const fresh = () => ({ attN: 0, attDay: 0, name: tr('me.default'), gold: R.RULES.startGold, gems: 0, gemLeague: 0, league: 0, role: 'player', stats: zero(), settings: { sound: 1, haptic: 1, speed: 1, league: 0 }, skin: 'potato', skins: ['potato'], deck: 'classic', decks: ['classic'], gear: {}, gears: [], friends: SAMPLE(), hist: [], giftDay: 0, giftSent: 0, tut: null });
const owns = (list, own, cur) => Array.isArray(own) && own.includes(cur) && own.every((id) => list.some((x) => x.id === id));

// 저장해 둔 값(또는 미리보기가 넘겨준 값)을 새 상태 위에 얹는다
function restore(d, s) {
  if (!s || (s.v !== 2 && s.v !== 3)) return d;
  const k = s.v === 2 ? 10 : 1; // 저장 형식 2 는 골드 단위가 10배 컸다 (0 하나를 뺀다)
  Object.assign(d.stats, s.stats); Object.assign(d.settings, s.settings);
  d.stats.big = Math.floor((Number(d.stats.big) || 0) / k);
  const gemChips = s.chipsCur === 'gem'; // 자수정 리그에 앉은 채로 저장했으면 그 칩은 자수정이다
  d.gold = Math.max(0, Math.floor((Math.round(Number(s.gold) || 0) + (gemChips ? 0 : Math.round(Number(s.chips) || 0))) / k));
  d.gems = Math.max(0, Math.floor(Number(s.gems) || 0) + (gemChips ? Math.round(Number(s.chips) || 0) : 0));
  d.gemLeague = Math.max(0, Math.min(7, Number(s.gemLeague) | 0));
  if (typeof s.name === 'string' && s.name) d.name = s.name.slice(0, 16);
  if (owns(SKINS, s.skins, s.skin)) { d.skins = s.skins; d.skin = s.skin; }
  // 세트: 산 세트는 그대로 두고, 낀 세트는 뒤에서(decks) 리그 세트까지 합쳐 확인한다 (리그 세트는 저장된 목록에 없어도 낄 수 있다)
  if (Array.isArray(s.decks)) d.decks = [...new Set(['classic', ...s.decks.filter((id) => DECKS.some((x) => x.id === id))])];
  if (typeof s.deck === 'string' && DECKS.some((x) => x.id === s.deck)) d.deck = s.deck;
  // 꾸미기: 아는 것만 남기고, 쓰고 있는 것은 가진 것 가운데서만
  d.gears = ownedGear(s.gears); d.gear = wornGear(s.gear, d.gears) || {};
  if (Array.isArray(s.friends)) d.friends = s.friends;
  if (Array.isArray(s.hist)) d.hist = s.hist.slice(0, 50).map((g) => (k === 1 ? g : { ...g, net: Math.trunc((Number(g.net) || 0) / k) }));
  d.giftDay = s.giftDay || 0; d.giftSent = Math.floor((s.giftSent || 0) / k); d.winDay = s.winDay || 0;
  d.freeDay = s.freeDay || 0; d.freeN = s.freeN || 0;
  d.attDay = s.attDay || 0; d.attN = Math.max(0, Number(s.attN) | 0);
  d.tut = ['done', 'skip', 'old'].includes(s.tut) ? s.tut : null;
  d.league = rankFor(d.gold, s.league);
  return d;
}
function load() {
  try { return restore(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return fresh(); } // 저장소를 못 쓰는 곳에서는 그냥 새로 시작한다
}

export function createLocal(opt) {
  const rng = opt.seed != null ? rng32(opt.seed) : cryptoRng();
  // opt.trial: 가입 없이 한 판 해 보기 — 이 브라우저에 아무것도 남기지 않고 늘 새로 시작한다
  const me = opt.trial ? fresh() : opt.snap && (opt.snap.v === 2 || opt.snap.v === 3) ? restore(fresh(), opt.snap) : load();
  const subs = [];
  let room = null, busy = false, token = 0;
  // 연습 모드의 비공개 방: 방 코드를 받은 예시 친구들(pals)이 몇 초 간격으로 하나씩 들어온다 (palAt = 다음 친구가 오는 때)
  let pals = [], palAt = 0;
  const pal = (f) => R.addBot(room, f.name, 1 + Math.floor(rng() * 3), Math.round((room.botBuy * (0.7 + 0.6 * rng())) / (room.unit * 5)) * room.unit * 5, f.skin, f.set, undefined, undefined, f.gear);
  const pack = () => ({ v: 3, name: me.name, gold: me.gold, gems: me.gems, gemLeague: me.gemLeague, chips: room && room.seats[0] ? room.seats[0].stack : 0, league: me.league, stats: me.stats, settings: me.settings, skin: me.skin, skins: me.skins, deck: me.deck, decks: me.decks, gear: me.gear, gears: me.gears, friends: me.friends, hist: me.hist, giftDay: me.giftDay, giftSent: me.giftSent, freeDay: me.freeDay, freeN: me.freeN, attDay: me.attDay, attN: me.attN, winDay: me.winDay, tut: me.tut });
  const save = () => { if (opt.trial) return; try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) { /* 무시 */ } };
  // 리그 세트: 오른 리그까지의 세트를 가진다
  const decks = () => { me.decks = ownedDecks(me.decks, me.league); if (!me.decks.includes(me.deck) || !canWearDeck(me.deck, me.league)) me.deck = 'classic'; };
  // 리그에 처음 오르면 자수정을 받는다 (이미 받은 리그 다음부터만)
  const rank = () => {
    me.league = rankFor(me.gold, me.league);
    const got = gemsFor(me.gemLeague, me.league);
    if (got > 0) { me.gems += got; me.gemGot = (me.gemGot || 0) + got; }
    me.gemLeague = Math.max(me.gemLeague, me.league);
    decks();
  };
  rank();
  // 판에서 칩을 따 받은 자수정('gem' 줄, room.js)은 화면에 보내기 전에 내 자수정에 더한다 (서버가 저장할 때 더하는 것과 같다).
  // 가입 없이 해 보는 한 판(trial)은 남지 않으니 자수정도 주지 않는다
  const emit = (ev) => {
    if (!ev || !ev.length) return;
    let m = R.mask(ev, 0, 'me');
    if (opt.trial) m = m.filter((e) => e.t !== 'gem');
    let got = 0;
    for (const e of m) if (e.t === 'gem') got += Number(e.n) || 0;
    if (got > 0) { me.gems += got; save(); }
    for (const f of subs) f(m);
  };
  const name = (rm) => pickBotName(rm, rng);
  const roll = () => { const d = dayStart(Date.now()); if (me.giftDay !== d) { me.giftDay = d; me.giftSent = 0; } };
  const freeRoll = () => { const d = dayStart(Date.now()); if (me.freeDay !== d) { me.freeDay = d; me.freeN = 0; } };
  if (!Number.isFinite(me.freeN)) { me.freeDay = 0; me.freeN = 0; }
  Object.defineProperty(me, 'free', { get: () => Math.max(0, R.RULES.freeMax - (me.freeDay === dayStart(Date.now()) ? me.freeN : 0)), configurable: true }); // 오늘 남은 무료 골드
  Object.defineProperty(me, 'att', { get: () => ({ n: me.attN || 0, today: me.attDay === dayStart(Date.now()) }), configurable: true }); // 출석 체크: 받은 칸 수 · 오늘 받았는지
  Object.defineProperty(me, 'firstWin', { get: () => me.winDay !== dayStart(Date.now()), configurable: true }); // 오늘 첫 승리의 자수정을 아직 받을 수 있는지
  const friend = (n) => me.friends.find((f) => f.name === n);
  const tally = (sm) => {
    const st = me.stats;
    st.hands++;
    if (sm.net > 0) st.wins++;
    if (sm.won > st.big) st.big = sm.won;
    if (sm.score > st.best) { st.best = sm.score; st.bestName = sm.name; }
  };
  // 판이 끝났으면 전적을 더한다. 오늘 처음 이긴 판이면 자수정을 받고, 화면에 알릴 이벤트를 돌려준다 (그 판의 이벤트 뒤에 보낸다)
  const finished = (ev) => {
    if (!room || !room.hand || !room.hand.done) return null;
    const sm = R.summarize(room.hand, ev)[0];
    let bonus = null;
    if (sm) {
      tally(sm);
      if (sm.won > 0 && me.firstWin && R.gemRoom(room)) { me.winDay = dayStart(Date.now()); me.gems += FIRST_WIN_GEMS; bonus = [{ t: 'bonus', gems: FIRST_WIN_GEMS }]; }
    }
    save();
    return bonus;
  };
  // 자리에서 일어날 때 그 자리의 결과를 기록에 남긴다 (한 판이라도 했을 때만)
  const record = (g) => { if (g && g.hands > 0) { me.hist.unshift({ at: Date.now(), league: g.league, friends: g.friends, hands: g.hands, net: g.net, best: g.bestName || '' }); me.hist.length = Math.min(me.hist.length, 50); } };
  // 지금 앉을 수 있는 가장 높은 리그 (예시 친구의 방은 이 리그로 열려 있다고 친다)
  const playable = () => { let i = Math.min(me.league, Number(me.settings.league) || 0); while (i > 0 && me.gold < LEAGUES[i].minBuy) i--; return i; };

  async function pump() {
    if (busy) return;
    busy = true;
    const tk = token;
    try {
      while (tk === token && room) {
        if (R.active(room)) {
          const seat = R.autoSeat(room);
          if (seat < 0) break; // 내 차례: act() 를 기다린다
          const a = R.botAction(room, seat, rng);
          const ev = R.action(room, seat, a, { think: R.thinkMs(room, a, rng) });
          const b = finished(ev); emit(ev); emit(b);
        } else {
          await opt.idle(); // 화면이 앞 판을 다 보여 준 뒤에 다음 판을 시작한다
          if (tk !== token || !room) break;
          const now = Date.now();
          const m = R.maintain(room, { rng, name, now }); // 공개 방이면 AI 가 사람이 들어오는 빈도로 하나씩 온다
          emit(m.events);
          if (m.dead || !R.humanReady(room)) break;
          if (pals.length && now >= palAt && room.seats.some((x) => !x)) { emit(pal(pals.shift())); palAt = now + 4000 + rng() * 8000; }
          const ev = R.begin(room, rng);
          if (ev.length) emit(ev);
          else await new Promise((r) => setTimeout(r, 1000)); // 판을 시작할 사람이 모자라다: 누가 올 때까지 기다린다
        }
      }
    } finally { busy = false; }
  }

  return {
    mode: 'local', me,
    on(f) { subs.push(f); },
    async init() { return true; },
    // target: { league } 내 리그의 테이블(게임 시작), { create, open } 방 만들기(공개 · 비공개), { friend } 친구 방
    async match(buyIn, target) {
      const lg = Math.max(0, Math.min(LEAGUES.length - 1, Number(target && target.league) || 0)), L = LEAGUES[lg];
      if (target && target.code) throw fail('demo_code');
      if (lg > me.league) throw fail('league_locked');
      if (!(buyIn >= L.minBuy && buyIn <= L.maxBuy) || buyIn % L.unit) throw fail('bad_buyin');
      if (buyIn > me.gold) throw fail('gold');
      token++;
      // 공개 방: 처음엔 혼자, AI 가 사람이 들어오는 빈도로 온다. 비공개 방: 예시 친구(방 코드를 받은 친구)만 온다 — 내가 만든 방이면 하나씩,
      // 친구 방으로 들어갈 때는 이미 앉아 있다. 게임 시작 테이블은 AI 가 바로 채운다.
      // 이 기기 안의 연습·체험(가입 없이 한 판)·데모에는 다른 사람이 없으니 게임 시작은 AI 가 바로 채운다 (온라인의 게임 시작은 있는 방으로 가고, 없으면 공개 방을 연다)
      const made = !!(target && target.create), kind = made && target.open === true ? 'open' : made || (target && target.friend) ? 'private' : 'auto';
      room = R.createRoom('local', kind === 'auto' ? { league: lg } : { league: lg, code: newCode(rng), kind });
      me.gold -= buyIn;
      R.join(room, { uid: 'me', name: me.name, skin: me.skin, gear: wornGear(me.gear, me.gears), set: me.deck, stack: buyIn, at: Date.now() });
      pals = kind === 'private' ? me.friends.filter((x) => x.state === 'friend').slice(0, 5) : [];
      palAt = Date.now() + 3000 + rng() * 4000;
      if (!made) { for (const f of pals) pal(f); pals = []; }
      R.maintain(room, { rng, name, now: Date.now() });
      save();
      return { view: R.view(room, 0), code: room.code, gold: me.gold };
    },
    async peek(target) { if (target.code) throw fail('demo_code'); if (!friend(target.friend)) throw fail('not_friend'); return { ok: true, league: playable() }; },
    ready() { pump(); },
    act(a) {
      if (!room) return;
      const ev = R.action(room, 0, a);
      if (!ev) return;
      const b = finished(ev); emit(ev); emit(b); pump();
    },
    async sitOut(on) { if (room) { R.sitOut(room, 'me', on); if (!on) pump(); } },
    async exchange(target) {
      const seat = room && room.seats[0];
      if (!seat) throw fail('bad_exchange');
      if (target - seat.stack > me.gold) throw fail('gold'); // 칩을 바꾸기 전에 골드부터 확인한다
      const r = R.setStack(room, 'me', target);
      if (!r) throw fail('bad_exchange');
      me.gold -= r.delta;
      save(); emit(r.events); pump();
      return { gold: me.gold, gems: me.gems, stack: target };
    },
    async leave() {
      token++;
      const s = room && room.seats[0];
      if (s) {
        // 판 도중에 일어나면 이미 낸 칩은 두고 간다 (그 판은 접은 것으로 센다)
        const p = R.active(room) && room.hand.players[0].inHand ? room.hand.players[0] : null;
        const credit = p ? p.stack : s.stack;
        if (p) { if (s.sess) s.sess.hands++; me.stats.hands++; }
        me.gold += credit;
        record(R.gameOf(room, s, credit));
        rank();
      }
      room = null; pals = [];
      save();
      return { gold: me.gold, gems: me.gems };
    },
    // 홀덤 배우기를 끝까지 했거나(done) 건너뛰었다: 처음 한 번만 적고, 끝까지 했으면 자수정 (건너뛰면 없음). 서버의 holdem_tutorial 과 같다
    async tutorial(done) {
      let got = 0;
      if (me.tut == null) { me.tut = done ? 'done' : 'skip'; if (done) { got = TUT_GEMS; me.gems += got; } save(); }
      return { gems: me.gems, tut: me.tut, got };
    },
    // 출석 체크: 하루에 한 번, 다음 칸의 보상 (빠져도 이어서 · 일곱 칸을 채우면 처음 칸으로)
    async attend() {
      const d = dayStart(Date.now());
      if (me.attDay === d) throw fail('attended');
      const slot = (me.attN || 0) % ATTEND.length, prize = ATTEND[slot];
      me.attN = (me.attN || 0) + 1; me.attDay = d; me.gold += prize.gold || 0; me.gems += prize.gems || 0; save();
      return { gold: me.gold, gems: me.gems, att: me.att, got: { slot, gold: prize.gold || 0, gems: prize.gems || 0 } };
    },
    // 친구의 최근 경기 (연습 모드: 예시 친구의 예시 기록)
    async friendHistory(n) {
      const f = me.friends.find((x) => x.name === n && x.state === 'friend');
      if (!f) throw fail('not_friend');
      const lg = f.league || 0, bb = LEAGUES[lg].bb, now = Date.now(), k = n.length;
      return { demo: true, list: [[3, 38, 46, 6], [27, 22, -31, 0], [51, 64, 118, 5], [74, 17, -12, 2], [99, 41, 9, 4]].map(([h, hands, net, best], i) => ({ at: now - (h + k) * 3600000, league: lg, friends: i === 3, hands, net: net * bb, best: best ? handKo(best) : '' })) };
    },
    // 칩과 골드가 다 떨어졌을 때(가장 낮은 리그에도 못 앉을 만큼), 앉아 있지 않으면 하루(한국 시간) 3번까지 500 골드
    async free() {
      if (room) throw fail('seated');
      freeRoll();
      if (me.gold >= LEAGUES[0].minBuy) throw fail('not_broke');
      if (me.freeN >= R.RULES.freeMax) throw fail('free_limit');
      me.freeN++; me.gold += R.RULES.freeGold; save();
      return me.gold;
    },
    // kind: 'skin'(캐릭터, 골드) · 'deck'(카드 세트, 자수정) · 'gear'(꾸미기, 자수정). 서버(supabase/functions/holdem)와 같은 규칙.
    async buy(kind, id) {
      if (kind === 'gear') {
        const g = gearOf(id);
        if (!g) throw fail('bad_item');
        if (me.gears.includes(id)) throw fail('owned');
        if (me.gems < g.price) throw fail('gems');
        me.gems -= g.price;
        me.gears = ownedGear([...me.gears, id]);
        me.gear = { ...me.gear, [g.slot]: id }; // 사면 바로 쓴다
        save();
        return;
      }
      const list = kind === 'deck' ? DECKS : SKINS, own = kind === 'deck' ? me.decks : me.skins, s = list.find((x) => x.id === id);
      if (!s) throw fail('bad_item');
      if (s.top || s.league != null) throw fail('not_for_sale'); // 왕관은 랭킹 1등만 (연습 모드의 1등은 예시 플레이어), 리그 세트는 그 리그에 오르면 받는다
      if (own.includes(id)) throw fail('owned');
      if (kind === 'deck') { if (me.gems < s.price) throw fail('gems'); me.gems -= s.price; } // 세트는 자수정으로, 캐릭터는 골드로
      else { if (me.gold < s.price) throw fail('gold'); me.gold -= s.price; }
      own.push(id);
      if (kind === 'deck') me.deck = id; else me.skin = id;
      save();
    },
    // 꾸미기를 벗을 때는 id 없이 slot(칸)만 준다
    async wear(kind, id, slot) {
      if (kind === 'gear') {
        const g = id ? gearOf(id) : null, at = g ? g.slot : slot;
        if ((id && !g) || !SLOTS.includes(at)) throw fail('bad_item');
        if (g && !me.gears.includes(id)) throw fail('not_owned');
        const next = { ...me.gear };
        if (g) next[at] = id; else delete next[at];
        me.gear = next;
        save();
        return;
      }
      if (!(kind === 'deck' ? me.decks : me.skins).includes(id)) throw fail('not_owned');
      if (kind === 'deck') me.deck = id; else me.skin = id;
      save();
    },
    async ranking() {
      const mine = me.gold + (room && room.seats[0] ? room.seats[0].stack : 0);
      const rows = RANKS.map(([key, skin, gold, gear]) => ({ name: tr(key), skin, ...(gear ? { gear } : {}), gold, league: rankFor(gold, 0), me: false })).concat({ name: me.name, skin: me.skin, gear: wornGear(me.gear, me.gears), gold: mine, league: me.league, me: true })
        .sort((a, b) => b.gold - a.gold || (a.me ? 1 : 0) - (b.me ? 1 : 0)).map((x, i) => ({ ...x, rank: i + 1 }));
      const m = rows.find((x) => x.me);
      me.rank = m.rank;
      return { demo: true, top: rows, me: { rank: m.rank, gold: m.gold } };
    },
    async friends() {
      roll();
      const waiting = me.friends.find((f) => f.state === 'friend');
      return { demo: true, list: me.friends.map((f) => ({ ...f, id: f.name, league: f.league || 0, stats: f.stats || {}, room: f === waiting })), gift: { cap: GIFT.send, left: GIFT.send - me.giftSent } };
    },
    async friendAdd(n) {
      if (!n) throw fail('no_user');
      if (n === me.name) throw fail('self');
      if (friend(n)) throw fail('already');
      me.friends.push({ name: n, skin: 'potato', state: 'out', league: 0, stats: {} });
      save();
    },
    async friendAccept(n) { const f = friend(n); if (!f || f.state !== 'in') throw fail('no_request'); f.state = 'friend'; save(); },
    async friendRemove(n) { me.friends = me.friends.filter((f) => f.name !== n); save(); },
    async gift(n, amount) {
      roll();
      const f = friend(n);
      if (!f || f.state !== 'friend') throw fail('not_friend');
      if (!(amount >= GIFT.step) || amount % GIFT.step) throw fail('bad_amount');
      if (me.giftSent + amount > GIFT.send) throw fail('cap_send');
      me.giftSent += amount;
      save();
      return { gold: me.gold, left: GIFT.send - me.giftSent, demo: true };
    },
    async history() { return { list: me.hist.slice() }; },
    // 연습 모드의 이름은 닉네임 하나뿐이다 (아이디·비밀번호가 없다)
    async nickname(n) {
      n = normNick(n);
      if (!n) throw fail('bad_nick');
      if (n === me.name) throw fail('same_nick');
      if (room) throw fail('in_room');
      me.name = n; save();
    },
    saveSettings() { save(); },
    async sync() { return room ? R.view(room, 0) : null; },
    snapshot() { const p = pack(); p.gold += p.chips; p.chips = 0; return p; },
  };
}
