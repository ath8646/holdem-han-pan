// 체리 세트 (자수정 90, 2단계): 빨강·하양 체크 천 위 병뚜껑 배지에 반짝이는 체리 한 쌍 (tools/art/cherry.py).
// 뒷면: 탄산 거품이 천천히 떠오른다. 내려앉으면 거품이 톡톡 튀고 체리 한 알이 통 튄다.
// 걸면 체리 한 알이 칩으로 굴러가 부딪히고, 접으면 카드가 탄산처럼 부글거리다 '퐁' 하고 터진다.
// 올인은 칩에서 탄산이 솟구치고, 이기면 테이블 가운데에서 탄산이 터지며 체리가 사방으로 튄다. 소리: 치익 탄산, 퐁, 보글보글.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now } from './kit.js';

const ID = 'cherry', D = 'sets/cherry/';
const IMG = { back: D + 'back.webp', pair: D + 'cherry.webp', one: D + 'one.webp', ring: D + 'ring.webp' };
const DROP = ['#E0213A', '#FF5A6E', '#FFFFFF', '#FFC2CB'];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.pair], [IMG.one]]); }

const BACK = '<i class="chb"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 거품 하나 (테두리가 밝은 동그라미)
const BUB = () => FX.made('chBub', 32, 32, (g) => { g.beginPath(); g.arc(16, 16, 13, 0, P2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); g.beginPath(); g.arc(11, 11, 3.5, 0, P2); g.fillStyle = '#fff'; g.fill(); });
const bubble = (L, x, y, k, o) => FX.spawn(L, { sp: BUB(), x: x + rnd(-4, 4) * k, y, vx: o?.vx ?? rnd(-20, 20) * k, vy: o?.vy ?? -rnd(80, 200) * k, ay: o?.ay ?? -60 * k, drag: 0.6, s: (o?.s ?? rnd(5, 11)) * k, s1: (o?.s ?? 8) * k * 1.15, wob: rnd(20, 50) * k, wf: 9, life: o?.life ?? rnd(400, 800), delay: o?.delay, fi: 0.05, fo: 0.8, o: 0.95, blend: 'source-over', z: 6 });
const drop = (L, x, y, k, o) => FX.spawn(L, { sp: SP.dot, color: pick(DROP), x, y, vx: o?.vx ?? rnd(-220, 220) * k, vy: o?.vy ?? -rnd(120, 340) * k, ay: 900 * k, drag: 0.6, s: rnd(5, 10) * k, s1: 3 * k, life: o?.life ?? rnd(450, 750), delay: o?.delay, fi: 0, fo: 0.7, o: 1, blend: 'source-over', z: 6 });
// 체리가 포물선으로 튀었다 떨어진다 (one: 한 알, 아니면 한 쌍)
function hop(L, x0, y0, x1, y1, k, life, o) {
  const G = FX.art(o?.one ? IMG.one : IMG.pair), sz = (o?.size || 26) * k, spin = rnd(-6, 6), h = o?.arc ?? 60 * k;
  return FX.draw(L, life, (g, u) => {
    if (!G.ok) return;
    const e = Math.min(1, u / 0.85), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(Math.PI * e) * h - (o?.bounce ? Math.abs(Math.sin(Math.PI * e * 2)) * h * 0.25 : 0), al = u > 0.85 ? (1 - u) / 0.15 : 1;
    g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate((o?.roll ? (x - x0) / (sz * 0.45) : spin * e)); g.drawImage(G.cv, -sz / 2, -sz / 2, sz, sz); g.restore();
  }, { z: o?.z ?? 7, delay: o?.delay });
}

