// 세트(카드 + 칩 + 효과)의 효과: 체크 · 콜/베팅/레이즈 · 올인 · 폴드 · 이겼을 때(팟을 가져갈 때와 칩이 날아가는 모습).
// 칩과 이 효과들은 테이블의 모든 사람에게 보이고, 그 사람의 자리에서만 난다. 카드 그림은 decks.js (내 화면에서만).
// c = { layer: 효과를 올릴 곳, at: 캐릭터 자리 {x,y}, bet: 칩을 내는 자리 {x,y}, k: 화면 배율, hi: 리그 강조색, small: 작은 화면(미리보기) }
//     이겼을 때는 더해서 { pot: 팟 자리, area: 펠트 {x0,y0,x1,y1}, mine: 나, big: 큰 팟, M: 크기 배율, lag: 칩이 도착할 때까지(ms) }
import * as A from './anim.js';
import { Snd } from './sound.js';
import { part, ring, burst, ghost, gearSvg, PEARL, faceFade, flash, sheen, wind, again, CROWN_G, FXT, later } from './decks.js';
import { LG, raysOf } from './league-look.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const P2 = Math.PI * 2, UP = -Math.PI / 2;
const sz = (c, w) => ({ layer: c.layer, w: w * c.k });
// 종이학 한 마리 (카드 뒷면의 종이학과 같은 그림)
const CRANE = (a, b, c) => '<svg viewBox="-36 -36 72 62"><path d="M0-6L-34-20-9 7z" fill="' + a + '"/><path d="M0-6L34-20 9 7z" fill="' + b + '"/><path d="M-9 7L0-6 9 7 0 24z" fill="' + a + '"/><path d="M0-6L9 7 0 24z" fill="' + c + '"/><path d="M-3.5-5L0-34 3.5-5z" fill="' + a + '"/><path d="M0-34l9 4-8 3z" fill="' + b + '"/></svg>';
const CRANES = [CRANE('#FFFFFF', '#F1DFD0', '#E7D2C0'), CRANE('#E0483B', '#B02A20', '#8E2219'), CRANE('#FBF3EA', '#EAD9C6', '#D9C2A8')];
// 종이학 한 마리가 날갯짓하며 a 방향으로 날아간다
function crane1(c, x, y, a, d, sc, i, hold) {
  const el = part(sz(c, 40), 'crane', null, { x, y, s: sc * 0.45, r: (a - UP) * 40, o: 0 }, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: sc, r: (a - UP) * 25 }, { html: CRANES[i % 3], cfg: { k: 24, c: 7.2 }, ms: 420, hold });
  if (el) { A.fade(el, 1, 110); for (let f = 1; f <= 4; f++) later(f * 130 + (i % 4) * 18, () => { if (el.isConnected) A.kick(el, { s: -1.25 * sc }); }); } // 날갯짓
}
// 종이학 떼가 부채꼴로 날아오른다 (size: 종이학 크기 배율)
function flock(c, x, y, n, w, size) {
  const cw = w * c.k;
  for (let i = 0; i < n; i++) {
    const a = UP + (i - (n - 1) / 2) * (2.3 / n) + rnd(-0.12, 0.12);
    crane1(c, x, y, a, cw * rnd(1, 1.9), c.k * (size || 1) * rnd(0.75, 1.05), i, 420 + i * 25);
  }
}

// 위로 날아오르는 조각들 (부채꼴)
const rise = (c, w, x, y, n, kind, colors, o) => burst(sz(c, w), x, y, n, kind, colors, { from: UP - (o.arc || 1.2) / 2, arc: o.arc || 1.2, d0: o.d0 ?? 0.6, d1: o.d1 ?? 1.2, ms: o.ms || 560, hold: o.hold ?? 90, cfg: o.cfg || { k: 30, c: 8 }, size: o.size, rot: o.rot, fall: o.fall, delay: o.delay });
// 톱니바퀴 하나가 똑딱이며 돈다 (px: 지름)
function gearPx(c, x, y, px, teeth, steps, dir, o) {
  const n = part({ layer: c.layer, w: px }, 'gear', null, { x, y, s: px / 40, r: 0, o: 0 }, null, { html: gearSvg('', teeth), hold: (steps + 1) * 80 + (o?.hold || 0), ms: 220 });
  if (!n) return;
  A.fade(n, 1, 120);
  for (let i = 1; i <= steps; i++) later(i * 80, () => { if (n.isConnected) A.to(n, { r: dir * (360 / teeth) * i * 2 }, { k: 900, c: 42 }); });
}
const gear = (c, x, y, w, teeth, steps, dir, o) => gearPx(c, x, y, w * c.k, teeth, steps, dir, o);
// 꽃잎이 돌며 피어난다
function bloom(c, x, y, w, n, colors, o) {
  const base = rnd(0, P2), cw = w * c.k;
  for (let i = 0; i < n; i++) {
    const a = base + (P2 * i) / n, d = cw * (o.d || 0.9);
    part(sz(c, w), 'petal', colors[i % colors.length], { x, y, s: 0.4 * c.k, r: (a * 180) / Math.PI + 90, o: 0.95 },
      { x: x + Math.cos(a + 0.5) * d, y: y + Math.sin(a + 0.5) * d, s: (o.s || 1.1) * c.k, r: (a * 180) / Math.PI + 160 }, { cfg: { k: 48, c: 10 }, ms: o.ms || 520, hold: o.hold ?? 220 });
  }
}
// 바깥에서 가운데로 빨려 드는 조각들
function suck(c, x, y, w, n, colors) {
  const cw = w * c.k;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, P2), d = cw * rnd(1, 1.6);
    const n = part(sz(c, w), 'dot', colors[i % colors.length], { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: rnd(0.8, 1.3) * c.k, o: 0 }, { x, y, s: 0.2 * c.k }, { cfg: { k: 70, c: 14 }, ms: 200, hold: 380 });
    if (n) A.fade(n, 1, 160);
  }
}
// 펠트 위쪽 여기저기에서 생겨 천천히 내려온다 (눈송이, 별)
function rain(c, n, kind, colors, o) {
  const R = c.area;
  if (!R) return;
  const W = R.x1 - R.x0, H = R.y1 - R.y0;
  for (let i = 0; i < n; i++) later(i * (o.gap ?? 42), () => {
    const x = R.x0 + W * rnd(0.06, 0.94), y = R.y0 + H * rnd(0.02, 0.5), sc = c.k * (o.size || 1) * rnd(0.6, 1.1);
    const p = part(sz(c, 40), kind, colors[i % colors.length], { x, y, s: sc, r: rnd(0, 360), o: 0 }, { x: x + rnd(-24, 24) * c.k, y: y + H * rnd(0.2, 0.42), r: rnd(-220, 220) }, { cfg: { k: 6, c: 4 }, ms: o.ms || 700, hold: o.hold ?? 520 });
    if (p) A.fade(p, 1, 200);
  });
}
// 불사조 한 마리: 날개를 위로 모은 채 (x,y) 에서 나타나 힘차게 펼치며 up 만큼 떠오르고, 한 번 더 날갯짓한 뒤 사라진다.
// 날개 둘과 몸이 모두 어깨를 기준점으로 같은 크기(S)로 커진다 (shop-look.js 의 .fx-phxL·R·B)
function phoenixUp(c, x, y, S, up, hold) {
  const w = { layer: c.layer, w: 100 }, from = { x, y, s: S * 0.55, o: 0 }, to = { y: y - up, s: S };
  const L = part(w, 'phxL', null, { ...from, r: 62 }, { ...to, r: -4 }, { cfg: { k: 95, c: 10 }, ms: 360, hold });
  const R = part(w, 'phxR', null, { ...from, r: -62 }, { ...to, r: 4 }, { cfg: { k: 95, c: 10 }, ms: 360, hold });
  const B = part(w, 'phxB', null, from, to, { cfg: { k: 95, c: 14 }, ms: 360, hold });
  for (const n of [L, R, B]) if (n) A.fade(n, 1, 120);
  const flap = (a, cfg) => { if (L && L.isConnected) A.to(L, { r: a }, cfg); if (R && R.isConnected) A.to(R, { r: -a }, cfg); };
  later(hold * 0.42, () => flap(30, { k: 170, c: 15 }));
  later(hold * 0.42 + 150, () => flap(-6, { k: 120, c: 11 }));
}
// 리볼버: 총알이 박힌 자리 (구멍 · 총구 불꽃 · 불똥 · 연기). m: 크기, hold: 구멍이 남는 시간
function impact(c, to, m, hold) {
  const k = c.k;
  part(sz(c, 40), 'hole', null, { x: to.x, y: to.y, s: 1.5 * k * m, r: rnd(0, 360), o: 1 }, { s: k * m }, { cfg: { k: 420, c: 30 }, ms: 260, hold: hold ?? 520 });
  part(sz(c, 50 * m), 'boom', null, { x: to.x, y: to.y, s: 0.4 * k * m, r: rnd(0, 36), o: 1 }, { s: 1.5 * k * m }, { cfg: { k: 320, c: 26 }, ms: 140, hold: 20 });
  burst(sz(c, 50 * m), to.x, to.y, 9, 'spark', GUNSP, { d0: 0.5, d1: 1.3, ms: 200, hold: 40, cfg: { k: 300, c: 26 } });
  burst(sz(c, 40 * m), to.x, to.y, 2, 'smoke', SMOKE, { from: UP - 0.5, arc: 1, d0: 0.3, d1: 0.6, ms: 520, hold: 120, cfg: { k: 14, c: 6 }, size: 1.2 });
}
// 총알 한 발: from 에서 to 로 빛줄기가 날아가 박힌다
function gunshot(c, from, to, m, hold) {
  part(sz(c, 40), 'tracer', null, { x: from.x, y: from.y, s: c.k * m, r: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI, o: 1 }, { x: to.x, y: to.y }, { cfg: { k: 900, c: 60 }, ms: 90, hold: 40 });
  later(70, () => impact(c, to, m, hold));
}
// 탄피 하나가 튀어 올랐다 떨어진다 (dir: 1 이면 오른쪽, -1 이면 왼쪽)
const eject = (c, x, y, dir) => burst(sz(c, 40), x, y, 1, 'casing', ['#fff'], { from: UP + dir * 0.6, arc: 0.3, d0: 0.7, d1: 1.1, rot: 1, fall: 1.3, ms: 260, hold: 360, cfg: { k: 22, c: 5 }, size: 1.1 });
// 탄창이 나타나 times(ms) 마다 한 칸(60°)씩 찰칵 돌아간다
function cylSpin(c, x, y, s, times, hold) {
  const n = part(sz(c, 60), 'cyl', null, { x, y, s: s * 0.5, r: 0, o: 0 }, { s }, { cfg: { k: 160, c: 16 }, ms: 200, hold });
  if (!n) return null;
  A.fade(n, 1, 100);
  times.forEach((ms, i) => later(ms, () => { if (n.isConnected) A.to(n, { r: 60 * (i + 1) }, { k: 900, c: 40 }); }));
  return n;
}
// 블랙홀 하나가 열렸다가 hold 뒤에 닫힌다 (px: 지름)
function orb(c, x, y, px, hold) {
  const n = part({ layer: c.layer, w: px }, 'orb', null, { x, y, s: (0.1 * px) / 60, o: 1 }, { s: px / 60 }, { cfg: { k: 140, c: 18 }, ms: 160, hold: hold + 120 });
  if (n) later(hold, () => { if (n.isConnected) A.to(n, { s: (0.04 * px) / 60 }, { k: 260, c: 24 }); });
}
// 번개가 x,y 에 내리꽂힌다
function strike(c, x, y, m) {
  part(sz(c, 80), 'zap', '#FFD83D', { x, y: y - 6 * c.k, s: 1.3 * c.k * m, o: 1 }, { s: 1.38 * c.k * m }, { cfg: { k: 300, c: 24 }, ms: 240, hold: 110 });
  part(sz(c, 80), 'flash', '#FFF6C2', { x, y, s: 0.5 * c.k * m, o: 0.95 }, { s: 2.2 * c.k * m }, { cfg: { k: 160, c: 22 }, ms: 260, hold: 40 });
  ring(sz(c, 70 * m), x, y, '#FFD83D', { s0: 0.3, s1: 2.3, w: 3, cfg: { k: 110, c: 20 } });
  burst(sz(c, 70 * m), x, y, 9, 'spark', ['#FFD83D', '#FFF3B0', '#FFFFFF'], { d0: 0.8, d1: 1.6, ms: 220, hold: 60, cfg: { k: 300, c: 26 } });
}
// 왕관 세트: 금관 그림, 색종이 색, 불꽃 하나 (x,y 에서 별이 사방으로 터지고 아래로 처진다)
const CROWN_HTML = '<svg viewBox="22 34 56 54">' + CROWN_G + '</svg>';
const CONF = ['#F7CF52', '#FFFFFF', '#E0303F', '#6B2BA8', '#3A7BFF', '#FFE9A8'];
function firework(c, x, y, m, colors) {
  part(sz(c, 60 * m), 'flash', colors[0], { x, y, s: 0.2 * c.k * m, o: 0.9 }, { s: 0.9 * c.k * m }, { cfg: { k: 160, c: 20 }, ms: 260, hold: 30 });
  burst(sz(c, 60 * m), x, y, 10, 'star', colors, { d0: 0.8, d1: 1.25, fall: 0.35, rot: 1, ms: 640, hold: 200, cfg: { k: 34, c: 7.5 }, size: 0.75 });
}
// 카드 하나의 지금 모습 (w: 너비 px)
const now = (el) => { const s = A.st(el); return { x: s.x, y: s.y, s: s.s, r: s.r, w: 100 * s.s }; };
const toward = (p, d, f) => ({ x: p.x + (d.x - p.x) * f, y: p.y + (d.y - p.y) * f });
const hide = (el) => { if (el.isConnected) A.set(el, { o: 0 }); }; // 접혀서 선이 됐거나 산산조각 난 카드는 그 자리에서 없앤다

/* 폴드: fold(c, els, d, o) — els 는 접는 카드들, d 는 덱 자리 {x,y,s,w}, o.mine 이면 내 카드(앞면, 크다)
   돌려주는 값: 카드를 지워도 되는 때(ms). 그때까지 카드가 보이지 않게 만든다.
   앞면이 보이는 카드는 .card 에 opacity 를 주지 않는다 (3D 가 평면이 되어 뒷면이 보인다): 선이 되게 접거나, 작게 줄이거나, faceFade 를 쓴다. */
