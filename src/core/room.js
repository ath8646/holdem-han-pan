// 테이블 하나의 자리와 판 진행. 시계·저장·통신이 없는 순수 로직이라 브라우저(데모)와 서버(Supabase)가 같은 코드를 쓴다.
// room 은 그대로 JSON 으로 저장된다. bot 여부·덱·남의 패는 view()/mask() 를 거치면 빠진다.
import * as E from './engine.js';
import { decide, STYLES, preflopPct, recall } from './bots.js';
import { SKINS, CROWN, SHOP_DECKS, leagueDeck } from './skins.js';
import { wornGear, botGear } from './gear.js';
import { LEAGUES, leagueAt, winGems } from './leagues.js';

const L0 = LEAGUES[0];
// 기본값은 브론즈 리그. 가장 작은 칩 100, 블라인드 100/200.
export const RULES = { size: 6, sb: L0.sb, bb: L0.bb, unit: L0.unit, minBuy: L0.minBuy, maxBuy: L0.maxBuy, botBuy: L0.botBuy, turnMs: 25000, startGold: 10000, freeGold: 500, freeMax: 3 };

// cfg.league 를 주면 그 리그의 칩 값·바이인으로 테이블을 만든다.
export function createRoom(id, cfg) {
  const lg = leagueAt(cfg && cfg.league);
  const c = { ...RULES, sb: lg.sb, bb: lg.bb, unit: lg.unit, minBuy: lg.minBuy, maxBuy: lg.maxBuy, botBuy: lg.botBuy, ante: lg.ante || 0, ...(cfg || {}) };
  return {
    id, league: LEAGUES.indexOf(lg), size: c.size, sb: c.sb, bb: c.bb, unit: c.unit, ante: c.ante || 0, minBuy: c.minBuy, maxBuy: c.maxBuy, botBuy: c.botBuy, turnMs: c.turnMs,
    seats: Array.from({ length: c.size }, () => null), button: -1, handNo: 0, hand: null, queue: [], deadline: 0,
    code: c.code || null, // 사람이 만든 방(공개·비공개)이면 6자리 코드, 게임 시작으로 열린 테이블이면 null
    kind: c.kind || (c.code ? 'private' : 'auto'),
  };
}
// 방 종류 (2026-12-16 사용자: "방 만들 때 비공개 방, 공개 방 구분해서"):
//  auto    게임 시작으로 열린 테이블. AI 가 바로 채우고, 사람처럼 오간다.
//  open    사람이 만든 공개 방. 처음엔 만든 사람 혼자이고, AI 가 사람이 들어오는 빈도로 하나씩 온다. 게임 시작을 누른 사람도 여기로 먼저 온다.
//  private 사람이 만든 비공개 방. 방 코드를 아는 사람만 온다 (게임 시작으로도, AI 도 안 온다). 사람이 둘 이상이어야 판이 돈다.
// 어느 방이든 사람이 다 나가면 닫는다. 이 규칙 전에 만든 방은 코드가 있으면 비공개로 본다.
export const kindOf = (room) => room.kind || (room.code ? 'private' : 'auto');
// 자수정을 주는 방인지: 비공개 방(코드를 아는 사람끼리)에서는 판에서 딴 자수정도, 하루 첫 승리의 자수정도 주지 않는다
// (2026-12-17 사용자: "비공개 방은 자수정 얻기 안되도록" — 아는 사람끼리 칩을 주고받아 자수정을 모으지 못하게)
export const gemRoom = (room) => kindOf(room) !== 'private';

export const active = (room) => !!(room.hand && !room.hand.done);
export const humans = (room) => room.seats.filter((s) => s && !s.bot).length + room.queue.length;
export const seatOf = (room, uid) => room.seats.findIndex((s) => s && s.uid === uid);
export const toAct = (room) => (active(room) ? room.hand.toAct : -1);

// 이 자리에 앉아 있던 동안의 결과 (경기 기록용). credit = 일어나며 돌려받는 칩.
export function gameOf(room, s, credit) {
  const g = s && s.sess;
  return g ? { uid: s.uid, league: room.league || 0, friends: !!room.code, at: g.at, hands: g.hands, wins: g.wins, big: g.big, bestName: g.bestName, net: credit + g.back - g.buy } : null;
}

function sit(room, seat, who) {
  // set: 그 사람이 낀 세트. 그 사람의 패·칩·행동 효과가 모두에게 그 세트대로 보인다 (테이블 가운데 카드는 보는 사람의 세트).
  // 사람 자리에는 왕관(랭킹 1등 전용 세트)을 판 사이에 다시 정할 때 쓰는 값을 같이 둔다: base(왕관이 아닐 때 낄 세트), crown(1등일 때 왕관을 낄지), free(관리자: 무엇이든 그대로)
  // gear: 그 사람이 쓴 꾸미기 { head, face, neck } (없으면 null). 캐릭터와 함께 모두에게 보인다.
  const gear = wornGear(who.gear);
  room.seats[seat] = { uid: who.uid || null, name: who.name, skin: who.skin || 'potato', set: who.set || 'classic', gear, bot: !!who.bot, style: who.style ?? null, stack: who.stack, away: 0, idle: 0, leaving: false, out: false,
    ...(who.bot ? {} : { base: who.base || (who.set !== CROWN && who.set) || 'classic', crown: who.crown !== false, free: !!who.free }),
    // 사람 자리에는 앉아 있는 동안의 기록을 붙여 둔다: 가져온 칩(buy)·중간에 돌려보낸 칩(back)·판 수·딴 판·가장 큰 팟·최고 족보
    sess: who.bot ? null : { at: who.at || 0, buy: who.stack, back: 0, hands: 0, wins: 0, big: 0, best: 0, bestName: '' } };
  // 같은 테이블에 다시 앉은 사람: AI 가 기억하던 그 사람의 기록을 다시 붙인다 (일어났다 앉는 것으로 기억을 지울 수 없게)
  if (who.uid && room.memo && room.memo[who.uid]) { room.seats[seat].rec = room.memo[who.uid]; delete room.memo[who.uid]; }
  const ev = [{ t: 'join', seat, name: who.name, skin: who.skin || 'potato', set: who.set || 'classic', ...(gear ? { gear } : {}), stack: who.stack }];
  if (who.uid) ev.push({ t: 'you', seat, only: who.uid });
  return ev;
}