MOVE[ID] = {
  // 내려앉으면 거품이 톡톡 튀고 체리 한 알이 통 튄다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 200 });
    const L = c.layer, w = c.w, sm = c.small;
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 160, c: 17 }, lift: 0.2, bounce: -0.8 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        const k = w / 100;
        for (let i = 0; i < (sm ? 3 : 7); i++) bubble(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.2, 0.5) * w, k, { delay: i * 25 });
        if (!sm) hop(L, t.x + 0.3 * w, t.y - 0.3 * w, t.x + 0.75 * w, t.y + 0.4 * w, k, 520, { one: true, size: 22, arc: 0.6 * w });
      } });
    A.to(el, { r: t.r }, { k: 90, c: 12 });
    return p;
  },
  flip(el, c) {
    sheen(el);
    A.kick(el, { s: 1.2 * c.k });
    if (!c.plain && c.layer) { const k = c.w / 100; for (let i = 0; i < (c.small ? 3 : 6); i++) bubble(c.layer, c.x + rnd(-0.4, 0.4) * c.w, c.y + rnd(-0.2, 0.6) * c.w, k, { delay: i * 30 }); }
    return A.to(el, { ry: 180 }, { k: 200, c: 18 });
  },
};
CHEER[ID] = (el, c) => {
  sheen(el); flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.6 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  for (let i = 0; i < 12; i++) bubble(L, c.x + rnd(-0.4, 0.4) * c.w, c.y + rnd(-0.3, 0.5) * c.w, k, { delay: i * 20 });
  hop(L, c.x, c.y - 0.4 * c.w, c.x + rnd(-1, 1) * c.w, c.y + 0.5 * c.w, k, 700, { size: 34, arc: 1.2 * c.w });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#E0213A',
  check(c) {
    const L = c.layer, k = c.k;
    for (let i = 0; i < 5; i++) bubble(L, c.at.x + 22 * k + rnd(-8, 8) * k, c.at.y - 10 * k, k, { delay: i * 50, vy: -rnd(60, 120) * k });
    Snd.at(0, (t, I) => [0, 0.08, 0.16].forEach((d, i) => I.tone(t + d, 700 + i * 180, 1100 + i * 200, 0.04, 0.06)));
  },
  // 걸기: 체리 한 알이 칩으로 굴러가 부딪히고 거품이 튄다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, a = c.at, dx = b.x - a.x, dy = b.y - a.y, dl = Math.hypot(dx, dy) || 1;
    warmUp();
    Snd.at(0, (t, I) => { I.hiss(t, 900, 400, 0.6, 0.03, 0.32, 0.05, 'lowpass'); I.tone(t + 0.32, 600, 1200, 0.06, 0.07); for (let i = 0; i < (big ? 6 : 3); i++) I.tone(t + 0.34 + i * 0.05, 800 + Math.random() * 900, 1400 + Math.random() * 600, 0.025, 0.05); });
    hop(L, b.x - (dx / dl) * 50 * k, b.y - (dy / dl) * 50 * k, b.x - (dx / dl) * 8 * k, b.y - (dy / dl) * 8 * k, k, 380, { one: true, roll: true, arc: 2 * k, size: 18 });
    later(320, () => { for (let i = 0; i < (big ? 10 : 5); i++) bubble(L, b.x, b.y, k, { delay: i * 20 }); if (big) for (let i = 0; i < 6; i++) drop(L, b.x, b.y - 6 * k, k, { vy: -rnd(100, 240) * k }); });
  },
  // 접기: 카드가 탄산처럼 부글거리다 '퐁' 하고 터진다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, k = Math.max(0.6, w / 100), tick = FX.pace(mine ? 14 : 24);
      FX.follow(300, (ms, u, dt) => { if (!el.isConnected) return; const s = A.st(el); for (let i = tick(dt); i > 0; i--) bubble(L, s.x + rnd(-0.45, 0.45) * w, s.y + rnd(-0.6, 0.6) * w, k, { s: rnd(4, 8) }); });
      A.kick(el, { s: 0.3 * (w / 100), x: rnd(-3, 3) });
      later(300, () => {
        if (!el.isConnected) return;
        A.to(el, { s: p.s * 1.15 }, { k: 400, c: 30 });
        later(60, () => { if (el.isConnected) { faceFade(el, 0, 0); A.set(el, { o: 0 }); } FX.flash(L, p.x, p.y, 0.6 * w, '#FFE3E8', { life: 200 }); for (let i = 0; i < (mine ? 18 : 9); i++) drop(L, p.x + rnd(-0.3, 0.3) * w, p.y + rnd(-0.4, 0.4) * w, k); for (let i = 0; i < (mine ? 10 : 5); i++) bubble(L, p.x + rnd(-0.4, 0.4) * w, p.y, k, { vy: -rnd(120, 260) * k }); });
      });
    }));
    return 380 + (els.length - 1) * 70;
  },
  // 올인: 칩에서 탄산이 솟구치고 체리가 튀어 오른다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { I.hiss(t, 3000, 8000, 0.8, 0.08, 0.5, 0.1, 'highpass'); I.tone(t + 0.45, 300, 900, 0.1, 0.08); I.hiss(t + 0.45, 6000, 2000, 0.8, 0.16, 0.9, 0.005, 'highpass'); I.crackle(t + 0.5, 20, 0.8, 1); });
    for (let i = 0; i < 10; i++) bubble(L, b.x + rnd(-12, 12) * k, b.y, k, { delay: i * 35 });
    later(440, () => {
      for (let i = 0; i < 30; i++) bubble(L, b.x + rnd(-10, 10) * k, b.y - 6 * k, k, { vx: rnd(-80, 80) * k, vy: -rnd(240, 480) * k, delay: i * 12, life: rnd(600, 900) });
      for (let i = 0; i < 16; i++) drop(L, b.x, b.y - 6 * k, k, { vx: rnd(-160, 160) * k, vy: -rnd(260, 520) * k });
      for (let i = 0; i < 3; i++) hop(L, b.x, b.y - 10 * k, b.x + rnd(-70, 70) * k, b.y + rnd(0, 30) * k, k, 700, { size: 26, arc: rnd(80, 130) * k, delay: i * 70 });
    });
  },
  // 이기면: 테이블 가운데에서 탄산이 터져 거품 기둥이 솟고, 체리가 사방으로 튄다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, S = Math.min(W, H) * 0.45;
    later(c.lag - 80, () => {
      FX.flash(L, a.x, a.y, S * 0.5, '#FFE3E8', { life: 280 });
      FX.shock(L, a.x, a.y, S * 0.1, S * 0.9, '#FF5A6E', { w: 3 * k, life: 460, sq: 0.6 });
      for (let i = 0; i < (c.mine ? 46 : 32); i++) bubble(L, a.x + rnd(-0.15, 0.15) * S, a.y, k * 1.2, { vx: rnd(-160, 160) * k, vy: -rnd(260, 620) * k, ay: 120 * k, delay: rnd(0, 260), life: rnd(700, 1000) });
      for (let i = 0; i < (c.mine ? 26 : 18); i++) drop(L, a.x, a.y, k * 1.2, { vx: rnd(-300, 300) * k, vy: -rnd(200, 520) * k });
      const n = c.mine ? 8 : 6;
      for (let i = 0; i < n; i++) { const an = (i / n) * P2 + rnd(-0.2, 0.2); hop(L, a.x, a.y - 10 * k, a.x + Math.cos(an) * S * rnd(0.7, 1.1), a.y + Math.sin(an) * S * 0.6 + 20 * k, k * 1.2, 820 / Q, { size: 30, arc: rnd(70, 140) * k, bounce: true, delay: (i * 40) / Q }); }
    });
  },
  fly: { lift: 0.24, cfg: { k: 140, c: 16 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) bubble(c.layer, p.x, p.y, c.k * 0.8, { vy: -rnd(60, 140) * c.k }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 2400, 6000, 0.8, 0.03, 0.14, 0.02, 'highpass'); },
  land: (t, I) => { I.tone(t, 500, 1000, 0.06, 0.06); I.tone(t + 0.05, 700, 1300, 0.04, 0.05); I.hiss(t, 5000, 0, 1, 0.03, 0.2, 0.01, 'highpass'); }, // 톡 + 보글
  flip: (t, I) => { I.hiss(t, 4000, 9000, 0.8, 0.04, 0.25, 0.02, 'highpass'); I.tone(t + 0.04, 900, 1500, 0.03, 0.05); },
  fold: (t, I) => { I.hiss(t, 3000, 8000, 0.8, 0.06, 0.32, 0.05, 'highpass'); I.crackle(t, 10, 0.3, 0.8); I.tone(t + 0.36, 260, 900, 0.14, 0.07); I.hiss(t + 0.36, 3000, 0, 1, 0.08, 0.05, 0.001); }, // 부글부글 퐁
  win: (t, I) => {
    t += 0.06;
    I.tone(t, 220, 1100, 0.18, 0.09); I.hiss(t, 7000, 2500, 0.8, 0.2, 1.1, 0.004, 'highpass'); I.crackle(t + 0.05, 30, 1, 1); // 퐁 + 치이익
    for (let i = 0; i < 10; i++) I.tone(t + 0.15 + i * 0.07, 600 + Math.random() * 900, 1200 + Math.random() * 800, 0.03, 0.05); // 보글보글
    [784, 988, 1175, 1568].forEach((f, i) => I.tone(t + 0.25 + i * 0.07, f, f, 0.035, 0.3, 'triangle'));
  },
});

