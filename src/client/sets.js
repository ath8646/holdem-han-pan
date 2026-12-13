// 세트(카드 + 칩 + 효과)의 행동 효과: 체크 · 콜/베팅/레이즈 · 폴드 · 올인.
// 칩과 이 효과들은 테이블의 모든 사람에게 보이고, 그 사람의 자리에서만 난다. 카드 그림은 decks.js (내 화면에서만).
// c = { layer: 효과를 올릴 곳, at: 캐릭터 자리 {x,y}, bet: 칩을 내는 자리 {x,y}, k: 화면 배율, hi: 리그 강조색, small: 작은 화면(미리보기) }
import * as A from './anim.js';
import { Snd } from './sound.js';
import { part, ring, burst, gearSvg, PEARL } from './decks.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const P2 = Math.PI * 2, UP = -Math.PI / 2;
const sz = (c, w) => ({ layer: c.layer, w: w * c.k });
// 종이학 한 마리 (카드 뒷면의 종이학과 같은 그림)
const CRANE = (a, b, c) => '<svg viewBox="-36 -36 72 62"><path d="M0-6L-34-20-9 7z" fill="' + a + '"/><path d="M0-6L34-20 9 7z" fill="' + b + '"/><path d="M-9 7L0-6 9 7 0 24z" fill="' + a + '"/><path d="M0-6L9 7 0 24z" fill="' + c + '"/><path d="M-3.5-5L0-34 3.5-5z" fill="' + a + '"/><path d="M0-34l9 4-8 3z" fill="' + b + '"/></svg>';
const CRANES = [CRANE('#FFFFFF', '#F1DFD0', '#E7D2C0'), CRANE('#E0483B', '#B02A20', '#8E2219'), CRANE('#FBF3EA', '#EAD9C6', '#D9C2A8')];
// 종이학 떼가 부채꼴로 날아오른다
function flock(c, x, y, n, w) {
  const cw = w * c.k;
  for (let i = 0; i < n; i++) {
    const a = UP + (i - (n - 1) / 2) * (2.3 / n) + rnd(-0.12, 0.12), d = cw * rnd(1, 1.9), sc = c.k * rnd(0.75, 1.05);
    const el = part(sz(c, w), 'crane', null, { x, y, s: sc * 0.5, r: (a - UP) * 40, o: 0 }, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: sc, r: (a - UP) * 25 }, { html: CRANES[i % 3], cfg: { k: 26, c: 7.5 }, ms: 420, hold: 420 + i * 25 });
    if (el) { A.fade(el, 1, 120); for (let f = 1; f <= 3; f++) later(f * 130 + i * 20, () => { if (el.isConnected) A.kick(el, { s: -1.2 * sc }); }); } // 날갯짓
  }
}
const later = (ms, fn) => A.wait(ms).then(fn);

// 위로 날아오르는 조각들 (부채꼴)
const rise = (c, w, x, y, n, kind, colors, o) => burst(sz(c, w), x, y, n, kind, colors, { from: UP - (o.arc || 1.2) / 2, arc: o.arc || 1.2, d0: o.d0 ?? 0.6, d1: o.d1 ?? 1.2, ms: o.ms || 560, hold: o.hold ?? 90, cfg: o.cfg || { k: 30, c: 8 }, size: o.size, rot: o.rot, fall: o.fall });
// 톱니바퀴 하나가 똑딱이며 돈다
function gear(c, x, y, w, teeth, steps, dir, o) {
  const n = part(sz(c, w), 'gear', null, { x, y, s: (w * c.k) / 40, r: 0, o: 0 }, null, { html: gearSvg('', teeth), hold: (steps + 1) * 80 + (o?.hold || 0), ms: 220 });
  if (!n) return;
  A.fade(n, 1, 120);
  for (let i = 1; i <= steps; i++) later(i * 80, () => { if (n.isConnected) A.to(n, { r: dir * (360 / teeth) * i * 2 }, { k: 900, c: 42 }); });
}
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