// 사람을 앉힌다. 판이 진행 중이면 기다렸다가 다음 판 사이에 앉는다(queued).
export function join(room, who) {
  if (seatOf(room, who.uid) >= 0 || room.queue.some((q) => q.uid === who.uid)) return { events: [], queued: false, already: true };
  if (active(room)) { room.queue.push({ uid: who.uid, name: who.name, skin: who.skin, set: who.set, gear: who.gear || null, base: who.base, crown: who.crown, free: who.free, stack: who.stack, at: who.at || 0 }); bumpArrive(room); return { events: [], queued: true }; }
  let seat = room.seats.findIndex((s) => !s);
  const ev = [];
  if (seat < 0) { seat = readyBot(room); if (seat < 0) return null; ev.push({ t: 'leave', seat }); }
  if (room.wait) delete room.wait[seat];
  bumpArrive(room);
  return { events: ev.concat(sit(room, seat, who)), queued: false };
}
// 공개 방에 사람이 오면, 그 사람이 다음 AI 자리를 차지한 셈이라 다음 AI 는 한 간격 뒤에 온다
function bumpArrive(room) { if (kindOf(room) === 'open' && room.arrive != null) room.arrive = Math.max(room.arrive, Date.now() + arriveGap(Math.random)); }
// 자리가 꽉 찬 테이블에 사람이 오면 비켜 줄 AI: 할 만큼 한(앉은 판 수 ÷ 하려던 판 수가 가장 큰) AI. 없으면 -1
function readyBot(room) {
  let best = -1, most = -1;
  room.seats.forEach((s, i) => { if (!s || !s.bot) return; const r = (room.handNo - (s.sat ?? room.handNo)) / (s.plan || 50); if (r > most) { most = r; best = i; } });
  return best;
}
// 표준 정규 분포 한 값 (rng 두 번)
const gauss = (rng) => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());

// 왕관(랭킹 1등 전용 세트)을 1등에게 옮긴다: 판과 판 사이에 부른다. champ = 지금 1등의 uid (없으면 null).
// 1등이 바뀌었으면 그 자리의 세트를 바꾸고 모두에게 알린다. 관리자는 고른 세트 그대로 둔다.
export function crownTo(room, champ) {
  const ev = [];
  room.seats.forEach((s, i) => {
    if (!s || s.bot || s.free) return;
    const want = champ && s.uid === champ && s.crown !== false ? CROWN : s.base && s.base !== CROWN ? s.base : 'classic';
    if (s.set !== want) { s.set = want; ev.push({ t: 'set', seat: i, set: want }); }
  });
  return ev;
}

// AI 를 앉힌다. 사람처럼 이만큼 하다가 일어날 생각(plan, 판 수)을 갖고 앉는다: 가운데 50판쯤, 짧으면 12판, 길면 160판.
export function addBot(room, name, style, stack, skin, set, at, rng, gear) {
  const seat = at != null && !room.seats[at] ? at : room.seats.findIndex((s) => !s);
  if (seat < 0) return [];
  const ev = sit(room, seat, { name, skin, set, gear, bot: true, style, stack: stack ?? room.botBuy });
  const s = room.seats[seat];
  s.plan = Math.max(12, Math.min(160, Math.round(50 * Math.exp(0.55 * gauss(rng || Math.random)))));
  s.sat = room.handNo;
  if (room.wait) delete room.wait[seat];
  return ev;
}
// AI 의 세트: 높은 리그일수록 자주 끼고(브론즈 다섯에 하나 … 챌린저 열에 아홉), 그 리그에서 살 만한 세트만 낀다.
// 그 리그에서 막 손이 닿기 시작한 비싼 세트는 드물다. w 는 상점 세트 순서(SHOP_DECKS: 종이학, 눈꽃, 체리, 반딧불, 번개, 톱니바퀴, 판화, 자개,
// 오페라, 수정 해골, 블랙홀, 불사조, 리볼버, 월광, 조각보)대로의 비중이다. 가장 비싼 조각보(3,200)는 챌린저에서만, 그것도 드물게 보인다. 세트를 끼는 AI 열에 셋은 그 리그(가끔 한 칸 아래)의 리그 세트를 낀다.
const BOT_SETS = [
  { p: 0.2, w: [6, 3, 1.5] }, //                                   브론즈
  { p: 0.3, w: [5, 4, 2.5, 2] }, //                                실버
  { p: 0.4, w: [3, 4, 3, 3, 1.5] }, //                             골드
  { p: 0.5, w: [2, 3, 3, 4, 3, 1.2] }, //                          플래티넘
  { p: 0.6, w: [1, 2, 2, 3, 4, 3, 1] }, //                         다이아
  { p: 0.7, w: [1, 1, 1.5, 2, 3, 4, 3, 1.2] }, //                  마스터
  { p: 0.8, w: [0.5, 1, 1, 1, 2, 3, 3, 4, 3, 2] }, //              그랜드마스터
  { p: 0.9, w: [0.3, 0.6, 0.8, 1, 1.5, 2.5, 3, 4, 3.5, 3, 3, 3, 3, 3, 1.4] }, // 챌린저
];
export function botSet(league, rng) {
  const lg = Math.max(0, Math.min(BOT_SETS.length - 1, Number(league) | 0)), b = BOT_SETS[lg];
  if (rng() >= b.p) return 'classic';
  if (rng() < 0.3) return leagueDeck(lg > 0 && rng() < 0.3 ? lg - 1 : lg).id;
  let t = rng() * b.w.reduce((a, x) => a + x, 0), i = 0;
  while (i < b.w.length - 1 && (t -= b.w[i]) >= 0) i++;
  return SHOP_DECKS[i];
}