/* 이겼을 때: win(c) — c.at 에 이긴 사람의 효과, 칩은 c.lag 쯤에 도착한다
   팟에서 칩이 날아가는 모습: fly = { lift, cfg, stagger, land(c, 칩 자리, i) } */

export const SETS = {
  classic: {
    tint: null,
    check() {},
    bet() {},
    // 기본: 덱 쪽으로 날아가며 엎어지고 사라진다 (상대는 테이블 옆으로 밀어 넣는다)
    fold(c, els, d, o) {
      if (o.mine) {
        els.forEach((el, j) => {
          A.fly(el, { x: d.x + (j ? 10 : -10) * c.k, y: d.y, s: d.s * 0.9, r: (j ? 1 : -1) * 24 }, { lift: 0.14, bounce: 0 });
          A.to(el, { ry: 0 }, A.FLAT); // 엎어진다 (뒷면이 위로)
          later(260, () => A.fade(el, 0, 160));
        });
        return 440;
      }
      els.forEach((el, j) => { A.to(el, { x: d.x - d.w * 0.9 + j * 6, y: d.y, r: -20 + j * 12, s: d.s }); A.fade(el, 0, 260); });
      return 520;
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      ring(w, b.x, b.y, c.hi || '#fff', { s0: 0.3, s1: 2.6, w: 3 });
      ring(w, b.x, b.y, 'rgba(255,255,255,.7)', { s0: 0.3, s1: 1.8, w: 2, delay: 110 });
    },
    // 리그 색 고리 두 겹과 작은 빛 방울
    win(c) {
      const a = c.at, M = c.M, hi = c.hi || '#FFFFFF';
      later(c.lag - 60, () => {
        if (c.table) part(sz(c, 90 * M), 'flash', hi, { x: a.x, y: a.y, s: 0.4 * c.k * M, o: 0.55 }, { s: 1.6 * c.k * M }, { cfg: { k: 80, c: 17 }, ms: 420, hold: 60 });
        ring(sz(c, 70 * M), a.x, a.y, hi, { s0: 0.5, s1: 2.4, w: 3 });
        ring(sz(c, 70 * M), a.x, a.y, '#FFFFFF', { s0: 0.5, s1: 1.8, w: 2, delay: 110, o: 0.8 });
        burst(sz(c, 60 * M), a.x, a.y, c.mine || c.table ? 14 : 8, 'dot', [hi, '#FFFFFF'], { from: UP - 1.25, arc: 2.5, d0: 0.8, d1: 1.6, fall: 0.5, ms: 560, hold: 160, cfg: { k: 34, c: 8 }, size: 0.8 });
        if (c.big) later(240, () => ring(sz(c, 70 * M), a.x, a.y, hi, { s0: 0.6, s1: 3, w: 2.5 }));
      });
    },
  },
  // 종이학: 종이 조각과 종이학이 날아오른다
  crane: {
    tint: '#C8372D',
    check(c) { flock(c, c.at.x, c.at.y - 14 * c.k, 1, 34); burst(sz(c, 40), c.at.x, c.at.y - 10 * c.k, 2, 'tri', ['#F8F1E1', '#C8372D'], { rot: 1, d0: 0.5, d1: 0.9, fall: 0.3, ms: 420 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 5 : 3, 'tri', ['#F8F1E1', '#C8372D', '#FFFFFF'], { delay: 240, d0: 0.5, d1: 1, rot: 1, fall: 0.35, ms: 460, cfg: { k: 70, c: 12 } }); },
    // 카드가 반으로 접혀(옆에서 보면 선) 종이학이 되어 날아간다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, t = big ? toward(p, d, 0.5) : { x: p.x + sg * 4 * c.k, y: p.y - 10 * c.k };
        A.to(el, { x: t.x + sg * (big ? 20 : 0) * c.k, y: t.y, r: p.r + sg * 30, s: p.s * 0.85 }, { k: big ? 150 : 130, c: 18 });
        A.to(el, { ry: 90 }, { k: big ? 120 : 170, c: big ? 17 : 20 });
        later((big ? 250 : 210) + j * 40, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          crane1(c, q.x, q.y, UP + sg * rnd(0.25, 0.5), (big ? 210 : 70) * c.k * rnd(0.9, 1.1), c.k * (big ? 1.75 : 0.8), j, big ? 560 : 360);
          burst({ layer: c.layer, w: q.w * 1.2 }, q.x, q.y, big ? 5 : 2, 'tri', ['#F8F1E1', '#C8372D', '#FFFFFF'], { d0: 0.5, d1: 1, rot: 1, fall: 0.5, ms: 460, cfg: { k: 50, c: 10 }, size: big ? 1 : 0.7 });
        });
      });
      return o.mine ? 330 : 290;
    },
    allin(c) {
      const b = c.bet;
      ring(sz(c, 80), b.x, b.y, '#C8372D', { s0: 0.3, s1: 2.2, w: 3 });
      flock(c, b.x, b.y - 6 * c.k, 7, 80);
      burst(sz(c, 70), b.x, b.y, 8, 'tri', ['#C8372D', '#F8F1E1'], { delay: 120, d0: 0.6, d1: 1.3, rot: 1, fall: 0.5, ms: 560, cfg: { k: 50, c: 10 } });
    },
    // 종이학 떼가 날아오르고 종이 조각이 팔랑이며 떨어진다
    win(c) {
      const a = c.at, M = c.M;
      later(c.lag - 80, () => {
        ring(sz(c, 70 * M), a.x, a.y, '#C8372D', { s0: 0.4, s1: 2.2, w: 3 });
        flock(c, a.x, a.y - 8 * c.k, c.mine ? 9 : 4, c.mine ? 140 : 70, c.mine ? 1.35 : 0.9);
        burst(sz(c, 70 * M), a.x, a.y - 6 * c.k, c.mine ? 18 : 8, 'tri', ['#C8372D', '#F8F1E1', '#FFFFFF', '#E0483B'], { from: UP - 1.3, arc: 2.6, d0: 0.9, d1: 1.8, rot: 1, fall: 1, ms: 760, hold: 420, cfg: { k: 22, c: 6.5 }, size: 1.05 });
        if (c.big) later(320, () => flock(c, a.x, a.y - 8 * c.k, c.mine ? 7 : 3, c.mine ? 180 : 90, c.mine ? 1.2 : 0.8));
      });
    },
    fly: { lift: 0.36, cfg: { k: 120, c: 15 }, stagger: 34, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 26), p.x, p.y, 1, 'tri', ['#F8F1E1', '#C8372D'], { d0: 0.6, d1: 1, rot: 1, fall: 0.6, ms: 380, cfg: { k: 60, c: 12 } }); } },
  },
  // 눈꽃: 서리 고리와 눈송이
  frost: {
    tint: '#A9E6FF',
    check(c) { ring(sz(c, 44), c.at.x, c.at.y, '#A9E6FF', { s0: 0.9, s1: 1.9, w: 2 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 4, 'dot', ['#FFFFFF', '#CFF1FF'], { delay: 240, d0: 0.5, d1: 1, fall: 0.4, ms: 700, cfg: { k: 26, c: 9 }, size: 0.7 }); if (big) ring(sz(c, 44), c.bet.x, c.bet.y, '#A9E6FF', { s0: 0.5, s1: 1.6, w: 2, delay: 240 }); },
    // 하얗게 얼어붙었다가 얼음 조각으로 부서진다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1;
        again(el, 'frz');
        if (big) { const t = toward(p, d, 0.55); A.fly(el, { x: t.x + sg * 18 * c.k, y: t.y, s: p.s * 0.92 }, { cfg: { k: 150, c: 19 }, lift: 0.1, bounce: 0 }); }
        A.to(el, { r: p.r + sg * 8 }, { k: 200, c: 20 });
        later((big ? 300 : 200) + j * 30, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          burst({ layer: c.layer, w: q.w * 1.1 }, q.x, q.y, big ? 9 : 5, 'tri', ['#FFFFFF', '#CFF1FF', '#A9E6FF'], { d0: 0.35, d1: 0.9, rot: 1, fall: 0.7, ms: 520, hold: 120, cfg: { k: 40, c: 9 }, size: big ? 1.1 : 0.75 });
          ring({ layer: c.layer, w: q.w }, q.x, q.y, '#DFF6FF', { s0: 0.6, s1: 1.7, w: 2 });
          if (big) burst({ layer: c.layer, w: q.w }, q.x, q.y, 5, 'dot', ['#FFFFFF', '#A9E6FF'], { d0: 0.5, d1: 1.2, fall: 0.6, ms: 700, cfg: { k: 22, c: 8 }, size: 0.6 });
        });
      });
      return o.mine ? 360 : 260;
    },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'flash', '#DFF6FF', { x: b.x, y: b.y, s: 0.4 * c.k, o: 0.8 }, { s: 1.6 * c.k }, { cfg: { k: 90, c: 18 }, ms: 360, hold: 60 });
      ring(sz(c, 80), b.x, b.y, '#FFFFFF', { s0: 0.3, s1: 2.6, w: 3 });
      ring(sz(c, 80), b.x, b.y, '#A9E6FF', { s0: 0.3, s1: 2, w: 2, delay: 120 });
      burst(sz(c, 90), b.x, b.y, 6, 'flake', ['#FFFFFF', '#CFF1FF'], { d0: 0.8, d1: 1.4, rot: 1, ms: 640, hold: 200, cfg: { k: 34, c: 9 }, size: 1.2 });
      burst(sz(c, 70), b.x, b.y, 10, 'dot', ['#FFFFFF', '#A9E6FF'], { delay: 80, d0: 0.7, d1: 1.5, fall: 0.6, ms: 760, cfg: { k: 22, c: 8 }, size: 0.7 });
    },
    // 서리가 번쩍이고 눈송이가 퍼진다. 내가 이기면 테이블에 눈이 내린다
    win(c) {
      const a = c.at, M = c.M;
      later(c.lag - 60, () => {
        part(sz(c, 90 * M), 'flash', '#DFF6FF', { x: a.x, y: a.y, s: 0.4 * c.k * M, o: 0.9 }, { s: 2 * c.k * M }, { cfg: { k: 80, c: 17 }, ms: 440, hold: 90 });
        ring(sz(c, 80 * M), a.x, a.y, '#FFFFFF', { s0: 0.3, s1: 2.5, w: 3 });
        ring(sz(c, 80 * M), a.x, a.y, '#A9E6FF', { s0: 0.3, s1: 1.9, w: 2, delay: 120 });
        burst(sz(c, 80 * M), a.x, a.y, c.mine ? 10 : 6, 'flake', ['#FFFFFF', '#CFF1FF'], { from: UP - 1.4, arc: 2.8, d0: 0.9, d1: 1.6, rot: 1, ms: 760, hold: 360, cfg: { k: 26, c: 8 }, size: 1.15 });
        burst(sz(c, 60 * M), a.x, a.y, c.mine ? 14 : 7, 'dot', ['#FFFFFF', '#A9E6FF'], { delay: 80, d0: 0.8, d1: 1.7, fall: 0.6, ms: 820, cfg: { k: 20, c: 7.5 }, size: 0.7 });
        if (c.mine) rain(c, c.big ? 22 : 14, 'flake', ['#FFFFFF', '#E3F6FF', '#CFF1FF'], { size: 0.8, ms: 900 });
      });
    },
    fly: { lift: 0.04, cfg: { k: 95, c: 15.5 }, stagger: 28, land(c, p, i) { if (i % 3 === 0) ring(sz(c, 24), p.x, p.y, '#CFF1FF', { s0: 0.6, s1: 1.7, w: 1.5 }); } },
  },
  // 반딧불: 불빛이 떠오른다
  firefly: {
    tint: '#7CFFD4',
    check(c) { rise(c, 44, c.at.x, c.at.y - 8 * c.k, 3, 'glow', ['#7CFFD4', '#C9FFF0'], { arc: 1.4, size: 0.8 }); },
    bet(c, big) { rise(c, 44, c.bet.x, c.bet.y, big ? 5 : 3, 'glow', ['#7CFFD4', '#C9FFF0'], { arc: 1.6, size: 0.8, d1: big ? 1.5 : 1.1 }); },
    // 둥실 떠오르며 반딧불로 흩어진다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, t = big ? toward(p, d, 0.5) : { x: p.x, y: p.y - 16 * c.k };
        flash(el);
        A.to(el, { x: t.x + sg * (big ? 26 : 5) * c.k, y: t.y, r: p.r + sg * 10 }, { k: big ? 46 : 60, c: big ? 11 : 12 }); // 내 카드는 테이블 위로 둥실 떠올라 흩어진다
        faceFade(el, 0, big ? 620 : 400);
        const n = big ? 9 : 4;
        for (let i = 0; i < n; i++) later(40 + i * (big ? 55 : 70), () => {
          if (!el.isConnected) return;
          const q = now(el), ox = (Math.random() - 0.5) * q.w * 0.8, oy = (Math.random() - 0.5) * q.w * 1.2;
          part({ layer: c.layer, w: q.w }, 'glow', i % 3 ? '#7CFFD4' : '#F2FFFB', { x: q.x + ox, y: q.y + oy, s: (big ? 1.1 : 0.6) * c.k, o: 0.95 },
            { x: q.x + ox * 1.6 + rnd(-12, 12) * c.k, y: q.y + oy - rnd(30, 70) * c.k * (big ? 1.4 : 0.6) }, { cfg: { k: 12, c: 5 }, ms: 520, hold: 260 });
        });
      });
      return o.mine ? 640 : 480;
    },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'flash', '#7CFFD4', { x: b.x, y: b.y, s: 0.5 * c.k, o: 0.55 }, { s: 1.8 * c.k }, { cfg: { k: 40, c: 12 }, ms: 520, hold: 120 });
      burst(sz(c, 90), b.x, b.y, 16, 'glow', ['#7CFFD4', '#C9FFF0', '#5CF0C4'], { d0: 0.7, d1: 1.9, ms: 900, hold: 260, cfg: { k: 16, c: 6.5 }, size: 0.9 });
      rise(c, 70, b.x, b.y, 6, 'glow', ['#F2FFFB', '#7CFFD4'], { arc: 1, d0: 1.4, d1: 2.4, ms: 800, hold: 300, cfg: { k: 12, c: 5.5 }, size: 1.1 });
    },
    // 팟에서 반딧불이 날아와 모이고, 이긴 사람에게서 불빛이 피어오른다
    win(c) {
      const a = c.at, p = c.pot, M = c.M, n = c.mine ? 12 : 6;
      for (let i = 0; i < n; i++) later(i * 30, () => {
        const g = part(sz(c, 40), 'glow', i % 3 ? '#7CFFD4' : '#F2FFFB', { x: p.x + rnd(-30, 30) * c.k, y: p.y + rnd(-14, 14) * c.k, s: 0.9 * c.k, o: 0 }, { x: a.x + rnd(-14, 14) * c.k, y: a.y + rnd(-14, 14) * c.k }, { cfg: { k: 28, c: 7 }, ms: 260, hold: 380 });
        if (g) A.fade(g, 1, 120);
      });
      later(c.lag + 60, () => {
        part(sz(c, 90 * M), 'flash', '#7CFFD4', { x: a.x, y: a.y, s: 0.5 * c.k * M, o: 0.6 }, { s: 2 * c.k * M }, { cfg: { k: 40, c: 12 }, ms: 560, hold: 140 });
        rise(c, 90 * M, a.x, a.y, c.mine ? 18 : 8, 'glow', ['#7CFFD4', '#C9FFF0', '#F2FFFB', '#5CF0C4'], { arc: 2, d0: 1.1, d1: 2.6, ms: 1000, hold: 460, cfg: { k: 9, c: 4.6 }, size: 1 });
        if (c.big) later(260, () => rise(c, 70 * M, a.x, a.y, c.mine ? 10 : 5, 'glow', ['#F2FFFB', '#7CFFD4'], { arc: 1.2, d0: 1.6, d1: 2.8, ms: 900, hold: 400, cfg: { k: 8, c: 4.2 }, size: 1.2 }));
      });
    },
    fly: { lift: 0.32, cfg: { k: 100, c: 14 }, stagger: 34, land(c, p, i) { if (i % 2 === 0) rise(c, 24, p.x, p.y, 1, 'glow', ['#7CFFD4', '#F2FFFB'], { arc: 1, size: 0.6, d0: 1, d1: 1.8, ms: 600, hold: 120, cfg: { k: 16, c: 6 } }); } },
  },
  // 번개: 번쩍이며 불꽃이 튄다
  bolt: {
    tint: '#FFD83D',
    check(c) { part(sz(c, 44), 'star', '#FFE98A', { x: c.at.x, y: c.at.y - 26 * c.k, s: 0.6 * c.k, r: 0 }, { s: 1.4 * c.k, r: 45 }, { cfg: { k: 400, c: 30 }, ms: 160, hold: 40 }); burst(sz(c, 44), c.at.x, c.at.y - 26 * c.k, 3, 'spark', ['#FFD83D'], { d0: 0.4, d1: 0.7, ms: 160, hold: 20, cfg: { k: 320, c: 26 } }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 3, 'spark', ['#FFD83D', '#FFF3B0'], { delay: 220, d0: 0.6, d1: 1.1, ms: 180, hold: 30, cfg: { k: 320, c: 26 } }); },
    // 번개를 맞고 찌릿 떨다가, 지그재그로 덱에 꽂힌다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1;
        part({ layer: c.layer, w: p.w }, 'zap', '#FFD83D', { x: p.x, y: p.y + p.w * 0.2, s: (p.w / 84) * 1.2, o: 1 }, null, { ms: 160, hold: 70 });
        flash(el);
        A.kick(el, { x: sg * 300 * c.k, r: sg * 60 }, { k: 900, c: 30 }); // 찌릿
        burst({ layer: c.layer, w: p.w * 1.2 }, p.x, p.y, big ? 6 : 3, 'spark', ['#FFD83D', '#FFF3B0', '#FFFFFF'], { d0: 0.5, d1: 1, ms: 180, hold: 30, cfg: { k: 320, c: 26 } });
        later(110 + j * 30, () => {
          if (!el.isConnected) return;
          const s0 = now(el), tx = d.x + sg * 6 * c.k, ty = d.y, dx = tx - s0.x, dy = ty - s0.y, L = Math.hypot(dx, dy) || 1, off = Math.min(46, L * 0.22) * sg;
          A.to(el, { x: s0.x + dx * 0.5 - (dy / L) * off, y: s0.y + dy * 0.5 + (dx / L) * off, s: d.s * 1.05, ry: 0, r: sg * 18 }, { k: 900, c: 48 });
          later(80, () => {
            if (!el.isConnected) return;
            A.fly(el, { x: tx, y: ty, s: d.s }, { cfg: { k: 640, c: 37 }, lift: 0, bounce: 0,
              onLand: () => { burst({ layer: c.layer, w: d.w * 1.3 }, tx, ty, big ? 5 : 3, 'spark', ['#FFD83D', '#FFF3B0'], { d0: 0.6, d1: 1.1, ms: 170, hold: 20, cfg: { k: 320, c: 26 } }); A.fade(el, 0, 140); } });
          });
        });
      });
      return 560;
    },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'zap', '#FFD83D', { x: b.x, y: b.y, s: 1.05 * c.k, o: 1 }, { s: 1.15 * c.k }, { cfg: { k: 300, c: 24 }, ms: 260, hold: 110 });
      part(sz(c, 80), 'flash', '#FFF6C2', { x: b.x, y: b.y, s: 0.5 * c.k, o: 0.95 }, { s: 2 * c.k }, { cfg: { k: 160, c: 22 }, ms: 260, hold: 40 });
      ring(sz(c, 80), b.x, b.y, '#FFD83D', { s0: 0.3, s1: 2.5, w: 3, cfg: { k: 110, c: 20 } });
      burst(sz(c, 80), b.x, b.y, 10, 'spark', ['#FFD83D', '#FFF3B0', '#FFFFFF'], { d0: 0.8, d1: 1.6, ms: 220, hold: 60, cfg: { k: 300, c: 26 } });
      later(160, () => burst(sz(c, 60), b.x, b.y, 6, 'spark', ['#FFD83D'], { d0: 0.6, d1: 1.2, ms: 180, hold: 30, cfg: { k: 300, c: 26 } }));
    },
    // 이긴 사람에게 번개가 내리꽂힌다 (내가 이기면 세 번)
    win(c) {
      const a = c.at, M = c.M;
      later(c.lag - 40, () => {
        strike(c, a.x, a.y, M);
        if (c.mine) { later(140, () => strike(c, a.x - 56 * c.k, a.y - 16 * c.k, M * 0.7)); later(260, () => strike(c, a.x + 58 * c.k, a.y - 12 * c.k, M * 0.75)); }
        if (c.big) later(c.mine ? 400 : 200, () => strike(c, a.x, a.y - 6 * c.k, M * 1.1));
      });
    },
    fly: { lift: 0, cfg: { k: 640, c: 37 }, stagger: 14, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 24), p.x, p.y, 2, 'spark', ['#FFD83D', '#FFF3B0'], { d0: 0.6, d1: 1.1, ms: 150, hold: 20, cfg: { k: 320, c: 26 } }); } },
  },
  // 톱니바퀴: 톱니가 똑딱이며 돈다
  gear: {
    tint: '#C9A24A',
    check(c) { gear(c, c.at.x + 22 * c.k, c.at.y - 22 * c.k, 22, 10, 2, 1); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 5 : 3, 'dot', ['#E3BC5A', '#B8892E'], { delay: 230, d0: 0.5, d1: 0.9, ms: 260, size: 0.6 }); if (big) gear(c, c.bet.x, c.bet.y, 30, 12, 3, 1); },
    // 톱니바퀴가 나타나 카드를 똑딱똑딱 감아 들인다
    fold(c, els, d, o) {
      const big = o.mine, t0 = big ? 160 : 40;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, at = big ? toward(p, d, 0.4) : { x: p.x, y: p.y };
        if (big) { at.x += sg * 22 * c.k; A.fly(el, at, { cfg: { k: 220, c: 24 }, lift: 0.12, bounce: 0 }); }
        wind(el);
        later(t0, () => gearPx(c, at.x, at.y, p.w * 0.95, 12, 5, sg, { hold: 120 }));
        for (let i = 1; i <= 4; i++) later(t0 + i * 75, () => { if (el.isConnected) A.to(el, { r: p.r + sg * 30 * i, s: p.s * Math.pow(0.6, i) }, { k: 900, c: 42 }); });
        later(t0 + 5 * 75, () => { hide(el); burst({ layer: c.layer, w: p.w }, at.x, at.y, big ? 6 : 3, 'dot', ['#E3BC5A', '#B8892E', '#FFF1C2'], { d0: 0.5, d1: 1, ms: 300, size: big ? 0.7 : 0.5 }); });
      });
      return (o.mine ? 160 : 40) + 5 * 75 + 40;
    },
    allin(c) {
      const b = c.bet;
      gear(c, b.x - 14 * c.k, b.y - 6 * c.k, 62, 12, 6, 1, { hold: 120 });
      gear(c, b.x + 30 * c.k, b.y + 16 * c.k, 38, 8, 6, -1, { hold: 120 });
      ring(sz(c, 80), b.x, b.y, '#C9A24A', { s0: 0.4, s1: 2.3, w: 3, delay: 380 });
      burst(sz(c, 80), b.x, b.y, 10, 'dot', ['#E3BC5A', '#B8892E', '#FFF1C2'], { delay: 380, d0: 0.7, d1: 1.4, ms: 340, size: 0.8, cfg: { k: 140, c: 18 } });
    },
    // 맞물린 톱니바퀴가 돌고 놋쇠 불꽃이 튄 뒤 종이 울리듯 고리가 퍼진다
    win(c) {
      const a = c.at, M = c.M;
      later(c.lag - 120, () => {
        gear(c, a.x - 30 * c.k * M, a.y - 30 * c.k * M, 46 * M, 12, 8, 1, { hold: 160 });
        gear(c, a.x + 26 * c.k * M, a.y - 46 * c.k * M, 30 * M, 8, 8, -1, { hold: 160 });
        if (c.mine) gear(c, a.x + 2 * c.k, a.y - 86 * c.k * M, 24 * M, 8, 8, 1, { hold: 160 });
        if (c.big) gear(c, a.x - 66 * c.k * M, a.y - 6 * c.k * M, 26 * M, 8, 8, -1, { hold: 160 });
        burst(sz(c, 70 * M), a.x, a.y - 24 * c.k, c.mine ? 16 : 8, 'dot', ['#E3BC5A', '#B8892E', '#FFF1C2'], { from: UP - 1.2, arc: 2.4, d0: 0.9, d1: 1.7, fall: 0.8, ms: 560, hold: 180, cfg: { k: 50, c: 11 }, size: 0.85, delay: 200 });
        ring(sz(c, 80 * M), a.x, a.y, '#C9A24A', { s0: 0.4, s1: 2.4, w: 3, delay: 520 });
      });
    },
    fly: { lift: 0.14, cfg: { k: 260, c: 26 }, stagger: 56, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 22), p.x, p.y, 2, 'dot', ['#E3BC5A', '#B8892E'], { d0: 0.5, d1: 0.9, ms: 240, size: 0.5 }); } },
  },
  // 자개: 자개 빛 꽃잎과 별
  najeon: {
    tint: '#E6D9FF',
    check(c) { part(sz(c, 44), 'star', PEARL[Math.floor(rnd(0, 4))], { x: c.at.x + 20 * c.k, y: c.at.y - 20 * c.k, s: 0.4 * c.k, r: 0 }, { s: 1.5 * c.k, r: 90 }, { cfg: { k: 90, c: 14 }, ms: 420, hold: 140 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 4 : 2, 'star', PEARL, { delay: 240, d0: 0.5, d1: 0.95, rot: 1, ms: 700, cfg: { k: 22, c: 8 }, size: 0.75 }); },
    // 곡선을 그리며 우아하게 돌다가 자개 꽃잎으로 피어난다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, t = big ? { x: d.x + sg * 22 * c.k, y: d.y + 6 * c.k } : { x: p.x + sg * 6 * c.k, y: p.y - 8 * c.k };
        sheen(el);
        A.to(el, { x: t.x }, { k: big ? 120 : 160, c: 22 }); // 가로가 먼저 닿아 곡선을 그린다
        A.to(el, { y: t.y, s: p.s * (big ? 0.8 : 0.9), r: p.r + sg * 200 }, { k: big ? 60 : 110, c: big ? 13 : 16 });
        later((big ? 320 : 180) + j * 40, () => {
          if (!el.isConnected) return;
          const q = now(el), k = Math.max(0.45, q.s * 1.4);
          faceFade(el, 0, 220);
          bloom({ layer: c.layer, k }, q.x, q.y, 60, big ? 8 : 5, PEARL, { d: 0.8, s: 1, ms: 560, hold: 200 });
          burst({ layer: c.layer, w: q.w }, q.x, q.y, big ? 4 : 2, 'star', PEARL, { d0: 0.6, d1: 1.2, rot: 1, ms: 700, cfg: { k: 22, c: 8 }, size: big ? 0.85 : 0.6, delay: 60 });
        });
      });
      return o.mine ? 620 : 460;
    },
    allin(c) {
      const b = c.bet;
      bloom(c, b.x, b.y, 90, 10, PEARL, { d: 0.75, s: 1.2 });
      ring(sz(c, 80), b.x, b.y, '#E6D9FF', { s0: 0.3, s1: 2.3, w: 2.5, delay: 120 });
      burst(sz(c, 90), b.x, b.y, 8, 'star', PEARL, { delay: 200, d0: 0.9, d1: 1.6, rot: 1, ms: 800, hold: 160, cfg: { k: 20, c: 7.5 }, size: 0.9 });
    },
    // 자개 꽃이 두 겹으로 피고 별이 반짝인다. 내가 이기면 별이 천천히 내려온다
    win(c) {
      const a = c.at, M = c.M;
      later(c.lag - 60, () => {
        bloom(c, a.x, a.y, 90 * M, c.mine ? 12 : 8, PEARL, { d: 0.8, s: 1.3 * Math.sqrt(M), ms: 640, hold: 320 });
        if (c.mine) later(140, () => bloom(c, a.x, a.y, 56 * M, 8, PEARL, { d: 0.7, s: 1.05, ms: 600, hold: 280 }));
        ring(sz(c, 80 * M), a.x, a.y, '#E6D9FF', { s0: 0.3, s1: 2.4, w: 2.5, delay: 100 });
        burst(sz(c, 90 * M), a.x, a.y, c.mine ? 12 : 6, 'star', PEARL, { from: UP - 1.4, arc: 2.8, delay: 200, d0: 1, d1: 1.8, rot: 1, ms: 900, hold: 300, cfg: { k: 16, c: 6.5 }, size: 1.05 });
        if (c.mine) rain(c, c.big ? 16 : 10, 'star', PEARL, { size: 0.9, ms: 800 });
      });
    },
    fly: { lift: 0.3, cfg: { k: 118, c: 18.5 }, stagger: 36, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 24), p.x, p.y, 1, 'star', PEARL, { d0: 0.5, d1: 1, rot: 1, ms: 600, cfg: { k: 22, c: 8 }, size: 0.6 }); } },
  },
  // 블랙홀: 고리가 빨려 들었다가 터져 나온다
  hole: {
    tint: '#FF4FD8',
    check(c) { ring(sz(c, 44), c.at.x, c.at.y, '#7A5CFF', { s0: 2, s1: 0.7, w: 2, ms: 220, hold: 140, cfg: { k: 90, c: 17 } }); },
    bet(c, big) { const w = sz(c, 44); ring(w, c.bet.x, c.bet.y, '#FF4FD8', { s0: 0.4, s1: 1.2, w: 3, delay: 230 }); if (big) ring(w, c.bet.x, c.bet.y, '#4FE3FF', { s0: 0.4, s1: 1.7, w: 2, delay: 320 }); },
    // 블랙홀이 열리고 카드가 빙글 돌며 빨려 들어간다
    fold(c, els, d, o) {
      const big = o.mine, a = now(els[0]), b = now(els[els.length - 1]), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const h = big ? toward(m, d, 0.45) : m, R = (big ? 90 : 40) * c.k, w = { layer: c.layer, w: R };
      orb(c, h.x, h.y, R * 0.62, big ? 420 : 320);
      ring(w, h.x, h.y, '#7A5CFF', { s0: 2.4, s1: 0.3, w: 2, ms: 160, hold: 260, cfg: { k: 70, c: 15 } });
      ring(w, h.x, h.y, '#FF4FD8', { s0: 2, s1: 0.3, w: 2, delay: 90, ms: 160, hold: 240, cfg: { k: 70, c: 15 } });
      els.forEach((el, j) => {
        const p = now(el);
        A.to(el, { x: h.x }, { k: 60, c: 11 }); // 가로와 세로의 스프링이 달라 소용돌이처럼 휘어 들어간다
        A.to(el, { y: h.y }, { k: 120, c: 15 });
        A.to(el, { r: p.r + (j ? 1 : -1) * 540, s: p.s * 0.05 }, { k: 90, c: 16 });
      });
      later(big ? 500 : 380, () => {
        els.forEach(hide);
        ring(w, h.x, h.y, '#4FE3FF', { s0: 0.2, s1: 1.6, w: 2.5, cfg: { k: 90, c: 16 } });
        burst(w, h.x, h.y, big ? 8 : 4, 'dot', ['#FF4FD8', '#7A5CFF', '#4FE3FF', '#FFFFFF'], { d0: 0.5, d1: 1.2, ms: 360, cfg: { k: 80, c: 13 }, size: 0.7 });
      });
      return o.mine ? 540 : 420;
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      [0, 90, 180].forEach((d, i) => ring(w, b.x, b.y, ['#FF4FD8', '#7A5CFF', '#4FE3FF'][i], { s0: 2.6, s1: 0.25, w: 2.5, delay: d, ms: 140, hold: 300, cfg: { k: 60, c: 13 } }));
      suck(c, b.x, b.y, 80, 12, ['#FF4FD8', '#7A5CFF', '#4FE3FF', '#FFFFFF']);
      later(480, () => {
        part(w, 'flash', '#B9A6FF', { x: b.x, y: b.y, s: 0.3 * c.k, o: 0.9 }, { s: 1.8 * c.k }, { cfg: { k: 140, c: 20 }, ms: 300, hold: 40 });
        ring(w, b.x, b.y, '#FF4FD8', { s0: 0.3, s1: 2.8, w: 3.5, cfg: { k: 80, c: 16 } });
        ring(w, b.x, b.y, '#4FE3FF', { s0: 0.3, s1: 2.1, w: 2, delay: 70 });
      });
    },
    // 이긴 사람 자리에 블랙홀이 열려 모든 것을 빨아들였다가 한꺼번에 터뜨린다
    win(c) {
      const a = c.at, M = c.M, w = sz(c, 80 * M);
      orb(c, a.x, a.y, 50 * c.k * M, c.lag + 200);
      ['#FF4FD8', '#7A5CFF', '#4FE3FF', '#7A5CFF'].slice(0, c.mine ? 4 : 3).forEach((col, i) => ring(w, a.x, a.y, col, { s0: 2.8, s1: 0.25, w: 2.5, delay: i * 90, ms: 140, hold: 300, cfg: { k: 60, c: 13 } }));
      suck(c, a.x, a.y, 90 * M, c.mine ? 18 : 10, ['#FF4FD8', '#7A5CFF', '#4FE3FF', '#FFFFFF']);
      later(c.lag + 220, () => {
        part(w, 'flash', '#B9A6FF', { x: a.x, y: a.y, s: 0.3 * c.k * M, o: 0.95 }, { s: 2.3 * c.k * M }, { cfg: { k: 140, c: 20 }, ms: 320, hold: 40 });
        ring(w, a.x, a.y, '#FF4FD8', { s0: 0.3, s1: 3, w: 3.5, cfg: { k: 80, c: 16 } });
        ring(w, a.x, a.y, '#4FE3FF', { s0: 0.3, s1: 2.3, w: 2, delay: 70 });
        burst(sz(c, 80 * M), a.x, a.y, c.mine ? 16 : 8, 'dot', ['#FF4FD8', '#7A5CFF', '#4FE3FF', '#FFFFFF'], { d0: 1, d1: 2, ms: 420, hold: 80, cfg: { k: 70, c: 12 }, size: 0.85 });
      });
    },
    fly: { lift: 0.26, cfg: { k: 290, c: 27 }, stagger: 24, land(c, p, i) { if (i % 3 === 0) ring(sz(c, 22), p.x, p.y, i % 2 ? '#FF4FD8' : '#4FE3FF', { s0: 0.3, s1: 1.4, w: 2 }); } },
  },
  // 왕관 (랭킹 1등 전용, 사용자 요청: 가장 화려하게): 금관이 내려앉고 빛살이 돌고, 불꽃놀이와 금화·색종이가 쏟아진다
  crown: {
    tint: '#F7CF52',
    check(c) {
      const cr = part(sz(c, 40), 'crown', null, { x: c.at.x, y: c.at.y - 22 * c.k, s: 0.2 * c.k, o: 0 }, { y: c.at.y - 44 * c.k, s: 0.5 * c.k }, { html: CROWN_HTML, cfg: { k: 140, c: 14 }, ms: 260, hold: 380 });
      if (cr) A.fade(cr, 1, 120);
      burst(sz(c, 40), c.at.x, c.at.y - 44 * c.k, 4, 'star', ['#FFF1B8', '#F7CF52'], { delay: 160, d0: 0.5, d1: 0.9, rot: 1, ms: 480, cfg: { k: 30, c: 9 }, size: 0.6 });
    },
    bet(c, big) {
      burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 3, 'coin', ['#F7CF52'], { delay: 220, from: UP - 0.9, arc: 1.8, d0: 0.6, d1: 1.2, fall: 0.9, ms: 360, hold: 200, cfg: { k: 34, c: 8 }, size: 0.8 });
      burst(sz(c, 44), c.bet.x, c.bet.y, big ? 4 : 2, 'star', ['#FFF1B8', '#FFFFFF'], { delay: 240, d0: 0.5, d1: 1, rot: 1, ms: 520, cfg: { k: 26, c: 8.5 }, size: 0.7 });
    },
    // 금빛으로 번쩍이고 빙글 돌며 작아져 금가루와 금화로 흩어진다
    fold(c, els, d, o) {
      const big = o.mine;
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, t = big ? toward(p, d, 0.5) : { x: p.x, y: p.y - 14 * c.k };
        flash(el);
        A.to(el, { x: t.x + sg * (big ? 22 : 4) * c.k, y: t.y, r: p.r + sg * 260, s: p.s * 0.06 }, { k: big ? 70 : 110, c: big ? 13 : 16 });
        for (let i = 0; i < (big ? 6 : 3); i++) later(60 + i * 55, () => {
          if (!el.isConnected) return;
          const q = now(el);
          burst({ layer: c.layer, w: Math.max(24, q.w * 2) }, q.x, q.y, 2, i % 2 ? 'star' : 'dot', ['#FFF1B8', '#F7CF52', '#FFFFFF'], { d0: 0.4, d1: 0.9, rot: 1, fall: 0.6, ms: 420, cfg: { k: 34, c: 9 }, size: big ? 0.8 : 0.55 });
        });
        later(big ? 420 : 320, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          ring({ layer: c.layer, w: (big ? 60 : 30) * c.k }, q.x, q.y, '#F7CF52', { s0: 0.3, s1: 1.6, w: 2.5 });
          burst({ layer: c.layer, w: (big ? 50 : 26) * c.k }, q.x, q.y, big ? 4 : 2, 'coin', ['#F7CF52'], { d0: 0.6, d1: 1.2, fall: 0.9, ms: 360, hold: 160, cfg: { k: 30, c: 8 }, size: big ? 0.9 : 0.6 });
        });
      });
      return o.mine ? 480 : 380;
    },
    allin(c) {
      const b = c.bet;
      part(sz(c, 100), 'rays', null, { x: b.x, y: b.y, s: 0.3 * c.k, o: 0.9 }, { s: 1.7 * c.k }, { cfg: { k: 60, c: 12 }, ms: 420, hold: 520 });
      const cr = part(sz(c, 60), 'crown', null, { x: b.x, y: b.y, s: 0.3 * c.k, o: 0 }, { y: b.y - 46 * c.k, s: 0.85 * c.k }, { html: CROWN_HTML, cfg: { k: 80, c: 11 }, ms: 360, hold: 560 });
      if (cr) A.fade(cr, 1, 140);
      ring(sz(c, 80), b.x, b.y, '#F7CF52', { s0: 0.3, s1: 2.5, w: 3 });
      burst(sz(c, 80), b.x, b.y, 14, 'conf', CONF, { delay: 100, d0: 0.8, d1: 1.6, rot: 1, fall: 1.2, ms: 760, hold: 300, cfg: { k: 22, c: 7 } });
      burst(sz(c, 70), b.x, b.y, 6, 'coin', ['#F7CF52'], { delay: 140, from: UP - 1, arc: 2, d0: 0.9, d1: 1.6, fall: 1.1, ms: 420, hold: 300, cfg: { k: 26, c: 7 } });
    },
    // 번쩍이는 금빛 속에 빛살이 돌고, 금관이 위에서 내려와 앉고, 고리 세 겹 · 색종이 · 금화 · 불꽃놀이. 내가 이기면 테이블에 색종이가 내린다
    win(c) {
      const a = c.at, M = c.M, k = c.k;
      later(c.lag - 120, () => {
        part(sz(c, 100 * M), 'flash', '#FFE9A8', { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.95 }, { s: 2.6 * k * M }, { cfg: { k: 70, c: 15 }, ms: 520, hold: 120 });
        part(sz(c, 100), 'rays', null, { x: a.x, y: a.y, s: 0.3 * k * M, o: 0.95 }, { s: 2.6 * k * M }, { cfg: { k: 40, c: 10 }, ms: 520, hold: 1100 });
      });
      later(c.lag, () => {
        const cr = part(sz(c, 60), 'crown', null, { x: a.x, y: a.y - 120 * k * M, s: 0.5 * k * M, o: 0 }, { y: a.y - 40 * k * M, s: 1.15 * k * M }, { html: CROWN_HTML, cfg: { k: 90, c: 10 }, ms: 380, hold: 1150 });
        if (cr) A.fade(cr, 1, 160);
        later(380, () => burst(sz(c, 50 * M), a.x, a.y - 40 * k * M, 6, 'star', ['#FFFFFF', '#FFF1B8'], { d0: 0.6, d1: 1.2, rot: 1, ms: 520, hold: 100, cfg: { k: 40, c: 9 }, size: 0.7 }));
        ring(sz(c, 80 * M), a.x, a.y, '#F7CF52', { s0: 0.4, s1: 2.6, w: 3.5 });
        ring(sz(c, 80 * M), a.x, a.y, '#FFFFFF', { s0: 0.4, s1: 2, w: 2, delay: 110 });
        ring(sz(c, 80 * M), a.x, a.y, '#E0A526', { s0: 0.4, s1: 3.2, w: 2, delay: 220 });
        burst(sz(c, 80 * M), a.x, a.y, c.mine ? 22 : 12, 'conf', CONF, { from: UP - 1.4, arc: 2.8, d0: 0.9, d1: 2, rot: 1, fall: 1.5, ms: 900, hold: 520, cfg: { k: 18, c: 6 }, size: 1.1 });
        burst(sz(c, 70 * M), a.x, a.y, c.mine ? 12 : 6, 'coin', ['#F7CF52'], { from: UP - 1.1, arc: 2.2, d0: 1, d1: 1.9, fall: 1.3, ms: 520, hold: 420, cfg: { k: 22, c: 6.5 }, size: 0.9 });
        const n = (c.mine ? 4 : 2) + (c.big ? 2 : 0);
        for (let i = 0; i < n; i++) later(160 + i * 150, () => {
          const ang = UP + (i % 2 ? 1 : -1) * rnd(0.3, 1.1), dd = rnd(70, 130) * k * M;
          firework(c, a.x + Math.cos(ang) * dd, a.y + Math.sin(ang) * dd, M * rnd(0.8, 1.1), i % 2 ? ['#FFF1B8', '#F7CF52', '#FFFFFF'] : ['#FFFFFF', '#FFB3EE', '#F7CF52']);
        });
        if (c.mine) rain(c, c.big ? 30 : 20, 'conf', CONF, { size: 1, ms: 900, gap: 32 });
      });
    },
    fly: { lift: 0.32, cfg: { k: 130, c: 16 }, stagger: 30, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 26), p.x, p.y, 2, 'star', ['#FFF1B8', '#F7CF52'], { d0: 0.5, d1: 1, rot: 1, ms: 520, cfg: { k: 26, c: 8.5 }, size: 0.6 }); } },
  },
};
// ───────── 자수정 새 세트 (그림은 shop-look.js) ─────────
const CH = ['#E0213A', '#FF5A6E', '#FFFFFF'], SKC = ['#FF6EC7', '#A66BFF', '#5EC8FF', '#FFB3E2', '#FFFFFF'], OP = ['#C9182F', '#E0485E', '#8E1A30', '#F2D28A'];
const PH = ['#FF8A1F', '#FFB23A', '#FF5A1A', '#FFD25A'], PHF = ['#FFD25A', '#FF8A1F', '#E8420E', '#FFE7A0'], FL = ['#E8420E', '#F2641A', '#FF8A1F']; // 불사조: 불씨 · 깃털 · 불꽃
const GUNSP = ['#FFF1C9', '#FFD25A', '#FFFFFF'], SMOKE = ['#C8CDD4']; // 리볼버: 불똥 · 연기
function ripple(c, w, x, y, n, big, col, delay) {
  for (let i = 0; i < n; i++) ring(sz(c, w), x, y, col || '#E3E7EC', { s0: 0.3, s1: (big || 1.4) + i * 0.5, w: 1.2, delay: (delay || 0) + i * 90, o: 0.95 - i * 0.12, ms: 560 });
}
// 수정이 깨지는 자리: 번쩍 + 조각 + 작은 빛
function shatter(c, x, y, w, n, big) {
  part({ layer: c.layer, w }, 'flash', '#F3E6FF', { x, y, s: (w / 100) * 0.4, o: 0.9 }, { s: (w / 100) * 1.3 }, { cfg: { k: 120, c: 18 }, ms: 260, hold: 30 });
  burst({ layer: c.layer, w }, x, y, n, 'shard', SKC, { d0: 0.35, d1: big ? 1.5 : 1.1, rot: 1, fall: 0.8, ms: 620, hold: 140, cfg: { k: 30, c: 8 }, size: big ? 1.2 : 0.85 });
  burst({ layer: c.layer, w }, x, y, Math.ceil(n / 2), 'tri', SKC, { d0: 0.3, d1: big ? 1.2 : 0.9, rot: 1, fall: 1, ms: 560, hold: 100, cfg: { k: 34, c: 8.5 }, size: big ? 1 : 0.7 });
}
Object.assign(SETS, {
  // 체리: 걸 때마다 체리가 굴러가고, 이기면 체리가 잭팟처럼 쏟아진다
  cherry: {
    tint: '#E0213A',
    check(c) { burst(sz(c, 40), c.at.x, c.at.y - 10 * c.k, 1, 'cherry', CH, { from: UP, arc: 0.3, d0: 0.6, d1: 0.8, fall: 1.4, rot: 1, ms: 300, hold: 260, cfg: { k: 34, c: 7 } }); },
    bet(c, big) { // 양옆으로 굴러간다
      const x = c.bet.x, y = c.bet.y, w = sz(c, 46), n = big ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? 1 : -1, dx = dir * (28 + i * 10) * c.k;
        later(220 + i * 60, () => part(w, 'cherry', null, { x, y: y - 6 * c.k, s: 0.9 * c.k, r: 0 }, { x: x + dx, y: y + 4 * c.k, r: dir * 360 }, { cfg: { k: 26, c: 7 }, ms: 260, hold: 300 }));
      }
      if (big) ring(w, x, y, '#E0213A', { s0: 0.4, s1: 1.8, w: 2.4, delay: 230 });
    },
    // 접기: 통 튀어 올랐다가 떨어지며 체리 두 알로 톡 터진다
    fold(c, els, d, o) {
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1;
        A.kick(el, { y: -(o.mine ? 9 : 6) * p.w, r: sg * 120 });
        A.to(el, { x: p.x + sg * (o.mine ? 26 : 10) * c.k, y: p.y + (o.mine ? 12 : 6) * c.k, s: p.s * 0.4 }, { k: 60, c: 9 });
        later((o.mine ? 380 : 300) + j * 40, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          burst({ layer: c.layer, w: Math.max(30, q.w * 1.6) }, q.x, q.y, o.mine ? 3 : 2, 'cherry', CH, { from: UP - 0.9, arc: 1.8, d0: 0.4, d1: 0.9, fall: 1.2, rot: 1, ms: 320, hold: 240, cfg: { k: 30, c: 7 } });
          ring({ layer: c.layer, w: Math.max(30, q.w * 1.2) }, q.x, q.y, '#E0213A', { s0: 0.3, s1: 1.4, w: 2 });
        });
      });
      return o.mine ? 520 : 420;
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      ring(w, b.x, b.y, '#E0213A', { s0: 0.3, s1: 2.5, w: 3 });
      ring(w, b.x, b.y, '#FFFFFF', { s0: 0.3, s1: 1.8, w: 2, delay: 110 });
      rise(c, 80, b.x, b.y, 9, 'cherry', CH, { arc: 2.2, d0: 0.9, d1: 1.7, fall: 1.4, rot: 1, ms: 380, hold: 420, cfg: { k: 22, c: 6 }, size: 1.1 });
    },
    win(c) { // 잭팟: 체리가 분수처럼 솟았다가 쏟아진다
      const a = c.at, M = c.M;
      later(c.lag - 80, () => {
        part(sz(c, 90 * M), 'flash', '#FFE3E8', { x: a.x, y: a.y, s: 0.4 * c.k * M, o: 0.9 }, { s: 1.7 * c.k * M }, { cfg: { k: 80, c: 17 }, ms: 420, hold: 90 });
        ring(sz(c, 80 * M), a.x, a.y, '#E0213A', { s0: 0.4, s1: 2.4, w: 3.2 });
        ring(sz(c, 80 * M), a.x, a.y, '#FFFFFF', { s0: 0.4, s1: 1.9, w: 2, delay: 110 });
        rise(c, 90 * M, a.x, a.y, c.mine ? 14 : 8, 'cherry', CH, { arc: 2.4, d0: 1, d1: 2, fall: 1.8, rot: 1, ms: 420, hold: 520, cfg: { k: 18, c: 5.5 }, size: 1.2 });
        burst(sz(c, 80 * M), a.x, a.y, c.mine ? 10 : 6, 'star', ['#FFFFFF', '#FFD3D9'], { from: UP - 1.4, arc: 2.8, d0: 0.8, d1: 1.5, rot: 1, ms: 560, hold: 160, cfg: { k: 26, c: 8 }, size: 0.8 });
        if (c.mine) rain(c, c.big ? 18 : 10, 'cherry', CH, { size: 1, ms: 700, gap: 40 });
      });
    },
    fly: { lift: 0.32, cfg: { k: 130, c: 13 }, stagger: 30, land(c, p, i) { if (i % 3 === 0) burst(sz(c, 26), p.x, p.y, 1, 'cherry', CH, { from: UP, arc: 0.6, d0: 0.5, d1: 0.8, fall: 1.2, rot: 1, ms: 280, hold: 180, cfg: { k: 34, c: 7 }, size: 0.7 }); } },
  },
  // 판화: 은빛 무늬가 물결처럼 퍼지고, 이기면 붉은 인장이 찍힌다
  engrave: {
    tint: '#C9CED6',
    check(c) { ripple(c, 40, c.at.x, c.at.y, 2, 1.4); },
    bet(c, big) { ripple(c, 44, c.bet.x, c.bet.y, big ? 3 : 2, 1.2, null, 220); },
    // 접기: 은빛으로 한 번 훑이고, 잉크 선처럼 얇아지며 사라진다
    fold(c, els, d, o) {
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1;
        sheen(el);
        A.to(el, { x: p.x + sg * 6 * c.k, y: p.y - 6 * c.k, r: p.r + sg * 8 }, { k: 90, c: 16 });
        if (o.mine) faceFade(el, 0, 420); else A.fade(el, 0, 380);
        later(120 + j * 60, () => { if (el.isConnected) ripple({ layer: c.layer, k: c.k }, 60, p.x, p.y, o.mine ? 3 : 2, 1); });
      });
      return o.mine ? 460 : 420;
    },
    allin(c) {
      const b = c.bet;
      part(sz(c, 100), 'rosette', null, { x: b.x, y: b.y, s: 0.3 * c.k, o: 0.95, r: 0 }, { s: 1.4 * c.k, r: 90 }, { cfg: { k: 40, c: 11 }, ms: 520, hold: 420 });
      ripple(c, 80, b.x, b.y, 4, 1.6);
      part(sz(c, 60), 'seal', null, { x: b.x, y: b.y, s: 2 * c.k, o: 0 }, { s: 0.8 * c.k, o: 1 }, { cfg: { k: 260, c: 20 }, ms: 260, hold: 520 });
    },
    win(c) { // 장미 무늬가 돌며 퍼지고, 붉은 인장이 쿵 찍힌다
      const a = c.at, M = c.M, k = c.k;
      later(c.lag - 80, () => {
        part(sz(c, 100), 'rosette', null, { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.95, r: 0 }, { s: 1.9 * k * M, r: 120 }, { cfg: { k: 30, c: 10 }, ms: 620, hold: 700 });
        ripple(c, 80 * M, a.x, a.y, 4, 1.8);
      });
      later(c.lag + 180, () => { // 인장
        const n = part(sz(c, 60), 'seal', null, { x: a.x, y: a.y, s: 2.6 * k * M, o: 0, r: -18 }, { s: 1.05 * k * M, o: 1, r: 0 }, { cfg: { k: 320, c: 22 }, ms: 360, hold: 980 });
        later(150, () => {
          if (n) A.kick(n, { s: -1.2 * k });
          burst(sz(c, 60 * M), a.x, a.y, c.mine ? 10 : 6, 'dot', ['#B3122E', '#8E0E24', '#E8798B'], { d0: 0.6, d1: 1.2, fall: 0.3, ms: 420, hold: 120, cfg: { k: 50, c: 10 }, size: 0.7 });
          ring(sz(c, 60 * M), a.x, a.y, '#B3122E', { s0: 0.6, s1: 1.9, w: 2.4 });
        });
      });
    },
    fly: { lift: 0.1, cfg: { k: 170, c: 21 }, stagger: 22, land(c, p, i) { if (i % 2 === 0) ring(sz(c, 22), p.x, p.y, '#E3E7EC', { s0: 0.4, s1: 1.4, w: 1 }); } },
  },
  // 오페라: 장미 꽃잎이 날리고, 올인에는 조명이 쏟아지고, 이기면 커튼이 양쪽으로 열리며 조명과 장미가 쏟아진다
  opera: {
    tint: '#C9182F',
    check(c) { part(sz(c, 40), 'flash', '#FFE9A8', { x: c.at.x, y: c.at.y - 8 * c.k, s: 0.3 * c.k, o: 0.8 }, { s: 0.9 * c.k }, { cfg: { k: 120, c: 18 }, ms: 260, hold: 30 }); burst(sz(c, 36), c.at.x, c.at.y - 8 * c.k, 2, 'star', ['#FFF1C2', '#E9C47A'], { d0: 0.5, d1: 0.9, rot: 1, ms: 420, cfg: { k: 30, c: 9 }, size: 0.6 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 3, 'petal', OP, { delay: 220, from: UP - 1.2, arc: 2.4, d0: 0.5, d1: 1.1, rot: 1, fall: 0.9, ms: 560, hold: 140, cfg: { k: 22, c: 6.5 }, size: 0.6 }); if (big) ring(sz(c, 44), c.bet.x, c.bet.y, '#E9C47A', { s0: 0.4, s1: 1.8, w: 2.2, delay: 230 }); },
    // 접기: 인사하듯 고개를 숙이며 흐려지고, 꽃잎이 떨어진다
    fold(c, els, d, o) {
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1;
        A.to(el, { y: p.y + 12 * c.k, r: p.r + sg * 10, s: p.s * 0.92 }, { k: 70, c: 14 });
        if (o.mine) faceFade(el, 0, 460); else A.fade(el, 0, 400);
        later(80 + j * 60, () => burst({ layer: c.layer, w: Math.max(30, p.w * 1.2) }, p.x, p.y, o.mine ? 4 : 2, 'petal', OP, { from: UP - 1, arc: 2, d0: 0.3, d1: 0.8, rot: 1, fall: 1, ms: 520, hold: 140, cfg: { k: 22, c: 6.5 }, size: 0.6 }));
      });
      return o.mine ? 500 : 440;
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      part(sz(c, 100), 'rays', null, { x: b.x, y: b.y, s: 0.3 * c.k, o: 0.95 }, { s: 1.6 * c.k }, { cfg: { k: 60, c: 12 }, ms: 420, hold: 360 });
      part(w, 'flash', '#FFE9A8', { x: b.x, y: b.y, s: 0.4 * c.k, o: 0.85 }, { s: 1.6 * c.k }, { cfg: { k: 90, c: 18 }, ms: 360, hold: 60 });
      ring(w, b.x, b.y, '#C9182F', { s0: 0.3, s1: 2.4, w: 3 });
      ring(w, b.x, b.y, '#E9C47A', { s0: 0.3, s1: 1.8, w: 2, delay: 110 });
      rise(c, 80, b.x, b.y, 6, 'rose', ['#fff'], { arc: 2.2, d0: 0.9, d1: 1.6, fall: 1.2, rot: 1, ms: 380, hold: 420, cfg: { k: 22, c: 6 }, size: 1 });
    },
    // 이기면: 가운데에서 벨벳 커튼 두 폭이 양옆으로 열리고, 조명이 쏟아지며 장미와 금빛 별이 날린다
    win(c) {
      const a = c.at, M = c.M, k = c.k, W = 100 * M * k;
      later(c.lag - 80, () => {
        for (const sg of [-1, 1]) part(sz(c, 60), sg < 0 ? 'curtain' : 'curtainR', null, { x: a.x + sg * W * 0.16, y: a.y, s: 0.95 * k * M, o: 1 }, { x: a.x + sg * W * 0.8 }, { cfg: { k: 110, c: 19 }, ms: 300, hold: 640 });
        part(sz(c, 100), 'rays', null, { x: a.x, y: a.y, s: 0.3 * k * M, o: 0.95 }, { s: 2.1 * k * M }, { cfg: { k: 40, c: 10 }, ms: 520, hold: 760 });
        part(sz(c, 90 * M), 'flash', '#FFE9A8', { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.9 }, { s: 1.8 * k * M }, { cfg: { k: 80, c: 17 }, ms: 440, hold: 120 });
        ring(sz(c, 80 * M), a.x, a.y, '#E9C47A', { s0: 0.4, s1: 2.4, w: 3 });
        ring(sz(c, 80 * M), a.x, a.y, '#C9182F', { s0: 0.4, s1: 1.9, w: 2.2, delay: 110 });
      });
      later(c.lag + 120, () => {
        rise(c, 90 * M, a.x, a.y, c.mine ? 10 : 7, 'rose', ['#fff'], { arc: 2.4, d0: 1, d1: 2, fall: 1.6, rot: 1, ms: 420, hold: 520, cfg: { k: 18, c: 5.5 }, size: 1.2 });
        burst(sz(c, 80 * M), a.x, a.y, c.mine ? 12 : 8, 'petal', OP, { from: UP - 1.4, arc: 2.8, d0: 0.8, d1: 1.7, rot: 1, fall: 1.2, ms: 640, hold: 260, cfg: { k: 20, c: 6.5 }, size: 0.9 });
        burst(sz(c, 70 * M), a.x, a.y, 6, 'star', ['#FFF1C2', '#E9C47A', '#FFFFFF'], { from: UP - 1.3, arc: 2.6, d0: 0.8, d1: 1.5, rot: 1, ms: 560, hold: 180, cfg: { k: 26, c: 8 }, size: 0.8 });
      });
    },
    fly: { lift: 0.22, cfg: { k: 140, c: 17 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 26), p.x, p.y, 1, 'petal', OP, { from: UP, arc: 1.2, d0: 0.5, d1: 0.9, rot: 1, fall: 0.8, ms: 380, hold: 100, cfg: { k: 30, c: 8 }, size: 0.5 }); } },
  },
  // 불사조: 불씨가 피어오르고, 접으면 불붙어 재가 되어 흩날리고, 올인은 불기둥, 이기면 불길 속에서 불사조가 날개를 펼치며 떠오른다
  phoenix: {
    tint: '#FF7A1A',
    check(c) {
      const x = c.at.x, y = c.at.y - 6 * c.k;
      part(sz(c, 36), 'flame', '#F2641A', { x, y: y + 4 * c.k, s: 0.22 * c.k, o: 0.95 }, { y: y - 6 * c.k, s: 0.5 * c.k }, { cfg: { k: 130, c: 16 }, ms: 260, hold: 60 });
      rise(c, 36, x, y, 3, 'ember', PH, { d0: 0.5, d1: 1.1, ms: 420, hold: 120 });
    },
    bet(c, big) {
      later(220, () => {
        const x = c.bet.x, y = c.bet.y, w = sz(c, 44);
        part(w, 'flame', '#F2641A', { x, y: y - 2 * c.k, s: 0.3 * c.k, o: 0.95 }, { y: y - (big ? 18 : 11) * c.k, s: (big ? 0.85 : 0.55) * c.k }, { cfg: { k: 110, c: 15 }, ms: 280, hold: 70 });
        rise(c, 44, x, y - 4 * c.k, big ? 6 : 3, 'ember', PH, { d0: 0.5, d1: 1.2, ms: 460, hold: 140 });
        if (big) ring(w, x, y, '#FF6A1A', { s0: 0.4, s1: 1.9, w: 2.5 });
      });
    },
    // 접기: 카드에 불이 붙어 타오르다 재가 되어 흩날린다
    fold(c, els, d, o) {
      els.forEach((el, j) => {
        const p = now(el), w = { layer: c.layer, w: p.w };
        flash(el);
        part(w, 'flame', FL[j % FL.length], { x: p.x, y: p.y + p.w * 0.45, s: (p.w / 40) * 0.45, o: 0.95 }, { y: p.y + p.w * 0.1, s: (p.w / 40) * 1.05 }, { cfg: { k: 60, c: 12 }, ms: 240, hold: 170 });
        A.to(el, { y: p.y - 5 * c.k, s: p.s * 0.95 }, { k: 60, c: 12 });
        if (o.mine) faceFade(el, 0, 440); else A.fade(el, 0, 400);
        later(150 + j * 60, () => {
          burst(w, p.x, p.y, o.mine ? 8 : 5, 'ash', ['#4A403C', '#6E625C', '#2A2220'], { from: UP - 1, arc: 2, d0: 0.3, d1: 0.8, rot: 1, fall: -0.25, ms: 520, hold: 160, cfg: { k: 14, c: 6 }, size: 0.8 });
          burst(w, p.x, p.y - p.w * 0.1, o.mine ? 5 : 3, 'ember', PH, { from: UP - 0.7, arc: 1.4, d0: 0.4, d1: 0.9, ms: 420, hold: 120, cfg: { k: 22, c: 7 }, size: 0.6 });
        });
      });
      return o.mine ? 520 : 460;
    },
    // 올인: 불기둥이 치솟고 불의 고리가 퍼지며, 그 위로 작은 불사조가 한 번 날갯짓한다
    allin(c) {
      const b = c.bet, w = sz(c, 90), k = c.k;
      part(w, 'flash', '#FFB23A', { x: b.x, y: b.y, s: 0.3 * k, o: 0.9 }, { s: 1.7 * k }, { cfg: { k: 110, c: 18 }, ms: 320, hold: 60 });
      for (let i = 0; i < 6; i++) later(i * 45, () => part(w, 'flame', FL[i % FL.length], { x: b.x + rnd(-4, 4) * k, y: b.y - 2 * k, s: (0.55 + 0.08 * i) * k, o: 0.95 }, { y: b.y - (16 + 19 * i) * k, s: (0.9 + 0.16 * i) * k }, { cfg: { k: 46, c: 11 }, ms: 300, hold: 170 }));
      ring(w, b.x, b.y, '#FF5A1A', { s0: 0.3, s1: 2.6, w: 3.5 });
      ring(w, b.x, b.y, '#FFD25A', { s0: 0.3, s1: 1.9, w: 2, delay: 90 });
      rise(c, 90, b.x, b.y - 8 * k, 10, 'ember', PH, { arc: 1.5, d0: 0.8, d1: 1.9, ms: 520, hold: 260, cfg: { k: 18, c: 6 }, size: 0.5 });
      burst(sz(c, 70), b.x, b.y, 8, 'spark', ['#FFD25A', '#FF8A1F', '#FFFFFF'], { d0: 0.8, d1: 1.5, ms: 240, hold: 60, cfg: { k: 260, c: 24 } });
      later(200, () => phoenixUp(c, b.x, b.y - 56 * k, 0.42 * k, 22 * k, 480));
    },
    // 이기면: 테이블 가운데에서 불길이 둥글게 치솟고, 그 속에서 불사조가 날개를 활짝 펼치며 떠오른다. 깃털과 불씨가 쏟아진다
    win(c) {
      const a = c.at, M = c.M, k = c.k, S = 0.52 * k * M, up = 28 * k * M;
      later(c.lag - 80, () => {
        part(sz(c, 100 * M), 'flash', '#FFB23A', { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.75 }, { s: 1.7 * k * M }, { cfg: { k: 80, c: 17 }, ms: 400, hold: 100 });
        part(sz(c, 100), 'raysF', null, { x: a.x, y: a.y - up * 0.8, s: 0.3 * k * M, o: 0.85 }, { s: 2.6 * k * M }, { cfg: { k: 40, c: 10 }, ms: 520, hold: 860 });
        ring(sz(c, 90 * M), a.x, a.y, '#FF5A1A', { s0: 0.3, s1: 2.7, w: 3.5 });
        ring(sz(c, 90 * M), a.x, a.y, '#FFD25A', { s0: 0.3, s1: 2.1, w: 2.2, delay: 100 });
        for (let i = 0; i < 7; i++) {
          const t = (i - 3) / 3, h = 1 - t * t;
          later(Math.abs(i - 3) * 40, () => part(sz(c, 60), 'flame', FL[i % FL.length], { x: a.x + t * 46 * k * M, y: a.y + (14 - 6 * h) * k * M, s: (0.45 + 0.25 * h) * k * M, o: 0.95 },
            { y: a.y - (6 + 14 * h) * k * M, s: (0.8 + 0.45 * h) * k * M }, { cfg: { k: 50, c: 11 }, ms: 320, hold: 260 }));
        }
        phoenixUp(c, a.x, a.y + 4 * k * M, S, up, 860);
      });
      later(c.lag + 120, () => {
        rise(c, 100 * M, a.x, a.y + 10 * k * M, c.mine ? 18 : 12, 'ember', PH, { arc: 2, d0: 0.8, d1: 2.2, ms: 640, hold: 420, cfg: { k: 10, c: 4.5 }, size: 0.42 });
        burst(sz(c, 80 * M), a.x, a.y - up * 0.6, 10, 'spark', ['#FFF1B0', '#FFD25A', '#FF8A1F'], { d0: 0.9, d1: 1.8, ms: 260, hold: 70, cfg: { k: 240, c: 24 } });
      });
      // 날개가 다 펼쳐질 즈음 두 날개 끝에서 깃털이 바깥으로 흩날린다
      later(c.lag + 300, () => {
        const y = a.y - up - 40 * S, n = c.mine ? 8 : 6;
        for (const sg of [-1, 1]) burst(sz(c, 70 * M), a.x + sg * 100 * S, y, n, 'feather', PHF, { from: sg < 0 ? Math.PI - 0.7 : -0.7 + 0.2, arc: 1.2, d0: 0.6, d1: 1.5, rot: 1, fall: 0.9, ms: 640, hold: 300, cfg: { k: 14, c: 5.5 }, size: 0.85 });
      });
    },
    fly: { lift: 0.24, cfg: { k: 140, c: 17 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 26), p.x, p.y, 1, 'ember', PH, { from: UP, arc: 1.2, d0: 0.5, d1: 1, ms: 380, hold: 100, cfg: { k: 30, c: 8 }, size: 0.6 }); } },
  },
  // 리볼버: 체크하면 조준경이 좁혀 들고, 베팅은 총구 불꽃, 접으면 카드가 총에 맞아 튕겨 나가고, 올인은 탄창이 돌다 한 발, 이기면 총알이 연달아 박힌다.
  // 소리(sound.js 의 gun)와 같은 때에 맞춘다
  gun: {
    tint: '#E0B85A',
    check(c) {
      const n = part(sz(c, 40), 'reticle', null, { x: c.at.x, y: c.at.y, s: 1.5 * c.k, r: -45, o: 0 }, { s: 0.85 * c.k, r: 0 }, { cfg: { k: 150, c: 16 }, ms: 200, hold: 260 });
      if (n) A.fade(n, 1, 90);
    },
    bet(c, big) {
      later(220, () => {
        const x = c.bet.x, y = c.bet.y - 6 * c.k, w = sz(c, 40);
        if (big) { impact(c, { x, y }, 0.8, 300); return; }
        part(w, 'boom', null, { x, y, s: 0.25 * c.k, r: rnd(0, 36), o: 1 }, { s: 0.55 * c.k }, { cfg: { k: 320, c: 26 }, ms: 140, hold: 20 });
        burst(w, x, y, 3, 'spark', GUNSP, { from: UP - 0.8, arc: 1.6, d0: 0.4, d1: 0.9, ms: 200, hold: 40, cfg: { k: 300, c: 26 } });
        burst(w, x, y, 1, 'smoke', SMOKE, { from: UP, arc: 0.6, d0: 0.4, d1: 0.7, ms: 480, hold: 100, cfg: { k: 14, c: 6 }, size: 0.9 });
      });
    },
    // 접기: 카드에 총알이 박혀 구멍이 나고, 맞은 카드가 빙글 튕겨 나가며 흐려진다
    fold(c, els, d, o) {
      els.forEach((el, j) => later(j * 90, () => {
        if (!el.isConnected) return;
        const p = now(el), m = p.w / 100;
        impact(c, { x: p.x + rnd(-8, 8) * m, y: p.y + rnd(-10, 10) * m }, p.w / (170 * c.k), 180);
        A.kick(el, { r: (j ? 1 : -1) * 300, y: -140 });
        A.to(el, { y: p.y + 14 * c.k, s: p.s * 0.9 }, { k: 60, c: 12 });
        if (o.mine) faceFade(el, 0, 380); else A.fade(el, 0, 340);
      }));
      return o.mine ? 520 : 460;
    },
    // 올인: 탄창이 나타나 찰칵찰칵 돌다가 멈추고, 한 발이 터진다
    allin(c) {
      const b = c.bet, k = c.k, y = b.y - 64 * k, w = sz(c, 90); // 칩 더미 위에 뜬다
      const cy = cylSpin(c, b.x, y, k, [60, 130, 190, 240, 285, 325, 360], 560);
      later(520, () => {
        if (cy && cy.isConnected) A.kick(cy, { s: 2.5 * k });
        part(w, 'flash', '#FFE9A8', { x: b.x, y, s: 0.4 * k, o: 0.9 }, { s: 1.8 * k }, { cfg: { k: 140, c: 20 }, ms: 260, hold: 40 });
        part(w, 'boom', null, { x: b.x, y, s: 0.4 * k, r: rnd(0, 36), o: 1 }, { s: 1.9 * k }, { cfg: { k: 300, c: 24 }, ms: 160, hold: 30 });
        ring(w, b.x, y, '#E0B85A', { s0: 0.3, s1: 2.4, w: 3 });
        burst(w, b.x, y, 10, 'spark', GUNSP, { d0: 0.8, d1: 1.6, ms: 220, hold: 50, cfg: { k: 280, c: 25 } });
        burst(sz(c, 60), b.x, y, 3, 'smoke', SMOKE, { from: UP - 0.8, arc: 1.6, d0: 0.4, d1: 0.9, ms: 600, hold: 160, cfg: { k: 12, c: 6 }, size: 1.4 });
        eject(c, b.x + 10 * k, y, 1);
      });
    },
    // 이기면: 이긴 사람 쪽에서 테이블 가운데로 총알 세 발이 연달아 박히고 탄피가 튄다. 마지막에 탄창이 찰칵찰칵 돈다
    // 테이블 효과는 시간 배율(q)로 짧아지므로, 소리와 같은 때가 되도록 미루는 시간을 q 로 나눈다
    win(c) {
      const a = c.at, M = c.M, k = c.k, q = c.quick || 1, src = c.bet || a, R = 30 * k * M;
      [[-0.9, -0.3], [0.85, -0.55], [0.1, 0.6]].forEach(([dx, dy], i) => later((80 + i * 150) / q, () => {
        gunshot(c, { x: src.x + rnd(-10, 10) * k, y: src.y }, { x: a.x + dx * R, y: a.y + dy * R * 0.8 }, M * 0.9, 640);
        eject(c, src.x, src.y - 10 * k, i % 2 ? 1 : -1);
      }));
      later(560 / q, () => {
        ring(sz(c, 80 * M), a.x, a.y, '#E0B85A', { s0: 0.3, s1: 2.6, w: 3 });
        part(sz(c, 100), 'rays', null, { x: a.x, y: a.y, s: 0.3 * k * M, o: 0.85 }, { s: 2.2 * k * M }, { cfg: { k: 50, c: 12 }, ms: 420, hold: 380 });
      });
      later(720 / q, () => cylSpin(c, a.x, a.y, 0.9 * k * M, [20, 60, 100, 140, 180, 220].map((ms) => ms / q), 380 / q));
    },
    fly: { lift: 0.18, cfg: { k: 170, c: 19 }, stagger: 22, land(c, p, i) { if (i % 3 === 0) burst(sz(c, 24), p.x, p.y, 2, 'spark', GUNSP, { from: UP - 0.5, arc: 1, d0: 0.4, d1: 0.8, ms: 160, hold: 30, cfg: { k: 300, c: 26 }, size: 0.5 }); } },
  },
  // 수정 해골: 접으면 수정 조각으로 부서지고, 이기면 해골이 빛나다 산산이 부서진다
  skull: {
    tint: '#A66BFF',
    check(c) { rise(c, 40, c.at.x, c.at.y - 10 * c.k, 3, 'shard', SKC, { arc: 1.2, d0: 0.5, d1: 1, rot: 1, ms: 520, hold: 90, cfg: { k: 30, c: 9 }, size: 0.7 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 7 : 4, 'shard', SKC, { delay: 220, d0: 0.5, d1: 1.15, rot: 1, fall: 0.5, ms: 520, hold: 80, cfg: { k: 34, c: 9 }, size: 0.8 }); if (big) ring(sz(c, 44), c.bet.x, c.bet.y, '#A66BFF', { s0: 0.4, s1: 1.8, w: 2.4, delay: 230 }); },
    fold(c, els, d, o) {
      els.forEach((el, j) => {
        flash(el);
        A.kick(el, { s: 0.6 * c.k, r: (j ? 1 : -1) * 30 });
        later((o.mine ? 200 : 140) + j * 50, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          shatter(c, q.x, q.y, q.w * 1.2, o.mine ? 14 : 7, o.mine);
        });
        if (o.mine) later(30, () => ghost({ layer: c.layer }, el, 'ghost', 'rgba(166,107,255,.4)', 220));
      });
      return o.mine ? 360 : 300;
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      part(w, 'flash', '#E9D8FF', { x: b.x, y: b.y, s: 0.4 * c.k, o: 0.9 }, { s: 1.8 * c.k }, { cfg: { k: 90, c: 18 }, ms: 380, hold: 60 });
      part(sz(c, 70), 'skull', null, { x: b.x, y: b.y - 6 * c.k, s: 0.4 * c.k, o: 1 }, { s: 1 * c.k }, { cfg: { k: 140, c: 14 }, ms: 260, hold: 360 });
      ring(w, b.x, b.y, '#FF6EC7', { s0: 0.3, s1: 2.4, w: 3 });
      ring(w, b.x, b.y, '#5EC8FF', { s0: 0.3, s1: 2, w: 2, delay: 100 });
      later(420, () => shatter(c, b.x, b.y - 6 * c.k, 70 * c.k, 14, true));
    },
    win(c) {
      const a = c.at, M = c.M, k = c.k;
      later(c.lag - 80, () => {
        part(sz(c, 90 * M), 'flash', '#E9D8FF', { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.9 }, { s: 1.9 * k * M }, { cfg: { k: 80, c: 17 }, ms: 440, hold: 100 });
        part(sz(c, 70), 'skull', null, { x: a.x, y: a.y - 10 * k, s: 0.3 * k * M, o: 1, r: -10 }, { s: 1.25 * k * M, r: 0 }, { cfg: { k: 120, c: 12 }, ms: 260, hold: 620 });
        ring(sz(c, 80 * M), a.x, a.y, '#FF6EC7', { s0: 0.4, s1: 2.4, w: 3 });
        ring(sz(c, 80 * M), a.x, a.y, '#A66BFF', { s0: 0.4, s1: 2, w: 2.2, delay: 100 });
        ring(sz(c, 80 * M), a.x, a.y, '#5EC8FF', { s0: 0.4, s1: 2.9, w: 1.8, delay: 200 });
      });
      later(c.lag + 600, () => { // 해골이 산산이 부서진다
        shatter(c, a.x, a.y - 10 * k, 90 * k * M, c.mine ? 20 : 12, true);
        if (c.mine) rain(c, c.big ? 22 : 12, 'shard', SKC, { size: 1, ms: 800, gap: 34 });
      });
    },
    fly: { lift: 0.26, cfg: { k: 140, c: 16 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) burst(sz(c, 26), p.x, p.y, 2, 'shard', SKC, { d0: 0.5, d1: 1, rot: 1, fall: 0.5, ms: 380, cfg: { k: 40, c: 9 }, size: 0.55 }); } },
  },
});