export const SETS = {
  classic: {
    check() {},
    bet() {},
    fold() {},
    allin(c) {
      const b = c.bet, w = sz(c, 80);
      ring(w, b.x, b.y, c.hi || '#fff', { s0: 0.3, s1: 2.6, w: 3 });
      ring(w, b.x, b.y, 'rgba(255,255,255,.7)', { s0: 0.3, s1: 1.8, w: 2, delay: 110 });
    },
  },
  // 종이학: 종이 조각과 종이학이 날아오른다
  crane: {
    check(c) { flock(c, c.at.x, c.at.y - 14 * c.k, 1, 34); burst(sz(c, 40), c.at.x, c.at.y - 10 * c.k, 2, 'tri', ['#F8F1E1', '#C8372D'], { rot: 1, d0: 0.5, d1: 0.9, fall: 0.3, ms: 420 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 5 : 3, 'tri', ['#F8F1E1', '#C8372D', '#FFFFFF'], { delay: 240, d0: 0.5, d1: 1, rot: 1, fall: 0.35, ms: 460, cfg: { k: 70, c: 12 } }); },
    fold(c, els) { els.forEach((el, j) => { A.to(el, { y: A.st(el).y - 34 * c.k, r: (j ? 1 : -1) * rnd(70, 110), s: A.st(el).s * 0.8 }, { k: 70, c: 10 }); A.fade(el, 0, 420); }); burst(sz(c, 44), c.at.x, c.at.y, 3, 'tri', ['#F8F1E1', '#C8372D'], { d0: 0.6, d1: 1, rot: 1, fall: 0.3, ms: 460 }); },
    allin(c) {
      const b = c.bet;
      ring(sz(c, 80), b.x, b.y, '#C8372D', { s0: 0.3, s1: 2.2, w: 3 });
      flock(c, b.x, b.y - 6 * c.k, 7, 80);
      burst(sz(c, 70), b.x, b.y, 8, 'tri', ['#C8372D', '#F8F1E1'], { delay: 120, d0: 0.6, d1: 1.3, rot: 1, fall: 0.5, ms: 560, cfg: { k: 50, c: 10 } });
    },
  },
  // 눈꽃: 서리 고리와 눈송이
  frost: {
    check(c) { ring(sz(c, 44), c.at.x, c.at.y, '#A9E6FF', { s0: 0.9, s1: 1.9, w: 2 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 4, 'dot', ['#FFFFFF', '#CFF1FF'], { delay: 240, d0: 0.5, d1: 1, fall: 0.4, ms: 700, cfg: { k: 26, c: 9 }, size: 0.7 }); if (big) ring(sz(c, 44), c.bet.x, c.bet.y, '#A9E6FF', { s0: 0.5, s1: 1.6, w: 2, delay: 240 }); },
    fold(c, els) { els.forEach((el) => A.fade(el, 0, 160)); els.forEach((el) => { const s = A.st(el); burst(sz(c, 40), s.x, s.y, 5, 'tri', ['#FFFFFF', '#A9E6FF', '#CFF1FF'], { d0: 0.5, d1: 1.2, rot: 1, fall: 0.5, ms: 420, cfg: { k: 60, c: 11 } }); }); },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'flash', '#DFF6FF', { x: b.x, y: b.y, s: 0.4 * c.k, o: 0.8 }, { s: 1.6 * c.k }, { cfg: { k: 90, c: 18 }, ms: 360, hold: 60 });
      ring(sz(c, 80), b.x, b.y, '#FFFFFF', { s0: 0.3, s1: 2.6, w: 3 });
      ring(sz(c, 80), b.x, b.y, '#A9E6FF', { s0: 0.3, s1: 2, w: 2, delay: 120 });
      burst(sz(c, 90), b.x, b.y, 6, 'flake', ['#FFFFFF', '#CFF1FF'], { d0: 0.8, d1: 1.4, rot: 1, ms: 640, hold: 200, cfg: { k: 34, c: 9 }, size: 1.2 });
      burst(sz(c, 70), b.x, b.y, 10, 'dot', ['#FFFFFF', '#A9E6FF'], { delay: 80, d0: 0.7, d1: 1.5, fall: 0.6, ms: 760, cfg: { k: 22, c: 8 }, size: 0.7 });
    },
  },
  // 반딧불: 불빛이 떠오른다
  firefly: {
    check(c) { rise(c, 44, c.at.x, c.at.y - 8 * c.k, 3, 'glow', ['#7CFFD4', '#C9FFF0'], { arc: 1.4, size: 0.8 }); },
    bet(c, big) { rise(c, 44, c.bet.x, c.bet.y, big ? 5 : 3, 'glow', ['#7CFFD4', '#C9FFF0'], { arc: 1.6, size: 0.8, d1: big ? 1.5 : 1.1 }); },
    fold(c, els) { els.forEach((el) => { const s = A.st(el); A.fade(el, 0, 300); rise(c, 40, s.x, s.y, 3, 'glow', ['#7CFFD4', '#C9FFF0'], { arc: 1.8, size: 0.7 }); }); },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'flash', '#7CFFD4', { x: b.x, y: b.y, s: 0.5 * c.k, o: 0.55 }, { s: 1.8 * c.k }, { cfg: { k: 40, c: 12 }, ms: 520, hold: 120 });
      burst(sz(c, 90), b.x, b.y, 16, 'glow', ['#7CFFD4', '#C9FFF0', '#5CF0C4'], { d0: 0.7, d1: 1.9, ms: 900, hold: 260, cfg: { k: 16, c: 6.5 }, size: 0.9 });
      rise(c, 70, b.x, b.y, 6, 'glow', ['#F2FFFB', '#7CFFD4'], { arc: 1, d0: 1.4, d1: 2.4, ms: 800, hold: 300, cfg: { k: 12, c: 5.5 }, size: 1.1 });
    },
  },
  // 번개: 번쩍이며 불꽃이 튄다
  bolt: {
    check(c) { part(sz(c, 44), 'star', '#FFE98A', { x: c.at.x, y: c.at.y - 26 * c.k, s: 0.6 * c.k, r: 0 }, { s: 1.4 * c.k, r: 45 }, { cfg: { k: 400, c: 30 }, ms: 160, hold: 40 }); burst(sz(c, 44), c.at.x, c.at.y - 26 * c.k, 3, 'spark', ['#FFD83D'], { d0: 0.4, d1: 0.7, ms: 160, hold: 20, cfg: { k: 320, c: 26 } }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 6 : 3, 'spark', ['#FFD83D', '#FFF3B0'], { delay: 220, d0: 0.6, d1: 1.1, ms: 180, hold: 30, cfg: { k: 320, c: 26 } }); },
    fold(c, els, d) { els.forEach((el, j) => { A.to(el, { x: d.x + j * 6, y: d.y, r: 30, s: d.s }, { k: 640, c: 40 }); A.fade(el, 0, 200); }); burst(sz(c, 40), c.at.x, c.at.y, 3, 'spark', ['#FFD83D'], { d0: 0.5, d1: 0.9, ms: 160, hold: 20, cfg: { k: 320, c: 26 } }); },
    allin(c) {
      const b = c.bet;
      part(sz(c, 80), 'zap', '#FFD83D', { x: b.x, y: b.y, s: 1.05 * c.k, o: 1 }, { s: 1.15 * c.k }, { cfg: { k: 300, c: 24 }, ms: 260, hold: 110 });
      part(sz(c, 80), 'flash', '#FFF6C2', { x: b.x, y: b.y, s: 0.5 * c.k, o: 0.95 }, { s: 2 * c.k }, { cfg: { k: 160, c: 22 }, ms: 260, hold: 40 });
      ring(sz(c, 80), b.x, b.y, '#FFD83D', { s0: 0.3, s1: 2.5, w: 3, cfg: { k: 110, c: 20 } });
      burst(sz(c, 80), b.x, b.y, 10, 'spark', ['#FFD83D', '#FFF3B0', '#FFFFFF'], { d0: 0.8, d1: 1.6, ms: 220, hold: 60, cfg: { k: 300, c: 26 } });
      later(160, () => burst(sz(c, 60), b.x, b.y, 6, 'spark', ['#FFD83D'], { d0: 0.6, d1: 1.2, ms: 180, hold: 30, cfg: { k: 300, c: 26 } }));
    },
  },
  // 톱니바퀴: 톱니가 똑딱이며 돈다
  gear: {
    check(c) { gear(c, c.at.x + 22 * c.k, c.at.y - 22 * c.k, 22, 10, 2, 1); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 5 : 3, 'dot', ['#E3BC5A', '#B8892E'], { delay: 230, d0: 0.5, d1: 0.9, ms: 260, size: 0.6 }); if (big) gear(c, c.bet.x, c.bet.y, 30, 12, 3, 1); },
    fold(c, els, d) {
      els.forEach((el, j) => {
        const r0 = A.st(el).r;
        for (let i = 1; i <= 3; i++) later(60 * i, () => { if (el.isConnected) A.set(el, { r: r0 + (j ? 1 : -1) * 30 * i }); });
        later(200, () => { A.to(el, { x: d.x + j * 6, y: d.y, s: d.s }, { k: 260, c: 26 }); A.fade(el, 0, 220); });
      });
    },
    allin(c) {
      const b = c.bet;
      gear(c, b.x - 14 * c.k, b.y - 6 * c.k, 62, 12, 6, 1, { hold: 120 });
      gear(c, b.x + 30 * c.k, b.y + 16 * c.k, 38, 8, 6, -1, { hold: 120 });
      ring(sz(c, 80), b.x, b.y, '#C9A24A', { s0: 0.4, s1: 2.3, w: 3, delay: 380 });
      burst(sz(c, 80), b.x, b.y, 10, 'dot', ['#E3BC5A', '#B8892E', '#FFF1C2'], { delay: 380, d0: 0.7, d1: 1.4, ms: 340, size: 0.8, cfg: { k: 140, c: 18 } });
    },
  },
  // 자개: 자개 빛 꽃잎과 별
  najeon: {
    check(c) { part(sz(c, 44), 'star', PEARL[Math.floor(rnd(0, 4))], { x: c.at.x + 20 * c.k, y: c.at.y - 20 * c.k, s: 0.4 * c.k, r: 0 }, { s: 1.5 * c.k, r: 90 }, { cfg: { k: 90, c: 14 }, ms: 420, hold: 140 }); },
    bet(c, big) { burst(sz(c, 44), c.bet.x, c.bet.y, big ? 4 : 2, 'star', PEARL, { delay: 240, d0: 0.5, d1: 0.95, rot: 1, ms: 700, cfg: { k: 22, c: 8 }, size: 0.75 }); },
    fold(c, els, d) { els.forEach((el, j) => { A.to(el, { x: d.x + j * 6, y: d.y, r: A.st(el).r + 180, s: d.s }, { k: 90, c: 16 }); A.fade(el, 0, 380); }); burst(sz(c, 40), c.at.x, c.at.y, 2, 'star', PEARL, { d0: 0.5, d1: 0.9, rot: 1, ms: 600, cfg: { k: 22, c: 8 }, size: 0.7 }); },
    allin(c) {
      const b = c.bet;
      bloom(c, b.x, b.y, 90, 10, PEARL, { d: 0.75, s: 1.2 });
      ring(sz(c, 80), b.x, b.y, '#E6D9FF', { s0: 0.3, s1: 2.3, w: 2.5, delay: 120 });
      burst(sz(c, 90), b.x, b.y, 8, 'star', PEARL, { delay: 200, d0: 0.9, d1: 1.6, rot: 1, ms: 800, hold: 160, cfg: { k: 20, c: 7.5 }, size: 0.9 });
    },
  },
  // 블랙홀: 고리가 빨려 들었다가 터져 나온다
  hole: {
    check(c) { ring(sz(c, 44), c.at.x, c.at.y, '#7A5CFF', { s0: 2, s1: 0.7, w: 2, ms: 220, hold: 140, cfg: { k: 90, c: 17 } }); },
    bet(c, big) { const w = sz(c, 44); ring(w, c.bet.x, c.bet.y, '#FF4FD8', { s0: 0.4, s1: 1.2, w: 3, delay: 230 }); if (big) ring(w, c.bet.x, c.bet.y, '#4FE3FF', { s0: 0.4, s1: 1.7, w: 2, delay: 320 }); },
    fold(c, els) { els.forEach((el) => { A.to(el, { x: c.at.x, y: c.at.y, r: A.st(el).r + 540, s: A.st(el).s * 0.15 }, { k: 110, c: 17 }); A.fade(el, 0, 380); }); ring(sz(c, 44), c.at.x, c.at.y, '#7A5CFF', { s0: 1.8, s1: 0.5, w: 2, ms: 200, hold: 220, cfg: { k: 70, c: 15 } }); },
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
  },
};
const of = (set) => SETS[set] || SETS.classic;

export function check(set, c) { if (!A.reduced) of(set).check(c); }
export function bet(set, c, big) { if (!A.reduced) of(set).bet(c, big); }
// 상대가 접은 카드를 치운다. 스킨마다 치우는 움직임이 다르다 (기본은 테이블 옆으로 밀어 넣는다).
export function fold(set, c, els, d) {
  if (A.reduced || set === 'classic' || !SETS[set]) { els.forEach((el, j) => { A.to(el, { x: d.x - d.w * 0.9 + j * 6, y: d.y, r: -20 + j * 12, s: d.s }); A.fade(el, 0, 260); }); return; }
  SETS[set].fold(c, els, d);
}
export function allin(set, c) {
  Snd.allin();
  Snd.card(set, 'allin');
  if (!A.reduced) of(set).allin(c);
}