// AI 의 캐릭터: 그 리그에 있는 사람이 살 만한 캐릭터를 고른다 (브론즈에 600만 골드짜리 로봇이 앉아 있으면 어색하다).
// 리그를 연 골드의 두 배(브론즈는 1만)까지의 캐릭터가 보통이고, 그보다 한 단계 비싼 캐릭터는 가끔이다. 기본 캐릭터(감자)도 흔하다.
export function botSkin(league, rng) {
  const lg = Math.max(0, Math.min(LEAGUES.length - 1, Number(league) | 0)), cap = Math.max(10000, LEAGUES[lg].entry * 2);
  const ok = SKINS.filter((k) => k.price <= cap), more = SKINS.find((k) => k.price > cap);
  const x = rng();
  if (x < 0.25) return SKINS[0].id; // 감자 (기본)
  if (more && x > 0.93) return more.id;
  return ok[1 + Math.floor(rng() * (ok.length - 1))].id;
}

// 비운 자리를 1~3판 비워 둔다 (그동안 자리를 찾는 사람이 앉을 수 있다)
function vacate(room, i, rng) { room.wait = room.wait || {}; room.wait[i] = 1 + Math.floor(rng() * 3); }

// 새 AI 한 명을 i 자리에: 성향은 리그의 비중대로 뽑고(낮은 리그일수록 잘 따라오고 잘 지는 성향이 많다), 칩은 리그 기준의 0.7~1.3배
function newBot(room, ctx, i) {
  const w = leagueAt(room.league).bot.w, step = room.unit * 5;
  let t = w.reduce((a, b) => a + b, 0) * ctx.rng(), style = 0;
  while (style < w.length - 1 && (t -= w[style]) >= 0) style++;
  const stack = Math.round((room.botBuy * (0.7 + 0.6 * ctx.rng())) / step) * step;
  return addBot(room, ctx.name(room), style, stack, botSkin(room.league, ctx.rng), botSet(room.league, ctx.rng), i, ctx.rng, botGear(room.league, ctx.rng));
}
// 공개 방에 사람이 들어오는 간격(ms): 8초 + 평균 12초쯤(지수 분포), 길어도 50초. 가운데 16초쯤, 가끔 둘이 잇달아 오고 가끔 한참 안 온다.
export const arriveGap = (rng) => Math.round(Math.min(50000, 8000 - 12000 * Math.log(1 - rng() * 0.98)));
// 공개 방의 AI: 사람이 들어오는 빈도로 한 명씩 온다. 방이 열리면 5~15초 뒤에 첫 사람, 그 뒤로는 arriveGap 마다 한 명.
// 이 방이 차오를 사람 수(cap, 만든 사람 포함 4~6명)까지만 오고, 누가 나가면 그 자리도 바로 채우지 않고 한 간격을 기다린다.
// 판과 판 사이에만 앉는다 (판 도중에 온 사람이 다음 판부터 하는 것과 같다). now 는 ctx.now 또는 지금 시각.
function arrivals(room, ctx, ev, left) {
  const rng = ctx.rng || Math.random, now = ctx.now ?? Date.now();
  if (room.cap == null) room.cap = 4 + Math.floor(rng() * 3);
  if (room.arrive == null) { room.arrive = now + 5000 + Math.floor(rng() * 10000); return; }
  if (left) room.arrive = Math.max(room.arrive, now + arriveGap(rng));
  if (now < room.arrive || room.seats.filter(Boolean).length >= room.cap || !ctx.name) return;
  const i = room.seats.findIndex((s) => !s);
  if (i < 0) return;
  ev.push(...newBot(room, ctx, i));
  room.arrive = now + arriveGap(rng);
}