kitCss(ID, (u) =>
  '.card.dk-cherry{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #F4E0E2}'
  // 탄산 거품이 천천히 떠오른다
  + '.card.dk-cherry .chb{position:absolute;inset:0;background-image:radial-gradient(circle,rgba(255,255,255,0) 0 1.6px,rgba(255,255,255,.85) 2px,rgba(255,255,255,0) 2.6px),radial-gradient(circle,rgba(255,255,255,0) 0 1px,rgba(255,255,255,.8) 1.4px,rgba(255,255,255,0) 1.9px);background-size:23px 37px,17px 29px;background-position:3px 0,11px 7px;animation:chBub 6s linear infinite;pointer-events:none;opacity:.85}'
  + '@keyframes chBub{to{background-position:3px -148px,11px -109px}}'
  + '.card.dk-cherry .cf.back{box-shadow:0 0 0 1.5px #9E1028,0 0 6px 1px rgba(224,33,58,.25)}'
  // 테두리: 빨강·하양 사탕 고리 + 아래에 대롱대롱 체리
  + '.avf[data-set=cherry]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=cherry]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 18s linear infinite}'
  + '.avf[data-set=cherry]::after{left:50%;top:100%;width:calc(17px*var(--k));height:calc(17px*var(--k));transform:translate(-50%,-30%);transform-origin:50% 0;background:url("' + u(IMG.pair) + '") center/contain no-repeat;animation:chSwing 2.4s ease-in-out infinite}'
  + '.avf[data-set=cherry] b{display:none}');