// ───────── 리그 세트 (그림은 league-look.js): 리그가 높을수록 훨씬 화려하다 ─────────
// 브론즈는 기본 세트와 거의 같고(청동빛 고리만), 실버부터 은빛 고리·별, 골드는 금화, 플래티넘은 번뜩이는 별빛, 다이아는 보석 조각,
// 마스터는 금빛 빛살, 그랜드마스터는 불씨와 꽃잎, 챌린저는 오로라와 유성이 쏟아진다.
const glint = (c, x, y, col, m, hold) => part(sz(c, 40), 'glint', col, { x, y, s: 0.3 * c.k * m, o: 1, r: 0 }, { s: 1.3 * c.k * m, r: 45 }, { cfg: { k: 110, c: 14 }, ms: 280, hold: hold ?? 140 });
// 유성 하나: (x,y) 에서 (dx,dy) 만큼 긋고 지나간다
function meteor(c, x, y, dx, dy, col, m) {
  const r = (Math.atan2(dy, dx) * 180) / Math.PI, tx = x + dx * c.k, ty = y + dy * c.k;
  part(sz(c, 80), 'meteor', col, { x, y, s: c.k * m, r }, { x: tx, y: ty }, { cfg: { k: 40, c: 12 }, ms: 240, hold: 160 }); // 꼬리
  part(sz(c, 40), 'glint', '#FFFFFF', { x, y, s: 0.2 * c.k * m, r: 0 }, { x: tx, y: ty, s: 0.7 * c.k * m, r: 90 }, { cfg: { k: 40, c: 12 }, ms: 220, hold: 160 }); // 머리
}
function lgSet(L) {
  const lv = L.lv, F = L.fx, R = L.ring, base = SETS.classic;
  const fly = [null, { lift: 0.12, cfg: { k: 140, c: 18 }, stagger: 26 }, { lift: 0.22, cfg: { k: 130, c: 17 }, stagger: 30 }, { lift: 0.24, cfg: { k: 150, c: 18 }, stagger: 26 },
    { lift: 0.28, cfg: { k: 140, c: 17 }, stagger: 28 }, { lift: 0.3, cfg: { k: 130, c: 16 }, stagger: 30 }, { lift: 0.32, cfg: { k: 120, c: 15 }, stagger: 32 }, { lift: 0.36, cfg: { k: 150, c: 16 }, stagger: 24 }][lv];
  return {
    tint: R,
    check(c) {
      const x = c.at.x, y = c.at.y;
      if (lv === 0) return;
      if (lv === 1) return ring(sz(c, 40), x, y, R, { s0: 0.9, s1: 1.7, w: 2 });
      if (lv === 2) { ring(sz(c, 40), x, y, R, { s0: 0.9, s1: 1.8, w: 2 }); burst(sz(c, 40), x, y - 14 * c.k, 1, 'coin', ['#F7CF52'], { from: UP, arc: 0.2, d0: 0.6, d1: 0.8, fall: 0.8, ms: 300, hold: 200, cfg: { k: 40, c: 9 }, size: 0.8 }); return; }
      if (lv === 3) return glint(c, x + 20 * c.k, y - 22 * c.k, '#C5D6FF', 1);
      if (lv === 4) { ring(sz(c, 44), x, y, '#A6ECFF', { s0: 0.9, s1: 1.9, w: 2 }); burst(sz(c, 40), x, y - 18 * c.k, 3, 'tri', F, { from: UP - 0.7, arc: 1.4, d0: 0.5, d1: 0.9, rot: 1, ms: 460, cfg: { k: 30, c: 9 }, size: 0.6 }); return; }
      if (lv === 5) { part(sz(c, 60), 'rays', null, { x, y: y - 20 * c.k, s: 0.2 * c.k, o: 0.85 }, { s: 0.6 * c.k }, { cfg: { k: 90, c: 14 }, ms: 320, hold: 200 }); burst(sz(c, 40), x, y - 20 * c.k, 3, 'star', F, { d0: 0.5, d1: 0.9, rot: 1, ms: 480, cfg: { k: 30, c: 9 }, size: 0.6 }); return; }
      if (lv === 6) return rise(c, 44, x, y - 8 * c.k, 4, 'ember', F, { arc: 1.2, d0: 0.8, d1: 1.6, ms: 700, hold: 200, cfg: { k: 14, c: 6 }, size: 0.8 });
      meteor(c, x - 44, y - 46 * c.k, 88, 30, '#B9F8FF', 0.8);
      burst(sz(c, 40), x, y - 20 * c.k, 3, 'star', F, { delay: 120, d0: 0.5, d1: 0.9, rot: 1, ms: 520, cfg: { k: 26, c: 8.5 }, size: 0.6 });
    },
    bet(c, big) {
      const x = c.bet.x, y = c.bet.y, w = sz(c, 44);
      if (lv === 0) return;
      if (lv === 1) return burst(w, x, y, big ? 3 : 2, 'star', F, { delay: 240, d0: 0.5, d1: 0.9, rot: 1, ms: 420, cfg: { k: 34, c: 9 }, size: 0.6 });
      if (lv === 2) return burst(w, x, y, big ? 5 : 3, 'coin', ['#F7CF52'], { delay: 220, from: UP - 0.9, arc: 1.8, d0: 0.6, d1: 1.2, fall: 0.9, ms: 340, hold: 180, cfg: { k: 34, c: 8 }, size: 0.8 });
      if (lv === 3) { burst(w, x, y, big ? 6 : 4, 'spark', ['#FFFFFF', '#C5D6FF'], { delay: 220, d0: 0.6, d1: 1.1, ms: 190, hold: 30, cfg: { k: 320, c: 26 } }); if (big) later(240, () => glint(c, x, y - 10 * c.k, '#C5D6FF', 1.1)); return; }
      if (lv === 4) return burst(w, x, y, big ? 6 : 4, 'tri', F, { delay: 230, d0: 0.5, d1: 1.1, rot: 1, fall: 0.4, ms: 520, cfg: { k: 34, c: 9 }, size: 0.75 });
      if (lv === 5) { burst(w, x, y, big ? 5 : 3, 'star', F, { delay: 230, d0: 0.5, d1: 1.05, rot: 1, ms: 560, cfg: { k: 26, c: 8.5 }, size: 0.75 }); if (big) ring(w, x, y, R, { s0: 0.4, s1: 1.8, w: 2.4, delay: 230 }); return; }
      if (lv === 6) { rise(c, 44, x, y, big ? 6 : 4, 'ember', F, { delay: 220, arc: 1.4, d0: 0.7, d1: 1.5, ms: 640, hold: 160, cfg: { k: 16, c: 6.5 }, size: 0.75 }); if (big) ring(w, x, y, '#FF9DB0', { s0: 0.4, s1: 1.8, w: 2.4, delay: 230 }); return; }
      burst(w, x, y, big ? 7 : 4, 'star', F, { delay: 220, d0: 0.6, d1: 1.2, rot: 1, ms: 600, cfg: { k: 26, c: 8.5 }, size: 0.75 });
      ring(w, x, y, '#7CF2FF', { s0: 0.4, s1: big ? 2 : 1.5, w: 2.2, delay: 230 });
      if (big) ring(w, x, y, '#B9A6FF', { s0: 0.4, s1: 2.5, w: 1.6, delay: 320 });
    },
    // 접기: 브론즈·실버는 기본처럼(실버는 은빛 고리), 골드 금화, 플래티넘 한 점의 빛, 다이아 보석 조각, 마스터 금가루, 그랜드마스터 불씨, 챌린저 유성
    fold(c, els, d, o) {
      const big = o.mine;
      if (lv <= 1) {
        const ms = base.fold(c, els, d, o);
        if (lv === 1) later(ms * 0.6, () => ring({ layer: c.layer, w: d.w * 1.2 }, d.x, d.y, R, { s0: 0.4, s1: 1.4, w: 2 }));
        return ms;
      }
      els.forEach((el, j) => {
        const p = now(el), sg = j ? 1 : -1, t = big ? toward(p, d, 0.5) : { x: p.x + sg * 4 * c.k, y: p.y - 12 * c.k };
        if (lv === 4) { // 보석처럼 부서진다
          flash(el);
          A.to(el, { r: p.r + sg * 10 }, { k: 200, c: 20 });
          later((big ? 240 : 160) + j * 30, () => {
            if (!el.isConnected) return;
            const q = now(el);
            hide(el);
            burst({ layer: c.layer, w: q.w * 1.2 }, q.x, q.y, big ? 10 : 5, 'tri', F, { d0: 0.35, d1: 1, rot: 1, fall: 0.7, ms: 560, hold: 120, cfg: { k: 36, c: 9 }, size: big ? 1.1 : 0.75 });
            ring({ layer: c.layer, w: q.w }, q.x, q.y, '#A6ECFF', { s0: 0.6, s1: 1.7, w: 2 });
          });
          return;
        }
        if (lv === 6) { // 불씨가 되어 날아오른다
          flash(el);
          A.to(el, { x: t.x + sg * (big ? 20 : 4) * c.k, y: t.y, r: p.r + sg * 14 }, { k: big ? 50 : 70, c: 12 });
          faceFade(el, 0, big ? 560 : 380);
          for (let i = 0; i < (big ? 10 : 5); i++) later(30 + i * (big ? 50 : 60), () => {
            if (!el.isConnected) return;
            const q = now(el), ox = (Math.random() - 0.5) * q.w * 0.8, oy = (Math.random() - 0.5) * q.w * 1.2;
            part({ layer: c.layer, w: q.w }, 'ember', F[i % F.length], { x: q.x + ox, y: q.y + oy, s: (big ? 1.1 : 0.65) * c.k, o: 0.95 },
              { x: q.x + ox * 1.4 + rnd(-10, 10) * c.k, y: q.y + oy - rnd(40, 80) * c.k * (big ? 1.3 : 0.6) }, { cfg: { k: 12, c: 5 }, ms: 480, hold: 220 });
          });
          return;
        }
        if (lv === 7) { // 빛나는 점이 되어 유성처럼 날아간다
          flash(el);
          A.to(el, { x: t.x, y: t.y, s: p.s * 0.05, r: p.r + sg * 200 }, { k: big ? 120 : 160, c: 18 });
          later((big ? 220 : 160) + j * 30, () => {
            if (!el.isConnected) return;
            const q = now(el);
            hide(el);
            meteor(c, q.x, q.y, sg * (big ? 120 : 60), -(big ? 110 : 60), j ? '#B9A6FF' : '#7CF2FF', big ? 1.1 : 0.7);
            burst({ layer: c.layer, w: (big ? 50 : 26) * c.k }, q.x, q.y, big ? 6 : 3, 'star', F, { d0: 0.5, d1: 1.1, rot: 1, ms: 520, cfg: { k: 26, c: 8.5 }, size: big ? 0.85 : 0.6 });
          });
          return;
        }
        // 골드 · 플래티넘 · 마스터: 번쩍이며 돌아 작아지고, 금화 · 빛 한 점 · 금가루로 흩어진다
        if (lv === 2) sheen(el); else flash(el);
        A.to(el, { x: t.x + sg * (big ? 22 : 4) * c.k, y: t.y, r: p.r + sg * (lv === 3 ? 90 : 240), s: p.s * 0.06 }, { k: big ? 70 : 110, c: big ? 13 : 16 });
        if (lv === 5) for (let i = 0; i < (big ? 6 : 3); i++) later(60 + i * 55, () => {
          if (!el.isConnected) return;
          const q = now(el);
          burst({ layer: c.layer, w: Math.max(24, q.w * 2) }, q.x, q.y, 2, i % 2 ? 'star' : 'dot', F, { d0: 0.4, d1: 0.9, rot: 1, fall: 0.6, ms: 420, cfg: { k: 34, c: 9 }, size: big ? 0.8 : 0.55 });
        });
        later(big ? 400 : 300, () => {
          if (!el.isConnected) return;
          const q = now(el);
          hide(el);
          if (lv === 3) glint(c, q.x, q.y, '#C5D6FF', big ? 1.4 : 0.8);
          else {
            ring({ layer: c.layer, w: (big ? 60 : 30) * c.k }, q.x, q.y, R, { s0: 0.3, s1: 1.6, w: 2.5 });
            if (lv === 2) burst({ layer: c.layer, w: (big ? 50 : 26) * c.k }, q.x, q.y, big ? 4 : 2, 'coin', ['#F7CF52'], { d0: 0.6, d1: 1.2, fall: 0.9, ms: 360, hold: 160, cfg: { k: 30, c: 8 }, size: big ? 0.9 : 0.6 });
          }
        });
      });
      return [0, 0, o.mine ? 460 : 360, o.mine ? 460 : 360, o.mine ? 400 : 300, o.mine ? 480 : 380, o.mine ? 620 : 460, o.mine ? 420 : 340][lv];
    },
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      if (lv === 0) { ring(w, b.x, b.y, R, { s0: 0.3, s1: 2.4, w: 3 }); ring(w, b.x, b.y, '#FFE3C2', { s0: 0.3, s1: 1.7, w: 2, delay: 110 }); return; }
      part(w, 'flash', L.flash, { x: b.x, y: b.y, s: 0.4 * c.k, o: 0.8 }, { s: (1.3 + lv * 0.12) * c.k }, { cfg: { k: 90, c: 18 }, ms: 360, hold: 60 });
      ring(w, b.x, b.y, R, { s0: 0.3, s1: 2.3 + lv * 0.08, w: 3 });
      ring(w, b.x, b.y, lv >= 6 ? L.fx[1] : '#FFFFFF', { s0: 0.3, s1: 1.8, w: 2, delay: 110, o: 0.85 });
      if (lv >= 4) ring(w, b.x, b.y, L.fx[1], { s0: 0.3, s1: 2.9, w: 1.8, delay: 220 });
      if (lv >= 5) part(sz(c, 100), raysOf(lv), null, { x: b.x, y: b.y, s: 0.3 * c.k, o: 0.9 }, { s: 1.6 * c.k }, { cfg: { k: 60, c: 12 }, ms: 420, hold: 420 });
      const kind = lv === 2 ? 'coin' : lv === 4 ? 'tri' : lv === 6 ? 'ember' : 'star';
      burst(sz(c, 80), b.x, b.y, 4 + lv * 2, kind, lv === 2 ? ['#F7CF52'] : F, { delay: 80, d0: 0.8, d1: 1.4 + lv * 0.05, rot: 1, fall: kind === 'coin' ? 1 : kind === 'tri' ? 0.5 : 0, ms: 640, hold: 220, cfg: { k: 24, c: 7.5 }, size: 0.9 });
      if (lv === 3) later(120, () => glint(c, b.x, b.y - 10 * c.k, '#C5D6FF', 1.8, 200));
      if (lv === 6) bloom(c, b.x, b.y, 80, 8, ['#FF9DB0', '#FFC9A8', '#FFE6DC'], { d: 0.8, s: 1.1 });
      if (lv === 7) { meteor(c, b.x - 70 * c.k, b.y - 70 * c.k, 140, 60, '#7CF2FF', 1); later(140, () => meteor(c, b.x + 70 * c.k, b.y - 80 * c.k, -150, 70, '#B9A6FF', 1)); later(200, () => glint(c, b.x, b.y, '#B9F8FF', 2.2, 200)); }
    },
    win(c) {
      const a = c.at, M = c.M, k = c.k;
      if (lv === 0) { // 기본 세트의 이겼을 때를 청동빛으로
        later(c.lag - 60, () => {
          ring(sz(c, 70 * M), a.x, a.y, R, { s0: 0.5, s1: 2.4, w: 3 });
          ring(sz(c, 70 * M), a.x, a.y, '#FFE3C2', { s0: 0.5, s1: 1.8, w: 2, delay: 110, o: 0.8 });
          burst(sz(c, 60 * M), a.x, a.y, c.mine ? 12 : 7, 'dot', F, { from: UP - 1.25, arc: 2.5, d0: 0.8, d1: 1.6, fall: 0.5, ms: 560, hold: 160, cfg: { k: 34, c: 8 }, size: 0.8 });
        });
        return;
      }
      later(c.lag - 80, () => {
        part(sz(c, 90 * M), 'flash', L.flash, { x: a.x, y: a.y, s: 0.4 * k * M, o: 0.9 }, { s: (1.6 + lv * 0.15) * k * M }, { cfg: { k: 80, c: 17 }, ms: 440, hold: 90 + lv * 10 });
        if (lv >= 5) part(sz(c, 100), raysOf(lv), null, { x: a.x, y: a.y, s: 0.3 * k * M, o: 0.95 }, { s: (2 + lv * 0.1) * k * M }, { cfg: { k: 40, c: 10 }, ms: 520, hold: 700 + lv * 60 });
        ring(sz(c, 80 * M), a.x, a.y, R, { s0: 0.4, s1: 2.4, w: 3.2 });
        ring(sz(c, 80 * M), a.x, a.y, lv >= 4 ? F[1] : '#FFFFFF', { s0: 0.4, s1: 1.9, w: 2, delay: 110 });
        if (lv >= 3) ring(sz(c, 80 * M), a.x, a.y, F[lv >= 4 ? 2 : 1], { s0: 0.4, s1: 3, w: 2, delay: 220 });
        const kind = lv === 2 ? 'coin' : lv === 4 ? 'tri' : lv === 6 ? 'ember' : 'star', many = (c.mine ? 8 : 5) + lv * (c.mine ? 2 : 1);
        burst(sz(c, 80 * M), a.x, a.y, many, kind, lv === 2 ? ['#F7CF52'] : F, { from: UP - 1.4, arc: 2.8, d0: 0.9, d1: 1.7 + lv * 0.05, rot: 1, fall: kind === 'coin' ? 1.3 : kind === 'tri' ? 0.8 : kind === 'ember' ? -0.3 : 0.4, ms: 760, hold: 300 + lv * 20, cfg: { k: 20, c: 6.5 }, size: 1 });
        if (lv === 2 || lv === 5) burst(sz(c, 70 * M), a.x, a.y, c.mine ? 8 : 4, 'coin', ['#F7CF52'], { from: UP - 1.1, arc: 2.2, d0: 1, d1: 1.8, fall: 1.3, ms: 520, hold: 380, cfg: { k: 22, c: 6.5 }, size: 0.9, delay: 120 });
        if (lv === 3) for (let i = 0; i < (c.mine ? 4 : 2); i++) later(100 + i * 120, () => glint(c, a.x + rnd(-50, 50) * k * M, a.y - rnd(10, 60) * k * M, i % 2 ? '#FFFFFF' : '#C5D6FF', rnd(1, 1.6)));
        if (lv === 6) { bloom(c, a.x, a.y, 90 * M, c.mine ? 12 : 8, ['#FF9DB0', '#FFC9A8', '#FFE6DC', '#FF7A7A'], { d: 0.8, s: 1.2 * Math.sqrt(M), ms: 640, hold: 320 }); rise(c, 90 * M, a.x, a.y, c.mine ? 14 : 7, 'ember', F, { arc: 1.8, d0: 1.1, d1: 2.6, ms: 1000, hold: 420, cfg: { k: 9, c: 4.6 }, size: 1, delay: 120 }); }
        if (lv === 7) {
          const n = (c.mine ? 5 : 2) + (c.big ? 2 : 0);
          for (let i = 0; i < n; i++) later(80 + i * 120, () => meteor(c, a.x + rnd(-110, 30) * k, a.y - rnd(90, 150) * k, rnd(110, 170), rnd(60, 110), i % 2 ? '#B9A6FF' : '#7CF2FF', rnd(0.9, 1.3)));
          for (let i = 0; i < (c.mine ? 3 : 1); i++) later(200 + i * 180, () => { const ang = UP + (i % 2 ? 1 : -1) * rnd(0.3, 1.1), dd = rnd(70, 130) * k * M; firework(c, a.x + Math.cos(ang) * dd, a.y + Math.sin(ang) * dd, M * rnd(0.8, 1.1), i % 2 ? ['#7CF2FF', '#FFFFFF', '#B9A6FF'] : ['#B9A6FF', '#7CFFD4', '#FFFFFF']); });
        }
        if (c.mine && lv >= 3) rain(c, (c.big ? 18 : 10) + lv * 2, lv === 4 ? 'tri' : 'star', F, { size: 0.85, ms: 850, gap: 36 });
        if (c.big) later(260, () => ring(sz(c, 80 * M), a.x, a.y, R, { s0: 0.5, s1: 3.2, w: 2.5 }));
      });
    },
    ...(fly ? { fly: { ...fly, land(c, p, i) {
      if (lv === 1 || i % 2) return;
      if (lv === 2) burst(sz(c, 26), p.x, p.y, 1, 'coin', ['#F7CF52'], { d0: 0.5, d1: 0.9, fall: 0.8, ms: 300, hold: 120, cfg: { k: 40, c: 9 }, size: 0.6 });
      else if (lv === 3) burst(sz(c, 24), p.x, p.y, 2, 'spark', ['#FFFFFF', '#C5D6FF'], { d0: 0.6, d1: 1, ms: 160, hold: 20, cfg: { k: 320, c: 26 } });
      else if (lv === 4) burst(sz(c, 26), p.x, p.y, 2, 'tri', F, { d0: 0.5, d1: 1, rot: 1, fall: 0.5, ms: 380, cfg: { k: 40, c: 9 }, size: 0.55 });
      else if (lv === 6) rise(c, 24, p.x, p.y, 1, 'ember', F, { arc: 1, size: 0.6, d0: 1, d1: 1.8, ms: 600, hold: 120, cfg: { k: 16, c: 6 } });
      else burst(sz(c, 26), p.x, p.y, 2, 'star', F, { d0: 0.5, d1: 1, rot: 1, ms: 460, cfg: { k: 26, c: 8.5 }, size: 0.55 });
    } } } : {}),
  };
}
for (const L of LG) SETS[L.id] = lgSet(L);