// 게임 시작인데 같은 리그에 사람이 앉은 방이 하나도 없을 때 여는 방: AI 넷이나 다섯이 이미 치고 있는 공개 방
// (2026-12-16 사용자: "그 리그 사람이 없을 경우는 플레이어가 들어갔을 때 AI 4명, 5명끼리 게임 진행 상태에서 참여되도록 (동접자 많아 보이도록)").
// 한동안 친 테이블처럼 판 번호를 이어 가고 칩도 저마다 다르게 두고, 판 하나를 몇 수 진행해 둔다(몇 수 만에 끝났으면 새 판).
// 사람은 그다음 sitIn 으로 빈자리에 앉아 이번 판은 지켜보고 다음 판부터 한다. 정한 인원(cap)은 AI 수 + 1: 다른 사람이 들어오면 AI 가 자리를 내준다.
export function busy(room, ctx) {
  const rng = ctx.rng || Math.random, now = ctx.now ?? Date.now();
  const n = Math.min(room.size - 1, 4 + Math.floor(rng() * 2));
  const order = room.seats.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  room.handNo = 6 + Math.floor(rng() * 40);
  const step = room.unit * 5;
  for (const i of order.slice(0, n)) {
    newBot(room, ctx, i);
    const s = room.seats[i];
    s.stack = Math.max(room.bb * 20, Math.round((room.botBuy * (0.55 + 1.1 * rng())) / step) * step);
    s.sat = room.handNo - Math.floor(rng() * 8);
  }
  room.cap = n + 1;
  room.arrive = now + arriveGap(rng);
  room.button = order[Math.floor(rng() * n)];
  begin(room, rng);
  for (let k = Math.floor(rng() * 6); k > 0 && active(room); k--) {
    const seat = room.hand.toAct;
    action(room, seat, botAction(room, seat, rng));
  }
  if (!active(room)) { room.hand = null; begin(room, rng); }
}
// 판 도중에도 빈자리에 바로 앉힌다 (이번 판에는 끼지 않고 지켜보다가 다음 판부터): AI 가 치고 있는 방(busy)에 처음 들어올 때
// 판 도중에 빈자리에 바로 앉는다: 이번 판은 패 없이 지켜보고 다음 판부터 받는다 (줄을 서면 판이 끝날 때까지 테이블이 비어 보인다).
// 이번 판에 들어가 있던 자리(접고 일어난 사람의 자리)는 판이 끝날 때까지 쓰지 않는다 — 그 자리의 판 정보(패 · 칩)가 남아 있다.
// 앉을 자리가 없으면 null (줄을 서서 판이 끝나면 앉는다)
export function sitIn(room, who) {
  if (seatOf(room, who.uid) >= 0 || room.queue.some((q) => q.uid === who.uid)) return null;
  const h = active(room) ? room.hand : null;
  const seat = room.seats.findIndex((s, i) => !s && !(h && h.players[i] && h.players[i].inHand));
  if (seat < 0) return null;
  if (room.wait) delete room.wait[seat];
  bumpArrive(room);
  return { events: sit(room, seat, who), seat };
}

// 판과 판 사이의 정리: 나간 사람 정산, 기다리던 사람 앉히기, AI 칩 보충, 빈자리 AI 채우기.
// ctx: { rng, name() → 새 AI 이름, fill: 빈자리를 AI 로 채울지(게임 시작 테이블), now: 지금 시각 ms(공개 방에 AI 가 오는 때, 없으면 Date.now()) }
// credits: 자리에서 나간 사람에게 돌려줄 칩 { uid, amount, reason, game } — game 은 그 자리의 경기 기록
export function maintain(room, ctx) {
  const ev = [], credits = [];
  if (active(room)) return { events: ev, credits, dead: false };
  room.hand = null;
  let left = 0;
  room.seats.forEach((s, i) => {
    if (!s || s.bot) return;
    if (s.leaving || s.away >= 1 || s.idle > 4) {
      left++;
      credits.push({ uid: s.uid, amount: s.stack, reason: s.leaving && !s.away ? 'leave' : 'away', game: gameOf(room, s, s.stack) });
      keepRec(room, s);
      room.seats[i] = null;
      vacate(room, i, (ctx && ctx.rng) || Math.random);
      ev.push({ t: 'leave', seat: i }, { t: 'kick', only: s.uid, amount: s.stack });
    }
  });
  while (room.queue.length) {
    const who = room.queue.shift();
    let seat = room.seats.findIndex((s) => !s);
    if (seat < 0) {
      seat = readyBot(room);
      if (seat < 0) { credits.push({ uid: who.uid, amount: who.stack, reason: 'full' }); ev.push({ t: 'kick', only: who.uid, amount: who.stack }); continue; }
      ev.push({ t: 'leave', seat });
    }
    if (room.wait) delete room.wait[seat];
    ev.push(...sit(room, seat, who));
  }
  const nHumans = room.seats.filter((s) => s && !s.bot).length;
  if (!nHumans) return { events: ev, credits, dead: true };
  // AI 도 사람처럼 오가고 칩을 다시 산다 (칩을 몰래 깎거나 채우지 않는다):
  //  · 칩이 바닥나면 대개 다시 사고 가끔 일어난다 · 많이 딴 AI 는 머지않아 일어난다
  //  · 앉을 때 정한 만큼(plan) 하면 일어난다 · 아주 가끔 갑자기 일어난다 — 스스로 일어나는 건 한 판에 한 명까지, 세 명 이하인 테이블에서는 남는다
  // 비운 자리는 1~3판 비워 둔다: 그동안 자리를 찾는 사람이 앉을 수 있다 (2026-12-16 사용자: "AI 들도 도중에 사람처럼 나가고, 나간 테이블에는 매칭 찾는 사람도 들어오게")
  const rng = (ctx && ctx.rng) || Math.random, seated = () => room.seats.filter(Boolean).length;
  let quit = 0;
  room.seats.forEach((s, i) => {
    if (!s || !s.bot) return;
    if (s.sat == null) s.sat = room.handNo; // 이 규칙 전에 앉은 AI
    const big = s.stack / room.botBuy, played = room.handNo - s.sat;
    let go = false;
    if (s.stack < room.bb * 10) {
      if (rng() < 0.65) { s.stack = room.botBuy; ev.push({ t: 'rebuy', seat: i, stack: s.stack }); } else go = true;
    } else if (big > 4 || (big > 2.5 && rng() < 0.3)) go = true;
    else if (!quit && seated() > 3 && ((played >= (s.plan || 50) && rng() < 0.5) || rng() < 0.008)) { go = true; quit++; }
    if (!go) return;
    left++;
    room.recent = [...(room.recent || []), s.name].slice(-12); // 나간 이름은 한동안 다시 쓰지 않는다
    room.seats[i] = null;
    vacate(room, i, rng);
    ev.push({ t: 'leave', seat: i });
  });
  const kind = kindOf(room);
  // 공개 방에 사람이 들어와 정한 인원(cap)을 넘으면 AI 가 자리를 내준다: 할 만큼 한 AI 부터 (2026-12-16 사용자: "방이 있으면 플레이어가 거기 참여, AI 는 나가지고")
  if (kind === 'open' && room.cap != null) {
    while (seated() > room.cap) {
      const i = readyBot(room);
      if (i < 0) break;
      room.recent = [...(room.recent || []), room.seats[i].name].slice(-12);
      room.seats[i] = null; left++;
      ev.push({ t: 'leave', seat: i });
    }
  }
  if (kind === 'open' && ctx) arrivals(room, ctx, ev, left);
  else if (kind === 'auto' && ctx && ctx.fill !== false) {
    for (let i = 0; i < room.seats.length; i++) {
      if (room.seats[i]) continue;
      // 비워 둔 자리는 기다린다 (세 명 이하로 줄면 바로 채운다: 판이 너무 작아지지 않게)
      const wt = (room.wait && room.wait[i]) || 0;
      if (wt > 0 && seated() > 3) { room.wait[i] = wt - 1; continue; }
      ev.push(...newBot(room, ctx, i));
    }
  }
  // 비공개 방(private)에는 AI 가 오지 않는다
  for (const e of ev) if (e.t === 'you') e.view = view(room, e.seat);
  return { events: ev, credits, dead: false };
}

