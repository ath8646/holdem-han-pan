// 세트(카드 + 칩 + 효과)의 효과: 체크 · 콜/베팅/레이즈 · 올인 · 폴드 · 이겼을 때(팟을 가져갈 때와 칩이 날아가는 모습).
// 칩과 이 효과들은 테이블의 모든 사람에게 보이고, 그 사람의 자리에서만 난다. 카드 그림은 decks.js (내 화면에서만).
// c = { layer: 효과를 올릴 곳, at: 캐릭터 자리 {x,y}, bet: 칩을 내는 자리 {x,y}, k: 화면 배율, hi: 리그 강조색, small: 작은 화면(미리보기) }
//     이겼을 때는 더해서 { pot: 팟 자리, area: 펠트 {x0,y0,x1,y1}, mine: 나, big: 큰 팟, M: 크기 배율, lag: 칩이 도착할 때까지(ms) }
import * as A from './anim.js';
import { Snd } from './sound.js';
import { part, ring, burst, ghost, PEARL, faceFade, flash, sheen, again, CROWN_G, FXT, later } from './decks.js';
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
// 꽃잎이 돌며 피어난다
function bloom(c, x, y, w, n, colors, o) {
  const base = rnd(0, P2), cw = w * c.k;
  for (let i = 0; i < n; i++) {
    const a = base + (P2 * i) / n, d = cw * (o.d || 0.9);
    part(sz(c, w), 'petal', colors[i % colors.length], { x, y, s: 0.4 * c.k, r: (a * 180) / Math.PI + 90, o: 0.95 },
      { x: x + Math.cos(a + 0.5) * d, y: y + Math.sin(a + 0.5) * d, s: (o.s || 1.1) * c.k, r: (a * 180) / Math.PI + 160 }, { cfg: { k: 48, c: 10 }, ms: o.ms || 520, hold: o.hold ?? 220 });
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
Object.assign(SETS, {
});

// ───────── 리그 세트 (그림은 league-look.js): 리그가 높을수록 훨씬 화려하다 ─────────
// 브론즈는 기본 세트와 거의 같고(청동빛 고리만), 실버부터 은빛 고리·별, 골드는 금화, 플래티넘은 번뜩이는 별빛, 다이아는 보석 조각,
// 마스터는 금빛 빛살, 그랜드마스터는 불씨와 꽃잎, 챌린저는 오로라와 유성이 쏟아진다.
const glint = (c, x, y, col, m, hold) => part(sz(c, 40), 'glint', col, { x, y, s: 0.3 * c.k * m, o: 1, r: 0 }, { s: 1.3 * c.k * m, r: 45 }, { cfg: { k: 110, c: 14 }, ms: 280, hold: hold ?? 140 });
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
      if (lv === 6) rise(c, 44, x, y - 8 * c.k, 4, 'ember', F, { arc: 1.2, d0: 0.8, d1: 1.6, ms: 700, hold: 200, cfg: { k: 14, c: 6 }, size: 0.8 });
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
