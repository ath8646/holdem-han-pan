// 테이블 화면: 자리·카드·칩 더미를 배치하고, 서버(또는 데모)가 보낸 이벤트를 순서대로 애니메이션으로 재생한다.
// 상대가 가진 칩은 숫자로만 보여 준다(더미 없음). 상대가 거는 칩은 캐릭터에게서 나와 앞에 쌓이고, 따 간 칩은 캐릭터에게 돌아간다.
import { tr, lang, lgName, handT, handKey, potName, potTag, big } from './i18n.js';
import * as A from './anim.js';
import * as C from './chips.js';
import { Snd } from './sound.js';
import { avatar } from './avatars.js';
import { applyTheme, studs } from './themes.js';
import * as D from './decks.js';
import * as S from './sets.js';
import * as E from '../core/engine.js';
import { LEAGUES } from '../core/leagues.js';
import { splitPots, paidAdd, topWinner } from '../core/pots.js';

export const $ = (s, r) => (r || document).querySelector(s);
const comma = (n) => n.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
export const fmtFull = (n) => comma(Math.round(n));
// 큰 수는 줄여 쓴다 (한국어 만·억, 영어 K·M·B: 언어 파일의 num.big). 칩은 100 단위라 줄여도 값이 달라지지 않는 자리까지만 줄인다.
export const fmt = (n) => big(n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 좌표는 스테이지 안의 %. 화면 번호 0 = 나, 1~5 는 시계 방향. felt 는 테이블(펠트)의 왼·위·오른·아래 여백.
// cls: l/r = 양옆 자리(이름표가 캐릭터 아래), h = 위쪽 자리(이름표가 캐릭터 오른쪽)
const LAY = {
  // 세로 화면 (2026-12-16 친구 의견 "테이블을 더 밑으로, 더 크게"): 펠트를 아래 패널 바로 위까지 내리고, 바닥 카드·남의 카드·캐릭터를 키웠다
  port: { felt: [12, 5.5, 12, 2.5], cls: ['me', 'l', 'l', 'h', 'r', 'r'], seat: [[50, 94], [12.5, 74.5], [12.5, 25], [50, 6.5], [87.5, 25], [87.5, 74.5]], deck: [50, 33], board: [50, 49.5], potl: [50, 61], pot: [50, 71.5], cw: 52, dk: 0.84, hw: 30, sc: 46, od: 8, hero: 62, bo: 80, chip: { bet: 20, pot: 22, me: 36 }, rows: { pot: 7, me: 5 } },
  land: { felt: [14, 12, 14, 12], cls: ['me', 'l', 'h', 'h', 'h', 'r'], seat: [[50, 88], [14, 50], [30, 12], [50, 12], [70, 12], [86, 50]], deck: [35, 50], board: [50, 50], potl: [69, 50], pot: [69, 62], cw: 54, dk: 0.84, hw: 32, sc: 46, od: 14, hero: 66, bo: 104, chip: { bet: 21, pot: 23, me: 36 }, rows: { pot: 10, me: 6 } },
};

export const T = {
  n: 6, me: 0, k: 1, mode: 'port', league: 0, rules: { sb: 10, bb: 20, unit: 10, minBuy: 500, maxBuy: 2000 }, seats: [], hole: [], board: [], sd: {}, shown: new Set(),
  handNo: 0, button: -1, potAmt: 0, street: 0, runout: false, live: false, echo: false, mine: null, code: '', kind: 'auto', share: false, skin: 'potato', gear: null, deck: 'classic', timed: false,
  potSeen: 0, ask: null, send: null, onEnd: null, onKick: null, onGold: null, onDeck: null, onBonus: null, onSync: null, onGem: null, bonus: 0,
  gemDue: 0, gemShown: -1, // 판에서 칩을 따 받은 자수정: 내 팟을 받을 때 띄울 몫 · 띄운 판 번호
  // 팟 나누기 (2026-12-16): 이번 판에 자리마다 팟에 낸 금액(처음부터 본 판에서만 정확하다 = paidOk), 지금 생긴 팟들(사이드 팟이 있을 때만),
  // 판이 끝나 팟을 하나씩 나눠 줄 때 가운데 팟 글자에 보일 것, 사이드 팟이 생겼다고 알린 팟 수
  paid: [], paidOk: false, pots: null, potShow: null, potsSaid: 1,
};
export const P = { stack: [], bet: [], pot: null }; // stack 은 내 것(0번)만 있다
export const el = {};
const seatEl = [];
const ringOf = [], colEl = [], rackEl = []; // 칩 다섯 가지의 자리 (0 = 가장 작은 칩)
let epoch = 0, gen = 0, scene = 0, deck = null, dbtn = null;
const cache = new Map();

class Cancel extends Error {}
export async function W(ms) { const g = gen; await A.wait(ms); if (g !== gen) throw new Cancel(); }
// 장면이 바뀌면(scene) 예약해 둔 동작은 조용히 버린다
const later = (ms, fn) => { const sc = scene; return A.wait(ms).then(() => (sc === scene ? fn() : undefined)); };
export const vi = (seat) => (((seat - T.me) % T.n) + T.n) % T.n;
const L = () => LAY[T.mode];

export function pt(node) {
  let c = cache.get(node);
  if (!c || c.e !== epoch) {
    const r = node.getBoundingClientRect(), a = el.table.getBoundingClientRect();
    c = { e: epoch, x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
    cache.set(node, c);
  }
  return c;
}

// 상자의 네 끝 (테이블 기준 px). pt 와 같이 화면 배치가 바뀔 때까지 기억해 둔다
const edges = new WeakMap();
function edge(node) {
  let c = edges.get(node);
  if (!c || c.e !== epoch) {
    const r = node.getBoundingClientRect(), a = el.table.getBoundingClientRect();
    c = { e: epoch, l: r.left - a.left, t: r.top - a.top, r: r.right - a.left, b: r.bottom - a.top };
    edges.set(node, c);
  }
  return c;
}

/* ───────── 만들기 · 배치 ───────── */

const RING = '<svg class="tring" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="23.5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg>';

export function build() {
  for (const id of ['table', 'stage', 'felt', 'say', 'tMeta', 'slots', 'potL', 'aDeck', 'aPot', 'aHCards', 'hint', 'myTotal', 'cols', 'rail', 'panel', 'xpanel', 'rack', 'presets', 'bar', 'Lcards', 'Lfx', 'Lstage', 'Lrail', 'toast']) el[id] = $('#' + id);
  for (let v = 0; v < T.n; v++) {
    const s = document.createElement('div');
    s.className = v ? 'seat empty' : 'seat me';
    s.innerHTML = '<div class="av"><span class="face"></span><i class="avf" aria-hidden="true"><b></b></i>' + RING + '</div>'
      + (v ? '<div class="a s-cards"></div><div class="s-plate"><b class="s-name"></b><span class="s-amt num"></span></div><div class="a s-bet"><span class="lbl"></span></div>'
        : '<div class="a s-bet"><button id="betTap" data-i18n-aria-label="a11y.bet_back" aria-label="' + tr('a11y.bet_back') + '"></button></div><span class="lbl"></span>')
      + '<div class="a s-btn"></div>';
    el.stage.appendChild(s);
    const q = (c) => $(c, s);
    seatEl[v] = { root: s, av: q('.av'), face: q('.face'), avf: q('.avf'), ring: q('.tring circle'), cards: v ? q('.s-cards') : el.aHCards, name: q('.s-name'), amt: v ? q('.s-amt') : $('b', el.myTotal), bet: q('.s-bet'), lbl: q('.lbl'), btn: q('.s-btn'), skin: '' };
  }
  el.betTap = $('#betTap');
  for (let i = 0; i < 5; i++) {
    const b = document.createElement('button');
    b.className = 'col';
    b.innerHTML = '<i class="ring"></i><span></span>';
    el.cols.appendChild(b);
    colEl[i] = b; ringOf[i] = $('.ring', b);
    const r = document.createElement('button');
    r.className = 'rkb press';
    r.innerHTML = '<i class="chip n t' + i + '"><b></b></i><span></span>';
    el.rack.appendChild(r);
    rackEl[i] = r;
  }
  const size = (kind) => () => L().chip[kind] * T.k;
  // 내 칩: 열이 너무 높으면 칩 사이를 좁혀서, 맨 위 칩이 「내 칩」 숫자 아래에서 멈추게 한다 (2026-12-16 "칩들 너무 쌓이면 내 칩 수가 가려지는 문제")
  const capMe = (v) => pt(ringOf[C.tierOf(v)]).y - (edge(el.myTotal).b + 3) - size('me')() / 2;
  P.stack[0] = new C.Pile({ layer: el.Lrail, size: size('me'), colAt: (v) => pt(ringOf[C.tierOf(v)]), cap: capMe, num: true, z: 100, own: true });
  P.bet[0] = new C.Pile({ layer: el.Lstage, at: () => pt(seatEl[0].bet), size: size('bet'), rows: 6, z: 600 });
  for (let v = 1; v < T.n; v++) P.bet[v] = new C.Pile({ layer: el.Lstage, at: () => pt(seatEl[v].bet), size: size('bet'), rows: 8, one: true, z: 400 });
  // 세로 화면의 팟 칩은 아래 양옆 자리의 펼친 패 사이(팟 글자와 같은 폭) 안에 세운다
  P.pot = new C.Pile({ layer: el.Lstage, at: () => pt(el.aPot), size: size('pot'), rows: 10, z: 500, wmax: () => (T.mode === 'port' && T.room && T.room[6] ? 2 * T.room[6].half : Infinity), hmax: potRise });
  dbtn = document.createElement('div'); dbtn.className = 'dbtn'; dbtn.textContent = 'D'; dbtn.hidden = true; el.Lstage.appendChild(dbtn);
  // 내 카드 던지기: 카드는 손가락을 통과시키는 층에 있으니, 그 밑의 자리(.r-cards)가 손가락을 받는다
  const zone = $('.r-cards', el.rail);
  zone.addEventListener('pointerdown', gripStart);
  zone.addEventListener('pointermove', gripMove);
  zone.addEventListener('pointerup', (e) => gripEnd(e));
  zone.addEventListener('pointercancel', (e) => gripEnd(e, true));
  zone.addEventListener('lostpointercapture', (e) => gripEnd(e, true));
  setLeague(0);
}
export const rackChip = (v) => rackEl[C.tierOf(v)].firstChild;
const piles = () => [P.stack[0], ...P.bet, P.pot];

// 칩 자리의 값과 글자를 지금 리그의 칩에 맞춘다
function labelChips() {
  for (let i = 0; i < 5; i++) {
    const v = C.DENOMS[4 - i], text = C.chipLabel(v), chip = rackEl[i].firstChild;
    colEl[i].dataset.v = v; colEl[i].lastChild.textContent = text; colEl[i].setAttribute('aria-label', tr('a11y.chip_bet', { v: text }));
    rackEl[i].dataset.v = v; rackEl[i].lastChild.textContent = text; rackEl[i].setAttribute('aria-label', tr('a11y.chip_buy', { v: text }));
    chip.className = C.chipClass(v, T.deck) + ' n'; chip.firstChild.textContent = text;
  }
}
// 리그를 바꾼다: 칩 값, 바이인, 테이블 색과 문양. 칩 값이 달라지면 놓여 있던 칩은 치운다.
export function setLeague(i) {
  const lg = LEAGUES[i] || LEAGUES[0];
  T.league = LEAGUES.indexOf(lg);
  T.rules = { sb: lg.sb, bb: lg.bb, unit: lg.unit, ante: lg.ante || 0, minBuy: lg.minBuy, maxBuy: lg.maxBuy };
  if (C.UNIT !== lg.unit) { for (const p of piles()) C.clear(p); C.setUnit(lg.unit); }
  labelChips();
  applyTheme(T.league);
  epoch++;
  meta();
}

const place = (node, xy) => { node.style.left = xy[0] + '%'; node.style.top = xy[1] + '%'; };

// 세로 화면의 세로 배치 (2026-12-16 "레이어끼리 겹친다", "칩·베팅 화면과 사이에 공백"): 위에서부터 쌓는다 —
// 위 자리 → 그 자리 칩·말풍선 → 덱 → 바닥 카드 → 팟 글자 → 팟 칩 → 아래 양옆 자리 → 내 칩 → 나 → (공백) → 아래 패널.
// 양옆 자리는 카드·칩이 안쪽, 말풍선은 칩 아래, 이름표는 캐릭터 아래에 있어서, 바닥 카드와 겹치지 않는 높이에 둔다.
// 말풍선은 가운데 줄(덱·칩)에 닿지 않게 폭이 넘치면 줄인다(fitLbls). 단위는 k (k=1 이면 390px 폭 화면의 px).
const portGap = (k) => Math.max(16, 20 * k); // 내 캐릭터 아래 ~ 아래 패널 사이 공백(px)
const LBL_FONT = (k) => clamp(13.5 * k, 12, 17); // 남의 말풍선·이름표 글자 크기(px) — index.html 의 세로 화면 값과 같다
function portStack(k, l, free) {
  const f = LBL_FONT(k), fb = clamp(18 * k, 15, 22), plate = (2 * f * 1.25 + 5) / k, lbl = (f * 1.34 + 2) / k, pot = (Math.max(f * 1.34, fb * 1.06) + 8.5) / k; // index.html 의 글자 크기로 계산
  const openH = l.hw * 1.3 * 1.4, bh = l.cw * 1.4, dh = l.cw * l.dk * 1.4, pc = l.chip.pot / 2;
  const potRise = (l.rows.pot - 1) * 0.17 * l.chip.pot, myRise = (l.rows.me - 1) * 0.17 * l.chip.bet; // 칩이 위로 쌓이는 높이
  // 남는 높이를 나눌 곳: 덱 위 · 바닥 카드 위 · 팟 글자 위 · 팟 칩 위 · 아래 자리와 나 · 아래 패널 위 (패널 위 공백은 조금만)
  const F = Math.max(0, free || 0), g5 = Math.min(16, F * 0.05), w = [0.6, 1.0, 0.6, 0.3, 0.9], ws = 3.4;
  const g = w.map((x) => ((F - g5) * x) / ws);
  const yTop = 26;
  const topLbl = yTop + 52 + lbl; // 위 자리 말풍선 아래 끝 (칩 바닥 +37, 말풍선 +15)
  const stLo = yTop + openH + 7; // 양옆 위 자리: 펼친 패가 위 자리 펼친 패보다 아래
  const deckTop = topLbl + 3 + g[0];
  const bTop = Math.max(topLbl + 3 + dh + 4, stLo + 32 + plate) + g[0] + g[1];
  const stHi = bTop - 32 - plate; // 이름표가 바닥 카드 위에서 끝나게
  const yST = stLo + 0.5 * (stHi - stLo);
  const bBot = bTop + bh;
  const potTop = bBot + 3 + g[2];
  const yPot = potTop + pot + 2 + pc + potRise + g[3]; // 팟 칩이 다 쌓여도 팟 글자에 닿지 않게
  // 아래 양옆 자리: 펼친 패가 바닥 카드 아래, 말풍선이 팟 칩 아래
  const sb0 = Math.max(bBot + 8 + openH / 2 + g[2] + g[3], yPot + pc - 20);
  const ySB = sb0 + 0.45 * g[4];
  // 나: 내 말풍선이 아래 양옆 자리 말풍선보다 아래, 내 칩이 다 쌓여도 팟 칩보다 아래
  const yMe = Math.max(sb0 + 31 + lbl, yPot + pc + 55 + myRise) + g[4];
  return { yTop, yST, deck: deckTop + dh / 2, board: bTop + bh / 2, potl: potTop + pot / 2, pot: yPot, ySB, yMe, end: yMe + 20 + g5 };
}
function portPos(SH, k, l) {
  const need = portStack(k, l, 0).end * k + portGap(k);
  const p = portStack(k, l, (SH - need) / k);
  const P = (y) => (100 * y * k) / SH;
  return { felt: [12, P(p.yTop - 1), 12, 100 - P(p.yMe)], seat: [[50, P(p.yMe)], [12.5, P(p.ySB)], [12.5, P(p.yST)], [50, P(p.yTop)], [87.5, P(p.yST)], [87.5, P(p.ySB)]],
    deck: [50, P(p.deck)], board: [50, P(p.board)], potl: [50, P(p.potl)], pot: [50, P(p.pot)] };
}

// 말풍선이 들어갈 자리(px). 양옆 자리: 자기 이름표 안쪽 끝 ~ 가운데 줄(덱 · 2줄 칩) 사이, 위 자리와 팟 글자: 양옆 자리 칩·펼친 패 사이,
// 나: 캐릭터 오른쪽 ~ 화면 끝(오른쪽 아래 자리 이름표와 같은 높이면 그 앞까지). 폭이 넘치면 --ls 로 줄이고, 양옆 자리는 --lx 로 비켜 놓는다
// (글자 크기는 그대로 두고 모양만 바꿔서 자리가 흔들리지 않는다).
function lblRoom(W0, k, l) {
  const c = W0 / 2, side = 0.125 * W0, pad = 4 * k;
  const mid = Math.max(l.cw * l.dk * 0.5, 22) * k + pad; // 가운데 줄의 반폭
  const sideIn = side + Math.max(l.bo + 10, l.sc + l.od + l.hw * 1.3 * 1.04) * k + pad; // 양옆 자리의 안쪽 끝(칩·펼친 패)
  const sd = { cx: l.bo * k, inner: c - mid - side }, t = { half: c - sideIn };
  return [{ right: W0 - (c + 28 * k) - 6 }, sd, sd, t, sd, sd, t];
}
// 가로 화면: 왼쪽 자리 말풍선은 덱 앞까지, 오른쪽 자리 말풍선은 팟 글자(가장 긴 금액 기준) 앞까지
function landRoom(W0, k, l) {
  const pad = 4 * k, sl = (l.seat[1][0] / 100) * W0, sr = (l.seat[5][0] / 100) * W0;
  const deckL = (l.deck[0] / 100) * W0 - l.cw * l.dk * 0.5 * k, potR = (l.potl[0] / 100) * W0 + 62 * k;
  // 팟 글자는 오른쪽 자리 말풍선이 비켜 준 폭(가운데에서 양쪽 62) 안에 맞춘다 (메인·사이드 두 줄도 이 폭 안에)
  return [null, { cx: l.bo * k, inner: deckL - pad - sl }, null, null, null, { cx: l.bo * k, inner: sr - potR - pad }, { half: 62 * k }];
}
function fitOne(node, R, v) {
  if (!node) return;
  let s = 1, dx = 0;
  if (R) {
    const w = node.offsetWidth, k = T.k;
    if (R.half) s = Math.min(1, (2 * R.half) / w);
    else if (R.right) s = Math.min(1, R.right / w);
    else if (R.inner) {
      // 안쪽 방향 좌표: 0 = 캐릭터 가운데. 이름표 안쪽 끝부터 가운데 줄 앞까지
      const r = seatEl[v].root, pl = r.querySelector('.s-plate');
      const lo = r.classList.contains('empty') ? 0 : pl.offsetWidth / 2 + 2 * k, hi = R.inner, room = hi - lo;
      let at = R.cx;
      if (w <= room) at = clamp(R.cx, lo + w / 2, hi - w / 2);
      else { s = room / w; at = (lo + hi) / 2; }
      dx = (at - R.cx) * (r.classList.contains('r') ? -1 : 1);
    }
    s = Math.max(0.62, s);
  }
  node.style.setProperty('--ls', s.toFixed(3));
  node.style.setProperty('--lx', dx.toFixed(1) + 'px');
}
// 내 말풍선(캐릭터 오른쪽)은 오른쪽 아래 자리 이름표와 같은 높이에 걸치면 그 이름표 앞에서 멈춘다
function roomOf(v) {
  const r = (T.room || [])[v];
  if (v || !r || !T.py || T.mode !== 'port') return r;
  const s5 = seatEl[5], k = T.k;
  if (!s5 || s5.root.classList.contains('empty')) return r;
  const pl = s5.root.querySelector('.s-plate');
  if (T.py.me - 9 * k >= T.py.sb + 30 * k + pl.offsetHeight + 2) return r;
  return { right: Math.min(r.right, T.py.sx - pl.offsetWidth / 2 - (T.py.mx + 28 * k) - 4 * k) };
}
function fitLbls() { for (let v = 0; v < T.n; v++) fitOne(seatEl[v].lbl, roomOf(v), v); fitPot(); }
function fitPot() {
  // 보통 글자는 숫자가 굴러가는 중일 수 있어 다 굴러간 금액으로 잰다. 이름이 붙은 글자(메인·사이드·무승부)는 그대로 잰다.
  const b = el.potL.dataset.k ? null : $('b', el.potL), now = b && b.textContent;
  if (b) b.textContent = fmt(T.potSeen || 0);
  fitOne(el.potL, (T.room || [])[6], 6);
  if (b) b.textContent = now;
}

export function layout() {
  const WW = el.table.clientWidth || innerWidth, H0 = el.table.clientHeight || innerHeight;
  const land = WW >= 900 && WW / H0 >= 1.25;
  T.mode = land ? 'land' : 'port';
  // PC(가로 화면): 테이블은 높이가 정하는 크기(kh)에 맞는 폭 안에서 가운데에 둔다 (2026-12-17 사용자: PC용 배치 따로).
  // 창이 더 넓어도 펠트만 옆으로 늘어나지 않고, 윗줄 · 문장 · 아래 패널도 이 폭(--tw)을 따른다.
  const kh = clamp((H0 - 210) / 546, 0.72, 1.35);
  const W0 = land ? Math.min(WW, Math.round(1040 * kh * 1.1)) : WW;
  el.table.style.setProperty('--tw', W0 + 'px');
  // 테이블이 들어갈 높이가 모자라면(짧은 화면) 전체를 조금 줄인다
  T.k = land ? clamp(Math.min(W0 / 1040, kh), 0.72, 1.35) : clamp(Math.min(W0 / 390, (H0 - 214) / 520), 0.62, 1.45);
  el.table.dataset.mode = T.mode;
  el.table.style.setProperty('--k', T.k.toFixed(3));
  let l = L();
  if (!land) {
    // 실제 남은 높이(아래 패널도 k 에 따라 커진다)에 다 들어가는지 보고, 모자라면 k 를 줄여 다시 잰다
    for (let i = 0; i < 3; i++) {
      const SH = el.stage.clientHeight, need = portStack(T.k, l, 0).end * T.k + portGap(T.k);
      if (!SH || SH >= need) break;
      T.k = clamp(T.k * Math.max(0.8, SH / need) * 0.995, 0.6, T.k);
      el.table.style.setProperty('--k', T.k.toFixed(3));
    }
    l = { ...l, ...portPos(el.stage.clientHeight || 520, T.k, l) };
  }
  T.room = land ? landRoom(W0, T.k, l) : lblRoom(W0, T.k, l);
  T.py = land ? null : { me: (l.seat[0][1] * el.stage.clientHeight) / 100, sb: (l.seat[5][1] * el.stage.clientHeight) / 100, mx: W0 / 2, sx: 0.875 * W0 };
  if (P.pot) { P.pot.rows = l.rows.pot; P.bet[0].rows = l.rows.me; }
  el.table.style.setProperty('--cw', l.cw);
  el.table.style.setProperty('--bo', l.bo);
  Object.assign(el.felt.style, { left: l.felt[0] + '%', top: l.felt[1] + '%', right: l.felt[2] + '%', bottom: l.felt[3] + '%' });
  for (let v = 0; v < T.n; v++) {
    const r = seatEl[v].root;
    r.classList.remove('l', 'r', 'h');
    if (v) r.classList.add(l.cls[v]);
    place(r, l.seat[v]);
  }
  place(el.aDeck, l.deck); place(el.slots, l.board); place(el.potL, l.potl); place(el.aPot, l.pot);
  studs($('#studs'), el.felt.offsetWidth, el.felt.offsetHeight, T.k, land);
  // 바이인 카드는 테이블 자리의 아래 끝, 내 칩 판 바로 위에 붙는다 (CSS 의 margin:auto auto 8px 가 아래로 민다)
  el.xpanel.style.top = el.stage.offsetTop + 6 + 'px';
  el.xpanel.style.bottom = Math.max(0, (el.table.clientHeight || 0) - el.stage.offsetTop - el.stage.offsetHeight) + 'px';
  el.xpanel.style.maxHeight = el.stage.offsetHeight - 14 + 'px';
  fitLbls();
  meta(); // 화면 폭이 바뀌면 윗줄 글자도 다시 맞춘다
  epoch++;
  snap();
}

const cw = () => L().cw * T.k;
// 덱의 자리. 평소에는 테이블 가운데 위(aDeck)에 있고, 카드를 나눠 줄 때만 딜러 자리 앞으로 가서 거기서 한 장씩 돌린다 (deckSeat).
// 딜러 자리 앞 = 그 자리에서 보드 쪽으로 DECK_IN 만큼 들어온 곳: 그 자리의 카드·이름표와 보드 사이.
let deckSeat = -1;
const DECK_IN = 0.44;
const deckPos = () => {
  const p = pt(el.aDeck), s = (cw() * L().dk) / 100;
  if (deckSeat < 0 || !T.seats[deckSeat]) return { x: p.x, y: p.y, s };
  const a = pt(seatEl[vi(deckSeat)].av), c = pt(el.slots);
  return { x: a.x + (c.x - a.x) * DECK_IN, y: a.y + (c.y - a.y) * DECK_IN, s };
};
// 덱을 딜러 앞으로(seat) 또는 제자리로(-1) 옮긴다
async function deckTo(seat) {
  if (deckSeat === seat) return;
  deckSeat = seat;
  if (!deck) return;
  const d = deckPos();
  A.to(deck.el, { x: d.x, y: d.y });
  await W(240);
}
const slotPos = (i) => { const p = pt(el.slots.children[i]); return { x: p.x, y: p.y, s: cw() / 100, r: 0 }; };
function holePos(seat, j, open) {
  const v = vi(seat), a = pt(seatEl[v].cards), l = L();
  if (v === 0) { const w = l.hero * T.k; return { x: a.x + (j ? 1 : -1) * w * 0.34, y: a.y + (j ? 2 : 0) * T.k, s: w / 100, r: j ? 5 : -5 }; }
  // 펼친 패는 조금 크게, 캐릭터 얼굴을 많이 가리지 않게 테이블 안쪽으로 조금 비켜 놓는다.
  // 세로 화면에서는 양옆 자리 패를 올리지 않는다 (위 자리 칩·말풍선과 겹치지 않게, 2026-12-16)
  const w = l.hw * T.k * (open ? 1.3 : 1), c = l.cls[v], port = T.mode === 'port';
  const dx = open ? (c === 'l' ? l.od : c === 'r' ? -l.od : -22) * T.k : 0;
  const dy = open ? (port ? (c === 'h' ? -4 : 0) : -9) * T.k : 0;
  return { x: a.x + dx + (j ? 1 : -1) * w * (open ? 0.54 : 0.3), y: a.y + dy, s: w / 100, r: open ? 0 : j ? 4 : -4 };
}
const btnPos = (seat) => pt(seatEl[vi(seat)].btn);

// 화면 크기가 바뀌었을 때: 모든 것을 제자리에 즉시 다시 놓는다
function snap() {
  for (const p of piles()) C.place(p, true);
  T.board.forEach((c, i) => A.set(c.el, slotPos(i)));
  T.hole.forEach((hs, seat) => hs && hs.forEach((c, j) => { if (!c.gone) A.set(c.el, holePos(seat, j, T.shown.has(seat) && vi(seat) !== 0)); }));
  if (deck) A.set(deck.el, deckPos());
  if (T.button >= 0 && T.seats[T.button]) { const b = btnPos(T.button); A.set(dbtn, { x: b.x, y: b.y }); }
}

/* ───────── 카드 ───────── */

// 카드 스킨: 그림·움직임·이펙트는 decks.js. 사람이 든 패는 그 사람의 세트로 모두에게 보이고,
// 테이블 가운데 카드(덱·보드)는 보는 사람 각자의 세트로 보인다.
const fxc = (o) => ({ layer: el.Lfx, ...o });
// 세트를 바꾼다: 내 패와 테이블 가운데 카드, 내 칩 (다른 사람의 패는 그대로)
export function setDeck(id) {
  T.deck = id || 'classic';
  for (const c of [...el.Lcards.children, ...el.Lrail.querySelectorAll('.lifted')]) if (c.dataset.mine) D.redress(c, T.deck);
  C.setSkin(P.stack[0], T.deck); C.setSkin(P.bet[0], T.deck);
  frame(0, T.deck);
  labelChips();
}
// 이 자리의 세트 (칩과 행동 효과에 쓴다). 내 자리는 내가 고른 세트.
const setOf = (seat) => (seat === T.me ? T.deck : (T.seats[seat] && T.seats[seat].set) || 'classic');
const fxAt = (seat) => ({ layer: el.Lfx, at: pt(seatEl[vi(seat)].av), bet: pt(seatEl[vi(seat)].bet), k: T.k, hi: getComputedStyle(document.documentElement).getPropertyValue('--chip-hi').trim() });
// 행동 효과: 체크 · 콜/베팅/레이즈 · 올인. 그 자리의 세트대로 모두에게 보인다.
// 세트 효과는 걸거나 올릴 때와 올인할 때만. 체크·콜은 한 판에도 여러 번 나와서 소리(노크·칩)만 둔다 (2026-12-15 리뷰: 효과가 너무 잦다).
export function actFx(seat, kind, allIn) {
  const set = setOf(seat);
  if (allIn) { S.allin(set, fxAt(seat)); Snd.buzz([20, 40, 30]); return; }
  if (kind === 'bet' || kind === 'raise') S.bet(set, fxAt(seat), true);
}

function paint(card, c) { card.c = c; D.paintFace(card.el, c); }
// seat: 이 카드를 든 사람. 다른 사람의 패는 그 사람의 세트로 그린다. 없으면(덱·보드) 또는 내 패면 내 세트.
function mkCard(c, z, seat) {
  const other = seat != null && seat !== T.me, node = D.cardNode(other ? setOf(seat) : T.deck);
  if (!other) node.dataset.mine = '1'; // 내 세트를 바꾸면 같이 바뀐다
  node.style.zIndex = z || 1;
  el.Lcards.appendChild(node);
  A.st(node).flip = true;
  const card = { el: node, c: -1 };
  if (c != null && c >= 0) paint(card, c);
  return card;
}
function rmCard(card) { A.drop(card.el); card.el.remove(); }

/* ───────── 내 카드 던지기 (폴드) ───────── */
// 내 차례에 내 카드를 위로 끌어 던지면 접는다. 충분히 올린 채 놓거나, 위로 빠르게 튕기면 던진 것으로 본다.
// 위로는 손가락을 그대로 따라오고 아래로는 저항이 있다. 내 차례가 아니면 조금만 끌리다가 놓으면 제자리로 돌아온다.
// T.canThrow() 가 참일 때만 던질 수 있고, 던지면 T.onThrow() 를 부른다 (app.js 가 접기를 보낸다).
const G = { id: null, x0: 0, y0: 0, dx: 0, dy: 0, trail: [], on: false, over: false, said: '', hand: -1 };
const rubber = (d, m) => Math.sign(d) * m * (1 - Math.exp(-Math.abs(d) / m)); // 끌수록 덜 끌린다 (최대 m)
const throwFar = () => 84 * T.k; // 이만큼 올린 채 놓으면 던진다
const myLive = () => { const hs = T.hole[T.me], s = T.seats[T.me]; return hs && hs.length === 2 && s && !s.folded && G.hand !== T.handNo ? hs : null; };
// 끄는 동안 내 카드를 맨 위 층(Lrail)으로 올린다: 테이블 가운데 카드와 팟 칩 위로 지나가야 한다.
// 카드 층(Lcards) 안에서는 판 도중에 다시 그린 내 카드가 바닥 카드보다 아래에 있어 그 뒤로 숨었다 (2026-12-16 사용자: "끌어서 놓을 때 깔려 있는 카드보다 레이어 차이 때문에 뒤에 생겨").
// 제자리로 돌아오면 카드 층으로 내린다. 던지면 바로 카드 층으로 내려 세트의 접기 효과가 원래대로 카드 위에 그려진다.
function liftMine(hs) { hs.forEach((c, j) => { if (c.gone || c.el.parentNode === el.Lrail) return; c.el.classList.add('lifted'); c.el.style.zIndex = 50 + j; el.Lrail.appendChild(c.el); }); }
function lowerMine(hs) { hs.forEach((c, j) => { if (c.el.parentNode !== el.Lrail) return; c.el.classList.remove('lifted'); c.el.style.zIndex = 30 + j; el.Lcards.appendChild(c.el); }); }
function gripStart(e) {
  if (G.id !== null || (e.pointerType === 'mouse' && e.button !== 0) || !myLive()) return; // 손가락 하나만
  G.id = e.pointerId; G.x0 = e.clientX; G.y0 = e.clientY; G.dx = 0; G.dy = 0; G.over = false;
  G.trail = [[e.timeStamp, e.clientY]];
  G.on = !!(T.canThrow && T.canThrow());
  e.currentTarget.setPointerCapture(e.pointerId);
  liftMine(myLive());
  Snd.buzz(6);
  gripMove(e);
}
function gripMove(e) {
  if (e.pointerId !== G.id) return;
  const hs = myLive();
  if (!hs) return gripEnd(e, true);
  G.dx = e.clientX - G.x0; G.dy = e.clientY - G.y0;
  G.trail.push([e.timeStamp, e.clientY]);
  if (G.trail.length > 10) G.trail.shift();
  const oy = G.on ? (G.dy < 0 ? G.dy : rubber(G.dy, 14 * T.k)) : rubber(G.dy, 18 * T.k);
  const ox = G.on ? G.dx * 0.85 : rubber(G.dx, 12 * T.k);
  const tilt = clamp(ox * 0.08, -14, 14);
  hs.forEach((c, j) => { const p = holePos(T.me, j); A.set(c.el, { x: p.x + ox, y: p.y + oy, r: p.r + tilt, s: p.s * 1.05 }); });
  const over = G.on && -G.dy > throwFar();
  if (over !== G.over) { // 놓으면 접힌다는 것을 문장과 진동으로 알린다
    G.over = over;
    if (over) { G.said = el.say.dataset.k || el.say.textContent; say(tr('k.drop_fold')); Snd.buzz(8); } else say(G.said.split('\n')); // 원래 문장(짧은 문장 포함)으로 되돌린다
  }
}
function gripEnd(e, lost) {
  if (e.pointerId !== G.id) return;
  G.id = null;
  if (G.over) say(G.said.split('\n'));
  // 놓기 직전 0.1초 동안의 속도 (px/ms, 위로가 음수)
  const t = G.trail, a = t.find((p) => e.timeStamp - p[0] <= 100) || t[0], b = t[t.length - 1];
  const vy = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
  const thrown = !lost && e.type === 'pointerup' && G.on && !!(T.canThrow && T.canThrow()) && (-G.dy > throwFar() || (vy < -0.55 && -G.dy > 18 * T.k));
  G.over = false;
  const hs = T.hole[T.me];
  if (!hs) return;
  // 접기를 먼저 보낸다: 세트마다 다른 접기 효과에서 무엇이 잘못돼도 접기는 꼭 된다
  if (thrown) { G.hand = T.handNo; if (T.onThrow) T.onThrow(); lowerMine(hs); try { muckMine(); } catch (err) { console.error(err); } Snd.buzz(14); return; }
  Promise.all(hs.map((c, j) => (c.gone ? null : A.to(c.el, holePos(T.me, j), A.BOUNCY)))).then(() => { if (G.id === null) lowerMine(hs); });
  if (!G.on && G.dy < -10 * T.k && myLive()) say(tr('k.throw_hint'));
}
// 내 패를 버린다 (던졌을 때도, 폴드 버튼을 눌렀을 때도). 내 세트대로 접힌다: 기본은 덱 쪽으로 날아가며 엎어지고,
// 종이학은 접혀 날아가고, 눈꽃은 부서지고 … (sets.js). 모두에게 같은 세트 효과가 보인다.
function muckMine() {
  const live = (T.hole[T.me] || []).filter((c) => !c.gone);
  if (!live.length) return;
  live.forEach((c, j) => { c.gone = true; c.el.style.zIndex = 60 + j; });
  const ms = S.fold(setOf(T.me), fxAt(T.me), live.map((c) => c.el), { ...deckPos(), w: cw() }, { mine: true });
  live.forEach((c) => later(ms + 40, () => rmCard(c)));
}
function flip(card, c, delay, o) {
  if (c != null && c >= 0) paint(card, c);
  return later(delay || 0, () => D.flip(card.el.dataset.dk, card.el, fxc(o))); // 카드마다 제 세트의 움직임으로 뒤집힌다
}
function showDeck(on) {
  if (on && !deck) { deck = mkCard(null, 2); deck.el.classList.add('deck'); A.set(deck.el, { ...deckPos(), o: 0 }); A.fade(deck.el, 1); }
  if (!on && deck) { rmCard(deck); deck = null; deckSeat = -1; }
}

/* ───────── 자리 표시 ───────── */

// 테이블 위의 한 줄. 화면 폭에 안 들어가면 글자를 조금 줄이고(4분의 3까지), 그래도 넘치면 준비해 둔 짧은 문장으로 바꾼다.
// 끝이 잘린 채(…)로 두지 않는다 (사용자가 본 문제: "버스정류장 님이 원페어로 370 …"). text 는 문장 하나 또는 [긴 문장, 짧은 문장 …]
// 매칭 대기 화면(mmode)이 테이블을 가리는 동안에는 테이블의 문장을 미뤄 둔다: 위 문장은 「매칭 대기 중이에요」로 남는다 (force 면 그대로 쓴다)
let held = null;
export function heldSay() { const t = held; held = null; return t; } // 미뤄 둔 문장을 꺼낸다 (매칭 화면을 걷을 때)
export function say(text, force) {
  if (!force && el.table.classList.contains('mmode')) { held = text; return; }
  const list = (Array.isArray(text) ? text : [text]).filter(Boolean), node = el.say, key = list.join('\n');
  if (node.dataset.k === key) return;
  node.dataset.k = key;
  node.style.fontSize = '';
  node.textContent = list[0] || '';
  if (!node.clientWidth || node.scrollWidth <= node.clientWidth) return;
  const base = parseFloat(getComputedStyle(node).fontSize) || 24;
  // 제 크기로 들어가는 짧은 문장이 있으면 그것을 쓴다. 글자를 줄이는 것은 가장 짧은 문장도 안 들어갈 때만
  // (2026-12-17 검토: 문장마다 글자 크기가 달라 보인다).
  for (const f of [1, 0.9, 0.82, 0.75]) {
    node.style.fontSize = f === 1 ? '' : (base * f).toFixed(1) + 'px';
    for (let i = f === 1 ? 0 : list.length - 1; i < list.length; i++) {
      node.textContent = list[i];
      if (node.scrollWidth <= node.clientWidth) return;
    }
  }
}
// 블라인드·앤티는 칩에 적힌 대로 줄여 쓴다: 10/20 · 5천/1만 · 5만/10만 (한 줄에 50,000/10만 처럼 섞이지 않게)
export const blinds = (sb, bb, ante) => tr('tbl.blinds', { sb: C.chipLabel(sb), bb: C.chipLabel(bb), ante: ante ? C.chipLabel(ante) : '' });
// 화면 맨 위의 알림 한 줄 (예: 하루 첫 승리의 자수정). 잠깐 보였다가 사라진다. 시간은 화면의 시계(A.wait)로 잰다.
let toastN = 0;
export function toast(text) {
  const t = el.toast;
  if (!t) return;
  const n = ++toastN;
  t.textContent = text; t.hidden = false;
  if (t.animate && !A.reduced) t.animate([{ opacity: 0, transform: 'translate(-50%,-6px)' }, { opacity: 1, transform: 'translate(-50%,0)' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' });
  A.wait(2800).then(() => {
    if (n !== toastN) return;
    const done = () => { if (n === toastN) t.hidden = true; };
    if (t.animate && !A.reduced) t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out' }).onfinish = done; else done();
  });
}
// 하루 첫 승리의 자수정: 서버는 판이 끝날 때 보내지만 화면은 그 판을 다 보여 준 뒤에 알린다
function bonusNow() { const n = T.bonus; T.bonus = 0; if (n > 0 && T.onBonus) T.onBonus(n); }
// 테이블 위의 한 줄: 리그 이름과 블라인드 (방이면 방 코드), 몇 번째 판인지
function meta() {
  const lg = lgName(T.league), bl = blinds(T.rules.sb, T.rules.bb), stakes = lg + ' ' + blinds(T.rules.sb, T.rules.bb, T.rules.ante);
  // 사람이 만든 방은 공개·비공개와 방 코드를 앞에 (누르면 코드를 복사한다). 오른쪽 버튼(족보·칩 바꾸기·소리)을 밀어내지 않게,
  // 한 줄에 안 들어가면 짧은 것으로 바꾼다 (높은 리그의 긴 이름 · 앤티 · 좁은 화면)
  const room = T.code ? tr(T.kind === 'open' ? 'tbl.room_open' : 'tbl.room_private', { code: T.code }) : '';
  const list = room ? [room + ' · ' + stakes, room + ' · ' + lg + ' ' + bl, room + ' · ' + bl, room, T.code]
    : [stakes + (T.handNo ? ' · ' + tr('tbl.hand_no', { n: fmt(T.handNo) }) : ''), stakes, lg + ' ' + bl, bl];
  const m = el.tMeta;
  // 사람이 만든 방에는 초대 링크를 보내는 단추가 붙는다 (T.share: 진짜 서버의 방일 때만 — 연습 방은 다른 사람이 들어올 수 없다). 글 자리를 재기 전에 정한다
  const sh = document.getElementById('btnShare');
  if (sh) sh.hidden = !(T.code && T.share);
  for (const t of list) { m.textContent = t; if (!m.clientWidth || m.scrollWidth <= m.clientWidth + 1) break; }
  el.tMeta.disabled = !T.code;
  el.tMeta.setAttribute('aria-label', T.code ? tr('a11y.copy_code', { code: T.code }) : tr('a11y.meta'));
}
export function label(seat, text, strong) {
  const v = vi(seat), l = seatEl[v].lbl;
  if (text) { l.textContent = text; fitOne(l, roomOf(v), v); }
  l.classList.toggle('show', !!text);
  l.classList.toggle('strong', !!strong);
}
const counts = new WeakMap();
function count(node, to, ms) {
  const from = counts.get(node) ?? to;
  counts.set(node, to);
  if (!ms || from === to) { node.textContent = fmt(to); return; }
  const u = T.rules.unit || 100;
  A.tween(ms, (p) => { if (counts.get(node) === to) node.textContent = fmt(Math.round((from + (to - from) * p) / u) * u); });
}
export function myTotal(n) { const a = seatEl[0].amt; counts.set(a, n); a.textContent = fmt(n); }
export function stackText(seat, ms) { const s = T.seats[seat]; if (s) count(seatEl[vi(seat)].amt, s.stack, ms); }
// 가운데 팟 글자. 보통은 「팟 1,200」(숫자가 굴러간다). 올인으로 사이드 팟이 생기면 두 줄로 「메인 3,000 / 사이드 4,000」,
// 판이 끝나 팟을 하나씩 나눠 줄 때는 지금 나눠 주는 팟(「메인 3,000」 · 「무승부 · 반씩」)을 보인다. (2026-12-16 사용자: 둘 다 이긴 건지 비긴 건지 구분이 안 간다)
// 팟 칩이 올라갈 수 있는 높이: 위에 있는 팟 글자의 아래 끝까지 (사이드 팟으로 글자가 두 줄이 되어도 덮지 않게). 글자가 아래에 있으면(가로 화면) 한도 없음
function potRise() {
  const pl = el.potL;
  if (!pl || pl.hidden || pl.style.opacity === '0') return Infinity;
  const a = pt(el.aPot), r = pl.getBoundingClientRect(), t = el.table.getBoundingClientRect(), bot = r.bottom - t.top;
  return bot < a.y ? a.y - (bot + 3) - (L().chip.pot * T.k) / 2 : Infinity;
}
function potLines() {
  if (T.potShow) return T.potShow;
  const ps = T.pots;
  if (!ps || ps.length < 2) return null;
  const side = ps.slice(1).reduce((s, p) => s + p.amount, 0);
  return [[tr('pot.tag_main'), ps[0].amount], [ps.length > 2 ? tr('pot.tag_sides', { n: ps.length - 1 }) : tr('pot.tag_side'), side]];
}
export function potText(ms) {
  // 팟 숫자는 가운데 모인 칩에 지금 앞에 낸 칩을 더한 것 (프리플랍에도 팟이 얼마인지 보인다: ½ 팟 · 팟 버튼이 무엇의 절반인지)
  const inPlay = T.potAmt + T.seats.reduce((a, s) => a + (s && s.bet > 0 ? s.bet : 0), 0);
  const pl = el.potL, lines = potLines(), key = (lines ? JSON.stringify(lines) : '') + '#' + lang(); // 언어가 바뀌면 「팟」 글자도 다시 쓴다
  pl.hidden = false;
  if ((pl.dataset.k || '') !== key) {
    pl.dataset.k = key;
    pl.classList.toggle('two', !!lines && lines.length > 1);
    pl.replaceChildren();
    for (const [t, n] of lines || [[tr('pot.pot'), inPlay]]) {
      const ln = document.createElement('span');
      ln.append(n != null && /[0-9]$/.test(t) ? t + ' ·' : t); // 「사이드 1」 뒤에 금액이 붙으면 「사이드 11,800」처럼 읽히지 않게 점을 둔다
      if (n != null) { const b = document.createElement('b'); b.className = 'num'; b.textContent = fmt(n); ln.append(b); }
      pl.append(ln);
    }
  }
  T.potSeen = inPlay;
  fitPot();
  if (!lines) {
    const b = $('b', pl);
    if (inPlay > 0 || !ms) count(b, inPlay, ms);
    else counts.set(b, 0); // 팟을 다 나눠 줬다: 「팟 0」으로 굴리지 않고 마지막 숫자인 채로 사라진다
  }
  pl.style.opacity = inPlay > 0 ? 1 : 0;
}
// gear: 그 사람이 쓴 꾸미기 { head, face, neck } (없으면 null). 캐릭터나 꾸미기가 바뀔 때만 다시 그린다.
function face(v, skin, gear) { const e = seatEl[v], k = skin + '|' + (gear ? (gear.head || '') + ',' + (gear.face || '') + ',' + (gear.neck || '') : ''); if (e.skin !== k) { e.skin = k; e.face.innerHTML = avatar(skin, gear); } }
// 세트 테두리: 기본 세트는 테두리가 없다. pop 이면 바뀐 테두리가 튀어나오듯 나타난다 (왕관이 넘어갈 때).
function frame(v, set, pop) {
  const f = seatEl[v].avf, id = set && set !== 'classic' ? set : '';
  if ((f.dataset.set || '') === id) return;
  if (id) f.dataset.set = id; else delete f.dataset.set;
  if (pop && id) { f.classList.remove('pop'); void f.offsetWidth; f.classList.add('pop'); }
}
function plate(seat) {
  const v = vi(seat), s = T.seats[seat], e = seatEl[v];
  if (v) e.root.classList.toggle('empty', !s);
  if (!s) return;
  if (v) C.setSkin(P.bet[v], s.set);
  face(v, s.skin || 'potato', s.gear);
  frame(v, setOf(seat));
  if (v) { e.name.textContent = s.name; counts.set(e.amt, s.stack); e.amt.textContent = fmt(s.stack); }
}
let timerTw = null;
// 차례인 자리를 표시한다. ms 를 주면 캐릭터 둘레의 고리가 그 시간 동안 줄어든다.
export function active(seat, ms) {
  for (let v = 0; v < T.n; v++) { seatEl[v].root.classList.toggle('on', seat >= 0 && vi(seat) === v); seatEl[v].root.classList.remove('timed'); }
  if (timerTw) { timerTw.stop = true; timerTw = null; }
  if (seat >= 0 && ms) {
    const e = seatEl[vi(seat)], me = { stop: false };
    timerTw = me;
    e.ring.style.strokeDashoffset = '0';
    e.root.classList.add('timed');
    A.tween(ms * A.getRate(), (p) => { if (!me.stop) e.ring.style.strokeDashoffset = (p * 100).toFixed(2); }, (p) => p);
  }
}
function dim(seat, on) {
  seatEl[vi(seat)].root.classList.toggle('out', on);
  (T.hole[seat] || []).forEach((c) => { if (!c.gone) D.faceFade(c.el, on ? 0.38 : 1); });
}
// 이긴 사람 위에 뜨는 숫자. 팟이 여럿이면 어느 팟인지(「메인 +3,000」 · 「사이드 +4,000」), 비기면 「무승부 +1,500」을 테두리만 있는 모양으로.
// 캐릭터 가운데에 맞추되 화면 밖으로 나가지 않게 한다.
function floater(seat, amount, tag, tie) {
  const f = document.createElement('div');
  f.className = 'floater' + (tie ? ' tie' : ''); f.textContent = (tag ? tag + ' ' : '') + '+' + fmt(amount);
  el.Lrail.appendChild(f);
  const v = vi(seat), a = v ? pt(seatEl[v].av) : pt(el.myTotal), cls = v ? L().cls[v] : 'me';
  const down = cls === 'h'; // 위쪽 자리는 문장을 가리지 않게 아래로 띄운다
  const w = f.offsetWidth, W0 = el.table.clientWidth || innerWidth, r = v ? seatEl[v].av.offsetWidth / 2 : 0;
  // 옆자리는 펼친 패가 캐릭터의 안쪽 옆에 놓인다: 글자가 패의 숫자를 덮지 않게 캐릭터의 안쪽 끝에 맞춰 바깥쪽으로 둔다 (2026-12-17 검토)
  const x0 = cls === 'l' ? a.x + r - w : cls === 'r' ? a.x - r : a.x - w / 2;
  A.set(f, { x: clamp(x0, 4, Math.max(4, W0 - w - 4)), y: a.y + (down ? 16 : -14), o: 0, s: 0.92 });
  A.fade(f, 1, 140); A.to(f, { y: a.y + (down ? 40 : -46), s: 1 }, A.BOUNCY);
  A.wait(1300).then(() => A.fade(f, 0, 220)).then(() => { A.drop(f); f.remove(); });
}
// 판에서 칩을 따 받은 자수정: 내 칩 합계 위, 칩 +숫자 한 줄 위에 「자수정 +N」이 떠오른다 (2026-12-17)
const GEM_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="g0" d="M3.2 2.2h9.6L15.6 6 8 14.6.4 6z"/><path class="g1" d="M.4 6h15.2M5.4 2.2 4.4 6 8 14.6 11.6 6l-1-3.8M4.4 6 8 2.4 11.6 6"/></svg>';
function gemFloat(n) {
  const f = document.createElement('div');
  f.className = 'floater gem';
  f.innerHTML = GEM_ICON + '<span>' + tr('tbl.gem_plus', { n: fmt(n) }) + '</span>';
  f.setAttribute('role', 'status');
  el.Lrail.appendChild(f);
  const a = pt(el.myTotal), w = f.offsetWidth, W0 = el.table.clientWidth || innerWidth;
  A.set(f, { x: clamp(a.x - w / 2, 4, Math.max(4, W0 - w - 4)), y: a.y - 46, o: 0, s: 0.92 });
  A.fade(f, 1, 140); A.to(f, { y: a.y - 76, s: 1 }, A.BOUNCY);
  Snd.gem();
  A.wait(1500).then(() => A.fade(f, 0, 220)).then(() => { A.drop(f); f.remove(); });
}
export function hint() {
  const hs = T.hole[T.me];
  let text = '';
  if (T.mine && hs && T.seats[T.me] && !T.seats[T.me].folded) {
    const cards = T.mine.concat(T.board.map((c) => c.c).filter((c) => c >= 0));
    text = cards.length >= 5 || E.decode(E.evaluate(cards)).cat > 0 ? handT(E.handName(E.evaluate(cards))) : '';
  }
  if (text) el.hint.textContent = text;
  el.hint.classList.toggle('show', !!text);
}

/* ───────── 칩 ───────── */

const betOf = (seat) => P.bet[vi(seat)];
// 상대의 칩이 나오고 들어가는 곳: 캐릭터 얼굴
const ghost = (seat) => { const a = pt(seatEl[vi(seat)].av); return { x: a.x, y: a.y, s: ((L().chip.bet * T.k) / 40) * 0.7 }; };

// 이 자리의 베팅 더미를 target 금액으로 맞춘다. 나는 내 칩 더미에서, 상대는 캐릭터에게서 칩이 오간다.
export function chipsToBet(seat, target, heavy) {
  const bet = betOf(seat), d = target - bet.total();
  if (!d) return Promise.resolve();
  const o = heavy ? { stagger: 12, vel: 1, lift: 0.26 } : { stagger: 36 };
  if (vi(seat) === 0) return d > 0 ? C.move(P.stack[0], bet, d, o) : C.move(bet, P.stack[0], -d, { stagger: 20, vel: 0.5 });
  const g = ghost(seat);
  if (d > 0) return C.give(bet, C.compactBreak(d).map((v) => C.spawn(el.Lstage, v, { ...g, o: 0 }, setOf(seat))), { ...o, show: true });
  C.discard(C.take(bet, -d), () => g, { stagger: 20 });
  C.place(bet);
  return Promise.resolve();
}
// 팟에서 amount 만큼을 이 자리로 보낸다. 칩이 날아가는 모습은 이긴 사람의 세트대로 (종이학은 둥실, 번개는 번쩍 …)
function pay(seat, amount, delay) {
  const f = S.flight(setOf(seat), fxAt(seat)), o = { delay, stagger: f.stagger ?? 24, lift: f.lift, cfg: f.cfg, each: f.each };
  if (vi(seat) === 0) return C.move(P.pot, P.stack[0], amount, { ...o, vel: 0.75 });
  const cs = C.take(P.pot, amount), g = ghost(seat);
  C.place(P.pot);
  C.discard(cs, () => g, o);
}
// 펠트의 자리 (눈송이·별이 내리는 곳)
// r: 펠트 모서리의 둥글기(px). 펠트 모양대로 그리는 효과(오페라 세트의 무대)가 쓴다
function feltBox() { const r = el.felt.getBoundingClientRect(), a = el.table.getBoundingClientRect(); return { x0: r.left - a.left, y0: r.top - a.top, x1: r.right - a.left, y1: r.bottom - a.top, r: Math.min(parseFloat(getComputedStyle(el.felt).borderTopLeftRadius) || 0, r.width / 2, r.height / 2) }; }
// 이긴 사람의 효과: 그 사람의 세트대로, 테이블 가운데(이긴 사람 쪽으로 조금)에서 크고 짧게 터진다.
// 누가 이겼든 같은 테이블의 모두에게 같은 크기로 보인다 (사용자: "게임 참여한 모든 사람에게 보이는 테이블 이펙트, 큰 짧은 효과").
// 내가 이기면 이긴 카드들이 내 카드 스킨대로 기뻐한다.
export function winFx(seat, big, cards) {
  const f = feltBox(), cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, s = fxAt(seat);
  const at = { x: cx + (s.at.x - cx) * 0.22, y: cy + (s.at.y - cy) * 0.22 };
  const M = Math.max(1.4, Math.min(2.4, Math.min(f.x1 - f.x0, f.y1 - f.y0) / (170 * T.k)));
  S.win(setOf(seat), { ...s, at, M, quick: 0.6, lag: 60, table: true, pot: { x: cx, y: cy }, area: f, mine: false, big: !!big });
  if (vi(seat) === 0 && cards && cards.length) D.cheer(T.deck, cards.map((c) => c.el), fxc({}));
}

/* ───────── 한 판의 동작들 ───────── */

async function moveBtn(seat) {
  const b = btnPos(seat);
  if (dbtn.hidden) { dbtn.hidden = false; A.set(dbtn, { x: b.x, y: b.y, o: 0 }); A.fade(dbtn, 1); return; }
  A.to(dbtn, { x: b.x, y: b.y });
  await W(260);
}

async function shuffle() {
  if (deck) await deckTo(T.button); else deckSeat = T.button; // 딜러가 섞고 나눈다
  showDeck(true);
  const d = deckPos(), w = cw();
  const half = mkCard(null, 3); half.el.classList.add('deck');
  A.set(half.el, { ...d, o: 1 });
  Snd.riffle();
  for (let i = 0; i < 2; i++) {
    A.to(deck.el, { x: d.x - w * 0.46, r: -7 }); A.to(half.el, { x: d.x + w * 0.46, r: 7 });
    await W(150);
    A.to(deck.el, { x: d.x, r: 0 }, A.BOUNCY); A.to(half.el, { x: d.x, r: 0 }, A.BOUNCY);
    await W(190);
  }
  rmCard(half);
  A.kick(deck.el, { s: 0.6 });
}

async function dealHoles(order) {
  const d = deckPos();
  let z = 10;
  for (let r = 0; r < 2; r++) {
    for (const seat of order) {
      const card = mkCard(null, z++, seat); // 그 사람의 세트로 날아간다
      (T.hole[seat] = T.hole[seat] || []).push(card);
      A.set(card.el, { x: d.x, y: d.y, s: d.s, r: 0, ry: 0 });
      D.deal(card.el.dataset.dk, card.el, holePos(seat, r, false), fxc({ dir: vi(seat) > 2 ? 1 : -1, small: vi(seat) !== 0 }));
      await W(80);
    }
  }
  await W(200);
  await deckTo(-1); // 다 돌렸으면 덱은 제자리로 (보드는 거기서 깐다)
}

async function showMine() {
  const hs = T.hole[T.me];
  if (!hs || !T.mine) return;
  hs.forEach((c, j) => { c.el.style.zIndex = 30 + j; flip(c, T.mine[j], j * 110, { dir: j ? 1 : -1 }); });
  Snd.buzz(8);
  await W(420);
  hint();
}

async function burn() {
  if (!deck) return;
  const d = deckPos(), c = mkCard(null, 4);
  A.set(c.el, { ...d });
  A.to(c.el, { x: d.x - cw() * 0.9, r: -14 });
  A.fade(c.el, 0, 240).then(() => rmCard(c));
  Snd.deal();
  await W(170);
}

async function dealBoard(cards, first) {
  const d = deckPos();
  const made = cards.map((c, i) => { const card = mkCard(null, 20 + first + i); card.c = c; T.board.push(card); A.set(card.el, { ...d, r: 0, ry: 0 }); return card; });
  if (cards.length === 3) {
    // 플랍: 세 장을 겹쳐 놓고 한꺼번에 뒤집은 다음 옆으로 펼친다
    const s0 = slotPos(0);
    made.forEach((card, i) => later(i * 70, () => D.deal(T.deck, card.el, { x: s0.x + i * 2.5 * T.k, y: s0.y, s: s0.s, r: 0 }, fxc({ dir: 0, plain: i < 2 })))); // 이펙트는 마지막 장만
    await W(470);
    made.forEach((card, i) => { paint(card, card.c); D.flip(T.deck, card.el, fxc({ dir: 0, plain: i < 2, mute: i < 2 })); });
    await W(330);
    Snd.slide(0.16);
    made.forEach((card, i) => { const s = slotPos(i); A.to(card.el, { x: s.x, y: s.y }, A.BOUNCY); });
    await W(300);
  } else {
    D.deal(T.deck, made[0].el, slotPos(first), fxc({ dir: 0 }));
    await W(T.runout || first === 4 ? 620 : 340);
    await flip(made[0], made[0].c);
  }
}

export function foldCards(seat) {
  const hs = T.hole[seat];
  if (!hs) return;
  if (vi(seat) === 0) return muckMine(); // 내 패: 가운데로 날아가 엎어진다 (카드를 던졌을 때와 같은 모습)
  const live = hs.filter((c) => !c.gone);
  live.forEach((c) => { c.gone = true; });
  const ms = S.fold(setOf(seat), fxAt(seat), live.map((c) => c.el), { ...deckPos(), w: cw() });
  live.forEach((c) => later(ms + 40, () => rmCard(c)));
}

export function knock(seat) {
  Snd.knock();
  const hs = T.hole[seat] || [];
  for (const d of [0, 120]) later(d, () => hs.forEach((c) => { if (!c.gone) A.kick(c.el, { y: 120, s: -0.5 }); }));
}

export { reveal as revealSeat }; // 화면 배치 시험(test/layout.py)이 모든 패를 펼쳐 볼 때 쓴다
function reveal(seat, cards) {
  if (T.shown.has(seat)) return;
  T.shown.add(seat);
  const hs = T.hole[seat];
  if (!hs) return;
  if (vi(seat) === 0) { hs.forEach((c) => A.fade(c.el, 1)); return; }
  hs.forEach((c, j) => { if (c.gone) return; const t = holePos(seat, j, true); c.el.style.zIndex = 40 + j; A.to(c.el, { x: t.x, y: t.y, s: t.s, r: 0 }); flip(c, cards[j], j * 90, { small: true, dir: j ? 1 : -1 }); });
}

function equities() {
  const seats = [...T.shown].filter((s) => T.seats[s] && !T.seats[s].folded && T.hole[s]);
  if (seats.length < 2) return;
  const holes = seats.map((s) => (s === T.me && T.mine ? T.mine : T.hole[s].map((c) => c.c)));
  if (holes.some((h) => h.some((c) => c < 0))) return;
  const eq = E.equityKnown(holes, T.board.map((c) => c.c), Math.random);
  seats.forEach((s, i) => label(s, Math.round(eq[i] * 100) + '%'));
}

function lift(cards, on) {
  const all = T.board.concat(...Object.keys(T.sd).map((s) => T.hole[s] || []));
  for (const c of all) {
    if (c.gone) continue;
    const st = A.st(c.el);
    if (c.baseY === undefined) c.baseY = st.t.y ?? st.y;
    const up = on && cards.includes(c.c);
    A.to(c.el, { y: c.baseY - (up ? 140 * st.s * 0.14 : 0) }, A.BOUNCY);
    D.faceFade(c.el, !on || up ? 1 : 0.36); // 카드(.card)를 흐리게 하면 앞면 대신 뒷면이 보인다
  }
}

async function collectCards() {
  const d = deckPos();
  const all = T.board.concat(...T.hole.filter(Boolean)).filter((c) => !c.gone);
  if (all.length) Snd.fold();
  all.forEach((c, i) => {
    c.gone = true;
    later(i * 14, () => { A.to(c.el, { x: d.x, y: d.y, s: d.s, r: 0, ry: 0 }); D.faceFade(c.el, 0, 300).then(() => rmCard(c)); });
  });
  T.board = []; T.hole = [];
  await W(360);
  if (deck) A.kick(deck.el, { s: 0.5 });
}

const seatName = (seat) => (T.seats[seat] ? T.seats[seat].name : tr('tbl.opponent'));

// 연결이 끊긴 동안 테이블 위에 한 줄을 띄워 둔다. 돌아오면 지우고, 판은 놓친 데부터 이어서 읽는다.
export function net(up) { const n = $('#netNote'); if (!n) return; n.hidden = !!up; if (!up) n.textContent = tr('tbl.net_down'); }

// 판을 시작할 사람이 모자라 기다리는 중인지: 판이 없고, 칩이 있는 사람이 둘이 안 된다 (혼자 만든 방에서 사람을 기다릴 때)
export function waiting() {
  if (T.live || !T.seats.length || !T.seats[T.me] || !(T.seats[T.me].stack > 0)) return false;
  return T.seats.filter((s) => s && s.stack > 0).length < 2;
}
// 기다리는 동안 위 문장: 비공개 방은 친구에게 알려 줄 방 코드를, 공개 방은 사람이 오길 기다린다고
export function waitLine() {
  if (T.kind === 'private' && T.code) return [tr('tbl.wait_friend', { code: T.code }), tr('room.code_is', { code: T.code })];
  return T.kind === 'open' ? [tr('tbl.wait_open'), tr('tbl.wait_open_s')] : tr('tbl.wait_other');
}

// 지금까지 낸 금액으로 본 팟들 (사이드 팟이 있을 때만). 판을 처음부터 보지 못했으면 알 수 없으니 null.
// 서버가 판 끝에 나누는 규칙(engine.js buildPots)과 같다: 나간 자리는 접은 것으로 본다.
function livePots(pot) {
  if (!T.paidOk) return null;
  const ps = splitPots(T.paid.map((total, seat) => ({ seat, total, folded: !T.seats[seat] || !!T.seats[seat].folded })), pot);
  return ps.length > 1 ? ps : null;
}
// 사이드 팟이 처음 생기면 위 문장으로 한 번 알려 준다: 칩이 모자라 올인한 사람은 메인 팟까지만 가져갈 수 있다. 하나 더 생기면 그것도.
async function sideNote() {
  const ps = T.pots;
  if (!ps || ps.length <= T.potsSaid) return;
  const first = T.potsSaid < 2;
  T.potsSaid = ps.length;
  if (!first) { say(tr('tbl.side_more')); await W(1100); return; }
  // 한 줄에 다 안 들어가니 두 번에 나눠 말한다: 생겼다 → 누가 메인 팟까지만 가져갈 수 있는지
  say(tr('tbl.side_new'));
  await W(900);
  const s0 = ps[0].eligible.find((s) => !ps[1].eligible.includes(s));
  if (s0 == null) return;
  say(tr('tbl.side_cap', { me: s0 === T.me, name: seatName(s0) }));
  await W(1300);
}
// 팟을 나눠 줄 때의 위 문장 (긴 것부터, 폭이 모자라면 짧은 것으로. 금액은 이긴 자리 위의 +숫자로도 보인다)
function awardLine(pot, i, n, names, showdown, seats, mine, tie) {
  const a0 = pot.winners[0].amount;
  return tr('tbl.award', { pot: n > 1 ? names[i] : '', hand: handT(pot.name), handKey: handKey(pot.name), amt: fmt(a0), even: pot.winners.every((w) => w.amount === a0), k: seats.length, mine, tie, showdown, name: mine ? '' : seatName(seats[0]) });
}

/* ───────── 이벤트 재생 ───────── */

const H = {
  async hand(e) {
    T.handNo = e.handNo; T.button = e.button; T.street = 0; T.live = true; T.runout = false; T.sd = {}; T.mine = null;
    T.shown.clear(); T.hole = []; T.board = []; T.potAmt = 0;
    T.paid = new Array(T.n).fill(0); T.paidOk = true; T.pots = null; T.potShow = null; T.potsSaid = 1;
    for (let s = 0; s < T.n; s++) { label(s, ''); if (T.seats[s]) { Object.assign(T.seats[s], { bet: 0, folded: false, allIn: false, inHand: false }); dim(s, false); seatEl[vi(s)].root.classList.remove('win', 'tie'); } }
    meta(); el.hint.classList.remove('show'); potText();
    say(tr('tbl.shuffle'));
    await moveBtn(e.button);
  },
  // 앤티 (높은 리그): 모두가 가장 작은 칩 하나를 내고, 그 칩이 바로 팟으로 모인다
  async ante(e) {
    paidAdd(T.paid, e);
    for (const f of e.from) {
      const s = T.seats[f.seat];
      if (s) { s.stack = f.stack; s.allIn = f.allIn; }
      chipsToBet(f.seat, f.amount);
      stackText(f.seat, 200);
    }
    say(tr('tbl.antes'));
    await W(420);
    e.from.forEach((f, i) => C.moveAll(betOf(f.seat), P.pot, { delay: i * 35, stagger: 14, vel: 0.5, lift: 0.12 }));
    Snd.slide();
    T.potAmt = e.pot; potText(300);
    await W(440);
  },
  async blind(e) {
    const s = T.seats[e.seat];
    if (s) { s.stack = e.stack; s.bet = e.bet; s.allIn = e.allIn; }
    label(e.seat, (e.kind === 'sb' ? 'SB ' : 'BB ') + fmt(e.bet));
    chipsToBet(e.seat, e.bet); potText(200);
    stackText(e.seat, 200);
    await W(190);
  },
  async deal(e) {
    T.mine = e.mine || null;
    for (const seat of e.order) if (T.seats[seat]) T.seats[seat].inHand = true;
    await shuffle();
    say(tr('tbl.deal'));
    await dealHoles(e.order);
    if (T.mine) await showMine();
    say(T.mine ? tr('tbl.wait_turn') : tr('tbl.sit_out'));
  },
  async turn(e) {
    active(e.seat, T.timed ? e.ms : 0);
    if (e.seat !== T.me && T.seats[e.seat]) say([tr('tbl.turn_of', { name: T.seats[e.seat].name }), tr('tbl.wait_turn')]); // 누구 차례인지 (이름이 길면 짧은 말로)
    if (e.seat !== T.me || !T.ask) return;
    Snd.turn(); Snd.buzz(10);
    const g = gen;
    const a = await T.ask(e.legal, T.timed ? e.ms : 0);
    if (g !== gen) throw new Cancel();
    active(-1);
    if (a) T.send(a);
  },
  async act(e) {
    const seat = e.seat, s = T.seats[seat], echo = seat === T.me && T.echo;
    T.echo = false;
    if (e.think && !echo) await W(e.think);
    active(-1);
    if (!s) return;
    if (e.kind === 'fold') {
      s.folded = true;
      if (!echo) foldCards(seat);
      label(seat, tr('act.fold')); dim(seat, true);
      if (seat === T.me) { say(tr('tbl.folded')); el.hint.classList.remove('show'); }
    } else if (e.kind === 'check') {
      if (!echo) { knock(seat); actFx(seat, 'check'); }
      label(seat, tr('act.check'));
      // 던졌는데 접기가 아니라 체크로 처리됐으면 (옛 서버 등) 내 카드를 다시 손에 쥐여 준다
      if (seat === T.me && G.hand === T.handNo && T.mine) {
        G.hand = -1;
        T.hole[T.me] = [0, 1].map((j) => { const c = mkCard(T.mine[j], 30 + j); A.set(c.el, { ...holePos(T.me, j), ry: 180 }); D.faceFade(c.el, 0, 0); D.faceFade(c.el, 1, 180); return c; });
      }
    } else {
      s.stack = e.stack; s.bet = e.bet; s.allIn = e.allIn;
      label(seat, tr(e.allIn ? 'lbl.allin_n' : e.kind === 'call' ? 'lbl.call_n' : e.kind === 'bet' ? 'lbl.bet_n' : 'lbl.raise_n', { n: fmt(e.bet) }), e.allIn);
      chipsToBet(seat, e.bet, e.allIn && !echo); potText(200); // 팟 숫자에는 앞에 낸 칩도 들어간다: 콜·레이즈 때마다 고친다 (2026-12-17 검토: 앞에 260이 나와 있는데 「팟 30」)
      stackText(seat, 220);
      if (!echo) actFx(seat, e.kind, e.allIn);
    }
    if (seat === T.me && e.kind !== 'fold') say(tr('tbl.wait_turn'));
    await W(echo ? 120 : e.kind === 'fold' ? 260 : e.kind === 'check' ? 320 : e.allIn ? 900 : 420);
  },
  async refund(e) {
    const s = T.seats[e.seat];
    if (s) { s.stack = e.stack; s.bet = e.bet; }
    chipsToBet(e.seat, e.bet); potText(200);
    stackText(e.seat, 200);
    await W(320);
  },
  async collect(e) {
    active(-1);
    e.from.forEach((f, i) => { C.moveAll(betOf(f.seat), P.pot, { delay: i * 45, stagger: 14, vel: 0.5, lift: 0.12 }); if (T.seats[f.seat]) T.seats[f.seat].bet = 0; });
    for (let s = 0; s < T.n; s++) { const m = T.seats[s]; if (m && !m.folded && !m.allIn) label(s, ''); else if (m && m.allIn) label(s, tr('act.allin'), true); }
    Snd.slide();
    paidAdd(T.paid, e);
    T.pots = livePots(e.pot); // 올인으로 사이드 팟이 생겼으면 팟 글자가 메인·사이드 두 줄이 된다
    T.potAmt = e.pot; potText(380);
    await W(520);
    C.tidy(P.pot); // 잔칩이 많으면 큰 칩으로 바꿔 팟을 작게 유지한다
    await sideNote();
  },
  async street(e) {
    T.street = e.street; active(-1);
    await burn();
    await dealBoard(e.cards, e.board.length - e.cards.length);
    hint();
    if (T.runout) { equities(); await W(900); } else await W(200);
  },
  async reveal(e) {
    T.runout = true; active(-1);
    say(tr('tbl.runout'));
    e.hands.forEach((h, i) => later(i * 150, () => reveal(h.seat, h.cards)));
    await W(500 + e.hands.length * 150);
    equities();
    await W(800);
  },
  async showdown(e) {
    active(-1);
    say(tr('tbl.showdown'));
    let i = 0;
    for (const h of e.hands) { T.sd[h.seat] = h; if (!T.shown.has(h.seat)) later(i++ * 160, () => reveal(h.seat, h.cards)); }
    await W(420 + i * 160);
    for (const h of e.hands) label(h.seat, handT(h.name));
    await W(650);
  },
  // 팟을 하나씩 나눠 준다. 팟이 여럿(사이드 팟)이면 가운데 팟 글자 · 위 문장 · 이긴 사람 위 숫자에 어느 팟인지 붙이고,
  // 비긴 팟은 「무승부」로 보인다(테두리만 있는 숫자와 자리 표시, 큰 효과 없음). 큰 승리 효과는 한 판에 한 사람만 받는다.
  async award(e) {
    active(-1);
    const n = e.pots.length, names = e.pots.map((_, i) => potName(i, n)), tags = e.pots.map((_, i) => potTag(i, n)), bb = T.rules.bb;
    // 테이블 가운데의 큰 승리 효과는 큰 판에서만: 올인으로 끝까지 간 판, 쇼다운까지 간 꽤 큰 팟, 아주 큰 팟.
    // 블라인드 몇 개를 가져가는 작은 판은 칩이 날아가고 +숫자가 뜨는 것으로 끝낸다 (매 판 터지면 금방 질린다).
    // 받는 사람은 팟을 혼자 가져간 사람 가운데 그 판에서 칩을 가장 많이 번 한 사람 (2026-12-16 사용자: 둘 다 터지면 둘 다 이긴 것 같다)
    const top = topWinner(e.pots, T.paidOk ? T.paid : null);
    const fxBig = (amount) => T.runout || amount >= bb * (e.showdown ? 12 : 30);
    T.pots = null;
    for (let i = 0; i < n; i++) {
      const pot = e.pots[i], seats = pot.winners.map((w) => w.seat), mine = seats.includes(T.me), tie = seats.length > 1;
      if (e.showdown) { lift(seats.flatMap((s) => (T.sd[s] ? T.sd[s].best : [])), true); for (const s of Object.keys(T.sd)) label(+s, handT(T.sd[s].name), seats.includes(+s)); }
      // 가운데 팟 글자: 지금 나눠 주는 팟 (팟이 하나뿐이고 혼자 가져가면 원래대로 「팟 N」이 줄어든다)
      T.potShow = tie ? [[tr('tbl.split_tag', { tag: n > 1 ? tags[i] : '', k: seats.length }), null]]
        : n > 1 ? [[tags[i], pot.amount]] : null;
      if (T.potShow) potText();
      say(awardLine(pot, i, n, names, e.showdown, seats, mine, tie));
      // 내가 혼자 이겼으면 이긴 카드: 쇼다운이면 내 족보의 다섯 장 (왼쪽부터), 아니면 내 패 두 장
      const best = e.showdown && T.sd[T.me] ? T.sd[T.me].best : null;
      const won = !mine || tie ? [] : (best ? T.board.concat(T.hole[T.me] || []).filter((c) => best.includes(c.c)) : T.hole[T.me] || []).filter((c) => !c.gone).sort((a, b) => A.st(a.el).x - A.st(b.el).x);
      const star = top && top.pot === i && fxBig(top.won) ? top.seat : -1;
      if (mine && T.gemShown !== T.handNo) { // 이 판에서 받은 자수정은 내 팟과 함께 (아직 안 왔으면 오는 대로 바로 띄운다)
        T.gemShown = T.handNo;
        if (T.gemDue > 0) { const g = T.gemDue; T.gemDue = 0; later(420, () => gemFloat(g)); }
      }
      pot.winners.forEach((w, j) => {
        pay(w.seat, w.amount, j * 120);
        if (w.seat === star) later(j * 120, () => winFx(w.seat, top.won >= bb * 40, w.seat === T.me ? won : null));
        else if (w.seat === T.me && won.length && fxBig(pot.amount)) later(j * 120, () => D.cheer(T.deck, won.map((c) => c.el), fxc({}))); // 큰 효과는 없어도 내 이긴 카드는 기뻐한다
        const s = T.seats[w.seat];
        if (s) { s.stack += w.amount; stackText(w.seat, 500); }
        seatEl[vi(w.seat)].root.classList.add(tie ? 'tie' : 'win');
        floater(w.seat, w.amount, tie ? tr('tbl.split') : tags[i], tie);
      });
      T.potAmt = Math.max(0, T.potAmt - pot.amount);
      if (!T.potShow) potText(300);
      if (mine && tie) { Snd.tie(); Snd.buzz([15, 40, 15]); } else if (mine) { Snd.win(pot.amount >= bb * 40); Snd.buzz([15, 30, 15, 30, 40]); }
      await W(1350);
      if (i < n - 1) { lift([], false); for (const s of seats) seatEl[vi(s)].root.classList.remove('win', 'tie'); }
    }
    if (T.potShow) { T.potShow = null; potText(); }
  },
  async end(e) {
    await W(700);
    await collectCards();
    T.live = false; T.runout = false; T.sd = {}; T.mine = null; T.shown.clear();
    el.hint.classList.remove('show');
    e.stacks.forEach((st, seat) => {
      const s = T.seats[seat];
      label(seat, '');
      if (!s) return;
      seatEl[vi(seat)].root.classList.remove('win', 'tie', 'out');
      if (st == null) return;
      Object.assign(s, { stack: st, bet: 0, folded: false, allIn: false, inHand: false });
      C.sync(betOf(seat), 0);
      if (seat === T.me) { C.sync(P.stack[0], st); C.tidy(P.stack[0]); }
      stackText(seat);
    });
    C.sync(P.pot, 0); T.potAmt = 0; T.pots = null; T.potShow = null; potText();
    if (T.gemDue > 0) { const g = T.gemDue; T.gemDue = 0; gemFloat(g); }
    bonusNow();
    if (T.onEnd) await T.onEnd(e);
    await W(260);
  },
  async bonus(e) { T.bonus += Number(e.gems) || 0; if (!T.live) bonusNow(); },
  // 판에서 칩을 따 받은 자수정 (나에게만 온다). 서버는 판이 끝날 때 보내서 화면이 그 판의 팟을 나눠 주기 전에 오기도 한다:
  // 그 판을 보여 주는 중이면 모아 두었다가 내 팟을 받을 때 띄우고, 이미 보여 줬거나 다른 판이면 바로 띄운다
  async gem(e) {
    const n = Number(e.n) || 0;
    if (n <= 0) return;
    if (T.onGem) T.onGem(n);
    if (T.live && e.hand === T.handNo && T.gemShown !== e.hand) T.gemDue += n;
    else gemFloat(n);
  },
  // 누가 앉고 일어나는 게 보이게 (2026-12-16 사용자: "AI 들도 도중에 사람처럼 나가기도 하고"): 앉으면 「들어왔어요」와 함께 나타나고,
  // 일어나면 「나갔어요」를 잠깐 보인 뒤 사라진다. 사람과 AI 를 똑같이 보여 준다.
  async join(e) {
    T.seats[e.seat] = { name: e.name, skin: e.skin, gear: e.gear || null, set: e.set || 'classic', stack: e.stack, bet: 0, folded: false, allIn: false, inHand: false };
    plate(e.seat);
    if (e.seat === T.me) C.sync(P.stack[0], e.stack);
    else {
      const r = seatEl[vi(e.seat)].root;
      if (r.animate && !A.reduced) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      label(e.seat, tr('tbl.joined')); // 다음 판이 시작되면 지워진다
    }
    stackText(e.seat);
    await W(e.seat === T.me ? 140 : 800); // 바로 새 판이 시작돼도 누가 들어왔는지 보이게 잠깐 둔다
  },
  async leave(e) {
    if (e.seat === T.me) return;
    const r = seatEl[vi(e.seat)].root;
    if (T.seats[e.seat]) {
      label(e.seat, tr('tbl.left'));
      if (r.animate && !A.reduced) { const an = r.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, delay: 520, easing: 'ease-out', fill: 'forwards' }); try { await W(900); } finally { an.cancel(); } } else await W(600);
    }
    T.seats[e.seat] = null;
    C.clear(betOf(e.seat));
    plate(e.seat); label(e.seat, '');
    await W(80);
  },
  // 왕관(랭킹 1등 전용 세트)이 판 사이에 옮겨 갔다: 그 자리의 칩·패·효과가 바뀐 세트로 (내 자리면 내 세트도)
  async set(e) {
    const s = T.seats[e.seat];
    if (!s) return;
    s.set = e.set || 'classic';
    frame(vi(e.seat), s.set, true);
    if (e.seat === T.me) { if (T.onDeck) T.onDeck(s.set); else setDeck(s.set); } else plate(e.seat);
  },
  async rebuy(e) {
    const s = T.seats[e.seat];
    if (!s) return;
    s.stack = e.stack;
    if (e.seat === T.me) C.sync(P.stack[0], e.stack); else Snd.chip(0.4);
    stackText(e.seat, 300);
    await W(120);
  },
  async you(e) { if (e.view) applyView(e.view); },
  async sync(e) { applyView(e.view); if (T.onSync) T.onSync(e.view); }, // 줄을 섰다가 자리에 앉으면 app.js 가 매칭 화면을 걷는다
  async kick(e) { if (T.onKick) T.onKick(e); },
  async gold(e) { if (T.onGold) T.onGold(e); },
};

const queue = [];
let running = false, idleRes = [];
export function push(events) { for (const e of events) queue.push(e); run(); }
export const backlog = () => queue.length;
export const idle = () => (running || queue.length ? new Promise((r) => idleRes.push(r)) : Promise.resolve());
async function run() {
  if (running) return;
  running = true;
  const g = gen;
  try {
    while (queue.length && g === gen) { const e = queue.shift(); if (H[e.t]) await H[e.t](e); }
  } catch (err) { if (!(err instanceof Cancel)) console.error(err); }
  running = false;
  if (g !== gen) { if (queue.length) run(); return; }
  for (const r of idleRes.splice(0)) r();
}

// 지금까지의 재생을 버린다 (자리에서 일어나거나 다시 맞출 때)
export function cancel() {
  gen++; queue.length = 0;
  for (const r of idleRes.splice(0)) r();
}

function wipe() {
  deckSeat = -1;
  scene++;
  for (const p of piles()) C.clear(p);
  for (const c of [...el.Lstage.querySelectorAll('.chip')]) { A.drop(c); c.remove(); } // 날아가던 칩
  for (const c of [...el.Lcards.children, ...el.Lfx.children, ...el.Lrail.querySelectorAll('.lifted')]) { A.drop(c); c.remove(); } // 끌던 내 카드도
  deck = null;
  for (const f of el.Lrail.querySelectorAll('.floater')) { A.drop(f); f.remove(); }
  T.hole = []; T.board = []; T.sd = {}; T.shown.clear(); T.seats = []; T.live = false; T.runout = false; T.mine = null; T.potAmt = 0; T.handNo = 0; T.button = -1; T.echo = false; T.code = ''; T.kind = 'auto'; T.bonus = 0; T.gemDue = 0; T.gemShown = -1;
  T.paidOk = false; T.pots = null; T.potShow = null; // 판 도중에 들어오면 누가 얼마 냈는지 모르니 그 판은 「팟 N」 하나로만 보인다
  dbtn.hidden = true; el.potL.hidden = true; el.hint.classList.remove('show');
  if (el.toast) { el.toast.hidden = true; toastN++; }
  for (let v = 0; v < T.n; v++) { seatEl[v].root.className = v ? 'seat empty ' + L().cls[v] : 'seat me'; seatEl[v].lbl.classList.remove('show'); }
  face(0, T.skin || 'potato', T.gear);
  frame(0, T.deck);
  active(-1);
  meta();
}

// 테이블을 비운다 (자리에서 일어날 때)
export function reset() { cancel(); wipe(); }

// 서버가 준 현재 상태를 그대로 그린다 (입장·재접속·어긋남 복구). 내 스택 더미는 금액이 같으면 건드리지 않는다.
export function applyView(view) {
  if ((view.league || 0) !== T.league || view.unit !== C.UNIT) C.clear(P.stack[0]); // 다른 리그의 테이블: 칩 값이 달라 새로 쌓는다
  const keep = P.stack[0].chips;
  P.stack[0].chips = [];
  const say0 = (el.say.dataset.k || el.say.textContent).split('\n');
  wipe();
  P.stack[0].chips = keep;
  if ((view.league || 0) !== T.league || view.unit !== C.UNIT) setLeague(view.league || 0);
  T.me = Math.max(0, view.you); T.n = view.size; T.rules = { sb: view.sb, bb: view.bb, unit: view.unit, ante: view.ante || 0, minBuy: view.minBuy, maxBuy: view.maxBuy };
  T.handNo = view.handNo; T.button = view.button; T.code = view.code || ''; T.kind = view.kind || (T.code ? 'private' : 'auto');
  T.seats = view.seats.map((s) => (s ? { name: s.name, skin: s.skin, gear: s.gear || null, set: s.set || 'classic', stack: s.stack, bet: s.bet, folded: s.folded, allIn: s.allIn, inHand: s.inHand } : null));
  epoch++;
  meta();
  T.seats.forEach((s, seat) => {
    plate(seat);
    if (!s) return;
    if (seat === T.me) { C.sync(P.stack[0], s.stack); C.place(P.stack[0]); }
    C.fill(betOf(seat), s.bet);
    stackText(seat);
    if (s.bet) label(seat, fmt(s.bet));
    if (s.folded) { label(seat, tr('act.fold')); seatEl[vi(seat)].root.classList.add('out'); }
  });
  const h = view.hand;
  if (h) {
    T.live = true; T.street = h.street; T.potAmt = h.pot; T.mine = h.mine;
    C.fill(P.pot, h.pot); potText();
    showDeck(true);
    h.board.forEach((c, i) => { const card = mkCard(c, 20 + i); T.board.push(card); A.set(card.el, { ...slotPos(i), ry: 180 }); });
    view.seats.forEach((s, seat) => {
      if (!s || !s.inHand || s.folded) return; // 접은 패는 그리지 않는다 (나도 마찬가지: 가운데로 버렸다)
      const shown = h.shown && h.shown.find((x) => x.seat === seat);
      const mine = seat === T.me && h.mine;
      if (shown) T.shown.add(seat);
      T.hole[seat] = [0, 1].map((j) => {
        const fc = mine ? h.mine[j] : shown ? shown.cards[j] : null;
        const card = mkCard(fc, (seat === T.me ? 30 : 10) + j, seat); // 내 패는 처음 나눠 줄 때처럼 바닥 카드(20~)보다 위
        A.set(card.el, { ...holePos(seat, j, !!shown && seat !== T.me), ry: fc != null ? 180 : 0, o: 1 });
        return card;
      });
    });
    T.runout = !!h.shown;
    hint();
    say(say0[0] ? say0 : tr('tbl.wait_turn'));
  }
  if (T.button >= 0 && T.seats[T.button]) { const b = btnPos(T.button); dbtn.hidden = false; A.set(dbtn, { x: b.x, y: b.y, o: 1 }); }
  if (h && h.toAct >= 0) push([{ t: 'turn', seat: h.toAct, legal: h.legal, ms: view.turnMs || 0 }]);
}