// 테이블 기억 (bots.js 의 recall 이 읽는다). AI 가 같은 테이블에서 본 것만 기억하게, 모두에게 보인 큰 수만 자리마다 적는다.
//   판 도중: h.note[자리] = 표시 (1 프리플랍 올인이나 올인에 가까운 레이즈 · 2 프리플랍에 크게 올림 · 4 플랍 이후 올인이나 팟만큼 큰 베팅)
//   판이 끝나면: 자리의 rec 에 [판 번호, 표시, 쇼다운에서 보인 패(0 안 보임 · 1 약함 · 2 보통 · 3 좋음)] 를 붙인다. 최근 MEM 판만 둔다.
//   AI 가 떠나면 그 AI 의 기록도 사라지고, 새로 앉은 AI 는 앉은 뒤(sat)의 판만 안다. 사람이 일어나면 기록을 테이블에 남겨 뒀다가(room.memo) 다시 앉을 때 붙인다.
//   화면으로는 보내지 않는다 (view 는 이 값들을 싣지 않는다).
const MEM = 12;
// 사람이 자리를 비울 때 그 사람의 기록을 테이블에 남겨 둔다 (최근에 떠난 여섯 사람까지). 다시 앉으면 sit 이 돌려 붙인다.
function keepRec(room, s) {
  if (!s || !s.uid || !s.rec || !s.rec.some((e) => e[1])) return;
  const m = { ...(room.memo || {}) };
  delete m[s.uid];
  m[s.uid] = s.rec;
  const ks = Object.keys(m);
  for (let i = 0; i < ks.length - 6; i++) delete m[ks[i]];
  room.memo = m;
}
function note(h, was, e) {
  if (!e || e.t !== 'act' || (e.kind !== 'bet' && e.kind !== 'raise')) return;
  let f = 0;
  if (was.street === 0) {
    if (e.allIn || e.to >= 0.5 * was.chips) f = 1;
    else if (was.cur <= h.bb ? e.to >= 6 * h.bb : e.to >= 4.5 * was.cur) f = 2;
  } else if (e.allIn ? e.add >= 0.5 * was.pot : e.add >= 0.9 * was.pot) f = 4;
  if (f) { h.note = h.note || {}; h.note[e.seat] = (h.note[e.seat] || 0) | f; }
}
// 쇼다운에서 보인 패가 그 큰 수에 어울렸나: 프리플랍에 건 사람은 손에 든 두 장으로, 플랍 이후에 건 사람은 만든 족보로 본다
function shownAs(f, hand) {
  if (f & 3) { const q = preflopPct(hand.cards); return q >= 0.8 ? 3 : q < 0.45 ? 1 : 2; }
  const cat = E.decode(hand.score).cat;
  return cat >= 2 ? 3 : cat === 0 ? 1 : 2;
}
function remember(room, h, ev) {
  const sd = ev.find((e) => e.t === 'showdown');
  for (const p of h.players) {
    const s = p.inHand ? room.seats[p.seat] : null;
    if (!s) continue;
    const f = (h.note && h.note[p.seat]) || 0;
    const sh = f && sd ? sd.hands.find((x) => x.seat === p.seat) : null;
    const rec = s.rec || (s.rec = []);
    rec.push([h.handNo, f, sh ? shownAs(f, sh) : 0]);
    if (rec.length > MEM) rec.splice(0, rec.length - MEM);
  }
}
// seat 자리의 AI 가 target 자리의 사람에 대해 기억하는 것 (없으면 null). 사람 자리(나가려는 사람)는 기억으로 두지 않는다.
export function readOf(room, seat, target) {
  const s = room.seats[seat], x = room.seats[target];
  return s && s.bot && x && target !== seat ? recall(x.rec, s.sat || 0) : null;
}