const of = (set) => SETS[set] || SETS.classic;

export function check(set, c) { if (!A.reduced) of(set).check(c); }
export function bet(set, c, big) { if (!A.reduced) of(set).bet(c, big); }
// 카드를 접는다. 세트마다 접히는 모습과 소리가 다르다. o.mine 이면 내 카드(앞면).
// 돌려주는 값: 카드를 지워도 되는 때(ms)
export function fold(set, c, els, d, o) {
  o = o || {};
  if (!Snd.card(set, 'fold')) Snd.fold();
  if (!els.length) return 0;
  if (A.reduced) { // 움직임 줄이기: 그 자리에서 흐려진다
    els.forEach((el) => (o.mine ? faceFade(el, 0, 180) : A.fade(el, 0, 180)));
    return 200;
  }
  return of(set).fold(c, els, d, o);
}
export function allin(set, c) {
  Snd.allin();
  Snd.card(set, 'allin');
  if (!A.reduced) of(set).allin(c);
}
// 팟을 가져갈 때: 팟에서 그 사람의 색으로 한 번 울리고, 칩이 도착할 즈음 이긴 사람의 효과가 터진다
// c.quick: 시간 배율 (테이블 효과는 0.6 으로 짧게). 이 안에서 만들거나 미룬 효과가 모두 그 배율을 쓴다.
export function win(set, c) {
  Snd.card(set, 'win');
  if (A.reduced) return;
  const s = of(set);
  c = { M: c.mine ? 1.45 : 1, lag: 300, ...c };
  const f0 = FXT.f;
  FXT.f = c.quick || 1;
  try {
    if (c.pot && !c.table) ring(sz(c, 56), c.pot.x, c.pot.y, s.tint || c.hi || '#FFFFFF', { s0: 0.4, s1: 1.9, w: 2.5 });
    s.win(c);
  } finally { FXT.f = f0; }
}
// 팟에서 칩이 날아가는 모습 (chips.js 의 give/discard 에 넘긴다)
export function flight(set, c) {
  const f = of(set).fly;
  if (!f || A.reduced) return {};
  return { lift: f.lift, cfg: f.cfg, stagger: f.stagger, each: (chip, i) => { if (chip.el.isConnected) f.land(c, A.st(chip.el), i); } };
}