function after(room, ev) {
  const h = room.hand;
  if (h.done) {
    const sm = summarize(h, ev), gems = [];
    remember(room, h, ev);
    for (const p of h.players) {
      const s = p.inHand ? room.seats[p.seat] : null;
      if (!s) continue;
      s.stack = p.stack;
      const g = s.sess, x = sm[p.seat];
      if (g && x) { g.hands++; if (x.net > 0) g.wins++; if (x.won > g.big) g.big = x.won; if (x.score > g.best) { g.best = x.score; g.bestName = x.name; } }
      // 칩을 딴 사람에게 자수정 (leagues.js 의 winGems). 사람 자리만, 받는 사람에게만 가는 줄로 알린다 — 서버는 저장할 때 이 줄대로 자수정을 더한다
      if (g && x && x.net > 0 && s.uid && gemRoom(room)) {
        const w = winGems(room.league, s.gemAcc, x.net);
        s.gemAcc = w.acc;
        if (w.n > 0) { g.gems = (g.gems || 0) + w.n; gems.push({ t: 'gem', n: w.n, hand: h.handNo, only: s.uid }); }
      }
    }
    // 팟을 나눠 주기(award) 전에 둔다: 화면은 내 팟을 받을 때 자수정도 같이 띄운다
    if (gems.length) { const k = ev.findIndex((e) => e.t === 'award'); ev.splice(k < 0 ? ev.length : k, 0, ...gems); }
  } else {
    ev.push({ t: 'turn', seat: h.toAct, legal: E.legal(h), ms: room.turnMs });
  }
  return ev;
}

// 새 판을 시작한다. 칩 있는 사람이 둘 미만이면 빈 배열.
export function begin(room, rng, deck) {
  if (active(room)) return [];
  const r = E.startHand({
    n: room.size, button: room.button, sb: room.sb, bb: room.bb, unit: room.unit, ante: room.ante || 0, handNo: room.handNo + 1,
    seats: room.seats.map((s, i) => (s && !s.out && s.stack >= room.unit ? { seat: i, stack: s.stack } : null)),
  }, rng, deck);
  if (!r) return [];
  room.hand = r.hand; room.handNo = r.hand.handNo; room.button = r.hand.button;
  // 패를 못 받은 판 수를 센다 (오래 쉬면 자리를 비워 준다)
  room.seats.forEach((s, i) => { if (s && !s.bot) s.idle = r.hand.players[i].inHand ? 0 : s.idle + 1; });
  return after(room, r.events);
}

// 차례인 자리의 행동을 반영한다. 차례가 아니면 null.
export function action(room, seat, a, extra) {
  if (!active(room) || room.hand.toAct !== seat) return null;
  const h = room.hand, p = h.players[seat];
  const was = { street: h.street, cur: h.currentBet, chips: p.stack + p.bet, pot: E.potTotal(h) };
  const ev = E.act(h, a);
  note(h, was, ev[0]);
  if (extra && ev[0]) Object.assign(ev[0], extra);
  return after(room, ev);
}

// 지금 차례가 AI(또는 나가려는 사람)면 그 자리 번호, 아니면 -1
export function autoSeat(room) {
  const i = toAct(room);
  if (i < 0) return -1;
  const s = room.seats[i];
  return !s || s.bot || s.leaving ? i : -1;
}

export function botAction(room, seat, rng, opts) {
  const s = room.seats[seat];
  if (!s || !s.bot) return { type: 'fold' }; // 나가려는 사람: 체크할 수 있으면 엔진이 체크로 바꾼다
  const B = leagueAt(room.league).bot;
  const a = decide(room.hand, seat, STYLES[s.style ?? 1], rng, { iters: B.iters, read: (t) => readOf(room, seat, t), ...(opts || {}) });
  // 가끔은 엉뚱하게 소극적인 수를 둔다: 걸 자리에서 그냥 넘기거나, 접을 자리에서 따라간다. 리그가 낮을수록 잦다.
  if (rng() < B.noise) {
    const lg = E.legal(room.hand);
    if (lg.canCheck) return { type: 'check' };
    if (lg.toCall <= lg.pot / 2 && lg.toCall < lg.stack) return { type: 'call' };
  }
  return a;
}

// Claude 가 고른 수를 다듬는다 (Claude 의 수가 없으면 null 그대로).
// 접는 수: 공짜로 볼 수 있으면 체크한다. 규칙 AI 가 따라가자고 하면, 내 칩의 큰 몫(40% 이상)을 내야 하는 자리가 아닌 한 규칙의 수로 둔다.
//   그래서 AI 는 규칙 AI 보다 자주 접지 않는다 (2026-12-16 친구 의견: "AI 들이 너무 폴드만 한다" — 프리플랍 레이즈에도 Claude 가 접던 것을 막는다).
// 따라가는 수: 내 칩의 큰 몫을 아무것도 없는 패로 따라가려 하면(규칙은 접는데) 규칙대로 접는다 (과하지 않게).
// seen: 규칙 AI 가 잰 플랍 이후 승률 ({ eq })
// 기억(seen.adapt): 걸어 온 사람이 올인이나 큰 베팅을 거듭해 온 사람이면(규칙 AI 가 그 기억으로 넓혀서 따라가자고 하면), 큰 금액이어도 규칙대로 따라간다.
//   Claude 도 같은 기억을 듣지만, 큰 금액 앞에서는 접는 쪽으로 기울어서 "좋은 패가 올 때까지 다 접는" 테이블이 되기 때문이다 (2026-12-17 사용자 의견).
//   그런 사람을 상대로는 Claude 가 따라가려는 패의 문턱도 조금 낮춘다.
export function steady(room, a, rule, seen) {
  if (!a || !active(room)) return a;
  const h = room.hand, L = E.legal(h);
  const big = L.toCall >= 0.4 * L.stack;
  const adapt = (seen && seen.adapt) || 0;
  if (a.type === 'fold') {
    if (L.canCheck) return { type: 'check' };
    if (rule && rule.type !== 'fold' && (!big || adapt > 0)) return rule;
    return a;
  }
  if (a.type === 'call' && big && rule && rule.type === 'fold') {
    const weak = h.street === 0 ? preflopPct(h.players[h.toAct].hole) < 0.5 - 0.15 * adapt : !!(seen && seen.eq != null && seen.eq < 0.25 - 0.07 * adapt);
    if (weak) return rule;
  }
  return a;
}

// AI 가 사람처럼 생각하는 시간(ms). 쉬운 결정(프리플랍에서 버리기, 공짜 체크)은 금방, 칩이 많이 걸릴수록 오래 고민한다.
// 같은 상황이라도 그때그때 다르고, 가끔은 바로 두거나 한참 고민한다. 제한 시간(25초)보다 한참 짧게(최대 14초) 끝낸다.
export function thinkMs(room, a, rng) {
  const h = room.hand, L = E.legal(h), post = h.street > 0;
  const call = L.stack > 0 ? Math.min(1, L.toCall / L.stack) : 0; // 받으려면 내 칩의 몇 할이 드는지
  const facing = L.toCall / Math.max(1, L.pot + L.toCall); // 팟에 비해 받아야 할 칩이 얼마나 큰지
  let mid; // 이 결정에 드는 보통 시간 (초)
  if (a.type === 'fold') mid = (post ? 1.6 + 2.5 * facing : 1.0) + 3 * Math.min(1, call * 2);
  else if (a.type === 'check') mid = post ? 1.5 : 1.0;
  else if (a.type === 'call') mid = 1.8 + 1.5 * facing + 4 * call + (post ? 0.4 : 0);
  else mid = 2.4 + 5 * (L.stack > 0 ? Math.min(1, Math.max(0, (Number(a.to) || 0) - L.bet) / L.stack) : 0) + (post ? 0.6 : 0);
  let t = mid * Math.exp((rng() + rng() + rng() - 1.5) * 0.55); // 보통 시간의 0.6~1.6배쯤, 가운데가 잦다
  const x = rng();
  if (x < 0.08 && call < 0.3 && mid < 3) t = 0.5 + 0.5 * rng(); // 가끔은 바로 둔다 (쉬운 결정에서)
  else if (x > 0.95) t += 3 + 4 * rng(); // 가끔은 한참 고민한다
  return Math.round(Math.min(14, Math.max(0.45, t)) * 1000);
}

// 시간 초과: 체크할 수 있으면 체크, 아니면 폴드.
// 한 턴을 그냥 흘려보낸 사람은 자리에서 일어난 것으로 친다 (2026-12-17 사용자: "한턴동안 아무 행동 하지 않으면(웹사이트 끄거나 나가더라도) 메인 화면으로"):
//   남은 판은 나가려는 사람처럼 바로 자동으로 두고(autoSeat), 판이 끝나면 칩을 돌려주고 자리를 비운다(maintain).
//   그 사람의 화면에는 받는 사람에게만 가는 줄(kick, idle)로 바로 알린다 — 화면이 켜져 있으면 그때 홈으로 돌아간다.
export function timeout(room) {
  const i = toAct(room);
  if (i < 0) return null;
  const s = room.seats[i];
  const ev = action(room, i, { type: 'fold' }, { auto: true });
  if (ev && s && !s.bot) { s.away++; s.leaving = true; ev.push({ t: 'kick', only: s.uid, idle: true }); }
  return ev;
}

// 자리에서 일어난다. 판에 걸려 있으면 차례가 올 때 자동으로 접고, 판이 끝난 뒤 칩을 돌려준다.
export function leave(room, uid) {
  const q = room.queue.findIndex((x) => x.uid === uid);
  if (q >= 0) { const [who] = room.queue.splice(q, 1); return { events: [], credit: who.stack, done: true }; }
  const i = seatOf(room, uid);
  if (i < 0) return { events: [], credit: 0, done: true };
  const s = room.seats[i];
  const p = active(room) ? room.hand.players[i] : null;
  if (p && p.inHand && !p.folded) { s.leaving = true; return { events: [], credit: 0, done: false }; }
  const credit = p && p.inHand ? p.stack : s.stack;
  if (p && p.inHand) { p.gone = true; if (s.sess) s.sess.hands++; } // 접고 일어난 판도 한 판으로 센다
  const game = gameOf(room, s, credit);
  keepRec(room, s);
  room.seats[i] = null;
  if (kindOf(room) === 'open' && room.arrive != null) room.arrive = Math.max(room.arrive, Date.now() + arriveGap(Math.random)); // 공개 방: 나간 자리도 한 간격 뒤에 찬다
  return { events: [{ t: 'leave', seat: i }], credit, done: true, game };
}

// 판 사이에 내 칩을 target 으로 맞춘다(골드 ↔ 칩). 돌려줄/받을 골드 차이를 알려 준다.
export function setStack(room, uid, target) {
  const i = seatOf(room, uid);
  if (i < 0) return null;
  const s = room.seats[i];
  if (active(room) && room.hand.players[i].inHand) return null;
  target = Math.round(target / room.unit) * room.unit;
  if (target < 0 || target > Math.max(room.maxBuy, s.stack)) return null;
  if (target !== s.stack && target !== 0 && target < room.minBuy) return null;
  const delta = target - s.stack;
  if (s.sess) { if (delta > 0) s.sess.buy += delta; else s.sess.back -= delta; }
  s.stack = target; s.idle = 0; s.out = false;
  return { seat: i, delta, events: [{ t: 'rebuy', seat: i, stack: target }] };
}

// 다음 판부터 잠깐 쉰다(칩 교환 화면을 여는 동안). 칩을 맞추면(setStack) 다시 들어온다.
export function sitOut(room, uid, on) {
  const i = seatOf(room, uid);
  if (i < 0) return false;
  room.seats[i].out = !!on;
  if (!on) room.seats[i].idle = 0;
  return true;
}

// 패를 받을 사람(쉬지 않고 칩이 있는 사람)이 있는지 — 없으면 판을 돌리지 않는다
export const humanReady = (room) => room.seats.some((s) => s && !s.bot && !s.out && !s.leaving && s.stack >= room.unit);

// 한 사람에게 보여 줄 수 있는 현재 상태 전체 (접속·재접속·어긋남 복구용)
export function view(room, seat) {
  const h = active(room) ? room.hand : null;
  return {
    id: room.id, size: room.size, sb: room.sb, bb: room.bb, unit: room.unit, ante: room.ante || 0, minBuy: room.minBuy, maxBuy: room.maxBuy,
    handNo: room.handNo, button: room.button, you: seat, turnMs: room.turnMs, code: room.code || null, kind: kindOf(room), league: room.league || 0,
    seats: room.seats.map((s, i) => {
      if (!s) return null;
      const p = h && h.players[i].inHand ? h.players[i] : null;
      return { seat: i, name: s.name, skin: s.skin, set: s.set || 'classic', ...(s.gear ? { gear: s.gear } : {}), stack: p ? p.stack : s.stack, bet: p ? p.bet : 0, inHand: !!p, folded: !!(p && p.folded), allIn: !!(p && p.allIn) };
    }),
    hand: h ? {
      street: h.street, board: h.board.slice(), pot: h.pot, toAct: h.toAct, sbSeat: h.sbSeat, bbSeat: h.bbSeat,
      legal: h.toAct >= 0 ? E.legal(h) : null,
      mine: seat >= 0 && h.players[seat].inHand ? h.players[seat].hole.slice() : null,
      shown: h.revealed ? h.players.filter((p) => p.inHand && !p.folded).map((p) => ({ seat: p.seat, cards: p.hole.slice() })) : null,
    } : null,
  };
}

// 이벤트에서 남의 패를 뺀다. only 가 붙은 이벤트는 그 사람에게만 간다. (레이즈 금액 필드 to 와 헷갈리지 않게 이름을 따로 쓴다)
export function mask(events, seat, uid) {
  const out = [];
  for (const e of events) {
    if (e.only !== undefined) { if (uid != null && e.only === uid) out.push(e); continue; }
    if (e.t === 'deal') { const k = e.order.indexOf(seat); out.push({ t: 'deal', order: e.order, mine: k >= 0 ? e.holes[k] : null }); continue; }
    out.push(e);
  }
  return out;
}

// 화면이 이 이벤트들을 재생하는 데 걸리는 대략의 시간. 서버가 제한 시간을 넉넉히 잡을 때 쓴다.
export function estimateMs(events) {
  let ms = 0;
  for (const e of events) {
    switch (e.t) {
      case 'hand': ms += 500; break;
      case 'ante': ms += 900; break;
      case 'blind': ms += 200; break;
      case 'deal': ms += 1500 + 90 * e.order.length * 2; break;
      case 'act': ms += (e.think || 0) + 450; break;
      case 'refund': ms += 300; break;
      case 'collect': ms += 500; break;
      case 'street': ms += e.street === 1 ? 1500 : 1000; break;
      case 'reveal': ms += 1400; break;
      case 'showdown': ms += 1000; break;
      case 'award': ms += 1600 * e.pots.length; break;
      case 'end': ms += 1800; break;
      default: ms += 100;
    }
  }
  return ms;
}

// 판이 끝났을 때 자리별 결과 (전적 저장용)
export function summarize(hand, events) {
  const out = {};
  const sd = events.find((e) => e.t === 'showdown');
  const aw = events.find((e) => e.t === 'award');
  for (const p of hand.players) {
    if (!p.inHand) continue;
    let won = 0;
    if (aw) for (const pot of aw.pots) for (const w of pot.winners) if (w.seat === p.seat) won += w.amount;
    const sh = sd && sd.hands.find((x) => x.seat === p.seat);
    out[p.seat] = { net: p.stack - p.start, won, score: sh && won > 0 ? sh.score : 0, name: sh && won > 0 ? sh.name : '' };
  }
  return out;
}
